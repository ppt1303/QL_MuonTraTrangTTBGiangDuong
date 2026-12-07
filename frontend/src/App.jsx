import { useCallback, useEffect, useState } from 'react'
import Icon from './components/Icon.jsx'
import Login from './pages/Login.jsx'
import { formatStaffLabel, nowFormatted } from './utils/display.js'
import {
  clearAccessToken,
  getAccessToken,
  getDashboardSummary,
  getMe,
  logout as apiLogout,
} from './services/api.js'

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

const VIEW_TITLES = {
  borrow: 'Cho mượn trang thiết bị',
  'exchange-return': 'Đổi & Trả thiết bị',
  inventory: 'Kho trang thiết bị',
  history: 'Lịch sử đổi/trả',
  incidents: 'Báo cáo sự cố',
  logs: 'Nhật ký ca trực',
  'admin-categories': 'Loại thiết bị',
  'admin-equipment': 'Trang thiết bị',
  'admin-accounts': 'Quản trị tài khoản',
  'admin-tkb': 'Thời khóa biểu',
  'admin-incidents': 'Quản trị sự cố',
}

const EMPTY_SUMMARY = {
  readyCount: 0,
  borrowedCount: 0,
  todayBorrowRequestsCount: 0,
  brokenOrMaintenanceCount: 0,
  activeLoansCount: 0,
  openIncidentsCount: 0,
}

