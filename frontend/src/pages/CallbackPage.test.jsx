import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => {
    sessionStorage.clear()
    vi.resetModules()
})

async function veTrang(url) {
    const { default: CallbackPage } = await import('./CallbackPage')
    return render(
        <MemoryRouter initialEntries={[url]}>
            <Routes>
                <Route path="/auth/callback" element={<CallbackPage />} />
                <Route path="/app" element={<p>VAO-UNG-DUNG</p>} />
                <Route path="/login" element={<p>TRANG-LOGIN</p>} />
            </Routes>
        </MemoryRouter>,
    )
}

describe('CallbackPage', () => {
    it('state sai: hiện lỗi và có đường quay lại đăng nhập', async () => {
        sessionStorage.setItem('edunest.pkce', JSON.stringify({ state: 'dung', verifier: 'v', returnTo: '/app' }))
        await veTrang('/auth/callback?code=abc&state=sai')
        expect((await screen.findByRole('alert')).textContent).toMatch(/không hợp lệ/)
        expect(screen.getByText('Quay lại trang đăng nhập')).toBeTruthy()
    })

    it('thành công: đổi code rồi chuyển vào /app', async () => {
        sessionStorage.setItem('edunest.pkce', JSON.stringify({ state: 'dung', verifier: 'v', returnTo: '/app' }))
        vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
            ok: true, json: () => Promise.resolve({
                access_token: 'AT', refresh_token: 'RT', expires_in: 900, refresh_expires_in: 1800,
            }),
        })))
        await veTrang('/auth/callback?code=abc&state=dung')
        await waitFor(() => expect(screen.getByText('VAO-UNG-DUNG')).toBeTruthy())
    })
})