import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => {
    sessionStorage.clear()
    vi.stubEnv('DEV', false) // giả lập bản build production
    vi.stubEnv('VITE_USE_MOCK', 'true') // kể cả khi ai đó vô tình đặt cờ này
    vi.resetModules()
})
afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
})

async function veApp(duongDan: string) {
    const { default: App } = await import('./App')
    const { AuthProvider } = await import('./auth/AuthContext')
    return render(
        <MemoryRouter initialEntries={[duongDan]}>
            <AuthProvider>
                <App />
            </AuthProvider>
        </MemoryRouter>,
    )
}

describe('Bản production không thể bỏ qua đăng nhập hoặc thấy dữ liệu demo', () => {
    for (const duong of ['/app', '/app/hoc-phi', '/app/kiem-toan', '/legacy', '/']) {
        it(`chưa đăng nhập vào ${duong} thì bị đưa về trang đăng nhập`, async () => {
            await veApp(duong)
            expect(await screen.findByRole('button', { name: 'Đăng nhập' })).toBeTruthy()
            expect(screen.queryByText(/Pháp Anh/)).toBeNull()
            expect(screen.queryByText('Dữ liệu demo')).toBeNull()
            expect(screen.queryByLabelText('Vai trò demo')).toBeNull()
        })
    }
})