import { expireSession, getAccessToken } from '../auth/tokenStore'

export class ApiError extends Error {
    constructor(status, message, data = null) {
        super(message)
        this.status = status // 0 = không kết nối được
        this.data = data
    }
}

const HTTP_ERRORS = {
    400: 'Dữ liệu gửi lên không hợp lệ',
    401: 'Phiên đăng nhập đã hết hạn',
    403: 'Bạn không có quyền thực hiện thao tác này',
    429: 'Quá nhiều yêu cầu. Vui lòng thử lại sau',
}

export async function fetchApi(path, options) {
    const signal = AbortSignal.timeout(30000)
    try {
        return await fetch(path, { ...options, signal })
    } catch {
        throw new ApiError(0, signal.aborted ? 'Máy chủ phản hồi quá chậm. Vui lòng thử lại' : 'Không kết nối được máy chủ')
    }
}

export async function checkApiResponse(res, auth = true) {
    if (res.ok) return
    const data = await res.json().catch(() => null)
    if (res.status === 401 && auth) expireSession()
    throw new ApiError(res.status, data?.message || HTTP_ERRORS[res.status] ||
        (res.status >= 500 ? 'Máy chủ hiện không xử lý được yêu cầu' : res.statusText || 'Yêu cầu thất bại'), data)
}

/** @param {string} path @param {{method?: string, body?: unknown, auth?: boolean}} [options] */
export async function api(path, { method = 'GET', body, auth = true } = {}) {
    const isFormData = body instanceof FormData
    const headers = { Accept: 'application/json' }

    if (body !== undefined && !isFormData) {
        headers['Content-Type'] = 'application/json'
    }

    if (auth) {
        const token = await getAccessToken()
        if (!token) throw new ApiError(401, 'Phiên đăng nhập đã hết hạn')
        headers.Authorization = `Bearer ${token}`
    }

    const res = await fetchApi(path, {
        method,
        headers,
        body: body === undefined ? undefined : (isFormData ? body : JSON.stringify(body)),
    })
    await checkApiResponse(res, auth)
    if (res.status === 204) return null
    try {
        return await res.json()
    } catch {
        throw new ApiError(res.status, 'Máy chủ trả về dữ liệu không hợp lệ')
    }
}
