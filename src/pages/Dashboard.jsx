import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import * as ReportService from '../services/reportService'
import * as OrderService from '../services/orderService'
import * as StockService from '../services/stockService'
import { resetAndReseed } from '../services/seedService'

export default function Dashboard() {
  const [stats, setStats] = useState({ totalOrders: 0, totalRevenue: 0 })
  const [pendingCount, setPendingCount] = useState(0)
  const [lowStock, setLowStock] = useState([])
  const [recentOrders, setRecentOrders] = useState([])
  const [bestSellers, setBestSellers] = useState([])
  const [resetting, setResetting] = useState(false)
  const [toasts, setToasts] = useState([])
  const toastId = useRef(0)
  function showToast(msg, type = 'success') {
    const id = ++toastId.current
    setToasts(p => [...p, { id, msg, type }])
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3500)
  }

  const handleReset = async () => {
    if (!window.confirm('This will DELETE all existing menu items and replace them with new image-based items. Continue?')) return
    setResetting(true)
    try {
      const result = await resetAndReseed()
      showToast(result.message)
      loadData()
    } catch (e) { showToast('Reset error: ' + e.message, 'error') }
    setResetting(false)
  }

  useEffect(() => { loadData() }, [])

  async function loadData() {
    try {
      const [daily, pending, preparing, low, orders, best] = await Promise.all([
        ReportService.getDailySales(),
        OrderService.getOrdersByStatus('pending'),
        OrderService.getOrdersByStatus('preparing'),
        StockService.getLowStock(),
        OrderService.getAllOrders(),
        ReportService.getBestSellers(5)
      ])
      setStats(daily)
      setPendingCount(pending.length + preparing.length)
      setLowStock(low)
      setRecentOrders(orders.slice(0, 8))
      setBestSellers(best)
    } catch (err) { /* silenced */ }
  }

  const fmtTime = (ts) => ts?.toDate?.()?.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' }) || '—'

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1><i className="bi bi-grid-1x2-fill text-primary-custom"></i> Dashboard</h1>
          <span className="breadcrumb">Welcome back! Here's your canteen overview.</span>
        </div>
        <div className="d-flex gap-2 align-items-center">
          <button className="btn btn-sm btn-outline-warning" onClick={handleReset} disabled={resetting}>
            {resetting ? <span className="spinner-border spinner-border-sm"></span> : <><i className="bi bi-arrow-repeat me-1"></i>Reset Menu (Images)</>}
          </button>
          <span className="text-muted">{new Date().toLocaleDateString('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
        </div>
      </div>

      <div className="row g-4 mb-4">
        {[
          { cls: 'primary', icon: 'bi-receipt', val: stats.totalOrders, label: "Today's Orders" },
          { cls: 'success', icon: 'bi-currency-dollar', val: `₱${stats.totalRevenue?.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`, label: "Today's Revenue" },
          { cls: 'warning', icon: 'bi-clock-history', val: pendingCount, label: 'Pending Orders' },
          { cls: 'danger', icon: 'bi-exclamation-triangle', val: lowStock.length, label: 'Low Stock Items' },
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
              <span><i className="bi bi-receipt me-2"></i>Recent Orders</span>
              <Link to="/orders" className="btn btn-sm btn-outline-primary">View All</Link>
            </div>
            <div className="card-body p-0">
              <div className="table-responsive">
                <table className="table">
                  <thead><tr><th>Order #</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Time</th></tr></thead>
                  <tbody>
                    {recentOrders.length === 0
                      ? <tr><td colSpan="6" className="text-center text-muted py-4">No orders yet</td></tr>
                      : recentOrders.map(o => (
                        <tr key={o.id}>
                          <td><strong>{o.orderNumber || '—'}</strong></td>
                          <td>{o.customerName || 'Walk-in'}</td>
                          <td>{o.items?.length || 0} items</td>
                          <td><strong>₱{(o.totalAmount || 0).toFixed(2)}</strong></td>
                          <td><span className={`badge badge-${o.status}`}>{o.status}</span></td>
                          <td className="text-muted">{fmtTime(o.createdAt)}</td>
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
            <div className="card-header"><i className="bi bi-exclamation-triangle me-2 text-danger"></i>Low Stock Alert</div>
            <div className="card-body">
              {lowStock.length === 0
                ? <div className="text-center text-muted py-3"><i className="bi bi-check-circle" style={{ fontSize: 24 }}></i><p className="mt-2 mb-0">All stock levels are healthy!</p></div>
                : lowStock.map(item => (
                  <div key={item.id} className="d-flex align-items-center justify-content-between py-2 border-bottom">
                    <div className="d-flex align-items-center gap-2">
                      <img src={item.image} alt={item.name} style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover' }} onError={e => { e.target.style.display = 'none' }} />
                      <span style={{ fontSize: 14, fontWeight: 600 }}>{item.name}</span>
                    </div>
                    <span className={`badge ${item.stock <= 5 ? 'bg-danger' : 'bg-warning text-dark'}`}>{item.stock} left</span>
                  </div>
                ))
              }
            </div>
          </div>
          <div className="card mt-4">
            <div className="card-header"><i className="bi bi-trophy me-2 text-warning"></i>Top Sellers (30 days)</div>
            <div className="card-body">
              {bestSellers.length === 0
                ? <p className="text-muted text-center py-3">No sales data yet</p>
                : bestSellers.map((item, i) => (
                  <div key={i} className={`d-flex align-items-center justify-content-between py-2 ${i < bestSellers.length - 1 ? 'border-bottom' : ''}`}>
                    <div className="d-flex align-items-center gap-2">
                      <span className="badge bg-light text-dark" style={{ width: 24 }}>{i + 1}</span>
                      <img src={item.image} alt={item.name} style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover' }} onError={e => { e.target.style.display = 'none' }} />
                      <span style={{ fontSize: 14, fontWeight: 600 }}>{item.name}</span>
                    </div>
                    <span className="text-muted" style={{ fontSize: 13 }}>{item.quantity} sold</span>
                  </div>
                ))
              }
            </div>
          </div>
        </div>
      </div>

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