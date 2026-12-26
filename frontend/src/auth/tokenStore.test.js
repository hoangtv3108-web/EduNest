import { beforeEach, describe, expect, it, vi } from 'vitest'

async function nap() {
    vi.resetModules()
    return import('./tokenStore')
}

const tokenOk = { access_token: 'AT', refresh_token: 'RT', expires_in: 900, refresh_expires_in: 1800 }
const phanHoi = (body, ok = true, status = ok ? 200 : 400) =>
    Promise.resolve({ ok, status, json: () => Promise.resolve(body) })

beforeEach(() => {
    sessionStorage.clear()
    vi.restoreAllMocks()
})

describe('startLogin', () => {
    it('chuyển sang Keycloak với PKCE S256, có state và redirect_uri', async () => {
        const m = await nap()
        const di = vi.spyOn(m.dieuHuong, 'di').mockImplementation(() => { })
        await m.startLogin({ returnTo: '/app', loginHint: 'a@b.vn' })
        const url = new URL(di.mock.calls[0][0])
        expect(url.pathname).toBe('/realms/edunest/protocol/openid-connect/auth')
        expect(url.searchParams.get('response_type')).toBe('code')
        expect(url.searchParams.get('code_challenge_method')).toBe('S256')
        expect(url.searchParams.get('ui_locales')).toBe('vi')
        expect(url.searchParams.get('code_challenge')).toBeTruthy()
        expect(url.searchParams.get('redirect_uri')).toBe(`${window.location.origin}/auth/callback`)
        expect(url.searchParams.get('login_hint')).toBe('a@b.vn')
        const saved = JSON.parse(sessionStorage.getItem('edunest.pkce'))
        expect(saved.state).toBe(url.searchParams.get('state'))
        expect(saved.verifier).toBeTruthy()
    })
})

describe('completeLogin', () => {
    async function batDau(m) {
        vi.spyOn(m.dieuHuong, 'di').mockImplementation(() => { })
        await m.startLogin({ returnTo: '/app' })
        return JSON.parse(sessionStorage.getItem('edunest.pkce'))
    }

    it('đổi code lấy token, gửi đúng code_verifier, rồi trả về trang cần tới', async () => {
        const m = await nap()
        const saved = await batDau(m)
        const fetchMock = vi.fn(() => phanHoi(tokenOk))
        vi.stubGlobal('fetch', fetchMock)

        const dich = await m.completeLogin(`?code=abc&state=${saved.state}`)

        expect(dich).toBe('/app')
        const body = fetchMock.mock.calls[0][1].body
        expect(body.get('grant_type')).toBe('authorization_code')
        expect(body.get('code')).toBe('abc')
        expect(body.get('code_verifier')).toBe(saved.verifier)
        expect(m.getTokens().accessToken).toBe('AT')
        expect(sessionStorage.getItem('edunest.pkce')).toBeNull()
    })

    it('gọi hai lần cùng địa chỉ (StrictMode) chỉ đổi code một lần', async () => {
        const m = await nap()
        const saved = await batDau(m)
        const fetchMock = vi.fn(() => phanHoi(tokenOk))
        vi.stubGlobal('fetch', fetchMock)
        const q = `?code=abc&state=${saved.state}`
        await Promise.all([m.completeLogin(q), m.completeLogin(q)])
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('từ chối khi state không khớp (chống CSRF) và không gọi Keycloak', async () => {
        const m = await nap()
        await batDau(m)
        const fetchMock = vi.fn()
        vi.stubGlobal('fetch', fetchMock)
        await expect(m.completeLogin('?code=abc&state=gia-mao')).rejects.toMatchObject({ code: 'state' })
        expect(fetchMock).not.toHaveBeenCalled()
        expect(m.getTokens()).toBeNull()
    })

    it('từ chối khi Keycloak trả error', async () => {
        const m = await nap()
        await expect(m.completeLogin('?error=access_denied')).rejects.toMatchObject({ code: 'denied' })
    })
})

describe('phiên và làm mới token', () => {
    const luuToken = (accessMs, refreshMs, at = 'AT') =>
        sessionStorage.setItem('edunest.tokens', JSON.stringify({
            accessToken: at, refreshToken: 'RT',
            accessExp: Date.now() + accessMs, refreshExp: Date.now() + refreshMs,
        }))

    it('token còn hạn thì dùng luôn, không gọi mạng', async () => {
        luuToken(600_000, 900_000)
        const m = await nap()
        const fetchMock = vi.fn()
        vi.stubGlobal('fetch', fetchMock)
        expect(await m.getAccessToken()).toBe('AT')
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('token sắp hết hạn thì tự làm mới (nhiều request cùng lúc chỉ làm mới một lần)', async () => {
        luuToken(1000, 900_000, 'CU')
        const m = await nap()
        const fetchMock = vi.fn(() => phanHoi(tokenOk))
        vi.stubGlobal('fetch', fetchMock)
        const [a, b] = await Promise.all([m.getAccessToken(), m.getAccessToken()])
        expect(a).toBe('AT')
        expect(b).toBe('AT')
        expect(fetchMock).toHaveBeenCalledTimes(1)
        expect(fetchMock.mock.calls[0][1].body.get('grant_type')).toBe('refresh_token')
    })

    it('làm mới thất bại thì xoá phiên và để lại thông báo cho trang đăng nhập', async () => {
        luuToken(1000, 900_000, 'CU')
        const m = await nap()
        vi.stubGlobal('fetch', vi.fn(() => phanHoi({ error: 'invalid_grant' }, false)))
        expect(await m.getAccessToken()).toBeNull()
        expect(m.getTokens()).toBeNull()
        expect(m.consumeFlash()).toMatch(/hết hạn/)
        expect(m.consumeFlash()).toBeNull()
    })

    it('bỏ kết quả làm mới đang chờ sau khi đăng xuất', async () => {
        luuToken(1000, 900_000, 'CU')
        const m = await nap()
        vi.spyOn(m.dieuHuong, 'di').mockImplementation(() => {})
        let complete
        vi.stubGlobal('fetch', vi.fn(() => new Promise(resolve => { complete = resolve })))

        const pending = m.getAccessToken()
        m.logout()
        complete(await phanHoi(tokenOk))

        expect(await pending).toBeNull()
        expect(m.getTokens()).toBeNull()
        expect(sessionStorage.getItem('edunest.tokens')).toBeNull()
    })

    it('đăng xuất xoá token cục bộ và chuyển tới trang logout của Keycloak', async () => {
        luuToken(600_000, 900_000)
        const m = await nap()
        const di = vi.spyOn(m.dieuHuong, 'di').mockImplementation(() => { })
        m.logout()
        expect(m.getTokens()).toBeNull()
        const url = new URL(di.mock.calls[0][0])
        expect(url.pathname).toBe('/realms/edunest/protocol/openid-connect/logout')
        expect(url.searchParams.get('post_logout_redirect_uri')).toBe(`${window.location.origin}/login`)
    })
})
