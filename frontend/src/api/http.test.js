import { beforeEach, describe, expect, it, vi } from 'vitest'

const phanHoi = (status, body = {}) =>
    Promise.resolve({ ok: status < 400, status, statusText: 'x', json: () => Promise.resolve(body) })

async function nap() {
    vi.resetModules()
    sessionStorage.setItem('edunest.tokens', JSON.stringify({
        accessToken: 'AT', refreshToken: 'RT', accessExp: Date.now() + 600_000, refreshExp: Date.now() + 900_000,
    }))
    const store = await import('../auth/tokenStore')
    const http = await import('./http')
    return { store, http }
}

beforeEach(() => {
    sessionStorage.clear()
    vi.restoreAllMocks()
})

describe('api()', () => {
    it('gắn Bearer token vào request', async () => {
        const { http } = await nap()
        const f = vi.fn(() => phanHoi(200, { ok: 1 }))
        vi.stubGlobal('fetch', f)
        await http.api('/api/lop')
        expect(f.mock.calls[0][1].headers.Authorization).toBe('Bearer AT')
    })

    it('401 từ backend: xoá phiên và để lại thông báo hết phiên', async () => {
        const { http, store } = await nap()
        vi.stubGlobal('fetch', vi.fn(() => phanHoi(401, { message: 'x' })))
        await expect(http.api('/api/lop')).rejects.toMatchObject({ status: 401 })
        expect(store.getTokens()).toBeNull()
        expect(store.consumeFlash()).toMatch(/hết hạn/)
    })

    it('403 không làm mất phiên (chỉ là không đủ quyền)', async () => {
        const { http, store } = await nap()
        vi.stubGlobal('fetch', vi.fn(() => phanHoi(403, { message: 'cấm' })))
        await expect(http.api('/api/hoa-don')).rejects.toMatchObject({ status: 403 })
        expect(store.getTokens()).not.toBeNull()
    })

    it('lỗi mạng trả ApiError status 0', async () => {
        const { http } = await nap()
        vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('down'))))
        await expect(http.api('/api/lop')).rejects.toMatchObject({ status: 0 })
    })
})