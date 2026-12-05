import { useCallback, useEffect, useState } from 'react'
import {
  createAccount,
  deleteAccount,
  getAccounts,
  resetAccountPassword,
  updateAccountRole,
} from '../../services/api.js'

export default function QuanTriTaiKhoan({ currentStaffId, onToast }) {
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)

  const [maNV, setMaNV] = useState('')
  const [ten, setTen] = useState('')
  const [chucVu, setChucVu] = useState('')
  const [sdt, setSdt] = useState('')
  const [matKhau, setMatKhau] = useState('123456')
  const [role, setRole] = useState('0')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const notify = useCallback(
    (msg, type = 'success') => {
      if (onToast) onToast(msg, type)
    },
    [onToast]
  )

  const loadAccounts = useCallback(async () => {
    try {
      const data = await getAccounts()
      setAccounts(data)
    } catch (err) {
      notify(err.message || 'Không thể tải danh sách tài khoản.', 'error')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    let cancelled = false
    getAccounts()
      .then((data) => {
        if (!cancelled) setAccounts(data)
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'Không thể tải danh sách tài khoản.', 'error')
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

    const cleanMaNV = maNV.trim().toUpperCase()
    const cleanTen = ten.trim()
    const cleanChucVu = chucVu.trim()
    const cleanSdt = sdt.trim()
    const cleanMatKhau = matKhau.trim()
    const laAdmin = role === '1'

    if (!cleanMaNV || !cleanTen || !cleanChucVu || !cleanMatKhau) {
      notify('Vui lòng nhập đầy đủ Mã NV, Họ tên, Chức vụ và Mật khẩu.', 'error')
      return
    }

    setIsSubmitting(true)
    try {
      await createAccount({
        maNV: cleanMaNV,
        ten: cleanTen,
        chucVu: cleanChucVu,
        sdt: cleanSdt,
        matKhau: cleanMatKhau,
        laAdmin,
      })
      setMaNV('')
      setTen('')
      setChucVu('')
      setSdt('')
      setMatKhau('123456')
      setRole('0')
      await loadAccounts()
      notify(`Đã tạo tài khoản ${cleanMaNV} (${cleanTen}) thành công.`)
    } catch (err) {
      notify(err.message || 'Không thể tạo tài khoản nhân viên.', 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleToggleAdmin = async (targetMaNV, currentLaAdmin) => {
    try {
      await updateAccountRole(targetMaNV, { laAdmin: !currentLaAdmin })
      await loadAccounts()
      notify(
        `Đã cập nhật quyền cho ${targetMaNV}: ${!currentLaAdmin ? 'Quản trị' : 'Nhân viên'}.`
      )
    } catch (err) {
      notify(err.message || 'Không thể cập nhật quyền tài khoản.', 'error')
    }
  }

  const handleResetPassword = async (targetMaNV) => {
    try {
      await resetAccountPassword(targetMaNV, { matKhauMoi: '123456' })
      notify(`Đã đặt lại mật khẩu của ${targetMaNV} về 123456.`, 'warning')
    } catch (err) {
      notify(err.message || 'Không thể đặt lại mật khẩu.', 'error')
    }
  }

  const handleDeleteAccount = async (targetMaNV) => {
    try {
      await deleteAccount(targetMaNV)
      await loadAccounts()
      notify(`Đã xóa tài khoản đăng nhập ${targetMaNV}.`, 'warning')
    } catch (err) {
      notify(err.message || 'Không thể xóa tài khoản.', 'error')
    }
  }

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
          <h2 className="text-sm font-semibold text-slate-900">Thêm tài khoản</h2>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-3">
              <label htmlFor="acc-manv" className="block font-medium text-slate-700 mb-1">
                Mã nhân viên *
              </label>
              <input
                id="acc-manv"
                type="text"
                placeholder="NV004"
                value={maNV}
                onChange={(e) => setMaNV(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-5">
              <label htmlFor="acc-ten" className="block font-medium text-slate-700 mb-1">
                Họ và tên *
              </label>
              <input
                id="acc-ten"
                type="text"
                placeholder="Họ và tên"
                value={ten}
                onChange={(e) => setTen(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="acc-chucvu" className="block font-medium text-slate-700 mb-1">
                Chức vụ *
              </label>
              <input
                id="acc-chucvu"
                type="text"
                placeholder="Chức vụ"
                value={chucVu}
                onChange={(e) => setChucVu(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="acc-sdt" className="block font-medium text-slate-700 mb-1">
                Số điện thoại
              </label>
              <input
                id="acc-sdt"
                type="text"
                placeholder="0987654304"
                value={sdt}
                onChange={(e) => setSdt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="acc-matkhau" className="block font-medium text-slate-700 mb-1">
                Mật khẩu khởi tạo *
              </label>
              <input
                id="acc-matkhau"
                type="text"
                value={matKhau}
                onChange={(e) => setMatKhau(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="acc-role" className="block font-medium text-slate-700 mb-1">
                Phân quyền
              </label>
              <select
                id="acc-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="0">Nhân viên trực</option>
                <option value="1">Quản trị viên</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {isSubmitting ? 'Đang tạo…' : 'Tạo tài khoản'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900">Danh sách tài khoản nhân viên</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-4">Mã NV</th>
                <th className="py-3 px-4">Họ và tên</th>
                <th className="py-3 px-4">Chức vụ</th>
                <th className="py-3 px-4">Số điện thoại</th>
                <th className="py-3 px-4">Quyền hạn</th>
                <th className="py-3 px-4 text-right">Quản trị</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Đang tải danh sách tài khoản…
                  </td>
                </tr>
              ) : accounts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Chưa có tài khoản nhân viên nào.
                  </td>
                </tr>
              ) : (
                accounts.map((acc) => {
                  const isSelf =
                    currentStaffId && acc.MaNV.toUpperCase() === currentStaffId.toUpperCase()
                  return (
                    <tr key={acc.MaNV} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-blue-700">
                        {acc.MaNV}
                        {isSelf && (
                          <span className="text-[10px] text-emerald-600 font-sans ml-1">(Bạn)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">{acc.Ten || '--'}</td>
                      <td className="py-3 px-4 text-slate-600">{acc.ChucVu || '--'}</td>
                      <td className="py-3 px-4 text-slate-600">{acc.SDT || '--'}</td>
                      <td className="py-3 px-4">
                        {acc.LaAdmin ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            Quản trị
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                            Nhân viên
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleAdmin(acc.MaNV, acc.LaAdmin)}
                            className={`px-2.5 py-1 rounded border font-medium ${
                              isSelf
                                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-200'
                            }`}
                          >
                            {acc.LaAdmin ? 'Hạ quyền' : 'Cấp quản trị'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetPassword(acc.MaNV)}
                            className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 font-medium"
                          >
                            Đặt lại MK
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleDeleteAccount(acc.MaNV)}
                            className={`px-2.5 py-1 rounded border font-medium ${
                              isSelf
                                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200'
                            }`}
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
