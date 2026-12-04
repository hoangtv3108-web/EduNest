import { Hammer } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import Card from '../../components/ui/Card'
import type { NavItem } from '../../components/layout/nav'

export default function ComingSoonPage({ item }: { item: NavItem }) {
    return (
        <>
            <PageHeader crumbs={[{ label: 'Trang chủ', to: '/app' }, { label: item.label }]} title={item.label} description={`Liên quan: ${item.us}`} />
            <Card>
                <div className="ax-soon">
                    <Hammer size={32} aria-hidden="true" />
                    <h2>Màn hình này đang được xây dựng</h2>
                    <p>{item.mota}</p>
                    <p className="ax-soon-note">Trong lúc chờ, chức năng thật vẫn dùng được ở “Giao diện cũ (đầy đủ)”.</p>
                </div>
            </Card>
        </>
    )
}