import { useAuth } from '../auth/AuthContext'
import type { VaiTro } from '../types'

export function useSession() {
    const { user, logout } = useAuth() as {
        user: { subject?: string; name?: string; email?: string; tenantId?: string | null; roles: string[] } | null
        logout: () => void
    }
    const roles: string[] = user?.roles ?? []
    const role: VaiTro | null = roles.includes('CENTER_ADMIN') ? 'ADMIN'
        : roles.includes('TEACHER') ? 'TEACHER'
        : roles.includes('PARENT') ? 'PARENT' : null
    return {
        role,
        subject: user?.subject ?? user?.email ?? '',
        userName: user?.name ?? user?.email ?? '',
        tenantId: user?.tenantId ?? '',
        logout,
    }
}
