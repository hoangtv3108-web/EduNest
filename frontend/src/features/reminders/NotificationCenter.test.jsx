import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import NotificationCenter from './NotificationCenter'

const { request } = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock('../../api/http', () => ({ api: request }))

beforeEach(() => {
    request.mockReset()
    request.mockImplementation(async (path) => {
        if (path.endsWith('/cai-dat')) return { dispatchEnabled: true, smsConfigured: true, settings: {}, provider: 'twilio' }
        if (path.endsWith('/tong-quan')) return { totals: [{ state:'SUBMITTED', count:1 }], todaySegments:1, monthSegments:1 }
        if (path.endsWith('/thong-bao')) return [{
            id:'event', trangThai:'SUBMITTED', kenhGui:'SMS', nguoiNhan:'+8******678', tenHocVien:'Fixture',
            kyHocPhi:'Kỳ fixture', tenLop:'Lớp fixture', ngayNhac:'2026-12-06', ngayTao:'2026-12-06T09:00:00+07:00',
        }]
        if (path.endsWith('/xem-truoc')) return { student:'Fixture', period:'Kỳ fixture', due:'2026-12-09', fingerprint:'digest',
            channel:'SMS', text:'EduNest nhắc học phí.', canSend:true, size:{ encoding:'GSM-7', units:20, segments:1 } }
        if (path === '/api/hoa-don') return [{ id:'invoice', tenHocVien:'Fixture', tenLop:'Lớp', kyHocPhi:'Kỳ', soTien:10,
            hanDong:'2026-12-09', trangThai:'CHUA_THANH_TOAN' }]
        return []
    })
})

it('distinguishes transmission acceptance from confirmed delivery', async () => {
    render(<MemoryRouter><NotificationCenter /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', {name:'Lịch sử'}))
    const rows = within(await screen.findByRole('table', { name:'Lịch sử gửi' }))
    expect(rows.getByRole('cell', { name:'Kênh đã tiếp nhận' })).toBeTruthy()
    expect(rows.queryByRole('cell', { name:'Đã phát tin' })).toBeNull()
    expect(rows.getByRole('cell', { name:(text) => text.includes('+8******678') })).toBeTruthy()
})

it('loads a preview without posting a reminder', async () => {
    render(<MemoryRouter><NotificationCenter /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', {name:'Xem trước'}))
    expect(await screen.findByText('EduNest nhắc học phí.')).toBeTruthy()
    expect(request.mock.calls.some(([url]) => url.endsWith('/yeu-cau'))).toBe(false)
})
