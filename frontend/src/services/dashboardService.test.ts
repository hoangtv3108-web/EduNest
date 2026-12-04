import { describe, expect, it } from 'vitest'
import { taoDuLieuMau } from '../mock/trungTam'
import type { HoaDon } from '../types'
import { tinhDashboard, trangThaiHoaDon } from './dashboardService'

const TODAY = '2026-12-03'
const hd = (p: Partial<HoaDon>): HoaDon => ({
    id: 'x', hocVienId: 'h', lopId: 'l', kyHocPhi: 'Tháng 12/2026', soBuoi: 8,
    soTien: 1_000_000, daThanhToan: 0, hanDong: '2026-12-10', ...p,
})

describe('trangThaiHoaDon', () => {
    it('đã đóng đủ thì hoàn tất, kể cả khi quá hạn', () => {
        expect(trangThaiHoaDon(hd({ daThanhToan: 1_000_000, hanDong: '2026-11-01' }), TODAY)).toEqual({ trangThai: 'DA_HOAN_TAT', sapHan: false })
    })
    it('quá hạn khi hạn đóng đã qua và chưa đủ tiền', () => {
        expect(trangThaiHoaDon(hd({ hanDong: '2026-12-02' }), TODAY).trangThai).toBe('QUA_HAN')
        expect(trangThaiHoaDon(hd({ hanDong: '2026-12-02', daThanhToan: 400_000 }), TODAY).trangThai).toBe('QUA_HAN')
    })
    it('đúng ngày hạn thì chưa quá hạn nhưng đã sắp hạn', () => {
        expect(trangThaiHoaDon(hd({ hanDong: TODAY }), TODAY)).toEqual({ trangThai: 'CHUA_DONG', sapHan: true })
    })
    it('sắp hạn trong 3 ngày; xa hơn thì không', () => {
        expect(trangThaiHoaDon(hd({ hanDong: '2026-12-06' }), TODAY).sapHan).toBe(true)
        expect(trangThaiHoaDon(hd({ hanDong: '2026-12-07' }), TODAY).sapHan).toBe(false)
    })
    it('đóng một phần khi đã trả một phần và còn hạn', () => {
        expect(trangThaiHoaDon(hd({ daThanhToan: 300_000 }), TODAY).trangThai).toBe('DONG_MOT_PHAN')
    })
})

describe('tinhDashboard với dữ liệu mẫu', () => {
    const data = taoDuLieuMau('phap-anh', TODAY)
    const d = tinhDashboard(data, TODAY)

    it('dữ liệu mẫu cố định: gọi hai lần cho cùng kết quả', () => {
        expect(taoDuLieuMau('phap-anh', TODAY)).toEqual(data)
    })

    it('hai trung tâm mẫu khác nhau và tách biệt hoàn toàn', () => {
        const b = taoDuLieuMau('thuy-tien', TODAY)
        expect(b.ten).toBe('Trung tâm Tin học & Năng khiếu Thủy Tiên')
        expect(data.ten).toBe('Trung tâm Anh ngữ Pháp Anh')
        expect(b.id).not.toBe(data.id)
        const idsA = new Set(data.hocVien.map((h) => h.id))
        expect(b.hocVien.some((h) => idsA.has(h.id))).toBe(false)
    })

    it('tổng học viên khớp dữ liệu', () => {
        expect(d.tongHocVien).toBe(data.hocVien.length)
    })

    it('đã thu + còn nợ của kỳ bằng tổng tiền các hóa đơn trong kỳ', () => {
        const tong = data.hoaDon.filter((h) => h.kyHocPhi === data.kyHocPhiHienTai).reduce((s, h) => s + h.soTien, 0)
        expect(d.daThuKy + d.conNoKy).toBe(tong)
    })

    it('điểm cuối biểu đồ thu học phí chính là số liệu kỳ hiện tại', () => {
        const cuoi = d.thuTheoThang[d.thuTheoThang.length - 1]
        expect(cuoi.daThu).toBe(d.daThuKy)
        expect(cuoi.conNo).toBe(d.conNoKy)
    })

    it('danh sách cần chú ý chỉ gồm hóa đơn còn nợ, sắp theo mức khẩn cấp (quá hạn lâu nhất trước)', () => {
        expect(d.hoaDonCanChuY.length).toBeGreaterThan(0)
        expect(d.hoaDonCanChuY.every((x) => x.conLai > 0)).toBe(true)
        expect(d.hoaDonCanChuY.every((x) => x.trangThai === 'QUA_HAN' || x.sapHan)).toBe(true)
        const ngay = d.hoaDonCanChuY.map((x) => x.soNgay)
        expect(ngay).toEqual([...ngay].sort((a, b) => a - b))
        expect(d.soQuaHan).toBe(d.hoaDonCanChuY.filter((x) => x.trangThai === 'QUA_HAN').length)
    })

    it('tỉ lệ đúng hạn nằm trong 0–100', () => {
        expect(d.tiLeDungHan).not.toBeNull()
        expect(d.tiLeDungHan!).toBeGreaterThanOrEqual(0)
        expect(d.tiLeDungHan!).toBeLessThanOrEqual(100)
    })

    it('tỉ lệ đúng hạn là null (không phải 0%) khi chưa có hóa đơn nào đến hạn', () => {
        const chuaDenHan = { ...data, hoaDon: data.hoaDon.map((h) => ({ ...h, hanDong: '2027-01-01', ngayHoanTat: undefined })) }
        expect(tinhDashboard(chuaDenHan, TODAY).tiLeDungHan).toBeNull()
    })

    it('nhắc nợ gần nhất sắp theo thời gian giảm dần và mỗi mục có tên học viên', () => {
        const tg = d.nhacGanNhat.map((n) => n.thoiDiem)
        expect(tg).toEqual([...tg].sort().reverse())
        expect(d.nhacGanNhat.every((n) => n.hocVien.length > 0)).toBe(true)
        expect(d.soNhacLoi).toBe(d.nhacGanNhat.filter((n) => n.trangThai === 'FAILED').length)
    })

    it('đếm đúng buổi học hôm nay', () => {
        expect(d.soBuoiDaDiemDanh).toBeLessThanOrEqual(d.soBuoiHomNay)
        // 03/12/2026 là thứ Năm (4): lớp có ngayHoc chứa 4
        expect(d.soBuoiHomNay).toBe(data.lop.filter((l) => l.ngayHoc.includes(4)).length)
    })
})