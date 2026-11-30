import { useEffect } from 'react'
import { KindIcon } from '../canvas/sprites'
import { useStore } from '../model/store'
import { useModal } from './modalStore'
import { NumberField } from './NumberField'

/** Diálogo aberto com botão direito na camada: tamanho do móvel. */
export function ItemDialog() {
  const id = useModal((s) => s.itemDialogId)
  const close = useModal((s) => s.closeItemDialog)
  const confirmOpen = useModal((s) => !!s.modal)
  const item = useStore((s) => s.items.find((i) => i.id === id))
  const updateItem = useStore((s) => s.updateItem)

  // Esc fecha (a menos que um modal de confirmação esteja por cima).
  useEffect(() => {
    if (!id || confirmOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [id, confirmOpen, close])

  // O móvel pode ter sido removido enquanto o diálogo estava aberto.
  useEffect(() => {
    if (id && !item) close()
  }, [id, item, close])

  if (!id || !item) return null

  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <div
        className="modal wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-dialog-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-title">
          <KindIcon kind={item.kind} w={item.widthCm} d={item.depthCm} size={36} />
          <h3 id="item-dialog-title">{item.name}</h3>
        </div>

        <div className="section">
          <h4>Tamanho</h4>
          <div className="row">
            <NumberField
              label="Largura"
              value={item.widthCm}
              min={1}
              onCommit={(v) => updateItem(item.id, { widthCm: v })}
            />
            <NumberField
              label="Profundidade"
              value={item.depthCm}
              min={1}
              onCommit={(v) => updateItem(item.id, { depthCm: v })}
            />
          </div>
          <button
            onClick={() => updateItem(item.id, { widthCm: item.depthCm, depthCm: item.widthCm })}
            title="Trocar largura e profundidade"
          >
            ⇄ Inverter medidas
          </button>
        </div>

        <p className="hint" style={{ marginBottom: 14 }}>
          Para girar, selecione o móvel no desenho e arraste o círculo acima dele.
        </p>

        <div className="modal-actions">
          <button className="primary" onClick={close} autoFocus>
            Concluir
          </button>
        </div>
      </div>
    </div>
  )
}
