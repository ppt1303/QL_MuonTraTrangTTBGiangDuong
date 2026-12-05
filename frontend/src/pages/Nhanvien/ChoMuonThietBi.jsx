import { useCallback, useEffect, useRef, useState } from 'react'
import Icon from '../../components/Icon.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import {
  formatIsoDate,
  formatStaffLabel,
  getLoaiName,
  todayIsoDate,
} from '../../data/initialData.js'
import {
  createBorrowRequest,
  getCategories,
  getClasses,
  getEquipment,
  getRooms,
  getStudentByCode,
  matchTkb,
} from '../../services/api.js'

export default function ChoMuonThietBi({ currentStaff, onChanged, onToast }) {
  const [lop, setLop] = useState([])
  const [phong, setPhong] = useState([])
  const [loai, setLoai] = useState([])
  const [thietBi, setThietBi] = useState([])
  const [loadingDevices, setLoadingDevices] = useState(true)

  const [maHV, setMaHV] = useState('')
  const [tenHV, setTenHV] = useState('')
  const [maLop, setMaLop] = useState('')
  const [donVi, setDonVi] = useState('')
  const [sdt, setSdt] = useState('')
  const [maPhong, setMaPhong] = useState('')
  const [reqNote, setReqNote] = useState('')
  const [matchedHV, setMatchedHV] = useState(null)
  const [checkingHV, setCheckingHV] = useState(false)
  const [tkbInfo, setTkbInfo] = useState({ matched: false, exactMatches: [], classSchedules: [] })

  const [cart, setCart] = useState([])
  const [quickEquip, setQuickEquip] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('ALL')
  const [equipSearch, setEquipSearch] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const autoRoomFilledForClassRef = useRef('')

  const notify = useCallback(
    (msg, type = 'success') => {
      if (onToast) onToast(msg, type)
    },
    [onToast]
  )

  useEffect(() => {
    let cancelled = false
    Promise.all([getCategories(), getClasses(), getRooms(), getEquipment()])
      .then(([cats, classes, rooms, devices]) => {
        if (cancelled) return
        setLoai(cats)
        setLop(classes)
        setPhong(rooms)
        setThietBi(devices)
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'Không thể tải danh mục trang thiết bị.', 'error')
      })
      .finally(() => {
        if (!cancelled) setLoadingDevices(false)
      })
    return () => {
      cancelled = true
    }
  }, [notify])

  const handleMaHVInput = (val) => {
    setMaHV(val)
    if (!val.trim()) {
      if (matchedHV) {
        setTenHV('')
        setMaLop('')
        setDonVi('')
        setSdt('')
        setMaPhong('')
        setTkbInfo({ matched: false, exactMatches: [], classSchedules: [] })
        autoRoomFilledForClassRef.current = ''
      }
      setMatchedHV(null)
      setCheckingHV(false)
    }
  }

  const handleLopSelect = (val) => {
    setMaLop(val)
    if (!val) {
      setTkbInfo({ matched: false, exactMatches: [], classSchedules: [] })
      autoRoomFilledForClassRef.current = ''
    }
  }

  // Debounced student lookup by MaHV
  useEffect(() => {
    const code = maHV.trim().toUpperCase()
    if (!code) return

    let cancelled = false
    const timer = setTimeout(async () => {
      setCheckingHV(true)
      try {
        const hv = await getStudentByCode(code)
        if (cancelled) return
        setMatchedHV(hv)
        setTenHV(hv.Ten || '')
        setMaLop(hv.MaLop || '')
        setDonVi(hv.DonVi || '')
        setSdt(hv.SDT || '')
      } catch (err) {
        if (cancelled) return
        if (err.status === 404) {
          setMatchedHV((prev) => {
            if (prev) {
              setTenHV('')
              setMaLop('')
              setDonVi('')
              setSdt('')
              setMaPhong('')
              setTkbInfo({ matched: false, exactMatches: [], classSchedules: [] })
              autoRoomFilledForClassRef.current = ''
            }
            return null
          })
        }
      } finally {
        if (!cancelled) setCheckingHV(false)
      }
    }, 300)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [maHV])

  // Live TKB check when maLop or maPhong changes
  useEffect(() => {
    if (!maLop) return

    let cancelled = false
    matchTkb({ maLop, maPhong, ngay: todayIsoDate() })
      .then((res) => {
        if (cancelled) return
        setTkbInfo(res)
        if (
          !maPhong &&
          res.classSchedules?.length > 0 &&
          autoRoomFilledForClassRef.current !== maLop
        ) {
          autoRoomFilledForClassRef.current = maLop
          setMaPhong(res.classSchedules[0].MaPhong)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTkbInfo({ matched: false, exactMatches: [], classSchedules: [] })
        }
      })

    return () => {
      cancelled = true
    }
  }, [maLop, maPhong])

  const resetForm = () => {
    setMaHV('')
    setTenHV('')
    setMaLop('')
    setDonVi('')
    setSdt('')
    setMaPhong('')
    setReqNote('')
    setMatchedHV(null)
    setCart([])
    setQuickEquip('')
    autoRoomFilledForClassRef.current = ''
  }

  const handleQuickAdd = () => {
    if (!quickEquip) {
      notify('Vui lòng chọn một thiết bị sẵn sàng từ danh sách.', 'warning')
      return
    }
    if (!cart.some((c) => c.MaTB === quickEquip)) {
      setCart((prev) => [...prev, { MaTB: quickEquip, GhiChu: '' }])
    }
    setQuickEquip('')
  }

  const toggleEquipInCart = (maTB) => {
    setCart((prev) =>
      prev.some((c) => c.MaTB === maTB)
        ? prev.filter((c) => c.MaTB !== maTB)
        : [...prev, { MaTB: maTB, GhiChu: '' }]
    )
  }

  const updateCartNote = (maTB, note) => {
    setCart((prev) => prev.map((c) => (c.MaTB === maTB ? { ...c, GhiChu: note } : c)))
  }

  const handleSubmitBorrow = async () => {
    if (isSubmitting) return

    const cleanMaHV = maHV.trim().toUpperCase()
    const cleanTenHV = tenHV.trim()
    const cleanDonVi = donVi.trim()
    const cleanSdt = sdt.trim()

    if (!cleanMaHV || !cleanTenHV || !maLop || (!matchedHV && (!cleanDonVi || !cleanSdt))) {
      notify('Học viên mới cần nhập đầy đủ Mã HV, Họ tên, Lớp, Đơn vị và Số điện thoại.', 'error')
      return
    }
    if (!maPhong) {
      notify('Vui lòng chọn phòng học sử dụng thiết bị.', 'error')
      return
    }
    if (!cart.length) {
      notify('Vui lòng chọn ít nhất 1 thiết bị sẵn sàng vào phiếu.', 'error')
      return
    }

    setIsSubmitting(true)
    try {
      const res = await createBorrowRequest({
        maHV: cleanMaHV,
        ten: cleanTenHV,
        maLop,
        donVi: cleanDonVi,
        sdt: cleanSdt,
        maPhong,
        ghiChu: reqNote.trim(),
        thietBi: cart.map((c) => ({ maTB: c.MaTB, ghiChu: c.GhiChu })),
      })

      resetForm()
      const devices = await getEquipment()
      setThietBi(devices)
      if (onChanged) onChanged()
      notify(
        res.message ||
          `Đã tạo phiếu ${res.MaYC} cho ${cleanTenHV} (${maPhong}) với ${res.soThietBi} thiết bị.`
      )
    } catch (err) {
      notify(err.message || 'Không thể tạo phiếu mượn.', 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const isReadonlyStudent = Boolean(matchedHV)
  const studentLoanCount = matchedHV?.soLuotDaMuon || 0
  const studentActiveItems = matchedHV?.thietBiDangGiu || []
  const latestLoan = matchedHV?.lanMuonGanNhat || null

  const availableQuickDevices = thietBi.filter(
    (tb) => tb.TrangThai === 'Sẵn sàng' && !cart.some((c) => c.MaTB === tb.MaTB)
  )

  const filteredDevices = thietBi.filter((tb) => {
    const matchCat = selectedCategory === 'ALL' || tb.MaLoai === selectedCategory
    const q = equipSearch.trim().toLowerCase()
    const matchQ = !q || tb.MaTB.toLowerCase().includes(q) || tb.TenTB.toLowerCase().includes(q)
    return matchCat && matchQ
  })

  const renderTkbStatus = () => {
    if (!maLop && !maPhong) {
      return (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500 flex items-center gap-2 min-h-[34px]">
          <Icon name="info" className="w-3.5 h-3.5 shrink-0" />
          <span>Chưa đối chiếu</span>
        </div>
      )
    }

    const matchesForClass = tkbInfo.classSchedules || []
    const exactMatch = tkbInfo.exactMatches || []

    if (maLop && maPhong && exactMatch.length > 0) {
      const details = exactMatch
        .map((m) => `${m.TenMon} (${m.GioHoc}, ${m.Buoi} ${formatIsoDate(m.Ngay)})`)
        .join(' · ')
      return (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 font-medium flex items-start gap-2 min-h-[34px]">
          <Icon name="calendar-check" className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Khớp TKB ({maPhong}): {details}
          </span>
        </div>
      )
    }
    if (maLop && maPhong) {
      const hint = matchesForClass.length
        ? `Lịch lớp ${maLop} ở phòng ${matchesForClass[0].MaPhong} (${matchesForClass[0].GioHoc} ${formatIsoDate(matchesForClass[0].Ngay)} — ${matchesForClass[0].TenMon}).`
        : `Lớp ${maLop} chưa có lịch trong TKB.`
      return (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 font-medium flex items-start gap-2 min-h-[34px]">
          <Icon name="alert-circle" className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>Không khớp TKB: {hint}</span>
        </div>
      )
    }
    if (maLop) {
      const hint = matchesForClass.length
        ? `Gợi ý TKB: Phòng ${matchesForClass[0].MaPhong} · ${matchesForClass[0].GioHoc} (${formatIsoDate(matchesForClass[0].Ngay)}) — ${matchesForClass[0].TenMon}.`
        : `Lớp ${maLop} chưa có lịch trên TKB.`
      return (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700 font-medium flex items-start gap-2 min-h-[34px]">
          <Icon name="calendar" className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{hint}</span>
        </div>
      )
    }
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 flex items-center gap-2 min-h-[34px]">
        <Icon name="info" className="w-3.5 h-3.5 shrink-0" />
        <span>Đã chọn phòng {maPhong}. Hãy chọn lớp để đối chiếu TKB.</span>
      </div>
    )
  }

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
              <div className="text-sm font-semibold text-slate-900">Lập phiếu mượn thiết bị</div>
            </div>

            <div className="p-5 space-y-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 inline-flex items-center gap-1.5 whitespace-nowrap">
                    <Icon name="user-round" className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Thông tin học viên</span>
                  </h2>
                  {checkingHV ? (
                    <span className="text-[11px] font-medium text-slate-500">
                      Đang tra cứu hồ sơ…
                    </span>
                  ) : matchedHV ? (
                    <span className="text-[11px] font-semibold text-emerald-600">
                      {studentLoanCount > 0
                        ? `Mượn lần ${studentLoanCount + 1} · Tự động điền`
                        : `Đã có hồ sơ (${matchedHV.MaLop})`}
                    </span>
                  ) : maHV.trim() ? (
                    <span className="text-[11px] font-medium text-blue-600">
                      Học viên mới — nhập đầy đủ thông tin
                    </span>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-4">
                    <label htmlFor="input-mahv" className="block text-xs font-medium text-slate-700 mb-1">
                      Mã học viên <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="input-mahv"
                      type="text"
                      placeholder="Nhập mã HV (VD: HV001)"
                      autoComplete="off"
                      value={maHV}
                      onChange={(e) => handleMaHVInput(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="sm:col-span-8">
                    <label htmlFor="input-tenhv" className="block text-xs font-medium text-slate-700 mb-1">
                      Họ và tên học viên <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="input-tenhv"
                      type="text"
                      placeholder="Họ và tên"
                      readOnly={isReadonlyStudent}
                      value={tenHV}
                      onChange={(e) => setTenHV(e.target.value)}
                      className={`w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        isReadonlyStudent ? 'bg-slate-100 text-slate-600' : ''
                      }`}
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label htmlFor="select-malop" className="block text-xs font-medium text-slate-700 mb-1">
                      Lớp <span className="text-rose-500">*</span>
                    </label>
                    <select
                      id="select-malop"
                      disabled={isReadonlyStudent}
                      value={maLop}
                      onChange={(e) => handleLopSelect(e.target.value)}
                      className={`w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        isReadonlyStudent ? 'bg-slate-100 text-slate-600' : 'bg-white'
                      }`}
                    >
                      <option value="">-- Chọn lớp --</option>
                      {lop.map((l) => (
                        <option key={l.MaLop} value={l.MaLop}>
                          {l.MaLop} — {l.TenLop}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-4">
                    <label htmlFor="input-donvi" className="block text-xs font-medium text-slate-700 mb-1">
                      Đơn vị <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="input-donvi"
                      type="text"
                      placeholder="Đơn vị"
                      readOnly={isReadonlyStudent}
                      value={donVi}
                      onChange={(e) => setDonVi(e.target.value)}
                      className={`w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        isReadonlyStudent ? 'bg-slate-100 text-slate-600' : ''
                      }`}
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label htmlFor="input-sdt" className="block text-xs font-medium text-slate-700 mb-1">
                      Số điện thoại <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="input-sdt"
                      type="text"
                      placeholder="Số điện thoại"
                      readOnly={isReadonlyStudent}
                      value={sdt}
                      onChange={(e) => setSdt(e.target.value)}
                      className={`w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        isReadonlyStudent ? 'bg-slate-100 text-slate-600' : ''
                      }`}
                    />
                  </div>
                </div>

                {matchedHV && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-emerald-800 flex items-center gap-1.5">
                        <Icon name="user-check" className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {studentLoanCount > 0
                            ? `Học viên đã từng mượn (${studentLoanCount} lượt) — Thông tin đã được tự động điền`
                            : `Đã có hồ sơ học viên (${matchedHV.MaLop}) — Thông tin đã được tự động điền`}
                        </span>
                      </span>
                      {studentActiveItems.length > 0 ? (
                        <span className="text-[11px] font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                          Đang giữ {studentActiveItems.length} thiết bị:{' '}
                          {studentActiveItems.map((i) => i.MaTB).join(', ')}
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-emerald-700">
                          Không có thiết bị chưa trả
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-emerald-700">
                      {latestLoan
                        ? `Lần mượn gần nhất: ${latestLoan.MaYC} · Phòng ${latestLoan.MaPhong} · ${latestLoan.TGMuon}`
                        : `Lớp ${matchedHV.MaLop} · ${matchedHV.DonVi} · SĐT: ${matchedHV.SDT || '--'}`}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Icon name="door-open" className="w-3.5 h-3.5 text-blue-600" />
                  Phòng học
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                  <div className="sm:col-span-5">
                    <label htmlFor="select-room" className="block text-xs font-medium text-slate-700 mb-1">
                      Phòng học <span className="text-rose-500">*</span>
                    </label>
                    <select
                      id="select-room"
                      value={maPhong}
                      onChange={(e) => setMaPhong(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">-- Chọn phòng học --</option>
                      {phong.map((p) => (
                        <option key={p.MaPhong} value={p.MaPhong}>
                          {p.MaPhong}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-7">
                    <span className="block text-xs font-medium text-slate-700 mb-1">Đối chiếu TKB</span>
                    {renderTkbStatus()}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <Icon name="cpu" className="w-3.5 h-3.5 text-blue-600" />
                    Thiết bị mượn (<span className="text-blue-600">{cart.length}</span>)
                  </h2>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCart([])}
                      className="text-xs text-rose-600 hover:underline font-medium"
                    >
                      Bỏ chọn tất cả
                    </button>
                  )}
                </div>

                <div className="flex gap-2">
                  <select
                    value={quickEquip}
                    onChange={(e) => setQuickEquip(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">
                      -- Chọn thiết bị sẵn sàng ({availableQuickDevices.length}) --
                    </option>
                    {availableQuickDevices.map((tb) => (
                      <option key={tb.MaTB} value={tb.MaTB}>
                        {tb.MaTB} — {tb.TenTB} ({getLoaiName(loai, tb.MaLoai, tb.TenLoai)})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleQuickAdd}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shrink-0 transition-colors"
                  >
                    <Icon name="plus" className="w-3.5 h-3.5" />
                    Thêm
                  </button>
                </div>

                <div className="space-y-2 max-h-52 overflow-y-auto custom-scroll">
                  {cart.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">
                      Chưa có thiết bị
                    </div>
                  ) : (
                    cart.map((item) => {
                      const tb = thietBi.find((t) => t.MaTB === item.MaTB)
                      return (
                        <div
                          key={item.MaTB}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 flex flex-col sm:flex-row sm:items-center gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[11px] font-bold text-blue-700">
                                {item.MaTB}
                              </span>
                              <span className="text-xs font-medium text-slate-800 truncate">
                                {tb ? tb.TenTB : ''}
                              </span>
                            </div>
                            <input
                              type="text"
                              value={item.GhiChu}
                              onChange={(e) => updateCartNote(item.MaTB, e.target.value)}
                              placeholder="Ghi chú riêng (VD: Kèm 2 pin AA)..."
                              className="mt-1.5 w-full rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleEquipInCart(item.MaTB)}
                            className="self-end sm:self-center p-1.5 text-slate-400 hover:text-rose-600 shrink-0"
                            aria-label="Xóa thiết bị"
                          >
                            <Icon name="trash-2" className="w-4 h-4" />
                          </button>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-8">
                    <label htmlFor="input-req-note" className="block text-xs font-medium text-slate-700 mb-1">
                      Ghi chú phiếu mượn
                    </label>
                    <input
                      id="input-req-note"
                      type="text"
                      placeholder="Ghi chú..."
                      value={reqNote}
                      onChange={(e) => setReqNote(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="sm:col-span-4 text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                    <span className="text-slate-500 block text-[11px]">Cán bộ cho mượn</span>
                    <span className="font-semibold text-slate-900 truncate block">
                      {formatStaffLabel(currentStaff?.Ten, currentStaff?.MaNV)}
                    </span>
                  </div>
                </div>

                <div className="pt-1 flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSubmitBorrow}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors"
                  >
                    <Icon name="check" className="w-4 h-4" />
                    {isSubmitting ? 'Đang lưu phiếu…' : 'Cho mượn'}
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={resetForm}
                    className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors"
                  >
                    Làm mới
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 space-y-2.5 bg-slate-50/70">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Tủ thiết bị giảng đường</h2>
              </div>
              <div className="relative">
                <Icon
                  name="search"
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                />
                <input
                  type="text"
                  placeholder="Tìm thiết bị..."
                  value={equipSearch}
                  onChange={(e) => setEquipSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="px-4 pt-3 pb-2 flex flex-wrap gap-1.5">
              {[{ MaLoai: 'ALL', TenLoai: 'Tất cả' }, ...loai].map((c) => {
                const active = selectedCategory === c.MaLoai
                return (
                  <button
                    key={c.MaLoai}
                    type="button"
                    onClick={() => setSelectedCategory(c.MaLoai)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                      active
                        ? 'bg-navy-900 text-white border-navy-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {c.TenLoai}
                  </button>
                )
              })}
            </div>

            <div className="p-4 pt-2 space-y-2.5 max-h-[520px] overflow-y-auto custom-scroll">
              {loadingDevices ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Đang tải danh sách thiết bị…
                </div>
              ) : filteredDevices.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Không tìm thấy thiết bị phù hợp.
                </div>
              ) : (
                filteredDevices.map((tb) => {
                  const inCart = cart.some((c) => c.MaTB === tb.MaTB)
                  const isReady = tb.TrangThai === 'Sẵn sàng'
                  const borderCls = inCart
                    ? 'border-blue-500 bg-blue-50/50 ring-1 ring-blue-500'
                    : isReady
                    ? 'border-slate-200 bg-white hover:border-blue-300'
                    : 'border-slate-200 bg-slate-50/70 opacity-75'

                  return (
                    <div
                      key={tb.MaTB}
                      className={`rounded-lg border p-3 transition-all flex items-center justify-between gap-3 ${borderCls}`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                            {tb.MaTB}
                          </span>
                          <StatusBadge status={tb.TrangThai} />
                        </div>
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {tb.TenTB}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {tb.TinhTrang || 'Bình thường'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!isReady && !inCart}
                        onClick={() => toggleEquipInCart(tb.MaTB)}
                        className={`shrink-0 py-1.5 px-3 rounded-md text-xs font-medium transition-colors ${
                          inCart
                            ? 'bg-blue-600 text-white hover:bg-blue-700'
                            : isReady
                            ? 'bg-slate-100 text-slate-700 hover:bg-blue-600 hover:text-white'
                            : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {inCart ? '✓ Đã chọn' : isReady ? '+ Chọn' : 'Bận'}
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
