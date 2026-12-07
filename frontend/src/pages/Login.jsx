import { useState } from 'react'
import { login } from '../services/api.js'

export default function Login({ onLogin }) {
  const [maNV, setMaNV] = useState('')
  const [matKhau, setMatKhau] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)
    try {
      const user = await login(maNV, matKhau)
      onLogin(user)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-white border border-slate-200 rounded-lg p-5 space-y-3" noValidate>
        <h1 className="text-base font-semibold text-slate-900">Đăng nhập — QL Thiết Bị H3</h1>
        <input
          type="text"
          placeholder="Mã nhân viên"
          autoComplete="username"
          value={maNV}
          onChange={(e) => setMaNV(e.target.value)}
          className="w-full border border-slate-300 rounded px-3 py-2"
        />
        <input
          type="password"
          placeholder="Mật khẩu"
          autoComplete="current-password"
          value={matKhau}
          onChange={(e) => setMatKhau(e.target.value)}
          className="w-full border border-slate-300 rounded px-3 py-2"
        />
        {error && <div className="text-xs text-rose-600">{error}</div>}
        <button type="submit" disabled={busy} className="w-full py-2 rounded bg-slate-900 text-white font-medium disabled:opacity-60">
          {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
    </div>
  )
}
