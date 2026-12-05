import { useCallback, useEffect, useState } from 'react'
import Icon from '../../components/Icon.jsx'
import { formatStaffLabel, getLoaiName } from '../../data/initialData.js'
import {
  exchangeEquipment,
  getActiveBorrows,
  getCategories,
  getEquipment,
  returnEquipment,
} from '../../services/api.js'

export default function DoiTraThietBi({ onChanged, onToast }) {
  const [rows, setRows] = useState([])
  const [readyDevices, setReadyDevices] = useState([])
  const [loai, setLoai] = useState([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [exchangeTarget, setExchangeTarget] = useState(null)
  const [newMaTB, setNewMaTB] = useState('')
  const [oldStatus, setOldStatus] = useState('Hỏng')
  const [reason, setReason] = useState('')
  const [busyKey, setBusyKey] = useState('')

  const notify = useCallback(
    (msg, type = 'success') => {
      if (onToast) onToast(msg, type)
    },
    [onToast]
  )

  const loadData = useCallback(async () => {
    try {
      const [activeList, readyList, cats] = await Promise.all([
        getActiveBorrows(),
        getEquipment({ trangThai: 'Sẵn sàng' }),
        getCategories(),
      ])
      setRows(activeList)
      setReadyDevices(readyList)
      setLoai(cats)
    } catch (err) {
      notify(err.message || 'Không thể tải danh sách thiết bị đang mượn.', 'error')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      getActiveBorrows(),
      getEquipment({ trangThai: 'Sẵn sàng' }),
      getCategories(),
    ])
      .then(([activeList, readyList, cats]) => {
        if (cancelled) return
        setRows(activeList)
        setReadyDevices(readyList)
        setLoai(cats)
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'Không thể tải danh sách thiết bị đang mượn.', 'error')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [notify])

  const openExchangeModal = (item) => {
    if (!readyDevices.length) {
      notify('Hiện không còn thiết bị nào ở trạng thái Sẵn sàng để đổi.', 'error')
      return
    }
    setExchangeTarget(item)
    setNewMaTB(readyDevices[0].MaTB)
    setOldStatus('Hỏng')
    setReason('')
  }

  const closeExchangeModal = () => {
    setExchangeTarget(null)
    setReason('')
  }

  const confirmExchange = async () => {
    if (!exchangeTarget || !newMaTB || busyKey) return
    const { MaYC, MaTB } = exchangeTarget
    const cleanReason = reason.trim() || 'Đổi thiết bị theo yêu cầu'

    setBusyKey(`ex-${MaYC}-${MaTB}`)
    try {
      const res = await exchangeEquipment(MaYC, {
        maTB_Cu: MaTB,
        maTB_Moi: newMaTB,
        lyDo: cleanReason,
        trangThaiTB_Cu: oldStatus,
      })
      closeExchangeModal()
      await loadData()
      if (onChanged) onChanged()
      notify(res.message || `Đã đổi ${MaTB} sang ${newMaTB} thành công.`)
    } catch (err) {
      notify(err.message || 'Không thể đổi thiết bị.', 'error')
    } finally {
      setBusyKey('')
    }
  }

  const handleReturnDevice = async (maYC, maTB) => {
    if (busyKey) return
    setBusyKey(`ret-${maYC}-${maTB}`)
    try {
      const res = await returnEquipment(maYC, { maTB })
      await loadData()
      if (onChanged) onChanged()
      notify(res.message || `Đã nhận trả thiết bị ${maTB} (Phiếu ${maYC}).`)
    } catch (err) {
      notify(err.message || 'Không thể nhận trả thiết bị.', 'error')
    } finally {
      setBusyKey('')
    }
  }

  const q = search.trim().toLowerCase()
  const filtered = rows.filter(
    (r) =>
      !q ||
      [r.MaYC, r.TenHV, r.MaHV, r.MaLop, r.MaPhong, r.MaTB, r.TenTB].some((v) =>
        (v || '').toLowerCase().includes(q)
      )
  )

  return (
    <>
      <section className="space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Thiết bị đang mượn</h2>
            </div>
            <input
              type="text"
              placeholder="Tìm kiếm..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full sm:w-72 px-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4">Mã YC</th>
                  <th className="py-3 px-4">Học viên</th>
                  <th className="py-3 px-4">Phòng</th>
                  <th className="py-3 px-4">Mã / Tên thiết bị</th>
                  <th className="py-3 px-4">Cán bộ phát</th>
                  <th className="py-3 px-4">TG Mượn</th>
                  <th className="py-3 px-4 text-right">Nghiệp vụ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      Đang tải dữ liệu…
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      Hiện không có thiết bị nào đang được mượn.
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      Không có lượt mượn nào khớp từ khóa tìm kiếm.
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => {
                    const rowBusy =
                      busyKey === `ret-${item.MaYC}-${item.MaTB}` ||
                      busyKey === `ex-${item.MaYC}-${item.MaTB}`
                    return (
                      <tr key={`${item.MaYC}-${item.MaTB}`} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-semibold text-blue-700">
                          {item.MaYC}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">
                            {item.TenHV} ({item.MaHV})
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.MaLop} · {item.DonVi}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-medium">{item.MaPhong}</td>
                        <td className="py-3 px-4">
                          <span className="font-mono font-semibold text-slate-700">
                            {item.MaTB}
                          </span>
                          <div className="text-[11px] text-slate-500">{item.TenTB}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {formatStaffLabel(item.TenNV, item.MaNV)}
                        </td>
                        <td className="py-3 px-4 text-slate-500">{item.TGMuon}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => openExchangeModal(item)}
                              className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 font-medium disabled:opacity-50"
                            >
                              Đổi
                            </button>
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => handleReturnDevice(item.MaYC, item.MaTB)}
                              className="px-2.5 py-1 rounded-md bg-emerald-600 text-white hover:bg-emerald-700 font-medium disabled:opacity-50"
                            >
                              Trả
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {exchangeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">Đổi thiết bị</h3>
              <button
                type="button"
                onClick={closeExchangeModal}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <Icon name="x" className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-xs">
              <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                <div>
                  Phiếu mượn: <strong>{exchangeTarget.MaYC}</strong>
                </div>
                <div className="mt-1">
                  Thiết bị cũ:{' '}
                  <strong className="text-rose-600">
                    {exchangeTarget.MaTB} — {exchangeTarget.TenTB}
                  </strong>
                </div>
              </div>
              <div>
                <label htmlFor="ex-new-tb" className="block font-medium text-slate-700 mb-1">
                  Chọn thiết bị mới thay thế (Sẵn sàng)
                </label>
                <select
                  id="ex-new-tb"
                  value={newMaTB}
                  onChange={(e) => setNewMaTB(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {readyDevices.map((t) => (
                    <option key={t.MaTB} value={t.MaTB}>
                      {t.MaTB} — {t.TenTB} ({getLoaiName(loai, t.MaLoai, t.TenLoai)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ex-old-status" className="block font-medium text-slate-700 mb-1">
                  Trạng thái cập nhật cho thiết bị cũ
                </label>
                <select
                  id="ex-old-status"
                  value={oldStatus}
                  onChange={(e) => setOldStatus(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Hỏng">Hỏng (chuyển kỹ thuật)</option>
                  <option value="Đang bảo trì">Đang bảo trì</option>
                  <option value="Sẵn sàng">Sẵn sàng (đổi theo nhu cầu)</option>
                </select>
              </div>
              <div>
                <label htmlFor="ex-reason" className="block font-medium text-slate-700 mb-1">
                  Lý do đổi thiết bị
                </label>
                <input
                  id="ex-reason"
                  type="text"
                  placeholder="VD: Micro bị rè, mất tín hiệu..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeExchangeModal}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 font-medium hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyKey)}
                  onClick={confirmExchange}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-semibold"
                >
                  Xác nhận đổi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
