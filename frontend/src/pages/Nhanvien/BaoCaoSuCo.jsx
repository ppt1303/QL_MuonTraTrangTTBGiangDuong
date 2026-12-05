import { useCallback, useEffect, useState } from 'react'
import StatusBadge from '../../components/StatusBadge.jsx'
import {
  createIncident,
  getBorrowItemsForIncident,
  getIncidents,
} from '../../services/api.js'

export default function BaoCaoSuCo({ onChanged, onToast }) {
  const [borrowItems, setBorrowItems] = useState([])
  const [suCo, setSuCo] = useState([])
  const [loading, setLoading] = useState(true)

  const [selectedPair, setSelectedPair] = useState('')
  const [tbStatus, setTbStatus] = useState('Hỏng')
  const [noiDung, setNoiDung] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const loadData = useCallback(async () => {
    try {
      const [items, incidents] = await Promise.all([
        getBorrowItemsForIncident(),
        getIncidents(),
      ])
      setBorrowItems(items)
      setSuCo(incidents)
      setSelectedPair((prev) => {
        if (prev && items.some((ct) => `${ct.MaYC}|${ct.MaTB}` === prev)) return prev
        return items[0] ? `${items[0].MaYC}|${items[0].MaTB}` : ''
      })
    } catch (err) {
      if (onToast) onToast(err.message || 'Không thể tải danh sách sự cố.', 'error')
    } finally {
      setLoading(false)
    }
  }, [onToast])

  useEffect(() => {
    let cancelled = false
    Promise.all([getBorrowItemsForIncident(), getIncidents()])
      .then(([items, incidents]) => {
        if (cancelled) return
        setBorrowItems(items)
        setSuCo(incidents)
        setSelectedPair((prev) => {
          if (prev && items.some((ct) => `${ct.MaYC}|${ct.MaTB}` === prev)) return prev
          return items[0] ? `${items[0].MaYC}|${items[0].MaTB}` : ''
        })
      })
      .catch((err) => {
        if (!cancelled && onToast) {
          onToast(err.message || 'Không thể tải danh sách sự cố.', 'error')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [onToast])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSubmitting) return

    const nd = noiDung.trim()
    if (!selectedPair || !nd) {
      if (onToast) onToast('Vui lòng chọn phiếu/thiết bị và nhập nội dung sự cố.', 'error')
      return
    }
    const [maYC, maTB] = selectedPair.split('|')

    setIsSubmitting(true)
    try {
      const res = await createIncident({
        maYC,
        maTB,
        ndSuCo: nd,
        trangThaiTB: tbStatus,
      })
      setNoiDung('')
      await loadData()
      if (onChanged) onChanged()
      if (onToast) {
        onToast(res.message || `Đã gửi báo cáo sự cố ${res.MaSC} (${maTB}) tới quản trị viên.`)
      }
    } catch (err) {
      if (onToast) onToast(err.message || 'Không thể gửi báo cáo sự cố.', 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
          <h2 className="text-sm font-semibold text-slate-900">Báo cáo sự cố</h2>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label htmlFor="staff-inc-ctyc" className="block font-medium text-slate-700 mb-1">
                Phiếu mượn &amp; Thiết bị *
              </label>
              <select
                id="staff-inc-ctyc"
                value={selectedPair}
                onChange={(e) => setSelectedPair(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {borrowItems.length === 0 ? (
                  <option value="">-- Chưa có lượt mượn thiết bị --</option>
                ) : (
                  borrowItems.map((ct, idx) => {
                    const val = `${ct.MaYC}|${ct.MaTB}`
                    return (
                      <option key={`${val}-${idx}`} value={val}>
                        {ct.MaYC} — {ct.MaTB} ({ct.TenTB})
                      </option>
                    )
                  })
                )}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="staff-inc-tbstatus" className="block font-medium text-slate-700 mb-1">
                Trạng thái thiết bị *
              </label>
              <select
                id="staff-inc-tbstatus"
                value={tbStatus}
                onChange={(e) => setTbStatus(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Hỏng">Hỏng</option>
                <option value="Mất">Mất</option>
              </select>
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="staff-inc-nd" className="block font-medium text-slate-700 mb-1">
                Nội dung sự cố *
              </label>
              <input
                id="staff-inc-nd"
                type="text"
                placeholder="Nội dung sự cố"
                value={noiDung}
                onChange={(e) => setNoiDung(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting || borrowItems.length === 0}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-semibold transition-colors"
            >
              {isSubmitting ? 'Đang gửi…' : 'Gửi báo cáo'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900">Danh sách sự cố</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Mã SC</th>
                <th className="py-2.5 px-4">Phiếu / Thiết bị</th>
                <th className="py-2.5 px-4">Thời gian</th>
                <th className="py-2.5 px-4">Nội dung sự cố</th>
                <th className="py-2.5 px-4">Hướng xử lý</th>
                <th className="py-2.5 px-4">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Đang tải danh sách sự cố…
                  </td>
                </tr>
              ) : suCo.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Chưa có báo cáo sự cố nào.
                  </td>
                </tr>
              ) : (
                suCo.map((s) => (
                  <tr key={s.MaSC} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono font-semibold text-rose-700">{s.MaSC}</td>
                    <td className="py-2.5 px-4 font-mono">
                      {s.MaYC} / {s.MaTB}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500">{s.ThoiGian}</td>
                    <td className="py-2.5 px-4 text-slate-800">{s.NDSuCo}</td>
                    <td className="py-2.5 px-4 text-slate-600">{s.XuLy || '--'}</td>
                    <td className="py-2.5 px-4">
                      <StatusBadge status={s.TrangThaiXuLy} />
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
