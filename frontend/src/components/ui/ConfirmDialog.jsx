import { useEffect, useRef } from 'react'

export default function ConfirmDialog({ title, description, onConfirm, onCancel, destructive = false }) {
    const dialog = useRef(null)
    useEffect(() => {
        const element = dialog.current
        element.showModal()
        return () => element.close()
    }, [])
    return (
        <dialog ref={dialog} className="ax-dialog" aria-labelledby="confirm-title"
            onCancel={event => { event.preventDefault(); onCancel() }}>
            <h2 id="confirm-title">{title}</h2>
            <p>{description}</p>
            <div className="btn-group">
                <button type="button" className="ax-btn ax-btn-outline" autoFocus onClick={onCancel}>Quay lại</button>
                <button type="button" className={`ax-btn ${destructive ? 'tone-danger' : 'ax-btn-primary'}`} onClick={onConfirm}>Xác nhận</button>
            </div>
        </dialog>
    )
}

