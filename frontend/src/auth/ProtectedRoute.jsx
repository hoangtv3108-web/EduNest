import { Navigate, useLocation } from 'react-router-dom'
import { USE_MOCK } from '../lib/env'
import { useAuth } from './AuthContext'

/**
 * allowDemo: chỉ khi chạy `npm run dev` ở chế độ demo (USE_MOCK) mới cho vào không cần đăng nhập.
 * Bản build production luôn có USE_MOCK = false nên không thể bỏ qua đăng nhập.
 */
export default function ProtectedRoute({ children, allowDemo = false }) {
    const { isAuthenticated } = useAuth()
    const location = useLocation()
    if (!isAuthenticated && !(allowDemo && USE_MOCK)) {
        return <Navigate to="/login" replace state={{ from: location.pathname }} />
    }
    return children
}