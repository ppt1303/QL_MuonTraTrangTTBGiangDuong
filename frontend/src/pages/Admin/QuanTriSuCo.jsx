import { useCallback, useEffect, useState } from 'react'
import Icon from '../../components/Icon.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import { getIncidents, receiveIncident, resolveIncident } from '../../services/api.js'

export default function QuanTriSuCo({ onChanged, onToast }) {
  const [suCo, setSuCo] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [resolveTargetId, setResolveTargetId] = useState(null)
  const [xuLyText, setXuLyText] = useState('')
  const [tbStatusAfter, setTbStatusAfter] = useState('Sẵn sàng')
  const [busyId, setBusyId] = useState('')

  const notify = useCallback(
    (msg, type = 'success') => {
      if (onToast) onToast(msg, type)
    },
    [onToast]
  )

  const loadIncidents = useCallback(async () => {
    try {
      const data = await getIncidents()
      setSuCo(data)
    } catch (err) {
      notify(err.message || 'Không thể tải danh sách sự cố.', 'error')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    let cancelled = false
    getIncidents()
      .then((data) => {
        if (!cancelled) setSuCo(data)
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'Không thể tải danh sách sự cố.', 'error')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [notify])

  const handleAcceptIncident = async (sc) => {
    if (busyId) return
    setBusyId(sc.MaSC)
    try {
      await receiveIncident(sc.MaSC)
      await loadIncidents()
      if (onChanged) onChanged()
      notify(`Đã tiếp nhận sự cố ${sc.MaSC} (${sc.MaTB} → Đang bảo trì).`, 'warning')
    } catch (err) {
      notify(err.message || 'Không thể tiếp nhận sự cố.', 'error')
    } finally {
      setBusyId('')
    }
  }

  const openResolveModal = (sc) => {
    setResolveTargetId(sc.MaSC)
    setXuLyText(sc.XuLy || '')
    setTbStatusAfter('Sẵn sàng')
  }

  const closeResolveModal = () => {
    setResolveTargetId(null)
    setXuLyText('')
  }

  const confirmResolve = async () => {
    const target = suCo.find((x) => x.MaSC === resolveTargetId)
    if (!target || busyId) return
    const cleanXuLy = xuLyText.trim()
    if (!cleanXuLy) {
      notify('Vui lòng nhập nội dung kết quả xử lý trước khi hoàn tất.', 'error')
      return
    }

    setBusyId(target.MaSC)
    try {
      await resolveIncident(target.MaSC, {
        xuLy: cleanXuLy,
        trangThaiSauXuLy: tbStatusAfter,
      })
      closeResolveModal()
      await loadIncidents()
      if (onChanged) onChanged()
      notify(`Đã giải quyết xong sự cố ${target.MaSC} (${target.MaTB} → ${tbStatusAfter}).`)
    } catch (err) {
      notify(err.message || 'Không thể giải quyết sự cố.', 'error')
    } finally {
      setBusyId('')
    }
  }

  const pendingCount = suCo.filter((sc) => sc.TrangThaiXuLy === 'Chưa xử lý').length
  const rows = suCo.filter(
    (sc) => statusFilter === 'ALL' || sc.TrangThaiXuLy === statusFilter
  )
  const resolveTarget = resolveTargetId ? suCo.find((x) => x.MaSC === resolveTargetId) : null

  return (
    <>
      <section className="space-y-5">
        {pendingCount > 0 && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 font-medium flex items-center gap-2.5">
            <Icon name="bell-ring" className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              Có {pendingCount} sự cố mới do nhân viên gửi lên đang chờ tiếp nhận xử lý.
            </span>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">Danh sách sự cố</h2>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="Chưa xử lý">Chưa xử lý</option>
              <option value="Đang xử lý">Đang xử lý</option>
              <option value="Đã giải quyết">Đã giải quyết</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4">Mã SC</th>
                  <th className="py-3 px-4">Phiếu / Thiết bị</th>
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4">Nội dung sự cố</th>
                  <th className="py-3 px-4">Kết quả xử lý</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Xử lý</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      Đang tải danh sách sự cố…
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      Không có sự cố nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  rows.map((sc) => (
                    <tr key={sc.MaSC} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-rose-700">{sc.MaSC}</td>
                      <td className="py-3 px-4 font-mono">
                        {sc.MaYC} / {sc.MaTB}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{sc.ThoiGian}</td>
                      <td className="py-3 px-4 text-slate-800">{sc.NDSuCo}</td>
                      <td className="py-3 px-4 text-slate-600">{sc.XuLy || '--'}</td>
                      <td className="py-3 px-4">
                        <StatusBadge status={sc.TrangThaiXuLy} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {sc.TrangThaiXuLy === 'Chưa xử lý' && (
                            <button
                              type="button"
                              disabled={busyId === sc.MaSC}
                              onClick={() => handleAcceptIncident(sc)}
                              className="px-2.5 py-1 rounded bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 font-medium disabled:opacity-50"
                            >
                              Tiếp nhận
                            </button>
                          )}
                          {sc.TrangThaiXuLy !== 'Đã giải quyết' ? (
                            <button
                              type="button"
                              disabled={busyId === sc.MaSC}
                              onClick={() => openResolveModal(sc)}
                              className="px-2.5 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 font-medium disabled:opacity-50"
                            >
                              Giải quyết
                            </button>
                          ) : (
                            <span className="text-[11px] text-emerald-600 font-medium">
                              Hoàn tất
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {resolveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">Giải quyết sự cố</h3>
              <button
                type="button"
                onClick={closeResolveModal}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <Icon name="x" className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-xs">
              <div className="bg-slate-50 rounded-lg p-3 border border-slate-200 space-y-1">
                <div>
                  Mã sự cố:{' '}
                  <strong className="font-mono text-rose-700">{resolveTarget.MaSC}</strong> · Thiết
                  bị: <strong className="font-mono">{resolveTarget.MaTB}</strong>
                </div>
                <div className="text-slate-600">{resolveTarget.NDSuCo}</div>
              </div>
              <div>
                <label htmlFor="res-xuly" className="block font-medium text-slate-700 mb-1">
                  Nội dung đã xử lý *
                </label>
                <textarea
                  id="res-xuly"
                  rows={3}
                  placeholder="VD: Đã sửa mạch thu micro, kiểm tra hoạt động ổn định..."
                  value={xuLyText}
                  onChange={(e) => setXuLyText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label htmlFor="res-tb-status" className="block font-medium text-slate-700 mb-1">
                  Trạng thái thiết bị sau xử lý
                </label>
                <select
                  id="res-tb-status"
                  value={tbStatusAfter}
                  onChange={(e) => setTbStatusAfter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Sẵn sàng">Sẵn sàng</option>
                  <option value="Đang bảo trì">Đang bảo trì</option>
                  <option value="Hỏng">Hỏng</option>
                  <option value="Mất">Mất</option>
                </select>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeResolveModal}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 font-medium hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={confirmResolve}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold"
                >
                  Xác nhận giải quyết
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
