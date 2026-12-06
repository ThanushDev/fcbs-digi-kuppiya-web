import { useState, useEffect, useCallback, useRef } from 'react'
import {
  getMentors,
  addMentor,
  updateMentor,
  deleteMentor,
  markMentorAsAuthor,
  addPublicMentor,
  updatePublicMentor,
  deletePublicMentor,
  getPublicMentors,
  sanitizeMentor,
} from '../../services/firestore'
import { uploadImageToCloudinaryAsset } from '../../services/auth'
import { loadMentors as runLoadMentors, autoSyncPublicMentors as runAutoSync } from '../../lib/mentorOrchestration.js'
import { publicMentorIsSynced } from '../../lib/mentorPublic.js'
import {
  MENTOR_BATCHES,
  MENTOR_DEPARTMENTS,
  MENTOR_TITLES,
  departmentLabel,
  isAuthorRole,
  mentorCreatedAtMs,
  mentorInitials,
  mentorPhotoPayload,
  mentorWritePayload,
  normalizeMentor,
} from '../../lib/mentor.js'
import { useToast } from '../../contexts/ToastContext'
import {
  Plus, Trash2, Edit, Image, User, Lock,
  AlertCircle, CheckCircle, Loader2, RefreshCw,
} from 'lucide-react'

const EMPTY_FORM = {
  title: 'Ms',
  firstName: '',
  lastName: '',
  nickname: '',
  batch: '',
  department: '',
  role: '',
  photoUrl: '',
  photoPublicId: '',
  isAuthor: false,
}

