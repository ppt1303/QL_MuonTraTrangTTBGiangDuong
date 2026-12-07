import { useEffect, useState } from 'react'
import { createTkb, deleteTkb, getClasses, getRooms, getTkbList, updateTkb } from '../../services/api.js'

const INIT = { tenMon: '', maLop: '', maPhong: '', ngay: new Date().toLocaleDateString('en-CA'), gioHoc: '', buoi: 'Sáng' }
const INPUT = 'border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white'

export default function ThoiKhoaBieu({ onToast }) {
  const [lop, setLop] = useState([])
  const [phong, setPhong] = useState([])
  const [tkb, setTkb] = useState([])
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(INIT)
  const [busy, setBusy] = useState(false)
  const [filterLop, setFilterLop] = useState('ALL')
  const [filterNgay, setFilterNgay] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([getClasses(), getRooms(), getTkbList({ maLop: filterLop, ngay: filterNgay })])
      .then(([classes, rooms, schedules]) => {
        if (cancelled) return
        setLop(classes)
        setPhong(rooms)
        setTkb(schedules)
      })
      .catch((err) => { if (!cancelled) onToast?.(err.message, 'error') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [filterLop, filterNgay, reloadKey, onToast])

  const setField = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const resetForm = () => {
    setEditId(null)
    setForm((f) => ({ ...INIT, ngay: f.ngay, buoi: f.buoi }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      await (editId ? updateTkb(editId, form) : createTkb(form))
      resetForm()
      setReloadKey((k) => k + 1)
      onToast?.(editId ? 'Đã cập nhật lịch học.' : 'Đã thêm lịch học.')
    } catch (err) {
      onToast?.(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (id) => {
    try {
      const res = await deleteTkb(id)
      if (editId === id) resetForm()
      setReloadKey((k) => k + 1)
      onToast?.(res.message, 'warning')
    } catch (err) {
      onToast?.(err.message, 'error')
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-6 gap-2" noValidate>
        <input type="text" placeholder="Môn học" value={form.tenMon} onChange={setField('tenMon')} className={INPUT} />
        <input list="tkb-lop-dl" type="text" placeholder="Mã lớp" value={form.maLop} onChange={setField('maLop')} className={INPUT} />
        <input list="tkb-phong-dl" type="text" placeholder="Mã phòng" value={form.maPhong} onChange={setField('maPhong')} className={INPUT} />
        <input type="date" value={form.ngay} onChange={setField('ngay')} className={INPUT} />
        <input type="text" placeholder="Giờ học (07:00 - 09:30)" value={form.gioHoc} onChange={setField('gioHoc')} className={INPUT} />
        <select value={form.buoi} onChange={setField('buoi')} className={INPUT}>
          {['Sáng', 'Chiều', 'Tối'].map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <datalist id="tkb-lop-dl">{lop.map((l) => <option key={l.MaLop} value={l.MaLop}>{l.TenLop}</option>)}</datalist>
        <datalist id="tkb-phong-dl">{phong.map((p) => <option key={p.MaPhong} value={p.MaPhong}>{p.TenPhong}</option>)}</datalist>
        <div className="sm:col-span-6 flex justify-end gap-2">
          {editId && <button type="button" onClick={resetForm} className="px-3 py-1.5 rounded border border-slate-300 text-xs">Hủy</button>}
          <button type="submit" disabled={busy} className="px-3 py-1.5 rounded bg-slate-900 text-white text-xs font-medium disabled:opacity-60">
            {busy ? 'Đang lưu…' : editId ? 'Cập nhật' : 'Lưu lịch học'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex flex-wrap gap-2 items-center justify-between">
          <span className="font-medium text-xs">Danh sách thời khóa biểu</span>
          <div className="flex flex-wrap gap-2">
            <select value={filterLop} onChange={(e) => { setLoading(true); setFilterLop(e.target.value) }} className={INPUT}>
              <option value="ALL">Tất cả lớp</option>
              {lop.map((l) => <option key={l.MaLop} value={l.MaLop}>{l.MaLop}</option>)}
            </select>
            <input type="date" value={filterNgay} onChange={(e) => { setLoading(true); setFilterNgay(e.target.value) }} className={INPUT} />
            <button type="button" onClick={() => { if (filterLop !== 'ALL' || filterNgay) setLoading(true); setFilterLop('ALL'); setFilterNgay('') }} className="px-2.5 py-1 border border-slate-300 rounded text-xs">
              Bỏ lọc
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="p-2.5">Ngày</th>
                <th className="p-2.5">Giờ / Buổi</th>
                <th className="p-2.5">Lớp</th>
                <th className="p-2.5">Phòng</th>
                <th className="p-2.5">Môn học</th>
                <th className="p-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="p-4 text-center text-slate-400">Đang tải…</td></tr>
              ) : tkb.length === 0 ? (
                <tr><td colSpan={6} className="p-4 text-center text-slate-400">Chưa có dữ liệu.</td></tr>
              ) : (
                tkb.map((t) => (
                  <tr key={t.MaTKB}>
                    <td className="p-2.5">{t.Ngay}</td>
                    <td className="p-2.5">{t.GioHoc} ({t.Buoi})</td>
                    <td className="p-2.5 font-medium">{t.MaLop}</td>
                    <td className="p-2.5">{t.MaPhong}</td>
                    <td className="p-2.5">{t.TenMon}</td>
                    <td className="p-2.5 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditId(t.MaTKB)
                          setForm({ tenMon: t.TenMon, maLop: t.MaLop, maPhong: t.MaPhong, ngay: t.Ngay, gioHoc: t.GioHoc, buoi: t.Buoi })
                        }}
                        className="px-2 py-1 rounded border border-slate-300 hover:bg-slate-50"
                      >
                        Sửa
                      </button>
                      <button type="button" onClick={() => handleDelete(t.MaTKB)} className="px-2 py-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50">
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
    </div>
  )
}
