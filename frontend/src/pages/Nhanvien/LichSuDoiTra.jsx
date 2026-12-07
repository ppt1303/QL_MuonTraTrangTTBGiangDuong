import { useEffect, useState } from 'react'
import StatusBadge from '../../components/StatusBadge.jsx'
import { getExchangeReturnHistory } from '../../services/api.js'

export default function LichSuDoiTra({ onToast }) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      getExchangeReturnHistory({ trangThai: statusFilter, q: search })
        .then((data) => { if (!cancelled) setRows(data) })
        .catch((err) => { if (!cancelled) onToast?.(err.message, 'error') })
        .finally(() => { if (!cancelled) setLoading(false) })
    }, 200)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [statusFilter, search, onToast])

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="p-3 border-b border-slate-200 flex flex-wrap gap-2 items-center justify-between">
        <span className="font-medium text-xs">Lịch sử đổi/trả</span>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            placeholder="Tìm mã YC, HV, phòng, TB..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border border-slate-300 rounded px-2.5 py-1 text-xs"
          />
          <select value={statusFilter} onChange={(e) => { setLoading(true); setStatusFilter(e.target.value) }} className="border border-slate-300 rounded px-2.5 py-1 text-xs bg-white">
            <option value="ALL">Tất cả trạng thái</option>
            {['Đã trả', 'Đã đổi', 'Hỏng/Mất'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-2.5">Mã YC</th>
              <th className="p-2.5">Học viên / Lớp</th>
              <th className="p-2.5">Phòng</th>
              <th className="p-2.5">Thiết bị</th>
              <th className="p-2.5">TG Mượn</th>
              <th className="p-2.5">TG Trả</th>
              <th className="p-2.5">Cán bộ</th>
              <th className="p-2.5">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={8} className="p-4 text-center text-slate-400">Đang tải…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={8} className="p-4 text-center text-slate-400">Chưa có dữ liệu.</td></tr>
            ) : (
              rows.map((r, i) => (
                <tr key={`${r.MaYC}-${r.MaTB}-${i}`}>
                  <td className="p-2.5 font-mono font-medium">{r.MaYC}</td>
                  <td className="p-2.5">{r.TenHV} ({r.MaHV}) · {r.MaLop}</td>
                  <td className="p-2.5">{r.MaPhong}</td>
                  <td className="p-2.5">{r.MaTB} — {r.TenTB}</td>
                  <td className="p-2.5">{r.TGMuon}</td>
                  <td className="p-2.5">{r.TGTra || '--'}</td>
                  <td className="p-2.5">
                    Phát: {r.TenNV_Phat} ({r.MaNV_Phat})
                    {r.MaNV_NhanTra && <div>Nhận: {r.TenNV_NhanTra} ({r.MaNV_NhanTra})</div>}
                  </td>
                  <td className="p-2.5"><StatusBadge status={r.TrangThai} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
