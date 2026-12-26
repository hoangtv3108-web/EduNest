import type { ReactNode } from 'react'
import { Inbox, type LucideIcon } from 'lucide-react'

export default function EmptyState({ icon: Icon = Inbox, title, children, action }: {
    icon?: LucideIcon
    title: string
    children?: ReactNode
    action?: ReactNode
}) {
    return (
        <div className="ax-empty-visual">
            <span aria-hidden="true"><Icon size={20} /></span>
            <strong>{title}</strong>
            {children && <p>{children}</p>}
            {action}
        </div>
    )
}

