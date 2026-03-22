import { useState, useEffect, useRef } from 'react'
import Layout from '../components/Layout'
import ModalReact from '../components/ModalReact'
import { subscribeShifts, forceClockOut } from '../services/shiftService'

const PESO = '\u20B1'
const DASH = '\u2014'

export default function Shifts() {
  const [shifts, setShifts] = useState([])
  const [dateFilter, setDateFilter] = useState(new Date().toISOString().split('T')[0])
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [selectedShift, setSelectedShift] = useState(null)
  const [showDetail, setShowDetail] = useState(false)
  const [showForceOut, setShowForceOut] = useState(false)
  const [forceOutTarget, setForceOutTarget] = useState(null)
  const [forceOutNote, setForceOutNote] = useState('')
  const [todayStats, setTodayStats] = useState({ total: 0, active: 0, completed: 0, totalSales: 0, totalOrders: 0 })
  const [toasts, setToasts] = useState([])
  const toastIdRef = useRef(0)
  function showToast(msg, type = 'success') {
    const id = ++toastIdRef.current
    setToasts(p => [...p, { id, msg, type }])
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3500)
  }

  useEffect(() => { const unsub = subscribeShifts((data) => {
    // Only show cashier shifts (exclude any admin shifts)
    const cashierShifts = data.filter(s => !s.role || s.role === 'cashier')
    setShifts(cashierShifts)
  }); return unsub }, [])

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0]
    const todayShifts = shifts.filter(s => s.date === today)
    setTodayStats({
      total: todayShifts.length,
      active: todayShifts.filter(s => s.status === 'active').length,
      completed: todayShifts.filter(s => s.status === 'completed').length,
      totalSales: todayShifts.reduce((sum, s) => sum + (s.totalSales || 0), 0),
      totalOrders: todayShifts.reduce((sum, s) => sum + (s.ordersProcessed || 0), 0)
    })
  }, [shifts])

  const filtered = shifts.filter(s => {
    if (dateFilter && s.date !== dateFilter) return false
    if (statusFilter !== 'all' && s.status !== statusFilter) return false
    if (search) {
      const q = search.toLowerCase()
      return (s.userName || '').toLowerCase().includes(q) || (s.userEmail || '').toLowerCase().includes(q)
    }
    return true
  })

  function formatTime(ts) {
    if (!ts) return DASH
    const d = ts.toDate ? ts.toDate() : new Date(ts)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  function formatDuration(clockIn, clockOut) {
    if (!clockIn) return DASH
    const start = clockIn.toDate ? clockIn.toDate() : new Date(clockIn)
    const end = clockOut ? (clockOut.toDate ? clockOut.toDate() : new Date(clockOut)) : new Date()
    const diff = Math.floor((end - start) / 1000 / 60)
    const hrs = Math.floor(diff / 60)
    const mins = diff % 60
    return `${hrs}h ${mins}m`
  }

  function openDetail(shift) { setSelectedShift(shift); setShowDetail(true) }
  function openForceOut(shift) { setForceOutTarget(shift); setForceOutNote(''); setShowForceOut(true) }

  async function handleForceOut() {
    if (!forceOutTarget) return
    try {
      await forceClockOut(forceOutTarget.id, forceOutNote)
      setShowForceOut(false)
      setForceOutTarget(null)
    } catch (e) { showToast('Error: ' + e.message, 'error') }
  }

  function exportShiftsCSV() {
    if (filtered.length === 0) { showToast('No shifts to export.', 'error'); return }
    const rows = [['Date', 'Cashier', 'Email', 'Clock In', 'Clock Out', 'Duration', 'Orders', 'Sales', 'Status', 'Notes']]
    filtered.forEach(s => {
      rows.push([
        s.date, s.userName || '', s.userEmail || '',
        formatTime(s.clockIn), formatTime(s.clockOut),
        formatDuration(s.clockIn, s.clockOut),
        s.ordersProcessed || 0, (s.totalSales || 0).toFixed(2),
        s.status, (s.notes || '').replace(/,/g, ';')
      ])
    })
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `cashier-shifts-${dateFilter || 'all'}.csv`
    a.click(); URL.revokeObjectURL(url)
  }

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1><i className="bi bi-clock-history text-primary-custom"></i> Cashier Shifts</h1>
          <span className="breadcrumb-text">Monitor cashier attendance and performance</span>
        </div>
        <button className="btn btn-primary" onClick={exportShiftsCSV}>
          <i className="bi bi-download me-1"></i> Export CSV
        </button>
      </div>

      {/* Today Stats */}
      <div className="row g-3 mb-4">
        {[
          { icon: 'bi-people-fill', bg: '#dbeafe', color: '#3b82f6', label: "Today's Cashiers", val: todayStats.total },
          { icon: 'bi-circle-fill', bg: '#dcfce7', color: '#22c55e', label: 'Currently Active', val: todayStats.active, iconSize: 14 },
          { icon: 'bi-receipt', bg: '#fef9c3', color: '#eab308', label: 'Orders Today', val: todayStats.totalOrders },
          { icon: 'bi-cash-stack', bg: '#fce7f3', color: '#ec4899', label: "Today's Sales", val: `${PESO}${todayStats.totalSales.toFixed(2)}` },
        ].map((c, i) => (
          <div className="col-sm-6 col-lg-3" key={i}>
            <div className="card border-0 shadow-sm">
              <div className="card-body d-flex align-items-center gap-3">
                <div style={{ width: 48, height: 48, borderRadius: 12, background: c.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <i className={`bi ${c.icon}`} style={{ fontSize: c.iconSize || 22, color: c.color }}></i>
                </div>
                <div>
                  <div className="text-muted" style={{ fontSize: 12 }}>{c.label}</div>
                  <h4 className="mb-0">{c.val}</h4>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="d-flex flex-wrap gap-3 mb-4 align-items-center">
        <div className="input-group" style={{ maxWidth: 280 }}>
          <span className="input-group-text"><i className="bi bi-search"></i></span>
          <input type="text" className="form-control" placeholder="Search cashier..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <input type="date" className="form-control" style={{ maxWidth: 170 }} value={dateFilter} onChange={e => setDateFilter(e.target.value)} />
        <div className="d-flex gap-2">
          {['all', 'active', 'completed'].map(s => (
            <button key={s} className={`btn btn-sm ${statusFilter === s ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setStatusFilter(s)}>
              {s === 'all' ? 'All' : s === 'active' ? 'On Duty' : 'Completed'}
            </button>
          ))}
        </div>
        <button className="btn btn-sm btn-outline-secondary" onClick={() => { setDateFilter(''); setStatusFilter('all'); setSearch('') }}>
          <i className="bi bi-arrow-counterclockwise me-1"></i>Clear
        </button>
      </div>

      {/* Table */}
      <div className="table-container">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr><th>Cashier</th><th>Date</th><th>Clock In</th><th>Clock Out</th><th>Duration</th><th>Orders</th><th>Sales</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan="9" className="text-center py-5 text-muted">
                  <i className="bi bi-calendar-x" style={{ fontSize: 32, display: 'block', marginBottom: 8 }}></i>No shifts found
                </td></tr>
              ) : filtered.map(shift => (
                <tr key={shift.id}>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <div className="user-avatar" style={{ width: 34, height: 34, fontSize: 13 }}>
                        {(shift.userName || '?')[0].toUpperCase()}
                      </div>
                      <div>
                        <div className="fw-semibold" style={{ fontSize: 13 }}>{shift.userName || 'Unknown'}</div>
                        <div className="text-muted" style={{ fontSize: 11 }}>{shift.userEmail}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ fontSize: 13 }}>{shift.date}</td>
                  <td style={{ fontSize: 13 }}>{formatTime(shift.clockIn)}</td>
                  <td style={{ fontSize: 13 }}>{formatTime(shift.clockOut)}</td>
                  <td style={{ fontSize: 13 }}>
                    <span className={shift.status === 'active' ? 'text-success fw-semibold' : ''}>
                      {formatDuration(shift.clockIn, shift.clockOut)}
                      {shift.status === 'active' && <i className="bi bi-circle-fill ms-1" style={{ fontSize: 6, verticalAlign: 'middle' }}></i>}
                    </span>
                  </td>
                  <td><span className="badge bg-light text-dark">{shift.ordersProcessed || 0}</span></td>
                  <td className="fw-semibold">{PESO}{(shift.totalSales || 0).toFixed(2)}</td>
                  <td>
                    <span className={`badge ${shift.status === 'active' ? 'bg-success' : 'bg-secondary'}`}>
                      {shift.status === 'active' ? 'On Duty' : 'Completed'}
                    </span>
                  </td>
                  <td>
                    <div className="d-flex gap-1">
                      <button className="btn btn-sm btn-outline-primary" title="Details" onClick={() => openDetail(shift)}><i className="bi bi-eye"></i></button>
                      {shift.status === 'active' && (
                        <button className="btn btn-sm btn-outline-danger" title="Force Clock Out" onClick={() => openForceOut(shift)}><i className="bi bi-box-arrow-right"></i></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      <ModalReact show={showDetail} onClose={() => setShowDetail(false)} size="md">
        {selectedShift && (
          <>
            <div className="modal-header">
              <h5 className="modal-title"><i className="bi bi-person-badge me-2"></i>Shift Details</h5>
              <button type="button" className="btn-close" onClick={() => setShowDetail(false)}></button>
            </div>
            <div className="modal-body">
              <div className="text-center mb-4">
                <div className="user-avatar mx-auto" style={{ width: 56, height: 56, fontSize: 22 }}>
                  {(selectedShift.userName || '?')[0].toUpperCase()}
                </div>
                <h5 className="mt-2 mb-0">{selectedShift.userName}</h5>
                <small className="text-muted">{selectedShift.userEmail}</small>
                <div className="mt-2">
                  <span className={`badge ${selectedShift.status === 'active' ? 'bg-success' : 'bg-secondary'}`}>
                    {selectedShift.status === 'active' ? 'Currently On Duty' : 'Shift Completed'}
                  </span>
                </div>
              </div>
              <div className="row g-3">
                {[
                  { label: 'Date', value: selectedShift.date },
                  { label: 'Duration', value: formatDuration(selectedShift.clockIn, selectedShift.clockOut) },
                  { label: 'Clock In', value: formatTime(selectedShift.clockIn), color: '#22c55e' },
                  { label: 'Clock Out', value: formatTime(selectedShift.clockOut), color: '#ef4444' },
                  { label: 'Orders Processed', value: selectedShift.ordersProcessed || 0, bg: '#dcfce7' },
                  { label: 'Total Sales', value: `${PESO}${(selectedShift.totalSales || 0).toFixed(2)}`, bg: '#fef9c3' },
                ].map((item, i) => (
                  <div className="col-6" key={i}>
                    <div className="p-3 rounded" style={{ background: item.bg || '#f8fafc' }}>
                      <div className="text-muted" style={{ fontSize: 11 }}>{item.label}</div>
                      <div className="fw-semibold" style={{ color: item.color }}>{item.value}</div>
                    </div>
                  </div>
                ))}
              </div>
              {selectedShift.notes && (
                <div className="mt-3 p-3 rounded" style={{ background: '#fff7ed', border: '1px solid #fed7aa' }}>
                  <div className="text-muted" style={{ fontSize: 11 }}><i className="bi bi-sticky me-1"></i>Notes</div>
                  <div style={{ fontSize: 14 }}>{selectedShift.notes}</div>
                </div>
              )}
            </div>
          </>
        )}
      </ModalReact>

      {/* Force Clock Out Modal */}
      <ModalReact show={showForceOut} onClose={() => setShowForceOut(false)} size="sm">
        <div className="modal-body text-center py-4">
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fee2e2', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, color: '#ef4444', marginBottom: 16 }}>
            <i className="bi bi-box-arrow-right"></i>
          </div>
          <h5>Force Clock Out?</h5>
          <p className="text-muted">End shift for <strong>{forceOutTarget?.userName}</strong></p>
          <textarea className="form-control mb-3" rows="2" placeholder="Reason (optional)" value={forceOutNote} onChange={e => setForceOutNote(e.target.value)}></textarea>
          <div className="d-flex gap-2 justify-content-center">
            <button className="btn btn-secondary" onClick={() => setShowForceOut(false)}>Cancel</button>
            <button className="btn btn-danger" onClick={handleForceOut}><i className="bi bi-box-arrow-right me-1"></i>Clock Out</button>
          </div>
        </div>
      </ModalReact>

      {/* Toast Notifications */}
      <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {toasts.map(t => (
          <div key={t.id} className={`alert ${t.type === 'error' ? 'alert-danger' : 'alert-success'} shadow-sm mb-0`}
            style={{ minWidth: 260, animation: 'fadeIn .3s', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
            <i className={`bi ${t.type === 'error' ? 'bi-exclamation-circle-fill' : 'bi-check-circle-fill'}`}></i>
            {t.msg}
          </div>
        ))}
      </div>
    </Layout>
  )
}