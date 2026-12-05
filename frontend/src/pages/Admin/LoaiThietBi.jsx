import { useCallback, useEffect, useState } from 'react'
import { createCategory, deleteCategory, getCategories } from '../../services/api.js'

export default function LoaiThietBi({ onChanged, onToast }) {
  const [loai, setLoai] = useState([])
  const [loading, setLoading] = useState(true)
  const [maLoai, setMaLoai] = useState('')
  const [tenLoai, setTenLoai] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const notify = useCallback(
    (msg, type = 'success') => {
      if (onToast) onToast(msg, type)
    },
    [onToast]
  )

  const loadCategories = useCallback(async () => {
    try {
      const data = await getCategories()
      setLoai(data)
    } catch (err) {
      notify(err.message || 'Không thể tải danh sách loại thiết bị.', 'error')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    let cancelled = false
    getCategories()
      .then((data) => {
        if (!cancelled) setLoai(data)
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'Không thể tải danh sách loại thiết bị.', 'error')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [notify])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSubmitting) return

    const cleanMa = maLoai.trim().toUpperCase()
    const cleanTen = tenLoai.trim()
    if (!cleanMa || !cleanTen) {
      notify('Vui lòng nhập đầy đủ Mã loại và Tên loại thiết bị.', 'error')
      return
    }

    setIsSubmitting(true)
    try {
      await createCategory({ maLoai: cleanMa, tenLoai: cleanTen })
      setMaLoai('')
      setTenLoai('')
      await loadCategories()
      if (onChanged) onChanged()
      notify(`Đã thêm loại thiết bị ${cleanMa} — ${cleanTen}.`)
    } catch (err) {
      notify(err.message || 'Không thể thêm loại thiết bị.', 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (targetMaLoai) => {
    try {
      await deleteCategory(targetMaLoai)
      await loadCategories()
      if (onChanged) onChanged()
      notify(`Đã xóa loại thiết bị ${targetMaLoai}.`, 'warning')
    } catch (err) {
      notify(err.message || 'Không thể xóa loại thiết bị.', 'error')
    }
  }

  const nextPlaceholder = `L${String(loai.length + 1).padStart(2, '0')}`

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
          <h2 className="text-sm font-semibold text-slate-900">Thêm loại thiết bị</h2>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3">
              <label htmlFor="adm-maloai" className="block font-medium text-slate-700 mb-1">
                Mã loại *
              </label>
              <input
                id="adm-maloai"
                type="text"
                placeholder={nextPlaceholder}
                value={maLoai}
                onChange={(e) => setMaLoai(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-6">
              <label htmlFor="adm-tenloai" className="block font-medium text-slate-700 mb-1">
                Tên loại thiết bị *
              </label>
              <input
                id="adm-tenloai"
                type="text"
                placeholder="Tên loại thiết bị"
                value={tenLoai}
                onChange={(e) => setTenLoai(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold transition-colors"
              >
                {isSubmitting ? 'Đang thêm…' : 'Thêm loại'}
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900">Danh sách loại thiết bị</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-4">Mã loại</th>
                <th className="py-3 px-4">Tên loại thiết bị</th>
                <th className="py-3 px-4">Số lượng thiết bị</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    Đang tải danh sách loại thiết bị…
                  </td>
                </tr>
              ) : loai.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    Chưa có loại thiết bị nào.
                  </td>
                </tr>
              ) : (
                loai.map((l) => {
                  const count = Number(l.SoLuongThietBi || 0)
                  const inUse = count > 0
                  return (
                    <tr key={l.MaLoai} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-blue-700">{l.MaLoai}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{l.TenLoai}</td>
                      <td className="py-3 px-4 text-slate-600">{count} thiết bị</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={inUse}
                          onClick={() => handleDelete(l.MaLoai)}
                          className={`px-2.5 py-1 rounded border font-medium ${
                            inUse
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
