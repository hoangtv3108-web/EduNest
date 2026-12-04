import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { todayISO } from '../lib/format'
import type { DuLieuTrungTam, VaiTro } from '../types'
import { KHOA_TRUNG_TAM, taoDuLieuMau } from './trungTam'

export interface DemoState {
    khoa: string
    setKhoa: (k: string) => void
    vaiTro: VaiTro
    setVaiTro: (r: VaiTro) => void
    today: string
    data: DuLieuTrungTam
}

const Ctx = createContext<DemoState | null>(null)

export function DemoProvider({ children }: { children: ReactNode }) {
    const [khoa, setKhoa] = useState(KHOA_TRUNG_TAM[0])
    const [vaiTro, setVaiTro] = useState<VaiTro>('ADMIN')
    const [today] = useState(() => todayISO())
    const data = useMemo(() => taoDuLieuMau(khoa, today), [khoa, today])
    const value = useMemo(() => ({ khoa, setKhoa, vaiTro, setVaiTro, today, data }), [khoa, vaiTro, today, data])
    return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** Trả null khi không nằm trong DemoProvider (chế độ dữ liệu thật). */
export const useDemo = (): DemoState | null => useContext(Ctx)