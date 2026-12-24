import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { ErrorState, Loading } from './components/ui'
import { homeFor, useAuth } from './context/AuthContext'
import DashboardLayout from './layouts/DashboardLayout'
import Landing from './pages/public/Landing'
import Login from './pages/public/Login'
import NotFound from './pages/public/NotFound'
import Register from './pages/public/Register'

// lazy = the browser downloads a page's code only when somebody opens it.
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'))
const People = lazy(() => import('./pages/admin/People'))
const AdminCourses = lazy(() => import('./pages/admin/Courses'))
const AdminAssessments = lazy(() => import('./pages/admin/Assessments'))
const InstructorDashboard = lazy(() => import('./pages/instructor/Dashboard'))
const InstructorCourses = lazy(() => import('./pages/instructor/Courses'))
const InstructorCourse = lazy(() => import('./pages/instructor/CourseDetail'))
const QuestionGenerator = lazy(() => import('./pages/instructor/QuestionGenerator'))
const QuestionBank = lazy(() => import('./pages/instructor/QuestionBank'))
const InstructorAssessments = lazy(() => import('./pages/instructor/Assessments'))
const AssessmentEditor = lazy(() => import('./pages/instructor/AssessmentEditor'))
const Students = lazy(() => import('./pages/instructor/Students'))
const StudentProfile = lazy(() => import('./pages/instructor/StudentProfile'))
const StudentDashboard = lazy(() => import('./pages/student/Dashboard'))
const StudentCourses = lazy(() => import('./pages/student/Courses'))
const StudentCourse = lazy(() => import('./pages/student/CourseDetail'))
const StudentMaterials = lazy(() => import('./pages/student/Materials'))
const StudentAssessments = lazy(() => import('./pages/student/Assessments'))
const Exam = lazy(() => import('./pages/student/Exam'))
const StudentResults = lazy(() => import('./pages/student/Results'))
const Progress = lazy(() => import('./pages/student/Progress'))
const Recommendations = lazy(() => import('./pages/student/Recommendations'))
const Assistant = lazy(() => import('./pages/shared/Assistant'))
const Reports = lazy(() => import('./pages/shared/Reports'))
const ResultDetail = lazy(() => import('./pages/shared/ResultDetail'))
const Profile = lazy(() => import('./pages/shared/Profile'))

/** Lets only one role in. The backend enforces the same rule, so this is for convenience, not security. */
function RequireRole({ role }) {
  const { user, loading, error, retry } = useAuth()
  if (loading) return <Loading label="Opening your dashboard" />
  if (error) return <ErrorState message={error} onRetry={retry} />
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={homeFor(user)} replace />
  return <Suspense fallback={<Loading />}><Outlet /></Suspense>
}

/** Someone who is already logged in does not need the login page. */
function GuestOnly() {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  return user ? <Navigate to={homeFor(user)} replace /> : <Outlet />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route path="/admin" element={<RequireRole role="admin" />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="students" element={<People key="student" role="student" />} />
          <Route path="instructors" element={<People key="instructor" role="instructor" />} />
          <Route path="courses" element={<AdminCourses />} />
          <Route path="assessments" element={<AdminAssessments />} />
          <Route path="reports" element={<Reports />} />
          <Route path="results/:attemptId" element={<ResultDetail />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route path="/instructor" element={<RequireRole role="instructor" />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<InstructorDashboard />} />
          <Route path="courses" element={<InstructorCourses />} />
          <Route path="courses/:courseId" element={<InstructorCourse />} />
          <Route path="generate" element={<QuestionGenerator />} />
          <Route path="questions" element={<QuestionBank />} />
          <Route path="assessments" element={<InstructorAssessments />} />
          <Route path="assessments/new" element={<AssessmentEditor key="new" />} />
          <Route path="assessments/:assessmentId" element={<AssessmentEditor key="edit" />} />
          <Route path="students" element={<Students />} />
          <Route path="students/:studentId" element={<StudentProfile />} />
          <Route path="reports" element={<Reports />} />
          <Route path="results/:attemptId" element={<ResultDetail />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route path="/student" element={<RequireRole role="student" />}>
        <Route path="exam/:attemptId" element={<Exam />} />
        <Route element={<DashboardLayout />}>
          <Route index element={<StudentDashboard />} />
          <Route path="courses" element={<StudentCourses />} />
          <Route path="courses/:courseId" element={<StudentCourse />} />
          <Route path="materials" element={<StudentMaterials />} />
          <Route path="assessments" element={<StudentAssessments />} />
          <Route path="results" element={<StudentResults />} />
          <Route path="results/:attemptId" element={<ResultDetail />} />
          <Route path="progress" element={<Progress />} />
          <Route path="recommendations" element={<Recommendations />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
