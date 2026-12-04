import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './auth/ProtectedRoute'
import { USE_MOCK } from './lib/env'
import CallbackPage from './pages/CallbackPage'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'

// Giao diện mới được tải động: bản thật (USE_MOCK = false) không bao giờ tải phần này.
const NewApp = lazy(() => import('./features/shell/NewApp'))

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/auth/callback" element={<CallbackPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Giao diện cũ: đầy đủ chức năng thật, dùng cho đến khi từng màn hình mới được nối backend */}
      <Route path="/legacy" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />

      {/* Giao diện mới: hiện chỉ bật ở chế độ demo (npm run dev). Bản thật chuyển về giao diện cũ. */}
      <Route
        path="/app/*"
        element={
          USE_MOCK ? (
            <ProtectedRoute allowDemo>
              <Suspense fallback={<p style={{ padding: 24 }}>Đang tải giao diện…</p>}>
                <NewApp />
              </Suspense>
            </ProtectedRoute>
          ) : (
            <Navigate to="/legacy" replace />
          )
        }
      />

      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  )
}