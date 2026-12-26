import { api } from './http'

export type Session = {
    id: string; lopId: string; tenLop: string; giaoVienId: string | null; tenGiaoVien: string | null
    ngayHoc: string; gioBatDau: string; gioKetThuc: string; trangThai: 'ACTIVE' | 'CANCELLED'
    phienLich: number; lyDoHuy: string | null; quyTacId: string | null; buoiGocId: string | null; buoiBuId: string | null
    daDiemDanh: boolean
}
export type Slot = { thu: number; batDau: string; ketThuc: string }
export type Pattern = { lopId: string; tuNgay: string; denNgay: string; lichTuan: Slot[] }
export type Occurrence = {
    ngay: string; batDau: string; ketThuc: string; trangThai: 'READY' | 'CLASS' | 'TEACHER' | 'PAST' | 'PRESERVED'
    buoiTrungId: string | null; lopTrung: string | null
}
export type Preview = { buoi: Occurrence[]; seThay: string[]; baoToan: string[] }
export type Rule = Pattern & { id: string; phien: number }
export type Change = { phien: number; ngay: string; batDau: string; ketThuc: string }
type Commit = { requestId: string; phien: number | null; lich: Pattern; xemTruoc: Preview; boQua: boolean }
type Result = { quyTacId: string; phien: number; daTao: number; boQua: number; daThay: number }

export const calendar = (tu: string, den: string): Promise<Session[]> => api('/api/lich?' + new URLSearchParams({ tu, den }))
export const backlog = (tu: string, den: string): Promise<Session[]> =>
    api('/api/lich/can-hoc-bu?' + new URLSearchParams({ tu, den, caDaXep: 'true' }))
export const getRule = (id: string): Promise<Rule> => api('/api/lich/dinh-ky/' + id)
export const getSession = (id: string): Promise<Session> => api('/api/lich/buoi/' + id)
export const previewPattern = (body: Pattern, id?: string): Promise<Preview> =>
    api('/api/lich/dinh-ky/xem-truoc' + (id ? '?' + new URLSearchParams({ quyTac: id }) : ''), { method: 'POST', body })
export const savePattern = (body: Commit, id?: string): Promise<Result> =>
    api('/api/lich/dinh-ky' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', body })
export const cancelSession = (id: string, phien: number, lyDo: string): Promise<Session> =>
    api('/api/lich/buoi/' + id + '/huy', { method: 'POST', body: { phien, lyDo } })
export const moveSession = (id: string, body: Change): Promise<Session> =>
    api('/api/lich/buoi/' + id, { method: 'PUT', body })
export const previewMakeup = (id: string, body: Change): Promise<Occurrence> =>
    api('/api/lich/buoi/' + id + '/hoc-bu/xem-truoc', { method: 'POST', body })
export const saveMakeup = (id: string, body: Change): Promise<Session> =>
    api('/api/lich/buoi/' + id + '/hoc-bu', { method: 'POST', body })

