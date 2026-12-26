import { describe, expect, it } from 'vitest'
import { addDays, daysUntil, formatDate, formatDateTime, formatVND, rutGonId, todayISO } from './format'

describe('format', () => {
    it('định dạng tiền VND theo kiểu Việt Nam', () => {
        expect(formatVND(1_500_000)).toMatch(/^1\.500\.000\s?₫$/)
        expect(formatVND(125000.25)).toMatch(/^125\.000,25\s?₫$/)
        expect(formatVND(0)).toMatch(/^0\s?₫$/)
    })

    it('định dạng ngày dd/MM/yyyy và có giờ', () => {
        expect(formatDate('2026-12-03')).toBe('03/12/2026')
        expect(formatDateTime('2026-12-03T08:05:00')).toBe('03/12/2026 08:05')
    })

    it('tính số ngày còn lại, âm khi đã qua hạn, đúng qua ranh giới tháng và năm', () => {
        expect(daysUntil('2026-12-05', '2026-12-03')).toBe(2)
        expect(daysUntil('2026-12-03', '2026-12-03')).toBe(0)
        expect(daysUntil('2026-11-30', '2026-12-03')).toBe(-3)
        expect(daysUntil('2027-01-02', '2026-12-30')).toBe(3)
    })

    it('cộng ngày qua ranh giới tháng, năm và năm nhuận', () => {
        expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
        expect(addDays('2026-12-03', -3)).toBe('2026-11-30')
        expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    })

    it('ngày hôm nay tính theo giờ Việt Nam, không theo UTC', () => {
        // 18:00 UTC ngày 3/12 đã là 01:00 ngày 4/12 ở Việt Nam
        expect(todayISO(new Date('2026-12-03T18:00:00Z'))).toBe('2026-12-04')
        expect(todayISO(new Date('2026-12-03T10:00:00Z'))).toBe('2026-12-03')
    })

    it('rút gọn mã dài, giữ nguyên mã ngắn', () => {
        expect(rutGonId('3f9c1b2e-7a4d-4e61-9c0a-5b8d2e7f1a10')).toBe('3f9c1b2e…1a10')
        expect(rutGonId('PA-001')).toBe('PA-001')
    })
})