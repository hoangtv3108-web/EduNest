import { addDays } from '../lib/format'
import type { DuLieuTrungTam, HoaDon, HocVien, LopHoc, NhacNo } from '../types'

const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô', 'Dương', 'Lý']
const DEM_NAM = ['Minh', 'Gia', 'Quốc', 'Anh', 'Bảo', 'Đức', 'Hữu', 'Thành']
const TEN_NAM = ['Khang', 'Huy', 'Phúc', 'Nam', 'Long', 'Khôi', 'Tuấn', 'Kiệt']
const DEM_NU = ['Ngọc', 'Thảo', 'Khánh', 'Bảo', 'Thu', 'Mai', 'Phương', 'Yến']
const TEN_NU = ['Anh', 'Vy', 'Chi', 'Linh', 'My', 'Nhi', 'Trang', 'Hân']
const PH_TEN = ['Hùng', 'Lan', 'Sơn', 'Hà', 'Tâm', 'Hạnh', 'Dũng', 'Thủy', 'Cường', 'Loan']

interface CauHinhTrungTam {
    id: string
    ma: string
    ten: string
    soHocVien: number
    lop: Omit<LopHoc, 'id' | 'siSo'>[]
    heSoThu: number
    chuyenCan: number[]
    tienToMa: string
}

const TRUNG_TAM: Record<string, CauHinhTrungTam> = {
    'phap-anh': {
        id: '3f9c1b2e-7a4d-4e61-9c0a-5b8d2e7f1a10',
        ma: 'PA-001',
        ten: 'Trung tâm Anh ngữ Pháp Anh',
        tienToMa: 'PA',
        soHocVien: 24,
        heSoThu: 1,
        chuyenCan: [93, 91, 94, 90, 92, 95, 93, 96],
        lop: [
            { ten: 'IELTS Foundation 5.0', giaoVien: 'Nguyễn Thu Hà', hocPhiMoiBuoi: 250_000, ngayHoc: [1, 3, 5], gioHoc: '18:00 - 19:30' },
            { ten: 'Giao tiếp cơ bản A2', giaoVien: 'Trần Minh Quân', hocPhiMoiBuoi: 180_000, ngayHoc: [2, 4], gioHoc: '18:30 - 20:00' },
            { ten: 'Tiếng Anh thiếu nhi Starters', giaoVien: 'Lê Phương Anh', hocPhiMoiBuoi: 150_000, ngayHoc: [6, 0], gioHoc: '08:30 - 10:00' },
            { ten: 'Luyện thi TOEIC 550+', giaoVien: 'Phạm Quốc Bảo', hocPhiMoiBuoi: 220_000, ngayHoc: [2, 4, 6], gioHoc: '19:00 - 20:30' },
        ],
    },
    'thuy-tien': {
        id: 'b7d20e45-1c3f-4a98-8e52-0f6a9c4d3b21',
        ma: 'TT-002',
        ten: 'Trung tâm Tin học & Năng khiếu Thủy Tiên',
        tienToMa: 'TT',
        soHocVien: 18,
        heSoThu: 0.7,
        chuyenCan: [88, 90, 87, 91, 89, 92, 90, 91],
        lop: [
            { ten: 'Tin học văn phòng MOS', giaoVien: 'Đặng Hồng Nhung', hocPhiMoiBuoi: 120_000, ngayHoc: [1, 3], gioHoc: '18:00 - 19:30' },
            { ten: 'Lập trình Scratch cho bé', giaoVien: 'Võ Thanh Tùng', hocPhiMoiBuoi: 160_000, ngayHoc: [6], gioHoc: '09:00 - 10:30' },
            { ten: 'Vẽ mỹ thuật nhí', giaoVien: 'Bùi Thủy Tiên', hocPhiMoiBuoi: 140_000, ngayHoc: [0], gioHoc: '14:00 - 15:30' },
            { ten: 'Piano cơ bản', giaoVien: 'Ngô Bích Ngọc', hocPhiMoiBuoi: 200_000, ngayHoc: [2, 5], gioHoc: '17:30 - 18:30' },
        ],
    },
}

export const KHOA_TRUNG_TAM = Object.keys(TRUNG_TAM)
export type KhoaTrungTam = keyof typeof TRUNG_TAM

const THANG = (iso: string) => `Tháng ${Number(iso.slice(5, 7))}/${iso.slice(0, 4)}`

/**
 * Sinh dữ liệu mẫu CỐ ĐỊNH (không dùng số ngẫu nhiên) theo ngày `today` để demo ổn định và test được.
 */
