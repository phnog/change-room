import { useStore } from '../model/store'
import { NumberField } from './NumberField'

export function RoomForm() {
  const room = useStore((s) => s.room)
  const setRoom = useStore((s) => s.setRoom)

  return (
    <section className="panel">
      <h2>Quarto</h2>
      <div className="row">
        <NumberField
          label="Largura"
          value={room.widthCm}
          min={50}
          onCommit={(v) => setRoom({ ...room, widthCm: v })}
        />
        <NumberField
          label="Comprimento"
          value={room.heightCm}
          min={50}
          onCommit={(v) => setRoom({ ...room, heightCm: v })}
        />
      </div>
    </section>
  )
}
