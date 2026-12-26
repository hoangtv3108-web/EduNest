const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', minimumFractionDigits: 0, maximumFractionDigits: 2 })

export const formatVND = (n: number): string => vnd.format(n)

export function foldSearch(value: string): string {
    return value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd')
}

/** ISO yyyy-mm-dd (hoặc ISO datetime) -> dd/MM/yyyy */
export function formatDate(iso: string): string {
    const [y, m, d] = iso.slice(0, 10).split('-')
    return `${d}/${m}/${y}`
}

export function formatDateTime(iso: string): string {
    return `${formatDate(iso)} ${iso.slice(11, 16)}`
}

/** Số ngày từ `today` đến `iso` (âm nếu đã qua). Cả hai tính theo ngày, không theo giờ. */
export function daysUntil(iso: string, today: string): number {
    const a = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))
    const b = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10))
    return Math.round((a - b) / 86_400_000)
}

export function addDays(iso: string, n: number): string {
    const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n))
    return d.toISOString().slice(0, 10)
}

export function todayISO(now: Date = new Date()): string {
    // Ngày theo giờ Việt Nam để không lệch khi chạy ở múi giờ khác
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now)
}

export function rutGonId(id: string): string {
    return id.length > 13 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id
}
