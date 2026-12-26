import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './auth/ProtectedRoute'
import { LoadingState } from './components/ui/ApiState'
import CallbackPage from './pages/CallbackPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'

const NewApp = lazy(() => import('./features/shell/NewApp'))

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/auth/callback" element={<CallbackPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/legacy" element={<ProtectedRoute><Navigate to="/app" replace /></ProtectedRoute>} />
      <Route path="/app/*" element={
        <ProtectedRoute>
          <Suspense fallback={<LoadingState />}><NewApp /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  )
}
