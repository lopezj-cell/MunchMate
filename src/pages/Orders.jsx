import { useState, useEffect } from 'react'
import ModalReact from '../components/ModalReact'
import Layout from '../components/Layout'
import { subscribeOrders, updateOrderStatus } from '../services/orderService'

export default function Orders() {
  const [orders, setOrders] = useState([])
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const [showModal, setShowModal] = useState(false)

  useEffect(() => { const unsub = subscribeOrders(setOrders); return unsub }, [])

  const filtered = orders.filter(o =>
    (filter === 'all' || o.status === filter) &&
    (!search || (o.orderNumber || '').toLowerCase().includes(search.toLowerCase()) || (o.customerName || '').toLowerCase().includes(search.toLowerCase()))
  )

  const statusBadge = (s) => {
    const map = { pending: 'warning', preparing: 'info', ready: 'primary', completed: 'success', cancelled: 'danger' }
    return `badge bg-${map[s] || 'secondary'}`
  }

  const handleStatus = async (id, status) => {
    try { await updateOrderStatus(id, status) } catch (e) { alert(e.message) }
  }

  const openDetail = (order) => { setSelected(order); setShowModal(true) }

  const statuses = ['all', 'pending', 'preparing', 'ready', 'completed', 'cancelled']
  const counts = {}
  statuses.forEach(s => { counts[s] = s === 'all' ? orders.length : orders.filter(o => o.status === s).length })

  return (
    <Layout>
      <div className="page-header">
        <div><h1><i className="bi bi-receipt-cutoff text-primary-custom"></i> Orders</h1><span className="breadcrumb-text">Manage and track all orders</span></div>
      </div>

      <div className="d-flex gap-2 mb-3 flex-wrap">
        {statuses.map(s => (
          <button key={s} className={`btn btn-sm ${filter === s ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setFilter(s)}>
            {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)} <span className="badge bg-white text-dark ms-1">{counts[s]}</span>
          </button>
        ))}
      </div>

      <div className="input-group mb-3" style={{ maxWidth: 400 }}>
        <span className="input-group-text"><i className="bi bi-search"></i></span>
        <input type="text" className="form-control" placeholder="Search by order # or customer..." value={search} onChange={e => setSearch(e.target.value)} />
        {search && <button className="btn btn-outline-secondary" onClick={() => setSearch('')}><i className="bi bi-x-lg"></i></button>}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state"><i className="bi bi-inbox"></i><h5>No orders found</h5></div>
      ) : (
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead><tr><th>Order #</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Time</th><th>Actions</th></tr></thead>
            <tbody>
              {filtered.map(order => (
                <tr key={order.id}>
                  <td><strong>{order.orderNumber}</strong></td>
                  <td>{order.customerName || '\u2014'}</td>
                  <td>{(order.items || []).length} items</td>
                  <td>{'\u20B1'}{(order.totalAmount || 0).toFixed(2)}</td>
                  <td><span className={statusBadge(order.status)}>{order.status}</span></td>
                  <td style={{ fontSize: 13 }}>{order.createdAt?.toDate ? order.createdAt.toDate().toLocaleString() : '\u2014'}</td>
                  <td>
                    <div className="d-flex gap-1">
                      <button className="btn btn-sm btn-outline-primary" onClick={() => openDetail(order)} title="View"><i className="bi bi-eye"></i></button>
                      {order.status === 'pending' && <button className="btn btn-sm btn-info text-white" onClick={() => handleStatus(order.id, 'preparing')}>Prepare</button>}
                      {order.status === 'preparing' && <button className="btn btn-sm btn-primary" onClick={() => handleStatus(order.id, 'ready')}>Ready</button>}
                      {order.status === 'ready' && <button className="btn btn-sm btn-success" onClick={() => handleStatus(order.id, 'completed')}>Complete</button>}
                      {(order.status === 'pending' || order.status === 'preparing') && <button className="btn btn-sm btn-outline-danger" onClick={() => handleStatus(order.id, 'cancelled')}>Cancel</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ModalReact show={showModal} onClose={() => setShowModal(false)} size="lg">
        {selected && (
          <>
            <div className="modal-header"><h5 className="modal-title">Order {selected.orderNumber}</h5><button className="btn-close" onClick={() => setShowModal(false)}></button></div>
            <div className="modal-body">
              <div className="row mb-3">
                <div className="col-sm-6"><strong>Customer:</strong> {selected.customerName || '\u2014'}</div>
                <div className="col-sm-6"><strong>Payment:</strong> {selected.paymentMethod || '\u2014'}</div>
              </div>
              <div className="row mb-3">
                <div className="col-sm-6"><strong>Status:</strong> <span className={statusBadge(selected.status)}>{selected.status}</span></div>
                <div className="col-sm-6"><strong>Type:</strong> {selected.orderType || '\u2014'}</div>
              </div>
              <table className="table table-sm">
                <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Subtotal</th></tr></thead>
                <tbody>
                  {(selected.items || []).map((item, i) => (
                    <tr key={i}>
                      <td>{item.name}</td>
                      <td>{item.quantity}</td>
                      <td>{'\u20B1'}{(item.price || 0).toFixed(2)}</td>
                      <td>{'\u20B1'}{((item.price || 0) * (item.quantity || 0)).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td colSpan="3" className="text-end fw-bold">Total</td><td className="fw-bold">{'\u20B1'}{(selected.totalAmount || 0).toFixed(2)}</td></tr></tfoot>
              </table>
              {selected.createdAt?.toDate && <p className="text-muted" style={{ fontSize: 13 }}>Placed: {selected.createdAt.toDate().toLocaleString()}</p>}
            </div>
          </>
        )}
      </ModalReact>
    </Layout>
  )
}
