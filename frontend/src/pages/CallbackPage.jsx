import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { completeLogin } from '../auth/tokenStore'
import AuthLayout from '../components/AuthLayout'

/** Điểm quay về sau khi đăng nhập ở Keycloak: đổi code lấy token rồi vào ứng dụng. */
export default function CallbackPage() {
    const { search } = useLocation()
    const navigate = useNavigate()
    const [error, setError] = useState('')

    useEffect(() => {
        let huy = false
        completeLogin(search)
            .then((returnTo) => {
                if (!huy) navigate(returnTo, { replace: true })
            })
            .catch((e) => {
                if (!huy) setError(e.message)
            })
        return () => {
            huy = true
        }
    }, [search, navigate])

    return (
        <AuthLayout title="Đang đăng nhập">
            {error ? (
                <>
                    <p className="form-error" role="alert">{error}</p>
                    <p><Link to="/login">Quay lại trang đăng nhập</Link></p>
                </>
            ) : (
                <p role="status">Đang hoàn tất đăng nhập...</p>
            )}
        </AuthLayout>
    )
}