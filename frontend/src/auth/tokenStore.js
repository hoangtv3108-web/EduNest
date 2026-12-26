import { CLIENT_ID, KEYCLOAK_URL, REALM } from '../config'
import { challengeFor, randomString } from './pkce'

const STORAGE_KEY = 'edunest.tokens'
const PKCE_KEY = 'edunest.pkce'
const FLASH_KEY = 'edunest.flash'
const BASE = `${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect`
const listeners = new Set()

let tokens = readStorage()
let refreshing = null
/** Tách việc chuyển trang ra để kiểm thử được. */
export const dieuHuong = { di: (url) => window.location.assign(url) }
const callbackRuns = new Map() // chống chạy 2 lần (StrictMode) vì authorization code chỉ dùng được một lần

export class AuthError extends Error {
    constructor(code, message) {
        super(message)
        this.code = code
    }
}

function readStorage() {
    try {
        return JSON.parse(sessionStorage.getItem(STORAGE_KEY))
    } catch {
        return null
    }
}

function setTokens(next) {
    tokens = next
    if (next) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    else sessionStorage.removeItem(STORAGE_KEY)
    listeners.forEach((fn) => fn())
}

export function getTokens() {
    return tokens
}

export function subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
}

/** Thông báo một lần hiển thị ở trang đăng nhập (ví dụ "phiên đã hết hạn"). */
export function consumeFlash() {
    const msg = sessionStorage.getItem(FLASH_KEY)
    if (msg) sessionStorage.removeItem(FLASH_KEY)
    return msg
}

/** Phiên không còn dùng được (token bị thu hồi/hết hạn): xoá token, nhờ ProtectedRoute đưa về /login. */
export function expireSession(message = 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.') {
    sessionStorage.setItem(FLASH_KEY, message)
    setTokens(null)
}

async function requestToken(params) {
    let res
    try {
        res = await fetch(`${BASE}/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ client_id: CLIENT_ID, ...params }),
        })
    } catch {
        throw new AuthError('network', 'Không kết nối được máy chủ đăng nhập')
    }
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
        if (data.error === 'invalid_grant') {
            throw new AuthError('invalid_grant', 'Phiên đăng nhập không còn hiệu lực, vui lòng đăng nhập lại')
        }
        throw new AuthError('server', 'Không đăng nhập được, vui lòng thử lại sau')
    }
    const now = Date.now()
    return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        accessExp: now + data.expires_in * 1000,
        refreshExp: now + data.refresh_expires_in * 1000,
    }
}

const redirectUri = () => `${window.location.origin}/auth/callback`

/**
 * Chuyển sang trang đăng nhập của Keycloak (Authorization Code + PKCE S256).
 * Mật khẩu chỉ được nhập trên trang của Keycloak, không đi qua mã nguồn của ứng dụng này.
 */
export async function startLogin({ returnTo = '/app', loginHint } = {}) {
    const state = randomString(16)
    const verifier = randomString(48)
    sessionStorage.setItem(PKCE_KEY, JSON.stringify({ state, verifier, returnTo }))
    const params = new URLSearchParams({
        client_id: CLIENT_ID,
        redirect_uri: redirectUri(),
        response_type: 'code',
        scope: 'openid',
        ui_locales: 'vi',
        state,
        code_challenge: await challengeFor(verifier),
        code_challenge_method: 'S256',
    })
    if (loginHint) params.set('login_hint', loginHint)
    dieuHuong.di(`${BASE}/auth?${params}`)
}

/** Xử lý địa chỉ quay về từ Keycloak (?code=...&state=...). Trả về đường dẫn cần chuyển tới. */
export function completeLogin(search) {
    if (!callbackRuns.has(search)) callbackRuns.set(search, doCompleteLogin(search))
    return callbackRuns.get(search)
}

async function doCompleteLogin(search) {
    const q = new URLSearchParams(search)
    if (q.get('error')) {
        throw new AuthError('denied', 'Đăng nhập không thành công, vui lòng thử lại')
    }
    let saved = null
    try {
        saved = JSON.parse(sessionStorage.getItem(PKCE_KEY))
    } catch {
        saved = null
    }
    const code = q.get('code')
    if (!saved || !code || q.get('state') !== saved.state) {
        throw new AuthError('state', 'Yêu cầu đăng nhập không hợp lệ hoặc đã hết hạn, vui lòng thử lại')
    }
    sessionStorage.removeItem(PKCE_KEY)
    setTokens(
        await requestToken({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri(),
            code_verifier: saved.verifier,
        }),
    )
    return saved.returnTo || '/app'
}

/** Xoá phiên cục bộ rồi đăng xuất phiên SSO trên Keycloak, quay lại trang /login. */
export function logout() {
    setTokens(null)
    const params = new URLSearchParams({
        client_id: CLIENT_ID,
        post_logout_redirect_uri: `${window.location.origin}/login`,
    })
    dieuHuong.di(`${BASE}/logout?${params}`)
}

/** Trả access token còn hạn; tự làm mới nếu sắp hết hạn; trả null nếu phải đăng nhập lại. */
export async function getAccessToken() {
    if (!tokens) return null
    if (tokens.accessExp - Date.now() > 30_000) return tokens.accessToken
    if (tokens.refreshExp - Date.now() < 5_000) {
        expireSession()
        return null
    }
    const active = tokens
    if (refreshing?.session === active) return refreshing.promise

    const pending = requestToken({ grant_type: 'refresh_token', refresh_token: active.refreshToken })
        .then((next) => {
            if (tokens !== active) return null
            setTokens(next)
            return next.accessToken
        })
        .catch(() => {
            if (tokens === active) expireSession()
            return null
        })
        .finally(() => {
            if (refreshing?.promise === pending) refreshing = null
        })
    refreshing = { session: active, promise: pending }
    return pending
}
