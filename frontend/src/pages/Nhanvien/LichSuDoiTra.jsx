import { useEffect, useState } from 'react'
import StatusBadge from '../../components/StatusBadge.jsx'
import { formatStaffLabel } from '../../data/initialData.js'
import { getExchangeReturnHistory } from '../../services/api.js'

export default function LichSuDoiTra({ onToast }) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    getExchangeReturnHistory({
      trangThai: statusFilter === 'ALL' ? '' : statusFilter,
    })
      .then((data) => {
        if (!cancelled) setRows(data)
      })
      .catch((err) => {
        if (!cancelled && onToast) {
          onToast(err.message || 'Không thể tải lịch sử đổi/trả.', 'error')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [statusFilter, onToast])

  const q = search.trim().toLowerCase()
  const filteredRows = rows.filter(
    (r) =>
      !q ||
      [r.MaYC, r.MaPhong, r.MaHV, r.TenHV, r.MaLop, r.MaTB, r.TenTB].some((v) =>
        (v || '').toLowerCase().includes(q)
      )
  )

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">Lịch sử đổi/trả trang thiết bị</h2>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <input
              type="text"
              placeholder="Tìm mã YC, học viên, phòng, thiết bị..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 sm:w-60 px-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                setLoading(true)
                setStatusFilter(e.target.value)
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="Đã trả">Đã trả</option>
              <option value="Đã đổi">Đã đổi</option>
              <option value="Hỏng/Mất">Hỏng/Mất</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Mã YC</th>
                <th className="py-2.5 px-4">Học viên / Lớp</th>
                <th className="py-2.5 px-4">Phòng</th>
                <th className="py-2.5 px-4">Thiết bị</th>
                <th className="py-2.5 px-4">TG Mượn</th>
                <th className="py-2.5 px-4">TG Trả</th>
                <th className="py-2.5 px-4">Cán bộ phát / nhận</th>
                <th className="py-2.5 px-4">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-400">
                    Đang tải lịch sử…
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-400">
                    Chưa có lịch sử đổi hoặc trả trang thiết bị.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r, index) => (
                  <tr key={`${r.MaYC}-${r.MaTB}-${index}`} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono font-semibold text-blue-700">
                      {r.MaYC}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">{r.TenHV || r.MaHV}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.MaHV} · {r.MaLop}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-medium">{r.MaPhong}</td>
                    <td className="py-2.5 px-4">
                      <span className="font-mono font-semibold text-slate-700">{r.MaTB}</span>
                      <div className="text-[11px] text-slate-500">{r.TenTB}</div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-500">{r.TGMuon}</td>
                    <td className="py-2.5 px-4 text-slate-500">{r.TGTra || '--'}</td>
                    <td className="py-2.5 px-4 text-slate-600">
                      <div>Phát: {formatStaffLabel(r.TenNV_Phat, r.MaNV_Phat)}</div>
                      {r.MaNV_NhanTra && (
                        <div className="text-[11px] text-slate-500">
                          Nhận: {formatStaffLabel(r.TenNV_NhanTra, r.MaNV_NhanTra)}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusBadge status={r.TrangThai} />
                    </td>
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
