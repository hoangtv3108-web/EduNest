import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export interface Crumb {
    label: string
    to?: string
}

interface PageHeaderProps {
    crumbs: Crumb[]
    title: string
    description?: string
    actions?: ReactNode
}

export default function PageHeader({ crumbs, title, description, actions }: PageHeaderProps) {
    return (
        <div className="ax-page-head">
            <div>
                {crumbs.length > 0 && <nav aria-label="Đường dẫn" className="ax-crumbs">
                    <ol>
                        {crumbs.map((c, i) => (
                            <li key={`${c.label}-${i}`} aria-current={i === crumbs.length - 1 ? 'page' : undefined}>
                                {c.to && i < crumbs.length - 1 ? <Link to={c.to}>{c.label}</Link> : c.label}
                            </li>
                        ))}
                    </ol>
                </nav>}
                <h1 className="ax-page-title">{title}</h1>
                {description && <p className="ax-page-desc">{description}</p>}
            </div>
            {actions && <div className="ax-page-actions">{actions}</div>}
        </div>
    )
}
