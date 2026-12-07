import { useEffect, useState } from 'react'
import { exchangeEquipment, getActiveBorrows, getEquipment, returnEquipment } from '../../services/api.js'

export default function DoiTraThietBi({ onChanged, onToast }) {
  const [rows, setRows] = useState([])
  const [readyDevices, setReadyDevices] = useState([])
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null)
  const [busyKey, setBusyKey] = useState('')

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      Promise.all([getActiveBorrows({ q: search }), getEquipment({ trangThai: 'Sẵn sàng' })])
        .then(([activeList, readyList]) => {
          if (cancelled) return
          setRows(activeList)
          setReadyDevices(readyList)
        })
        .catch((err) => { if (!cancelled) onToast?.(err.message, 'error') })
        .finally(() => { if (!cancelled) setLoading(false) })
    }, 200)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [search, reloadKey, onToast])

  const openExchangeModal = (item) => {
    setModal({ target: item, newMaTB: readyDevices[0]?.MaTB || '', oldStatus: 'Hỏng', reason: '' })
  }

  const confirmExchange = async () => {
    if (!modal || busyKey) return
    const { MaYC, MaTB } = modal.target
    setBusyKey(`ex-${MaYC}-${MaTB}`)
    try {
      const res = await exchangeEquipment(MaYC, {
        maTB_Cu: MaTB,
        maTB_Moi: modal.newMaTB,
        lyDo: modal.reason,
        trangThaiTB_Cu: modal.oldStatus,
      })
      setModal(null)
      setReloadKey((k) => k + 1)
      onChanged?.()
      onToast?.(res.message)
    } catch (err) {
      onToast?.(err.message, 'error')
    } finally {
      setBusyKey('')
    }
  }

  const handleReturn = async (maYC, maTB) => {
    if (busyKey) return
    setBusyKey(`ret-${maYC}-${maTB}`)
    try {
      const res = await returnEquipment(maYC, { maTB })
      setReloadKey((k) => k + 1)
      onChanged?.()
      onToast?.(res.message)
    } catch (err) {
      onToast?.(err.message, 'error')
    } finally {
      setBusyKey('')
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex flex-wrap gap-2 items-center justify-between">
          <span className="font-medium text-xs">Thiết bị đang mượn</span>
          <input type="text" placeholder="Tìm kiếm..." value={search} onChange={(e) => setSearch(e.target.value)} className="border border-slate-300 rounded px-2.5 py-1 text-xs w-60" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="p-2.5">Mã YC</th>
                <th className="p-2.5">Học viên</th>
                <th className="p-2.5">Phòng</th>
                <th className="p-2.5">Thiết bị</th>
                <th className="p-2.5">Cán bộ phát</th>
                <th className="p-2.5">TG Mượn</th>
                <th className="p-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="p-4 text-center text-slate-400">Đang tải…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="p-4 text-center text-slate-400">Không có thiết bị đang mượn.</td></tr>
              ) : (
                rows.map((item) => {
                  const busy = busyKey === `ret-${item.MaYC}-${item.MaTB}` || busyKey === `ex-${item.MaYC}-${item.MaTB}`
                  return (
                    <tr key={`${item.MaYC}-${item.MaTB}`}>
                      <td className="p-2.5 font-mono font-medium">{item.MaYC}</td>
                      <td className="p-2.5">{item.TenHV} ({item.MaHV}) · {item.MaLop}</td>
                      <td className="p-2.5">{item.MaPhong}</td>
                      <td className="p-2.5">{item.MaTB} — {item.TenTB}</td>
                      <td className="p-2.5">{item.TenNV} ({item.MaNV})</td>
                      <td className="p-2.5">{item.TGMuon}</td>
                      <td className="p-2.5 text-right space-x-1">
                        <button type="button" disabled={busy} onClick={() => openExchangeModal(item)} className="px-2 py-1 rounded border border-amber-300 text-amber-700 hover:bg-amber-50">Đổi</button>
                        <button type="button" disabled={busy} onClick={() => handleReturn(item.MaYC, item.MaTB)} className="px-2 py-1 rounded bg-emerald-600 text-white">Trả</button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 w-full max-w-sm space-y-3 text-xs">
            <div className="font-semibold">Đổi thiết bị ({modal.target.MaYC} · {modal.target.MaTB})</div>
            <select value={modal.newMaTB} onChange={(e) => setModal((m) => ({ ...m, newMaTB: e.target.value }))} className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white">
              {readyDevices.length === 0 ? (
                <option value="">-- Không còn thiết bị sẵn sàng --</option>
              ) : (
                readyDevices.map((t) => <option key={t.MaTB} value={t.MaTB}>{t.MaTB} — {t.TenTB} ({t.TenLoai || t.MaLoai})</option>)
              )}
            </select>
            <select value={modal.oldStatus} onChange={(e) => setModal((m) => ({ ...m, oldStatus: e.target.value }))} className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white">
              <option value="Hỏng">Hỏng</option>
              <option value="Đang bảo trì">Đang bảo trì</option>
              <option value="Sẵn sàng">Sẵn sàng</option>
            </select>
            <input type="text" placeholder="Lý do đổi thiết bị" value={modal.reason} onChange={(e) => setModal((m) => ({ ...m, reason: e.target.value }))} className="w-full border border-slate-300 rounded px-2.5 py-1.5" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-3 py-1.5 rounded border border-slate-300">Hủy</button>
              <button type="button" disabled={Boolean(busyKey)} onClick={confirmExchange} className="px-3 py-1.5 rounded bg-amber-600 text-white font-medium">Xác nhận</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
