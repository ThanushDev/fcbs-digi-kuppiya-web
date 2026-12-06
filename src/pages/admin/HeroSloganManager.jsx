import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle, Check, Languages, Loader2, Pause, Pencil, Play, Plus,
  RotateCw, Search, Trash2, X,
} from 'lucide-react'

import { useToast } from '../../contexts/ToastContext'
import {
  addHeroSlogans,
  deleteHeroSlogan,
  getHeroSlogansOnce,
  heroSloganErrorMessage,
  saveHeroInterval,
  toggleHeroSlogan,
  updateHeroSlogan,
} from '../../services/heroSlogans'
import {
  HERO_SLOGANS_MAX_TEXT,
  HERO_SLOGANS_SOFT_CAP,
  SLOGAN_LANGS,
  SLOGAN_LANG_LABELS,
  SLOGAN_TEXT_CLASS,
  clampInterval,
  clearHeroSlogansCache,
  detectLanguage,
  getActiveSlogans,
  normalizeSettings,
  previewBulkAdd,
  validateInterval,
  validateSloganText,
} from '../../lib/heroSlogans'

const EMPTY_FORM = { text: '', lang: 'auto' }

function LanguageBadge({ lang }) {
  return (
    <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700">
      {SLOGAN_LANG_LABELS[lang] || lang}
    </span>
  )
}

