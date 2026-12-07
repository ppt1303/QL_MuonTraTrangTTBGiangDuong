const COLORS = {
  'Sẵn sàng': 'bg-emerald-50 text-emerald-700',
  'Đang mượn': 'bg-blue-50 text-blue-700',
  'Đang bảo trì': 'bg-amber-50 text-amber-700',
  'Đang xử lý': 'bg-amber-50 text-amber-700',
  'Đã đổi': 'bg-amber-50 text-amber-700',
  'Đã giải quyết': 'bg-emerald-50 text-emerald-700',
  'Đã trả': 'bg-emerald-50 text-emerald-700',
  'Hỏng': 'bg-rose-50 text-rose-700',
  'Mất': 'bg-rose-100 text-rose-800',
  'Chưa xử lý': 'bg-rose-50 text-rose-700',
  'Hỏng/Mất': 'bg-rose-50 text-rose-700',
}

export default function StatusBadge({ status }) {
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${COLORS[status] || 'bg-slate-100 text-slate-700'}`}>
      {status}
    </span>
  )
}
