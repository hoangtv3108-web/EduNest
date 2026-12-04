import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { consumeFlash } from '../auth/tokenStore'
import AuthLayout from '../components/AuthLayout'

export default function LoginPage() {
    const { isAuthenticated, login } = useAuth()
    const location = useLocation()
    const redirectTo = location.state?.from ?? '/app'
    const [flash] = useState(() => consumeFlash())
    const [error, setError] = useState('')
    const [submitting, setSubmitting] = useState(false)

    if (isAuthenticated) return <Navigate to={redirectTo} replace />

    async function onLogin() {
        setError('')
        setSubmitting(true)
        try {
            await login({ returnTo: redirectTo })
        } catch {
            setError('Không mở được trang đăng nhập, vui lòng thử lại')
            setSubmitting(false)
        }
    }

    return (
        <AuthLayout
            title="Đăng nhập"
            subtitle="Bạn sẽ được chuyển sang trang đăng nhập an toàn của EduNest."
            footer={
                <>
                    Chưa có trung tâm? <Link to="/register">Đăng ký trung tâm</Link>
                </>
            }
        >
            {location.state?.message && <p className="notice">{location.state.message}</p>}
            {flash && <p className="notice" role="status">{flash}</p>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="button" onClick={onLogin} disabled={submitting}>
                {submitting ? 'Đang chuyển trang...' : 'Đăng nhập'}
            </button>
        </AuthLayout>
    )
}