import {
    BarChart3, BellRing, CalendarDays, ClipboardCheck, GraduationCap, LayoutDashboard,
    Receipt, ScrollText, Users, UserRoundCog, Wallet, type LucideIcon,
} from 'lucide-react'
import type { VaiTro } from '../../types'

interface NavItem {
    to: string
    label: string
    group: string
    icon: LucideIcon
    roles: VaiTro[]
}

export const NAV: NavItem[] = [
    { to: '/app', label: 'Tổng quan', group: 'Không gian làm việc', icon: LayoutDashboard, roles: ['ADMIN'] },
    { to: '/app/hoc-vien', label: 'Học viên & phụ huynh', group: 'Đào tạo', icon: Users, roles: ['ADMIN'] },
    { to: '/app/lop-hoc', label: 'Lớp học & ghi danh', group: 'Đào tạo', icon: GraduationCap, roles: ['ADMIN'] },
    { to: '/app/lich-hoc', label: 'Lịch học', group: 'Đào tạo', icon: CalendarDays, roles: ['ADMIN'] },
    { to: '/app/diem-danh', label: 'Điểm danh nhanh', group: 'Đào tạo', icon: ClipboardCheck, roles: ['ADMIN'] },
    { to: '/app/hoc-phi', label: 'Học phí & hóa đơn', group: 'Tài chính', icon: Receipt, roles: ['ADMIN'] },
    { to: '/app/nhac-no', label: 'Nhắc học phí', group: 'Tài chính', icon: BellRing, roles: ['ADMIN'] },
    { to: '/app/bao-cao', label: 'Báo cáo cuối tháng', group: 'Báo cáo', icon: BarChart3, roles: ['ADMIN'] },
    { to: '/app/tai-khoan', label: 'Quản lý tài khoản', group: 'Quản trị', icon: UserRoundCog, roles: ['ADMIN'] },
    { to: '/app/kiem-toan', label: 'Nhật ký kiểm toán', group: 'Quản trị', icon: ScrollText, roles: ['ADMIN'] },
    { to: '/app/lich-lop', label: 'Lịch lớp của tôi', group: 'Giảng dạy', icon: CalendarDays, roles: ['TEACHER'] },
    { to: '/app/diem-danh', label: 'Điểm danh nhanh', group: 'Giảng dạy', icon: ClipboardCheck, roles: ['TEACHER'] },
    { to: '/app/con/diem-danh', label: 'Điểm danh của con', group: 'Theo dõi học tập', icon: ClipboardCheck, roles: ['PARENT'] },
    { to: '/app/con/lich', label: 'Lịch học của con', group: 'Theo dõi học tập', icon: CalendarDays, roles: ['PARENT'] },
    { to: '/app/con/hoc-phi', label: 'Học phí', group: 'Theo dõi học tập', icon: Wallet, roles: ['PARENT'] },
]

export const navChoVaiTro = (role: VaiTro): NavItem[] => NAV.filter((n) => n.roles.includes(role))
export const TRANG_CHU: Record<VaiTro, string> = { ADMIN: '/app', TEACHER: '/app/lich-lop', PARENT: '/app/con/diem-danh' }
export const NHAN_VAI_TRO: Record<VaiTro, string> = { ADMIN: 'Quản trị trung tâm', TEACHER: 'Giáo viên', PARENT: 'Phụ huynh' }
