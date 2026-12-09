import { useEffect, useState } from 'react'
import { createAccount, deleteAccount, getAccounts, resetAccountPassword, updateAccountRole } from '../../services/api.js'

const INIT = { maNV: '', ten: '', chucVu: '', sdt: '', matKhau: '123456', laAdmin: false }
const INPUT = 'border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white'

export default function QuanTriTaiKhoan({ currentStaffId, onToast }) {
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [form, setForm] = useState(INIT)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    getAccounts()
      .then((data) => { if (!cancelled) setAccounts(data) })
      .catch((err) => { if (!cancelled) onToast?.(err.message, 'error') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [reloadKey, onToast])

  const setField = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      const created = await createAccount(form)
      setForm(INIT)
      setReloadKey((k) => k + 1)
      onToast?.(`Đã tạo tài khoản ${created.MaNV}.`)
    } catch (err) {
      onToast?.(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const runAction = async (fn, type = 'success') => {
    try {
      const res = await fn()
      setReloadKey((k) => k + 1)
      onToast?.(res.message || `Đã cập nhật quyền ${res.MaNV}.`, type)
    } catch (err) {
      onToast?.(err.message, 'error')
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-6 gap-2" noValidate>
        <input type="text" placeholder="Mã NV" value={form.maNV} onChange={setField('maNV')} className={INPUT} />
        <input type="text" placeholder="Họ và tên" value={form.ten} onChange={setField('ten')} className={INPUT} />

        <select value={form.chucVu} onChange={(e) => {const chucVu = e.target.value;setForm((f) => ({...f,chucVu,laAdmin: chucVu === 'Tổ trưởng',}));}}className={INPUT}>
    <option value="Nhân viên">Nhân viên</option>
    <option value="Tổ trưởng">Tổ trưởng</option>
  </select>



        <input type="text" placeholder="SĐT" value={form.sdt} onChange={setField('sdt')} className={INPUT} />
        <input type="text" placeholder="Mật khẩu" value={form.matKhau} onChange={setField('matKhau')} className={INPUT} />
        {/* <select value={form.laAdmin ? '1' : '0'} onChange={(e) => setForm((f) => ({ ...f, laAdmin: e.target.value === '1' }))} className={INPUT}>
          <option value="0">Nhân viên trực</option>
          <option value="1">Quản trị viên</option>
        </select> */}
        <div className="sm:col-span-6 flex justify-end">
          <button type="submit" disabled={busy} className="px-3 py-1.5 rounded bg-slate-900 text-white text-xs font-medium disabled:opacity-60">
            {busy ? 'Đang tạo…' : 'Tạo tài khoản'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-2.5">Mã NV</th>
              <th className="p-2.5">Họ tên</th>
              <th className="p-2.5">Chức vụ</th>
              <th className="p-2.5">SĐT</th>
              <th className="p-2.5">Quyền</th>
              <th className="p-2.5 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="p-4 text-center text-slate-400">Đang tải…</td></tr>
            ) : accounts.length === 0 ? (
              <tr><td colSpan={6} className="p-4 text-center text-slate-400">Chưa có dữ liệu.</td></tr>
            ) : (
              accounts.map((acc) => {
                const isSelf = currentStaffId?.toUpperCase() === acc.MaNV.toUpperCase()
                return (
                  <tr key={acc.MaNV}>
                    <td className="p-2.5 font-mono font-medium">{acc.MaNV}{isSelf ? ' (Bạn)' : ''}</td>
                    <td className="p-2.5">{acc.Ten}</td>
                    <td className="p-2.5">{acc.ChucVu}</td>
                    <td className="p-2.5">{acc.SDT || '--'}</td>
                    <td className="p-2.5">{acc.LaAdmin ? 'Quản trị' : 'Nhân viên'}</td>
                    <td className="p-2.5 text-right space-x-1">
                      <button type="button" onClick={() => runAction(() => updateAccountRole(acc.MaNV, { laAdmin: !acc.LaAdmin }))} className="px-2 py-1 rounded border border-slate-300 hover:bg-slate-50">
                        {acc.LaAdmin ? 'Hạ quyền' : 'Cấp quản trị'}
                      </button>
                      <button type="button" onClick={() => runAction(() => resetAccountPassword(acc.MaNV), 'warning')} className="px-2 py-1 rounded border border-slate-300 hover:bg-slate-50">
                        Đặt lại MK
                      </button>
                      <button type="button" onClick={() => runAction(() => deleteAccount(acc.MaNV), 'warning')} className="px-2 py-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50">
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
  )
}
