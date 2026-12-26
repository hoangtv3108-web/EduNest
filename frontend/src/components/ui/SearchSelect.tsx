import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronsUpDown, Search, X } from 'lucide-react'
import { foldSearch } from '../../lib/format'

export interface Choice { value: string; label: string; detail?: string }
interface Props {
    label: string
    options: Choice[]
    value: string
    onChange: (value: string) => void
    placeholder?: string
    clearable?: boolean
    disabled?: boolean
    loading?: boolean
}

export default function SearchSelect({ label, options, value, onChange, placeholder = 'Chọn', clearable, disabled, loading }: Props) {
    const id = useId()
    const trigger = useRef<HTMLButtonElement>(null)
    const popup = useRef<HTMLDivElement>(null)
    const input = useRef<HTMLInputElement>(null)
    const [open, setOpen] = useState(false)
    const [query, setQuery] = useState('')
    const [index, setIndex] = useState(-1)
    const [position, setPosition] = useState({ left: 0, top: 0, width: 0, maxHeight: 260, above: false })
    const selected = options.find(option => option.value === value)
    const filtered = useMemo(() => options.filter(option =>
        foldSearch(option.label + ' ' + (option.detail ?? '')).includes(foldSearch(query.trim()))), [options, query])

    function close(restore = false) {
        setOpen(false)
        if (restore) trigger.current?.focus()
    }
    function expand(fromEnd = false) {
        setQuery('')
        setIndex(fromEnd ? options.length - 1 : -1)
        setOpen(true)
    }
    function choose(option: Choice) {
        onChange(option.value)
        close(true)
    }

    useLayoutEffect(() => {
        if (!open || disabled || !trigger.current) return
        const anchor = trigger.current
        const viewport = window.visualViewport
        function place() {
            const rect = anchor.getBoundingClientRect()
            const left = viewport?.offsetLeft ?? 0
            const top = viewport?.offsetTop ?? 0
            const widthAvailable = viewport?.width ?? window.innerWidth
            const heightAvailable = viewport?.height ?? window.innerHeight
            const below = top + heightAvailable - rect.bottom - 12
            const above = rect.top - top - 12
            const opensAbove = below < 270 && above > below
            const width = Math.min(Math.max(rect.width, 220), widthAvailable - 16)
            setPosition({
                left: Math.max(left + 8, Math.min(rect.left, left + widthAvailable - width - 8)),
                top: opensAbove ? rect.top - 6 : rect.bottom + 6,
                width, maxHeight: Math.max(90, Math.min(310, opensAbove ? above : below)), above: opensAbove,
            })
        }
        function outside(event: PointerEvent) {
            const target = event.target as Node
            if (!anchor.contains(target) && !popup.current?.contains(target)) setOpen(false)
        }
        place()
        input.current?.focus()
        window.addEventListener('resize', place)
        window.addEventListener('scroll', place, true)
        viewport?.addEventListener('resize', place)
        viewport?.addEventListener('scroll', place)
        document.addEventListener('pointerdown', outside)
        return () => {
            window.removeEventListener('resize', place)
            window.removeEventListener('scroll', place, true)
            viewport?.removeEventListener('resize', place)
            viewport?.removeEventListener('scroll', place)
            document.removeEventListener('pointerdown', outside)
        }
    }, [disabled, open])

    useEffect(() => {
        if (open && index >= 0) document.getElementById(id + '-' + index)?.scrollIntoView?.({ block: 'nearest' })
    }, [id, index, open])

    return <div className="ax-select-field">
        <span id={id + '-label'} className="ax-control-label">{label}</span>
        <div className="ax-select-control">
            <button ref={trigger} type="button" role="combobox" className="ax-select-trigger"
                aria-labelledby={id + '-label'} aria-describedby={id + '-value'} aria-expanded={open && !disabled} aria-controls={open && !disabled ? id + '-list' : undefined}
                disabled={disabled} onClick={() => open ? close() : expand()}
                onKeyDown={event => {
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                        event.preventDefault()
                        expand(event.key === 'ArrowUp')
                    }
                }}>
                <span id={id + '-value'} className={selected ? '' : 'ax-sub'}>{selected?.label ?? placeholder}</span><ChevronsUpDown size={16} />
            </button>
            {clearable && value && <button type="button" className="ax-select-clear" aria-label={`Xóa lựa chọn ${label}`}
                disabled={disabled} onClick={() => { onChange(''); close(true) }}><X size={15} /></button>}
        </div>
        {open && !disabled && createPortal(<div ref={popup} className="ax-select-popup"
            style={{ left: position.left, top: position.top, width: position.width, maxHeight: position.maxHeight,
                transform: position.above ? 'translateY(-100%)' : undefined }}>
            <div className="ax-select-search"><Search size={16} />
                <input ref={input} aria-label={`Tìm ${label.toLocaleLowerCase('vi')}`} role="combobox" aria-expanded
                    aria-controls={id + '-list'} aria-autocomplete="list" aria-activedescendant={!loading && filtered[index] ? id + '-' + index : undefined}
                    placeholder="Tìm lựa chọn…" value={query} onChange={event => { setQuery(event.target.value); setIndex(-1) }}
                    onKeyDown={event => {
                        if (event.key === 'Escape' || event.key === 'Tab') {
                            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation() }
                            close(true)
                        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                            event.preventDefault()
                            if (filtered.length) setIndex(current => current < 0
                                ? (event.key === 'ArrowDown' ? 0 : filtered.length - 1)
                                : (current + (event.key === 'ArrowDown' ? 1 : -1) + filtered.length) % filtered.length)
                        } else if (event.key === 'Enter') {
                            event.preventDefault()
                            const option = filtered[index] ?? (filtered.length === 1 ? filtered[0] : undefined)
                            if (!loading && option) choose(option)
                        }
                    }} />
            </div>
            <div id={id + '-list'} role="listbox" aria-labelledby={id + '-label'} className="ax-select-options" aria-busy={loading}>
                {!loading && filtered.map((option, i) => <div key={option.value} id={id + '-' + i} role="option"
                    aria-selected={option.value === value} className={i === index ? 'is-highlighted' : undefined}
                    onPointerDown={event => event.preventDefault()} onClick={() => choose(option)}>
                    <span><strong>{option.label}</strong>{option.detail && <small>{option.detail}</small>}</span>
                    {option.value === value && <Check size={16} />}
                </div>)}
            </div>
            {(loading || !filtered.length) && <span className="ax-select-message" role="status">
                {loading ? 'Đang tải lựa chọn…' : 'Không tìm thấy kết quả'}
            </span>}
        </div>, trigger.current?.closest('dialog[open]') ?? document.body)}
    </div>
}
