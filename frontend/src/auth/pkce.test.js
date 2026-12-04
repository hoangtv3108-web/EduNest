import { describe, expect, it } from 'vitest'
import { challengeFor, randomString } from './pkce'

describe('PKCE', () => {
    it('khớp vector kiểm thử trong RFC 7636 phụ lục B', async () => {
        const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'
        expect(await challengeFor(verifier)).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
    })

    it('chuỗi ngẫu nhiên an toàn cho URL và không trùng nhau', () => {
        const a = randomString(48)
        const b = randomString(48)
        expect(a).toMatch(/^[A-Za-z0-9_-]+$/)
        expect(a.length).toBeGreaterThanOrEqual(43)
        expect(a).not.toBe(b)
    })
})