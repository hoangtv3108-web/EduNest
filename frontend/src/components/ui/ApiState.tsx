import Notice from './Notice'

export function LoadingState() {
    return (
        <div className="ax-skeleton" role="status">
            <span aria-hidden="true" /><span aria-hidden="true" /><span aria-hidden="true" />
            <p className="visually-hidden">Đang tải dữ liệu…</p>
        </div>
    )
}

export default function ApiState({ error, retry }: { error?: string; retry: () => void }) {
    if (!error) return <LoadingState />
    return (
        <Notice tone="warning">
            <span role="alert">{error}</span>{' '}
            <button type="button" className="ax-btn ax-btn-outline" onClick={retry}>Thử lại</button>
        </Notice>
    )
}

