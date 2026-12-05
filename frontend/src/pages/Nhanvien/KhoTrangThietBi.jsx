import { useEffect, useState } from 'react'
import StatusBadge from '../../components/StatusBadge.jsx'
import { getEquipment } from '../../services/api.js'

export default function KhoTrangThietBi({ onToast }) {
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    getEquipment({ trangThai: statusFilter === 'ALL' ? '' : statusFilter })
      .then((data) => {
        if (!cancelled) setItems(data)
      })
      .catch((err) => {
        if (!cancelled && onToast) {
          onToast(err.message || 'Không thể tải kho trang thiết bị.', 'error')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [statusFilter, onToast])

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">Kho trang thiết bị</h2>
          <select
            value={statusFilter}
            onChange={(e) => {
              setLoading(true)
              setStatusFilter(e.target.value)
            }}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="Sẵn sàng">Sẵn sàng</option>
            <option value="Đang mượn">Đang mượn</option>
            <option value="Đang bảo trì">Đang bảo trì</option>
            <option value="Hỏng">Hỏng</option>
            <option value="Mất">Mất</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-4">Mã TB</th>
                <th className="py-3 px-4">Tên thiết bị</th>
                <th className="py-3 px-4">Loại</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4">Tình trạng kỹ thuật</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    Đang tải dữ liệu kho…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    Chưa có trang thiết bị nào phù hợp.
                  </td>
                </tr>
              ) : (
                items.map((tb) => (
                  <tr key={tb.MaTB} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-blue-700">{tb.MaTB}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">{tb.TenTB}</td>
                    <td className="py-3 px-4 text-slate-600">{tb.TenLoai || tb.MaLoai}</td>
                    <td className="py-3 px-4">
                      <StatusBadge status={tb.TrangThai} />
                    </td>
                    <td className="py-3 px-4 text-slate-600">{tb.TinhTrang || '--'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
