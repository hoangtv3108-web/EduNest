import type { ReactNode } from 'react'
import type { Tone } from './KpiCard'

export default function Notice({ tone = 'info', children }: { tone?: Tone; children: ReactNode }) {
    return <div className={`ax-notice tone-${tone}`} role="status">{children}</div>
}