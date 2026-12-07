export function nowFormatted() {
  return new Date().toLocaleString('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

export function todayIsoDate() {
  const today = new Date()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${today.getFullYear()}-${month}-${day}`
}

export function formatIsoDate(value) {
  if (!value) return '—'
  const date = /^(\d{4})-(\d{2})-(\d{2})(?:T|$)/.exec(value)
  return date ? `${date[3]}/${date[2]}/${date[1]}` : value
}

export function formatStaffLabel(name, staffId) {
  return name && staffId ? `${name} (${staffId})` : name || staffId || '—'
}

export function getLoaiName(categories, categoryId, categoryName) {
  return categoryName || categories.find((category) => category.MaLoai === categoryId)?.TenLoai || categoryId || '—'
}