export default function App() {
  const [session, setSession] = useState(null)
  const [initializing, setInitializing] = useState(() => Boolean(getAccessToken()))
  const [currentView, setCurrentView] = useState('borrow')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [clockText, setClockText] = useState(() => nowFormatted())
  const [toasts, setToasts] = useState([])
  const [summary, setSummary] = useState(EMPTY_SUMMARY)

  const showToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3200)
  }, [])

  const refreshSummary = useCallback(async () => {
    if (!getAccessToken()) return
    try {
      const data = await getDashboardSummary()
      setSummary(data)
    } catch {
      // Handled by global unauthorized listener if 401
    }
  }, [])

  useEffect(() => {
    const id = setInterval(() => {
      setClockText(nowFormatted())
    }, 30000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const onUnauthorized = () => {
      setSession(null)
      setSummary(EMPTY_SUMMARY)
      showToast('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.', 'warning')
    }
    window.addEventListener('qltbgd:unauthorized', onUnauthorized)
    return () => window.removeEventListener('qltbgd:unauthorized', onUnauthorized)
  }, [showToast])

  useEffect(() => {
    const token = getAccessToken()
    if (!token) return
    let cancelled = false
    getMe()
      .then((me) => {
        if (cancelled) return
        setSession(me)
        setCurrentView(me.LaAdmin ? 'admin-equipment' : 'borrow')
      })
      .catch(() => {
        clearAccessToken()
        if (!cancelled) setSession(null)
      })
      .finally(() => {
        if (!cancelled) setInitializing(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!session || !getAccessToken()) return
    let cancelled = false
    getDashboardSummary()
      .then((data) => {
        if (!cancelled) setSummary(data)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [session, currentView])

  const handleLogin = (authInfo) => {
    setSession(authInfo)
    setCurrentView(authInfo.LaAdmin ? 'admin-equipment' : 'borrow')
    setMobileMenuOpen(false)
    showToast(`Đăng nhập thành công: ${formatStaffLabel(authInfo.Ten, authInfo.MaNV)}.`)
  }

  const handleLogout = async () => {
    if (!session) return
    const prevName = formatStaffLabel(session.Ten, session.MaNV)
    await apiLogout()
    setSession(null)
    setSummary(EMPTY_SUMMARY)
    setMobileMenuOpen(false)
    showToast(`Đã đăng xuất tài khoản ${prevName}.`, 'warning')
  }

  const switchView = (viewName) => {
    setCurrentView(viewName)
    setMobileMenuOpen(false)
  }

  const renderToastContainer = () => (
    <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
      {toasts.map((t) => {
        const colors =
          t.type === 'error'
            ? 'bg-rose-600 text-white'
            : t.type === 'warning'
            ? 'bg-amber-600 text-white'
            : 'bg-navy-900 text-white'
        return (
          <div
            key={t.id}
            className={`${colors} px-4 py-3 rounded-lg shadow-lg text-xs font-medium flex items-center gap-2 transition-opacity duration-300`}
          >
            {t.message}
          </div>
        )
      })}
    </div>
  )

  if (initializing) {
    return (
      <div className="min-h-screen bg-navy-950 flex items-center justify-center text-slate-300 text-sm">
        Đang kiểm tra phiên đăng nhập…
      </div>
    )
  }

  if (!session) {
    return (
      <>
        <Login onLogin={handleLogin} />
        {renderToastContainer()}
      </>
    )
  }

  const isAdmin = Boolean(session.LaAdmin)
  const staffDisplayName = session.Ten || session.MaNV
  const initials =
    staffDisplayName
      .trim()
      .split(/\s+/)
      .slice(-2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'NV'

  const navBtnClass = (view) =>
    `w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
      currentView === view
        ? 'bg-blue-600 text-white'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`

  const renderActiveView = () => {
    switch (currentView) {
      case 'borrow':
        return (
          <ChoMuonThietBi
            currentStaff={session}
            onChanged={refreshSummary}
            onToast={showToast}
          />
        )
      case 'exchange-return':
        return (
          <DoiTraThietBi
            onChanged={refreshSummary}
            onToast={showToast}
          />
        )
      case 'inventory':
        return <KhoTrangThietBi onToast={showToast} />
      case 'history':
        return <LichSuDoiTra onToast={showToast} />
      case 'incidents':
        return (
          <BaoCaoSuCo
            onChanged={refreshSummary}
            onToast={showToast}
          />
        )
      case 'logs':
        return <NhatKyCaTruc onToast={showToast} />
      case 'admin-categories':
        return (
          <LoaiThietBi
            onChanged={refreshSummary}
            onToast={showToast}
          />
        )
      case 'admin-equipment':
        return (
          <TrangThietBi
            onChanged={refreshSummary}
            onToast={showToast}
          />
        )
      case 'admin-accounts':
        return (
          <QuanTriTaiKhoan
            currentStaffId={session.MaNV}
            onToast={showToast}
          />
        )
      case 'admin-tkb':
        return <ThoiKhoaBieu onToast={showToast} />
      case 'admin-incidents':
        return (
          <QuanTriSuCo
            onChanged={refreshSummary}
            onToast={showToast}
          />
        )
      default:
        return null
    }
  }

  return (
    <div className="min-h-screen flex">
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-navy-900 text-slate-200 flex flex-col shrink-0 transition-transform duration-200 border-r border-slate-800 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center shrink-0 shadow-sm">
              <Icon name="monitor-speaker" className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white leading-tight truncate">
                QL Thiết Bị
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Đóng menu"
          >
            <Icon name="x" className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto custom-scroll" aria-label="Điều hướng chính">
          {!isAdmin ? (
            <>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => switchView('borrow')}
                  className={navBtnClass('borrow')}
                >
                  <Icon name="clipboard-plus" className="w-4 h-4 shrink-0" />
                  <span className="truncate">Cho mượn thiết bị</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchView('exchange-return')}
                  className={navBtnClass('exchange-return')}
                >
                  <Icon name="repeat" className="w-4 h-4 shrink-0" />
                  <span className="truncate">Đổi &amp; Trả thiết bị</span>
                  {summary.activeLoansCount > 0 && (
                    <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 shrink-0">
                      {summary.activeLoansCount}
                    </span>
                  )}
                </button>
              </div>

              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => switchView('inventory')}
                  className={navBtnClass('inventory')}
                >
                  <Icon name="package" className="w-4 h-4 shrink-0" />
                  <span className="truncate">Kho trang thiết bị</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchView('history')}
                  className={navBtnClass('history')}
                >
                  <Icon name="history" className="w-4 h-4 shrink-0" />
                  <span className="truncate">Lịch sử đổi/trả</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchView('incidents')}
                  className={navBtnClass('incidents')}
                >
                  <Icon name="alert-triangle" className="w-4 h-4 shrink-0" />
                  <span className="truncate">Báo cáo sự cố</span>
                  {summary.openIncidentsCount > 0 && (
                    <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 shrink-0">
                      {summary.openIncidentsCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => switchView('logs')}
                  className={navBtnClass('logs')}
                >
                  <Icon name="book-open" className="w-4 h-4 shrink-0" />
                  <span className="truncate">Nhật ký ca trực</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => switchView('admin-categories')}
                className={navBtnClass('admin-categories')}
              >
                <Icon name="tags" className="w-4 h-4 shrink-0" />
                <span className="truncate">Loại thiết bị</span>
              </button>
              <button
                type="button"
                onClick={() => switchView('admin-equipment')}
                className={navBtnClass('admin-equipment')}
              >
                <Icon name="folder-plus" className="w-4 h-4 shrink-0" />
                <span className="truncate">Trang thiết bị</span>
              </button>
              <button
                type="button"
                onClick={() => switchView('admin-accounts')}
                className={navBtnClass('admin-accounts')}
              >
                <Icon name="users-round" className="w-4 h-4 shrink-0" />
                <span className="truncate">Quản trị tài khoản</span>
              </button>
              <button
                type="button"
                onClick={() => switchView('admin-tkb')}
                className={navBtnClass('admin-tkb')}
              >
                <Icon name="calendar-days" className="w-4 h-4 shrink-0" />
                <span className="truncate">Thời khóa biểu</span>
              </button>
              <button
                type="button"
                onClick={() => switchView('admin-incidents')}
                className={navBtnClass('admin-incidents')}
              >
                <Icon name="shield-alert" className="w-4 h-4 shrink-0" />
                <span className="truncate">Quản trị sự cố</span>
                {summary.openIncidentsCount > 0 && (
                  <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 shrink-0">
                    {summary.openIncidentsCount}
                  </span>
                )}
              </button>
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-slate-800 bg-navy-950/70 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-blue-600/25 border border-blue-400/40 text-blue-200 text-xs font-bold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">{staffDisplayName}</div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[11px] font-mono text-slate-400">{session.MaNV}</span>
                {isAdmin ? (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                    Quản trị
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-200">
                    Nhân viên
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-rose-600/90 text-slate-200 hover:text-white text-xs font-medium transition-colors"
          >
            <Icon name="log-out" className="w-3.5 h-3.5" />
            Đăng xuất
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Mở menu"
            >
              <Icon name="menu" className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
              {VIEW_TITLES[currentView] || VIEW_TITLES.borrow}
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-xs font-medium">
              <Icon name="clock" className="w-3.5 h-3.5 text-slate-500" />
              <span>{clockText}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-6">
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4" aria-label="Thống kê nhanh">
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Thiết bị sẵn sàng</div>
                <div className="text-2xl font-bold text-emerald-600 mt-1">{summary.readyCount}</div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Icon name="check-circle-2" className="w-5 h-5" />
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Đang được mượn</div>
                <div className="text-2xl font-bold text-blue-600 mt-1">{summary.borrowedCount}</div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Icon name="arrow-up-right" className="w-5 h-5" />
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Phiếu mượn hôm nay</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {summary.todayBorrowRequestsCount}
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                <Icon name="file-text" className="w-5 h-5" />
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Hỏng / Bảo trì</div>
                <div className="text-2xl font-bold text-rose-600 mt-1">
                  {summary.brokenOrMaintenanceCount}
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                <Icon name="wrench" className="w-5 h-5" />
              </div>
            </div>
          </section>

          {renderActiveView()}
        </main>
      </div>

      {renderToastContainer()}
    </div>
  )
}