export function taoDuLieuMau(khoa: string, today: string): DuLieuTrungTam {
    const cfg = TRUNG_TAM[khoa] ?? TRUNG_TAM['phap-anh']
    const lop: LopHoc[] = cfg.lop.map((l, i) => ({ ...l, id: `${cfg.tienToMa}-L${i + 1}`, siSo: 0 }))

    const hocVien: HocVien[] = Array.from({ length: cfg.soHocVien }, (_, i) => {
        const nu = i % 2 === 1
        const ho = HO[i % HO.length]
        const hoTen = nu
            ? `${ho} ${DEM_NU[i % DEM_NU.length]} ${TEN_NU[(i * 3) % TEN_NU.length]}`
            : `${ho} ${DEM_NAM[i % DEM_NAM.length]} ${TEN_NAM[(i * 3) % TEN_NAM.length]}`
        const lopChinh = lop[i % lop.length]
        lopChinh.siSo += 1
        const tenPh = PH_TEN[i % PH_TEN.length]
        const sdt = `09${String(10_000_000 + i * 7_919_113).slice(-8)}`
        return {
            id: `${cfg.tienToMa}-HV${String(i + 1).padStart(3, '0')}`,
            ma: `${cfg.tienToMa}${String(2400 + i + 1)}`,
            hoTen,
            ngaySinh: `${2008 + (i % 9)}-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 27) + 1).padStart(2, '0')}`,
            lopIds: [lopChinh.id],
            phuHuynh: {
                hoTen: `${ho} Văn ${tenPh}`,
                sdtZalo: sdt,
                email: `ph.${cfg.tienToMa.toLowerCase()}${i + 1}@example.com`,
            },
        }
    })

    const kyHienTai = THANG(today)
    const kyTruoc = THANG(addDays(today.slice(0, 8) + '01', -1))
    const hoaDon: HoaDon[] = []
    hocVien.forEach((hv, i) => {
        const l = lop.find((x) => x.id === hv.lopIds[0])!
        const soBuoi = 8
        const soTien = soBuoi * l.hocPhiMoiBuoi

        // Kỳ trước: gần như đã đóng đủ, vài hóa đơn còn nợ quá hạn
        const hanTruoc = addDays(today, -12 - (i % 5))
        const noTruoc = i % 9 === 4
        hoaDon.push({
            id: `${cfg.tienToMa}-HD${String(hoaDon.length + 1).padStart(3, '0')}`,
            hocVienId: hv.id, lopId: l.id, kyHocPhi: kyTruoc, soBuoi, soTien,
            daThanhToan: noTruoc ? Math.round(soTien / 2 / 1000) * 1000 : soTien,
            hanDong: hanTruoc,
            ngayHoanTat: noTruoc ? undefined : addDays(hanTruoc, -(i % 4) + (i % 7 === 0 ? 3 : 0)),
        })

        // Kỳ hiện tại: nhiều trạng thái để minh họa
        const han = addDays(today, (i % 8) - 2)
        const mau = i % 4
        const daThanhToan = mau === 0 ? soTien : mau === 1 ? Math.round(soTien / 2 / 1000) * 1000 : 0
        hoaDon.push({
            id: `${cfg.tienToMa}-HD${String(hoaDon.length + 1).padStart(3, '0')}`,
            hocVienId: hv.id, lopId: l.id, kyHocPhi: kyHienTai, soBuoi, soTien, daThanhToan, hanDong: han,
            ngayHoanTat: mau === 0 ? addDays(han, i % 3 === 0 ? 1 : -1) : undefined,
        })
    })

    // Nhật ký nhắc nợ: dựng từ các hóa đơn kỳ hiện tại chưa đóng đủ
    const canNhac = hoaDon.filter((h) => h.kyHocPhi === kyHienTai && h.daThanhToan < h.soTien).slice(0, 8)
    const nhacNo: NhacNo[] = canNhac.map((h, i) => ({
        id: `${cfg.tienToMa}-NN${String(i + 1).padStart(3, '0')}`,
        hoaDonId: h.id,
        kenh: i % 3 === 2 ? 'EMAIL' : 'ZALO_ZNS',
        thoiDiem: `${addDays(today, -Math.floor(i / 3))}T${String(8 + (i % 3)).padStart(2, '0')}:0${i % 6}:00`,
        trangThai: i === 3 ? 'FAILED' : i === 5 ? 'SKIPPED_DUPLICATE' : 'SENT',
    }))

    const thu = 78_000_000 * cfg.heSoThu
    const nhanThang = (offset: number) => {
        const d = addDays(today.slice(0, 8) + '01', -offset * 28)
        return `T${Number(d.slice(5, 7))}`
    }
    const thuTheoThang = [5, 4, 3, 2, 1].map((k, idx) => ({
        nhan: nhanThang(k),
        daThu: Math.round((thu * (0.82 + idx * 0.04)) / 1000) * 1000,
        conNo: Math.round((thu * (0.16 - idx * 0.02)) / 1000) * 1000,
    }))
    const hdKy = hoaDon.filter((h) => h.kyHocPhi === kyHienTai)
    thuTheoThang.push({
        nhan: `T${Number(today.slice(5, 7))}`,
        daThu: hdKy.reduce((s, h) => s + h.daThanhToan, 0),
        conNo: hdKy.reduce((s, h) => s + (h.soTien - h.daThanhToan), 0),
    })

    const thuHomNay = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10))).getUTCDay()
    const buoiHomNay = lop
        .filter((l) => l.ngayHoc.includes(thuHomNay))
        .map((l, i) => ({ lopId: l.id, daDiemDanh: i % 2 === 0 }))

    return {
        id: cfg.id,
        ma: cfg.ma,
        ten: cfg.ten,
        kyHocPhiHienTai: kyHienTai,
        lop,
        hocVien,
        hoaDon,
        nhacNo,
        buoiHomNay,
        thuTheoThang,
        chuyenCan: cfg.chuyenCan.map((tiLe, i) => ({ nhan: `Tuần ${i + 1}`, tiLe })),
    }
}