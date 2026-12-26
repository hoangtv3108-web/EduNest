import { X } from 'lucide-react'
import type { Choice } from './SearchSelect'

export default function ChoiceChips({ options, onRemove, disabled }: {
    options: Choice[]; onRemove: (value: string) => void; disabled?: boolean
}) {
    if (!options.length) return null
    return <ul className="ax-choice-chips" aria-label="Lựa chọn hiện tại">
        {options.map(option => <li key={option.value}>
            <span>{option.label}</span>
            <button type="button" disabled={disabled} onClick={() => onRemove(option.value)}
                aria-label={`Bỏ chọn ${option.label}`}><X size={14} aria-hidden="true" /></button>
        </li>)}
    </ul>
}
