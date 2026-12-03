import { useCallback, useReducer, useRef } from 'react'

/**
 * Chặn thao tác bị gửi 2 lần (bấm đúp, mạng chậm). run(khoa, fn) bỏ qua nếu cùng khoá đang chạy;
 * isBusy(khoa) dùng để vô hiệu hoá nút. Ref chặn ngay lập tức, state chỉ để vẽ lại giao diện.
 */
export function useBusy() {
    const dangChay = useRef(new Set())
    const [, veLai] = useReducer((n) => n + 1, 0)

    const run = useCallback(async (khoa, fn) => {
        if (dangChay.current.has(khoa)) return undefined
        dangChay.current.add(khoa)
        veLai()
        try {
            return await fn()
        } finally {
            dangChay.current.delete(khoa)
            veLai()
        }
    }, [])

    const isBusy = (khoa) => dangChay.current.has(khoa)
    return { run, isBusy }
}