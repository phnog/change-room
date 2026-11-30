import { MIN_DOOR_CM, WALL_LABEL, wallLength } from '../canvas/doors'
import { useStore } from '../model/store'
import type { Door } from '../model/types'
import { askDeleteItem } from './modalStore'
import { NumberField } from './NumberField'

export function DoorInspector({ door }: { door: Door }) {
  const room = useStore((s) => s.room)
  const updateDoor = useStore((s) => s.updateDoor)
  const toggleOpen = useStore((s) => s.toggleDoorOpen)
  const len = wallLength(room, door.wall)
  // Janela só fica na parede: não abre, não tem dobradiça nem sentido.
  const isWindow = door.kind === 'janela'

  return (
    <section className="panel">
      <h2>{isWindow ? 'Janela selecionada' : 'Porta selecionada'}</h2>
      <label className="field">
        <span>Nome</span>
        <input
          type="text"
          value={door.name}
          onChange={(e) => updateDoor(door.id, { name: e.target.value })}
        />
      </label>
      <div className="row">
        <NumberField
          label="Largura"
          value={door.widthCm}
          min={MIN_DOOR_CM}
          onCommit={(v) => updateDoor(door.id, { widthCm: Math.min(v, len) })}
        />
        <NumberField
          label={`Posição (parede ${WALL_LABEL[door.wall]})`}
          value={door.offsetCm}
          onCommit={(v) => updateDoor(door.id, { offsetCm: v })}
        />
      </div>
      <div className="actions">
        {!isWindow && (
          <>
            <button
              className={door.open ? 'primary' : ''}
              onClick={() => toggleOpen(door.id)}
              title="Mostra a porta aberta e o arco de giro"
            >
              {door.open ? 'Fechar porta' : 'Abrir porta'}
            </button>
            <button
              onClick={() => updateDoor(door.id, { hinge: door.hinge === 'start' ? 'end' : 'start' })}
              title="Trocar o lado da dobradiça"
            >
              ⇋ Dobradiça
            </button>
            <button
              onClick={() => updateDoor(door.id, { swing: door.swing === 'in' ? 'out' : 'in' })}
              title="Abrir para dentro ou para fora do quarto"
            >
              {door.swing === 'in' ? '⤒ Abre para dentro' : '⤓ Abre para fora'}
            </button>
          </>
        )}
        <button className="danger" onClick={() => askDeleteItem(door.id)}>
          Excluir
        </button>
      </div>
      <p className="hint" style={{ marginTop: 8 }}>
        {isWindow
          ? 'Arraste a janela pela parede e as pontas dela para mudar a largura.'
          : 'Arraste a porta pela parede e as pontas dela para mudar a largura. Os botões acima da porta abrem, trocam a dobradiça e o sentido. Se algum móvel estiver no caminho, a porta abre só até onde dá, fica vermelha e mostra o ângulo.'}
      </p>
    </section>
  )
}
