import { useCallback, useEffect, useState } from 'react'
import { formatIsoDate, todayIsoDate } from '../../data/initialData.js'
import {
  createTkb,
  deleteTkb,
  getClasses,
  getRooms,
  getTkbList,
  updateTkb,
} from '../../services/api.js'

export default function ThoiKhoaBieu({ onToast }) {
  const [lop, setLop] = useState([])
  const [phong, setPhong] = useState([])
  const [tkb, setTkb] = useState([])
  const [loading, setLoading] = useState(true)

  const [editId, setEditId] = useState(null)
  const [tenMon, setTenMon] = useState('')
  const [maLop, setMaLop] = useState('')
  const [maPhong, setMaPhong] = useState('')
  const [ngay, setNgay] = useState(() => todayIsoDate())
  const [gioHoc, setGioHoc] = useState('')
  const [buoi, setBuoi] = useState('Sáng')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [filterLop, setFilterLop] = useState('ALL')
  const [filterNgay, setFilterNgay] = useState('')

  const notify = useCallback(
    (msg, type = 'success') => {
      if (onToast) onToast(msg, type)
    },
    [onToast]
  )

  const loadData = useCallback(async () => {
    try {
      const [classes, rooms, schedules] = await Promise.all([
        getClasses(),
        getRooms(),
        getTkbList({
          maLop: filterLop === 'ALL' ? '' : filterLop,
          ngay: filterNgay,
        }),
      ])
      setLop(classes)
      setPhong(rooms)
      setTkb(schedules)
    } catch (err) {
      notify(err.message || 'Không thể tải thời khóa biểu.', 'error')
    } finally {
      setLoading(false)
    }
  }, [filterLop, filterNgay, notify])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      getClasses(),
      getRooms(),
      getTkbList({
        maLop: filterLop === 'ALL' ? '' : filterLop,
        ngay: filterNgay,
      }),
    ])
      .then(([classes, rooms, schedules]) => {
        if (cancelled) return
        setLop(classes)
        setPhong(rooms)
        setTkb(schedules)
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'Không thể tải thời khóa biểu.', 'error')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [filterLop, filterNgay, notify])

  const resetForm = () => {
    setEditId(null)
    setTenMon('')
    setMaLop('')
    setMaPhong('')
    setGioHoc('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSubmitting) return

    const cleanMon = tenMon.trim()
    const cleanLop = maLop.trim().toUpperCase()
    const cleanPhong = maPhong.trim().toUpperCase()
    const cleanGio = gioHoc.trim()

    if (!cleanMon || !cleanLop || !cleanPhong || !ngay || !cleanGio) {
      notify('Vui lòng nhập đầy đủ Môn học, Lớp, Phòng, Ngày và Giờ học.', 'error')
      return
    }

    setIsSubmitting(true)
    try {
      if (editId) {
        await updateTkb(editId, {
          tenMon: cleanMon,
          maLop: cleanLop,
          maPhong: cleanPhong,
          ngay,
          gioHoc: cleanGio,
          buoi,
        })
        resetForm()
        await loadData()
        notify(`Đã cập nhật lịch học môn ${cleanMon} (${cleanLop} · ${cleanPhong}).`)
      } else {
        await createTkb({
          tenMon: cleanMon,
          maLop: cleanLop,
          maPhong: cleanPhong,
          ngay,
          gioHoc: cleanGio,
          buoi,
        })
        resetForm()
        await loadData()
        notify(`Đã thêm lịch môn ${cleanMon} (${cleanLop} · ${cleanPhong}) vào TKB.`)
      }
    } catch (err) {
      notify(err.message || 'Không thể lưu lịch học.', 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const startEdit = (item) => {
    setEditId(item.MaTKB || item.id)
    setTenMon(item.TenMon)
    setMaLop(item.MaLop)
    setMaPhong(item.MaPhong)
    setNgay(item.Ngay)
    setGioHoc(item.GioHoc)
    setBuoi(item.Buoi)
  }

  const handleDelete = async (id) => {
    try {
      await deleteTkb(id)
      if (editId === id) resetForm()
      await loadData()
      notify('Đã xóa lịch học khỏi thời khóa biểu.', 'warning')
    } catch (err) {
      notify(err.message || 'Không thể xóa lịch học.', 'error')
    }
  }

  const editingItem = editId ? tkb.find((t) => (t.MaTKB || t.id) === editId) : null

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            {editingItem
              ? `Chỉnh sửa lịch học (${editingItem.MaLop} · ${editingItem.MaPhong})`
              : 'Thêm lịch học'}
          </h2>
          {editId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Hủy chỉnh sửa
            </button>
          )}
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4">
              <label htmlFor="tkb-tenmon" className="block font-medium text-slate-700 mb-1">
                Môn học *
              </label>
              <input
                id="tkb-tenmon"
                type="text"
                placeholder="Tên môn học"
                value={tenMon}
                onChange={(e) => setTenMon(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="tkb-malop" className="block font-medium text-slate-700 mb-1">
                Lớp *
              </label>
              <input
                id="tkb-malop"
                list="tkb-lop-datalist"
                type="text"
                placeholder="Mã lớp (tự tạo nếu mới)"
                autoComplete="off"
                value={maLop}
                onChange={(e) => setMaLop(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <datalist id="tkb-lop-datalist">
                {lop.map((l) => (
                  <option key={l.MaLop} value={l.MaLop}>
                    {l.TenLop}
                  </option>
                ))}
              </datalist>
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="tkb-maphong" className="block font-medium text-slate-700 mb-1">
                Phòng học *
              </label>
              <input
                id="tkb-maphong"
                list="tkb-phong-datalist"
                type="text"
                placeholder="Mã phòng (VD: H3-214)"
                autoComplete="off"
                value={maPhong}
                onChange={(e) => setMaPhong(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <datalist id="tkb-phong-datalist">
                {phong.map((p) => (
                  <option key={p.MaPhong} value={p.MaPhong}>
                    {p.TenPhong || p.MaPhong}
                  </option>
                ))}
              </datalist>
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="tkb-ngay" className="block font-medium text-slate-700 mb-1">
                Ngày học *
              </label>
              <input
                id="tkb-ngay"
                type="date"
                value={ngay}
                onChange={(e) => setNgay(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="tkb-giohoc" className="block font-medium text-slate-700 mb-1">
                Giờ học *
              </label>
              <input
                id="tkb-giohoc"
                type="text"
                placeholder="VD: 07:00 - 09:30"
                value={gioHoc}
                onChange={(e) => setGioHoc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="tkb-buoi" className="block font-medium text-slate-700 mb-1">
                Buổi *
              </label>
              <select
                id="tkb-buoi"
                value={buoi}
                onChange={(e) => setBuoi(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Sáng">Sáng</option>
                <option value="Chiều">Chiều</option>
                <option value="Tối">Tối</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {isSubmitting
                ? 'Đang lưu…'
                : editId
                ? 'Cập nhật lịch học'
                : 'Lưu lịch học'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">Danh sách thời khóa biểu</h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterLop}
              onChange={(e) => {
                setLoading(true)
                setFilterLop(e.target.value)
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">Tất cả các lớp</option>
              {lop.map((l) => (
                <option key={l.MaLop} value={l.MaLop}>
                  {l.MaLop}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={filterNgay}
              onChange={(e) => {
                setLoading(true)
                setFilterNgay(e.target.value)
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={() => {
                if (filterLop !== 'ALL' || filterNgay !== '') setLoading(true)
                setFilterLop('ALL')
                setFilterNgay('')
              }}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              Bỏ lọc
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-4">Ngày</th>
                <th className="py-3 px-4">Giờ học / Buổi</th>
                <th className="py-3 px-4">Lớp</th>
                <th className="py-3 px-4">Phòng</th>
                <th className="py-3 px-4">Môn học</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Đang tải thời khóa biểu…
                  </td>
                </tr>
              ) : tkb.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Chưa có lịch học nào phù hợp.
                  </td>
                </tr>
              ) : (
                tkb.map((t) => {
                  const rowId = t.MaTKB || t.id
                  return (
                    <tr key={rowId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {formatIsoDate(t.Ngay)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-blue-700">{t.GioHoc}</div>
                        <div className="text-[11px] text-slate-500">Buổi {t.Buoi}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">{t.MaLop}</td>
                      <td className="py-3 px-4 font-medium text-slate-700">{t.MaPhong}</td>
                      <td className="py-3 px-4 text-slate-800">{t.TenMon}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEdit(t)}
                            className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 font-medium"
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(rowId)}
                            className="px-2.5 py-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 font-medium"
                          >
                            Xóa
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
  )
}
