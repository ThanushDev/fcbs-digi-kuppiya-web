import { useState, useEffect, useRef } from 'react'
import { collection, getDocs, query, where, addDoc, deleteDoc, doc } from 'firebase/firestore'
import { db } from '../../services/firebase'
import { useAuth } from '../../contexts/AuthContext'
import { useAds } from '../../contexts/AdsContext'
import { Link } from 'react-router-dom'
import { Bell, ClipboardList, Trash2, Rocket, BookOpen, BookText, FileText, Video, Calendar, Clock, FileSpreadsheet, UserRound } from 'lucide-react'

export default function AdminDashboard() {
  const { userData } = useAuth()
  const { tryShowAd, loading: adsLoading } = useAds()
  const adTriggeredRef = useRef(false)
  const [stats, setStats] = useState({ users: 0, bms: 0, lcs: 0, semesters: 0, subjects: 0 })
  useEffect(() => { if (!adsLoading && !adTriggeredRef.current) { adTriggeredRef.current = true; const t = setTimeout(() => tryShowAd(), 600); return () => clearTimeout(t) } }, [adsLoading, tryShowAd])
  
  // Notification States (added targetDepartment)
  const [notifications, setNotifications] = useState([])
  const [noticeForm, setNoticeForm] = useState({ title: '', message: '', targetBatch: 'all', targetDepartment: 'all', type: 'notice', zoomLink: '' })
  const [submitting, setSubmitting] = useState(false)

  // Dynamic Batches State
  const [dbBatches, setDbBatches] = useState([])

  const loadData = async () => {
    try {
      // Load only active batches
      let batchList = [];
      try {
        const batchesRef = collection(db, 'batchPermissions')
        const q = query(batchesRef, where('active', '==', true))
        const batchSnap = await getDocs(q)
        
        batchList = batchSnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        batchList.sort((a, b) => {
          const dateA = a.createdAt?.seconds ? a.createdAt.seconds : 0;
          const dateB = b.createdAt?.seconds ? b.createdAt.seconds : 0;
          return dateB - dateA;
        });

        setDbBatches(batchList)
      } catch (batchErr) {
        console.error("Batches Fetch Error:", batchErr)
      }

      // Load remaining stats and notifications in parallel
      const [usersSnap, bmsSnap, lcsSnap, semSnap, subSnap, notifSnap] = await Promise.all([
        getDocs(collection(db, 'users')),
        getDocs(query(collection(db, 'users'), where('department', '==', 'bms'))),
        getDocs(query(collection(db, 'users'), where('department', '==', 'lcs'))),
        getDocs(collection(db, 'semesters')),
        getDocs(collection(db, 'subjects')),
        getDocs(collection(db, 'global_notifications'))
      ])

      setStats({
        users: usersSnap.size,
        bms: bmsSnap.size,
        lcs: lcsSnap.size,
        semesters: semSnap.size,
        subjects: subSnap.size,
      })

      const notifList = notifSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
      notifList.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      setNotifications(notifList)

    } catch (err) {
      console.error("Dashboard general data loading error: ", err)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleNotificationSubmit = async (e) => {
    e.preventDefault()
    if (!noticeForm.title.trim() || !noticeForm.message.trim()) return
    setSubmitting(true)
    try {
      // Send targetDepartment in payload
      await addDoc(collection(db, 'global_notifications'), {
        title: noticeForm.title,
        message: noticeForm.message,
        targetBatch: noticeForm.targetBatch,
        targetDepartment: noticeForm.targetDepartment,
        type: noticeForm.type,
        zoomLink: noticeForm.type === 'zoom' ? noticeForm.zoomLink : '',
        createdAt: new Date().toISOString()
      })
      setNoticeForm({ title: '', message: '', targetBatch: 'all', targetDepartment: 'all', type: 'notice', zoomLink: '' })
      alert('Notification broadcasted successfully!')
      loadData()
    } catch (err) {
      alert('Error creating notification.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteNotification = async (id) => {
    if (!window.confirm('Are you sure you want to delete this notification?')) return
    try {
      await deleteDoc(doc(db, 'global_notifications', id))
      alert('Notification deleted!')
      loadData()
    } catch (err) {
      alert('Error deleting notification.')
    }
  }

  const total = stats.users || 1
  const actions = [
    ['/admin/semesters', 'Semesters', BookOpen], ['/admin/subjects', 'Subjects', BookText],
    ['/admin/chapters', 'Chapters', FileText], ['/admin/videos', 'Videos', Video],
    ['/admin/exam-results', 'Exam results', FileSpreadsheet], ['/admin/timetable', 'Timetable', Clock],
    ['/admin/events', 'Events', Calendar], ['/admin/mentors', 'Mentors', UserRound],
  ]

  return (
    <div className="adx">
      <section className="adx-hero">
        <div>
          <h1>Welcome back, {userData?.firstName || 'Admin'}</h1>
          <p className="adx-total">{stats.users}</p>
          <p>Total users</p>
        </div>
        <div className="adx-split">
          <div className="adx-bar" aria-hidden="true">
            <i style={{ width: `${(stats.bms / total) * 100}%`, background: '#5eead4' }} />
            <i style={{ width: `${(stats.lcs / total) * 100}%`, background: '#fbbf24' }} />
          </div>
          <dl>
            {[['BMS students', stats.bms, '#5eead4'], ['LCS students', stats.lcs, '#fbbf24'], ['Semesters', stats.semesters], ['Subjects', stats.subjects]].map(([label, value, dot]) => (
              <div key={label}>
                <dt>{dot && <span style={{ background: dot }} />}{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <nav className="adx-actions" aria-label="Content management">
        {actions.map(([to, label, Icon]) => (
          <Link key={to} to={to}><Icon className="w-5 h-5" />{label}</Link>
        ))}
      </nav>

      <div className="adx-grid">
        <section className="card adx-panel">
          <h2><Bell className="w-4 h-4" /> Broadcast notification or Zoom</h2>
          <form onSubmit={handleNotificationSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Notification Title</label>
              <input type="text" value={noticeForm.title} onChange={(e) => setNoticeForm({...noticeForm, title: e.target.value})} className="w-full text-sm p-2 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 input-field" placeholder="e.g., New Zoom Meeting Tonight" required />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Message / Description</label>
              <textarea rows="2" value={noticeForm.message} onChange={(e) => setNoticeForm({...noticeForm, message: e.target.value})} className="w-full text-sm p-2 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 resize-none input-field" placeholder="Enter notice details..." required />
            </div>
            
            {/* Target Batch and Target Department row */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Target Batch</label>
                <select value={noticeForm.targetBatch} onChange={(e) => setNoticeForm({...noticeForm, targetBatch: e.target.value})} className="w-full text-sm p-2 border border-gray-200 rounded-lg bg-white outline-none select-field">
                  <option value="all">All Batches</option>
                  {dbBatches.map((batch) => (
                    <option key={batch.id} value={batch.batchName}>
                      Batch {batch.batchName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Target Department</label>
                <select value={noticeForm.targetDepartment} onChange={(e) => setNoticeForm({...noticeForm, targetDepartment: e.target.value})} className="w-full text-sm p-2 border border-gray-200 rounded-lg bg-white outline-none select-field">
                  <option value="all">All Departments (Both)</option>
                  <option value="bms">BMS</option>
                  <option value="lcs">LCS</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Type</label>
              <select value={noticeForm.type} onChange={(e) => setNoticeForm({...noticeForm, type: e.target.value})} className="w-full text-sm p-2 border border-gray-200 rounded-lg bg-white outline-none select-field">
                <option value="notice">General Notice</option>
                <option value="zoom">Zoom Meeting</option>
                <option value="resource">New Resource Added</option>
              </select>
            </div>
            
            {noticeForm.type === 'zoom' && (
              <div className="animate-fade-in">
                <label className="block text-xs font-semibold text-gray-600 mb-1">Zoom Invitation Link</label>
                <input type="url" value={noticeForm.zoomLink} onChange={(e) => setNoticeForm({...noticeForm, zoomLink: e.target.value})} className="w-full text-sm p-2 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 input-field" placeholder="https://zoom.us/j/..." required />
              </div>
            )}
            <button type="submit" disabled={submitting} className="w-full py-2 bg-indigo-600 text-white font-bold text-xs rounded-lg hover:bg-indigo-700 transition disabled:opacity-50 btn-primary flex items-center justify-center gap-2">
              {submitting ? 'Broadcasting...' : <><Rocket className="w-3.5 h-3.5" /> Broadcast Announcement</>}
            </button>
          </form>
        </section>
        <section className="card adx-panel">
          <h2><ClipboardList className="w-4 h-4" /> Active broadcasts ({notifications.length})</h2>
          <div className="space-y-3 flex-grow overflow-y-auto max-h-[340px] pr-1">
            {notifications.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-8">No active notifications found.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex justify-between items-start gap-2">
                  <div className="space-y-1">
                    <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ${n.type === 'zoom' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'}`}>
                      {n.type} • Batch: {n.targetBatch} • Dept: {n.targetDepartment || 'all'}
                    </span>
                    <h4 className="text-sm font-bold text-gray-800">{n.title}</h4>
                    <p className="text-xs text-gray-500 line-clamp-2">{n.message}</p>
                    <p className="text-[10px] text-gray-400">{new Date(n.createdAt).toLocaleDateString()}</p>
                  </div>
                  <button onClick={() => handleDeleteNotification(n.id)} className="p-1 text-red-500 hover:bg-red-50 rounded transition">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  )
}