import { useEffect, useState } from 'react'
import StatusBadge from '../../components/StatusBadge.jsx'
import { createEquipment, deleteEquipment, getCategories, getEquipment } from '../../services/api.js'

const INIT = { maTB: '', tenTB: '', maLoai: '', trangThai: 'Sẵn sàng', tinhTrang: '' }
const INPUT = 'border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white'

export default function TrangThietBi({ onChanged, onToast }) {
  const [loai, setLoai] = useState([])
  const [thietBi, setThietBi] = useState([])
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [form, setForm] = useState(INIT)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([getCategories(), getEquipment()])
      .then(([cats, devices]) => {
        if (cancelled) return
        setLoai(cats)
        setThietBi(devices)
      })
      .catch((err) => { if (!cancelled) onToast?.(err.message, 'error') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [reloadKey, onToast])

  const activeMaLoai = form.maLoai || loai[0]?.MaLoai || ''
  const setField = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      const created = await createEquipment({ ...form, maLoai: activeMaLoai })
      setForm((f) => ({ ...INIT, maLoai: f.maLoai, trangThai: f.trangThai }))
      setReloadKey((k) => k + 1)
      onChanged?.()
      onToast?.(`Đã thêm ${created.MaTB} — ${created.TenTB}.`)
    } catch (err) {
      onToast?.(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (maTB) => {
    try {
      const res = await deleteEquipment(maTB)
      setReloadKey((k) => k + 1)
      onChanged?.()
      onToast?.(res.message, 'warning')
    } catch (err) {
      onToast?.(err.message, 'error')
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-6 gap-2" noValidate>
        <input type="text" placeholder="Mã TB" value={form.maTB} onChange={setField('maTB')} className={INPUT} />
        <input type="text" placeholder="Tên thiết bị" value={form.tenTB} onChange={setField('tenTB')} className={`${INPUT} sm:col-span-2`} />
        <select value={activeMaLoai} onChange={setField('maLoai')} className={INPUT}>
          {loai.length === 0 ? <option value="">-- Chưa có loại --</option> : loai.map((l) => <option key={l.MaLoai} value={l.MaLoai}>{l.MaLoai} — {l.TenLoai}</option>)}
        </select>
        <select value={form.trangThai} onChange={setField('trangThai')} className={INPUT}>
          {['Sẵn sàng', 'Đang bảo trì', 'Hỏng'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input type="text" placeholder="Tình trạng" value={form.tinhTrang} onChange={setField('tinhTrang')} className={INPUT} />
        <div className="sm:col-span-6 flex justify-end">
          <button type="submit" disabled={busy} className="px-3 py-1.5 rounded bg-slate-900 text-white text-xs font-medium disabled:opacity-60">
            {busy ? 'Đang lưu…' : 'Lưu thiết bị'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-2.5">Mã TB</th>
              <th className="p-2.5">Tên thiết bị</th>
              <th className="p-2.5">Loại</th>
              <th className="p-2.5">Trạng thái</th>
              <th className="p-2.5">Tình trạng</th>
              <th className="p-2.5 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="p-4 text-center text-slate-400">Đang tải…</td></tr>
            ) : thietBi.length === 0 ? (
              <tr><td colSpan={6} className="p-4 text-center text-slate-400">Chưa có dữ liệu.</td></tr>
            ) : (
              thietBi.map((tb) => (
                <tr key={tb.MaTB}>
                  <td className="p-2.5 font-mono font-medium">{tb.MaTB}</td>
                  <td className="p-2.5">{tb.TenTB}</td>
                  <td className="p-2.5">{tb.TenLoai || tb.MaLoai}</td>
                  <td className="p-2.5"><StatusBadge status={tb.TrangThai} /></td>
                  <td className="p-2.5">{tb.TinhTrang || '--'}</td>
                  <td className="p-2.5 text-right">
                    <button type="button" onClick={() => handleDelete(tb.MaTB)} className="px-2 py-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50">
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
