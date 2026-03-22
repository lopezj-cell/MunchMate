import { useState, useRef, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { register, getAuthError } from '../services/authService'

/* ── colour tokens (matching Customer page) ── */
const C = {
  cream: '#fdf8f3', linen: '#f5ebe0', sand: '#e8d5c4',
  caramel: '#c8a882', mocha: '#8b6f4e', espresso: '#5c4033',
  bark: '#3e2723', white: '#ffffff', rose: '#d4a59a', sage: '#a3b18a',
}

const FLOATERS = [
  { emoji: '🍳', size: 44, x: 7, y: 10 },
  { emoji: '🍕', size: 38, x: 88, y: 6 },
  { emoji: '☕', size: 42, x: 92, y: 78 },
  { emoji: '🍰', size: 34, x: 5, y: 82 },
  { emoji: '🍜', size: 40, x: 12, y: 48 },
  { emoji: '🥤', size: 32, x: 82, y: 42 },
  { emoji: '🍱', size: 46, x: 48, y: 4 },
  { emoji: '🧁', size: 30, x: 78, y: 90 },
]

export default function Register() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 })
  const [focusField, setFocusField] = useState(null)
  const wrapperRef = useRef(null)
  const navigate = useNavigate()

  const handleMouse = useCallback((e) => {
    if (!wrapperRef.current) return
    const rect = wrapperRef.current.getBoundingClientRect()
    setMouse({ x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height })
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (password !== confirm) { setError('Passwords do not match.'); return }
    setLoading(true); setError('')
    try {
      await register(email, password, name)
      navigate('/customer')
    } catch (err) {
      setError(getAuthError(err))
      setLoading(false)
    }
  }

  const inputStyle = (field) => ({
    display: 'flex', alignItems: 'center',
    border: `2px solid ${focusField === field ? C.caramel : C.sand}`,
    borderRadius: 14, overflow: 'hidden', background: C.white,
    transition: 'border-color 0.2s, box-shadow 0.2s',
    boxShadow: focusField === field ? `0 0 0 4px ${C.caramel}15` : 'none',
  })

  const iconStyle = (field) => ({
    padding: '0 14px', display: 'flex', alignItems: 'center',
    color: focusField === field ? C.espresso : C.caramel, transition: 'color 0.2s',
  })

  const fieldStyle = {
    flex: 1, border: 'none', outline: 'none', padding: '12px 14px 12px 0',
    fontSize: 14, color: C.bark, background: 'transparent',
  }

  return (
    <div
      ref={wrapperRef}
      onMouseMove={handleMouse}
      style={{
        minHeight: '100vh',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: `radial-gradient(ellipse at ${mouse.x * 100}% ${mouse.y * 100}%, ${C.linen} 0%, ${C.cream} 50%, #f0e6d6 100%)`,
        position: 'relative', overflow: 'hidden',
        fontFamily: "'Inter', -apple-system, sans-serif",
        transition: 'background 0.3s ease',
      }}
    >
      {/* Mouse glow */}
      <div style={{
        position: 'fixed',
        left: `calc(${mouse.x * 100}% - 150px)`, top: `calc(${mouse.y * 100}% - 150px)`,
        width: 300, height: 300, borderRadius: '50%',
        background: `radial-gradient(circle, ${C.caramel}25 0%, transparent 70%)`,
        pointerEvents: 'none', transition: 'left 0.15s ease-out, top 0.15s ease-out', zIndex: 1,
      }} />

      {/* Floating food */}
      {FLOATERS.map((f, i) => {
        const ox = (mouse.x - 0.5) * (i % 2 === 0 ? 28 : -22)
        const oy = (mouse.y - 0.5) * (i % 2 === 0 ? -22 : 28)
        return (
          <div key={i} style={{
            position: 'absolute', left: `${f.x}%`, top: `${f.y}%`, fontSize: f.size,
            transform: `translate(${ox}px, ${oy}px) rotate(${ox * 0.4}deg)`,
            transition: 'transform 0.4s cubic-bezier(.25,.46,.45,.94)',
            opacity: 0.5, filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.08))',
            pointerEvents: 'none', zIndex: 0,
            animation: `regFloat${i % 3} ${3 + i * 0.5}s ease-in-out infinite`,
          }}>{f.emoji}</div>
        )
      })}

      {/* Blurred shapes */}
      <div style={{ position: 'absolute', top: '-12%', right: '-8%', width: 480, height: 480, borderRadius: '50%', background: `radial-gradient(circle, ${C.sage}12 0%, transparent 70%)`, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', bottom: '-18%', left: '-10%', width: 420, height: 420, borderRadius: '50%', background: `radial-gradient(circle, ${C.rose}10 0%, transparent 70%)`, pointerEvents: 'none' }} />

      {/* ════════ REGISTER CARD ════════ */}
      <div style={{
        background: 'rgba(255,255,255,0.75)', backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)',
        borderRadius: 28, padding: '44px 40px', width: '100%', maxWidth: 440,
        position: 'relative', zIndex: 10, border: `1px solid ${C.sand}55`,
        boxShadow: `0 24px 80px rgba(62,39,35,0.10), 0 8px 32px rgba(62,39,35,0.06), inset 0 1px 0 rgba(255,255,255,0.6)`,
        animation: 'regCardUp 0.6s cubic-bezier(.23,1,.32,1)',
      }}>
        {/* Brand */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{
            width: 60, height: 60, borderRadius: 18,
            background: `linear-gradient(135deg, ${C.mocha}, ${C.espresso})`,
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 30, marginBottom: 14,
            boxShadow: `0 12px 32px ${C.espresso}33`,
            animation: 'regLogoPulse 3s ease-in-out infinite',
          }}>�️</div>
          <h1 style={{
            fontFamily: "'Playfair Display', Georgia, serif",
            fontSize: 28, fontWeight: 700, color: C.bark, letterSpacing: '-0.5px', marginBottom: 4,
          }}>Join MunchMate</h1>
          <p style={{ color: C.mocha, fontSize: 14, margin: 0 }}>Create your customer account</p>
        </div>

        {error && (
          <div style={{
            background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 14,
            padding: '12px 16px', marginBottom: 18,
            display: 'flex', alignItems: 'center', gap: 10,
            fontSize: 13, color: '#b91c1c', fontWeight: 500,
            animation: 'regShake 0.4s ease',
          }}>
            <i className="bi bi-exclamation-circle-fill" style={{ fontSize: 16 }} />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Full Name */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: focusField === 'name' ? C.espresso : C.mocha, marginBottom: 7, transition: 'color 0.2s' }}>Full Name</label>
            <div style={inputStyle('name')}>
              <div style={iconStyle('name')}><i className="bi bi-person" style={{ fontSize: 16 }} /></div>
              <input type="text" value={name} onChange={e => setName(e.target.value)} onFocus={() => setFocusField('name')} onBlur={() => setFocusField(null)} placeholder="Juan Dela Cruz" required style={fieldStyle} />
            </div>
          </div>

          {/* Email */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: focusField === 'email' ? C.espresso : C.mocha, marginBottom: 7, transition: 'color 0.2s' }}>Email Address</label>
            <div style={inputStyle('email')}>
              <div style={iconStyle('email')}><i className="bi bi-envelope" style={{ fontSize: 16 }} /></div>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} onFocus={() => setFocusField('email')} onBlur={() => setFocusField(null)} placeholder="you@example.com" required style={fieldStyle} />
            </div>
          </div>

          {/* Password */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: focusField === 'password' ? C.espresso : C.mocha, marginBottom: 7, transition: 'color 0.2s' }}>Password</label>
            <div style={inputStyle('password')}>
              <div style={iconStyle('password')}><i className="bi bi-lock" style={{ fontSize: 16 }} /></div>
              <input type={showPw ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} onFocus={() => setFocusField('password')} onBlur={() => setFocusField(null)} placeholder="At least 6 characters" required minLength={6} style={fieldStyle} />
              <button type="button" onClick={() => setShowPw(!showPw)} style={{ background: 'none', border: 'none', padding: '0 14px', cursor: 'pointer', color: C.caramel, fontSize: 16, display: 'flex', alignItems: 'center' }}>
                <i className={`bi bi-eye${showPw ? '-slash' : ''}`} />
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: focusField === 'confirm' ? C.espresso : C.mocha, marginBottom: 7, transition: 'color 0.2s' }}>Confirm Password</label>
            <div style={inputStyle('confirm')}>
              <div style={iconStyle('confirm')}><i className="bi bi-lock-fill" style={{ fontSize: 16 }} /></div>
              <input type={showPw ? 'text' : 'password'} value={confirm} onChange={e => setConfirm(e.target.value)} onFocus={() => setFocusField('confirm')} onBlur={() => setFocusField(null)} placeholder="Re-enter password" required style={fieldStyle} />
            </div>
          </div>

          {/* Submit */}
          <button type="submit" disabled={loading}
            style={{
              width: '100%', padding: '14px 0', borderRadius: 14, border: 'none',
              background: loading ? C.sand : `linear-gradient(135deg, ${C.mocha}, ${C.espresso})`,
              color: '#fff', fontWeight: 700, fontSize: 15,
              cursor: loading ? 'not-allowed' : 'pointer',
              boxShadow: loading ? 'none' : `0 8px 28px ${C.espresso}33`,
              transition: 'all 0.25s',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}
            onMouseEnter={e => { if (!loading) { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = `0 12px 36px ${C.espresso}44`; } }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = `0 8px 28px ${C.espresso}33`; }}
          >
            {loading ? (
              <div style={{ width: 20, height: 20, border: '2.5px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'regSpin 0.7s linear infinite' }} />
            ) : (
              <><i className="bi bi-person-plus-fill" style={{ fontSize: 18 }} />Create Account</>
            )}
          </button>
        </form>

        {/* Divider */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '24px 0 20px' }}>
          <div style={{ flex: 1, height: 1, background: C.sand }} />
          <span style={{ fontSize: 12, color: C.caramel, fontWeight: 500 }}>or</span>
          <div style={{ flex: 1, height: 1, background: C.sand }} />
        </div>

        <p style={{ textAlign: 'center', margin: 0, fontSize: 14, color: C.mocha }}>
          Already have an account?{' '}
          <Link to="/login" style={{
            color: C.espresso, fontWeight: 700, textDecoration: 'none',
            borderBottom: `2px solid ${C.caramel}`, paddingBottom: 1, transition: 'color 0.2s',
          }}
            onMouseEnter={e => e.currentTarget.style.color = C.mocha}
            onMouseLeave={e => e.currentTarget.style.color = C.espresso}
          >Sign in</Link>
        </p>
      </div>

      <style>{`
        @keyframes regCardUp { from { opacity:0; transform:translateY(30px) scale(0.97); } to { opacity:1; transform:translateY(0) scale(1); } }
        @keyframes regLogoPulse { 0%,100%{ transform:scale(1) rotate(0deg); } 50%{ transform:scale(1.05) rotate(-2deg); } }
        @keyframes regShake { 0%,100%{ transform:translateX(0); } 20%{ transform:translateX(-8px); } 40%{ transform:translateX(8px); } 60%{ transform:translateX(-4px); } 80%{ transform:translateX(4px); } }
        @keyframes regSpin { to { transform:rotate(360deg); } }
        @keyframes regFloat0 { 0%,100%{ transform:translateY(0); } 50%{ transform:translateY(-14px); } }
        @keyframes regFloat1 { 0%,100%{ transform:translateY(0) rotate(0deg); } 50%{ transform:translateY(-10px) rotate(8deg); } }
        @keyframes regFloat2 { 0%,100%{ transform:translateY(0) scale(1); } 50%{ transform:translateY(-18px) scale(1.06); } }
      `}</style>
    </div>
  )
}
