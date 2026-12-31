import { API_URL } from './config'

interface Response<T> {
    data: T
}

const request = async <T>(method: string, path: string, params: Record<string, string | number> = {}, body: unknown = null): Promise<Response<T>> => {
    const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])).toString()
    const response = await fetch(`${API_URL}${path}${query ? '?' + query : ''}`, {
        method,
        credentials: 'include',
        headers: body === null ? {} : { 'Content-Type': 'application/json' },
        body: body === null ? null : JSON.stringify(body)
    })
    if (!response.ok) throw new Error(`${method} ${path} failed with status ${response.status}`)
    return { data: await response.json() }
}

// Requests for the thunks that are not part of the RTK Query API, with the same credentials and base URL
const fetchClient = {
    get: <T>(path: string, options?: { params?: Record<string, string | number> }) => request<T>('GET', path, options?.params),
    post: <T>(path: string, body: unknown) => request<T>('POST', path, {}, body)
}

export default fetchClient
