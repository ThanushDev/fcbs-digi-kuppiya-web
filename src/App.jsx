import { useEffect, lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { ThemeProvider } from './contexts/ThemeContext'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ToastProvider } from './contexts/ToastContext'
import { AdsProvider } from './contexts/AdsContext'
import { ProtectedRoute, PublicOnlyRoute } from './components/layout/ProtectedRoute'
import { AnalyticsTracker } from './components/routing/PageViewReporter'
import AdminLayout from './components/layout/AdminLayout'
import StudentLayout from './components/layout/StudentLayout'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import ForgotPassword from './pages/auth/ForgotPassword'
import Home from './pages/landing/Home'
import FirstTimeSetup from './pages/setup/FirstTimeSetup'
import Dashboard from './pages/student/Dashboard'
import SubjectList from './pages/student/SubjectList'
import SubjectDetail from './pages/student/SubjectDetail'
import QuizList from './pages/student/QuizList'
import QuizTake from './pages/student/QuizTake'
import QuizResult from './pages/student/QuizResult'
import SearchResults from './pages/student/SearchResults'
import Profile from './pages/student/Profile'
import GPACalculatorWrapper from './pages/student/GPACalculatorWrapper'
import ToolsHub from './components/tools/ToolsHub'
import ToolsRouter from './components/tools/ToolsRouter'
import AttendanceCalculator from './pages/student/AttendanceCalculator'
import CACalculator from './pages/student/CACalculator'
import FinanceTracker from './pages/student/FinanceTracker'
import StudentImportantDocuments from './pages/student/ImportantDocuments'
import SemesterResults from './pages/student/SemesterResults'
import ExamResultsUpload from './pages/admin/ExamResultsUpload'
import TimetableManagement from './pages/admin/TimetableManagement'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminImportantDocuments from './pages/admin/ImportantDocuments'
import AdminAdManagement from './pages/admin/AdManagement'
import EventManagement from './pages/admin/EventManagement'
import SemesterManagement from './pages/admin/SemesterManagement'
import SubjectManagement from './pages/admin/SubjectManagement'
import ChapterManagement from './pages/admin/ChapterManagement'
import PastPaperManagement from './pages/admin/PastPaperManagement'
import ShortNoteManagement from './pages/admin/ShortNoteManagement'
import VideoManagement from './pages/admin/VideoManagement'
import BatchManagement from './pages/admin/BatchManagement'
import CommentManagement from './pages/admin/CommentManagement'
import QuizManagement from './pages/admin/QuizManagement'
import QuizEditor from './pages/admin/QuizEditor'
import SuperAdminDashboard from './pages/super-admin/SuperAdminDashboard'
import AdminManagement from './pages/super-admin/AdminManagement'
import UserManagement from './pages/super-admin/UserManagement'
import PrivacyPolicy from './pages/student/PrivacyPolicy'
import MentorManager from './pages/admin/MentorManager'
import HeroSloganManager from './pages/admin/HeroSloganManager'
const PublicInAppTool = lazy(() => import('./pages/publicTools/PublicInAppTool'))
const PublicPrivacy = lazy(() => import('./pages/public/Privacy'))

function NavigationGuard({ children }) {
  const { user, needsProfileSetup, needsFaceVerification } = useAuth()
  const location = useLocation()

  if (user && (needsProfileSetup || needsFaceVerification) && location.pathname !== '/setup') {
    return <Navigate to="/setup" replace />
  }

  return children
}

