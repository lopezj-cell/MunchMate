import { useEffect, useRef } from 'react'

/**
 * Pure React modal — no Bootstrap JS required.
 * Props:
 *   show      – boolean, controls visibility
 *   onClose   – called when backdrop or X is clicked
 *   size      – 'sm' | '' | 'lg' | 'xl'  (maps to modal-sm, etc.)
 *   staticBackdrop – if true, clicking backdrop won't close
 *   children  – modal content (place your modal-header / modal-body inside)
 */
export default function ModalReact({ show, onClose, size = '', staticBackdrop = false, children }) {
  const backdropRef = useRef(null)

  // Close on Escape key
  useEffect(() => {
    if (!show) return
    const onKey = (e) => { if (e.key === 'Escape' && !staticBackdrop) onClose?.() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [show, staticBackdrop, onClose])

  // Prevent body scroll when open
  useEffect(() => {
    if (show) {
      document.body.style.overflow = 'hidden'
      document.body.classList.add('modal-open')
    } else {
      document.body.style.overflow = ''
      document.body.classList.remove('modal-open')
    }
    return () => { document.body.style.overflow = ''; document.body.classList.remove('modal-open') }
  }, [show])

  if (!show) return null

  const handleBackdrop = (e) => {
    if (e.target === backdropRef.current && !staticBackdrop) onClose?.()
  }

  const sizeClass = size ? `modal-${size}` : ''

  return (
    <>
      <div
        ref={backdropRef}
        className="modal fade show"
        style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }}
        onClick={handleBackdrop}
        tabIndex="-1"
      >
        <div className={`modal-dialog ${sizeClass}`}>
          <div className="modal-content">
            {children}
          </div>
        </div>
      </div>
    </>
  )
}
