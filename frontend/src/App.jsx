import { useCallback, useEffect, useRef, useState } from 'react'
import Login from './pages/Login.jsx'
import { clearAccessToken, getAccessToken, getDashboardSummary, getMe, logout } from './services/api.js'

import LoaiThietBi from './pages/Admin/LoaiThietBi.jsx'
import QuanTriSuCo from './pages/Admin/QuanTriSuCo.jsx'
import QuanTriTaiKhoan from './pages/Admin/QuanTriTaiKhoan.jsx'
import ThoiKhoaBieu from './pages/Admin/ThoiKhoaBieu.jsx'
import TrangThietBi from './pages/Admin/TrangThietBi.jsx'

import BaoCaoSuCo from './pages/Nhanvien/BaoCaoSuCo.jsx'
import ChoMuonThietBi from './pages/Nhanvien/ChoMuonThietBi.jsx'
import DoiTraThietBi from './pages/Nhanvien/DoiTraThietBi.jsx'
import KhoTrangThietBi from './pages/Nhanvien/KhoTrangThietBi.jsx'
import LichSuDoiTra from './pages/Nhanvien/LichSuDoiTra.jsx'
import NhatKyCaTruc from './pages/Nhanvien/NhatKyCaTruc.jsx'

const STAFF_NAV = [
  { path: '/borrow', label: 'Cho mượn' },
  { path: '/exchange-return', label: 'Đổi & Trả', badge: 'activeLoansCount' },
  { path: '/inventory', label: 'Kho thiết bị' },
  { path: '/history', label: 'Lịch sử' },
  { path: '/incidents', label: 'Báo sự cố', badge: 'openIncidentsCount' },
  { path: '/logs', label: 'Nhật ký' },
]

const ADMIN_NAV = [
  { path: '/admin/categories', label: 'Loại thiết bị' },
  { path: '/admin/equipment', label: 'Trang thiết bị' },
  { path: '/admin/accounts', label: 'Tài khoản' },
  { path: '/admin/tkb', label: 'Thời khóa biểu' },
  { path: '/admin/incidents', label: 'Sự cố', badge: 'openIncidentsCount' },
]

const normPath = (p) => p.replace(/\/+$/, '') || '/'

const EMPTY_SUMMARY = {
  readyCount: 0,
  borrowedCount: 0,
  todayBorrowRequestsCount: 0,
  brokenOrMaintenanceCount: 0,
  activeLoansCount: 0,
  openIncidentsCount: 0,
}

const NOTICE_CLS = {
  error: 'bg-rose-50 text-rose-700 border-rose-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
}