export default function App() {
  useEffect(() => {
    // Purge legacy game/simulation state from user storage
    localStorage.removeItem('FCBS_EXECUTIVE_SIM_V2')
    localStorage.removeItem('FCBS_GAME_SAVE_V1')
  }, [])

  return (
    <ThemeProvider>
      <AnalyticsTracker />
      <AuthProvider>
        <ToastProvider>
          <AdsProvider>
            <Routes>
            {/* Public Routes */}
            <Route element={<PublicOnlyRoute />}>
              <Route index element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
            </Route>

            {/* Public Privacy page (no auth guard - available to logged-out AND logged-in users) */}
            <Route
              path="/privacy"
              element={
                <Suspense fallback={<div className="p-10 text-center">Loading.</div>}>
                  <PublicPrivacy />
                </Suspense>
              }
            />

            {/* Setup Page Route */}
            <Route path="/setup" element={<FirstTimeSetup />} />

            {/* Student & Shared Protected Routes */}
            <Route element={
              <NavigationGuard>
                <ProtectedRoute allowedRoles={['student', 'admin', 'super_admin']} />
              </NavigationGuard>
            }>
              <Route element={<StudentLayout />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/dashboard/subjects/:semesterId" element={<SubjectList />} />
                <Route path="/dashboard/subjects/:semesterId/subject/:subjectId" element={<SubjectDetail />} />
                <Route path="/dashboard/search" element={<SearchResults />} />
                <Route path="/dashboard/quizzes" element={<QuizList />} />
                <Route path="/dashboard/quizzes/:quizId" element={<QuizTake />} />
                <Route path="/dashboard/quizzes/:quizId/result/:attemptId" element={<QuizResult />} />
                <Route path="/profile" element={<Profile />} />

                <Route path="/dashboard/tools" element={<ToolsHub />} />
                <Route path="/dashboard/tools/:toolId" element={<ToolsRouter />} />
                <Route path="/dashboard/gpa" element={<GPACalculatorWrapper />} />
                <Route path="/dashboard/attendance" element={<AttendanceCalculator />} />
                <Route path="/dashboard/ca" element={<CACalculator />} />
                <Route path="/dashboard/finance" element={<FinanceTracker />} />
                <Route path="/dashboard/documents" element={<StudentImportantDocuments />} />
                <Route path="/dashboard/semester-results" element={<SemesterResults />} />
                <Route path="/privacy" element={<PrivacyPolicy />} />
              </Route>
            </Route>

            {/* Admin Protected Routes */}
            <Route element={
              <NavigationGuard>
                <ProtectedRoute allowedRoles={['admin', 'super_admin']} />
              </NavigationGuard>
            }>
<Route element={<AdminLayout />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/semesters" element={<SemesterManagement />} />
                <Route path="/admin/subjects" element={<SubjectManagement />} />
                <Route path="/admin/mentors" element={<MentorManager />} />
                <Route path="/admin/hero-slogans" element={<HeroSloganManager />} />
                <Route path="/admin/events" element={<EventManagement />} />
                <Route path="/admin/documents" element={<AdminImportantDocuments />} />
                <Route path="/admin/ads" element={<AdminAdManagement />} />
                <Route path="/admin/chapters" element={<ChapterManagement />} />
                <Route path="/admin/past-papers" element={<PastPaperManagement />} />
                <Route path="/admin/short-notes" element={<ShortNoteManagement />} />
                <Route path="/admin/videos" element={<VideoManagement />} />
                <Route path="/admin/comments" element={<CommentManagement />} />
                <Route path="/admin/batches" element={<BatchManagement />} />
                <Route path="/admin/comments" element={<CommentManagement />} />
                <Route path="/admin/quizzes" element={<QuizManagement />} />
                <Route path="/admin/quizzes/:quizId/questions" element={<QuizEditor />} />
                <Route path="/admin/exam-results" element={<ExamResultsUpload />} />
                <Route path="/admin/timetable" element={<TimetableManagement />} />
                <Route path="/admin/super/dashboard" element={<SuperAdminDashboard />} />
                <Route path="/admin/super/admins" element={<AdminManagement />} />
                <Route path="/admin/super/users" element={<UserManagement />} />
              </Route>
            </Route>

            {/* Public tools (no auth guard) */}
            <Route path="/tools/:toolId" element={<Suspense fallback={<div className="p-10 text-center">Loading…</div>}><PublicInAppTool /></Suspense>} />

            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </AdsProvider>
      </ToastProvider>
    </AuthProvider>
  </ThemeProvider>
  )
}
