import { Routes, Route, Navigate } from 'react-router-dom'
import AuthGuard from './components/AuthGuard'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Menu from './pages/Menu'
import Inventory from './pages/Inventory'
import Reports from './pages/Reports'
import POS from './pages/POS'
import Orders from './pages/Orders'
import Customer from './pages/Customer'
import Shifts from './pages/Shifts'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/dashboard" element={<AuthGuard allowedRoles={['admin']}><Dashboard /></AuthGuard>} />
      <Route path="/menu" element={<AuthGuard allowedRoles={['admin']}><Menu /></AuthGuard>} />
      <Route path="/inventory" element={<AuthGuard allowedRoles={['admin']}><Inventory /></AuthGuard>} />
      <Route path="/reports" element={<AuthGuard allowedRoles={['admin']}><Reports /></AuthGuard>} />
      <Route path="/shifts" element={<AuthGuard allowedRoles={['admin']}><Shifts /></AuthGuard>} />
      <Route path="/pos" element={<AuthGuard allowedRoles={['admin', 'cashier']}><POS /></AuthGuard>} />
      <Route path="/orders" element={<AuthGuard allowedRoles={['admin', 'cashier']}><Orders /></AuthGuard>} />
      <Route path="/customer" element={<AuthGuard allowedRoles={['customer']}><Customer /></AuthGuard>} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
