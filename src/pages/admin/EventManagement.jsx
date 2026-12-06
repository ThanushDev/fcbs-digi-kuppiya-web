import { useState, useEffect, useCallback, useRef } from 'react'
import {
  addEvent,
  updateEvent,
  deleteEvent,
  onEventsLive,
} from '../../services/firestore.js'
import {
  compressImage,
  getSignedUpload,
  getCloudinaryStatus,
  uploadToCloudinary,
  deleteCloudinaryImages,
  cloudinaryUrl,
} from '../../lib/eventsCloudinary.js'
import { MAX_IMAGES_PER_EVENT } from '../../lib/eventConstants.js'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import {
  Plus, Trash2, Edit, Calendar,
  AlertCircle, Loader2, Upload,
  X, Maximize, Image as ImageIcon,
} from 'lucide-react'

const CATEGORIES = ['Musical Night', 'Tech & Skills', 'Orientation', 'Cultural', 'Sports', 'Other']
const STATUS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
]

// MAX_IMAGES_PER_EVENT imported from ../../lib/eventConstants.js
const UPLOAD_CONCURRENCY = 3

export default function EventManagement() {
  const { userData, user, loading: authLoading } = useAuth()
  const { showToast } = useToast()
  const isSuperAdmin = userData?.role === 'super_admin'

  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState({ uploaded: 0, total: 0, failed: 0 })
  const [cloudinaryConfigError, setCloudinaryConfigError] = useState(null)

  const unsubscribeRef = useRef(null)
  const abortControllerRef = useRef(null)
  const signedPayloadRef = useRef(null)
  const signedAtRef = useRef(0)

  const [form, setForm] = useState({
    name: '',
    category: '',
    newCategory: '',
    date: '',
    venue: '',
    summary: '',
    description: '',
    highlights: '',
    images: [],
    coverPublicId: '',
    status: 'draft',
  })

  const [editing, setEditing] = useState(null)
  const [newHighlight, setNewHighlight] = useState('')
  const [categorySuggestionsOpen, setCategorySuggestionsOpen] = useState(false)

  const loadEvents = useCallback(() => {
    try {
      setLoading(true)
      unsubscribeRef.current = onEventsLive((data) => {
        setEvents(data)
        setLoading(false)
      })
    } catch (error) {
      console.error('Error loading events:', error)
      showToast('Failed to load events', 'error')
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    loadEvents()
    return () => {
      if (unsubscribeRef.current) unsubscribeRef.current()
    }
  }, [loadEvents])

  // Check Cloudinary config after auth is ready. Use an authenticated
  // "status" probe (not "sign") so an authorization failure is not reported
  // as "Cloudinary not configured".
  useEffect(() => {
    if (authLoading) return
    if (!user) return
    let mounted = true
    async function checkConfig() {
      try {
        let token = await user.getIdToken()
        let status
        try {
          status = await getCloudinaryStatus(token)
        } catch (err) {
          if (err?.status === 401 && /invalid_token/i.test(err?.message || '')) {
            // Retry once with a forced refresh.
            token = await user.getIdToken(true)
            status = await getCloudinaryStatus(token)
          } else {
            throw err
          }
        }
        if (!mounted) return
        if (!status.configured) {
          setCloudinaryConfigError(
            'Cloudinary not configured. Missing: ' + status.missing.join(', ') +
            '. Set these in Vercel Environment Variables, then redeploy.'
          )
        } else {
          setCloudinaryConfigError(null)
        }
      } catch (err) {
        if (!mounted) return
        const msg = err?.message || 'Cloudinary status check failed'
        // Map auth failures to a clear message distinct from config problems.
        if (err?.status === 401 || /missing_token|invalid_token|token_project_mismatch/i.test(msg)) {
          setCloudinaryConfigError('Authorization failed: ' + msg)
        } else if (err?.status === 403 || /not_admin/i.test(msg)) {
          setCloudinaryConfigError('Forbidden: admin access required.')
        } else if (err?.status === 500 && /firebase_admin_not_configured/i.test(msg)) {
          setCloudinaryConfigError('Firebase Admin is not configured on the server: ' + msg)
        } else if (err?.status === 500 && /cloudinary_not_configured/i.test(msg)) {
          setCloudinaryConfigError('Cloudinary not configured. Missing: ' + (err.missing || []).join(', '))
        } else {
          setCloudinaryConfigError(msg)
        }
      }
    }
    checkConfig()
    return () => { mounted = false }
  }, [authLoading, user])

  const highlightList = form.highlights.split('\n').filter(Boolean)

  // ── Category suggestions ──
  const handleCategorySelect = (cat) => {
    setForm(prev => ({ ...prev, category: cat }))
    setCategorySuggestionsOpen(false)
  }

  // ── Image upload ──
  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return

    const existingCount = form.images.length
    const remaining = MAX_IMAGES_PER_EVENT - existingCount
    if (remaining <= 0) {
      showToast(`Maximum ${MAX_IMAGES_PER_EVENT} images per event`, 'error')
      return
    }
    const filesToUpload = files.slice(0, remaining)

    // Check for duplicates (same name + size)
    const dup = filesToUpload.find(f =>
      form.images.some(img => img.fileName === f.name && img.fileSize === f.size)
    )
    if (dup) {
      showToast(`"${dup.name}" is already in this event`, 'error')
      return
    }

    // Create pending entries immediately
    const pendingEntries = filesToUpload.map(f => ({
      id: `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file: f,
      status: 'pending', // pending | uploading | done | failed
      progress: 0,
      error: '',
      publicId: '',
      url: '',
      width: 0,
      height: 0,
      bytes: 0,
      caption: '',
      order: form.images.length + filesToUpload.indexOf(f),
    }))

    setForm(prev => ({
      ...prev,
      images: [...prev.images, ...pendingEntries],
    }))

    setUploadProgress({ uploaded: 0, total: pendingEntries.length, failed: 0 })
    setUploading(true)
    abortControllerRef.current = new AbortController()

    try {
      await uploadPendingImages(pendingEntries)
    } finally {
      setUploading(false)
    }
  }

  async function uploadPendingImages(entries) {
    let uploaded = 0
    let failed = 0
    let batchError = null

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

    const processOne = async (entry) => {
      let attempts = 0
      while (true) {
        try {
          await uploadSingleImage(entry)
          uploaded++
          return
        } catch (err) {
          const msg = err?.message || 'Upload failed'
          // Auth/signature failure: abort whole batch, mark rest as not started.
          if (err?.abortBatch) {
            entry.status = 'not_started'
            entry.error = msg
            batchError = msg
            throw err
          }
          // Retry only network errors and 5xx, at most twice.
          const retryable = !err?.status || err.status >= 500 || err.status === 0
          if (retryable && attempts < 2) {
            attempts++
            await sleep(1000 * attempts)
            continue
          }
          entry.status = 'failed'
          entry.error = msg
          console.error('Event image upload failed:', msg)
          failed++
          return
        }
      }
    }

    // Process with concurrency limit of 3.
    const queue = [...entries]
    const workers = Array.from({ length: UPLOAD_CONCURRENCY }, async () => {
      while (queue.length > 0 && !abortControllerRef.current?.signal.aborted && !batchError) {
        const entry = queue.shift()
        if (!entry) break
        try {
          await processOne(entry)
        } catch (err) {
          if (err?.abortBatch) {
            // mark remaining as not started
            for (const e of queue) {
              e.status = 'not_started'
              e.error = ''
            }
            queue.length = 0
          }
        }
        setUploadProgress({ uploaded, total: entries.length, failed })
        refreshFormImages()
      }
    })

    await Promise.all(workers)

    if (batchError) {
      showToast(batchError, 'error')
    }
  }

  async function uploadSingleImage(entry) {
    entry.status = 'uploading'
    entry.progress = 0
    refreshFormImages()

    // Compress in browser
    const compressed = await compressImage(entry.file)

    // Get signed upload payload
    // We need an eventId — if editing, use it; otherwise use a placeholder
    const eventId = editing || 'temp'
    const token = user ? await user.getIdToken() : null
    let signed = signedPayloadRef.current
    const now = Date.now()
    if (!signed || (now - (signedAtRef.current || 0)) > 45 * 60 * 1000) {
      signed = await getSignedUpload(eventId, token)
      signedPayloadRef.current = signed
      signedAtRef.current = now
    }

    // Upload to Cloudinary
    const result = await uploadToCloudinary(compressed, signed)

    entry.status = 'done'
    entry.progress = 100
    entry.publicId = result.publicId
    entry.url = result.url
    entry.width = result.width
    entry.height = result.height
    entry.bytes = result.bytes
    entry.fileName = entry.file.name
    entry.fileSize = entry.file.size
    refreshFormImages()
  }

  function refreshFormImages() {
    setForm(prev => ({ ...prev, images: [...prev.images] }))
  }

  const handleRetryFailed = async () => {
    const failedEntries = form.images.filter(img => img.status === 'failed')
    if (failedEntries.length === 0) return
    // Sign again
    signedPayloadRef.current = null
    signedAtRef.current = 0
    failedEntries.forEach(e => { e.status = 'pending'; e.error = '' })
    refreshFormImages()
    setUploading(true)
    abortControllerRef.current = new AbortController()
    await uploadPendingImages(failedEntries)
    setUploading(false)
  }

  const handleCancelUpload = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    setUploading(false)
    setUploadProgress({ uploaded: 0, total: 0, failed: 0 })
    // Remove pending/failed entries
    setForm(prev => ({
      ...prev,
      images: prev.images.filter(img => img.status === 'done'),
    }))
  }

  const handleRemoveImage = async (index) => {
    const img = form.images[index]
    // If already uploaded to Cloudinary, delete it
    if (img.status === 'done' && img.publicId) {
      deleteCloudinaryImages([img.publicId], false, user ? await user.getIdToken() : null).catch(() => {})
    }
    setForm(prev => {
      const images = [...prev.images]
      images.splice(index, 1)
      // Re-index order
      images.forEach((img, i) => { img.order = i })
      return { ...prev, images }
    })
  }

  const handleSetCover = (publicId) => {
    setForm(prev => ({ ...prev, coverPublicId: publicId }))
  }

  const handleEditCaption = (index, caption) => {
    setForm(prev => {
      const images = [...prev.images]
      images[index].caption = caption
      return { ...prev, images }
    })
  }

  // ── Highlights ──
  const handleAddHighlight = () => {
    if (!newHighlight.trim()) return
    setForm(prev => ({
      ...prev,
      highlights: prev.highlights ? prev.highlights + '\n' + newHighlight.trim() : newHighlight.trim(),
    }))
    setNewHighlight('')
  }

  const handleRemoveHighlight = (index) => {
    const list = highlightList
    list.splice(index, 1)
    setForm(prev => ({ ...prev, highlights: list.join('\n') }))
  }

  // ── Submit ──
  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name || !form.category || !form.date || !form.status) {
      showToast('Please fill in all required fields', 'error')
      return
    }

    setSaving(true)
    try {
      // Convert pending images to final format
      const finalImages = form.images
        .filter(img => img.status === 'done')
        .sort((a, b) => a.order - b.order)
        .map((img, i) => ({
          publicId: img.publicId,
          url: img.url,
          width: img.width,
          height: img.height,
          bytes: img.bytes,
          caption: img.caption || '',
          order: i,
        }))

      const coverPublicId = form.coverPublicId || (finalImages.length > 0 ? finalImages[0].publicId : '')
      const coverImage = finalImages.find((img) => img.publicId === coverPublicId)?.url || (finalImages.length > 0 ? finalImages[0].url : '')

      const payload = {
        name: form.name,
        category: form.category === '+new' && form.newCategory.trim() ? form.newCategory.trim() : form.category,
        date: form.date,
        venue: form.venue,
        summary: form.summary,
        description: form.description,
        highlights: highlightList,
        images: finalImages,
        coverPublicId,
        coverImage,
        status: form.status,
      }

      if (editing) {
        await updateEvent(editing, payload)
      } else {
        await addEvent(payload)
      }

      showToast(editing ? 'Event updated successfully!' : 'Event added successfully!', 'success')
      resetForm()
      loadEvents()
    } catch (error) {
      console.error('Save error:', error)
      showToast('Failed to save event', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (event) => {
    setEditing(event.id)
    setForm({
      name: event.name || '',
      category: event.category || '',
      newCategory: '',
      date: event.date || '',
      venue: event.venue || '',
      summary: event.summary || '',
      description: event.description || '',
      highlights: (event.highlights || []).join('\n'),
      images: (event.images || []).map((img, i) => ({
        ...img,
        id: img.publicId || `img-${i}`,
        status: 'done',
        progress: 100,
        fileName: '',
        fileSize: img.bytes || 0,
        order: i,
      })),
      coverPublicId: event.coverPublicId || '',
      status: event.status || 'draft',
    })
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this event?')) return
    const event = events.find(e => e.id === id)
    if (!event) return

    // Delete all Cloudinary images for this event
    const publicIds = (event.images || []).map(img => img.publicId).filter(Boolean)
    if (publicIds.length > 0) {
      // Delete folder prefix based on event id
      const token = user ? await user.getIdToken() : null
      await deleteCloudinaryImages(publicIds, true, token).catch(() => {})
    }

    try {
      await deleteEvent(id)
      showToast('Event deleted successfully!', 'success')
      loadEvents()
    } catch (error) {
      console.error('Delete error:', error)
      showToast('Failed to delete event', 'error')
    }
  }

  const resetForm = () => {
    setEditing(null)
    setForm({
      name: '', category: '', newCategory: '', date: '', venue: '', summary: '', description: '',
      highlights: '', images: [], coverPublicId: '', status: 'draft',
    })
    setNewHighlight('')
    setUploadProgress({ uploaded: 0, total: 0, failed: 0 })
  }

  // ── Image list rendering helpers ──
  const uploadedImages = form.images.filter(img => img.status === 'done')
  const pendingImages = form.images.filter(img => img.status !== 'done')

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Event Management</h1>
        <span className="text-xs px-2 py-1 bg-indigo-50 text-indigo-700 rounded-full">
          {isSuperAdmin ? 'Super Admin' : 'Admin'} Access
        </span>
      </div>

      {/* Form */}
      {cloudinaryConfigError && (
        <div className="mb-6 p-4 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
          <AlertCircle className="w-4 h-4 inline mr-2" />
          <span className="text-sm font-medium">{cloudinaryConfigError}</span>
        </div>
      )}
      <form onSubmit={handleSubmit} className="mb-8 rounded-xl border border-gray-200 bg-white p-5 space-y-4">
        <div className="flex items-center gap-2 mb-4">
          <Plus className="w-5 h-5 text-indigo-600" />
          <h2 className="text-lg font-semibold text-gray-900">
            {editing ? 'Edit Event' : 'Add New Event'}
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            placeholder="Event name"
            value={form.name}
            onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 input-field"
            required
          />

          <div className="relative">
            <input
              type="text"
              placeholder="Category (type or pick below)"
              value={form.category}
              onChange={(e) => setForm(prev => ({ ...prev, category: e.target.value }))}
              onFocus={() => setCategorySuggestionsOpen(true)}
              onBlur={() => setTimeout(() => setCategorySuggestionsOpen(false), 150)}
              className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 input-field"
              required
            />
            {categorySuggestionsOpen && (
              <div className="absolute z-20 w-full mt-1 rounded-lg border border-gray-200 bg-white shadow-lg max-h-48 overflow-y-auto">
                {CATEGORIES.map(c => (
                  <div
                    key={c}
                    onClick={() => handleCategorySelect(c)}
                    className="px-4 py-2 text-sm text-gray-700 hover:bg-indigo-50 cursor-pointer"
                  >
                    {c}
                  </div>
                ))}
                <div
                  onClick={() => {
                    setForm(prev => ({ ...prev, category: '+new' }))
                    setCategorySuggestionsOpen(false)
                  }}
                  className="px-4 py-2 text-sm text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                >
                  + Add new category
                </div>
              </div>
            )}
            {form.category === '+new' && (
              <input
                type="text"
                placeholder="New category name"
                value={form.newCategory}
                onChange={(e) => setForm(prev => ({ ...prev, newCategory: e.target.value }))}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 input-field"
              />
            )}
          </div>

          <input
            type="date"
            value={form.date}
            onChange={(e) => setForm(prev => ({ ...prev, date: e.target.value }))}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 input-field"
            required
          />

          <select
            value={form.status}
            onChange={(e) => setForm(prev => ({ ...prev, status: e.target.value }))}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 select-field"
            required
          >
            {STATUS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            placeholder="Venue (optional)"
            value={form.venue}
            onChange={(e) => setForm(prev => ({ ...prev, venue: e.target.value }))}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 input-field"
          />

          <input
            type="text"
            placeholder="Short summary (optional)"
            value={form.summary}
            onChange={(e) => setForm(prev => ({ ...prev, summary: e.target.value }))}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 input-field"
          />

          <textarea
            placeholder="Full description (optional)"
            value={form.description}
            onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
            rows={3}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 input-field"
          />

          <textarea
            placeholder="Highlights (one per line)"
            value={newHighlight}
            onChange={(e) => setNewHighlight(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddHighlight()}
            rows={2}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 input-field"
          />
          <button
            type="button"
            onClick={handleAddHighlight}
            className="mt-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition"
          >
            Add Highlight
          </button>
          {highlightList.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {highlightList.map((h, i) => (
                <div key={i} className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 rounded-lg text-sm text-gray-700 border border-gray-100">
                  <span>{h}</span>
                  <button
                    onClick={() => handleRemoveHighlight(i)}
                    className="p-1 text-gray-400 hover:text-red-600"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Images Section */}
        <div className="border-t border-gray-100 pt-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-900">
              Images ({uploadedImages.length}/{MAX_IMAGES_PER_EVENT})
            </h3>
            <span className="text-xs text-muted">Drag to reorder · click to set cover</span>
          </div>

          {/* File input */}
          <div className="mb-4">
            <input
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              multiple
              onChange={handleImageUpload}
              disabled={uploading}
              className="sr-only"
              id="event-images-upload"
            />
            <label
              onClick={(e) => { e.preventDefault(); document.getElementById('event-images-upload')?.click() }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 border-dashed cursor-pointer transition ${uploading ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed' : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'}`}
            >
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Uploading...' : 'Add Images (drag & drop or click)'}</span>
            </label>
            {uploading && (
              <div className="mt-2 flex items-center gap-2">
                <div className="w-32 bg-gray-200 rounded-full h-2">
                  <div className="bg-indigo-600 h-2 rounded-full" style={{ width: `${(uploadProgress.uploaded / Math.max(uploadProgress.total, 1)) * 100}%` }} />
                </div>
                <span className="text-xs text-gray-600">
                  {uploadProgress.uploaded}/{uploadProgress.total} · {uploadProgress.failed} failed
                </span>
                <button
                  type="button"
                  onClick={handleCancelUpload}
                  className="ml-2 text-xs text-red-600 hover:text-red-800 font-medium"
                >
                  Cancel
                </button>
                {!uploading && form.images.some((i) => i.status === 'failed') && (
                  <button
                    type="button"
                    onClick={handleRetryFailed}
                    className="ml-2 text-xs text-indigo-600 hover:text-indigo-800 font-medium"
                  >
                    Retry failed
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Pending uploads */}
          {pendingImages.length > 0 && (
            <div className="mb-4">
              <p className="text-xs text-amber-600 mb-2">Uploading {pendingImages.length} image(s)…</p>
              <div className="grid gap-2">
                {pendingImages.map((img) => (
                  <div key={img.id} className="flex items-center gap-2 px-3 py-2 bg-amber-50 rounded-lg border border-amber-100">
                    <div className="w-8 h-8 rounded-lg bg-amber-100 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-amber-800 truncate">{img.file.name}</p>
                      {img.status === 'failed' && (
                        <p className="text-[10px] text-red-600">{img.error}</p>
                      )}
                    </div>
                    {img.status === 'failed' && (
                      <button
                        onClick={() => handleRemoveImage(form.images.findIndex(i => i.id === img.id))}
                        className="p-1 text-red-600 hover:bg-red-50 rounded"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Uploaded images gallery */}
          {uploadedImages.length > 0 && (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                // Simple drag reorder - in a full implementation we'd track drag indices
              }}
              className="grid gap-3"
            >
              {uploadedImages.map((img, i) => (
                <div
                  key={img.publicId || img.url}
                  className="relative group rounded-xl border p-2 bg-white"
                  draggable
                >
                  <img
                    src={cloudinaryUrl(img.url, 'thumb')}
                    alt={img.caption || `Image ${i + 1}`}
                    className="w-24 h-24 rounded-lg object-cover cursor-pointer"
                    onClick={() => handleSetCover(img.publicId)}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="absolute top-2 right-2 flex gap-1">
                    <button
                      onClick={() => handleSetCover(img.publicId)}
                      className={`p-1.5 rounded-lg bg-white/90 text-indigo-600 hover:bg-white transition ${
                        form.coverPublicId === img.publicId ? 'ring-2 ring-indigo-500' : ''
                      }`}
                      title={form.coverPublicId === img.publicId ? 'Cover image' : 'Set as cover'}
                    >
                      <Maximize className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => handleRemoveImage(form.images.findIndex(oi => oi.publicId === img.publicId))}
                      className="p-1.5 rounded-lg bg-white text-red-600 hover:bg-red-50"
                      title="Remove image"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="mt-1">
                    {img.caption ? (
                      <input
                        type="text"
                        value={img.caption}
                        onChange={(e) => handleEditCaption(form.images.findIndex(oi => oi.publicId === img.publicId), e.target.value)}
                        className="w-full text-[10px] px-1 py-0.5 border border-gray-200 rounded bg-gray-50 focus:border-indigo-500 outline-none"
                        placeholder="Caption"
                      />
                    ) : (
                      <button
                        onClick={() => handleEditCaption(form.images.findIndex(oi => oi.publicId === img.publicId), '')}
                        className="text-[10px] text-indigo-600 hover:underline px-1 py-0.5"
                      >
                        Add caption
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {uploadedImages.length === 0 && pendingImages.length === 0 && (
            <div className="flex items-center justify-center py-8 text-gray-400 text-sm">
              No images yet. Click above to upload.
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-4 border-t border-gray-100">
          <button
            type="submit"
            disabled={saving || uploading}
            className="flex-1 sm:w-auto px-6 py-2.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {saving || uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {editing ? 'Update Event' : 'Add Event'}
          </button>
          {editing && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2.5 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 transition"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Events List */}
      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="p-5 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600" />
            All Events ({events.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-400">
            <div className="w-8 h-8 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mb-4" />
            <p className="text-sm text-gray-500">Loading events...</p>
          </div>
        ) : events.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No events found. Add your first event above.</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {events.map((event) => (
              <div key={event.id} className="p-5 hover:bg-gray-50 transition">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    {event.coverPublicId && event.images?.[0]?.url && (
                      <img
                        src={cloudinaryUrl(event.images[0].url, 'thumb')}
                        alt={event.name}
                        className="w-14 h-14 rounded-xl object-cover border border-gray-200 flex-shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-gray-900 truncate">{event.name}</h3>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                          event.status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-700'
                        }`}>
                          {event.status}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mt-0.5">{event.category}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{event.date}</p>
                      {(event.images || []).length > 0 && (
                        <p className="text-xs text-gray-500 mt-0.5">
                          {(event.images || []).length} photo{(event.images || []).length !== 1 ? 's' : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleEdit(event)}
                      className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                      title="Edit"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(event.id)}
                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 p-4 bg-indigo-50 rounded-lg text-sm text-indigo-800">
        <ImageIcon className="w-4 h-4 inline mr-2" />
        <strong>Cloudinary uploads (free plan):</strong> Images are stored in the events Cloudinary account.
        Upload from your computer — images are compressed to max 1600px before upload. Up to
        {MAX_IMAGES_PER_EVENT} images per event.
      </div>
    </div>
  )
}
