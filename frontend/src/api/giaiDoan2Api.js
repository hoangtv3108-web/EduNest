import { ApiError, api } from './http'

// --- Module 1: Học viên & Excel ---
export const layGioiHanNhapHocVien = () => api('/api/hoc-vien/excel/limits')

export const previewExcelHocVien = (file) => {
    const formData = new FormData()
    formData.append('file', file)
    return api('/api/hoc-vien/excel/preview', { method: 'POST', body: formData })
}

export const importExcelHocVien = async (file) => {
    const formData = new FormData()
    formData.append('file', file)
    const result = await api('/api/hoc-vien/excel/import', { method: 'POST', body: formData })
    if (typeof result?.thongBao !== 'string') throw new ApiError(200, 'Chưa nhận được kết quả nhập hợp lệ')
    return result
}

export const kiemTraNhapHocVien = async (file) => {
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
    const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
    return api('/api/hoc-vien/excel/import-status', { method: 'POST', body: { sha256 } })
}

export const layDanhSachHocVien = () => api('/api/hoc-vien')

export const layTrangHocVien = ({ page, size, q, sort, dir, luuTru, lopId }) => {
    const filters = { page, size, sort, dir }
    if (luuTru !== undefined) filters.luuTru = luuTru
    if (lopId) filters.lopId = lopId
    return q ? api('/api/hoc-vien/search', { method: 'POST', body: { ...filters, q } })
        : api('/api/hoc-vien?' + new URLSearchParams(filters))
}

export const layHoSoHocVien = id => api(`/api/hoc-vien/${id}`)
export const taoHocVien = body => api('/api/hoc-vien', { method: 'POST', body })
export const capNhatHocVien = (id, body) => api(`/api/hoc-vien/${id}`, { method: 'PUT', body })
export const luuTruHocVien = (id, luuTru) => api(`/api/hoc-vien/${id}/trang-thai`, { method: 'PATCH', body: { luuTru } })
export const xoaHocVien = id => api(`/api/hoc-vien/${id}`, { method: 'DELETE' })

export const layDanhSachHocVienKhaDung = () => api('/api/hoc-vien/kha-dung-ghi-danh')

// --- Module 2: Lớp học & Buổi học ---
export const layDanhSachLop = () => api('/api/lop')

export const taoLop = (payload) => api('/api/lop', { method: 'POST', body: payload })

export const capNhatLop = (id, payload) => api(`/api/lop/${id}`, { method: 'PUT', body: payload })

export const xoaLop = (id) => api(`/api/lop/${id}`, { method: 'DELETE' })

// Chế độ 1: Thủ công
export const taoBuoiHocThuCong = (lopId, payload) =>
    api(`/api/lop/${lopId}/buoi-hoc-thu-cong`, { method: 'POST', body: payload })

// Chế độ 2: Sinh theo lịch định kỳ
export const sinhBuoiHoc = (lopId, payload) =>
    api(`/api/lop/${lopId}/sinh-buoi-hoc`, { method: 'POST', body: payload })

export const layDanhSachBuoiHoc = (lopId) => api(`/api/lop/${lopId}/buoi-hoc`)

// --- Module 3: Ghi danh ---
export const ghiDanhHocVien = (payload) => api('/api/ghi-danh', { method: 'POST', body: payload })

export const layDanhSachGhiDanh = (lopId) => api(`/api/ghi-danh/lop/${lopId}`)

export const huyGhiDanh = (id) => api(`/api/ghi-danh/${id}`, { method: 'DELETE' })

export const doiTrangThaiGhiDanh = (id, trangThai, hieuLuc) =>
    api(`/api/ghi-danh/${id}/trang-thai`, { method: 'PATCH', body: { trangThai, hieuLuc } })
export const chuyenLopGhiDanh = (id, lopId, hieuLuc) =>
    api(`/api/ghi-danh/${id}/chuyen-lop`, { method: 'POST', body: { lopId, hieuLuc } })

// --- Module 4: Điểm danh ---
export const layBangDiemDanh = (buoiHocId) => api(`/api/diem-danh/buoi-hoc/${buoiHocId}`)

export const capNhatDiemDanh = (payload) => api('/api/diem-danh', { method: 'POST', body: payload })

// --- Module 5: Tính học phí & Hóa đơn ---
export const tinhHocPhi = (payload) => api('/api/hoa-don/tinh-hoc-phi', { method: 'POST', body: payload })

export const layDanhSachHoaDon = (lopId = '', kyHocPhi = '') => {
    const params = new URLSearchParams()
    if (lopId) params.append('lopId', lopId)
    if (kyHocPhi) params.append('kyHocPhi', kyHocPhi)
    const qs = params.toString()
    return api(`/api/hoa-don${qs ? `?${qs}` : ''}`)
}

export const capNhatTrangThaiHoaDon = (id, trangThai, version) =>
    api(`/api/hoa-don/${id}/trang-thai`, { method: 'PATCH', body: { trangThai, version } })
