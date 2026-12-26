import type { LucideIcon } from 'lucide-react'

export type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'

interface KpiCardProps {
    icon: LucideIcon
    tone?: Tone
    label: string
    value: string | number
    hint?: string
}

export default function KpiCard({ icon: Icon, tone = 'primary', label, value, hint }: KpiCardProps) {
    return (
        <article className="ax-card ax-kpi">
            <span className={`ax-kpi-icon tone-${tone}`} aria-hidden="true">
                <Icon size={22} />
            </span>
            <div className="ax-kpi-text">
                <p className="ax-kpi-label">{label}</p>
                <p className="ax-kpi-value">{value}</p>
                {hint && <p className="ax-kpi-hint">{hint}</p>}
            </div>
        </article>
    )
}
