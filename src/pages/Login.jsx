import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { login, getAuthError } from '../services/authService'
import { clockIn } from '../services/shiftService'

const ROLE_ROUTES = { admin: '/dashboard', cashier: '/pos', customer: '/customer' }

/* ── colour tokens (matching Customer page) ── */
const C = {
  cream: '#fdf8f3', linen: '#f5ebe0', sand: '#e8d5c4',
  caramel: '#c8a882', mocha: '#8b6f4e', espresso: '#5c4033',
  bark: '#3e2723', white: '#ffffff', rose: '#d4a59a', sage: '#a3b18a',
}

/* ── Floating food elements ── */
const FLOATERS = [
  { emoji: '🍳', size: 48, x: 8, y: 12 },
  { emoji: '🍕', size: 40, x: 85, y: 8 },
  { emoji: '☕', size: 44, x: 90, y: 75 },
  { emoji: '🍰', size: 36, x: 6, y: 80 },
  { emoji: '🍜', size: 42, x: 15, y: 50 },
  { emoji: '🥤', size: 34, x: 80, y: 45 },
  { emoji: '🍱', size: 50, x: 50, y: 5 },
  { emoji: '🧁', size: 32, x: 75, y: 88 },
  { emoji: '🥘', size: 38, x: 25, y: 90 },
  { emoji: '🍔', size: 44, x: 92, y: 30 },
]

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 })
  const [focusField, setFocusField] = useState(null)
  const wrapperRef = useRef(null)
  const navigate = useNavigate()
  const { user, role } = useAuth()

  /* ── mouse tracker ── */
  const handleMouse = useCallback((e) => {
    if (!wrapperRef.current) return
    const rect = wrapperRef.current.getBoundingClientRect()
    setMouse({
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    })
  }, [])

  /* redirect if already logged in — must come AFTER all hooks */
  useEffect(() => {
    if (user && role) navigate(ROLE_ROUTES[role] || '/login', { replace: true })
  }, [user, role, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true); setError(''); setSuccess('')
    try {
      const result = await login(email, password)
      setSuccess(`Welcome back, ${result.user.displayName || result.user.email}!`)

      // Auto clock-in for cashiers only (admins manage, they don't work shifts)
      if (result.role === 'cashier') {
        try {
          await clockIn(result.user)
        } catch (shiftErr) {
          // clock-in failed silently
        }
      }

      setTimeout(() => navigate(ROLE_ROUTES[result.role] || '/login'), 800)
    } catch (err) {
      setError(getAuthError(err))
      setLoading(false)
    }
  }

  return (
    <div
      ref={wrapperRef}
      onMouseMove={handleMouse}
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: `radial-gradient(ellipse at ${mouse.x * 100}% ${mouse.y * 100}%, ${C.linen} 0%, ${C.cream} 50%, #f0e6d6 100%)`,
        position: 'relative',
        overflow: 'hidden',
        fontFamily: "'Inter', -apple-system, sans-serif",
        transition: 'background 0.3s ease',
      }}
    >
      {/* ── Mouse-following glow orb ── */}
      <div style={{
        position: 'fixed',
        left: `calc(${mouse.x * 100}% - 150px)`,
        top: `calc(${mouse.y * 100}% - 150px)`,
        width: 300, height: 300,
        borderRadius: '50%',
        background: `radial-gradient(circle, ${C.caramel}25 0%, transparent 70%)`,
        pointerEvents: 'none',
        transition: 'left 0.15s ease-out, top 0.15s ease-out',
        zIndex: 1,
      }} />

      {/* ── Floating food elements that react to mouse ── */}
      {FLOATERS.map((f, i) => {
        const offsetX = (mouse.x - 0.5) * (i % 2 === 0 ? 30 : -25)
        const offsetY = (mouse.y - 0.5) * (i % 2 === 0 ? -25 : 30)
        return (
          <div key={i} style={{
            position: 'absolute',
            left: `${f.x}%`, top: `${f.y}%`,
            fontSize: f.size,
            transform: `translate(${offsetX}px, ${offsetY}px) rotate(${offsetX * 0.5}deg)`,
            transition: 'transform 0.4s cubic-bezier(.25,.46,.45,.94)',
            opacity: 0.55,
            filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.08))',
            pointerEvents: 'none',
            zIndex: 0,
            animation: `loginFloat${i % 3} ${3 + i * 0.4}s ease-in-out infinite`,
          }}>
            {f.emoji}
          </div>
        )
      })}

      {/* ── Decorative blurred shapes ── */}
      <div style={{
        position: 'absolute', top: '-15%', right: '-10%',
        width: 500, height: 500, borderRadius: '50%',
        background: `radial-gradient(circle, ${C.caramel}15 0%, transparent 70%)`,
        pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute', bottom: '-20%', left: '-8%',
        width: 450, height: 450, borderRadius: '50%',
        background: `radial-gradient(circle, ${C.rose}12 0%, transparent 70%)`,
        pointerEvents: 'none',
      }} />

      {/* ════════ LOGIN CARD ════════ */}
      <div style={{
        background: 'rgba(255,255,255,0.75)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        borderRadius: 28,
        padding: '48px 44px',
        width: '100%',
        maxWidth: 440,
        position: 'relative',
        zIndex: 10,
        border: `1px solid ${C.sand}55`,
        boxShadow: `0 24px 80px rgba(62,39,35,0.10), 0 8px 32px rgba(62,39,35,0.06), inset 0 1px 0 rgba(255,255,255,0.6)`,
        animation: 'loginCardUp 0.6s cubic-bezier(.23,1,.32,1)',
      }}>
        {/* Brand */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{
            width: 64, height: 64,
            borderRadius: 18,
            background: `linear-gradient(135deg, ${C.mocha}, ${C.espresso})`,
            display: 'inline-flex',
            alignItems: 'center', justifyContent: 'center',
            fontSize: 32,
            marginBottom: 16,
            boxShadow: `0 12px 32px ${C.espresso}33`,
            animation: 'loginLogoPulse 3s ease-in-out infinite',
          }}>🍽️</div>
          <h1 style={{
            fontFamily: "'Playfair Display', Georgia, serif",
            fontSize: 30, fontWeight: 700,
            color: C.bark,
            letterSpacing: '-0.5px',
            marginBottom: 6,
          }}>MunchMate</h1>
          <p style={{ color: C.mocha, fontSize: 14, margin: 0 }}>Sign in to your canteen account</p>
        </div>

        {/* Alerts */}
        {error && (
          <div style={{
            background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 14,
            padding: '12px 16px', marginBottom: 20,
            display: 'flex', alignItems: 'center', gap: 10,
            fontSize: 13, color: '#b91c1c', fontWeight: 500,
            animation: 'loginShake 0.4s ease',
          }}>
            <i className="bi bi-exclamation-circle-fill" style={{ fontSize: 16 }} />
            {error}
          </div>
        )}
        {success && (
          <div style={{
            background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 14,
            padding: '12px 16px', marginBottom: 20,
            display: 'flex', alignItems: 'center', gap: 10,
            fontSize: 13, color: '#15803d', fontWeight: 500,
          }}>
            <i className="bi bi-check-circle-fill" style={{ fontSize: 16 }} />
            {success}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit}>
          {/* Email */}
          <div style={{ marginBottom: 20 }}>
            <label style={{
              display: 'block', fontSize: 12.5, fontWeight: 600,
              color: focusField === 'email' ? C.espresso : C.mocha,
              marginBottom: 8, transition: 'color 0.2s',
            }}>Email Address</label>
            <div style={{
              display: 'flex', alignItems: 'center',
              border: `2px solid ${focusField === 'email' ? C.caramel : C.sand}`,
              borderRadius: 14, overflow: 'hidden',
              background: C.white,
              transition: 'border-color 0.2s, box-shadow 0.2s',
              boxShadow: focusField === 'email' ? `0 0 0 4px ${C.caramel}15` : 'none',
            }}>
              <div style={{
                padding: '0 14px', display: 'flex', alignItems: 'center',
                color: focusField === 'email' ? C.espresso : C.caramel,
                transition: 'color 0.2s',
              }}>
                <i className="bi bi-envelope" style={{ fontSize: 16 }} />
              </div>
              <input
                type="email" value={email}
                onChange={e => setEmail(e.target.value)}
                onFocus={() => setFocusField('email')}
                onBlur={() => setFocusField(null)}
                placeholder="you@example.com" required
                style={{
                  flex: 1, border: 'none', outline: 'none', padding: '13px 14px 13px 0',
                  fontSize: 14, color: C.bark, background: 'transparent',
                }}
              />
            </div>
          </div>

          {/* Password */}
          <div style={{ marginBottom: 28 }}>
            <label style={{
              display: 'block', fontSize: 12.5, fontWeight: 600,
              color: focusField === 'password' ? C.espresso : C.mocha,
              marginBottom: 8, transition: 'color 0.2s',
            }}>Password</label>
            <div style={{
              display: 'flex', alignItems: 'center',
              border: `2px solid ${focusField === 'password' ? C.caramel : C.sand}`,
              borderRadius: 14, overflow: 'hidden',
              background: C.white,
              transition: 'border-color 0.2s, box-shadow 0.2s',
              boxShadow: focusField === 'password' ? `0 0 0 4px ${C.caramel}15` : 'none',
            }}>
              <div style={{
                padding: '0 14px', display: 'flex', alignItems: 'center',
                color: focusField === 'password' ? C.espresso : C.caramel,
                transition: 'color 0.2s',
              }}>
                <i className="bi bi-lock" style={{ fontSize: 16 }} />
              </div>
              <input
                type={showPw ? 'text' : 'password'} value={password}
                onChange={e => setPassword(e.target.value)}
                onFocus={() => setFocusField('password')}
                onBlur={() => setFocusField(null)}
                placeholder={'\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022'} required
                style={{
                  flex: 1, border: 'none', outline: 'none', padding: '13px 0',
                  fontSize: 14, color: C.bark, background: 'transparent',
                }}
              />
              <button type="button" onClick={() => setShowPw(!showPw)}
                style={{
                  background: 'none', border: 'none', padding: '0 14px',
                  cursor: 'pointer', color: C.caramel, fontSize: 16,
                  display: 'flex', alignItems: 'center',
                }}>
                <i className={`bi bi-eye${showPw ? '-slash' : ''}`} />
              </button>
            </div>
          </div>

          {/* Submit button */}
          <button type="submit" disabled={loading}
            style={{
              width: '100%', padding: '14px 0',
              borderRadius: 14, border: 'none',
              background: loading
                ? C.sand
                : `linear-gradient(135deg, ${C.mocha}, ${C.espresso})`,
              color: '#fff', fontWeight: 700, fontSize: 15,
              cursor: loading ? 'not-allowed' : 'pointer',
              boxShadow: loading ? 'none' : `0 8px 28px ${C.espresso}33`,
              transition: 'all 0.25s',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              transform: 'translateY(0)',
            }}
            onMouseEnter={e => { if (!loading) { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = `0 12px 36px ${C.espresso}44`; } }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = `0 8px 28px ${C.espresso}33`; }}
          >
            {loading ? (
              <div style={{
                width: 20, height: 20, border: '2.5px solid rgba(255,255,255,0.3)',
                borderTopColor: '#fff', borderRadius: '50%',
                animation: 'loginSpin 0.7s linear infinite',
              }} />
            ) : (
              <>
                <i className="bi bi-arrow-right-circle-fill" style={{ fontSize: 18 }} />
                Sign In
              </>
            )}
          </button>
        </form>

        {/* Divider */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 14,
          margin: '28px 0 24px',
        }}>
          <div style={{ flex: 1, height: 1, background: C.sand }} />
          <span style={{ fontSize: 12, color: C.caramel, fontWeight: 500 }}>or</span>
          <div style={{ flex: 1, height: 1, background: C.sand }} />
        </div>

        {/* Footer */}
        <p style={{ textAlign: 'center', margin: 0, fontSize: 14, color: C.mocha }}>
          Don't have an account?{' '}
          <Link to="/register" style={{
            color: C.espresso, fontWeight: 700, textDecoration: 'none',
            borderBottom: `2px solid ${C.caramel}`,
            paddingBottom: 1, transition: 'color 0.2s',
          }}
            onMouseEnter={e => e.currentTarget.style.color = C.mocha}
            onMouseLeave={e => e.currentTarget.style.color = C.espresso}
          >Register here</Link>
        </p>
      </div>

      {/* ── Keyframes ── */}
      <style>{`
        @keyframes loginCardUp {
          from { opacity: 0; transform: translateY(30px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes loginLogoPulse {
          0%, 100% { transform: scale(1) rotate(0deg); }
          50% { transform: scale(1.05) rotate(2deg); }
        }
        @keyframes loginShake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-8px); }
          40% { transform: translateX(8px); }
          60% { transform: translateX(-4px); }
          80% { transform: translateX(4px); }
        }
        @keyframes loginSpin {
          to { transform: rotate(360deg); }
        }
        @keyframes loginFloat0 {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-14px); }
        }
        @keyframes loginFloat1 {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-10px) rotate(8deg); }
        }
        @keyframes loginFloat2 {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-18px) scale(1.06); }
        }
      `}</style>
    </div>
  )
}
