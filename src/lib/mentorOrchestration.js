// Testable orchestration helpers for the MentorManager admin page.
// These mirror the useEffect logic in src/pages/admin/MentorManager.jsx so
// that the behaviours can be exercised with mocked Firestore in tests.
//
// loadMentors: performs the initial read, sets loading false in finally.
// Returns { ok: boolean }.
export async function loadMentors({
  getMentorsFn,
  setMentors,
  setLoadError,
  setLoading,
  showToast,
}) {
  setLoading(true)
  setLoadError(null)
  try {
    const data = await getMentorsFn()
    setMentors(data)
    return { ok: true }
  } catch (error) {
    const code = error?.code || 'unknown'
    const message = error?.message || 'Failed to load mentors'
    setLoadError({ code, message })
    setMentors([])
    if (typeof showToast === 'function') {
      showToast(`Failed to load mentors: ${code}`, 'error')
    }
    return { ok: false }
  } finally {
    setLoading(false)
  }
}

// autoSyncPublicMentors: runs the guarded auto-sync exactly once after a
// successful load. Does nothing while loading or on load error. Sets the guard
// only when sync actually starts. Sync failure is isolated: it never clears
// the mentor list. Returns { ran: boolean }.
export async function autoSyncPublicMentors({
  guard,
  loading,
  loadError,
  getMentorsFn,
  getPublicMentorsFn,
  syncFn,
  setPublicSyncStatus,
  showToast,
  mentors,
}) {
  if (!guard || guard.current) return { ran: false }
  if (loading) return { ran: false }
  if (loadError) return { ran: false }

  guard.current = true

  try {
    const [adminMentors, publicMentors] = await Promise.all([
      (getMentorsFn ? getMentorsFn() : Promise.resolve([])),
      (getPublicMentorsFn ? getPublicMentorsFn().catch(() => []) : Promise.resolve([])),
    ])
    if (adminMentors.length !== publicMentors.length) {
      await syncFn()
    } else {
      if (typeof setPublicSyncStatus === 'function') {
        setPublicSyncStatus({ publicCount: publicMentors.length, totalCount: adminMentors.length })
      }
    }
    return { ran: true }
  } catch (err) {
    if (typeof showToast === 'function') {
      showToast(
        'Public list sync failed: ' + (err?.code || err?.message || 'unknown') + '. Deploy firestore rules.',
        'error'
      )
    }
    if (typeof setPublicSyncStatus === 'function') {
      setPublicSyncStatus({ publicCount: 0, totalCount: (mentors || []).length })
    }
    return { ran: true }
  }
}

export default { loadMentors, autoSyncPublicMentors }
