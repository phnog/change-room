import { useState } from 'react'
import { KindIcon } from '../canvas/sprites'
import { isWallKind, KINDS, kindInfo } from '../model/kinds'
import { useStore } from '../model/store'
import { DND_PIECE, DND_TEMPLATE, type Piece } from './dnd'
import { NumberField } from './NumberField'

export function FurnitureList() {
  const templates = useStore((s) => s.templates)
  const addTemplate = useStore((s) => s.addTemplate)
  const removeTemplate = useStore((s) => s.removeTemplate)
  const placeTemplate = useStore((s) => s.placeTemplate)
  const placePiece = useStore((s) => s.placePiece)

  const first = KINDS[0]
  const [kind, setKind] = useState(first.id)
  const [name, setName] = useState(first.label)
  const [w, setW] = useState(first.widthCm)
  const [d, setD] = useState(first.depthCm)

  const pick = (id: string) => {
    const k = kindInfo(id)
    // Só troca o nome se ele ainda for o nome padrão do tipo anterior.
    if (!name.trim() || name === kindInfo(kind).label) setName(k.label)
    setKind(id)
    setW(k.widthCm)
    setD(k.depthCm)
  }

  const create = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    addTemplate({ name: name.trim(), widthCm: w, depthCm: d, kind })
  }

  // Só adiciona o móvel ao quarto, sem salvar o modelo na lista.
  const place = () => {
    if (!name.trim()) return
    placePiece({ name: name.trim(), widthCm: w, depthCm: d, kind })
  }

  return (
    <section className="panel">
      <h2>Peças</h2>


      <ul className="templates">
        {templates.map((t) => (
          <li
            key={t.id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(DND_TEMPLATE, t.id)
              e.dataTransfer.effectAllowed = 'copy'
            }}
            title="Arraste para a planta ou clique em Colocar"
          >
            <span className="kind-icon">
              <KindIcon kind={t.kind} w={t.widthCm} d={t.depthCm} size={40} />
            </span>
            <span className="tpl-name">
              {t.name}
              <small>
                {isWallKind(t.kind)
                  ? `${t.widthCm} cm · fica na parede`
                  : `${t.widthCm}×${t.depthCm} cm`}
              </small>
            </span>
            <button onClick={() => placeTemplate(t.id)} title="Colocar no quarto">
              Colocar
            </button>
            <button className="ghost" onClick={() => removeTemplate(t.id)} title="Remover da lista">
              ✕
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={create} className="new-template">
        <h3>Nova peça</h3>
        <div className="kind-grid">
          {KINDS.map((k) => (
            <button
              type="button"
              key={k.id}
              className={`kind-btn ${k.id === kind ? 'sel' : ''}`}
              onClick={() => pick(k.id)}
              draggable
              onDragStart={(e) => {
                // Tipo já escolhido usa o nome/medidas do formulário; os outros, o padrão do tipo.
                const piece: Piece =
                  k.id === kind && name.trim()
                    ? { name: name.trim(), widthCm: w, depthCm: d, kind }
                    : { name: k.label, widthCm: k.widthCm, depthCm: k.depthCm, kind: k.id }
                e.dataTransfer.setData(DND_PIECE, JSON.stringify(piece))
                e.dataTransfer.effectAllowed = 'copy'
              }}
              title={`${k.label}: clique para escolher ou arraste para a planta`}
            >
              <KindIcon kind={k.id} w={k.widthCm} d={k.depthCm} size={36} />
              {k.label}
            </button>
          ))}
        </div>
        <label className="field">
          <span>Nome</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="row">
          <NumberField label="Largura" value={w} min={1} onCommit={setW} />
          {/* Porta e janela só têm largura: a espessura é a da parede */}
          {!isWallKind(kind) && (
            <NumberField label="Profundidade" value={d} min={1} onCommit={setD} />
          )}
        </div>
        <div className="row">
          <button type="submit" disabled={!name.trim()}>
            Salvar peça
          </button>
          <button
            type="button"
            className="primary"
            disabled={!name.trim()}
            onClick={place}
            draggable={!!name.trim()}
            onDragStart={(e) => {
              const piece: Piece = { name: name.trim(), widthCm: w, depthCm: d, kind }
              e.dataTransfer.setData(DND_PIECE, JSON.stringify(piece))
              e.dataTransfer.effectAllowed = 'copy'
            }}
            title="Colocar no quarto sem salvar na lista (ou arraste para a planta)"
          >
            Colocar
          </button>
        </div>
      </form>
    </section>
  )
}
