import { useMemo, useState } from 'react'
import { Download, FileSpreadsheet, Search, Upload } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import DataTable, { type Column } from '../../components/ui/DataTable'
import Notice from '../../components/ui/Notice'
import { useSession } from '../../hooks/useSession'
import { formatDate } from '../../lib/format'
import type { HocVien } from '../../types'

export default function HocVienPage() {
    const s = useSession()
    const [tuKhoa, setTuKhoa] = useState('')
    const [daMoPreview, setDaMoPreview] = useState(false)

    const lopMap = useMemo(() => new Map((s.data?.lop ?? []).map((l) => [l.id, l.ten])), [s.data])

    const dsLoc = useMemo(() => {
        const list = s.data?.hocVien ?? []
        const q = tuKhoa.trim().toLowerCase()
        if (!q) return list
        return list.filter((hv) =>
            hv.hoTen.toLowerCase().includes(q)
            || hv.ma.toLowerCase().includes(q)
            || hv.phuHuynh.hoTen.toLowerCase().includes(q)
            || hv.phuHuynh.sdtZalo.includes(q),
        )
    }, [s.data, tuKhoa])

    const cols: Column<HocVien>[] = [
        { key: 'ma', header: 'Mã HV', sort: (r) => r.ma, cell: (r) => <code>{r.ma}</code> },
        { key: 'hoTen', header: 'Học viên', sort: (r) => r.hoTen, cell: (r) => <strong>{r.hoTen}</strong> },
        { key: 'ngaySinh', header: 'Ngày sinh', sort: (r) => r.ngaySinh, cell: (r) => formatDate(r.ngaySinh) },
        { key: 'ph', header: 'Phụ huynh', sort: (r) => r.phuHuynh.hoTen, cell: (r) => r.phuHuynh.hoTen },
        { key: 'sdt', header: 'SĐT Zalo', cell: (r) => r.phuHuynh.sdtZalo || '—' },
        { key: 'email', header: 'Email', cell: (r) => r.phuHuynh.email || '—' },
        {
            key: 'lop',
            header: 'Lớp đang học',
            cell: (r) => r.lopIds.length === 0
                ? <Badge tone="neutral">Chưa xếp lớp</Badge>
                : <>{r.lopIds.map((id) => <Badge key={id} tone="primary">{lopMap.get(id) ?? id}</Badge>)}</>,
        },
    ]

    return (
        <>
            <PageHeader
                crumbs={[{ label: 'Trang chủ', to: '/app' }, { label: 'Học viên & Phụ huynh' }]}
                title="Học viên & Phụ huynh"
                description="Quản lý danh sách học viên, thông tin liên lạc phụ huynh và nhập hàng loạt từ Excel (.xlsx)."
                actions={
                    <a href="/mau-hoc-vien.xlsx" download="mau-hoc-vien.xlsx" className="ax-btn ax-btn-outline">
                        <Download size={15} aria-hidden="true" /> Tải file Excel mẫu
                    </a>
                }
            />

            {!s.data && <Notice tone="warning">Màn hình chưa nối dữ liệu thật. Vui lòng dùng Giao diện cũ (/legacy).</Notice>}

            <Card
                title="Nhập dữ liệu từ Excel (.xlsx)"
                subtitle="Hỗ trợ xem trước (Preview) và kiểm tra dòng lỗi trước khi lưu chính thức vào hệ thống"
                actions={
                    <button type="button" className="ax-btn ax-btn-primary" onClick={() => setDaMoPreview((v) => !v)}>
                        <Upload size={15} aria-hidden="true" /> {daMoPreview ? 'Ẩn xem trước mẫu' : 'Xem trước mẫu nhập Excel'}
                    </button>
                }
            >
                <p className="ax-sub">Cột mẫu chuẩn: <code>Họ tên PH | SĐT Zalo | Email | Họ tên Học Viên | Ngày sinh (dd/MM/yyyy)</code> · Giới hạn tối đa 2MB.</p>
                {daMoPreview && (
                    <div style={{ marginTop: 14 }}>
                        <Notice tone="success">
                            <FileSpreadsheet size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                            Kết quả kiểm tra mẫu: <strong>2/3 dòng hợp lệ</strong> (1 dòng sai định dạng ngày sinh được đánh dấu đỏ).
                        </Notice>
                        <div className="ax-table-scroll">
                            <table className="ax-table">
                                <thead>
                                    <tr><th>Dòng</th><th>Học viên</th><th>Ngày sinh</th><th>Phụ huynh</th><th>SĐT Zalo</th><th>Trạng thái</th></tr>
                                </thead>
                                <tbody>
                                    <tr><td>2</td><td>Nguyễn Bảo An</td><td>12/05/2016</td><td>Nguyễn Văn Bình</td><td>0901234567</td><td><Badge tone="success">Hợp lệ</Badge></td></tr>
                                    <tr><td>3</td><td>Trần Gia Hân</td><td>20/08/2015</td><td>Trần Thị Mai</td><td>0912345678</td><td><Badge tone="success">Hợp lệ</Badge></td></tr>
                                    <tr style={{ background: '#FEF2F2' }}><td>4</td><td>Lê Minh Khôi</td><td>32/13/2016</td><td>Lê Văn Dũng</td><td>0987654321</td><td><Badge tone="danger">Lỗi: Sai định dạng ngày</Badge></td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </Card>

            <div style={{ height: 18 }} />

            <Card
                title={`Danh sách học viên (${dsLoc.length})`}
                subtitle="Dữ liệu được phân tách riêng theo trung tâm hiện tại"
                actions={
                    <label className="ax-search" style={{ width: 280 }}>
                        <Search size={15} aria-hidden="true" />
                        <input
                            type="search"
                            placeholder="Tìm tên, mã HV, SĐT phụ huynh..."
                            value={tuKhoa}
                            onChange={(e) => setTuKhoa(e.target.value)}
                        />
                    </label>
                }
            >
                <DataTable label="Danh sách học viên" columns={cols} rows={dsLoc} rowKey={(r) => r.id} pageSize={8} />
            </Card>
        </>
    )
}
