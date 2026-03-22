import { useState, useEffect, useRef } from 'react'
import ModalReact from '../components/ModalReact'
import Layout from '../components/Layout'
import { useAuth } from '../context/AuthContext'
import { subscribeMenu } from '../services/menuService'
import { placeOrder } from '../services/orderService'
import { deductOrderItems } from '../services/stockService'
import { logActivity } from '../services/activityService'
import { clockIn, clockOut, subscribeActiveShift, updateShiftStats } from '../services/shiftService'

export default function POS() {
  const { user, role } = useAuth()
  const [menuItems, setMenuItems] = useState([])
  const [cart, setCart] = useState([])
  const [category, setCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [customerName, setCustomerName] = useState('Walk-in')
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [placing, setPlacing] = useState(false)
  const [successOrder, setSuccessOrder] = useState(null)
  const [showModal, setShowModal] = useState(false)

  /* ── Shift state ── */
  const [activeShift, setActiveShift] = useState(null)
  const [shiftLoading, setShiftLoading] = useState(true)
  const [shiftElapsed, setShiftElapsed] = useState(0)       // seconds ticking
  const [showClockIn, setShowClockIn] = useState(false)
  const [showClockOut, setShowClockOut] = useState(false)
  const [clockOutNote, setClockOutNote] = useState('')
  const [shiftBusy, setShiftBusy] = useState(false)
  const timerRef = useRef(null)

  // shiftOrders / shiftSales come live from Firestore, not local counters
  const shiftOrders = activeShift?.ordersProcessed ?? 0
  const shiftSales  = activeShift?.totalSales ?? 0

  /* Real-time shift subscription — cashiers only, reflects orders from ANY browser */
  useEffect(() => {
    if (!user || role !== 'cashier') { setShiftLoading(false); return }
    const unsub = subscribeActiveShift(user.uid, (shift) => {
      setActiveShift(shift)
      setShiftLoading(false)
    })
    return unsub
  }, [user, role])

  /* Live elapsed timer while shift is active */
  useEffect(() => {
    clearInterval(timerRef.current)
    if (activeShift?.clockIn) {
      const start = activeShift.clockIn.toDate ? activeShift.clockIn.toDate() : new Date(activeShift.clockIn)
      timerRef.current = setInterval(() => {
        setShiftElapsed(Math.floor((Date.now() - start.getTime()) / 1000))
      }, 1000)
    }
    return () => clearInterval(timerRef.current)
  }, [activeShift])

  function fmtElapsed(sec) {
    const h = Math.floor(sec / 3600)
    const m = Math.floor((sec % 3600) / 60)
    const s = sec % 60
    return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
  }

  async function handleClockIn() {
    setShiftBusy(true)
    try {
      await clockIn(user)
      // subscribeActiveShift will automatically update activeShift
      await logActivity({ userId: user.uid, userName: user.displayName || user.email, userRole: role, action: 'clock_in', details: 'Cashier clocked in' })
      setShowClockIn(false)
    } catch (e) { alert(e.message) }
    setShiftBusy(false)
  }

  async function handleClockOut() {
    if (!activeShift) return
    setShiftBusy(true)
    try {
      await clockOut(activeShift.id, clockOutNote)
      await logActivity({ userId: user.uid, userName: user.displayName || user.email, userRole: role, action: 'clock_out', details: `Cashier clocked out. Orders: ${shiftOrders}, Sales: ₱${shiftSales.toFixed(2)}${clockOutNote ? ' — ' + clockOutNote : ''}` })
      setActiveShift(null)
      setShiftElapsed(0)
      setClockOutNote('')
      setShowClockOut(false)
    } catch (e) { alert(e.message) }
    setShiftBusy(false)
  }

  useEffect(() => { const unsub = subscribeMenu(items => setMenuItems(items.filter(i => i.available))); return unsub }, [])

  const filtered = menuItems.filter(i =>
    (category === 'all' || i.category === category) &&
    (!search || i.name.toLowerCase().includes(search.toLowerCase()))
  )
  const total = cart.reduce((s, c) => s + c.price * c.quantity, 0)
  const count = cart.reduce((s, c) => s + c.quantity, 0)

  const addToCart = (item) => {
    setCart(prev => {
      const existing = prev.find(c => c.menuItemId === item.id)
      if (existing) return prev.map(c => c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c)
      return [...prev, { menuItemId: item.id, name: item.name, price: item.price, image: item.image || '', quantity: 1 }]
    })
  }

  const changeQty = (idx, delta) => {
    setCart(prev => prev.map((c, i) => i === idx ? { ...c, quantity: c.quantity + delta } : c).filter(c => c.quantity > 0))
  }

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return
    setPlacing(true)
    try {
      const order = await placeOrder({ items: cart, totalAmount: total, customerName, paymentMethod, orderType: 'pos', cashierId: user?.uid || null, cashierName: user?.displayName || user?.email || 'Unknown' })
      await deductOrderItems(cart)
      // Update shift stats in Firestore (reflected in real-time on banner)
      if (activeShift?.id) await updateShiftStats(activeShift.id, total)
      await logActivity({ userId: user?.uid, userName: user?.displayName || user?.email, userRole: role, action: 'order_placed', details: 'Placed ' + order.orderNumber })
      setSuccessOrder(order.orderNumber)
      setShowModal(true)
      setCart([]); setCustomerName('Walk-in')
    } catch (e) { alert(e.message) }
    setPlacing(false)
  }

  const cats = ['all', 'Chicken', 'Pork', 'Beef', 'Seafood', 'Noodles', 'Sides', 'Desserts', 'Beverages']

  return (
    <Layout>
      {/* ── Shift Status Banner — cashiers only ── */}
      {role === 'cashier' && !shiftLoading && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12,
          padding: '14px 20px', borderRadius: 14, marginBottom: 20,
          background: activeShift ? 'linear-gradient(135deg, #d1fae5, #a7f3d0)' : 'linear-gradient(135deg, #fff7ed, #fde8cc)',
          border: '1.5px solid ' + (activeShift ? '#6ee7b7' : '#fcd9a0'),
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 44, height: 44, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20,
              background: activeShift ? '#059669' : '#d97706', color: '#fff',
              boxShadow: '0 4px 12px ' + (activeShift ? '#05966933' : '#d9770633'),
            }}>
              <i className={'bi ' + (activeShift ? 'bi-clock-fill' : 'bi-clock')} />
            </div>
            <div>
              {activeShift ? (
                <>
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#065f46' }}>
                    Shift Active — <span style={{ fontFamily: 'monospace', letterSpacing: 1 }}>{fmtElapsed(shiftElapsed)}</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#047857', marginTop: 2 }}>
                    <i className="bi bi-receipt me-1" />{shiftOrders} orders &nbsp;·&nbsp;
                    <i className="bi bi-cash me-1" />₱{shiftSales.toFixed(2)} sales this session
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#92400e' }}>No Active Shift</div>
                  <div style={{ fontSize: 12, color: '#b45309', marginTop: 2 }}>Clock in to start processing orders</div>
                </>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {!activeShift ? (
              <button onClick={() => setShowClockIn(true)}
                style={{ padding: '9px 20px', borderRadius: 10, border: 'none', background: '#059669', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 7, boxShadow: '0 4px 12px #05966933' }}>
                <i className="bi bi-play-fill" />Clock In
              </button>
            ) : (
              <button onClick={() => setShowClockOut(true)}
                style={{ padding: '9px 20px', borderRadius: 10, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 7, boxShadow: '0 4px 12px #dc262633' }}>
                <i className="bi bi-stop-fill" />End Shift
              </button>
            )}
          </div>
        </div>
      )}

      <div className="page-header"><div><h1><i className="bi bi-cart3 text-primary-custom"></i> POS System</h1><span className="breadcrumb-text">Process walk-in orders</span></div></div>
      <div className="row g-4">
        <div className="col-lg-8">
          <div className="input-group mb-3" style={{ maxWidth: 400 }}>
            <span className="input-group-text"><i className="bi bi-search"></i></span>
            <input type="text" className="form-control" placeholder="Search menu items..." value={search} onChange={e => setSearch(e.target.value)} />
            {search && <button className="btn btn-outline-secondary" onClick={() => setSearch('')}><i className="bi bi-x-lg"></i></button>}
          </div>
          <div className="d-flex gap-2 mb-3 flex-wrap">
            {cats.map(c => (<button key={c} className={'btn btn-sm ' + (category === c ? 'btn-primary' : 'btn-outline-primary')} onClick={() => setCategory(c)}>{c === 'all' ? 'All' : c}</button>))}
          </div>
          <div className="pos-menu-grid">
            {filtered.length === 0
              ? <div className="empty-state"><i className="bi bi-emoji-frown"></i><h5>No items available</h5></div>
              : filtered.map(item => (
                <div key={item.id} className="pos-menu-card" onClick={() => addToCart(item)}>
                  <div className="item-img"><img src={item.image} alt={item.name} /></div>
                  <div className="item-name">{item.name}</div>
                  <div className="item-price">{'\u20B1'}{(item.price || 0).toFixed(2)}</div>
                  <div className="text-muted" style={{ fontSize: 11 }}>{item.stock} left</div>
                </div>
              ))
            }
          </div>
        </div>
        <div className="col-lg-4">
          <div className="cart-section">
            <div className="cart-header"><i className="bi bi-cart3"></i> Current Order <span className="badge bg-primary-soft text-primary-custom ms-auto">{count}</span></div>
            <div className="cart-items">
              {cart.length === 0
                ? <div className="empty-state"><i className="bi bi-cart-x"></i><h5>Cart is empty</h5><p>Tap items to add them</p></div>
                : cart.map((item, i) => (
                  <div key={i} className="cart-item">
                    <div className="item-details"><div className="name">{item.name}</div><div className="price">{'\u20B1'}{item.price.toFixed(2)} each</div></div>
                    <div className="cart-qty-controls">
                      <button onClick={() => changeQty(i, -1)}>{'\u2212'}</button>
                      <span className="fw-bold">{item.quantity}</span>
                      <button onClick={() => changeQty(i, 1)}>+</button>
                    </div>
                    <strong className="ms-3">{'\u20B1'}{(item.price * item.quantity).toFixed(2)}</strong>
                  </div>
                ))
              }
            </div>
            <div className="cart-footer">
              <div className="cart-total"><span>Total</span><span>{'\u20B1'}{total.toFixed(2)}</span></div>
              <div className="mb-3"><label className="form-label" style={{ fontSize: 13 }}>Customer Name</label><input type="text" className="form-control form-control-sm" value={customerName} onChange={e => setCustomerName(e.target.value)} /></div>
              <div className="mb-3"><label className="form-label" style={{ fontSize: 13 }}>Payment Method</label>
                <select className="form-select form-select-sm" value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                  <option value="cash">Cash</option><option value="gcash">GCash</option><option value="maya">Maya</option><option value="card">Card</option>
                </select>
              </div>
              <button className="btn btn-primary w-100" disabled={cart.length === 0 || placing} onClick={handlePlaceOrder}>
                {placing ? <span className="spinner-border spinner-border-sm"></span> : <><i className="bi bi-check-lg me-1"></i> Place Order</>}
              </button>
              <button className="btn btn-outline-secondary w-100 mt-2" onClick={() => setCart([])}><i className="bi bi-trash me-1"></i> Clear</button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Order success modal ── */}
      <ModalReact show={showModal} onClose={() => setShowModal(false)} size="sm">
        <div className="modal-body text-center py-5">
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#dcfce7', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, color: '#22c55e', marginBottom: 16 }}><i className="bi bi-check-lg"></i></div>
          <h4 className="mt-3">Order Placed!</h4>
          <p className="text-muted">{successOrder}</p>
          <button className="btn btn-primary mt-2" onClick={() => setShowModal(false)}>New Order</button>
        </div>
      </ModalReact>

      {/* ── Clock In confirmation modal — cashiers only ── */}
      <ModalReact show={role === 'cashier' && showClockIn} onClose={() => setShowClockIn(false)} size="sm">
        <div style={{ padding: '8px 4px 4px', textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#d1fae5', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, color: '#059669', marginBottom: 14 }}>
            <i className="bi bi-play-circle-fill" />
          </div>
          <h5 style={{ fontWeight: 700, marginBottom: 6 }}>Start Your Shift?</h5>
          <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 20 }}>
            You're about to clock in as <strong>{user?.displayName || user?.email}</strong>.<br />
            Your shift time will be recorded.
          </p>
          <div style={{ background: '#f0fdf4', borderRadius: 10, padding: '10px 16px', marginBottom: 20, fontSize: 12, color: '#047857', border: '1px solid #6ee7b7', textAlign: 'left' }}>
            <i className="bi bi-info-circle me-2" />
            Clock in when you're ready to start serving customers. Use <strong>End Shift</strong> when you're done.
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => setShowClockIn(false)} style={{ flex: 1, padding: '10px 0', borderRadius: 10, border: '1.5px solid #e5e7eb', background: '#fff', fontWeight: 600, fontSize: 13, cursor: 'pointer', color: '#374151' }}>Cancel</button>
            <button onClick={handleClockIn} disabled={shiftBusy}
              style={{ flex: 2, padding: '10px 0', borderRadius: 10, border: 'none', background: '#059669', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              {shiftBusy ? <span className="spinner-border spinner-border-sm" /> : <><i className="bi bi-play-fill" />Clock In Now</>}
            </button>
          </div>
        </div>
      </ModalReact>

      {/* ── Clock Out / End Shift modal — cashiers only ── */}
      <ModalReact show={role === 'cashier' && showClockOut} onClose={() => setShowClockOut(false)} size="sm">
        <div style={{ padding: '8px 4px 4px' }}>
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fee2e2', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, color: '#dc2626', marginBottom: 14 }}>
              <i className="bi bi-stop-circle-fill" />
            </div>
            <h5 style={{ fontWeight: 700, marginBottom: 4 }}>End Your Shift?</h5>
            <p style={{ fontSize: 13, color: '#6b7280' }}>This will clock you out and record your shift summary.</p>
          </div>

          {/* Shift summary */}
          <div style={{ background: '#f9fafb', borderRadius: 12, padding: '14px 16px', marginBottom: 16, border: '1px solid #e5e7eb' }}>
            <div style={{ fontWeight: 700, fontSize: 12, color: '#374151', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 }}>Shift Summary</div>
            {[
              ['Duration', fmtElapsed(shiftElapsed)],
              ['Orders Processed', shiftOrders],
              ['Total Sales', '₱' + shiftSales.toFixed(2)],
            ].map(([label, val]) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 7 }}>
                <span style={{ color: '#6b7280' }}>{label}</span>
                <span style={{ fontWeight: 700, color: '#111827' }}>{val}</span>
              </div>
            ))}
          </div>

          <div style={{ marginBottom: 18 }}>
            <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>
              Shift Notes <span style={{ color: '#9ca3af', fontWeight: 400 }}>(optional)</span>
            </label>
            <textarea value={clockOutNote} onChange={e => setClockOutNote(e.target.value)} rows={2} placeholder="Any handover notes, issues, or remarks..."
              style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1.5px solid #e5e7eb', fontSize: 13, resize: 'none', outline: 'none', boxSizing: 'border-box' }}
              onFocus={e => e.target.style.borderColor = '#dc2626'}
              onBlur={e => e.target.style.borderColor = '#e5e7eb'} />
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => setShowClockOut(false)} style={{ flex: 1, padding: '10px 0', borderRadius: 10, border: '1.5px solid #e5e7eb', background: '#fff', fontWeight: 600, fontSize: 13, cursor: 'pointer', color: '#374151' }}>Cancel</button>
            <button onClick={handleClockOut} disabled={shiftBusy}
              style={{ flex: 2, padding: '10px 0', borderRadius: 10, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              {shiftBusy ? <span className="spinner-border spinner-border-sm" /> : <><i className="bi bi-stop-fill" />End Shift</>}
            </button>
          </div>
        </div>
      </ModalReact>
    </Layout>
  )
}
