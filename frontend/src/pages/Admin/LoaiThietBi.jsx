import { useEffect, useState } from 'react'
import { createCategory, deleteCategory, getCategories } from '../../services/api.js'

const INPUT = 'border border-slate-300 rounded px-2.5 py-1.5 text-xs'

export default function LoaiThietBi({ onChanged, onToast }) {
  const [loai, setLoai] = useState([])
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [form, setForm] = useState({ maLoai: '', tenLoai: '' })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    getCategories()
      .then((data) => { if (!cancelled) setLoai(data) })
      .catch((err) => { if (!cancelled) onToast?.(err.message, 'error') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [reloadKey, onToast])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      const created = await createCategory(form)
      setForm({ maLoai: '', tenLoai: '' })
      setReloadKey((k) => k + 1)
      onChanged?.()
      onToast?.(`Đã thêm ${created.MaLoai} — ${created.TenLoai}.`)
    } catch (err) {
      onToast?.(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (maLoai) => {
    try {
      const res = await deleteCategory(maLoai)
      setReloadKey((k) => k + 1)
      onChanged?.()
      onToast?.(res.message, 'warning')
    } catch (err) {
      onToast?.(err.message, 'error')
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap gap-2 items-center" noValidate>
        <input type="text" placeholder="Mã loại" value={form.maLoai} onChange={(e) => setForm((f) => ({ ...f, maLoai: e.target.value }))} className={`${INPUT} w-32`} />
        <input type="text" placeholder="Tên loại thiết bị" value={form.tenLoai} onChange={(e) => setForm((f) => ({ ...f, tenLoai: e.target.value }))} className={`${INPUT} flex-1 min-w-48`} />
        <button type="submit" disabled={busy} className="px-3 py-1.5 rounded bg-slate-900 text-white text-xs font-medium disabled:opacity-60">
          {busy ? 'Đang thêm…' : 'Thêm loại'}
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-2.5">Mã loại</th>
              <th className="p-2.5">Tên loại</th>
              <th className="p-2.5">Số lượng</th>
              <th className="p-2.5 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={4} className="p-4 text-center text-slate-400">Đang tải…</td></tr>
            ) : loai.length === 0 ? (
              <tr><td colSpan={4} className="p-4 text-center text-slate-400">Chưa có dữ liệu.</td></tr>
            ) : (
              loai.map((l) => (
                <tr key={l.MaLoai}>
                  <td className="p-2.5 font-mono font-medium">{l.MaLoai}</td>
                  <td className="p-2.5">{l.TenLoai}</td>
                  <td className="p-2.5">{l.SoLuongThietBi}</td>
                  <td className="p-2.5 text-right">
                    <button type="button" onClick={() => handleDelete(l.MaLoai)} className="px-2 py-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50">
                      Xóa
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
