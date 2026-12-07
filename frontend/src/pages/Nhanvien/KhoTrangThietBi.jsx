import { useEffect, useState } from 'react'
import StatusBadge from '../../components/StatusBadge.jsx'
import { getEquipment } from '../../services/api.js'

export default function KhoTrangThietBi({ onToast }) {
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      getEquipment({ trangThai: statusFilter, q: search })
        .then((data) => { if (!cancelled) setItems(data) })
        .catch((err) => { if (!cancelled) onToast?.(err.message, 'error') })
        .finally(() => { if (!cancelled) setLoading(false) })
    }, 200)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [statusFilter, search, onToast])

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="p-3 border-b border-slate-200 flex flex-wrap gap-2 items-center justify-between">
        <span className="font-medium text-xs">Kho trang thiết bị</span>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            placeholder="Tìm mã hoặc tên TB..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border border-slate-300 rounded px-2.5 py-1 text-xs"
          />
          <select value={statusFilter} onChange={(e) => { setLoading(true); setStatusFilter(e.target.value) }} className="border border-slate-300 rounded px-2.5 py-1 text-xs bg-white">
            <option value="ALL">Tất cả trạng thái</option>
            {['Sẵn sàng', 'Đang mượn', 'Đang bảo trì', 'Hỏng', 'Mất'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-2.5">Mã TB</th>
              <th className="p-2.5">Tên thiết bị</th>
              <th className="p-2.5">Loại</th>
              <th className="p-2.5">Trạng thái</th>
              <th className="p-2.5">Tình trạng</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="p-4 text-center text-slate-400">Đang tải…</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={5} className="p-4 text-center text-slate-400">Không có dữ liệu.</td></tr>
            ) : (
              items.map((tb) => (
                <tr key={tb.MaTB}>
                  <td className="p-2.5 font-mono font-medium">{tb.MaTB}</td>
                  <td className="p-2.5">{tb.TenTB}</td>
                  <td className="p-2.5">{tb.TenLoai || tb.MaLoai}</td>
                  <td className="p-2.5"><StatusBadge status={tb.TrangThai} /></td>
                  <td className="p-2.5">{tb.TinhTrang || '--'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
