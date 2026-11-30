import type { Door, Room } from '../model/types'
import { DOOR_LEAF_CM, doorLocal, FULL_OPEN, swingPaths, toGlobal, wallMatrix, WALL_CM } from './doors'

interface Props {
  door: Door
  room: Room
  selected: boolean
  /** Até onde a porta aberta consegue abrir (rad); menos que 90° = tem móvel no caminho. */
  openAngle: number
  fontSize: number
  onPointerDown: (e: React.PointerEvent) => void
}

const line = {
  stroke: 'var(--furn-stroke)',
  strokeWidth: 1.2,
  vectorEffect: 'non-scaling-stroke' as const,
  strokeLinejoin: 'round' as const,
}

export function DoorShape({ door, room, selected, openAngle, fontSize, onPointerDown }: Props) {
  const { x0, x1, hx, hy, dir, s, w } = doorLocal(door)
  const blocked = door.open && openAngle < FULL_OPEN - 1e-6
  // Setor só até onde a porta chega; o arco completo fica marcado para mostrar o que falta.
  const reach = swingPaths(door, openAngle)
  const full = swingPaths(door)
  const color = blocked ? 'var(--danger)' : 'var(--accent)'
  // Folha girada a partir da dobradiça até o ângulo alcançado.
  const leafDeg =
    (Math.atan2(s * Math.sin(openAngle), dir * Math.cos(openAngle)) * 180) / Math.PI
  // Rótulo do ângulo um pouco além da ponta da folha (em coordenadas globais, para não espelhar).
  const labelR = w + fontSize * 1.2
  const label = toGlobal(
    room,
    door.wall,
    hx + dir * labelR * Math.cos(openAngle),
    hy + s * labelR * Math.sin(openAngle),
  )
  // Janela: fica na parede, mas não abre (sem folha nem arco de giro).
  const isWindow = door.kind === 'janela'

  return (
    <>
    <g transform={wallMatrix(room, door.wall)}>
      {/* Vão na parede */}
      <rect x={x0} y={-WALL_CM - 0.5} width={w} height={WALL_CM + 1} fill="var(--floor)" pointerEvents="none" />
      <line x1={x0} y1={-WALL_CM} x2={x0} y2={0} {...line} pointerEvents="none" />
      <line x1={x1} y1={-WALL_CM} x2={x1} y2={0} {...line} pointerEvents="none" />

      {isWindow ? (
        <>
          {/* Caixilho ocupando a espessura da parede, com o vidro em linha dupla */}
          <rect x={x0} y={-WALL_CM} width={w} height={WALL_CM} fill="var(--furn-fill)" {...line} pointerEvents="none" />
          <line x1={x0} y1={hy - 1.5} x2={x1} y2={hy - 1.5} {...line} pointerEvents="none" />
          <line x1={x0} y1={hy + 1.5} x2={x1} y2={hy + 1.5} {...line} pointerEvents="none" />
        </>
      ) : door.open ? (
        <>
          {/* Área de giro: até onde a porta consegue abrir sem bater em nada */}
          <path d={reach.sector} fill={color} fillOpacity={0.14} stroke="none" pointerEvents="none" />
          <path
            d={full.arc}
            fill="none"
            stroke={color}
            strokeWidth={1.5}
            strokeDasharray="5 4"
            strokeOpacity={blocked ? 0.45 : 1}
            vectorEffect="non-scaling-stroke"
            pointerEvents="none"
          />
          <rect
            x={0}
            y={-DOOR_LEAF_CM / 2}
            width={w}
            height={DOOR_LEAF_CM}
            transform={`translate(${hx} ${hy}) rotate(${leafDeg})`}
            fill="var(--furn-fill)"
            {...line}
            pointerEvents="none"
          />
        </>
      ) : (
        <rect
          x={x0}
          y={hy - DOOR_LEAF_CM / 2}
          width={w}
          height={DOOR_LEAF_CM}
          fill="var(--furn-fill)"
          {...line}
          pointerEvents="none"
        />
      )}

      {selected && (
        <rect
          x={x0 - 2}
          y={-WALL_CM - 3}
          width={w + 4}
          height={WALL_CM + 6}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={2}
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
          pointerEvents="none"
        />
      )}

      {/* Área de clique/arraste: só o vão na parede (a área de giro não bloqueia móveis) */}
      <rect
        x={x0}
        y={-WALL_CM - 2}
        width={w}
        height={WALL_CM + 4}
        fill="transparent"
        style={{ cursor: 'grab' }}
        onPointerDown={onPointerDown}
      />
    </g>

    {blocked && (
      <text
        x={label.x}
        y={label.y}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={fontSize}
        fontWeight={600}
        fill="var(--danger)"
        stroke="var(--floor)"
        strokeWidth={fontSize / 3}
        paintOrder="stroke"
        pointerEvents="none"
        style={{ userSelect: 'none' }}
      >
        {Math.round((openAngle * 180) / Math.PI)}°
      </text>
    )}
    </>
  )
}
