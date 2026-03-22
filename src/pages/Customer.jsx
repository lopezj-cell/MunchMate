import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { getMenuItems } from '../services/menuService';
import { placeOrder, getOrdersByCustomer } from '../services/orderService';
import ModalReact from '../components/ModalReact';
import { QRCodeSVG } from 'qrcode.react';

/* colour tokens */
const C = {
  cream:    '#fdf8f3',
  linen:    '#f5ebe0',
  sand:     '#e8d5c4',
  caramel:  '#c8a882',
  mocha:    '#8b6f4e',
  espresso: '#5c4033',
  bark:     '#3e2723',
  white:    '#ffffff',
  rose:     '#d4a59a',
  sage:     '#a3b18a',
  blush:    '#f0ddd5',
};

export default function Customer() {
  const { user, logout } = useAuth();
  const [items, setItems]     = useState([]);
  const [cart, setCart]        = useState([]);
  const [tab, setTab]          = useState('menu');
  const [orders, setOrders]   = useState([]);
  const [search, setSearch]   = useState('');
  const [cats, setCats]        = useState([]);
  const [activeCats, setActiveCats] = useState([]);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const profileRef = useRef(null);

  /* Maya Demo states */
  const [showMaya, setShowMaya]       = useState(false);
  const [mayaStep, setMayaStep]       = useState(1);   // 1=review, 2=method, 3=qr, 4=card, 5=otp, 6=processing, 7=success
  const [mayaMethod, setMayaMethod]   = useState('');  // 'qr' | 'card'
  const [mayaError, setMayaError]     = useState('');
  const [mayaPending, setMayaPending] = useState(null);
  const [mayaTimer, setMayaTimer]     = useState(300);
  const mayaTimerRef = useRef(null);
  // Card form state
  const [cardNum, setCardNum]         = useState('');
  const [cardName, setCardName]       = useState('');
  const [cardExp, setCardExp]         = useState('');
  const [cardCvv, setCardCvv]         = useState('');
  const [cardFlip, setCardFlip]       = useState(false);
  const [otpVal, setOtpVal]           = useState('');
  // eslint-disable-next-line no-unused-vars
  const [otpSent, setOtpSent]         = useState(false);
  const [otpTimer, setOtpTimer]       = useState(0);
  const otpTimerRef = useRef(null);

  useEffect(() => { loadMenu(); }, []);
  useEffect(() => { if (tab === 'orders') loadOrders(); }, [tab, loadOrders]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = (e) => { if (profileRef.current && !profileRef.current.contains(e.target)) setShowProfile(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  async function loadMenu() {
    const m = await getMenuItems();
    const avail = m.filter(i => i.available !== false);
    setItems(avail);
    setCats([...new Set(avail.map(i => i.category))].sort());
  }
  async function loadOrders() {
    if (!user) return;
    const o = await getOrdersByCustomer(user.uid);
    setOrders(o.sort((a, b) => (b.createdAt?.toDate?.() || 0) - (a.createdAt?.toDate?.() || 0)));
  }

  /* cart helpers */
  function addToCart(it) {
    setCart(p => {
      const ex = p.find(c => c.id === it.id);
      return ex
        ? p.map(c => c.id === it.id ? { ...c, qty: c.qty + 1 } : c)
        : [...p, { ...it, price: Number(it.price) || 0, qty: 1 }];
    });
  }
  function changeQty(id, d) {
    setCart(p => p.map(c => c.id === id ? { ...c, qty: c.qty + d } : c).filter(c => c.qty > 0));
  }
  const cartTotal = cart.reduce((s, c) => s + (Number(c.price) || 0) * c.qty, 0);

  /* checkout flows */
  async function placeOrderDirect() {
    if (!cart.length) return;
    try {
      await placeOrder({
        customerId: user.uid,
        customerName: user.displayName || user.email,
        items: cart.map(c => ({
          id: c.id, name: c.name, price: Number(c.price) || 0,
          quantity: c.qty, image: c.image || '',
        })),
        totalAmount: cartTotal,
        paymentMethod: 'cash',
        orderType: 'online',
      });
      setCart([]);
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 2500);
      loadOrders();
    } catch (e) {
      console.error('Order error:', e);
      alert('Failed to place order: ' + e.message);
    }
  }

  function handleCheckout() {
    if (!cart.length) return;
    const txnId = 'MAYA-' + Date.now().toString(36).toUpperCase();
    setMayaPending({
      items: cart.map(c => ({
        id: c.id, name: c.name, price: Number(c.price) || 0,
        quantity: c.qty, image: c.image || '',
      })),
      total: cartTotal,
      txnId,
    });
    setMayaStep(1);
    setMayaMethod('');
    setMayaError('');
    setMayaTimer(300);
    setCardNum(''); setCardName(''); setCardExp(''); setCardCvv('');
    setOtpVal(''); setOtpSent(false); setOtpTimer(0);
    setShowMaya(true);
  }

  /* Start QR countdown when on step 3 */
  useEffect(() => {
    if (showMaya && mayaStep === 3) {
      mayaTimerRef.current = setInterval(() => {
        setMayaTimer(prev => {
          if (prev <= 1) {
            clearInterval(mayaTimerRef.current);
            setMayaError('QR code expired. Please try again.');
            setMayaStep(2);
            return 300;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => { if (mayaTimerRef.current) clearInterval(mayaTimerRef.current); };
  }, [showMaya, mayaStep]);

  // OTP countdown
  useEffect(() => {
    if (otpTimer > 0) {
      otpTimerRef.current = setTimeout(() => setOtpTimer(t => t - 1), 1000);
    }
    return () => clearTimeout(otpTimerRef.current);
  }, [otpTimer]);

  function mayaSelectMethod(method) {
    setMayaMethod(method);
    setMayaError('');
    if (method === 'qr') { setMayaTimer(300); setMayaStep(3); }
    else setMayaStep(4);
  }

  // Format card number with spaces every 4 digits
  function fmtCardNum(val) {
    return val.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
  }
  // Format expiry MM/YY
  function fmtExpiry(val) {
    const d = val.replace(/\D/g, '').slice(0, 4);
    if (d.length >= 3) return d.slice(0, 2) + '/' + d.slice(2);
    return d;
  }

  function handleCardSubmit() {
    setMayaError('');
    const raw = cardNum.replace(/\s/g, '');
    if (raw.length < 16) return setMayaError('Please enter a valid 16-digit card number.');
    if (!cardName.trim()) return setMayaError('Please enter the cardholder name.');
    const [mm, yy] = cardExp.split('/');
    if (!mm || !yy || isNaN(mm) || isNaN(yy) || +mm < 1 || +mm > 12) return setMayaError('Please enter a valid expiry date (MM/YY).');
    if (cardCvv.replace(/\D/g, '').length < 3) return setMayaError('Please enter a valid CVV.');
    // simulate sending OTP
    setOtpSent(true);
    setOtpTimer(60);
    setOtpVal('');
    setMayaStep(5);
  }

  function handleOtpSubmit() {
    setMayaError('');
    if (otpVal.replace(/\D/g, '').length < 6) return setMayaError('Please enter the 6-digit OTP.');
    // Demo: accept any 6-digit OTP
    mayaFinalize();
  }

  async function mayaSimulatePayment() {  // called from QR step "I've Paid"
    if (mayaTimerRef.current) clearInterval(mayaTimerRef.current);
    mayaFinalize();
  }

  async function mayaFinalize() {
    if (!mayaPending) return;
    const pending = { ...mayaPending };
    setMayaStep(6);
    try {
      await new Promise(r => setTimeout(r, 2200));
      await placeOrder({
        customerId: user.uid,
        customerName: user.displayName || user.email,
        items: pending.items,
        totalAmount: Number(pending.total) || 0,
        paymentMethod: 'maya',
        orderType: 'online',
      });
      setCart([]);
      setMayaStep(7);
      loadOrders();
      setTimeout(() => {
        setShowMaya(false);
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 2500);
      }, 2000);
    } catch (e) {
      console.error('Maya payment error:', e);
      setMayaStep(mayaMethod === 'card' ? 5 : 3);
      setMayaError('Payment failed: ' + e.message);
    }
  }

  function closeMaya() {
    if (mayaTimerRef.current) clearInterval(mayaTimerRef.current);
    if (mayaStep === 6 || mayaStep === 7) return;
    setShowMaya(false);
    setMayaPending(null);
  }

  const fmtCountdown = (s) => {
    const m = Math.floor(s / 60);
    const sec = (s % 60).toString().padStart(2, '0');
    return m + ':' + sec;
  };

  const mayaQrUrl = mayaPending
    ? 'https://www.maya.ph/pay?ref=' + mayaPending.txnId + '&amount=' + mayaPending.total.toFixed(2) + '&merchant=MunchMate'
    : 'https://www.maya.ph';
  // demo card digits for the card preview
  // eslint-disable-next-line no-unused-vars
  const cardDisplay = (cardNum || '•••• •••• •••• ••••').padEnd(19, '•');

  /* filter */
  function toggleCat(c) {
    setActiveCats(p => p.includes(c) ? p.filter(x => x !== c) : [...p, c]);
  }
  const filtered = items.filter(i => {
    const matchCat = activeCats.length === 0 || activeCats.includes(i.category);
    const matchSearch = i.name.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  /* order status helpers */
  const statusSteps = ['pending', 'preparing', 'ready', 'completed'];
  function stepIdx(s) { return statusSteps.indexOf(s); }
  function statusColor(s) {
    return { pending: '#d4a059', preparing: '#5b8cb8', ready: '#6fa86f', completed: '#8b8b8b', cancelled: '#c25050' }[s] || '#999';
  }

  const heroImg = 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1400&h=500&fit=crop';

  return (
    <div style={{ background: C.cream, minHeight: '100vh', fontFamily: "'Inter', sans-serif" }}>

      {/* NAVBAR */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(253,248,243,0.92)', backdropFilter: 'blur(12px)',
        borderBottom: '1px solid ' + C.sand, padding: '0 0',
      }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              background: 'linear-gradient(135deg, ' + C.mocha + ', ' + C.espresso + ')',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontSize: 20, boxShadow: '0 4px 12px ' + C.mocha + '55',
            }}>{'\uD83C\uDF7D\uFE0F'}</div>
            <span style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 22, fontWeight: 700, color: C.bark, letterSpacing: '-0.5px' }}>MunchMate</span>
          </div>

          <div style={{ display: 'flex', gap: 4, background: C.linen, borderRadius: 30, padding: 4 }}>
            {[{ key: 'menu', icon: 'bi-grid-fill', label: 'Menu' },
              { key: 'cart', icon: 'bi-bag-fill', label: 'Cart (' + cart.length + ')' },
              { key: 'orders', icon: 'bi-receipt', label: 'Orders' }].map(t => (
              <button key={t.key} onClick={() => setTab(t.key)}
                style={{
                  border: 'none', borderRadius: 26, padding: '8px 20px',
                  fontWeight: 600, fontSize: 13, cursor: 'pointer',
                  background: tab === t.key ? C.white : 'transparent',
                  color: tab === t.key ? C.espresso : C.mocha,
                  boxShadow: tab === t.key ? '0 2px 8px rgba(0,0,0,0.08)' : 'none',
                  transition: 'all .2s', display: 'flex', alignItems: 'center', gap: 6,
                }}>
                <i className={'bi ' + t.icon} style={{ fontSize: 14 }} />
                {t.label}
              </button>
            ))}
          </div>

          <div ref={profileRef} style={{ position: 'relative' }}>
            <button onClick={() => setShowProfile(!showProfile)}
              style={{
                width: 40, height: 40, borderRadius: '50%',
                background: 'linear-gradient(135deg, ' + C.rose + ', ' + C.caramel + ')',
                border: '2px solid ' + C.sand, color: '#fff', fontWeight: 700, fontSize: 14,
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
              {(user?.displayName || user?.email || '?')[0].toUpperCase()}
            </button>
            {showProfile && (
              <div style={{
                position: 'absolute', right: 0, top: 50, minWidth: 220,
                background: C.white, borderRadius: 16, boxShadow: '0 12px 36px rgba(0,0,0,0.12)',
                border: '1px solid ' + C.sand, padding: 16, zIndex: 200,
              }}>
                <div style={{ fontWeight: 700, fontSize: 14, color: C.bark, marginBottom: 2 }}>{user?.displayName || 'Customer'}</div>
                <div style={{ fontSize: 12, color: C.mocha, marginBottom: 14 }}>{user?.email}</div>
                <button onClick={logout}
                  style={{
                    width: '100%', padding: '9px 0', border: 'none', borderRadius: 10,
                    background: 'linear-gradient(135deg, ' + C.rose + ', ' + C.caramel + ')',
                    color: '#fff', fontWeight: 600, fontSize: 13, cursor: 'pointer',
                  }}>
                  <i className="bi bi-box-arrow-right" style={{ marginRight: 6 }} />Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* HERO */}
      {tab === 'menu' && (
        <section style={{ maxWidth: 1200, margin: '0 auto', padding: '28px 24px 0' }}>
          <div style={{ position: 'relative', borderRadius: 24, overflow: 'hidden', height: 320, display: 'flex', alignItems: 'center' }}>
            <img src={heroImg} alt="hero" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(62,39,35,0.82) 0%, rgba(62,39,35,0.35) 60%, transparent 100%)' }} />
            <div style={{ position: 'relative', zIndex: 1, padding: '0 48px', maxWidth: 520 }}>
              <span style={{ display: 'inline-block', padding: '5px 14px', borderRadius: 20, background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(4px)', color: '#fff', fontSize: 12, fontWeight: 600, letterSpacing: 1, marginBottom: 14, textTransform: 'uppercase' }}>Welcome to MunchMate</span>
              <h1 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 38, fontWeight: 700, color: '#fff', lineHeight: 1.2, marginBottom: 10 }}>{'Delicious Meals,'}<br/>{'Made Fresh For You'}</h1>
              <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: 15, lineHeight: 1.6, marginBottom: 20 }}>Explore our menu of freshly prepared Filipino favorites - from savory classics to sweet treats.</p>
              <button onClick={() => document.getElementById('menu-section')?.scrollIntoView({ behavior: 'smooth' })}
                style={{ padding: '12px 28px', borderRadius: 30, border: 'none', background: 'linear-gradient(135deg, ' + C.caramel + ', ' + C.mocha + ')', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', boxShadow: '0 6px 20px ' + C.mocha + '44' }}>
                <i className="bi bi-arrow-down-circle" style={{ marginRight: 8 }} />Browse Menu
              </button>
            </div>
          </div>
        </section>
      )}

      {/* WHY CHOOSE US */}
      {tab === 'menu' && (
        <section style={{ maxWidth: 1200, margin: '0 auto', padding: '36px 24px 0' }}>
          <div style={{ textAlign: 'center', marginBottom: 28 }}>
            <h2 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 28, color: C.bark, fontWeight: 700 }}>Why Choose Us?</h2>
            <p style={{ color: C.mocha, fontSize: 14, marginTop: 6 }}>We bring the best canteen experience right to your fingertips</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 12 }}>
            {[
              { icon: '\uD83C\uDF73', title: 'Freshly Cooked', desc: 'Every dish is prepared fresh daily using quality ingredients' },
              { icon: '\u26A1', title: 'Quick Service', desc: 'Order ahead and skip the line - your meal will be ready when you are' },
              { icon: '\uD83D\uDCB0', title: 'Student-Friendly Prices', desc: 'Affordable meals that will not break the bank' },
              { icon: '\uD83D\uDCF1', title: 'Easy Ordering', desc: 'Browse, order, and pay - all from your phone or computer' },
            ].map((f, i) => (
              <div key={i} style={{ background: C.white, borderRadius: 20, padding: '28px 24px', textAlign: 'center', border: '1px solid ' + C.sand, transition: 'all .25s', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}
                onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = '0 8px 28px rgba(0,0,0,0.08)'; }}
                onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)'; }}>
                <div style={{ fontSize: 36, marginBottom: 12 }}>{f.icon}</div>
                <div style={{ fontWeight: 700, fontSize: 15, color: C.bark, marginBottom: 6 }}>{f.title}</div>
                <div style={{ fontSize: 13, color: C.mocha, lineHeight: 1.5 }}>{f.desc}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div id="menu-section" style={{ maxWidth: 1200, margin: '0 auto', padding: '28px 24px 60px' }}>

        {/* MENU TAB */}
        {tab === 'menu' && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
              <h2 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 26, fontWeight: 700, color: C.bark }}>
                <i className="bi bi-fire" style={{ color: C.caramel, marginRight: 8 }} />Our Menu
              </h2>
              <div style={{ position: 'relative', minWidth: 240 }}>
                <i className="bi bi-search" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: C.caramel, fontSize: 14 }} />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search dishes..."
                  style={{ width: '100%', padding: '10px 14px 10px 38px', borderRadius: 30, border: '1.5px solid ' + C.sand, background: C.white, fontSize: 13, color: C.bark, outline: 'none' }}
                  onFocus={e => { e.target.style.borderColor = C.caramel; }} onBlur={e => { e.target.style.borderColor = C.sand; }} />
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 24 }}>
              <button onClick={() => setActiveCats([])}
                style={{ padding: '7px 18px', borderRadius: 20, border: '1.5px solid ' + (activeCats.length === 0 ? C.espresso : C.sand), background: activeCats.length === 0 ? C.espresso : C.white, color: activeCats.length === 0 ? '#fff' : C.mocha, fontWeight: 600, fontSize: 12.5, cursor: 'pointer', transition: 'all .2s' }}>All</button>
              {cats.map(c => (
                <button key={c} onClick={() => toggleCat(c)}
                  style={{ padding: '7px 18px', borderRadius: 20, border: '1.5px solid ' + (activeCats.includes(c) ? C.espresso : C.sand), background: activeCats.includes(c) ? C.espresso : C.white, color: activeCats.includes(c) ? '#fff' : C.mocha, fontWeight: 600, fontSize: 12.5, cursor: 'pointer', transition: 'all .2s' }}>{c}</button>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 22 }}>
              {filtered.map(item => (
                <div key={item.id}
                  style={{ background: C.white, borderRadius: 20, overflow: 'hidden', border: '1px solid ' + C.sand, transition: 'all .25s', boxShadow: '0 2px 8px rgba(0,0,0,0.04)', cursor: 'pointer' }}
                  onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = '0 12px 32px rgba(0,0,0,0.10)'; }}
                  onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)'; }}>
                  <div style={{ height: 180, overflow: 'hidden', position: 'relative', background: C.linen }}>
                    {item.image ? (
                      <img src={item.image} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform .4s' }}
                        onMouseEnter={e => { e.target.style.transform = 'scale(1.06)'; }} onMouseLeave={e => { e.target.style.transform = 'scale(1)'; }} />
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: 48, opacity: 0.25 }}>{'\uD83C\uDF7D\uFE0F'}</div>
                    )}
                    <span style={{ position: 'absolute', top: 12, left: 12, padding: '4px 12px', borderRadius: 20, background: 'rgba(255,255,255,0.88)', backdropFilter: 'blur(4px)', fontSize: 11, fontWeight: 600, color: C.espresso }}>{item.category}</span>
                  </div>
                  <div style={{ padding: '16px 18px 18px' }}>
                    <h3 style={{ fontSize: 16, fontWeight: 700, color: C.bark, marginBottom: 4, fontFamily: "'Playfair Display', Georgia, serif" }}>{item.name}</h3>
                    {item.description && <p style={{ fontSize: 12.5, color: C.mocha, marginBottom: 12, lineHeight: 1.5 }}>{item.description}</p>}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 20, fontWeight: 800, color: C.espresso }}>{'\u20B1'}{Number(item.price).toFixed(2)}</span>
                      <button onClick={(e) => { e.stopPropagation(); addToCart(item); }}
                        style={{ padding: '8px 18px', borderRadius: 24, border: 'none', background: 'linear-gradient(135deg, ' + C.mocha + ', ' + C.espresso + ')', color: '#fff', fontWeight: 600, fontSize: 12.5, cursor: 'pointer', boxShadow: '0 4px 14px ' + C.espresso + '33', transition: 'all .2s', display: 'flex', alignItems: 'center', gap: 6 }}
                        onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.04)'; }} onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; }}>
                        <i className="bi bi-bag-plus-fill" style={{ fontSize: 13 }} />Add
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {filtered.length === 0 && (
              <div style={{ textAlign: 'center', padding: '56px 24px', color: C.mocha }}>
                <i className="bi bi-search" style={{ fontSize: 44, opacity: 0.2, display: 'block', marginBottom: 14 }} />
                <div style={{ fontWeight: 600, fontSize: 16 }}>No dishes found</div>
                <div style={{ fontSize: 13, marginTop: 4 }}>Try a different search or category</div>
              </div>
            )}
          </>
        )}

        {/* CART TAB */}
        {tab === 'cart' && (
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 26, fontWeight: 700, color: C.bark, marginBottom: 24 }}>
              <i className="bi bi-bag-fill" style={{ color: C.caramel, marginRight: 8 }} />Your Cart
            </h2>
            {cart.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '64px 24px', background: C.white, borderRadius: 24, border: '1px solid ' + C.sand }}>
                <i className="bi bi-bag" style={{ fontSize: 56, color: C.sand, display: 'block', marginBottom: 16 }} />
                <div style={{ fontWeight: 700, fontSize: 18, color: C.bark, marginBottom: 6 }}>Your cart is empty</div>
                <p style={{ fontSize: 13.5, color: C.mocha, marginBottom: 20 }}>Browse our delicious menu and add items to get started!</p>
                <button onClick={() => setTab('menu')}
                  style={{ padding: '10px 28px', borderRadius: 30, border: 'none', background: 'linear-gradient(135deg, ' + C.caramel + ', ' + C.mocha + ')', color: '#fff', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>
                  <i className="bi bi-arrow-left" style={{ marginRight: 8 }} />Browse Menu
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 24, alignItems: 'start' }}>
                <div style={{ background: C.white, borderRadius: 20, border: '1px solid ' + C.sand, overflow: 'hidden' }}>
                  {cart.map((c, i) => (
                    <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px', borderBottom: i < cart.length - 1 ? '1px solid ' + C.linen : 'none' }}>
                      <div style={{ width: 64, height: 64, borderRadius: 14, overflow: 'hidden', background: C.linen, flexShrink: 0 }}>
                        {c.image ? <img src={c.image} alt={c.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> :
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: 24, opacity: 0.3 }}>{'\uD83C\uDF7D\uFE0F'}</div>}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 14, color: C.bark }}>{c.name}</div>
                        <div style={{ fontSize: 12, color: C.mocha }}>{'\u20B1'}{Number(c.price).toFixed(2)} each</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button onClick={() => changeQty(c.id, -1)} style={{ width: 32, height: 32, borderRadius: 10, border: '1.5px solid ' + C.sand, background: C.cream, cursor: 'pointer', fontWeight: 700, fontSize: 16, color: C.espresso, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{'\u2212'}</button>
                        <span style={{ fontWeight: 700, fontSize: 15, color: C.bark, minWidth: 24, textAlign: 'center' }}>{c.qty}</span>
                        <button onClick={() => changeQty(c.id, 1)} style={{ width: 32, height: 32, borderRadius: 10, border: '1.5px solid ' + C.sand, background: C.cream, cursor: 'pointer', fontWeight: 700, fontSize: 16, color: C.espresso, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+</button>
                      </div>
                      <div style={{ fontWeight: 800, fontSize: 15, color: C.espresso, minWidth: 80, textAlign: 'right' }}>{'\u20B1'}{(Number(c.price) * c.qty).toFixed(2)}</div>
                    </div>
                  ))}
                </div>

                <div style={{ background: C.white, borderRadius: 20, border: '1px solid ' + C.sand, padding: 24, position: 'sticky', top: 100 }}>
                  <h3 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 18, fontWeight: 700, color: C.bark, marginBottom: 18 }}>Order Summary</h3>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13.5, color: C.mocha }}>
                    <span>{'Subtotal (' + cart.reduce((s, c) => s + c.qty, 0) + ' items)'}</span>
                    <span>{'\u20B1'}{cartTotal.toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13.5, color: C.mocha }}><span>Service Fee</span><span>Free</span></div>
                  <hr style={{ border: 'none', borderTop: '1px dashed ' + C.sand, margin: '14px 0' }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20, fontWeight: 800, color: C.bark, marginBottom: 22 }}>
                    <span>Total</span><span>{'\u20B1'}{cartTotal.toFixed(2)}</span>
                  </div>
                  <button onClick={placeOrderDirect}
                    style={{ width: '100%', padding: '12px 0', borderRadius: 14, border: 'none', background: 'linear-gradient(135deg, ' + C.mocha + ', ' + C.espresso + ')', color: '#fff', fontWeight: 700, fontSize: 14.5, cursor: 'pointer', marginBottom: 10, boxShadow: '0 4px 16px ' + C.espresso + '33' }}>
                    <i className="bi bi-cash-coin" style={{ marginRight: 8 }} />Pay with Cash
                  </button>
                  <button onClick={handleCheckout}
                    style={{ width: '100%', padding: '12px 0', borderRadius: 14, border: '1.5px solid ' + C.sage, background: '#e8f5e9', color: '#2e7d32', fontWeight: 700, fontSize: 14.5, cursor: 'pointer' }}>
                    <i className="bi bi-phone" style={{ marginRight: 8 }} />Pay with Maya
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ORDERS TAB */}
        {tab === 'orders' && (
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 26, fontWeight: 700, color: C.bark, marginBottom: 24 }}>
              <i className="bi bi-receipt" style={{ color: C.caramel, marginRight: 8 }} />My Orders
            </h2>
            {orders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '64px 24px', background: C.white, borderRadius: 24, border: '1px solid ' + C.sand }}>
                <i className="bi bi-receipt" style={{ fontSize: 56, color: C.sand, display: 'block', marginBottom: 16 }} />
                <div style={{ fontWeight: 700, fontSize: 18, color: C.bark }}>No orders yet</div>
                <p style={{ fontSize: 13.5, color: C.mocha, marginTop: 6 }}>Place your first order to see it here!</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {orders.map(o => {
                  const si = stepIdx(o.status);
                  return (
                    <div key={o.id} style={{ background: C.white, borderRadius: 20, border: '1px solid ' + C.sand, overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 22px', borderBottom: '1px solid ' + C.linen, flexWrap: 'wrap', gap: 8 }}>
                        <div>
                          <span style={{ fontWeight: 700, fontSize: 14, color: C.bark }}>{'Order #' + o.id.slice(-6).toUpperCase()}</span>
                          <span style={{ fontSize: 12, color: C.mocha, marginLeft: 12 }}>{o.createdAt?.toDate ? o.createdAt.toDate().toLocaleString() : '\u2014'}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ padding: '4px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700, background: statusColor(o.status) + '18', color: statusColor(o.status) }}>{o.status}</span>
                          <span style={{ fontSize: 12, color: C.mocha, background: C.linen, padding: '4px 10px', borderRadius: 8, fontWeight: 600 }}>{o.paymentMethod || 'Cash'}</span>
                        </div>
                      </div>

                      {o.status !== 'cancelled' && (
                        <div style={{ padding: '20px 32px 8px', display: 'flex', justifyContent: 'space-between', position: 'relative' }}>
                          <div style={{ position: 'absolute', top: 38, left: '12%', right: '12%', height: 3, background: C.linen, borderRadius: 2 }} />
                          <div style={{ position: 'absolute', top: 38, left: '12%', height: 3, borderRadius: 2, width: (Math.max(0, si) / (statusSteps.length - 1) * 76) + '%', background: 'linear-gradient(90deg, ' + C.sage + ', ' + C.mocha + ')', transition: 'width .5s' }} />
                          {statusSteps.map((s, idx) => (
                            <div key={s} style={{ textAlign: 'center', flex: 1, position: 'relative', zIndex: 1 }}>
                              <div style={{
                                width: 30, height: 30, borderRadius: '50%', margin: '0 auto 6px',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: 12, fontWeight: 700,
                                background: idx <= si ? (idx < si ? C.sage : C.mocha) : C.white,
                                border: idx <= si ? 'none' : '2px solid ' + C.sand,
                                color: idx <= si ? '#fff' : C.mocha,
                                boxShadow: idx === si ? '0 0 0 4px ' + C.mocha + '22' : 'none', transition: 'all .3s',
                              }}>
                                {idx < si ? <i className="bi bi-check" /> : idx + 1}
                              </div>
                              <div style={{ fontSize: 11, fontWeight: 600, color: idx <= si ? C.bark : C.caramel }}>{s}</div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div style={{ padding: '14px 22px 18px' }}>
                        {o.items?.map((it, idx) => (
                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', fontSize: 13, color: C.mocha }}>
                            <span>{it.name + ' \u00D7 ' + it.quantity}</span>
                            <span style={{ fontWeight: 600 }}>{'\u20B1'}{(Number(it.price) * it.quantity).toFixed(2)}</span>
                          </div>
                        ))}
                        <hr style={{ border: 'none', borderTop: '1px dashed ' + C.sand, margin: '10px 0' }} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 16, color: C.bark }}>
                          <span>Total</span><span>{'\u20B1'}{(o.totalAmount || 0).toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* FLOATING CART BUTTON */}
      {tab === 'menu' && cart.length > 0 && (
        <button onClick={() => setTab('cart')}
          style={{
            position: 'fixed', bottom: 28, right: 28, zIndex: 200,
            width: 60, height: 60, borderRadius: '50%',
            background: 'linear-gradient(135deg, ' + C.mocha + ', ' + C.espresso + ')',
            color: '#fff', border: 'none', cursor: 'pointer', fontSize: 22,
            boxShadow: '0 8px 28px ' + C.espresso + '55',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all .2s', animation: 'cartPulse 2s infinite',
          }}>
          <i className="bi bi-bag-fill" />
          <span style={{
            position: 'absolute', top: -4, right: -4,
            background: '#e53935', color: '#fff', fontWeight: 800,
            fontSize: 11, width: 22, height: 22, borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 2px 6px rgba(229,57,53,0.4)',
          }}>{cart.reduce((s, c) => s + c.qty, 0)}</span>
        </button>
      )}

      {/* SUCCESS MODAL */}
      <ModalReact show={showSuccess} onClose={() => setShowSuccess(false)} size="sm" staticBackdrop>
        <div style={{ textAlign: 'center', padding: '24px 0' }}>
          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: 'linear-gradient(135deg, ' + C.sage + ', #6fa86f)',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            marginBottom: 18, boxShadow: '0 8px 24px ' + C.sage + '44',
          }}>
            <i className="bi bi-check-lg" style={{ fontSize: 36, color: '#fff' }} />
          </div>
          <h4 style={{ fontFamily: "'Playfair Display', Georgia, serif", color: C.bark, fontSize: 22, marginBottom: 6 }}>Order Placed!</h4>
          <p style={{ color: C.mocha, fontSize: 14 }}>Your order has been received and is being prepared.</p>
        </div>
      </ModalReact>

      {/* MAYA PAYMENT MODAL */}
      <ModalReact show={showMaya} onClose={closeMaya} size="sm" staticBackdrop>
        <div style={{ padding: 0, borderRadius: 16, overflow: 'hidden' }}>

          {/* ── Green header ── */}
          <div style={{ background: 'linear-gradient(135deg, #00b900, #009d00)', padding: '18px 20px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>💳</div>
              <div>
                <div style={{ color: '#fff', fontWeight: 800, fontSize: 16 }}>Maya</div>
                <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 10 }}>Secure Payment Gateway</div>
              </div>
            </div>
            {mayaStep !== 6 && mayaStep !== 7 && (
              <button onClick={closeMaya} style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: 8, width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff', fontSize: 14 }}>
                <i className="bi bi-x-lg" />
              </button>
            )}
          </div>

          {/* ── Step dots ── */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 6, padding: '14px 0 6px', background: '#f0fdf4' }}>
            {[1,2,3,4,5,6,7].map(s => (
              <div key={s} style={{ width: s === mayaStep ? 20 : 7, height: 7, borderRadius: 4, background: s <= mayaStep ? '#00b900' : '#d1fae5', transition: 'all .3s' }} />
            ))}
          </div>

          <div style={{ padding: '16px 24px 24px' }}>

            {/* ── STEP 1: Review order ── */}
            {mayaStep === 1 && (
              <div>
                <div style={{ textAlign: 'center', marginBottom: 16 }}>
                  <h5 style={{ fontFamily: "'Playfair Display',serif", color: C.bark, fontSize: 18, marginBottom: 4 }}>Review Your Order</h5>
                  <p style={{ fontSize: 12.5, color: C.mocha }}>Confirm before choosing a payment method</p>
                </div>
                <div style={{ background: C.linen, borderRadius: 14, padding: 16, marginBottom: 14 }}>
                  {mayaPending?.items.map((it, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: C.mocha, marginBottom: 5 }}>
                      <span><span style={{ fontWeight: 700, color: C.bark }}>{it.quantity}×</span> {it.name}</span>
                      <span style={{ fontWeight: 600 }}>₱{(it.price * it.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                  <hr style={{ border: 'none', borderTop: '1px dashed ' + C.sand, margin: '10px 0' }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 17, color: C.bark }}>
                    <span>Total</span><span style={{ color: '#00b900' }}>₱{mayaPending?.total.toFixed(2)}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: '#f0fdf0', borderRadius: 12, marginBottom: 16, border: '1px solid #dcfce7' }}>
                  <span style={{ fontSize: 20 }}>🍽️</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13, color: C.bark }}>MunchMate Canteen</div>
                    <div style={{ fontSize: 11, color: '#15803d' }}>Verified Merchant</div>
                  </div>
                  <i className="bi bi-patch-check-fill" style={{ color: '#00b900', fontSize: 16, marginLeft: 'auto' }} />
                </div>
                {mayaError && <div style={{ color: '#e53935', fontSize: 12, marginBottom: 10, textAlign: 'center' }}>{mayaError}</div>}
                <button onClick={() => { setMayaError(''); setMayaStep(2); }}
                  style={{ width: '100%', padding: '13px 0', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#00b900,#009d00)', color: '#fff', fontWeight: 700, fontSize: 14.5, cursor: 'pointer', boxShadow: '0 4px 16px rgba(0,185,0,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <i className="bi bi-arrow-right-circle-fill" />Continue to Payment
                </button>
                <div style={{ textAlign: 'center', marginTop: 10, fontSize: 11, color: C.caramel }}>
                  <i className="bi bi-shield-lock-fill" style={{ marginRight: 4 }} />256-bit SSL encrypted
                </div>
              </div>
            )}

            {/* ── STEP 2: Choose method ── */}
            {mayaStep === 2 && (
              <div>
                <div style={{ textAlign: 'center', marginBottom: 18 }}>
                  <h5 style={{ fontFamily: "'Playfair Display',serif", color: C.bark, fontSize: 18, marginBottom: 4 }}>Choose Payment Method</h5>
                  <p style={{ fontSize: 12.5, color: C.mocha }}>How would you like to pay <strong style={{ color: '#00b900' }}>₱{mayaPending?.total.toFixed(2)}</strong>?</p>
                </div>
                {[
                  { id: 'card', icon: '💳', title: 'Credit / Debit Card', sub: 'Visa, Mastercard, JCB' },
                  { id: 'qr',   icon: '📲', title: 'QR Code (Maya App)', sub: 'Scan with Maya / GCash / InstaPay' },
                ].map(m => (
                  <button key={m.id} onClick={() => mayaSelectMethod(m.id)}
                    style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 14, padding: '16px 18px', borderRadius: 14, border: '2px solid ' + (mayaMethod === m.id ? '#00b900' : C.sand), background: mayaMethod === m.id ? '#f0fdf4' : C.white, marginBottom: 12, cursor: 'pointer', transition: 'all .2s', textAlign: 'left' }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = '#00b900'; e.currentTarget.style.background = '#f0fdf4'; }}
                    onMouseLeave={e => { if (mayaMethod !== m.id) { e.currentTarget.style.borderColor = C.sand; e.currentTarget.style.background = C.white; } }}>
                    <span style={{ fontSize: 28 }}>{m.icon}</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: C.bark }}>{m.title}</div>
                      <div style={{ fontSize: 12, color: C.mocha }}>{m.sub}</div>
                    </div>
                    <i className="bi bi-chevron-right" style={{ marginLeft: 'auto', color: C.caramel }} />
                  </button>
                ))}
                <div style={{ textAlign: 'center', marginTop: 6, fontSize: 11, color: C.caramel }}>
                  <i className="bi bi-shield-lock-fill" style={{ marginRight: 4 }} />Your payment info is never stored
                </div>
              </div>
            )}

            {/* ── STEP 3: QR code ── */}
            {mayaStep === 3 && (
              <div style={{ textAlign: 'center' }}>
                <h5 style={{ fontFamily: "'Playfair Display',serif", color: C.bark, fontSize: 18, marginBottom: 4 }}>Scan to Pay</h5>
                <p style={{ fontSize: 12.5, color: C.mocha, marginBottom: 14 }}>Open Maya app → Scan QR</p>
                <div style={{ display: 'inline-block', padding: 18, background: '#fff', borderRadius: 20, border: '2px solid #e8f5e9', boxShadow: '0 8px 32px rgba(0,185,0,.1)', position: 'relative', marginBottom: 12 }}>
                  <div style={{ position: 'absolute', top: -11, left: '50%', transform: 'translateX(-50%)', background: 'linear-gradient(135deg,#00b900,#009d00)', color: '#fff', fontSize: 10, fontWeight: 700, padding: '3px 12px', borderRadius: 20 }}>MAYA PAY</div>
                  <QRCodeSVG value={mayaQrUrl} size={190} level="H" fgColor="#1a1a1a" bgColor="#ffffff"
                    imageSettings={{ src: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#00b900"/><text x="20" y="27" text-anchor="middle" font-size="22" fill="white">M</text></svg>'), height: 30, width: 30, excavate: true }} />
                  <div style={{ marginTop: 10, padding: '6px 14px', background: '#f0fdf0', borderRadius: 10, fontWeight: 800, fontSize: 18, color: '#009d00' }}>₱{mayaPending?.total.toFixed(2)}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 12 }}>
                  <i className="bi bi-clock" style={{ color: mayaTimer < 60 ? '#e53935' : C.caramel }} />
                  <span style={{ fontSize: 13, fontWeight: 600, color: mayaTimer < 60 ? '#e53935' : C.mocha }}>Expires in {fmtCountdown(mayaTimer)}</span>
                </div>
                <div style={{ background: C.linen, borderRadius: 10, padding: '10px 14px', marginBottom: 14, fontSize: 12, textAlign: 'left' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: C.mocha }}>Ref No.</span><span style={{ fontWeight: 700, fontFamily: 'monospace' }}>{mayaPending?.txnId}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: C.mocha }}>Merchant</span><span style={{ fontWeight: 600 }}>MunchMate Canteen</span></div>
                </div>
                {mayaError && <div style={{ color: '#e53935', fontSize: 12, marginBottom: 10 }}>{mayaError}</div>}
                <button onClick={mayaSimulatePayment}
                  style={{ width: '100%', padding: '13px 0', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#00b900,#009d00)', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <i className="bi bi-check2-circle" />I've Scanned &amp; Paid (Demo)
                </button>
              </div>
            )}

            {/* ── STEP 4: Card details ── */}
            {mayaStep === 4 && (
              <div>
                <h5 style={{ fontFamily: "'Playfair Display',serif", color: C.bark, fontSize: 18, marginBottom: 4 }}>Card Details</h5>
                <p style={{ fontSize: 12, color: C.mocha, marginBottom: 14 }}>Demo card: <code style={{ background: C.linen, padding: '1px 6px', borderRadius: 4 }}>4111 1111 1111 1111</code> · Any future date · Any 3-digit CVV</p>

                {/* Card visual */}
                <div style={{ perspective: 600, marginBottom: 18 }}>
                  <div style={{ position: 'relative', height: 160, transition: 'transform .6s', transformStyle: 'preserve-3d', transform: cardFlip ? 'rotateY(180deg)' : 'rotateY(0deg)' }}>
                    {/* Front */}
                    <div style={{ position: 'absolute', inset: 0, borderRadius: 16, background: 'linear-gradient(135deg,#00b900 0%,#007a00 100%)', padding: '20px 22px', backfaceVisibility: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 8px 28px rgba(0,185,0,.25)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: 'rgba(255,255,255,.8)', fontSize: 13, fontWeight: 700, letterSpacing: 1 }}>MAYA</span>
                        <div style={{ display: 'flex', gap: -6 }}>
                          <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(255,255,255,.4)' }} />
                          <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(255,255,255,.25)', marginLeft: -10 }} />
                        </div>
                      </div>
                      <div style={{ fontFamily: 'monospace', fontSize: 17, letterSpacing: 3, color: '#fff', fontWeight: 600 }}>
                        {(cardNum || '•••• •••• •••• ••••')}
                      </div>
                      <div style={{ display: 'flex', gap: 32 }}>
                        <div>
                          <div style={{ fontSize: 9, color: 'rgba(255,255,255,.6)', letterSpacing: 1, marginBottom: 2 }}>CARD HOLDER</div>
                          <div style={{ fontSize: 13, color: '#fff', fontWeight: 600, textTransform: 'uppercase' }}>{cardName || 'YOUR NAME'}</div>
                        </div>
                        <div>
                          <div style={{ fontSize: 9, color: 'rgba(255,255,255,.6)', letterSpacing: 1, marginBottom: 2 }}>EXPIRES</div>
                          <div style={{ fontSize: 13, color: '#fff', fontWeight: 600 }}>{cardExp || 'MM/YY'}</div>
                        </div>
                      </div>
                    </div>
                    {/* Back */}
                    <div style={{ position: 'absolute', inset: 0, borderRadius: 16, background: 'linear-gradient(135deg,#1a5c1a,#00b900)', backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', overflow: 'hidden', boxShadow: '0 8px 28px rgba(0,185,0,.25)' }}>
                      <div style={{ height: 40, background: 'rgba(0,0,0,.35)', margin: '24px 0 16px' }} />
                      <div style={{ padding: '0 22px', display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ flex: 1, height: 36, background: 'rgba(255,255,255,.85)', borderRadius: 4 }} />
                        <div style={{ background: 'rgba(255,255,255,.9)', borderRadius: 6, padding: '6px 14px', fontFamily: 'monospace', fontSize: 15, fontWeight: 700, letterSpacing: 3 }}>{cardCvv || '•••'}</div>
                      </div>
                      <div style={{ padding: '8px 22px', fontSize: 10, color: 'rgba(255,255,255,.6)', textAlign: 'right' }}>CVV</div>
                    </div>
                  </div>
                </div>

                {/* Form */}
                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontSize: 11.5, fontWeight: 600, color: C.mocha, display: 'block', marginBottom: 5 }}>Card Number</label>
                  <input value={cardNum} onChange={e => setCardNum(fmtCardNum(e.target.value))} placeholder="1234 5678 9012 3456" maxLength={19}
                    style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1.5px solid ' + C.sand, background: C.white, fontSize: 14, fontFamily: 'monospace', letterSpacing: 2, outline: 'none', boxSizing: 'border-box' }}
                    onFocus={e => { e.target.style.borderColor = '#00b900'; setCardFlip(false); }}
                    onBlur={e => e.target.style.borderColor = C.sand} />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontSize: 11.5, fontWeight: 600, color: C.mocha, display: 'block', marginBottom: 5 }}>Cardholder Name</label>
                  <input value={cardName} onChange={e => setCardName(e.target.value.toUpperCase())} placeholder="JUAN DELA CRUZ"
                    style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1.5px solid ' + C.sand, background: C.white, fontSize: 13, letterSpacing: 1, outline: 'none', boxSizing: 'border-box' }}
                    onFocus={e => { e.target.style.borderColor = '#00b900'; setCardFlip(false); }}
                    onBlur={e => e.target.style.borderColor = C.sand} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 600, color: C.mocha, display: 'block', marginBottom: 5 }}>Expiry Date</label>
                    <input value={cardExp} onChange={e => setCardExp(fmtExpiry(e.target.value))} placeholder="MM/YY" maxLength={5}
                      style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1.5px solid ' + C.sand, background: C.white, fontSize: 14, fontFamily: 'monospace', outline: 'none', boxSizing: 'border-box' }}
                      onFocus={e => { e.target.style.borderColor = '#00b900'; setCardFlip(false); }}
                      onBlur={e => e.target.style.borderColor = C.sand} />
                  </div>
                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 600, color: C.mocha, display: 'block', marginBottom: 5 }}>CVV</label>
                    <input value={cardCvv} onChange={e => setCardCvv(e.target.value.replace(/\D/g,'').slice(0,4))} placeholder="•••" maxLength={4} type="password"
                      style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1.5px solid ' + C.sand, background: C.white, fontSize: 14, fontFamily: 'monospace', outline: 'none', boxSizing: 'border-box' }}
                      onFocus={e => { e.target.style.borderColor = '#00b900'; setCardFlip(true); }}
                      onBlur={e => { e.target.style.borderColor = C.sand; setCardFlip(false); }} />
                  </div>
                </div>
                {mayaError && <div style={{ color: '#e53935', fontSize: 12, marginBottom: 10 }}>{mayaError}</div>}
                <button onClick={handleCardSubmit}
                  style={{ width: '100%', padding: '13px 0', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#00b900,#009d00)', color: '#fff', fontWeight: 700, fontSize: 14.5, cursor: 'pointer', boxShadow: '0 4px 16px rgba(0,185,0,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <i className="bi bi-send-fill" />Pay ₱{mayaPending?.total.toFixed(2)}
                </button>
                <div style={{ textAlign: 'center', marginTop: 10, fontSize: 11, color: C.caramel }}>
                  <i className="bi bi-shield-lock-fill" style={{ marginRight: 4 }} />Your card is never stored
                </div>
              </div>
            )}

            {/* ── STEP 5: OTP ── */}
            {mayaStep === 5 && (
              <div style={{ textAlign: 'center' }}>
                <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg,#00b900,#009d00)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14, boxShadow: '0 6px 20px rgba(0,185,0,.25)' }}>
                  <i className="bi bi-phone-fill" style={{ fontSize: 28, color: '#fff' }} />
                </div>
                <h5 style={{ fontFamily: "'Playfair Display',serif", color: C.bark, fontSize: 18, marginBottom: 6 }}>OTP Verification</h5>
                <p style={{ fontSize: 12.5, color: C.mocha, marginBottom: 4 }}>A 6-digit OTP was sent to your registered mobile number</p>
                <div style={{ background: '#f0fdf4', borderRadius: 10, padding: '8px 16px', display: 'inline-block', marginBottom: 20, border: '1px solid #dcfce7' }}>
                  <span style={{ fontSize: 11, color: '#15803d', fontWeight: 600 }}>
                    <i className="bi bi-info-circle me-1" />Demo OTP: enter any 6 digits (e.g. <strong>123456</strong>)
                  </span>
                </div>

                {/* 6 OTP boxes */}
                <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 20 }}>
                  {[0,1,2,3,4,5].map(i => (
                    <input key={i} id={'otp-' + i}
                      value={otpVal[i] || ''}
                      maxLength={1}
                      onChange={e => {
                        const v = e.target.value.replace(/\D/,'');
                        const arr = (otpVal + '      ').split('');
                        arr[i] = v;
                        setOtpVal(arr.join('').slice(0,6).trimEnd());
                        if (v && i < 5) document.getElementById('otp-' + (i+1))?.focus();
                      }}
                      onKeyDown={e => { if (e.key === 'Backspace' && !otpVal[i] && i > 0) document.getElementById('otp-' + (i-1))?.focus(); }}
                      style={{ width: 44, height: 52, borderRadius: 10, border: '2px solid ' + (otpVal[i] ? '#00b900' : C.sand), textAlign: 'center', fontSize: 22, fontWeight: 700, fontFamily: 'monospace', outline: 'none', background: otpVal[i] ? '#f0fdf4' : C.white, color: C.bark, transition: 'all .2s' }}
                      onFocus={e => e.target.style.borderColor = '#00b900'}
                      onBlur={e => { if (!otpVal[i]) e.target.style.borderColor = C.sand; }}
                    />
                  ))}
                </div>

                <div style={{ marginBottom: 16, fontSize: 12, color: C.mocha }}>
                  {otpTimer > 0
                    ? <span>Resend OTP in <strong style={{ color: '#00b900' }}>{otpTimer}s</strong></span>
                    : <button onClick={() => { setOtpTimer(60); setOtpVal(''); }} style={{ background: 'none', border: 'none', color: '#009d00', fontWeight: 700, cursor: 'pointer', fontSize: 12 }}>Resend OTP</button>
                  }
                </div>

                {mayaError && <div style={{ color: '#e53935', fontSize: 12, marginBottom: 10 }}>{mayaError}</div>}
                <button onClick={handleOtpSubmit}
                  style={{ width: '100%', padding: '13px 0', borderRadius: 12, border: 'none', background: otpVal.replace(/\s/g,'').length === 6 ? 'linear-gradient(135deg,#00b900,#009d00)' : C.sand, color: '#fff', fontWeight: 700, fontSize: 14.5, cursor: otpVal.replace(/\s/g,'').length === 6 ? 'pointer' : 'not-allowed', boxShadow: otpVal.replace(/\s/g,'').length === 6 ? '0 4px 16px rgba(0,185,0,.3)' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, transition: 'all .2s' }}>
                  <i className="bi bi-lock-fill" />Verify &amp; Pay
                </button>
              </div>
            )}

            {/* ── STEP 6: Processing ── */}
            {mayaStep === 6 && (
              <div style={{ textAlign: 'center', padding: '28px 0' }}>
                <div style={{ position: 'relative', width: 72, height: 72, margin: '0 auto 20px' }}>
                  <div style={{ width: 72, height: 72, borderRadius: '50%', border: '4px solid #e8f5e9', borderTopColor: '#00b900', animation: 'mayaSpin 1s linear infinite' }} />
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26 }}>💳</div>
                </div>
                <h5 style={{ fontFamily: "'Playfair Display',serif", color: C.bark, fontSize: 18, marginBottom: 6 }}>Processing Payment</h5>
                <p style={{ fontSize: 13, color: C.mocha, marginBottom: 4 }}>Verifying your payment with Maya...</p>
                <p style={{ fontSize: 11, color: C.caramel }}>Please do not close this window</p>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 20 }}>
                  {['Validating','Authorizing','Confirming'].map((s,i) => (
                    <div key={s} style={{ fontSize: 10, color: '#15803d', background: '#f0fdf4', padding: '4px 10px', borderRadius: 20, border: '1px solid #dcfce7', animation: 'fadeInUp .4s ease ' + (i*.15) + 's both' }}>{s}</div>
                  ))}
                </div>
              </div>
            )}

            {/* ── STEP 7: Success ── */}
            {mayaStep === 7 && (
              <div style={{ textAlign: 'center', padding: '20px 0' }}>
                <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'linear-gradient(135deg,#dcfce7,#bbf7d0)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14, boxShadow: '0 8px 28px rgba(0,185,0,.15)', animation: 'mayaSuccessPop .5s cubic-bezier(.18,.89,.32,1.28)' }}>
                  <i className="bi bi-check-circle-fill" style={{ fontSize: 42, color: '#00b900' }} />
                </div>
                <h5 style={{ fontFamily: "'Playfair Display',serif", color: C.bark, fontSize: 20, marginBottom: 6 }}>Payment Successful!</h5>
                <p style={{ fontSize: 13, color: C.mocha, marginBottom: 16 }}>Your order is now being prepared 🎉</p>
                <div style={{ background: '#f0fdf0', borderRadius: 14, padding: '16px 18px', border: '1px solid #dcfce7', textAlign: 'left' }}>
                  {[
                    ['Amount Paid', '₱' + (mayaPending?.total.toFixed(2) ?? '0.00'), '#009d00'],
                    ['Payment Method', mayaMethod === 'card' ? '💳 Credit / Debit Card' : '📲 Maya QR', C.bark],
                    ['Reference No.', mayaPending?.txnId ?? '—', C.bark],
                    ['Merchant', 'MunchMate Canteen', C.bark],
                  ].map(([label, val, col]) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 8 }}>
                      <span style={{ color: C.mocha }}>{label}</span>
                      <span style={{ fontWeight: 700, color: col, fontFamily: label === 'Reference No.' ? 'monospace' : 'inherit', fontSize: label === 'Reference No.' ? 11 : 12.5 }}>{val}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        </div>
      </ModalReact>

      <style>{`
        @keyframes cartPulse { 0%,100%{ transform:scale(1) } 50%{ transform:scale(1.06) } }
        @keyframes mayaSpin  { to{ transform:rotate(360deg) } }
        @keyframes mayaSuccessPop { 0%{ transform:scale(0.3);opacity:0 } 100%{ transform:scale(1);opacity:1 } }
        @keyframes fadeInUp  { from{ opacity:0;transform:translateY(8px) } to{ opacity:1;transform:translateY(0) } }
      `}</style>
    </div>
  );
}
