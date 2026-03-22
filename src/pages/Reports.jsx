import { useState, useEffect, useRef } from 'react'
import Layout from '../components/Layout'
import * as ReportService from '../services/reportService'
import { getActivityLogs } from '../services/activityService'

export default function Reports() {
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10))
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10))
  const [stats, setStats] = useState({ total: 0, revenue: 0, avg: 0, cancelled: 0 })
  const [orders, setOrders] = useState([])
  const [bestSellers, setBestSellers] = useState([])
  const [statusDist, setStatusDist] = useState({})
  const [tab, setTab] = useState('overview')
  const [activityLogs, setActivityLogs] = useState([])
  const [activityLoading, setActivityLoading] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const exportRef = useRef(null)
  const [toasts, setToasts] = useState([])
  const toastIdRef = useRef(0)
  function showToast(msg, type = 'success') {
    const id = ++toastIdRef.current
    setToasts(p => [...p, { id, msg, type }])
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3500)
  }

  useEffect(() => { loadReport(); loadWidgets() }, [])

  // Close export dropdown on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (exportRef.current && !exportRef.current.contains(e.target)) setExportOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  async function loadReport() {
    try {
      const data = await ReportService.getSalesRange(startDate, endDate)
      const completed = data.filter(o => o.status !== 'cancelled')
      const revenue = completed.reduce((s, o) => s + (o.totalAmount || 0), 0)
      setStats({ total: data.length, revenue, avg: completed.length ? revenue / completed.length : 0, cancelled: data.length - completed.length })
      setOrders(data)
    } catch (e) { /* silenced */ }
  }

  async function loadWidgets() {
    setBestSellers(await ReportService.getBestSellers(5))
    setStatusDist(await ReportService.getStatusDistribution())
  }

  async function loadActivity() {
    setActivityLoading(true)
    try {
      const logs = await getActivityLogs(startDate, endDate)
      setActivityLogs(logs)
    } catch (e) { /* silenced */ }
    setActivityLoading(false)
  }

  const today = new Date().toISOString().slice(0, 10)

  const setRange = (days) => {
    const d = new Date(); d.setDate(d.getDate() - days)
    setStartDate(d.toISOString().slice(0, 10)); setEndDate(today)
  }

  const setMonth = () => {
    const d = new Date(); d.setDate(1)
    setStartDate(d.toISOString().slice(0, 10)); setEndDate(today)
  }

  const setYear = () => {
    const d = new Date(); d.setMonth(0, 1)
    setStartDate(d.toISOString().slice(0, 10)); setEndDate(today)
  }

  useEffect(() => { loadReport(); if (tab === 'activity') loadActivity() }, [startDate, endDate])
  useEffect(() => { if (tab === 'activity') loadActivity() }, [tab])

  const fmtDate = (ts) => ts?.toDate?.()?.toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) || '—'

  const statuses = [
    { key: 'completed', label: 'Completed', cls: 'bg-success' },
    { key: 'preparing', label: 'Preparing', cls: 'bg-info' },
    { key: 'pending', label: 'Pending', cls: 'bg-warning' },
    { key: 'ready', label: 'Ready', cls: 'bg-primary' },
    { key: 'cancelled', label: 'Cancelled', cls: 'bg-danger' }
  ]
  const totalDist = Object.values(statusDist).reduce((s, v) => s + v, 0) || 1

  // Export handlers
  const handleExportOrders = () => {
    const dateStr = startDate === endDate ? startDate : `${startDate}_to_${endDate}`
    if (ReportService.exportOrdersCSV(orders, `munchmate-orders-${dateStr}.csv`) === false) showToast('No data to export.', 'error')
  }

  const handleExportSummary = () => {
    const dateRange = startDate === endDate ? startDate : `${startDate} to ${endDate}`
    ReportService.exportSummaryCSV(stats, bestSellers, statusDist, dateRange, `munchmate-summary-${startDate}.csv`)
  }

  const handleExportToday = async () => {
    const todayStr = new Date().toISOString().slice(0, 10)
    const data = await ReportService.getSalesRange(todayStr, todayStr)
    if (ReportService.exportOrdersCSV(data, `munchmate-today-${todayStr}.csv`) === false) showToast('No data to export.', 'error')
  }

  const handleExportMonth = async () => {
    const d = new Date(); d.setDate(1)
    const monthStart = d.toISOString().slice(0, 10)
    const data = await ReportService.getSalesRange(monthStart, today)
    const monthName = new Date().toLocaleString('en-PH', { month: 'long', year: 'numeric' })
    ReportService.exportOrdersCSV(data, `munchmate-${monthName.replace(' ', '-')}.csv`) === false && showToast('No data to export.', 'error')
  }

  const handleExportYear = async () => {
    const d = new Date(); d.setMonth(0, 1)
    const yearStart = d.toISOString().slice(0, 10)
    const data = await ReportService.getSalesRange(yearStart, today)
    ReportService.exportOrdersCSV(data, `munchmate-year-${new Date().getFullYear()}.csv`) === false && showToast('No data to export.', 'error')
  }

  const getActionIcon = (action) => {
    switch (action) {
      case 'login': return 'bi-box-arrow-in-right text-success'
      case 'logout': return 'bi-box-arrow-right text-danger'
      case 'order_placed': return 'bi-cart-check text-primary'
      case 'register': return 'bi-person-plus text-info'
      default: return 'bi-activity text-muted'
    }
  }

  const getActionBadge = (action) => {
    switch (action) {
      case 'login': return 'bg-success'
      case 'logout': return 'bg-danger'
      case 'order_placed': return 'bg-primary'
      case 'register': return 'bg-info'
      default: return 'bg-secondary'
    }
  }

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1><i className="bi bi-bar-chart-line text-primary-custom"></i> Reports</h1>
          <span className="breadcrumb">Sales analytics, exports & activity logs</span>
        </div>
        {/* Quick Export Buttons */}
        <div className="dropdown" ref={exportRef} style={{ position: 'relative' }}>
          <button className="btn btn-primary dropdown-toggle" onClick={() => setExportOpen(o => !o)}>
            <i className="bi bi-download me-1"></i> Export CSV
          </button>
          {exportOpen && (
            <ul className="dropdown-menu dropdown-menu-end show" style={{ position: 'absolute', right: 0, top: '100%', zIndex: 1050 }}>
              <li><h6 className="dropdown-header">Quick Export</h6></li>
              <li><button className="dropdown-item" onClick={() => { handleExportToday(); setExportOpen(false) }}><i className="bi bi-calendar-day me-2"></i>Today's Report</button></li>
              <li><button className="dropdown-item" onClick={() => { handleExportMonth(); setExportOpen(false) }}><i className="bi bi-calendar-month me-2"></i>This Month</button></li>
              <li><button className="dropdown-item" onClick={() => { handleExportYear(); setExportOpen(false) }}><i className="bi bi-calendar me-2"></i>This Year</button></li>
              <li><hr className="dropdown-divider" /></li>
              <li><h6 className="dropdown-header">Current View</h6></li>
              <li><button className="dropdown-item" onClick={() => { handleExportOrders(); setExportOpen(false) }}><i className="bi bi-table me-2"></i>Export Orders ({orders.length})</button></li>
              <li><button className="dropdown-item" onClick={() => { handleExportSummary(); setExportOpen(false) }}><i className="bi bi-file-earmark-text me-2"></i>Export Summary</button></li>
            </ul>
          )}
        </div>
      </div>

      {/* Tabs */}
      <ul className="nav nav-pills mb-4">
        {[
          { key: 'overview', icon: 'bi-graph-up', label: 'Sales Overview' },
          { key: 'activity', icon: 'bi-person-badge', label: 'Cashier Activity' }
        ].map(t => (
          <li className="nav-item" key={t.key}>
            <button className={`nav-link ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)} style={{background:'none',border:'none'}}>
              <i className={`bi ${t.icon} me-1`}></i>{t.label}
            </button>
          </li>
        ))}
      </ul>

      {/* Date filters */}
      <div className="card mb-4">
        <div className="card-body d-flex flex-wrap gap-3 align-items-end">
          <div><label className="form-label">Start Date</label><input type="date" className="form-control" value={startDate} onChange={e => setStartDate(e.target.value)} /></div>
          <div><label className="form-label">End Date</label><input type="date" className="form-control" value={endDate} onChange={e => setEndDate(e.target.value)} /></div>
          <button className="btn btn-primary" onClick={() => { loadReport(); if (tab === 'activity') loadActivity() }}><i className="bi bi-funnel me-1"></i>Filter</button>
          <button className="btn btn-outline-primary" onClick={() => { setStartDate(today); setEndDate(today) }}>Today</button>
          <button className="btn btn-outline-primary" onClick={() => setRange(7)}>This Week</button>
          <button className="btn btn-outline-primary" onClick={setMonth}>This Month</button>
          <button className="btn btn-outline-primary" onClick={setYear}>This Year</button>
        </div>
      </div>

      {/* SALES OVERVIEW TAB */}
      {tab === 'overview' && (
        <>
          <div className="row g-4 mb-4">
            {[
              { cls: 'primary', icon: 'bi-receipt', val: stats.total, label: 'Total Orders' },
              { cls: 'success', icon: 'bi-currency-dollar', val: `₱${stats.revenue.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`, label: 'Total Revenue' },
              { cls: 'info', icon: 'bi-graph-up', val: `₱${stats.avg.toFixed(2)}`, label: 'Avg Order Value' },
              { cls: 'warning', icon: 'bi-x-circle', val: stats.cancelled, label: 'Cancelled' },
            ].map((c, i) => (
              <div className="col-sm-6 col-xl-3" key={i}>
                <div className={`stat-card ${c.cls}`}>
                  <div className="stat-icon"><i className={`bi ${c.icon}`}></i></div>
                  <div className="stat-value">{c.val}</div>
                  <div className="stat-label">{c.label}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="row g-4">
            <div className="col-lg-8">
              <div className="card">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <span><i className="bi bi-list-ul me-2"></i>Orders in Range ({orders.length})</span>
                  <button className="btn btn-sm btn-outline-primary" onClick={handleExportOrders} disabled={orders.length === 0}>
                    <i className="bi bi-download me-1"></i>Export
                  </button>
                </div>
                <div className="card-body p-0">
                  <div className="table-responsive">
                    <table className="table">
                      <thead><tr><th>Order #</th><th>Customer</th><th>Total</th><th>Cashier</th><th>Status</th><th>Date</th></tr></thead>
                      <tbody>
                        {orders.length === 0
                          ? <tr><td colSpan="6" className="text-center text-muted py-4">No orders in range</td></tr>
                          : orders.map(o => (
                            <tr key={o.id}>
                              <td><strong>{o.orderNumber || '—'}</strong></td>
                              <td>{o.customerName || 'Walk-in'}</td>
                              <td><strong>₱{(o.totalAmount || 0).toFixed(2)}</strong></td>
                              <td><span className="text-muted" style={{ fontSize: 13 }}>{o.cashierName || '—'}</span></td>
                              <td><span className={`badge badge-${o.status}`}>{o.status}</span></td>
                              <td className="text-muted">{fmtDate(o.createdAt)}</td>
                            </tr>
                          ))
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
            <div className="col-lg-4">
              <div className="card">
                <div className="card-header"><i className="bi bi-trophy me-2 text-warning"></i>Best Sellers</div>
                <div className="card-body">
                  {bestSellers.length === 0
                    ? <p className="text-muted text-center">No data</p>
                    : bestSellers.map((item, i) => (
                      <div key={i} className={`d-flex align-items-center justify-content-between py-2 ${i < bestSellers.length - 1 ? 'border-bottom' : ''}`}>
                        <div className="d-flex align-items-center gap-2">
                          <span className="badge bg-light text-dark">{i + 1}</span>
                          {item.image && <img src={item.image} alt={item.name} style={{ width: 32, height: 32, borderRadius: 6, objectFit: 'cover' }} />}
                          <span style={{ fontSize: 14, fontWeight: 600 }}>{item.name}</span>
                        </div>
                        <span className="text-muted" style={{ fontSize: 13 }}>{item.quantity} sold</span>
                      </div>
                    ))
                  }
                </div>
              </div>
              <div className="card mt-4">
                <div className="card-header"><i className="bi bi-pie-chart me-2"></i>Status Breakdown</div>
                <div className="card-body">
                  {statuses.map(s => (
                    <div key={s.key} className="mb-3">
                      <div className="d-flex justify-content-between mb-1" style={{ fontSize: 13 }}>
                        <span className="fw-600">{s.label}</span>
                        <span className="text-muted">{statusDist[s.key] || 0}</span>
                      </div>
                      <div className="progress" style={{ height: 6 }}>
                        <div className={`progress-bar ${s.cls}`} style={{ width: `${((statusDist[s.key] || 0) / totalDist) * 100}%` }}></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* CASHIER ACTIVITY TAB */}
      {tab === 'activity' && (
        <div className="card">
          <div className="card-header d-flex justify-content-between align-items-center">
            <span><i className="bi bi-person-badge me-2"></i>Cashier Activity Log</span>
            <span className="badge bg-primary-soft text-primary-custom">{activityLogs.length} entries</span>
          </div>
          <div className="card-body p-0">
            {activityLoading ? (
              <div className="text-center py-5"><span className="spinner-border text-primary"></span><p className="text-muted mt-2">Loading activity logs...</p></div>
            ) : activityLogs.length === 0 ? (
              <div className="empty-state">
                <i className="bi bi-journal-text"></i>
                <h5>No activity logs found</h5>
                <p>Activity logs will appear here when cashiers log in and process orders.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table">
                  <thead><tr><th>Time</th><th>User</th><th>Role</th><th>Action</th><th>Details</th></tr></thead>
                  <tbody>
                    {activityLogs.map(log => (
                      <tr key={log.id}>
                        <td className="text-muted" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
                          {log.timestamp?.toDate?.()?.toLocaleString('en-PH', {
                            month: 'short', day: 'numeric',
                            hour: '2-digit', minute: '2-digit', second: '2-digit'
                          }) || '—'}
                        </td>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <div className="user-avatar" style={{ width: 28, height: 28, fontSize: 11, flexShrink: 0 }}>
                              {(log.userName || 'U').charAt(0).toUpperCase()}
                            </div>
                            <strong style={{ fontSize: 14 }}>{log.userName || 'Unknown'}</strong>
                          </div>
                        </td>
                        <td><span className={`badge ${log.userRole === 'admin' ? 'bg-danger' : log.userRole === 'cashier' ? 'bg-warning text-dark' : 'bg-info'}`} style={{ fontSize: 11 }}>{log.userRole}</span></td>
                        <td>
                          <span className={`badge ${getActionBadge(log.action)}`} style={{ fontSize: 11 }}>
                            <i className={`bi ${getActionIcon(log.action)} me-1`} style={{ fontSize: 10 }}></i>
                            {log.action?.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="text-muted" style={{ fontSize: 13 }}>{log.details || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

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
