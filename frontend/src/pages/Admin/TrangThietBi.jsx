import { useCallback, useEffect, useState } from 'react'
import StatusBadge from '../../components/StatusBadge.jsx'
import { getLoaiName } from '../../data/initialData.js'
import {
  createEquipment,
  deleteEquipment,
  getCategories,
  getEquipment,
} from '../../services/api.js'

export default function TrangThietBi({ onChanged, onToast }) {
  const [loai, setLoai] = useState([])
  const [thietBi, setThietBi] = useState([])
  const [loading, setLoading] = useState(true)

  const [maTB, setMaTB] = useState('')
  const [tenTB, setTenTB] = useState('')
  const [maLoai, setMaLoai] = useState('')
  const [trangThai, setTrangThai] = useState('Sẵn sàng')
  const [tinhTrang, setTinhTrang] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const notify = useCallback(
    (msg, type = 'success') => {
      if (onToast) onToast(msg, type)
    },
    [onToast]
  )

  const loadData = useCallback(async () => {
    try {
      const [cats, devices] = await Promise.all([getCategories(), getEquipment()])
      setLoai(cats)
      setThietBi(devices)
      setMaLoai((prev) => {
        if (prev && cats.some((l) => l.MaLoai === prev)) return prev
        return cats[0] ? cats[0].MaLoai : ''
      })
    } catch (err) {
      notify(err.message || 'Không thể tải danh sách trang thiết bị.', 'error')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    let cancelled = false
    Promise.all([getCategories(), getEquipment()])
      .then(([cats, devices]) => {
        if (cancelled) return
        setLoai(cats)
        setThietBi(devices)
        setMaLoai((prev) => {
          if (prev && cats.some((l) => l.MaLoai === prev)) return prev
          return cats[0] ? cats[0].MaLoai : ''
        })
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'Không thể tải danh sách trang thiết bị.', 'error')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [notify])

  const activeMaLoai =
    maLoai && loai.some((l) => l.MaLoai === maLoai) ? maLoai : loai[0]?.MaLoai || ''

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSubmitting) return

    const cleanMaTB = maTB.trim().toUpperCase()
    const cleanTenTB = tenTB.trim()
    const cleanTinhTrang = tinhTrang.trim() || 'Bình thường'

    if (!cleanMaTB || !cleanTenTB || !activeMaLoai) {
      notify('Vui lòng nhập đầy đủ Mã thiết bị, Tên và Loại thiết bị.', 'error')
      return
    }

    setIsSubmitting(true)
    try {
      await createEquipment({
        maTB: cleanMaTB,
        tenTB: cleanTenTB,
        maLoai: activeMaLoai,
        trangThai,
        tinhTrang: cleanTinhTrang,
      })
      setMaTB('')
      setTenTB('')
      setTinhTrang('')
      await loadData()
      if (onChanged) onChanged()
      notify(`Đã thêm thiết bị ${cleanMaTB} — ${cleanTenTB}.`)
    } catch (err) {
      notify(err.message || 'Không thể thêm trang thiết bị.', 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (targetMaTB) => {
    try {
      await deleteEquipment(targetMaTB)
      await loadData()
      if (onChanged) onChanged()
      notify(`Đã xóa thiết bị ${targetMaTB} khỏi danh mục.`, 'warning')
    } catch (err) {
      notify(err.message || 'Không thể xóa thiết bị.', 'error')
    }
  }

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
          <h2 className="text-sm font-semibold text-slate-900">Thêm trang thiết bị</h2>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-3">
              <label htmlFor="adm-matb" className="block font-medium text-slate-700 mb-1">
                Mã thiết bị *
              </label>
              <input
                id="adm-matb"
                type="text"
                placeholder="Mã thiết bị"
                value={maTB}
                onChange={(e) => setMaTB(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-5">
              <label htmlFor="adm-tentb" className="block font-medium text-slate-700 mb-1">
                Tên trang thiết bị *
              </label>
              <input
                id="adm-tentb"
                type="text"
                placeholder="Tên trang thiết bị"
                value={tenTB}
                onChange={(e) => setTenTB(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="adm-tb-loai" className="block font-medium text-slate-700 mb-1">
                Loại thiết bị *
              </label>
              <select
                id="adm-tb-loai"
                value={activeMaLoai}
                onChange={(e) => setMaLoai(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {loai.length === 0 ? (
                  <option value="">-- Cần thêm loại thiết bị trước --</option>
                ) : (
                  loai.map((l) => (
                    <option key={l.MaLoai} value={l.MaLoai}>
                      {l.MaLoai} — {l.TenLoai}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="adm-tb-status" className="block font-medium text-slate-700 mb-1">
                Trạng thái ban đầu
              </label>
              <select
                id="adm-tb-status"
                value={trangThai}
                onChange={(e) => setTrangThai(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Sẵn sàng">Sẵn sàng</option>
                <option value="Đang bảo trì">Đang bảo trì</option>
                <option value="Hỏng">Hỏng</option>
              </select>
            </div>
            <div className="sm:col-span-8">
              <label htmlFor="adm-tb-tinhtrang" className="block font-medium text-slate-700 mb-1">
                Tình trạng kỹ thuật
              </label>
              <input
                id="adm-tb-tinhtrang"
                type="text"
                placeholder="Tình trạng kỹ thuật"
                value={tinhTrang}
                onChange={(e) => setTinhTrang(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting || loai.length === 0}
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {isSubmitting ? 'Đang lưu…' : 'Lưu thiết bị'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900">Danh sách trang thiết bị</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Mã TB</th>
                <th className="py-2.5 px-4">Tên thiết bị</th>
                <th className="py-2.5 px-4">Loại</th>
                <th className="py-2.5 px-4">Trạng thái</th>
                <th className="py-2.5 px-4">Tình trạng kỹ thuật</th>
                <th className="py-2.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Đang tải danh sách trang thiết bị…
                  </td>
                </tr>
              ) : thietBi.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Chưa có trang thiết bị nào.
                  </td>
                </tr>
              ) : (
                thietBi.map((tb) => {
                  const isBorrowed = tb.TrangThai === 'Đang mượn'
                  return (
                    <tr key={tb.MaTB} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono font-semibold text-blue-700">
                        {tb.MaTB}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{tb.TenTB}</td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {getLoaiName(loai, tb.MaLoai, tb.TenLoai)}
                      </td>
                      <td className="py-2.5 px-4">
                        <StatusBadge status={tb.TrangThai} />
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{tb.TinhTrang || '--'}</td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          disabled={isBorrowed}
                          onClick={() => handleDelete(tb.MaTB)}
                          className={`px-2.5 py-1 rounded border font-medium ${
                            isBorrowed
                              ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200'
                          }`}
                        >
                          Xóa
                        </button>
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
