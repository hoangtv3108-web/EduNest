import { api } from './http'

export type AccountRole = 'CENTER_ADMIN' | 'TEACHER' | 'PARENT'
export type AccountStatus = 'ACTIVE' | 'PENDING' | 'SETUP' | 'LOCKED' | 'UNKNOWN'
export type ChoiceRow = { id: string; ten: string; chiTiet?: string; email?: string }
export type AccountRow = {
    id: string; hoTen: string; email: string | null; vaiTro: AccountRole; daXacMinh: boolean | null
    kichHoatKeycloak: boolean | null; biKhoaEduNest: boolean; trangThai: AccountStatus
    lienKet: { id: string; ten: string }[]
}
const base = '/api/tai-khoan'
export const layTaiKhoan = (): Promise<AccountRow[]> => api(base)
export const layGiaoVien = (): Promise<ChoiceRow[]> => api(base + '/giao-vien')
export const layHocVienLienKet = (): Promise<ChoiceRow[]> => api(base + '/hoc-vien-lien-ket')
export const capTaiKhoan = (body: { vaiTro: 'PARENT' | 'TEACHER'; hoTen?: string; email?: string;
    lopId?: string; hocVienIds?: string[] }): Promise<{ id: string }> => api(base, { method: 'POST', body })
export const ganTaiKhoanHocVien = (id: string, hocVienIds: string[]) =>
    api(`${base}/${id}/hoc-vien`, { method: 'POST', body: { hocVienIds } })
export const guiEmailTaiKhoan = (id: string, reset: boolean) =>
    api(`${base}/${id}/${reset ? 'dat-lai-mat-khau' : 'loi-moi'}`, { method: 'POST' })
export const doiKhoaTaiKhoan = (id: string, khoa: boolean) =>
    api(`${base}/${id}/khoa`, { method: 'PUT', body: { khoa } })
