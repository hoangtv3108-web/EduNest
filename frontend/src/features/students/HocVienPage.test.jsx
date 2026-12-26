import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { capNhatHocVien, importExcelHocVien, kiemTraNhapHocVien, layDanhSachLop, layGioiHanNhapHocVien, layHoSoHocVien, layTrangHocVien, luuTruHocVien, previewExcelHocVien, taoHocVien, xoaHocVien } from '../../api/giaiDoan2Api'
import { ApiError } from '../../api/http'
import HocVienPage from './HocVienPage'

vi.mock('../../api/giaiDoan2Api', () => ({
    capNhatHocVien: vi.fn(),
    importExcelHocVien: vi.fn(),
    kiemTraNhapHocVien: vi.fn(),
    layDanhSachLop: vi.fn(),
    layGioiHanNhapHocVien: vi.fn(),
    layHoSoHocVien: vi.fn(),
    layTrangHocVien: vi.fn(),
    luuTruHocVien: vi.fn(),
    previewExcelHocVien: vi.fn(),
    taoHocVien: vi.fn(),
    xoaHocVien: vi.fn(),
}))

beforeEach(() => {
    vi.resetAllMocks()
    layDanhSachLop.mockResolvedValue([{ id: 'lop-1', tenLop: 'Toán 8' }])
    layTrangHocVien.mockResolvedValue({ rows: [], page: 0, total: 0 })
    if (!HTMLDialogElement.prototype.showModal) {
        HTMLDialogElement.prototype.showModal = function () { this.open = true }
        HTMLDialogElement.prototype.close = function () { this.open = false }
    }
})

it('thêm học viên sau xác nhận, chống nhấp lặp và tải lại danh sách', async () => {
    let complete
    taoHocVien.mockReturnValue(new Promise(resolve => { complete = resolve }))
    render(<MemoryRouter><HocVienPage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Thêm học viên' }))
    fireEvent.change(screen.getByLabelText('Họ và tên học viên'), { target: { value: '  Trần An  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Thêm hồ sơ' }))
    const confirm = screen.getByRole('button', { name: 'Xác nhận' })
    fireEvent.click(confirm)
    fireEvent.click(confirm)
    expect(taoHocVien).toHaveBeenCalledExactlyOnceWith({ hoTen: 'Trần An', ngaySinh: null, phuHuynh: null })
    layTrangHocVien.mockResolvedValue({ rows: [{ id: '1', hoTen: 'Trần An' }], page: 0, total: 1 })
    complete({ id: '1' })
    expect(await screen.findByText('Đã thêm học viên.')).toBeTruthy()
    expect(await screen.findByText('Trần An')).toBeTruthy()
})

it('lọc theo lớp/trạng thái, sửa hồ sơ rồi khôi phục hồ sơ có lịch sử', async () => {
    const student = { id: '1', hoTen: 'Trần An', luuTru: true, coLichSu: true, phuHuynh: { id: '2', hoTen: 'Trần Bình' } }
    layTrangHocVien.mockResolvedValue({ rows: [student], page: 0, total: 1 })
    layHoSoHocVien.mockResolvedValue(student)
    render(<MemoryRouter><HocVienPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('combobox', { name: 'Lớp từng ghi danh' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Toán 8' }))
    fireEvent.change(screen.getByLabelText('Trạng thái học viên'), { target: { value: 'true' } })
    await waitFor(() => expect(layTrangHocVien).toHaveBeenLastCalledWith(expect.objectContaining({ page: 0, lopId: 'lop-1', luuTru: true })))
    fireEvent.click(await screen.findByRole('button', { name: 'Xem hồ sơ Trần An' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Chỉnh sửa' }))
    fireEvent.change(screen.getByLabelText('Họ và tên học viên'), { target: { value: 'Trần An mới' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))
    expect(capNhatHocVien).toHaveBeenCalledWith('1', { hoTen: 'Trần An mới', ngaySinh: null, phuHuynh: { id: '2' } })
    await screen.findByText('Đã cập nhật học viên.')
    fireEvent.click(await screen.findByRole('button', { name: 'Xem hồ sơ Trần An' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Khôi phục' }))
    expect(screen.queryByRole('button', { name: 'Xóa hồ sơ' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))
    await screen.findByText('Đã khôi phục học viên.')
    expect(luuTruHocVien).toHaveBeenCalledWith('1', false)
    expect(xoaHocVien).not.toHaveBeenCalled()
})

it('giữ kết quả chưa xác định sau 504 và chỉ xác nhận khi có biên nhận', async () => {
    layTrangHocVien.mockResolvedValue({ rows: [], page: 0, total: 0 })
    layGioiHanNhapHocVien.mockResolvedValue({ maxDataRows: 250 })
    previewExcelHocVien.mockResolvedValue({ tongSoDong: 1, soDongHopLe: 1, soDongLoi: 0, chiTiet: [] })
    importExcelHocVien.mockRejectedValue(new ApiError(504, 'Gateway timeout'))
    kiemTraNhapHocVien.mockResolvedValueOnce({ status: 'NOT_CONFIRMED', receipt: null })
        .mockResolvedValueOnce({ status: 'COMMITTED', receipt: { sha256: 'a'.repeat(64) } })

    render(<MemoryRouter initialEntries={['/app/hoc-vien?nhap=1']}><HocVienPage /></MemoryRouter>)
    const file = new File(['fixture'], 'hoc-vien.xlsx')
    expect(await screen.findByText(/250 dòng dữ liệu/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Chọn tệp Excel'), { target: { files: [file] } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra và xem trước' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Nhập 1 dòng hợp lệ' }))
    expect(await screen.findByText(/Chưa xác định kết quả nhập/)).toBeTruthy()
    expect(screen.queryByText(/Gateway timeout/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra biên nhận' }))
    expect(await screen.findByText(/Chưa tìm thấy biên nhận/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra biên nhận' }))
    expect(await screen.findByText('Đã xác nhận nhập tệp Excel qua biên nhận.')).toBeTruthy()
    expect(kiemTraNhapHocVien).toHaveBeenNthCalledWith(2, file)
})
