// Tiện ích PKCE (RFC 7636) cho Authorization Code flow, chỉ dùng Web Crypto của trình duyệt.

function base64Url(bytes) {
    let s = ''
    for (const b of bytes) s += String.fromCharCode(b)
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function randomString(byteLength = 32) {
    const bytes = new Uint8Array(byteLength)
    crypto.getRandomValues(bytes)
    return base64Url(bytes)
}

export async function challengeFor(verifier) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
    return base64Url(new Uint8Array(digest))
}