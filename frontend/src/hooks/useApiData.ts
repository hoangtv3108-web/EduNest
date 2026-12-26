import { useCallback, useEffect, useState } from 'react'

export function useApiData<T>(load: () => Promise<T>, keepPrevious = false) {
    const [request, setRequest] = useState(0)
    const retry = useCallback(() => setRequest((n) => n + 1), [])
    const [result, setResult] = useState<{ load: typeof load; request: number; data?: T; error?: string }>()
    useEffect(() => {
        let current = true
        load().then(
            (data) => { if (current) setResult({ load, request, data }) },
            (error: Error) => { if (current) setResult({ load, request, error: error.message }) },
        )
        return () => { current = false }
    }, [load, request])
    const active = result?.load === load && result.request === request ? result : undefined
    const previous = keepPrevious && !active && result?.load === load ? result.data : undefined
    return { data: active?.data ?? previous, error: active?.error, loading: !active, retry }
}
