import { useEffect, useState } from 'react'
import StatusBadge from '../../components/StatusBadge.jsx'
import { createIncident, getBorrowItemsForIncident, getIncidents } from '../../services/api.js'

const INPUT = 'border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white'

export default function BaoCaoSuCo({ onChanged, onToast }) {
  const [borrowItems, setBorrowItems] = useState([])
  const [suCo, setSuCo] = useState([])
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [selectedPair, setSelectedPair] = useState('')
  const [trangThaiTB, setTrangThaiTB] = useState('Hỏng')
  const [ndSuCo, setNdSuCo] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([getBorrowItemsForIncident(), getIncidents()])
      .then(([items, incidents]) => {
        if (cancelled) return
        setBorrowItems(items)
        setSuCo(incidents)
      })
      .catch((err) => { if (!cancelled) onToast?.(err.message, 'error') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [reloadKey, onToast])

  const activePair =
    selectedPair && borrowItems.some((ct) => `${ct.MaYC}|${ct.MaTB}` === selectedPair)
      ? selectedPair
      : borrowItems[0]
      ? `${borrowItems[0].MaYC}|${borrowItems[0].MaTB}`
      : ''

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    const [maYC = '', maTB = ''] = activePair.split('|')
    setBusy(true)
    try {
      const res = await createIncident({ maYC, maTB, ndSuCo, trangThaiTB })
      setNdSuCo('')
      setReloadKey((k) => k + 1)
      onChanged?.()
      onToast?.(res.message)
    } catch (err) {
      onToast?.(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-6 gap-2" noValidate>
        <select value={activePair} onChange={(e) => setSelectedPair(e.target.value)} className={`${INPUT} sm:col-span-2`}>
          {borrowItems.length === 0 ? (
            <option value="">-- Chưa có lượt mượn --</option>
          ) : (
            borrowItems.map((ct, i) => (
              <option key={`${ct.MaYC}-${ct.MaTB}-${i}`} value={`${ct.MaYC}|${ct.MaTB}`}>
                {ct.MaYC} — {ct.MaTB} ({ct.TenTB})
              </option>
            ))
          )}
        </select>
        <select value={trangThaiTB} onChange={(e) => setTrangThaiTB(e.target.value)} className={INPUT}>
          <option value="Hỏng">Hỏng</option>
          <option value="Mất">Mất</option>
        </select>
        <input type="text" placeholder="Nội dung sự cố" value={ndSuCo} onChange={(e) => setNdSuCo(e.target.value)} className={`${INPUT} sm:col-span-2`} />
        <button type="submit" disabled={busy} className="px-3 py-1.5 rounded bg-rose-600 text-white text-xs font-medium disabled:opacity-60">
          {busy ? 'Đang gửi…' : 'Gửi báo cáo'}
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-2.5">Mã SC</th>
              <th className="p-2.5">Phiếu / Thiết bị</th>
              <th className="p-2.5">Thời gian</th>
              <th className="p-2.5">Nội dung</th>
              <th className="p-2.5">Xử lý</th>
              <th className="p-2.5">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="p-4 text-center text-slate-400">Đang tải…</td></tr>
            ) : suCo.length === 0 ? (
              <tr><td colSpan={6} className="p-4 text-center text-slate-400">Chưa có sự cố nào.</td></tr>
            ) : (
              suCo.map((s) => (
                <tr key={s.MaSC}>
                  <td className="p-2.5 font-mono font-medium">{s.MaSC}</td>
                  <td className="p-2.5 font-mono">{s.MaYC} / {s.MaTB}</td>
                  <td className="p-2.5">{s.ThoiGian}</td>
                  <td className="p-2.5">{s.NDSuCo}</td>
                  <td className="p-2.5">{s.XuLy || '--'}</td>
                  <td className="p-2.5"><StatusBadge status={s.TrangThaiXuLy} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
