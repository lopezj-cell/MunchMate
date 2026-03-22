import { useState, useEffect, useRef } from 'react'
import ModalReact from '../components/ModalReact'
import Layout from '../components/Layout'
import { useAuth } from '../context/AuthContext'
import { subscribeMenu, addMenuItem, updateMenuItem, deleteMenuItem } from '../services/menuService'
import { logActivity } from '../services/activityService'

const CATEGORIES = ['Chicken', 'Pork', 'Beef', 'Seafood', 'Noodles', 'Sides', 'Desserts', 'Beverages']
const EMPTY_FORM = { name: '', description: '', price: '', category: 'Chicken', stock: '', available: true, image: '' }

export default function Menu() {
  const { user, role } = useAuth()
  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('all')
  const [form, setForm] = useState(EMPTY_FORM)
  const [editId, setEditId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef(null)
  const [toasts, setToasts] = useState([])
  const toastId = useRef(0)
  function showToast(msg, type = 'success') {
    const id = ++toastId.current
    setToasts(p => [...p, { id, msg, type }])
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3500)
  }

  useEffect(() => { const unsub = subscribeMenu(setItems); return unsub }, [])

  const filtered = items.filter(i =>
    (catFilter === 'all' || i.category === catFilter) &&
    (!search || i.name.toLowerCase().includes(search.toLowerCase()))
  )

  /* ---- Image upload (base64) ---- */
  const handleImageUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) { showToast('Image must be under 2 MB', 'error'); return }
    const reader = new FileReader()
    reader.onload = () => setForm(f => ({ ...f, image: reader.result }))
    reader.readAsDataURL(file)
  }

  /* ---- Open form ---- */
  const openAdd = () => { setForm(EMPTY_FORM); setEditId(null); setShowForm(true) }
  const openEdit = (item) => {
    setForm({
      name: item.name || '',
      description: item.description || '',
      price: item.price?.toString() || '',
      category: item.category || 'Chicken',
      stock: item.stock?.toString() || '0',
      available: item.available !== false,
      image: item.image || ''
    })
    setEditId(item.id)
    setShowForm(true)
  }

  /* ---- Save (add / edit) ---- */
  const handleSave = async () => {
    if (!form.name.trim() || !form.price) { showToast('Name and price are required', 'error'); return }
    setSaving(true)
    try {
      const data = {
        name: form.name.trim(),
        description: form.description.trim(),
        price: parseFloat(form.price),
        category: form.category,
        stock: parseInt(form.stock, 10) || 0,
        available: form.available,
        image: form.image
      }
      if (editId) {
        await updateMenuItem(editId, data)
        await logActivity({ userId: user?.uid, userName: user?.displayName || user?.email, userRole: role, action: 'menu_updated', details: `Updated "${data.name}"` })
      } else {
        await addMenuItem(data)
        await logActivity({ userId: user?.uid, userName: user?.displayName || user?.email, userRole: role, action: 'menu_added', details: `Added "${data.name}" \u2014 \u20B1${data.price.toFixed(2)}` })
      }
      setShowForm(false)
    } catch (e) { showToast(e.message, 'error') }
    setSaving(false)
  }
  const confirmDelete = (item) => { setDeleteTarget(item); setShowDelete(true) }
  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteMenuItem(deleteTarget.id)
      await logActivity({ userId: user?.uid, userName: user?.displayName || user?.email, userRole: role, action: 'menu_deleted', details: `Deleted "${deleteTarget.name}"` })
      setShowDelete(false); setDeleteTarget(null)
    } catch (e) { showToast(e.message, 'error') }
  }

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1><i className="bi bi-journal-text text-primary-custom"></i> Menu Management</h1>
          <span className="breadcrumb-text">Add, edit, and manage menu items</span>
        </div>
        <button className="btn btn-primary" onClick={openAdd}><i className="bi bi-plus-lg me-1"></i> Add Item</button>
      </div>

      {/* Search & category filter */}
      <div className="d-flex flex-wrap gap-3 mb-4 align-items-center">
        <div className="input-group" style={{ maxWidth: 350 }}>
          <span className="input-group-text"><i className="bi bi-search"></i></span>
          <input type="text" className="form-control" placeholder="Search menu items..." value={search} onChange={e => setSearch(e.target.value)} />
          {search && <button className="btn btn-outline-secondary" onClick={() => setSearch('')}><i className="bi bi-x-lg"></i></button>}
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <button className={`btn btn-sm ${catFilter === 'all' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setCatFilter('all')}>All</button>
          {CATEGORIES.map(c => (
            <button key={c} className={`btn btn-sm ${catFilter === c ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setCatFilter(c)}>{c}</button>
          ))}
        </div>
      </div>

      {/* Menu items grid */}
      <div className="row g-4">
        {filtered.length === 0 ? (
          <div className="col-12">
            <div className="empty-state text-center py-5">
              <i className="bi bi-emoji-frown" style={{ fontSize: 48 }}></i>
              <h5 className="mt-3">No menu items found</h5>
              <p className="text-muted">Try changing your search or category filter, or add a new item.</p>
            </div>
          </div>
        ) : filtered.map(item => (
          <div key={item.id} className="col-sm-6 col-lg-4 col-xl-3">
            <div className="card h-100 shadow-sm">
              {item.image && (
                <img src={item.image} alt={item.name} className="card-img-top" style={{ height: 160, objectFit: 'cover' }} />
              )}
              <div className="card-body d-flex flex-column">
                <div className="d-flex justify-content-between align-items-start mb-1">
                  <h6 className="card-title mb-0">{item.name}</h6>
                  <span className={`badge ${item.available ? 'bg-success' : 'bg-secondary'}`}>{item.available ? 'Available' : 'Unavailable'}</span>
                </div>
                <span className="badge bg-light text-dark mb-2" style={{ width: 'fit-content', fontSize: 11 }}>{item.category}</span>
                {item.description && <p className="text-muted mb-2" style={{ fontSize: 13 }}>{item.description}</p>}
                <div className="mt-auto d-flex justify-content-between align-items-center">
                  <strong className="text-primary-custom">{'\u20B1'}{(item.price || 0).toFixed(2)}</strong>
                  <span className="text-muted" style={{ fontSize: 12 }}>Stock: {item.stock ?? 0}</span>
                </div>
              </div>
              <div className="card-footer bg-transparent d-flex gap-2">
                <button className="btn btn-sm btn-outline-primary flex-fill" onClick={() => openEdit(item)}>
                  <i className="bi bi-pencil me-1"></i>Edit
                </button>
                <button className="btn btn-sm btn-outline-danger" onClick={() => confirmDelete(item)}>
                  <i className="bi bi-trash"></i>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Modal */}
      <ModalReact show={showForm} onClose={() => setShowForm(false)} size="lg">
        <div className="modal-header">
          <h5 className="modal-title">{editId ? 'Edit Menu Item' : 'Add Menu Item'}</h5>
          <button type="button" className="btn-close" onClick={() => setShowForm(false)}></button>
        </div>
        <div className="modal-body">
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label">Name <span className="text-danger">*</span></label>
              <input type="text" className="form-control" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="col-md-3">
              <label className="form-label">Price <span className="text-danger">*</span></label>
              <div className="input-group">
                <span className="input-group-text">{'\u20B1'}</span>
                <input type="number" className="form-control" min="0" step="0.01" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} />
              </div>
            </div>
            <div className="col-md-3">
              <label className="form-label">Stock</label>
              <input type="number" className="form-control" min="0" value={form.stock} onChange={e => setForm(f => ({ ...f, stock: e.target.value }))} />
            </div>
            <div className="col-md-6">
              <label className="form-label">Category</label>
              <select className="form-select" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="col-md-6 d-flex align-items-end">
              <div className="form-check form-switch">
                <input className="form-check-input" type="checkbox" id="availSwitch" checked={form.available} onChange={e => setForm(f => ({ ...f, available: e.target.checked }))} />
                <label className="form-check-label" htmlFor="availSwitch">Available</label>
              </div>
            </div>
            <div className="col-12">
              <label className="form-label">Description</label>
              <textarea className="form-control" rows="2" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}></textarea>
            </div>
            <div className="col-12">
              <label className="form-label">Image</label>
              <input type="file" className="form-control" accept="image/*" ref={fileInputRef} onChange={handleImageUpload} />
              {form.image && (
                <div className="mt-2 position-relative d-inline-block">
                  <img src={form.image} alt="Preview" style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 8 }} />
                  <button className="btn btn-sm btn-danger position-absolute top-0 end-0" style={{ transform: 'translate(30%, -30%)' }} onClick={() => { setForm(f => ({ ...f, image: '' })); if (fileInputRef.current) fileInputRef.current.value = '' }}>
                    <i className="bi bi-x"></i>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
          <button className="btn btn-primary" disabled={saving} onClick={handleSave}>
            {saving ? <span className="spinner-border spinner-border-sm"></span> : <>{editId ? 'Update' : 'Add'} Item</>}
          </button>
        </div>
      </ModalReact>

      {/* Delete Confirmation Modal */}
      <ModalReact show={showDelete} onClose={() => setShowDelete(false)} size="sm">
        <div className="modal-body text-center py-4">
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fee2e2', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, color: '#ef4444', marginBottom: 16 }}>
            <i className="bi bi-trash"></i>
          </div>
          <h5>Delete Item?</h5>
          <p className="text-muted">Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? This action cannot be undone.</p>
          <div className="d-flex gap-2 justify-content-center">
            <button className="btn btn-secondary" onClick={() => setShowDelete(false)}>Cancel</button>
            <button className="btn btn-danger" onClick={handleDelete}><i className="bi bi-trash me-1"></i>Delete</button>
          </div>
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