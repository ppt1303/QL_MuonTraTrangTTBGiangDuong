import { useEffect, useState } from 'react'
import { createLog, getLogs } from '../../services/api.js'

export default function NhatKyCaTruc({ onToast }) {
  const [nhatKy, setNhatKy] = useState([])
  const [loading, setLoading] = useState(true)
  const [noiDung, setNoiDung] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    getLogs()
      .then((data) => { if (!cancelled) setNhatKy(data) })
      .catch((err) => { if (!cancelled) onToast?.(err.message, 'error') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [onToast])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      const created = await createLog({ noiDung })
      setNhatKy((prev) => [created, ...prev])
      setNoiDung('')
      onToast?.('Đã lưu nhật ký.')
    } catch (err) {
      onToast?.(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-3">
      <form onSubmit={handleSubmit} className="flex gap-2" noValidate>
        <input
          type="text"
          placeholder="Nội dung nhật ký ca trực..."
          value={noiDung}
          disabled={busy}
          onChange={(e) => setNoiDung(e.target.value)}
          className="flex-1 border border-slate-300 rounded px-2.5 py-1.5 text-xs"
        />
        <button type="submit" disabled={busy} className="px-3 py-1.5 rounded bg-slate-900 text-white text-xs font-medium disabled:opacity-60">
          {busy ? 'Đang lưu…' : 'Lưu'}
        </button>
      </form>

      <div className="divide-y divide-slate-100 border-t border-slate-100 text-xs">
        {loading ? (
          <div className="py-4 text-center text-slate-400">Đang tải…</div>
        ) : nhatKy.length === 0 ? (
          <div className="py-4 text-center text-slate-400">Chưa có nhật ký.</div>
        ) : (
          nhatKy.map((nk) => (
            <div key={nk.MaNK} className="py-2 flex justify-between gap-2">
              <div>
                <span className="font-mono font-medium mr-2">{nk.MaNK}</span>
                <span className="font-medium">{nk.TenNV} ({nk.MaNV})</span>
                <div className="text-slate-600">{nk.NoiDung}</div>
              </div>
              <span className="text-slate-400 shrink-0">{nk.ThoiGian}</span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
