import { webcrypto } from 'node:crypto'

// jsdom không có crypto.subtle; dùng Web Crypto của Node để test PKCE đúng như trình duyệt.
if (!globalThis.crypto?.subtle) {
    Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
}