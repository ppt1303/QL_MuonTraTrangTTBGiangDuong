const STATUS_MAP = {
  'Sẵn sàng': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Đang mượn': 'bg-blue-50 text-blue-700 border-blue-200',
  'Đang bảo trì': 'bg-amber-50 text-amber-700 border-amber-200',
  'Hỏng': 'bg-rose-50 text-rose-700 border-rose-200',
  'Mất': 'bg-rose-100 text-rose-800 border-rose-300',
  'Đang xử lý': 'bg-amber-50 text-amber-700 border-amber-200',
  'Đã giải quyết': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Chưa xử lý': 'bg-rose-50 text-rose-700 border-rose-200',
  'Đã trả': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Đã đổi': 'bg-amber-50 text-amber-700 border-amber-200',
  'Hỏng/Mất': 'bg-rose-50 text-rose-700 border-rose-200',
}

export default function StatusBadge({ status }) {
  const cls = STATUS_MAP[status] || 'bg-slate-100 text-slate-700 border-slate-200'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${cls}`}>
      {status}
    </span>
  )
}
