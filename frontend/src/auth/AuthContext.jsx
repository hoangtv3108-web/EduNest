import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { parseJwt } from './jwt'
import { getTokens, logout as doLogout, startLogin, subscribe } from './tokenStore'

const AuthContext = createContext(null)

function userFromTokens(tokens) {
    if (!tokens) return null
    try {
        const c = parseJwt(tokens.accessToken)
        return {
            subject: c.sub,
            email: c.email ?? c.preferred_username,
            name: c.name ?? c.given_name ?? c.email,
            tenantId: c.tenant_id ?? null,
            roles: c.realm_access?.roles ?? [],
        }
    } catch {
        return null
    }
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => userFromTokens(getTokens()))

    // Token bị xoá (hết hạn, đăng xuất...) thì cập nhật giao diện.
    useEffect(() => subscribe(() => setUser(userFromTokens(getTokens()))), [])

    // login({ returnTo, loginHint }): chuyển sang trang đăng nhập của Keycloak.
    const login = useCallback((options) => startLogin(options), [])
    const logout = useCallback(() => doLogout(), [])

    const value = useMemo(
        () => ({ user, isAuthenticated: user !== null, login, logout }),
        [user, login, logout],
    )
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
    const ctx = useContext(AuthContext)
    if (!ctx) throw new Error('useAuth phải nằm trong AuthProvider')
    return ctx
}