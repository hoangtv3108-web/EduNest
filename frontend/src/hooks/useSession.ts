import { useAuth } from '../auth/AuthContext'
import { USE_MOCK } from '../lib/env'
import { useDemo } from '../mock/DemoContext'
import type { DuLieuTrungTam, VaiTro } from '../types'

export interface Session {
    isDemo: boolean
    userName: string
    role: VaiTro
    tenantName: string
    tenantCode: string
    tenantId: string
    today: string
    /** Dữ liệu mẫu; null khi chạy với backend thật */
    data: DuLieuTrungTam | null
}

function vaiTroTuRealmRoles(roles: string[]): VaiTro {
    if (roles.includes('CENTER_ADMIN')) return 'ADMIN'
    if (roles.includes('TEACHER')) return 'TEACHER'
    return 'PARENT'
}

/**
 * Nguồn thông tin phiên duy nhất cho giao diện. Chế độ demo lấy từ dữ liệu mẫu;
 * chế độ thật lấy từ token Keycloak (tenant_id do máy chủ ký, giao diện chỉ hiển thị, không cho sửa).
 */
export function useSession(): Session {
    const demo = useDemo()
    const { user } = useAuth() as { user: { name?: string; email?: string; tenantId?: string | null; roles: string[] } | null }

    if (USE_MOCK && demo) {
        const giaoVien = demo.data.lop[0].giaoVien
        const phuHuynh = demo.data.hocVien[0].phuHuynh.hoTen
        const ten = demo.vaiTro === 'ADMIN' ? 'Nguyễn Thị Hồng' : demo.vaiTro === 'TEACHER' ? giaoVien : phuHuynh
        return {
            isDemo: true,
            userName: ten,
            role: demo.vaiTro,
            tenantName: demo.data.ten,
            tenantCode: demo.data.ma,
            tenantId: demo.data.id,
            today: demo.today,
            data: demo.data,
        }
    }
    return {
        isDemo: false,
        userName: user?.name ?? user?.email ?? 'Người dùng',
        role: vaiTroTuRealmRoles(user?.roles ?? []),
        tenantName: 'Trung tâm của bạn',
        tenantCode: '',
        tenantId: user?.tenantId ?? '',
        today: '',
        data: null,
    }
}