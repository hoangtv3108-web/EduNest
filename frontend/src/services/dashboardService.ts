import { daysUntil } from '../lib/format'
import type {
    DuLieuTrungTam, HoaDon, KenhNhac, TrangThaiHoaDon, TrangThaiNhac,
} from '../types'

/** Trạng thái hiển thị của hóa đơn tại ngày `today`. "Sắp hạn" là cảnh báo phụ, tách riêng. */
export function trangThaiHoaDon(h: HoaDon, today: string): { trangThai: TrangThaiHoaDon; sapHan: boolean } {
    if (h.daThanhToan >= h.soTien) return { trangThai: 'DA_HOAN_TAT', sapHan: false }
    const conLai = daysUntil(h.hanDong, today)
    if (conLai < 0) return { trangThai: 'QUA_HAN', sapHan: false }
    return {
        trangThai: h.daThanhToan > 0 ? 'DONG_MOT_PHAN' : 'CHUA_DONG',
        sapHan: conLai <= 3,
    }
}

export interface HoaDonCanChuY {
    id: string
    hocVien: string
    lop: string
    kyHocPhi: string
    conLai: number
    hanDong: string
    soNgay: number // âm = quá hạn
    trangThai: TrangThaiHoaDon
    sapHan: boolean
}

export interface NhacGanNhat {
    id: string
    hocVien: string
    kyHocPhi: string
    kenh: KenhNhac
    thoiDiem: string
    trangThai: TrangThaiNhac
}

export interface DashboardData {
    tongHocVien: number
    tiLeDungHan: number | null // % ; null khi chưa có hóa đơn nào đến hạn
    daThuKy: number
    conNoKy: number
    soBuoiHomNay: number
    soBuoiDaDiemDanh: number
    soQuaHan: number
    soNhacLoi: number
    thuTheoThang: DuLieuTrungTam['thuTheoThang']
    chuyenCan: DuLieuTrungTam['chuyenCan']
    hoaDonCanChuY: HoaDonCanChuY[]
    nhacGanNhat: NhacGanNhat[]
}

export function tinhDashboard(d: DuLieuTrungTam, today: string): DashboardData {
    const hv = new Map(d.hocVien.map((x) => [x.id, x]))
    const lop = new Map(d.lop.map((x) => [x.id, x]))
    const hd = new Map(d.hoaDon.map((x) => [x.id, x]))

    const hdKy = d.hoaDon.filter((h) => h.kyHocPhi === d.kyHocPhiHienTai)

    // Tỉ lệ đóng đúng hạn: trong các hóa đơn ĐÃ ĐẾN HẠN, bao nhiêu % hoàn tất không muộn hơn hạn
    const denHan = d.hoaDon.filter((h) => daysUntil(h.hanDong, today) <= 0)
    const dungHan = denHan.filter((h) => h.ngayHoanTat && h.ngayHoanTat <= h.hanDong)
    const tiLeDungHan = denHan.length === 0 ? null : Math.round((dungHan.length / denHan.length) * 100)

    const canChuY: HoaDonCanChuY[] = d.hoaDon
        .map((h) => ({ h, tt: trangThaiHoaDon(h, today) }))
        .filter(({ h, tt }) => h.daThanhToan < h.soTien && (tt.trangThai === 'QUA_HAN' || tt.sapHan))
        .map(({ h, tt }) => ({
            id: h.id,
            hocVien: hv.get(h.hocVienId)?.hoTen ?? h.hocVienId,
            lop: lop.get(h.lopId)?.ten ?? h.lopId,
            kyHocPhi: h.kyHocPhi,
            conLai: h.soTien - h.daThanhToan,
            hanDong: h.hanDong,
            soNgay: daysUntil(h.hanDong, today),
            trangThai: tt.trangThai,
            sapHan: tt.sapHan,
        }))
        .sort((a, b) => a.soNgay - b.soNgay)

    const nhacGanNhat: NhacGanNhat[] = [...d.nhacNo]
        .sort((a, b) => b.thoiDiem.localeCompare(a.thoiDiem))
        .map((n) => {
            const h = hd.get(n.hoaDonId)
            return {
                id: n.id,
                hocVien: h ? (hv.get(h.hocVienId)?.hoTen ?? h.hocVienId) : n.hoaDonId,
                kyHocPhi: h?.kyHocPhi ?? '',
                kenh: n.kenh,
                thoiDiem: n.thoiDiem,
                trangThai: n.trangThai,
            }
        })

    return {
        tongHocVien: d.hocVien.length,
        tiLeDungHan,
        daThuKy: hdKy.reduce((s, h) => s + h.daThanhToan, 0),
        conNoKy: hdKy.reduce((s, h) => s + (h.soTien - h.daThanhToan), 0),
        soBuoiHomNay: d.buoiHomNay.length,
        soBuoiDaDiemDanh: d.buoiHomNay.filter((b) => b.daDiemDanh).length,
        soQuaHan: canChuY.filter((x) => x.trangThai === 'QUA_HAN').length,
        soNhacLoi: d.nhacNo.filter((n) => n.trangThai === 'FAILED').length,
        thuTheoThang: d.thuTheoThang,
        chuyenCan: d.chuyenCan,
        hoaDonCanChuY: canChuY,
        nhacGanNhat,
    }
}