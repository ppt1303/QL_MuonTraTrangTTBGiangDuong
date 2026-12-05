import { useEffect, useState } from 'react'
import { formatStaffLabel } from '../../data/initialData.js'
import { createLog, getLogs } from '../../services/api.js'

export default function NhatKyCaTruc({ onToast }) {
  const [nhatKy, setNhatKy] = useState([])
  const [loading, setLoading] = useState(true)
  const [content, setContent] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    getLogs()
      .then((data) => {
        if (!cancelled) setNhatKy(data)
      })
      .catch((err) => {
        if (!cancelled && onToast) onToast(err.message || 'Không thể tải nhật ký ca trực.', 'error')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [onToast])

  const handleSaveLog = async () => {
    if (isSaving) return
    const text = content.trim()
    if (!text) {
      if (onToast) onToast('Vui lòng nhập nội dung nhật ký ca trực.', 'error')
      return
    }

    setIsSaving(true)
    try {
      const created = await createLog({ noiDung: text })
      setNhatKy((prev) => [created, ...prev])
      setContent('')
      if (onToast) onToast('Đã lưu nhật ký phiên làm việc.')
    } catch (err) {
      if (onToast) onToast(err.message || 'Không thể lưu nhật ký ca trực.', 'error')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Nhật ký phiên làm việc</h2>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            placeholder="Nội dung nhật ký..."
            value={content}
            disabled={isSaving}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveLog()
            }}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveLog}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold shrink-0"
          >
            {isSaving ? 'Đang lưu…' : 'Lưu nhật ký'}
          </button>
        </div>
        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {loading ? (
            <div className="py-6 text-center text-xs text-slate-400">
              Đang tải nhật ký ca trực…
            </div>
          ) : nhatKy.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              Chưa có nhật ký phiên làm việc nào.
            </div>
          ) : (
            nhatKy.map((nk) => (
              <div
                key={nk.MaNK}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold text-blue-700 mr-2">{nk.MaNK}</span>
                  <span className="font-semibold text-slate-900">
                    {formatStaffLabel(nk.TenNV, nk.MaNV)}
                  </span>
                  <p className="text-slate-600 mt-1">{nk.NoiDung}</p>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">{nk.ThoiGian}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  )
}
