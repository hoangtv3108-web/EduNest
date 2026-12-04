import { webcrypto } from 'node:crypto'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

// Mặc định cho unit test chế độ demo (App.production.test.tsx sẽ tự ghi đè khi test bản prod).
beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK', 'true')
})

// jsdom không có crypto.subtle; dùng Web Crypto của Node để test PKCE đúng như trình duyệt.
if (!globalThis.crypto?.subtle) {
    Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
}

// Vitest không bật globals nên Testing Library không tự dọn DOM sau mỗi test.
afterEach(() => cleanup())

// jsdom không có ResizeObserver mà Recharts (ResponsiveContainer) cần; stub rỗng là đủ cho test.
globalThis.ResizeObserver ??= class {
    observe() { }
    unobserve() { }
    disconnect() { }
}