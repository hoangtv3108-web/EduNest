import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../../auth/AuthContext'
import NewApp from './NewApp'

function ve(duongDan = '/app') {
    return render(
        <MemoryRouter initialEntries={[duongDan]}>
            <AuthProvider>
                <Routes>
                    <Route path="/app/*" element={<NewApp />} />
                </Routes>
            </AuthProvider>
        </MemoryRouter>,
    )
}
const menu = () => screen.getByRole('complementary', { name: 'Menu chính' })

describe('Giao diện mới (chế độ demo)', () => {
    it('Admin thấy tổng quan: 4 KPI, tên trung tâm, banner dữ liệu mẫu', () => {
        ve()
        expect(screen.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeTruthy()
        for (const nhan of ['Học viên đang học', 'Đóng học phí đúng hạn', 'Đã thu / Còn nợ trong kỳ', 'Buổi học hôm nay']) {
            expect(screen.getByText(nhan)).toBeTruthy()
        }
        expect(within(menu()).getByText('Trung tâm Anh ngữ Pháp Anh')).toBeTruthy()
        expect(screen.getByText(/dữ liệu mẫu/)).toBeTruthy()
        expect(within(menu()).getByText('Dữ liệu demo')).toBeTruthy()
    })

    it('menu Admin có đủ các mục quản lý', () => {
        ve()
        for (const muc of ['Tổng quan', 'Học viên & Phụ huynh', 'Lớp học & Ghi danh', 'Học phí & Hóa đơn', 'Nhắc học phí', 'Báo cáo cuối tháng', 'Nhật ký kiểm toán']) {
            expect(within(menu()).getByRole('link', { name: muc })).toBeTruthy()
        }
        expect(within(menu()).queryByRole('link', { name: 'Điểm danh nhanh' })).toBeNull()
    })

    it('đổi trung tâm thì toàn bộ dữ liệu và tên trung tâm đổi theo', () => {
        ve()
        fireEvent.change(screen.getByLabelText('Trung tâm demo'), { target: { value: 'thuy-tien' } })
        expect(within(menu()).getByText('Trung tâm Tin học & Năng khiếu Thủy Tiên')).toBeTruthy()
        expect(within(menu()).queryByText('Trung tâm Anh ngữ Pháp Anh')).toBeNull()
        expect(within(menu()).getByText(/TT-002/)).toBeTruthy()
    })

    it('đổi sang Giáo viên: menu chỉ còn mục của giáo viên và vào thẳng lịch lớp', () => {
        ve()
        fireEvent.change(screen.getByLabelText('Vai trò demo'), { target: { value: 'TEACHER' } })
        expect(within(menu()).getByRole('link', { name: 'Điểm danh nhanh' })).toBeTruthy()
        expect(within(menu()).getByRole('link', { name: 'Lịch lớp của tôi' })).toBeTruthy()
        expect(within(menu()).queryByRole('link', { name: 'Học phí & Hóa đơn' })).toBeNull()
        expect(screen.getByRole('heading', { level: 1, name: 'Lịch lớp của tôi' })).toBeTruthy()
    })

    it('đổi sang Phụ huynh: chỉ thấy điểm danh và học phí của con', () => {
        ve()
        fireEvent.change(screen.getByLabelText('Vai trò demo'), { target: { value: 'PARENT' } })
        expect(within(menu()).getByRole('link', { name: 'Điểm danh của con' })).toBeTruthy()
        expect(within(menu()).getByRole('link', { name: 'Học phí & nhắc nợ' })).toBeTruthy()
        expect(within(menu()).queryByRole('link', { name: 'Học viên & Phụ huynh' })).toBeNull()
    })

    it('tenant_id chỉ để xem: menu tài khoản hiển thị và không có ô nhập tenant', () => {
        ve()
        fireEvent.click(screen.getByRole('button', { name: /Nguyễn Thị Hồng/ }))
        const hop = screen.getByRole('dialog', { name: 'Tài khoản' })
        expect(within(hop).getByText('tenant_id')).toBeTruthy()
        expect(within(hop).getByText('3f9c1b2e…1a10')).toBeTruthy()
        expect(within(hop).getByText(/không chỉnh sửa trên giao diện/)).toBeTruthy()
        expect(within(hop).queryByRole('textbox')).toBeNull()
        expect(within(hop).getByRole('button', { name: /Đăng xuất/ })).toBeTruthy()
    })

    it('chuông thông báo hiện số hóa đơn quá hạn và nhắc nợ lỗi', () => {
        ve()
        const chuong = screen.getByRole('button', { name: /^Thông báo, \d+ mục cần xử lý$/ })
        fireEvent.click(chuong)
        const hop = screen.getByRole('dialog', { name: 'Thông báo' })
        expect(within(hop).getByText(/hóa đơn quá hạn chưa thanh toán/)).toBeTruthy()
    })

    it('bảng hóa đơn cần chú ý có badge trạng thái Quá hạn', () => {
        ve()
        const bang = screen.getByRole('table', { name: 'Hóa đơn sắp đến hạn hoặc quá hạn' })
        expect(within(bang).getAllByText('Quá hạn').length).toBeGreaterThan(0)
    })

    it('trang con Học phí & Hóa đơn hiển thị bảng hóa đơn đầy đủ', () => {
        ve('/app/hoc-phi')
        expect(screen.getByRole('heading', { level: 1, name: 'Học phí & Hóa đơn' })).toBeTruthy()
        expect(screen.getByRole('table', { name: 'Danh sách hóa đơn học phí' })).toBeTruthy()
    })

    it('đường dẫn breadcrumb có mặt trên trang con', () => {
        ve('/app/nhac-no')
        const crumbs = screen.getByRole('navigation', { name: 'Đường dẫn' })
        expect(within(crumbs).getByText('Nhắc học phí')).toBeTruthy()
        expect(within(crumbs).getByRole('link', { name: 'Trang chủ' })).toBeTruthy()
    })
})