import { useEffect, useState } from 'react'
import { KindIcon } from '../canvas/sprites'
import { useStore } from '../model/store'
import { MIN_DOOR_CM, WALL_LABEL } from '../canvas/doors'
import { askDeleteItem, useModal } from './modalStore'

/** Cada móvel é uma camada. Topo da lista = camada por cima no desenho. */
export function LayersPanel() {
  const items = useStore((s) => s.items)
  const selectedId = useStore((s) => s.selectedId)
  const select = useStore((s) => s.select)
  const updateItem = useStore((s) => s.updateItem)
  const moveItem = useStore((s) => s.moveItem)
  const toggleVisible = useStore((s) => s.toggleItemVisible)
  const toggleLocked = useStore((s) => s.toggleItemLocked)
  const openItemDialog = useModal((s) => s.openItemDialog)
  const doors = useStore((s) => s.doors)
  const toggleDoorVisible = useStore((s) => s.toggleDoorVisible)
  const updateDoor = useStore((s) => s.updateDoor)

  const [editingId, setEditingId] = useState<string | null>(null)
  const top = items.length - 1

  return (
    <section className="panel">
      <h2>Camadas</h2>

      {items.length === 0 && doors.length === 0 ? (
        <p className="hint">Nenhum móvel ainda. Use "Colocar" em uma peça para criar a primeira camada.</p>
      ) : (
        <>
        <ul className="layers">
          {[...items].reverse().map((it, k) => {
            const idx = top - k
            const canSelect = it.visible && !it.locked
            return (
              <li key={it.id} className={`layer ${it.visible ? '' : 'off'}`}>
                <div
                  className={`layer-head ${it.id === selectedId ? 'active' : ''}`}
                  onClick={() => canSelect && select(it.id)}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    if (canSelect) select(it.id)
                    openItemDialog(it.id)
                  }}
                  title={canSelect ? 'Clique para selecionar · botão direito para tamanho' : 'Oculta ou travada · botão direito para editar'}
                >
                  <button
                    className={it.visible ? 'on' : ''}
                    onClick={(e) => { e.stopPropagation(); toggleVisible(it.id) }}
                    title={it.visible ? 'Ocultar' : 'Mostrar'}
                  >
                    {it.visible ? '👁' : '◌'}
                  </button>
                  <button
                    className={it.locked ? 'on' : ''}
                    onClick={(e) => { e.stopPropagation(); toggleLocked(it.id) }}
                    title={it.locked ? 'Destravar' : 'Travar'}
                  >
                    {it.locked ? '🔒' : '🔓'}
                  </button>
                  <KindIcon kind={it.kind} w={it.widthCm} d={it.depthCm} size={24} />
                  <span
                    className="layer-name"
                    onDoubleClick={(e) => { e.stopPropagation(); setEditingId(it.id) }}
                  >
                    {editingId === it.id ? (
                      <input
                        type="text"
                        autoFocus
                        defaultValue={it.name}
                        onClick={(e) => e.stopPropagation()}
                        onBlur={(e) => {
                          if (e.target.value.trim()) updateItem(it.id, { name: e.target.value.trim() })
                          setEditingId(null)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                          if (e.key === 'Escape') setEditingId(null)
                        }}
                      />
                    ) : (
                      <>
                        {it.name}
                        <small>{Math.round(it.widthCm)}×{Math.round(it.depthCm)}</small>
                      </>
                    )}
                  </span>
                  <button
                    disabled={idx === top}
                    onClick={(e) => { e.stopPropagation(); moveItem(it.id, 1) }}
                    title="Subir camada"
                  >↑</button>
                  <button
                    disabled={idx === 0}
                    onClick={(e) => { e.stopPropagation(); moveItem(it.id, -1) }}
                    title="Descer camada"
                  >↓</button>
                  <button
                    onClick={(e) => { e.stopPropagation(); askDeleteItem(it.id) }}
                    title="Excluir móvel"
                  >🗑</button>
                </div>
              </li>
            )
          })}
        </ul>

        {doors.length > 0 && (
          <>
            <h3 className="subhead">Portas e janelas</h3>
            <ul className="layers">
              {doors.map((d) => (
                <li key={d.id} className={`layer ${d.visible ? '' : 'off'}`}>
                  <div
                    className={`layer-head ${d.id === selectedId ? 'active' : ''}`}
                    onClick={() => d.visible && select(d.id)}
                    title={d.visible ? 'Clique para selecionar' : 'Oculta'}
                  >
                    <button
                      className={d.visible ? 'on' : ''}
                      onClick={(e) => { e.stopPropagation(); toggleDoorVisible(d.id) }}
                      title={d.visible ? 'Ocultar' : 'Mostrar'}
                    >
                      {d.visible ? '👁' : '◌'}
                    </button>
                    <span className="door-glyph">{d.kind === 'janela' ? '🪟' : '🚪'}</span>
                    <span className="layer-name" title={`Parede ${WALL_LABEL[d.wall]}`}>
                      {d.name}
                    </span>
                    <DoorWidthInput
                      value={d.widthCm}
                      onCommit={(w) => updateDoor(d.id, { widthCm: w })}
                    />
                    <button
                      onClick={(e) => { e.stopPropagation(); askDeleteItem(d.id) }}
                      title={d.kind === 'janela' ? 'Excluir janela' : 'Excluir porta'}
                    >🗑</button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        </>
      )}

      <p className="hint" style={{ marginTop: 8 }}>
        Cada móvel é uma camada. Use ↑ e ↓ para escolher quem fica por cima. Duplo clique renomeia. Botão direito em um móvel abre o tamanho.
      </p>
    </section>
  )
}

/** Campo compacto para digitar a largura da porta direto na lista de camadas. */
function DoorWidthInput({ value, onCommit }: { value: number; onCommit: (w: number) => void }) {
  const fmt = (n: number) => String(Math.round(n * 10) / 10)
  const [text, setText] = useState(fmt(value))
  useEffect(() => setText(fmt(value)), [value])

  const handle = (v: string) => {
    setText(v)
    const n = Number(v)
    // Só confirma valores válidos; a store limita ao comprimento da parede.
    if (v.trim() !== '' && Number.isFinite(n) && n >= MIN_DOOR_CM) onCommit(n)
  }

  return (
    <span className="door-width" onClick={(e) => e.stopPropagation()} title={`Largura da porta (mín. ${MIN_DOOR_CM} cm)`}>
      <input
        type="number"
        inputMode="decimal"
        value={text}
        min={MIN_DOOR_CM}
        onChange={(e) => handle(e.target.value)}
        onBlur={() => setText(fmt(value))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        }}
        aria-label="Largura da porta em centímetros"
      />
      <em>cm</em>
    </span>
  )
}
