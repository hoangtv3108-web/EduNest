import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { AuthProvider } from './auth/AuthContext'

beforeEach(() => sessionStorage.clear())

describe('Các tuyến nghiệp vụ yêu cầu đăng nhập', () => {
    for (const path of ['/app', '/app/hoc-phi', '/app/kiem-toan', '/legacy', '/']) {
        it(`chuyển từ ${path} về đăng nhập khi chưa có phiên`, async () => {
            render(<MemoryRouter initialEntries={[path]}><AuthProvider><App /></AuthProvider></MemoryRouter>)
            expect(await screen.findByRole('button', { name: 'Đăng nhập' })).toBeTruthy()
            expect(screen.queryByText('Dữ liệu demo')).toBeNull()
        })
    }
})
