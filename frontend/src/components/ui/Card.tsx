import type { ReactNode } from 'react'

interface CardProps {
    title?: string
    subtitle?: string
    actions?: ReactNode
    children: ReactNode
    className?: string
}

export default function Card({ title, subtitle, actions, children, className = '' }: CardProps) {
    return (
        <section className={`ax-card ${className}`}>
            {(title || actions) && (
                <header className="ax-card-head">
                    <div>
                        {title && <h2 className="ax-card-title">{title}</h2>}
                        {subtitle && <p className="ax-card-sub">{subtitle}</p>}
                    </div>
                    {actions && <div className="ax-card-actions">{actions}</div>}
                </header>
            )}
            <div className="ax-card-body">{children}</div>
        </section>
    )
}