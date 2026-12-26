import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import NewApp from './NewApp'

const { session, apiMock } = vi.hoisted(() => ({
    session: { role: 'CENTER_ADMIN' },
    apiMock: vi.fn(async () => []),
}))
vi.mock('../../auth/AuthContext', () => ({
    useAuth: () => ({ user: { roles: [session.role], name: 'Người kiểm thử', tenantId: 'tenant-test' }, logout: vi.fn() }),
}))
vi.mock('../../api/http', () => ({ api: apiMock }))
import { api } from '../../api/http'

function ve(duongDan = '/app') {
    return render(
        <MemoryRouter initialEntries={[duongDan]}>
            <Routes><Route path="/app/*" element={<NewApp />} /></Routes>
        </MemoryRouter>,
    )
}

function phanHoi(path: string) {
    if (path === '/api/tenant/current') return { tenTrungTam: 'Trung tâm từ API' }
    if (path === '/api/tong-quan') return {
        homNay: '2026-12-06',
        chiSo: { tongHocVien: 24, soLopMo: 2, soDenHan: 0, soDungHan: 0, soKhongRoNgayThanhToan: 0, soQuaHan: 0, soNhacLoi: 0 },
        thuTheoThang: [], chuyenCan: [], lichHomNay: [],
    }
    return []
}

afterEach(() => {
    cleanup()
    vi.resetAllMocks()
})

describe('Giao diện dùng nguồn API', () => {
    it('hiện số liệu API và phân biệt kỳ chưa có hóa đơn với số tiền bằng 0', async () => {
        session.role = 'CENTER_ADMIN'
        vi.mocked(api).mockImplementation(async path => phanHoi(path))
        await import('../dashboard/DashboardPage')
        ve()
        expect(await screen.findByRole('heading', { name: 'Tổng quan' }, { timeout: 6000 })).toBeTruthy()
        expect(screen.getByText('24')).toBeTruthy()
        expect(screen.getByText('Tháng này chưa có hóa đơn đến hạn')).toBeTruthy()
        expect(within(screen.getByRole('complementary', { name: 'Menu chính' })).getByText('Trung tâm từ API')).toBeTruthy()
    })

    it('hiện lỗi truy xuất của phụ huynh và thử lại trước khi hiện hàng dữ liệu', async () => {
        session.role = 'PARENT'
        let calls = 0
        vi.mocked(api).mockImplementation(async path => {
            if (path === '/api/phu-huynh/diem-danh') {
                if (++calls === 1) throw new Error('Không kết nối được máy chủ')
                return [{ id: 'r', tenHocVien: 'Học viên từ API', tenLop: 'Lớp A', ngayHoc: '2026-12-06', trangThai: 'CO_MAT', ghiChu: null }]
            }
            return phanHoi(path)
        })
        await import('../parent/PhuHuynhPages')
        ve('/app/hoc-phi')
        expect(await screen.findByRole('alert')).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
        expect(await screen.findByText('Học viên từ API')).toBeTruthy()
        expect(vi.mocked(api).mock.calls.map(([p]) => p)).not.toContain('/api/hoa-don')
    })

    it('giáo viên chỉ nhận thông báo lưu sau khi API ghi điểm danh thành công', async () => {
        session.role = 'TEACHER'
        let attempts = 0
        const rows = [{ hocVienId: 'hv', tenHocVien: 'Học viên ghi danh', trangThai: null, ghiChu: null }]
        vi.mocked(api).mockImplementation(async (path) => {
            if (path === '/api/lop') return [{ id: 'lop', tenLop: 'Lớp được phân công' }]
            if (path === '/api/lop/lop/buoi-hoc') return [{ id: 'bh', ngayHoc: '2026-12-06', gioBatDau: '09:00', gioKetThuc: '10:00' }]
            if (path === '/api/diem-danh/buoi-hoc/bh') return rows
            if (path === '/api/diem-danh') {
                if (++attempts === 1) throw new Error('Ghi dữ liệu thất bại')
                return [{ ...rows[0], trangThai: 'CO_MAT' }]
            }
            return phanHoi(path)
        })
        ve('/app/diem-danh')
        fireEvent.click(await screen.findByRole('combobox', { name: 'Buổi học' }, { timeout: 5000 }))
        fireEvent.click(await screen.findByRole('option', { name: /06\/12\/2026.*09:00/ }))
        fireEvent.change(await screen.findByLabelText('Điểm danh Học viên ghi danh'), { target: { value: 'CO_MAT' } })
        const card = screen.getByRole('button', { name: 'Lưu điểm danh' })
        fireEvent.click(card)
        expect(await screen.findByRole('alert')).toBeTruthy()
        expect(screen.queryByText('Đã lưu kết quả điểm danh.')).toBeNull()
        fireEvent.click(card)
        expect(await screen.findByText('Đã lưu kết quả điểm danh.')).toBeTruthy()
        const nav = within(screen.getByRole('complementary', { name: 'Menu chính' }))
        expect(nav.queryByRole('link', { name: 'Học phí & hóa đơn' })).toBeNull()
    })
})
