import { useEffect, useRef } from 'react'
import { useModal } from './modalStore'

export function Modal() {
  const modal = useModal((s) => s.modal)
  const close = useModal((s) => s.close)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!modal) return
    confirmRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, close])

  if (!modal) return null

  const confirm = () => {
    close()
    modal.onConfirm?.()
  }

  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h3 id="modal-title">{modal.title}</h3>
        <p>{modal.message}</p>
        <div className="modal-actions">
          {modal.cancelLabel !== null && (
            <button onClick={close}>{modal.cancelLabel ?? 'Cancelar'}</button>
          )}
          <button
            ref={confirmRef}
            className={modal.danger ? 'danger-solid' : 'primary'}
            onClick={confirm}
          >
            {modal.confirmLabel ?? 'OK'}
          </button>
        </div>
      </div>
    </div>
  )
}
