export type VaiTro = 'ADMIN' | 'TEACHER' | 'PARENT'

export type TrangThaiHoaDon = 'CHUA_DONG' | 'DONG_MOT_PHAN' | 'DA_HOAN_TAT' | 'QUA_HAN'
export type KenhNhac = 'ZALO_ZNS' | 'EMAIL'
export type TrangThaiNhac = 'SENT' | 'FAILED' | 'SKIPPED_DUPLICATE'
export type TrangThaiDiemDanh = 'CO_MAT' | 'VANG' | 'DI_TRE'

export interface PhuHuynh {
    hoTen: string
    sdtZalo: string
    email: string
}

export interface HocVien {
    id: string
    ma: string
    hoTen: string
    ngaySinh: string // ISO yyyy-mm-dd
    lopIds: string[]
    phuHuynh: PhuHuynh
}

export interface LopHoc {
    id: string
    ten: string
    giaoVien: string
    hocPhiMoiBuoi: number
    /** Các thứ trong tuần có buổi học: 0 = Chủ nhật ... 6 = Thứ bảy */
    ngayHoc: number[]
    gioHoc: string
    siSo: number
}

export interface HoaDon {
    id: string
    hocVienId: string
    lopId: string
    kyHocPhi: string
    soBuoi: number
    soTien: number
    daThanhToan: number
    hanDong: string // ISO
    ngayHoanTat?: string // ISO, chỉ có khi đã thanh toán đủ
}

export interface NhacNo {
    id: string
    hoaDonId: string
    kenh: KenhNhac
    thoiDiem: string // ISO datetime
    trangThai: TrangThaiNhac
}

export interface BuoiHocHomNay {
    lopId: string
    daDiemDanh: boolean
}

export interface DiemThang {
    nhan: string
    daThu: number
    conNo: number
}

export interface DiemChuyenCan {
    nhan: string
    tiLe: number
}

export interface DuLieuTrungTam {
    id: string
    ma: string
    ten: string
    kyHocPhiHienTai: string
    lop: LopHoc[]
    hocVien: HocVien[]
    hoaDon: HoaDon[]
    nhacNo: NhacNo[]
    buoiHomNay: BuoiHocHomNay[]
    thuTheoThang: DiemThang[]
    chuyenCan: DiemChuyenCan[]
}