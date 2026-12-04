import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
})

async function napEnv() {
    vi.resetModules()
    return (await import('./env')).USE_MOCK
}

describe('USE_MOCK', () => {
    it('bật khi chạy dev (mặc định)', async () => {
        expect(await napEnv()).toBe(true)
    })
    it('tắt khi dev nhưng đặt VITE_USE_MOCK=false (dùng backend thật)', async () => {
        vi.stubEnv('VITE_USE_MOCK', 'false')
        expect(await napEnv()).toBe(false)
    })
    it('LUÔN tắt ở bản production, kể cả khi VITE_USE_MOCK=true', async () => {
        vi.stubEnv('DEV', false)
        vi.stubEnv('VITE_USE_MOCK', 'true')
        expect(await napEnv()).toBe(false)
    })
})