export default function HeroSloganManager() {
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [settings, setSettings] = useState({ intervalSeconds: 5, slogans: [] })

  const [intervalInput, setIntervalInput] = useState('5')
  const [savingInterval, setSavingInterval] = useState(false)

  const [form, setForm] = useState(EMPTY_FORM)
  const [adding, setAdding] = useState(false)

  const [bulkText, setBulkText] = useState('')
  const [bulkSaving, setBulkSaving] = useState(false)

  const [search, setSearch] = useState('')
  const [langFilter, setLangFilter] = useState('all')

  const [editingId, setEditingId] = useState(null)
  const [editText, setEditText] = useState('')
  const [editLang, setEditLang] = useState('auto')
  const [savingEdit, setSavingEdit] = useState(false)

  const [busyId, setBusyId] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [previewIndex, setPreviewIndex] = useState(0)
  const [previewing, setPreviewing] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const data = await getHeroSlogansOnce()
        if (cancelled) return
        const normalized = normalizeSettings(data)
        setSettings(normalized)
        setIntervalInput(String(normalized.intervalSeconds))
      } catch (error) {
        if (!cancelled) setLoadError(heroSloganErrorMessage(error))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const applyServerResult = (payload) => {
    const normalized = normalizeSettings(payload)
    setSettings(normalized)
    setIntervalInput(String(normalized.intervalSeconds))
  }

  const totalCount = settings.slogans.length
  const activeCount = settings.slogans.filter((slogan) => slogan.active).length
  const atSoftCap = totalCount >= HERO_SLOGANS_SOFT_CAP

  const filteredSlogans = useMemo(() => {
    const query = search.trim().toLowerCase()
    return settings.slogans.filter((slogan) => {
      if (langFilter !== 'all' && slogan.lang !== langFilter) return false
      if (!query) return true
      return String(slogan.text).toLowerCase().includes(query)
    })
  }, [settings.slogans, search, langFilter])

  const previewSlogans = useMemo(() => getActiveSlogans(settings), [settings])
  const previewSlogan = previewSlogans[previewIndex] || null

  useEffect(() => {
    setPreviewIndex((index) =>
      previewSlogans.length ? Math.min(index, previewSlogans.length - 1) : 0
    )
  }, [previewSlogans.length])

  useEffect(() => {
    if (!previewing || previewSlogans.length <= 1) return undefined
    const ms = clampInterval(settings.intervalSeconds) * 1000
    const timer = setInterval(() => {
      setPreviewIndex((index) => (index + 1) % previewSlogans.length)
    }, ms)
    return () => clearInterval(timer)
  }, [previewing, previewSlogans.length, settings.intervalSeconds])

  const detectedLang = detectLanguage(form.text)
  const effectiveLang = form.lang === 'auto' ? detectedLang : form.lang
  const bulkPreview = useMemo(
    () => previewBulkAdd(bulkText, settings.slogans),
    [bulkText, settings.slogans]
  )
  const bulkSkipped = bulkPreview.lines.filter((line) => line.status === 'skip').length

  async function handleSaveInterval(event) {
    event.preventDefault()
    const error = validateInterval(Number(intervalInput))
    if (error) {
      showToast(error, 'error')
      return
    }
    setSavingInterval(true)
    try {
      const updated = await saveHeroInterval(Number(intervalInput))
      applyServerResult(updated)
      showToast('Rotation interval saved.', 'success')
    } catch (error) {
      showToast(heroSloganErrorMessage(error), 'error')
    } finally {
      setSavingInterval(false)
    }
  }

  async function handleAdd(event) {
    event.preventDefault()
    if (atSoftCap) {
      showToast(`Soft cap reached (${HERO_SLOGANS_SOFT_CAP} slogans). Delete some first.`, 'error')
      return
    }
    const error = validateSloganText(form.text, settings.slogans)
    if (error) {
      showToast(error, 'error')
      return
    }
    setAdding(true)
    try {
      const before = settings.slogans.length
      const updated = await addHeroSlogans([{ text: form.text, lang: effectiveLang }])
      applyServerResult(updated)
      setForm(EMPTY_FORM)
      if (updated.slogans.length > before) {
        showToast('Slogan added.', 'success')
      } else {
        showToast('Not added: it may already exist or the soft cap was reached.', 'info')
      }
    } catch (error) {
      showToast(heroSloganErrorMessage(error), 'error')
    } finally {
      setAdding(false)
    }
  }

  async function handleBulkAdd() {
    if (atSoftCap) {
      showToast(`Soft cap reached (${HERO_SLOGANS_SOFT_CAP} slogans). Delete some first.`, 'error')
      return
    }
    if (bulkPreview.addable.length === 0) {
      showToast('Nothing to add: every line is empty, too long or a duplicate.', 'info')
      return
    }
    setBulkSaving(true)
    try {
      const before = settings.slogans.length
      const updated = await addHeroSlogans(
        bulkPreview.addable.map((slogan) => ({ text: slogan.text, lang: slogan.lang }))
      )
      applyServerResult(updated)
      const added = updated.slogans.length - before
      showToast(`${added} slogan(s) added.`, added > 0 ? 'success' : 'info')
      setBulkText('')
    } catch (error) {
      showToast(heroSloganErrorMessage(error), 'error')
    } finally {
      setBulkSaving(false)
    }
  }

  function startEdit(slogan) {
    setEditingId(slogan.id)
    setEditText(slogan.text)
    setEditLang(slogan.lang)
  }

  async function handleSaveEdit(slogan) {
    const others = settings.slogans.filter((item) => item.id !== slogan.id)
    const error = validateSloganText(editText, others)
    if (error) {
      showToast(error, 'error')
      return
    }
    setSavingEdit(true)
    try {
      const lang = editLang === 'auto' ? detectLanguage(editText) : editLang
      const updated = await updateHeroSlogan(slogan.id, { text: editText, lang })
      applyServerResult(updated)
      setEditingId(null)
      showToast('Slogan updated.', 'success')
    } catch (error) {
      showToast(heroSloganErrorMessage(error), 'error')
    } finally {
      setSavingEdit(false)
    }
  }

  async function handleToggle(slogan) {
    setBusyId(slogan.id)
    try {
      const updated = await toggleHeroSlogan(slogan.id)
      applyServerResult(updated)
    } catch (error) {
      showToast(heroSloganErrorMessage(error), 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(slogan) {
    if (!window.confirm(`Delete "${slogan.text}"?`)) return
    setBusyId(slogan.id)
    setDeleteError('')
    try {
      const updated = await deleteHeroSlogan(slogan.id)
      applyServerResult(updated)
      showToast('Slogan deleted.', 'success')
    } catch (error) {
      const message = heroSloganErrorMessage(error)
      setDeleteError(`Could not delete "${slogan.text}": ${message}`)
      showToast(message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  function handleClearLandingCache() {
    const cleared = clearHeroSlogansCache()
    if (cleared) {
      showToast('Landing cache cleared in this browser. Reload the landing page to see current slogans.', 'success')
    } else {
      showToast('This browser does not allow clearing the landing cache.', 'error')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading hero slogans…
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
        <div className="flex items-center gap-2 font-semibold">
          <AlertCircle className="h-5 w-5" /> Could not load hero slogans
        </div>
        <p className="mt-2 text-sm">{loadError}</p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hero slogans</h1>
          <p className="mt-1 text-sm text-slate-500">
            Rotating text for the landing hero, in Sinhala, Tamil and English.
          </p>
        </div>
        <button
          type="button"
          onClick={handleClearLandingCache}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          title="Removes the cached landing copy in this browser. Other visitors refresh on their next page load."
        >
          <RotateCw className="h-3.5 w-3.5" /> Clear landing cache
        </button>
      </div>

      {/* Interval */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Rotation interval</h2>
            <p className="mt-1 text-xs text-slate-500">
              Visitors get the latest slogans on their next page load. The landing
              page no longer trusts its cached copy without reading Firestore.
            </p>
          </div>
          <form onSubmit={handleSaveInterval} noValidate className="flex items-end gap-2">
            <label className="text-xs font-medium text-slate-600">
              Seconds (2–60)
              <input
                type="number"
                min={2}
                max={60}
                step={1}
                aria-label="Rotation interval seconds"
                value={intervalInput}
                onChange={(event) => setIntervalInput(event.target.value)}
                className="mt-1 block w-28 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={savingInterval}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingInterval ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Save
            </button>
          </form>
        </div>
      </section>

      {atSoftCap && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Soft cap reached: {HERO_SLOGANS_SOFT_CAP} slogans. Delete some before adding more.
        </div>
      )}

      {deleteError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{deleteError}</span>
          <button
            type="button"
            onClick={() => setDeleteError('')}
            aria-label="Dismiss delete error"
            className="rounded p-0.5 text-red-600 hover:bg-red-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Add one */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Add a slogan</h2>
          <form onSubmit={handleAdd} className="mt-3 space-y-3">
            <textarea
              value={form.text}
              onChange={(event) => setForm((prev) => ({ ...prev, text: event.target.value }))}
              rows={3}
              maxLength={HERO_SLOGANS_MAX_TEXT}
              aria-label="New slogan text"
              placeholder="Write a slogan…"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={form.lang}
                aria-label="Slogan language"
                onChange={(event) => setForm((prev) => ({ ...prev, lang: event.target.value }))}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                <option value="auto">Auto-detect</option>
                {SLOGAN_LANGS.map((lang) => (
                  <option key={lang} value={lang}>{SLOGAN_LANG_LABELS[lang]}</option>
                ))}
              </select>
              <LanguageBadge lang={effectiveLang} />
              <span className="ml-auto text-xs text-slate-500">
                {form.text.length}/{HERO_SLOGANS_MAX_TEXT}
              </span>
              <button
                type="submit"
                disabled={adding || atSoftCap}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Add
              </button>
            </div>
          </form>
        </section>

        {/* Live preview */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Live preview</h2>
            {previewSlogan && <LanguageBadge lang={previewSlogan.lang} />}
          </div>
          <div className="mt-3 flex min-h-[160px] items-center justify-center overflow-hidden rounded-xl bg-ink p-5 text-center">
            {previewSlogan ? (
              <span lang={previewSlogan.lang} className={SLOGAN_TEXT_CLASS}>
                {previewSlogan.text}
              </span>
            ) : (
              <span className="text-sm font-medium text-slate-400">
                No active slogans to preview.
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Same responsive style as the landing hero. Long slogans wrap; the limit
            is {HERO_SLOGANS_MAX_TEXT} characters.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewing((value) => !value)}
              disabled={previewSlogans.length <= 1}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {previewing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {previewing ? 'Pause rotation' : 'Preview rotation'}
            </button>
            <button
              type="button"
              onClick={() => setPreviewIndex((index) => (index + 1) % Math.max(1, previewSlogans.length))}
              disabled={previewSlogans.length <= 1}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCw className="h-3.5 w-3.5" /> Next
            </button>
            <span className="text-xs text-slate-500">
              {previewSlogans.length ? `${previewIndex + 1} / ${previewSlogans.length}` : 'Default sentence'}
            </span>
          </div>
        </section>
      </div>

      {/* Bulk add */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">Bulk add</h2>
        <p className="mt-1 text-xs text-slate-500">One slogan per line. Language is auto-detected.</p>
        <textarea
          value={bulkText}
          onChange={(event) => setBulkText(event.target.value)}
          rows={5}
          aria-label="Bulk slogans"
          placeholder={'උගත් අපේ අනාගතය\nகற்றல் எதிர்காலம்\nLearn, build & excel.'}
          className="mt-3 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
        />
        {bulkText.trim() && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
              <span>{bulkPreview.addable.length} will be added</span>
              <span>{bulkSkipped} skipped</span>
            </div>
            <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-xs">
              {bulkPreview.lines.map((line) => (
                <li key={line.index} className="flex items-center gap-2">
                  <span className={line.status === 'add' ? 'text-emerald-600' : 'text-slate-400'}>
                    {line.status === 'add' ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                  </span>
                  <LanguageBadge lang={line.lang} />
                  <span className={line.status === 'add' ? 'text-slate-700' : 'text-slate-400 line-through'}>
                    {line.text || '(empty line)'}
                  </span>
                  {line.reason && <span className="text-[11px] text-slate-400">— {line.reason}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={handleBulkAdd}
            disabled={bulkSaving || atSoftCap || bulkPreview.addable.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {bulkSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Add {bulkPreview.addable.length || ''} slogan(s)
          </button>
        </div>
      </section>

      {/* List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Slogans</h2>
            <p className="mt-1 text-xs text-slate-500">
              {activeCount} active of {totalCount}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search slogans"
                placeholder="Search slogans"
                className="w-52 rounded-xl border border-slate-300 py-2 pl-8 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <select
              value={langFilter}
              aria-label="Filter by language"
              onChange={(event) => setLangFilter(event.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All languages</option>
              {SLOGAN_LANGS.map((lang) => (
                <option key={lang} value={lang}>{SLOGAN_LANG_LABELS[lang]}</option>
              ))}
            </select>
          </div>
        </div>

        {totalCount === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            No slogans yet. The hero shows no slogan until you add one.
          </div>
        ) : filteredSlogans.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            No slogans match this search or language filter.
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {filteredSlogans.map((slogan) => (
              <li key={slogan.id} className="rounded-xl border border-slate-200 p-3">
                {editingId === slogan.id ? (
                  <div className="space-y-2">
                    <textarea
                      value={editText}
                      onChange={(event) => setEditText(event.target.value)}
                      rows={2}
                      maxLength={HERO_SLOGANS_MAX_TEXT}
                      aria-label="Edit slogan text"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={editLang}
                        aria-label="Edit slogan language"
                        onChange={(event) => setEditLang(event.target.value)}
                        className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="auto">Auto-detect</option>
                        {SLOGAN_LANGS.map((lang) => (
                          <option key={lang} value={lang}>{SLOGAN_LANG_LABELS[lang]}</option>
                        ))}
                      </select>
                      <span className="text-xs text-slate-500">
                        {editText.length}/{HERO_SLOGANS_MAX_TEXT}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(slogan)}
                        disabled={savingEdit}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        {savingEdit ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                        Save changes
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <X className="h-3.5 w-3.5" /> Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p lang={slogan.lang} className="break-words text-sm text-slate-800">
                        {slogan.text}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <LanguageBadge lang={slogan.lang} />
                        <span className={slogan.active ? 'text-emerald-600' : 'text-slate-400'}>
                          {slogan.active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggle(slogan)}
                        disabled={busyId === slogan.id}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                      >
                        {slogan.active ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(slogan)}
                        aria-label={`Edit ${slogan.text}`}
                        className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(slogan)}
                        disabled={busyId === slogan.id}
                        aria-label={`Delete ${slogan.text}`}
                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        {busyId === slogan.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="flex items-center gap-2 text-xs text-slate-400">
        <Languages className="h-3.5 w-3.5" />
        Sinhala and Tamil use Noto Sans Sinhala / Noto Sans Tamil; English keeps the hero font.
      </p>
    </div>
  )
}
