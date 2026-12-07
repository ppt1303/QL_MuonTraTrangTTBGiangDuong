import { useEffect, useState } from 'react'
import {
  createBorrowRequest,
  getClasses,
  getEquipment,
  getRooms,
  getStudentByCode,
  matchTkb,
} from '../../services/api.js'

const INIT = { maHV: '', ten: '', maLop: '', donVi: '', sdt: '', maPhong: '', ghiChu: '' }
const INPUT = 'border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white'

export default function ChoMuonThietBi({ currentStaff, onChanged, onToast }) {
  const [lop, setLop] = useState([])
  const [phong, setPhong] = useState([])
  const [readyDevices, setReadyDevices] = useState([])
  const [reloadKey, setReloadKey] = useState(0)

  const [form, setForm] = useState(INIT)
  const [matchedHV, setMatchedHV] = useState(null)
  const [tkbInfo, setTkbInfo] = useState(null)
  const [cart, setCart] = useState([])
  const [pickMaTB, setPickMaTB] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([getClasses(), getRooms(), getEquipment({ trangThai: 'Sẵn sàng' })])
      .then(([classes, rooms, devices]) => {
        if (cancelled) return
        setLop(classes)
        setPhong(rooms)
        setReadyDevices(devices)
      })
      .catch((err) => { if (!cancelled) onToast?.(err.message, 'error') })
    return () => { cancelled = true }
  }, [reloadKey, onToast])

  useEffect(() => {
    if (!form.maLop) return
    let cancelled = false
    const ngay = new Date().toLocaleDateString('en-CA')
    matchTkb({ maLop: form.maLop, maPhong: form.maPhong, ngay })
      .then((res) => { if (!cancelled) setTkbInfo(res) })
      .catch(() => { if (!cancelled) setTkbInfo(null) })
    return () => { cancelled = true }
  }, [form.maLop, form.maPhong])

  const setField = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const lookupStudent = async () => {
    try {
      const hv = await getStudentByCode(form.maHV)
      setMatchedHV(hv)
      setForm((f) => ({ ...f, ten: hv.Ten || '', maLop: hv.MaLop || '', donVi: hv.DonVi || '', sdt: hv.SDT || '' }))
    } catch (err) {
      setMatchedHV(null)
      onToast?.(err.message, 'warning')
    }
  }

  const addDevice = () => {
    if (!pickMaTB || cart.some((c) => c.maTB === pickMaTB)) return
    setCart((prev) => [...prev, { maTB: pickMaTB, ghiChu: '' }])
    setPickMaTB('')
  }

  const resetAll = () => {
    setForm(INIT)
    setMatchedHV(null)
    setTkbInfo(null)
    setCart([])
    setPickMaTB('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      const res = await createBorrowRequest({ ...form, thietBi: cart })
      resetAll()
      setReloadKey((k) => k + 1)
      onChanged?.()
      onToast?.(res.message)
    } catch (err) {
      onToast?.(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const available = readyDevices.filter((tb) => !cart.some((c) => c.maTB === tb.MaTB))

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-4 space-y-4 text-xs" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
        <div className="flex gap-1 sm:col-span-2">
          <input
            type="text"
            placeholder="Mã học viên"
            value={form.maHV}
            onChange={(e) => { setMatchedHV(null); setForm((f) => ({ ...f, maHV: e.target.value })) }}
            className={`${INPUT} flex-1`}
          />
          <button type="button" onClick={lookupStudent} className="px-2.5 py-1.5 rounded border border-slate-300 hover:bg-slate-50">
            Tra cứu
          </button>
        </div>
        <input type="text" placeholder="Họ tên học viên" readOnly={Boolean(matchedHV)} value={form.ten} onChange={setField('ten')} className={`${INPUT} sm:col-span-2`} />
        <select disabled={Boolean(matchedHV)} value={form.maLop} onChange={(e) => { if (!e.target.value) setTkbInfo(null); setForm((f) => ({ ...f, maLop: e.target.value })) }} className={INPUT}>
          <option value="">-- Chọn lớp --</option>
          {lop.map((l) => <option key={l.MaLop} value={l.MaLop}>{l.MaLop} — {l.TenLop}</option>)}
        </select>
        <input type="text" placeholder="Đơn vị" readOnly={Boolean(matchedHV)} value={form.donVi} onChange={setField('donVi')} className={INPUT} />
        <input type="text" placeholder="Số điện thoại" readOnly={Boolean(matchedHV)} value={form.sdt} onChange={setField('sdt')} className={INPUT} />
        <select value={form.maPhong} onChange={setField('maPhong')} className={INPUT}>
          <option value="">-- Chọn phòng --</option>
          {phong.map((p) => <option key={p.MaPhong} value={p.MaPhong}>{p.MaPhong}</option>)}
        </select>
        <input type="text" placeholder="Ghi chú phiếu mượn" value={form.ghiChu} onChange={setField('ghiChu')} className={`${INPUT} sm:col-span-3`} />
        <div className="px-2.5 py-1.5 text-slate-500">Cán bộ: {currentStaff?.Ten} ({currentStaff?.MaNV})</div>
      </div>

      {matchedHV && (
        <div className="text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-3 py-1.5">
          Đã mượn {matchedHV.soLuotDaMuon} lượt
          {matchedHV.thietBiDangGiu?.length > 0 && ` · Đang giữ: ${matchedHV.thietBiDangGiu.map((i) => i.MaTB).join(', ')}`}
        </div>
      )}

      {tkbInfo && (
        <div className={`border rounded px-3 py-1.5 ${tkbInfo.matched ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
          {tkbInfo.matched
            ? `Khớp TKB: ${tkbInfo.exactMatches.map((m) => `${m.TenMon} (${m.GioHoc})`).join(', ')}`
            : tkbInfo.classSchedules?.length
            ? `Gợi ý TKB: Phòng ${tkbInfo.classSchedules[0].MaPhong} (${tkbInfo.classSchedules[0].GioHoc} — ${tkbInfo.classSchedules[0].TenMon})`
            : 'Lớp chưa có lịch TKB.'}
        </div>
      )}

      <div className="flex gap-2">
        <select value={pickMaTB} onChange={(e) => setPickMaTB(e.target.value)} className={`${INPUT} flex-1`}>
          <option value="">-- Chọn thiết bị sẵn sàng ({available.length}) --</option>
          {available.map((tb) => <option key={tb.MaTB} value={tb.MaTB}>{tb.MaTB} — {tb.TenTB} ({tb.TenLoai})</option>)}
        </select>
        <button type="button" onClick={addDevice} className="px-3 py-1.5 rounded border border-slate-300 hover:bg-slate-50">Thêm</button>
      </div>

      {cart.length > 0 && (
        <div className="space-y-1.5">
          {cart.map((item) => {
            const tb = readyDevices.find((t) => t.MaTB === item.maTB)
            return (
              <div key={item.maTB} className="flex flex-wrap items-center gap-2 border border-slate-200 rounded p-2">
                <span className="font-mono font-medium">{item.maTB}</span>
                <span>{tb?.TenTB}</span>
                <input
                  type="text"
                  placeholder="Ghi chú riêng"
                  value={item.ghiChu}
                  onChange={(e) => setCart((prev) => prev.map((c) => (c.maTB === item.maTB ? { ...c, ghiChu: e.target.value } : c)))}
                  className={`${INPUT} flex-1 min-w-40`}
                />
                <button type="button" onClick={() => setCart((prev) => prev.filter((c) => c.maTB !== item.maTB))} className="px-2 py-1 text-rose-600">
                  Xóa
                </button>
              </div>
            )
          })}
        </div>
      )}

      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="px-4 py-2 rounded bg-slate-900 text-white font-medium disabled:opacity-60">
          {busy ? 'Đang lưu…' : 'Cho mượn'}
        </button>
        <button type="button" disabled={busy} onClick={resetAll} className="px-4 py-2 rounded border border-slate-300">
          Làm mới
        </button>
      </div>
    </form>
  )
}