export default function App() {
  const [session, setSession] = useState(null)
  const [initializing, setInitializing] = useState(() => Boolean(getAccessToken()))
  const [path, setPath] = useState(() => normPath(window.location.pathname))
  const [notice, setNotice] = useState(null)
  const [summary, setSummary] = useState(EMPTY_SUMMARY)
  const timerRef = useRef(null)

  const navItems = session?.LaAdmin ? ADMIN_NAV : STAFF_NAV
  const defaultPath = session?.LaAdmin ? '/admin/equipment' : '/borrow'
  const activePath = initializing
    ? path
    : !session
      ? '/login'
      : navItems.some((n) => n.path === path)
        ? path
        : defaultPath

  const navigate = useCallback((to, replace = false) => {
    const next = normPath(to)
    if (next !== window.location.pathname) {
      window.history[replace ? 'replaceState' : 'pushState'](null, '', next)
    }
    setPath(next)
  }, [])

  const notify = useCallback((text, type = 'success') => {
    setNotice({ text, type })
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setNotice(null), 3000)
  }, [])

  const refreshSummary = useCallback(() => {
    if (getAccessToken()) getDashboardSummary().then(setSummary).catch(() => {})
  }, [])

  useEffect(() => () => clearTimeout(timerRef.current), [])

  useEffect(() => {
    const onPop = () => setPath(normPath(window.location.pathname))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    if (!initializing && (path !== activePath || window.location.pathname !== activePath)) {
      window.history.replaceState(null, '', activePath)
    }
  }, [initializing, activePath, path])

  useEffect(() => {
    const onUnauth = () => {
      setSession(null)
      setSummary(EMPTY_SUMMARY)
      navigate('/login', true)
      notify('Phiên đăng nhập đã hết hạn.', 'warning')
    }
    window.addEventListener('qltbgd:unauthorized', onUnauth)
    return () => window.removeEventListener('qltbgd:unauthorized', onUnauth)
  }, [navigate, notify])

  useEffect(() => {
    if (!getAccessToken()) return
    let cancelled = false
    getMe()
      .then((me) => {
        if (cancelled) return
        setSession(me)
      })
      .catch(() => {
        clearAccessToken()
        if (!cancelled) setSession(null)
      })
      .finally(() => { if (!cancelled) setInitializing(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!session || !getAccessToken()) return
    let cancelled = false
    getDashboardSummary().then((data) => { if (!cancelled) setSummary(data) }).catch(() => {})
    return () => { cancelled = true }
  }, [session, activePath])

  const handleLogin = (user) => {
    setSession(user)
    navigate(user.LaAdmin ? '/admin/equipment' : '/borrow', true)
    notify(`Đã đăng nhập: ${user.Ten} (${user.MaNV}).`)
  }

  const handleLogout = async () => {
    await logout()
    setSession(null)
    setSummary(EMPTY_SUMMARY)
    navigate('/login', true)
    notify('Đã đăng xuất.', 'warning')
  }

  if (initializing) return <div className="p-6 text-center text-slate-500">Đang kiểm tra phiên đăng nhập…</div>
  if (!session) return <Login onLogin={handleLogin} />

  const views = {
    '/borrow': <ChoMuonThietBi currentStaff={session} onChanged={refreshSummary} onToast={notify} />,
    '/exchange-return': <DoiTraThietBi onChanged={refreshSummary} onToast={notify} />,
    '/inventory': <KhoTrangThietBi onToast={notify} />,
    '/history': <LichSuDoiTra onToast={notify} />,
    '/incidents': <BaoCaoSuCo onChanged={refreshSummary} onToast={notify} />,
    '/logs': <NhatKyCaTruc onToast={notify} />,
    '/admin/categories': <LoaiThietBi onChanged={refreshSummary} onToast={notify} />,
    '/admin/equipment': <TrangThietBi onChanged={refreshSummary} onToast={notify} />,
    '/admin/accounts': <QuanTriTaiKhoan currentStaffId={session.MaNV} onToast={notify} />,
    '/admin/tkb': <ThoiKhoaBieu onToast={notify} />,
    '/admin/incidents': <QuanTriSuCo onChanged={refreshSummary} onToast={notify} />,
  }

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-4">
      <header className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="font-semibold text-slate-900">QL Thiết Bị H3</div>
        <div className="flex items-center gap-3 text-xs">
          <span>{session.Ten} ({session.MaNV}) · {session.LaAdmin ? 'Quản trị' : 'Nhân viên'}</span>
          <button type="button" onClick={handleLogout} className="px-2.5 py-1 border border-slate-300 rounded hover:bg-slate-100">
            Đăng xuất
          </button>
        </div>
      </header>

      <nav className="flex flex-wrap gap-1.5">
        {navItems.map((n) => (
          <a
            key={n.path}
            href={n.path}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return
              e.preventDefault()
              navigate(n.path)
            }}
            className={`px-3 py-1.5 rounded border text-xs font-medium ${activePath === n.path ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'}`}
          >
            {n.label}
            {n.badge && summary[n.badge] > 0 && ` (${summary[n.badge]})`}
          </a>
        ))}
      </nav>

      <div className="bg-white border border-slate-200 rounded-lg px-4 py-2 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-600">
        <span>Sẵn sàng: <strong className="text-emerald-600">{summary.readyCount}</strong></span>
        <span>Đang mượn: <strong className="text-blue-600">{summary.borrowedCount}</strong></span>
        <span>Phiếu hôm nay: <strong className="text-slate-900">{summary.todayBorrowRequestsCount}</strong></span>
        <span>Hỏng / Bảo trì: <strong className="text-rose-600">{summary.brokenOrMaintenanceCount}</strong></span>
      </div>

      {notice && (
        <div className={`border rounded px-3 py-2 text-xs ${NOTICE_CLS[notice.type] || NOTICE_CLS.success}`}>
          {notice.text}
        </div>
      )}

      {views[activePath] || null}
    </div>
  )
}
