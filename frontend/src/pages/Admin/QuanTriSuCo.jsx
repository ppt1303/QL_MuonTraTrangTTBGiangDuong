import { useEffect, useState } from 'react'
import StatusBadge from '../../components/StatusBadge.jsx'
import { getIncidents, receiveIncident, resolveIncident } from '../../services/api.js'

export default function QuanTriSuCo({ onChanged, onToast }) {
  const [suCo, setSuCo] = useState([])
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [modal, setModal] = useState(null)
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    let cancelled = false
    getIncidents({ trangThai: statusFilter })
      .then((data) => { if (!cancelled) setSuCo(data) })
      .catch((err) => { if (!cancelled) onToast?.(err.message, 'error') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [statusFilter, reloadKey, onToast])

  const handleReceive = async (maSC) => {
    if (busyId) return
    setBusyId(maSC)
    try {
      const res = await receiveIncident(maSC)
      setReloadKey((k) => k + 1)
      onChanged?.()
      onToast?.(res.message, 'warning')
    } catch (err) {
      onToast?.(err.message, 'error')
    } finally {
      setBusyId('')
    }
  }

  const confirmResolve = async () => {
    if (!modal || busyId) return
    setBusyId(modal.sc.MaSC)
    try {
      const res = await resolveIncident(modal.sc.MaSC, { xuLy: modal.xuLy, trangThaiSauXuLy: modal.status })
      setModal(null)
      setReloadKey((k) => k + 1)
      onChanged?.()
      onToast?.(res.message)
    } catch (err) {
      onToast?.(err.message, 'error')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex items-center justify-between gap-2">
          <span className="font-medium text-xs">Danh sách sự cố</span>
          <select value={statusFilter} onChange={(e) => { setLoading(true); setStatusFilter(e.target.value) }} className="border border-slate-300 rounded px-2.5 py-1 text-xs bg-white">
            <option value="ALL">Tất cả trạng thái</option>
            {['Chưa xử lý', 'Đang xử lý', 'Đã giải quyết'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="p-2.5">Mã SC</th>
                <th className="p-2.5">Phiếu / Thiết bị</th>
                <th className="p-2.5">Thời gian</th>
                <th className="p-2.5">Nội dung</th>
                <th className="p-2.5">Xử lý</th>
                <th className="p-2.5">Trạng thái</th>
                <th className="p-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="p-4 text-center text-slate-400">Đang tải…</td></tr>
              ) : suCo.length === 0 ? (
                <tr><td colSpan={7} className="p-4 text-center text-slate-400">Không có sự cố nào.</td></tr>
              ) : (
                suCo.map((sc) => (
                  <tr key={sc.MaSC}>
                    <td className="p-2.5 font-mono font-medium">{sc.MaSC}</td>
                    <td className="p-2.5 font-mono">{sc.MaYC} / {sc.MaTB}</td>
                    <td className="p-2.5">{sc.ThoiGian}</td>
                    <td className="p-2.5">{sc.NDSuCo}</td>
                    <td className="p-2.5">{sc.XuLy || '--'}</td>
                    <td className="p-2.5"><StatusBadge status={sc.TrangThaiXuLy} /></td>
                    <td className="p-2.5 text-right space-x-1">
                      {sc.TrangThaiXuLy === 'Chưa xử lý' && (
                        <button type="button" disabled={busyId === sc.MaSC} onClick={() => handleReceive(sc.MaSC)} className="px-2 py-1 rounded border border-amber-300 text-amber-700 hover:bg-amber-50">
                          Tiếp nhận
                        </button>
                      )}
                      {sc.TrangThaiXuLy !== 'Đã giải quyết' && (
                        <button type="button" disabled={busyId === sc.MaSC} onClick={() => setModal({ sc, xuLy: sc.XuLy || '', status: 'Sẵn sàng' })} className="px-2 py-1 rounded bg-emerald-600 text-white">
                          Giải quyết
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 w-full max-w-sm space-y-3 text-xs">
            <div className="font-semibold">Giải quyết sự cố {modal.sc.MaSC} ({modal.sc.MaTB})</div>
            <textarea rows={3} placeholder="Nội dung đã xử lý" value={modal.xuLy} onChange={(e) => setModal((m) => ({ ...m, xuLy: e.target.value }))} className="w-full border border-slate-300 rounded p-2" />
            <select value={modal.status} onChange={(e) => setModal((m) => ({ ...m, status: e.target.value }))} className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white">
              {['Sẵn sàng', 'Đang bảo trì', 'Hỏng', 'Mất'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-3 py-1.5 rounded border border-slate-300">Hủy</button>
              <button type="button" disabled={Boolean(busyId)} onClick={confirmResolve} className="px-3 py-1.5 rounded bg-emerald-600 text-white font-medium">Xác nhận</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
