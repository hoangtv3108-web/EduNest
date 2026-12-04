import type { ReactNode } from 'react'
import type { Tone } from './KpiCard'

export default function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
    return <span className={`ax-badge tone-${tone}`}>{children}</span>
}