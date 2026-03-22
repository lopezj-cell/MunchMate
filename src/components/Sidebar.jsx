import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { logout } from '../services/authService'

const adminNav = [
  { label: 'Main', items: [
    { to: '/dashboard', icon: 'bi-grid-1x2-fill', text: 'Dashboard' },
    { to: '/pos', icon: 'bi-cart3', text: 'POS System' },
    { to: '/orders', icon: 'bi-receipt', text: 'Orders' },
  ]},
  { label: 'Management', items: [
    { to: '/menu', icon: 'bi-book', text: 'Menu Items' },
    { to: '/inventory', icon: 'bi-box-seam', text: 'Inventory' },
    { to: '/shifts', icon: 'bi-clock-history', text: 'Cashier Shifts' },
    { to: '/reports', icon: 'bi-bar-chart-line', text: 'Reports' },
  ]}
]

const cashierNav = [
  { label: 'Main', items: [
    { to: '/pos', icon: 'bi-cart3', text: 'POS System' },
    { to: '/orders', icon: 'bi-receipt', text: 'Orders' },
  ]}
]

export default function Sidebar({ open, onToggle }) {
  const { user, role } = useAuth()
  const nav = role === 'admin' ? adminNav : cashierNav

  const handleLogout = async () => {
    await logout()
  }

  return (
    <>
      <button className="sidebar-toggle" onClick={onToggle}>
        <i className="bi bi-list"></i>
      </button>

      <nav className={`sidebar ${open ? 'open' : ''}`}>
        <a href="/dashboard" className="sidebar-brand">
          <div className="brand-icon">🍱</div>
          <span className="brand-text">MunchMate</span>
        </a>

        <ul className="sidebar-nav">
          {nav.map(group => (
            <li key={group.label}>
              <div className="nav-label">{group.label}</div>
              {group.items.map(item => (
                <div className="nav-item" key={item.to}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                    onClick={() => onToggle && window.innerWidth < 992 && onToggle()}
                  >
                    <i className={`bi ${item.icon}`}></i> {item.text}
                  </NavLink>
                </div>
              ))}
            </li>
          ))}
        </ul>

        <div className="sidebar-user">
          <div className="user-avatar">
            {(user?.displayName || user?.email || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="user-info">
            <div className="user-name">{user?.displayName || user?.email}</div>
            <span className={`badge bg-${role === 'admin' ? 'danger' : 'warning'} user-role`}>
              {role?.charAt(0).toUpperCase() + role?.slice(1)}
            </span>
          </div>
          <button onClick={handleLogout} className="ms-auto text-white-50 btn btn-link p-0 border-0" title="Logout" style={{lineHeight:1}}>
            <i className="bi bi-box-arrow-right"></i>
          </button>
        </div>
      </nav>
    </>
  )
}
