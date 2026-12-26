import { webcrypto } from 'node:crypto'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom không có crypto.subtle; dùng Web Crypto của Node để test PKCE đúng như trình duyệt.
if (!globalThis.crypto?.subtle) {
    Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
}

// Vitest không bật globals nên Testing Library không tự dọn DOM sau mỗi test.
afterEach(() => cleanup())

// jsdom does not implement the native dialog methods used by the browser.
HTMLDialogElement.prototype.showModal ??= function () { this.open = true }
HTMLDialogElement.prototype.close ??= function () { this.open = false }

// jsdom không có ResizeObserver mà Recharts (ResponsiveContainer) cần; stub rỗng là đủ cho test.
globalThis.ResizeObserver ??= class {
    observe() { }
    unobserve() { }
    disconnect() { }
}
