const apiBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')
const TOKEN_STORAGE_KEY = 'qltbgd_access_token'

export function getAccessToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export function setAccessToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token)
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearAccessToken() {
  setAccessToken('')
}

function buildQuery(params = {}) {
  const sp = new URLSearchParams()
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      sp.set(key, String(val))
    }
  })
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}

async function apiRequest(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {}
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (auth) {
    const token = getAccessToken()
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
  }

  let response
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('Không thể kết nối đến máy chủ Backend.')
  }

  let data = null
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    try {
      data = await response.json()
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    let message = 'Yêu cầu thất bại. Vui lòng thử lại.'
    if (data && typeof data.detail === 'string') {
      message = data.detail
    } else if (data && Array.isArray(data.detail) && data.detail.length > 0) {
      message = data.detail.map((d) => d.msg).join('; ')
    } else if (response.status === 401) {
      message = 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.'
    } else if (response.status === 403) {
      message = 'Bạn không có quyền thực hiện thao tác này.'
    } else if (response.status === 404) {
      message = 'Không tìm thấy dữ liệu yêu cầu.'
    }

    if (response.status === 401 && path !== '/api/auth/login') {
      clearAccessToken()
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('qltbgd:unauthorized'))
      }
    }

    const err = new Error(message)
    err.status = response.status
    throw err
  }

  return data
}

// 1. Auth & Dashboard
export async function login(maNV, matKhau) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { maNV, matKhau },
    auth: false,
  })
  if (data?.access_token) {
    setAccessToken(data.access_token)
  }
  return data
}

export async function logout() {
  try {
    if (getAccessToken()) {
      await apiRequest('/api/auth/logout', { method: 'POST' })
    }
  } finally {
    clearAccessToken()
  }
}

export function getMe() {
  return apiRequest('/api/auth/me')
}

export function getDashboardSummary() {
  return apiRequest('/api/dashboard/summary')
}

// 2. Categories & Equipment & Lookups
export function getCategories() {
  return apiRequest('/api/categories')
}

export function createCategory(payload) {
  return apiRequest('/api/categories', { method: 'POST', body: payload })
}

export function deleteCategory(maLoai) {
  return apiRequest(`/api/categories/${encodeURIComponent(maLoai)}`, { method: 'DELETE' })
}

export function getEquipment(params = {}) {
  return apiRequest(`/api/equipment${buildQuery(params)}`)
}

export function createEquipment(payload) {
  return apiRequest('/api/equipment', { method: 'POST', body: payload })
}

export function deleteEquipment(maTB) {
  return apiRequest(`/api/equipment/${encodeURIComponent(maTB)}`, { method: 'DELETE' })
}

export function getClasses() {
  return apiRequest('/api/classes')
}

export function getRooms() {
  return apiRequest('/api/rooms')
}

// 3. Staff Operations: Students, TKB Match, Borrow, Exchange, Return, History, Logs
export function getStudentByCode(maHV) {
  return apiRequest(`/api/students/${encodeURIComponent(maHV)}`)
}

export function matchTkb(params = {}) {
  return apiRequest(`/api/tkb/match${buildQuery(params)}`)
}

export function createBorrowRequest(payload) {
  return apiRequest('/api/borrow-requests', { method: 'POST', body: payload })
}

export function getActiveBorrows(params = {}) {
  return apiRequest(`/api/borrow-requests/active${buildQuery(params)}`)
}

export function getBorrowItemsForIncident() {
  return apiRequest('/api/borrow-requests/items')
}

export function exchangeEquipment(maYC, payload) {
  return apiRequest(`/api/borrow-requests/${encodeURIComponent(maYC)}/exchange`, {
    method: 'POST',
    body: payload,
  })
}

export function returnEquipment(maYC, payload) {
  return apiRequest(`/api/borrow-requests/${encodeURIComponent(maYC)}/return`, {
    method: 'POST',
    body: payload,
  })
}

export function getExchangeReturnHistory(params = {}) {
  return apiRequest(`/api/history/exchange-return${buildQuery(params)}`)
}

export function getLogs() {
  return apiRequest('/api/logs')
}

export function createLog(payload) {
  return apiRequest('/api/logs', { method: 'POST', body: payload })
}

// 4. Incidents
export function getIncidents(params = {}) {
  return apiRequest(`/api/incidents${buildQuery(params)}`)
}

export function createIncident(payload) {
  return apiRequest('/api/incidents', { method: 'POST', body: payload })
}

export function receiveIncident(maSC) {
  return apiRequest(`/api/incidents/${encodeURIComponent(maSC)}/receive`, { method: 'PATCH' })
}

export function resolveIncident(maSC, payload) {
  return apiRequest(`/api/incidents/${encodeURIComponent(maSC)}/resolve`, {
    method: 'PATCH',
    body: payload,
  })
}

// 5. Admin: Accounts & TKB
export function getAccounts() {
  return apiRequest('/api/admin/accounts')
}

export function createAccount(payload) {
  return apiRequest('/api/admin/accounts', { method: 'POST', body: payload })
}

export function updateAccountRole(maNV, payload) {
  return apiRequest(`/api/admin/accounts/${encodeURIComponent(maNV)}/role`, {
    method: 'PATCH',
    body: payload,
  })
}

export function resetAccountPassword(maNV, payload = {}) {
  return apiRequest(`/api/admin/accounts/${encodeURIComponent(maNV)}/reset-password`, {
    method: 'PATCH',
    body: payload,
  })
}

export function deleteAccount(maNV) {
  return apiRequest(`/api/admin/accounts/${encodeURIComponent(maNV)}`, { method: 'DELETE' })
}

export function getTkbList(params = {}) {
  return apiRequest(`/api/tkb${buildQuery(params)}`)
}

export function createTkb(payload) {
  return apiRequest('/api/tkb', { method: 'POST', body: payload })
}

export function updateTkb(maTKB, payload) {
  return apiRequest(`/api/tkb/${encodeURIComponent(maTKB)}`, { method: 'PUT', body: payload })
}

export function deleteTkb(maTKB) {
  return apiRequest(`/api/tkb/${encodeURIComponent(maTKB)}`, { method: 'DELETE' })
}