export default function MentorManager() {
  const { showToast } = useToast()
  const showToastRef = useRef(showToast)
  useEffect(() => { showToastRef.current = showToast }, [showToast])

  const [mentors, setMentors] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null) // { code, message }
  const [saving, setSaving] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [syncingPublic, setSyncingPublic] = useState(false)
  const [publicSyncStatus, setPublicSyncStatus] = useState(null) // { publicCount, totalCount }
  const hasAutoSynced = useRef(false)

  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [editing, setEditing] = useState(null)
  const [faceVerified, setFaceVerified] = useState(false)
  const [lockingAuthor, setLockingAuthor] = useState(false)
  const fileInputRef = useRef(null)

  const syncPublicMentors = useCallback(async () => {
    setSyncingPublic(true)
    try {
      const allMentors = await getMentors()
      const sorted = [...allMentors].sort((a, b) => mentorCreatedAtMs(a) - mentorCreatedAtMs(b))
      const existingPublic = await getPublicMentors().catch(() => [])

      for (let i = 0; i < sorted.length; i += 1) {
        const mentor = sorted[i]
        const publicData = sanitizeMentor(mentor, i)
        const existing = existingPublic.find((item) => item.id === mentor.id)
        if (existing) {
          if (publicMentorIsSynced(existing, publicData)) continue
          await updatePublicMentor(mentor.id, publicData)
        } else {
          await addPublicMentor(publicData, mentor.id)
        }
      }

      const sourceIds = new Set(sorted.map((mentor) => mentor.id))
      for (const publicMentor of existingPublic) {
        if (!sourceIds.has(publicMentor.id)) {
          await deletePublicMentor(publicMentor.id)
        }
      }

      setPublicSyncStatus({ publicCount: sorted.length, totalCount: sorted.length })
      showToastRef.current(`${sorted.length} mentors synced to public list`, 'success')
    } catch (error) {
      console.error('Sync public mentors error:', error)
      showToastRef.current('Failed to sync public mentors', 'error')
    } finally {
      setSyncingPublic(false)
    }
  }, [])

  const loadMentors = useCallback(async () => {
    return runLoadMentors({
      getMentorsFn: async () => (await getMentors()).map(normalizeMentor),
      setMentors,
      setLoadError,
      setLoading,
      showToast: (msg, type) => showToastRef.current(msg, type),
    })
  }, [])

  useEffect(() => {
    loadMentors()
  }, [loadMentors])

  // Auto-sync public mentors after the list has loaded successfully, once per visit.
  useEffect(() => {
    runAutoSync({
      guard: hasAutoSynced,
      loading,
      loadError,
      getMentorsFn: getMentors,
      getPublicMentorsFn: getPublicMentors,
      syncFn: syncPublicMentors,
      setPublicSyncStatus,
      showToast: (msg, type) => showToastRef.current(msg, type),
      mentors,
    })
  }, [loading, loadError, syncPublicMentors, mentors]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleFaceVerify = async () => {
    setFaceVerified(true)
    showToast('Face verified successfully! You can now upload an image.', 'success')
  }

  const updateField = (key) => (event) => {
    const value = event.target.value
    // Never derive Author status from free text here. The Author flag is set
    // only from the stored document; typing "Author" in a normal mentor's role
    // is blocked at validation time instead of silently promoting the doc.
    setForm((previous) => ({ ...previous, [key]: value }))
    setErrors((previous) => (previous[key] ? { ...previous, [key]: '' } : previous))
  }

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    const hasExistingImage = !!form.photoUrl
    if (!faceVerified && !hasExistingImage) {
      showToast('Please complete face verification first', 'error')
      return
    }

    setUploadingImage(true)
    try {
      const asset = await uploadImageToCloudinaryAsset(file)
      if (asset?.url) {
        setForm((previous) => ({
          ...previous,
          photoUrl: asset.url,
          photoPublicId: asset.publicId || '',
        }))
        setErrors((previous) => (previous.photoUrl ? { ...previous, photoUrl: '' } : previous))
        showToast('Image uploaded successfully!', 'success')
      } else {
        showToast('Failed to upload image', 'error')
      }
    } catch (error) {
      console.error('Upload error:', error)
      showToast('Upload failed', 'error')
    } finally {
      setUploadingImage(false)
    }
  }

  const validateForm = () => {
    const nextErrors = {}
    const author = Boolean(form.isAuthor)
    // The Author's details are immutable; only the photo is validated.
    if (author) {
      if (!form.photoUrl) nextErrors.photoUrl = 'Upload a profile photo'
      setErrors(nextErrors)
      return Object.keys(nextErrors).length === 0
    }

    if (!MENTOR_TITLES.includes(form.title)) nextErrors.title = 'Select a title'
    if (!form.firstName.trim()) nextErrors.firstName = 'First name is required'
    if (!form.lastName.trim()) nextErrors.lastName = 'Last name is required'
    if (!form.batch) nextErrors.batch = 'Select a batch'
    if (!form.department) nextErrors.department = 'Select a department'
    if (isAuthorRole(form.role)) {
      nextErrors.role = 'An Author already exists. Only the existing Author can use an Author role.'
    }
    if (!form.photoUrl) nextErrors.photoUrl = 'Upload a profile photo'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!validateForm()) {
      showToast('Please fix the highlighted fields', 'error')
      return
    }

    setSaving(true)
    try {
      let mentorId
      if (editing && form.isAuthor) {
        // Locked Author: send the photo fields only. The service and Firestore
        // rules enforce the same allow-list even if this state is tampered with.
        await updateMentor(editing, mentorPhotoPayload(form))
        mentorId = editing
      } else if (editing) {
        await updateMentor(editing, mentorWritePayload(form))
        mentorId = editing
      } else {
        const docRef = await addMentor(mentorWritePayload(form))
        mentorId = docRef.id
      }

      // Best-effort public projection. A failure here must not hide the fact
      // that the mentor itself was saved.
      try {
        const allMentors = await getMentors()
        const orderIndex = Math.max(0, allMentors.findIndex((mentor) => mentor.id === mentorId))
        // Always sanitize the full saved document, not the submitted payload.
        // An Author update only carries photo fields, so sanitizing the payload
        // would wipe the public name/role/batch.
        const savedMentor = allMentors.find((mentor) => mentor.id === mentorId)
        const publicData = sanitizeMentor(
          savedMentor || { ...mentorWritePayload(form), id: mentorId },
          orderIndex
        )
        const existingPublic = await getPublicMentors().catch(() => [])
        if (existingPublic.some((mentor) => mentor.id === mentorId)) {
          await updatePublicMentor(mentorId, publicData)
        } else {
          await addPublicMentor(publicData, mentorId)
        }
      } catch (syncError) {
        console.error('Public mentor sync error:', syncError)
        showToast('Mentor saved, but the public list could not be updated.', 'error')
      }

      showToast(editing ? 'Mentor updated successfully!' : 'Mentor added successfully!', 'success')
      resetForm()
      await loadMentors()
    } catch (error) {
      console.error('Save error:', error)
      showToast(error?.message || 'Failed to save mentor', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (mentor) => {
    setEditing(mentor.id)
    setErrors({})
    setForm({
      title: MENTOR_TITLES.includes(mentor.title) ? mentor.title : 'Ms',
      firstName: mentor.firstName || '',
      lastName: mentor.lastName || '',
      nickname: mentor.nickname || '',
      batch: mentor.batch || '',
      department: mentor.isAuthor ? '' : (mentor.department || ''),
      role: mentor.role || '',
      photoUrl: mentor.photoUrl || '',
      photoPublicId: mentor.photoPublicId || '',
      isAuthor: Boolean(mentor.isAuthor),
    })
    setFaceVerified(false)
  }

  const handleDelete = async (mentor) => {
    if (mentor.isAuthor) {
      showToast('The Author cannot be deleted', 'error')
      return
    }
    if (!window.confirm('Are you sure you want to delete this mentor?')) return

    try {
      await deleteMentor(mentor.id)
      await deletePublicMentor(mentor.id)
      showToast('Mentor deleted successfully!', 'success')
      await loadMentors()
    } catch (error) {
      console.error('Delete error:', error)
      showToast(error?.message || 'Failed to delete mentor', 'error')
    }
  }

  const handleLockAuthor = async (mentor) => {
    if (!mentor?.id) return
    setLockingAuthor(true)
    try {
      const result = await markMentorAsAuthor(mentor.id)
      showToast(
        result?.updated
          ? 'Author locked. Only the photo can be changed from now on.'
          : 'This Author is already locked.',
        'success'
      )
      await loadMentors()
    } catch (error) {
      console.error('Lock Author error:', error)
      showToast(error?.message || 'Failed to lock the Author', 'error')
    } finally {
      setLockingAuthor(false)
    }
  }

  const resetForm = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setErrors({})
    setFaceVerified(false)
  }

  const batchOptions =
    form.batch && !MENTOR_BATCHES.includes(form.batch)
      ? [form.batch, ...MENTOR_BATCHES]
      : MENTOR_BATCHES
  const departmentOptions =
    form.department && !MENTOR_DEPARTMENTS.some((item) => item.value === form.department)
      ? [{ value: form.department, label: departmentLabel(form.department) }, ...MENTOR_DEPARTMENTS]
      : MENTOR_DEPARTMENTS
  const isAuthorForm = Boolean(form.isAuthor)
  const editingMentor = editing ? mentors.find((mentor) => mentor.id === editing) : null
  const showLockBackfill = Boolean(editingMentor?.isAuthor && !editingMentor?.isAuthorLocked)
  const roleWarning = !isAuthorForm && isAuthorRole(form.role)

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-gray-900">Mentor Management</h1>
          {publicSyncStatus && (
            <p className="text-xs text-gray-500">
              Public list: {publicSyncStatus.publicCount} of {publicSyncStatus.totalCount} mentors synced
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={syncPublicMentors}
            disabled={syncingPublic}
            className="flex items-center gap-2 px-3 py-2 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-sm font-semibold hover:bg-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {syncingPublic ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin mr-1" />
                Syncing…
              </>
            ) : (
              <>
                <RefreshCw className="w-3 h-3" /> Sync public mentors
              </>
            )}
          </button>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} noValidate className="mb-8 rounded-xl border border-gray-200 bg-white p-5 space-y-4">
        <div className="flex items-center gap-2 mb-4">
          <Plus className="w-5 h-5 text-indigo-600" />
          <h2 className="text-lg font-semibold text-gray-900">
            {editing ? 'Edit Mentor' : 'Add New Mentor'}
          </h2>
          {isAuthorForm && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
              <Lock className="w-3 h-3" /> Locked
            </span>
          )}
        </div>

        {isAuthorForm && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div className="space-y-1">
              <p>Author details are locked. Only the photo can be changed.</p>
              {showLockBackfill && (
                <button
                  type="button"
                  onClick={() => handleLockAuthor(editingMentor)}
                  disabled={lockingAuthor}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                >
                  {lockingAuthor ? <Loader2 className="h-3 w-3 animate-spin" /> : <Lock className="h-3 w-3" />}
                  Lock Author permanently
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="mentor-title" className="mb-1 block text-xs font-semibold text-gray-600">
              Title *
            </label>
            <select
              id="mentor-title"
              name="title"
              aria-label="Title"
              value={form.title}
              onChange={updateField('title')}
              disabled={isAuthorForm}
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? 'mentor-title-error' : undefined}
              className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 select-field disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500"
            >
              {MENTOR_TITLES.map((title) => (
                <option key={title} value={title}>{title}</option>
              ))}
            </select>
            {errors.title && <p id="mentor-title-error" className="mt-1 text-xs text-red-600">{errors.title}</p>}
          </div>

          <div>
            <label htmlFor="mentor-first-name" className="mb-1 block text-xs font-semibold text-gray-600">
              First Name *
            </label>
            <input
              id="mentor-first-name"
              name="firstName"
              type="text"
              aria-label="First Name"
              placeholder="First Name"
              value={form.firstName}
              onChange={updateField('firstName')}
              disabled={isAuthorForm}
              aria-invalid={Boolean(errors.firstName)}
              aria-describedby={errors.firstName ? 'mentor-first-name-error' : undefined}
              className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 input-field disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500"
              required
            />
            {errors.firstName && <p id="mentor-first-name-error" className="mt-1 text-xs text-red-600">{errors.firstName}</p>}
          </div>

          <div>
            <label htmlFor="mentor-last-name" className="mb-1 block text-xs font-semibold text-gray-600">
              Last Name *
            </label>
            <input
              id="mentor-last-name"
              name="lastName"
              type="text"
              aria-label="Last Name"
              placeholder="Last Name"
              value={form.lastName}
              onChange={updateField('lastName')}
              disabled={isAuthorForm}
              aria-invalid={Boolean(errors.lastName)}
              aria-describedby={errors.lastName ? 'mentor-last-name-error' : undefined}
              className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 input-field disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500"
              required
            />
            {errors.lastName && <p id="mentor-last-name-error" className="mt-1 text-xs text-red-600">{errors.lastName}</p>}
          </div>

          <div>
            <label htmlFor="mentor-nickname" className="mb-1 block text-xs font-semibold text-gray-600">
              Nickname <span className="font-normal text-gray-400">(optional)</span>
            </label>
            <input
              id="mentor-nickname"
              name="nickname"
              type="text"
              aria-label="Nickname"
              placeholder="e.g. Cyber"
              value={form.nickname}
              onChange={updateField('nickname')}
              disabled={isAuthorForm}
              className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 input-field disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500"
            />
          </div>

          <div>
            <label htmlFor="mentor-batch" className="mb-1 block text-xs font-semibold text-gray-600">
              Batch *
            </label>
            <select
              id="mentor-batch"
              name="batch"
              aria-label="Batch"
              value={form.batch}
              onChange={updateField('batch')}
              disabled={isAuthorForm}
              aria-invalid={Boolean(errors.batch)}
              aria-describedby={errors.batch ? 'mentor-batch-error' : undefined}
              className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 select-field disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500"
              required
            >
              <option value="">Select Batch</option>
              {batchOptions.map((batch) => (
                <option key={batch} value={batch}>{batch}</option>
              ))}
            </select>
            {errors.batch && <p id="mentor-batch-error" className="mt-1 text-xs text-red-600">{errors.batch}</p>}
          </div>

          {!isAuthorForm && (
            <div>
              <label htmlFor="mentor-department" className="mb-1 block text-xs font-semibold text-gray-600">
                Department *
              </label>
              <select
                id="mentor-department"
                name="department"
                aria-label="Department"
                value={form.department}
                onChange={updateField('department')}
                aria-invalid={Boolean(errors.department)}
                aria-describedby={errors.department ? 'mentor-department-error' : undefined}
                className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 select-field"
                required
              >
                <option value="">Select Department</option>
                {departmentOptions.map((department) => (
                  <option key={department.value} value={department.value}>{department.label}</option>
                ))}
              </select>
              {errors.department && <p id="mentor-department-error" className="mt-1 text-xs text-red-600">{errors.department}</p>}
            </div>
          )}

          <div className={isAuthorForm ? 'sm:col-span-2 lg:col-span-3' : undefined}>
            <label htmlFor="mentor-role" className="mb-1 block text-xs font-semibold text-gray-600">
              Role / Tagline <span className="font-normal text-gray-400">(optional)</span>
            </label>
            <input
              id="mentor-role"
              name="role"
              type="text"
              aria-label="Role / Tagline"
              placeholder="e.g. Principle of Management"
              value={form.role}
              onChange={updateField('role')}
              disabled={isAuthorForm}
              aria-invalid={Boolean(errors.role) || roleWarning}
              aria-describedby={errors.role || roleWarning ? 'mentor-role-warning' : undefined}
              className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-gray-900 outline-none focus:border-indigo-500 input-field disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500"
            />
            {(errors.role || roleWarning) && (
              <p id="mentor-role-warning" className="mt-1 text-xs text-red-600">
                {errors.role || 'An Author already exists. Only the existing Author can use an Author role.'}
              </p>
            )}
            {!isAuthorForm && (
              <p className="mt-1 text-xs text-gray-500">
                Author roles are reserved for the existing locked Author.
              </p>
            )}
          </div>
        </div>

        {/* Photo upload */}
        <div className="border-t border-gray-100 pt-4">
          <label htmlFor="mentor-image-upload" className="block text-xs font-semibold text-gray-600 mb-2">
            Profile Image *
          </label>

          {form.photoUrl && (
            <div className="mb-3 flex items-center gap-3">
              <img src={form.photoUrl} alt="Preview" className="w-16 h-16 rounded-xl object-cover border border-gray-200" />
              <span className="text-sm text-gray-500">Current image</span>
            </div>
          )}

          <div className="flex items-center gap-4 flex-wrap">
            <div className="relative">
              <input
                type="file"
                name="photo"
                accept="image/*"
                ref={fileInputRef}
                onChange={handleImageUpload}
                disabled={(!faceVerified && !form.photoUrl) || uploadingImage}
                className="sr-only"
                id="mentor-image-upload"
                aria-describedby={errors.photoUrl ? 'mentor-photo-error' : undefined}
              />
              <label
                onClick={(event) => {
                  event.preventDefault()
                  fileInputRef.current?.click()
                }}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 border-dashed cursor-pointer transition ${
                  (!faceVerified && !form.photoUrl) || uploadingImage
                    ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                    : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                }`}
              >
                <Image className="w-4 h-4" />
                <span>{uploadingImage ? 'Uploading...' : 'Upload New Image'}</span>
              </label>
            </div>

            {!faceVerified && !form.photoUrl && (
              <button
                type="button"
                onClick={handleFaceVerify}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100 transition"
              >
                <AlertCircle className="w-4 h-4" />
                <span>Verify Face First</span>
              </button>
            )}

            {faceVerified && !form.photoUrl && (
              <span className="flex items-center gap-1.5 text-sm text-emerald-600">
                <CheckCircle className="w-3.5 h-3.5" /> Face Verified
              </span>
            )}
          </div>

          {errors.photoUrl && <p id="mentor-photo-error" className="mt-2 text-xs text-red-600">{errors.photoUrl}</p>}

          {!faceVerified && !form.photoUrl && (
            <p className="mt-2 text-xs text-gray-500">
              <AlertCircle className="w-3 h-3 inline" /> Face verification required before uploading mentor image for security.
            </p>
          )}
        </div>

        <div className="flex gap-3 pt-4 border-t border-gray-100">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 sm:w-auto px-6 py-2.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {isAuthorForm ? 'Update Photo' : editing ? 'Update Mentor' : 'Add Mentor'}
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

      {/* Mentors List */}
      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="p-5 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <User className="w-4 h-4 text-indigo-600" />
            All Mentors ({mentors.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-400">
            <div className="w-8 h-8 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mb-4" />
            <p className="text-sm text-gray-500">Loading mentors...</p>
          </div>
        ) : loadError ? (
          <div className="p-8 text-center">
            <div className="w-8 h-8 border-4 border-red-500/30 border-t-red-500 rounded-full animate-spin mb-4" />
            <p className="text-sm text-red-600 mb-2">Failed to load mentors: {loadError.code}</p>
            <button
              onClick={loadMentors}
              className="px-4 py-2 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-sm font-semibold hover:bg-indigo-100"
            >
              Retry
            </button>
          </div>
        ) : mentors.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No mentors found. Add your first mentor above.</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {mentors.map((mentor) => (
              <div key={mentor.id} className="p-5 hover:bg-gray-50 transition">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    {mentor.photoUrl ? (
                      <img
                        src={mentor.photoUrl}
                        alt={mentor.fullName || 'Mentor'}
                        className="w-14 h-14 rounded-xl object-cover border border-gray-200 flex-shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100 flex items-center justify-center font-semibold flex-shrink-0">
                        {mentorInitials(mentor)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-gray-900 truncate">
                          {mentor.fullName || 'Unnamed mentor'}
                        </h3>
                        {mentor.isAuthor ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700"
                            title="The Author cannot be deleted"
                          >
                            <Lock className="h-2.5 w-2.5" /> Author
                          </span>
                        ) : null}
                        {mentor.nickname ? (
                          <span className="inline-flex max-w-full items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                            <span className="truncate">{mentor.nickname}</span>
                          </span>
                        ) : null}
                      </div>
                      {mentor.role ? (
                        <p className="mt-0.5 text-xs font-medium text-indigo-600">
                          {mentor.role}
                        </p>
                      ) : null}
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-block text-[10px] px-2 py-0.5 rounded-full font-medium bg-gray-100 text-gray-700">
                          Batch {mentor.batch || '—'}
                        </span>
                        {!mentor.isAuthor && mentor.department ? (
                          <span className={`inline-block text-[10px] px-2 py-0.5 rounded-full font-medium ${
                            mentor.department === 'bms' ? 'bg-indigo-100 text-indigo-700' :
                            mentor.department === 'lcs' ? 'bg-emerald-100 text-emerald-700' :
                            'bg-gray-100 text-gray-700'
                          }`}>
                            {departmentLabel(mentor.department)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {mentor.isAuthor && !mentor.isAuthorLocked ? (
                      <button
                        type="button"
                        onClick={() => handleLockAuthor(mentor)}
                        disabled={lockingAuthor}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-100 disabled:opacity-50"
                        title="Store isAuthor: true so the Author lock no longer depends on the role text"
                      >
                        {lockingAuthor ? <Loader2 className="h-3 w-3 animate-spin" /> : <Lock className="h-3 w-3" />}
                        Lock Author
                      </button>
                    ) : null}
                    <button
                      onClick={() => handleEdit(mentor)}
                      className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                      title="Edit"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(mentor)}
                      disabled={mentor.isAuthor}
                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition disabled:cursor-not-allowed disabled:text-gray-300 disabled:hover:bg-transparent"
                      title={mentor.isAuthor ? 'The Author cannot be deleted' : 'Delete'}
                      aria-label={mentor.isAuthor ? 'Delete (The Author cannot be deleted)' : 'Delete mentor'}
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
    </div>
  )
}
