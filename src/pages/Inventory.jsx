import { useState, useEffect, useRef } from 'react'
import ModalReact from '../components/ModalReact'
import Layout from '../components/Layout'
import { useAuth } from '../context/AuthContext'
import { subscribeStock, restock, setStock } from '../services/stockService'
import { logActivity } from '../services/activityService'

export default function Inventory() {
  const { user, role } = useAuth()
  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all') // 'all' | 'low' | 'out'
  const [selectedItem, setSelectedItem] = useState(null)
  const [restockQty, setRestockQty] = useState('')
  const [directStock, setDirectStock] = useState('')
  const [mode, setMode] = useState('add') // 'add' | 'set'
  const [showModal, setShowModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toasts, setToasts] = useState([])
  const toastId = useRef(0)
  function showToast(msg, type = 'success') {
    const id = ++toastId.current
    setToasts(p => [...p, { id, msg, type }])
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3500)
  }

  useEffect(() => { const unsub = subscribeStock(setItems); return unsub }, [])

  const LOW_THRESHOLD = 10

  const filtered = items.filter(i => {
    if (filter === 'low') return i.stock > 0 && i.stock <= LOW_THRESHOLD
    if (filter === 'out') return i.stock === 0
    return true
  }).filter(i => !search || i.name.toLowerCase().includes(search.toLowerCase()))

  const lowCount = items.filter(i => i.stock > 0 && i.stock <= LOW_THRESHOLD).length
  const outCount = items.filter(i => i.stock === 0).length
  const totalStock = items.reduce((s, i) => s + (i.stock || 0), 0)

  const openRestock = (item) => {
    setSelectedItem(item)
    setRestockQty('')
    setDirectStock(item.stock?.toString() || '0')
    setMode('add')
    setShowModal(true)
  }

  const handleRestock = async () => {
    if (!selectedItem) return
    setSaving(true)
    try {
      if (mode === 'add') {
        const qty = parseInt(restockQty, 10)
        if (!qty || qty <= 0) { showToast('Enter a valid quantity', 'error'); setSaving(false); return }
        const newStock = await restock(selectedItem.id, qty)
        await logActivity({ userId: user?.uid, userName: user?.displayName || user?.email, userRole: role, action: 'stock_restocked', details: `Restocked "${selectedItem.name}" +${qty} (now ${newStock})` })
      } else {
        const qty = parseInt(directStock, 10)
        if (isNaN(qty) || qty < 0) { showToast('Enter a valid stock value', 'error'); setSaving(false); return }
        await setStock(selectedItem.id, qty)
        await logActivity({ userId: user?.uid, userName: user?.displayName || user?.email, userRole: role, action: 'stock_set', details: `Set "${selectedItem.name}" stock to ${qty}` })
      }
      setShowModal(false)
    } catch (e) { showToast(e.message, 'error') }
    setSaving(false)
  }

  const stockBadge = (stock) => {
    if (stock === 0) return <span className="badge bg-danger">Out of Stock</span>
    if (stock <= LOW_THRESHOLD) return <span className="badge bg-warning text-dark">Low Stock</span>
    return <span className="badge bg-success">In Stock</span>
  }

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1><i className="bi bi-box-seam text-primary-custom"></i> Inventory</h1>
          <span className="breadcrumb-text">Monitor and manage stock levels</span>
        </div>
      </div>

      {/* Summary cards */}
      <div className="row g-3 mb-4">
        {[
          { cls: 'primary', icon: 'bi-box-seam', val: items.length, label: 'Total Items' },
          { cls: 'success', icon: 'bi-archive', val: totalStock.toLocaleString(), label: 'Total Stock' },
          { cls: 'warning', icon: 'bi-exclamation-triangle', val: lowCount, label: 'Low Stock' },
          { cls: 'danger', icon: 'bi-x-circle', val: outCount, label: 'Out of Stock' },
        ].map((c, i) => (
          <div className="col-6 col-xl-3" key={i}>
            <div className={`stat-card ${c.cls}`}>
              <div className="stat-icon"><i className={`bi ${c.icon}`}></i></div>
              <div className="stat-value">{c.val}</div>
              <div className="stat-label">{c.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Search & filter */}
      <div className="d-flex flex-wrap gap-3 mb-4 align-items-center">
        <div className="input-group" style={{ maxWidth: 350 }}>
          <span className="input-group-text"><i className="bi bi-search"></i></span>
          <input type="text" className="form-control" placeholder="Search items..." value={search} onChange={e => setSearch(e.target.value)} />
          {search && <button className="btn btn-outline-secondary" onClick={() => setSearch('')}><i className="bi bi-x-lg"></i></button>}
        </div>
        <div className="d-flex gap-2">
          <button className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setFilter('all')}>All ({items.length})</button>
          <button className={`btn btn-sm ${filter === 'low' ? 'btn-warning' : 'btn-outline-warning'}`} onClick={() => setFilter('low')}>Low ({lowCount})</button>
          <button className={`btn btn-sm ${filter === 'out' ? 'btn-danger' : 'btn-outline-danger'}`} onClick={() => setFilter('out')}>Out ({outCount})</button>
        </div>
      </div>

      {/* Stock table */}
      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Category</th>
              <th>Stock</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan="5" className="text-center text-muted py-4">No items found</td></tr>
            ) : filtered.map(item => (
              <tr key={item.id}>
                <td>
                  <div className="d-flex align-items-center gap-2">
                    {item.image && <img src={item.image} alt={item.name} style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover' }} onError={e => { e.target.style.display = 'none' }} />}
                    <strong>{item.name}</strong>
                  </div>
                </td>
                <td><span className="badge bg-light text-dark">{item.category}</span></td>
                <td>
                  <div className="d-flex align-items-center gap-2">
                    <div style={{ width: 80, height: 6, background: '#e5e7eb', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{
                        height: '100%', borderRadius: 3,
                        width: `${Math.min(100, (item.stock / 50) * 100)}%`,
                        background: item.stock === 0 ? '#ef4444' : item.stock <= LOW_THRESHOLD ? '#f59e0b' : '#22c55e'
                      }}></div>
                    </div>
                    <span className="fw-bold">{item.stock}</span>
                  </div>
                </td>
                <td>{stockBadge(item.stock)}</td>
                <td>
                  <button className="btn btn-sm btn-outline-primary" onClick={() => openRestock(item)}>
                    <i className="bi bi-plus-circle me-1"></i>Restock
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Restock Modal */}
      <ModalReact show={showModal} onClose={() => setShowModal(false)} size="sm">
        <div className="modal-header">
          <h5 className="modal-title">Restock: {selectedItem?.name}</h5>
          <button type="button" className="btn-close" onClick={() => setShowModal(false)}></button>
        </div>
        <div className="modal-body">
          {selectedItem && (
            <>
              <div className="d-flex align-items-center gap-2 mb-3">
                {selectedItem.image && <img src={selectedItem.image} alt={selectedItem.name} style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover' }} />}
                <div>
                  <strong>{selectedItem.name}</strong>
                  <div className="text-muted" style={{ fontSize: 13 }}>Current stock: <strong>{selectedItem.stock}</strong></div>
                </div>
              </div>
              <div className="btn-group w-100 mb-3">
                <button className={`btn btn-sm ${mode === 'add' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setMode('add')}>Add Stock</button>
                <button className={`btn btn-sm ${mode === 'set' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setMode('set')}>Set Stock</button>
              </div>
              {mode === 'add' ? (
                <>
                  <label className="form-label">Quantity to Add</label>
                  <input type="number" className="form-control" min="1" placeholder="e.g. 20" value={restockQty} onChange={e => setRestockQty(e.target.value)} />
                  {restockQty && parseInt(restockQty) > 0 && (
                    <div className="text-muted mt-2" style={{ fontSize: 13 }}>
                      New stock: <strong>{selectedItem.stock + parseInt(restockQty)}</strong>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <label className="form-label">Set Stock To</label>
                  <input type="number" className="form-control" min="0" value={directStock} onChange={e => setDirectStock(e.target.value)} />
                </>
              )}
            </>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
          <button className="btn btn-primary" disabled={saving} onClick={handleRestock}>
            {saving ? <span className="spinner-border spinner-border-sm"></span> : <><i className="bi bi-check-lg me-1"></i>Confirm</>}
          </button>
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
