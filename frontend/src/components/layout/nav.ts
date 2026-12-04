import {
    BarChart3, BellRing, CalendarDays, ClipboardCheck, GraduationCap, LayoutDashboard,
    Receipt, ScrollText, Users, Wallet, type LucideIcon,
} from 'lucide-react'
import type { VaiTro } from '../../types'

export interface NavItem {
    to: string
    label: string
    icon: LucideIcon
    roles: VaiTro[]
    end?: boolean
    /** User story liên quan, hiển thị ở trang "sắp có" */
    us: string
    mota: string
}

export const NAV: NavItem[] = [
    { to: '/app', label: 'Tổng quan', icon: LayoutDashboard, roles: ['ADMIN'], end: true, us: 'US5–US8', mota: 'KPI, biểu đồ thu học phí, chuyên cần và các hóa đơn cần chú ý.' },
    { to: '/app/hoc-vien', label: 'Học viên & Phụ huynh', icon: Users, roles: ['ADMIN'], us: 'US4', mota: 'Danh sách học viên, liên kết phụ huynh và nhập dữ liệu từ Excel cũ có xem trước, đánh dấu dòng lỗi.' },
    { to: '/app/lop-hoc', label: 'Lớp học & Ghi danh', icon: GraduationCap, roles: ['ADMIN'], us: 'US5', mota: 'Tạo lớp, gán giáo viên, lập lịch buổi học và ghi danh học viên.' },
    { to: '/app/hoc-phi', label: 'Học phí & Hóa đơn', icon: Receipt, roles: ['ADMIN'], us: 'US5, US8', mota: 'Tính học phí theo số buổi, ghi nhận thanh toán, chỉnh sửa số tiền kèm lý do.' },
    { to: '/app/nhac-no', label: 'Nhắc học phí', icon: BellRing, roles: ['ADMIN'], us: 'US6', mota: 'Lịch nhắc tự động qua Zalo ZNS / Email và nhật ký từng lần gửi.' },
    { to: '/app/bao-cao', label: 'Báo cáo cuối tháng', icon: BarChart3, roles: ['ADMIN'], us: 'US7', mota: 'Tổng hợp điểm danh, học phí đã thu và còn nợ; xuất Excel/CSV.' },
    { to: '/app/kiem-toan', label: 'Nhật ký kiểm toán', icon: ScrollText, roles: ['ADMIN'], us: 'US8', mota: 'Tra cứu ai đã sửa học phí của ai, lúc nào, giá trị cũ và mới.' },
    { to: '/app/lich-lop', label: 'Lịch lớp của tôi', icon: CalendarDays, roles: ['TEACHER'], us: 'US3', mota: 'Các lớp và buổi học bạn phụ trách theo ngày/tuần.' },
    { to: '/app/diem-danh', label: 'Điểm danh nhanh', icon: ClipboardCheck, roles: ['TEACHER'], us: 'US3', mota: 'Điểm danh cả lớp trong dưới 2 phút: có mặt, vắng, đi trễ, ghi chú ngắn.' },
    { to: '/app/con/diem-danh', label: 'Điểm danh của con', icon: ClipboardCheck, roles: ['PARENT'], us: 'US3', mota: 'Lịch sử điểm danh của con theo từng buổi học.' },
    { to: '/app/con/hoc-phi', label: 'Học phí & nhắc nợ', icon: Wallet, roles: ['PARENT'], us: 'US6, US8', mota: 'Các kỳ học phí, số tiền đã nộp/còn nợ và thông báo nhắc đã nhận.' },
]

export const navChoVaiTro = (role: VaiTro): NavItem[] => NAV.filter((n) => n.roles.includes(role))

export const TRANG_CHU: Record<VaiTro, string> = {
    ADMIN: '/app',
    TEACHER: '/app/lich-lop',
    PARENT: '/app/con/diem-danh',
}

export const NHAN_VAI_TRO: Record<VaiTro, string> = {
    ADMIN: 'Quản trị trung tâm',
    TEACHER: 'Giáo viên',
    PARENT: 'Phụ huynh',
}