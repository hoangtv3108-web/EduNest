import { useCallback, useState } from 'react'
import { layDiemDanhCon, layHoaDonCon, layLichCon } from '../../api/portalApi'
import PageHeader from '../../components/layout/PageHeader'
import ApiState from '../../components/ui/ApiState'
import Card from '../../components/ui/Card'
import DataTable from '../../components/ui/DataTable'
import { useApiData } from '../../hooks/useApiData'
import { addDays, formatDate, formatVND, todayISO } from '../../lib/format'
import StatusBadge from '../../components/ui/StatusBadge'
import KpiCard from '../../components/ui/KpiCard'
import { Wallet, Receipt } from 'lucide-react'
import ChiTietHocPhi, { TrangThaiThu } from '../tuition/ChiTietHocPhi'

const TRANG_THAI: Record<string, string> = {
    CO_MAT: 'Có mặt', VANG: 'Vắng', CO_PHEP: 'Vắng có phép',
}

export function ConLichPage() {
    const [start, setStart] = useState(todayISO)
    const load = useCallback(() => layLichCon(start, addDays(start, 6)), [start])
    const result = useApiData(load)
    return <>
        <PageHeader crumbs={[{ label: 'Trang chủ', to: '/app' }, { label: 'Lịch học của con' }]} title="Lịch học của con" />
        <Card title="Lịch trong 7 ngày" subtitle={formatDate(start) + ' – ' + formatDate(addDays(start, 6))}>
            <div className="ax-toolbar">
                <button className="ax-btn ax-btn-outline" onClick={() => setStart(addDays(start, -7))}>7 ngày trước</button>
                <button className="ax-btn ax-btn-outline" onClick={() => setStart(todayISO())}>Hôm nay</button>
                <button className="ax-btn ax-btn-outline" onClick={() => setStart(addDays(start, 7))}>7 ngày sau</button>
                <label className="field">Từ ngày<input type="date" value={start} onChange={e => { if (e.target.value) setStart(e.target.value) }} /></label>
            </div>
            {!result.data ? <ApiState {...result} /> : <DataTable label="Lịch học của con" rows={result.data}
                rowKey={r => r.id + ':' + r.hocVienId} empty="Không có buổi học cho học viên được liên kết trong khoảng này." columns={[
                    { key: 'hocVien', header: 'Học viên', cell: r => r.tenHocVien },
                    { key: 'ngay', header: 'Ngày', cell: r => formatDate(r.ngayHoc) },
                    { key: 'gio', header: 'Khung giờ', cell: r => r.gioBatDau.slice(0, 5) + ' – ' + r.gioKetThuc.slice(0, 5) },
                    { key: 'lop', header: 'Lớp học', cell: r => r.tenLop },
                    { key: 'trangThai', header: 'Trạng thái', cell: r => <StatusBadge tone={r.trangThai === 'CANCELLED' ? 'warning' : 'neutral'}>
                        {r.trangThai === 'CANCELLED' ? 'Đã hủy' : r.hocBu ? 'Học bù' : 'Có lịch'}
                    </StatusBadge> },
                ]} />}
        </Card>
    </>
}

export function ConDiemDanhPage() {
    const result = useApiData(layDiemDanhCon)
    return <>
        <PageHeader crumbs={[{ label: 'Trang chủ', to: '/app' }, { label: 'Điểm danh của con' }]} title="Điểm danh của con" />
        {!result.data ? <ApiState {...result} /> : <Card title="Lịch sử điểm danh">
            <DataTable label="Lịch sử điểm danh" rows={result.data} rowKey={(r) => r.id} empty="Chưa có kết quả điểm danh cho học viên được liên kết." columns={[
                { key: 'hocVien', header: 'Học viên', cell: (r) => r.tenHocVien },
                { key: 'ngayHoc', header: 'Ngày học', cell: (r) => formatDate(r.ngayHoc) },
                { key: 'lop', header: 'Lớp học', cell: (r) => r.tenLop },
                { key: 'trangThai', header: 'Trạng thái', cell: (r) => <StatusBadge
                    tone={r.trangThai === 'CO_MAT' ? 'success' : r.trangThai === 'VANG' ? 'danger' : 'neutral'}>
                    {TRANG_THAI[r.trangThai] ?? r.trangThai}
                </StatusBadge> },
                { key: 'ghiChu', header: 'Ghi chú giáo viên', cell: (r) => r.ghiChu || '—' },
            ]} />
        </Card>}
    </>
}

export function ConHocPhiPage() {
    const result = useApiData(layHoaDonCon)
    const [invoice,setInvoice] = useState('')
    const unpaid = (result.data ?? []).filter(row => (row.conNo ?? (row.trangThai === 'CHUA_THANH_TOAN' ? row.soTien : 0)) > 0)
    const today = todayISO()
    return <>
        <PageHeader crumbs={[{ label: 'Trang chủ', to: '/app' }, { label: 'Học phí' }]} title="Học phí" />
        {!result.data ? <ApiState {...result} /> : <>
            <div className="ax-parent-kpis">
                <KpiCard icon={Wallet} label="Còn phải đóng" value={formatVND(unpaid.reduce((sum, row) => sum + (row.conNo ?? row.soTien), 0))} />
                <KpiCard icon={Receipt} label="Hóa đơn chưa đóng" value={unpaid.length}
                    hint={`${unpaid.filter(row => row.hanDong < today).length} hóa đơn quá hạn`} />
            </div>
            <Card title="Hóa đơn học phí">
            <DataTable label="Hóa đơn học phí" rows={result.data} rowKey={(r) => r.id} empty="Chưa có hóa đơn cho học viên được liên kết." columns={[
                { key: 'hocVien', header: 'Học viên', cell: (r) => r.tenHocVien },
                { key: 'lop', header: 'Lớp', cell: (r) => r.tenLop },
                { key: 'ky', header: 'Kỳ học phí', cell: (r) => r.kyHocPhi },
                { key: 'soBuoi', header: 'Số buổi', cell: (r) => r.soBuoi },
                { key: 'soTien', header: 'Số tiền', align: 'right', cell: (r) => formatVND(r.soTien) },
                { key: 'hanDong', header: 'Hạn đóng', cell: (r) => formatDate(r.hanDong) },
                { key: 'conNo', header: 'Còn phải đóng', align: 'right', cell: r => formatVND(r.conNo ?? (r.trangThai === 'DA_THANH_TOAN' ? 0 : r.soTien)) },
                { key: 'trangThai', header: 'Trạng thái', cell: r => <TrangThaiThu state={r.trangThai}
                    late={r.trangThai !== 'DA_THANH_TOAN' && (r.conNo ?? r.soTien)>0 && r.hanDong<today} /> },
                { key: 'detail', header: 'Hóa đơn', cell: r => <button className="ax-btn ax-btn-outline"
                    onClick={() => setInvoice(r.id)}>Chi tiết & phiếu thu</button> },
            ]} />
        </Card></>}
        {invoice && <ChiTietHocPhi id={invoice} parent onClose={() => setInvoice('')} />}
    </>
}
