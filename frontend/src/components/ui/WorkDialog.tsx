import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export default function WorkDialog({ title, children, onClose, busy = false, drawer = false }: {
    title: string; children: ReactNode; onClose: () => void; busy?: boolean; drawer?: boolean
}) {
    const dialog = useRef<HTMLDialogElement>(null)
    const heading = useId()
    useLayoutEffect(() => {
        const element = dialog.current
        const opener = document.activeElement
        element?.showModal()
        return () => {
            element?.close()
            if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
        }
    }, [])
    return <dialog ref={dialog} className={'ax-dialog ax-work-dialog' + (drawer ? ' signature-drawer' : '')} aria-labelledby={heading}
        onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
        <header className="ax-dialog-head">
            <h2 id={heading}>{title}</h2>
            <button type="button" className="ax-icon-btn" aria-label="Đóng" disabled={busy} onClick={onClose}><X size={20} /></button>
        </header>
        {children}
    </dialog>
}
