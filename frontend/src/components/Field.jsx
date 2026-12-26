import { useId } from 'react'

export default function Field({ label, error, ...inputProps }) {
    const id = useId()
    const inputId = inputProps.id ?? id
    const errorId = id + '-error'
    const description = [inputProps['aria-describedby'], error && errorId].filter(Boolean).join(' ')
    return (
        <div className="field">
            <label htmlFor={inputId}>{label}</label>
            <input {...inputProps} id={inputId} aria-invalid={error ? 'true' : undefined}
                aria-describedby={description || undefined} />
            {error && <small id={errorId} className="field-error">{error}</small>}
        </div>
    )
}
