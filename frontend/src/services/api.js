const apiBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')
const TOKEN_KEY = 'qltbgd_access_token'

export function getAccessToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setAccessToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch { /* ignore */ }
}

export const clearAccessToken = () => setAccessToken('')

function buildQuery(params = {}) {
  const sp = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') sp.set(k, String(v))
  })
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}

async function apiRequest(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth && getAccessToken()) headers.Authorization = `Bearer ${getAccessToken()}`

  let res
  try {
    res = await fetch(`${apiBaseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('Không thể kết nối đến máy chủ Backend.')
  }

  let data = null
  if ((res.headers.get('content-type') || '').includes('application/json')) {
    data = await res.json().catch(() => null)
  }

  if (!res.ok) {
    let message = 'Yêu cầu thất bại. Vui lòng thử lại.'
    if (typeof data?.detail === 'string') message = data.detail
    else if (Array.isArray(data?.detail) && data.detail.length) message = data.detail.map((d) => d.msg).join('; ')
    else if (res.status === 401) message = 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.'
    else if (res.status === 403) message = 'Bạn không có quyền thực hiện thao tác này.'
    else if (res.status === 404) message = 'Không tìm thấy dữ liệu yêu cầu.'

    if (res.status === 401 && path !== '/api/auth/login') {
      clearAccessToken()
      window?.dispatchEvent(new CustomEvent('qltbgd:unauthorized'))
    }
    const err = new Error(message)
    err.status = res.status
    throw err
  }
  return data
}

export async function login(maNV, matKhau) {
  const data = await apiRequest('/api/auth/login', { method: 'POST', body: { maNV, matKhau }, auth: false })
  if (data?.access_token) setAccessToken(data.access_token)
  return data
}

export async function logout() {
  try {
    if (getAccessToken()) await apiRequest('/api/auth/logout', { method: 'POST' })
  } finally {
    clearAccessToken()
  }
}

export const getMe = () => apiRequest('/api/auth/me')
export const getDashboardSummary = () => apiRequest('/api/dashboard/summary')

export const getCategories = () => apiRequest('/api/categories')
export const createCategory = (body) => apiRequest('/api/categories', { method: 'POST', body })
export const deleteCategory = (maLoai) => apiRequest(`/api/categories/${encodeURIComponent(maLoai)}`, { method: 'DELETE' })

export const getEquipment = (params) => apiRequest(`/api/equipment${buildQuery(params)}`)
export const createEquipment = (body) => apiRequest('/api/equipment', { method: 'POST', body })
export const deleteEquipment = (maTB) => apiRequest(`/api/equipment/${encodeURIComponent(maTB)}`, { method: 'DELETE' })

export const getClasses = () => apiRequest('/api/classes')
export const getRooms = () => apiRequest('/api/rooms')

export const getStudentByCode = (maHV) => apiRequest(`/api/students/${encodeURIComponent(maHV)}`)
export const matchTkb = (params) => apiRequest(`/api/tkb/match${buildQuery(params)}`)
export const createBorrowRequest = (body) => apiRequest('/api/borrow-requests', { method: 'POST', body })
export const getActiveBorrows = (params) => apiRequest(`/api/borrow-requests/active${buildQuery(params)}`)
export const getBorrowItemsForIncident = () => apiRequest('/api/borrow-requests/items')
export const exchangeEquipment = (maYC, body) => apiRequest(`/api/borrow-requests/${encodeURIComponent(maYC)}/exchange`, { method: 'POST', body })
export const returnEquipment = (maYC, body) => apiRequest(`/api/borrow-requests/${encodeURIComponent(maYC)}/return`, { method: 'POST', body })
export const getExchangeReturnHistory = (params) => apiRequest(`/api/history/exchange-return${buildQuery(params)}`)

export const getLogs = () => apiRequest('/api/logs')
export const createLog = (body) => apiRequest('/api/logs', { method: 'POST', body })

export const getIncidents = (params) => apiRequest(`/api/incidents${buildQuery(params)}`)
export const createIncident = (body) => apiRequest('/api/incidents', { method: 'POST', body })
export const receiveIncident = (maSC) => apiRequest(`/api/incidents/${encodeURIComponent(maSC)}/receive`, { method: 'PATCH' })
export const resolveIncident = (maSC, body) => apiRequest(`/api/incidents/${encodeURIComponent(maSC)}/resolve`, { method: 'PATCH', body })

export const getAccounts = () => apiRequest('/api/admin/accounts')
export const createAccount = (body) => apiRequest('/api/admin/accounts', { method: 'POST', body })
export const updateAccountRole = (maNV, body) => apiRequest(`/api/admin/accounts/${encodeURIComponent(maNV)}/role`, { method: 'PATCH', body })
export const resetAccountPassword = (maNV, body = {}) => apiRequest(`/api/admin/accounts/${encodeURIComponent(maNV)}/reset-password`, { method: 'PATCH', body })
export const deleteAccount = (maNV) => apiRequest(`/api/admin/accounts/${encodeURIComponent(maNV)}`, { method: 'DELETE' })

export const getTkbList = (params) => apiRequest(`/api/tkb${buildQuery(params)}`)
export const createTkb = (body) => apiRequest('/api/tkb', { method: 'POST', body })
export const updateTkb = (maTKB, body) => apiRequest(`/api/tkb/${encodeURIComponent(maTKB)}`, { method: 'PUT', body })
export const deleteTkb = (maTKB) => apiRequest(`/api/tkb/${encodeURIComponent(maTKB)}`, { method: 'DELETE' })
