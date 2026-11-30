import { useStore } from '../model/store'
import { FURNITURE_KINDS, hasDrawers, isWallMounted } from '../model/kinds'
import { WALL_LABEL } from '../canvas/doors'
import { mountedWall } from '../canvas/geometry'
import { askDeleteItem } from './modalStore'
import { DoorInspector } from './DoorInspector'
import { NumberField } from './NumberField'

export function Inspector() {
  const item = useStore((s) => s.items.find((i) => i.id === s.selectedId))
  const door = useStore((s) => s.doors.find((d) => d.id === s.selectedId))
  const updateItem = useStore((s) => s.updateItem)
  const rotateItem = useStore((s) => s.rotateItem)
  const duplicateItem = useStore((s) => s.duplicateItem)
  const toggleOpen = useStore((s) => s.toggleItemOpen)

  if (!item && door) return <DoorInspector door={door} />

  if (!item) {
    return (
      <section className="panel">
        <h2>Selecionado</h2>
        <p className="hint">Clique em um móvel para editar. Arraste o fundo para mover a vista e use a roda do mouse para dar zoom.</p>
      </section>
    )
  }

  const wall = isWallMounted(item.kind) ? mountedWall(item) : null
  const horizontal = wall === 'top' || wall === 'bottom'

  return (
    <section className="panel">
      <h2>Selecionado</h2>
      <label className="field">
        <span>Nome</span>
        <input
          type="text"
          value={item.name}
          onChange={(e) => updateItem(item.id, { name: e.target.value })}
        />
      </label>
      <div className="row">
        <NumberField label="Largura" value={item.widthCm} min={1}
          onCommit={(v) => updateItem(item.id, { widthCm: v })} />
        <NumberField label="Profundidade" value={item.depthCm} min={1}
          onCommit={(v) => updateItem(item.id, { depthCm: v })} />
      </div>
      {wall ? (
        // Preso à parede: só a posição ao longo da parede importa.
        <div className="row">
          <NumberField
            label={`Posição (parede ${WALL_LABEL[wall]})`}
            value={horizontal ? item.xCm : item.yCm}
            onCommit={(v) => updateItem(item.id, horizontal ? { xCm: v } : { yCm: v })}
          />
        </div>
      ) : (
        <div className="row">
          <NumberField label="X (centro)" value={item.xCm}
            onCommit={(v) => updateItem(item.id, { xCm: v })} />
          <NumberField label="Y (centro)" value={item.yCm}
            onCommit={(v) => updateItem(item.id, { yCm: v })} />
        </div>
      )}
      <div className="row">
        {!wall && (
          <NumberField label="Rotação" value={item.rotationDeg} suffix="°"
            onCommit={(v) => updateItem(item.id, { rotationDeg: ((v % 360) + 360) % 360 })} />
        )}
        <label className="field">
          <span>Tipo</span>
          <select value={item.kind} onChange={(e) => updateItem(item.id, { kind: e.target.value })}>
            {FURNITURE_KINDS.map((k) => (
              <option key={k.id} value={k.id}>{k.label}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="actions">
        {hasDrawers(item.kind) && (
          <button
            className={item.open ? 'primary' : ''}
            onClick={() => toggleOpen(item.id)}
            title="Mostra as gavetas puxadas para fora; fica vermelho se baterem em algo"
          >
            {item.open ? 'Fechar gavetas' : 'Abrir gavetas'}
          </button>
        )}
        {!wall && (
          <>
            <button onClick={() => rotateItem(item.id, -90)} title="Girar -90° (Shift+R)">↺ 90°</button>
            <button onClick={() => rotateItem(item.id, 90)} title="Girar +90° (R)">↻ 90°</button>
          </>
        )}
        <button onClick={() => duplicateItem(item.id)}>Duplicar</button>
        <button className="danger" onClick={() => askDeleteItem(item.id)} title="Delete">Excluir</button>
      </div>
      {wall && (
        <p className="hint" style={{ marginTop: 8 }}>
          Fica preso à parede: arraste para deslizar ou trocar de parede. As gavetas abrem para a frente.
        </p>
      )}
    </section>
  )
}
