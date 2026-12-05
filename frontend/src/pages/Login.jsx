import { useRef, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { login } from '../services/api.js'

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const pwdInputRef = useRef(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSubmitting) return

    const trimmed = username.trim()
    if (!trimmed || !password) {
      setError('Vui lòng nhập đầy đủ mã nhân viên và mật khẩu.')
      return
    }

    setError('')
    setIsSubmitting(true)

    try {
      const apiUser = await login(trimmed, password)
      onLogin({
        MaNV: apiUser.MaNV,
        Ten: apiUser.Ten,
        ChucVu: apiUser.ChucVu,
        SDT: apiUser.SDT,
        LaAdmin: Boolean(apiUser.LaAdmin),
      })
    } catch (err) {
      setError(err.message || 'Mã nhân viên hoặc mật khẩu không chính xác.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-navy-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-navy-900 px-6 py-6 text-white flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center shrink-0 shadow-md">
            <Icon name="monitor-speaker" className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight">Quản Lý Thiết Bị H3</h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
          <div>
            <label
              htmlFor="login-username"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Mã nhân viên
            </label>
            <div className="relative">
              <Icon
                name="user"
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              />
              <input
                id="login-username"
                type="text"
                placeholder="Nhập mã nhân viên (VD: NV001)"
                autoComplete="username"
                disabled={isSubmitting}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value)
                  if (error) setError('')
                }}
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Mật khẩu
            </label>
            <div className="relative">
              <Icon
                name="lock"
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              />
              <input
                ref={pwdInputRef}
                id="login-password"
                type={showPwd ? 'text' : 'password'}
                placeholder="Nhập mật khẩu"
                autoComplete="current-password"
                disabled={isSubmitting}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (error) setError('')
                }}
                className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                aria-label="Hiện/ẩn mật khẩu"
              >
                <Icon name={showPwd ? 'eye-off' : 'eye'} className="w-4 h-4" />
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 text-xs font-medium"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition-colors flex items-center justify-center gap-2"
          >
            <Icon name="log-in" className="w-4 h-4" />
            {isSubmitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    </div>
  )
}
