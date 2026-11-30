import type { ReactNode } from 'react'
import { DOOR_KIND, GENERIC_KIND, WINDOW_KIND } from '../model/kinds'
import { drawerExtCm } from './geometry'

/**
 * Desenhos em vista de cima. Cada sprite ocupa o retângulo w×d centrado na origem
 * (em cm) e se estica com as medidas do móvel. Traço com espessura constante na tela.
 */
const STROKE = 'var(--furn-stroke)'
const FILL = 'var(--furn-fill)'
const DETAIL = 'var(--furn-detail)'

const common = {
  stroke: STROKE,
  strokeWidth: 1.2,
  vectorEffect: 'non-scaling-stroke' as const,
  strokeLinejoin: 'round' as const,
}

interface RProps {
  x: number
  y: number
  w: number
  h: number
  r?: number
  fill?: string
  dash?: boolean
}
const R = ({ x, y, w, h, r = 0, fill = FILL, dash }: RProps) => (
  <rect
    x={x}
    y={y}
    width={w}
    height={h}
    rx={r}
    ry={r}
    fill={fill}
    strokeDasharray={dash ? '4 3' : undefined}
    {...common}
  />
)

interface LProps {
  x1: number
  y1: number
  x2: number
  y2: number
  dash?: boolean
}
const Ln = ({ x1, y1, x2, y2, dash }: LProps) => (
  <line x1={x1} y1={y1} x2={x2} y2={y2} strokeDasharray={dash ? '4 3' : undefined} {...common} />
)

interface P {
  w: number
  d: number
  /** Gavetas abertas (só os tipos com gaveta usam). */
  open?: boolean
}

const cama = ({ w, d }: P) => {
  const hw = w / 2
  const hd = d / 2
  const r = Math.min(w, d) * 0.03
  const gap = w * 0.05
  const double = w >= 110
  const pw = double ? (w - 3 * gap) / 2 : w * 0.7
  const ph = d * 0.16
  const py = -hd + d * 0.04
  return (
    <>
      <R x={-hw} y={-hd} w={w} h={d} r={r} />
      {double ? (
        <>
          <R x={-hw + gap} y={py} w={pw} h={ph} r={ph * 0.3} fill={DETAIL} />
          <R x={hw - gap - pw} y={py} w={pw} h={ph} r={ph * 0.3} fill={DETAIL} />
        </>
      ) : (
        <R x={-pw / 2} y={py} w={pw} h={ph} r={ph * 0.3} fill={DETAIL} />
      )}
      <R x={-hw} y={-hd + d * 0.3} w={w} h={d * 0.7} r={r} />
      <R x={-hw} y={-hd + d * 0.3} w={w} h={d * 0.12} r={r} fill={DETAIL} />
    </>
  )
}

const sofa = ({ w, d }: P) => {
  const hw = w / 2
  const hd = d / 2
  const r = Math.min(w, d) * 0.06
  const arm = Math.min(w * 0.1, 18)
  const back = d * 0.28
  const seats = w > 150 ? 3 : w > 100 ? 2 : 1
  const seatW = (w - 2 * arm) / seats
  return (
    <>
      <R x={-hw} y={-hd} w={w} h={d} r={r} />
      <R x={-hw} y={-hd} w={w} h={back} r={r} fill={DETAIL} />
      <R x={-hw} y={-hd + back * 0.6} w={arm} h={d - back * 0.6} r={r} fill={DETAIL} />
      <R x={hw - arm} y={-hd + back * 0.6} w={arm} h={d - back * 0.6} r={r} fill={DETAIL} />
      {Array.from({ length: seats - 1 }, (_, i) => (
        <Ln
          key={i}
          x1={-hw + arm + seatW * (i + 1)}
          y1={-hd + back}
          x2={-hw + arm + seatW * (i + 1)}
          y2={hd}
        />
      ))}
    </>
  )
}

const cadeira = ({ w, d }: P) => {
  const hw = w / 2
  const hd = d / 2
  return (
    <>
      <R x={-hw} y={-hd + d * 0.3} w={w} h={d * 0.7} r={Math.min(w, d) * 0.12} />
      <R x={-hw} y={-hd} w={w} h={d * 0.22} r={d * 0.08} fill={DETAIL} />
    </>
  )
}

const mesa = ({ w, d }: P) => {
  const hw = w / 2
  const hd = d / 2
  const m = Math.min(w, d) * 0.07
  const r = Math.min(w, d) * 0.04
  return (
    <>
      <R x={-hw} y={-hd} w={w} h={d} r={r} />
      <R x={-hw + m} y={-hd + m} w={w - 2 * m} h={d - 2 * m} r={r} fill="none" />
    </>
  )
}

const escrivaninha = ({ w, d }: P) => {
  const hw = w / 2
  const hd = d / 2
  const unit = Math.min(w * 0.28, 45)
  const drawers = 3
  return (
    <>
      <R x={-hw} y={-hd} w={w} h={d} r={Math.min(w, d) * 0.03} />
      <R x={hw - unit} y={-hd} w={unit} h={d} fill={DETAIL} />
      {Array.from({ length: drawers - 1 }, (_, i) => (
        <Ln
          key={i}
          x1={hw - unit}
          y1={-hd + (d / drawers) * (i + 1)}
          x2={hw}
          y2={-hd + (d / drawers) * (i + 1)}
        />
      ))}
    </>
  )
}

const guardaRoupa = ({ w, d }: P) => {
  const hw = w / 2
  const hd = d / 2
  const doors = Math.max(2, Math.round(w / 50))
  return (
    <>
      <R x={-hw} y={-hd} w={w} h={d} />
      <R x={-hw} y={hd - d * 0.14} w={w} h={d * 0.14} fill={DETAIL} />
      {Array.from({ length: doors - 1 }, (_, i) => (
        <Ln key={i} x1={-hw + (w / doors) * (i + 1)} y1={-hd} x2={-hw + (w / doors) * (i + 1)} y2={hd} />
      ))}
      <Ln x1={-hw} y1={-hd} x2={hw} y2={hd - d * 0.14} dash />
      <Ln x1={hw} y1={-hd} x2={-hw} y2={hd - d * 0.14} dash />
    </>
  )
}

/**
 * Armário integrado (preso à parede): módulos de gaveta lado a lado com a frente em +y. Abertas, as
 * gavetas saem pela frente (drawerExtCm) — essa área conta para colisões.
 */
const armarioIntegrado = ({ w, d, open }: P) => {
  const hw = w / 2
  const hd = d / 2
  const cols = Math.max(1, Math.round(w / 60))
  const cw = w / cols
  const front = Math.min(d * 0.1, 4)
  const gap = Math.min(cw * 0.05, 3)
  const ext = drawerExtCm(d)
  return (
    <>
      {/* Corpo encostado na parede (costas em -y); só as gavetas abrem, pela frente */}
      <R x={-hw} y={-hd} w={w} h={d} fill={DETAIL} />
      {Array.from({ length: cols }, (_, i) => {
        const x = -hw + cw * i
        const handleW = cw * 0.3
        return (
          <g key={i}>
            {open ? (
              <>
                {/* Gaveta puxada para fora: caixa + frente + puxador */}
                <R x={x + gap} y={hd - front} w={cw - 2 * gap} h={ext} fill={FILL} />
                <R x={x + gap} y={hd + ext - front} w={cw - 2 * gap} h={front} fill={DETAIL} />
                <Ln x1={x + cw / 2 - handleW / 2} y1={hd + ext + front * 0.6} x2={x + cw / 2 + handleW / 2} y2={hd + ext + front * 0.6} />
              </>
            ) : (
              <>
                <R x={x} y={hd - front} w={cw} h={front} fill={FILL} />
                <Ln x1={x + cw / 2 - handleW / 2} y1={hd + front * 0.6} x2={x + cw / 2 + handleW / 2} y2={hd + front * 0.6} />
              </>
            )}
          </g>
        )
      })}
    </>
  )
}

const estante = ({ w, d }: P) => {
  const hw = w / 2
  const hd = d / 2
  const m = Math.min(w, d) * 0.1
  const cols = Math.max(2, Math.round(w / 30))
  return (
    <>
      <R x={-hw} y={-hd} w={w} h={d} />
      <R x={-hw + m} y={-hd + m} w={w - 2 * m} h={d - 2 * m} fill={DETAIL} />
      {Array.from({ length: cols - 1 }, (_, i) => (
        <Ln
          key={i}
          x1={-hw + m + ((w - 2 * m) / cols) * (i + 1)}
          y1={-hd + m}
          x2={-hw + m + ((w - 2 * m) / cols) * (i + 1)}
          y2={hd - m}
        />
      ))}
    </>
  )
}

const criadoMudo = ({ w, d }: P) => {
  const hw = w / 2
  const hd = d / 2
  const lamp = Math.min(w, d) * 0.22
  return (
    <>
      <R x={-hw} y={-hd} w={w} h={d} r={Math.min(w, d) * 0.05} />
      <R x={-hw} y={hd - d * 0.18} w={w} h={d * 0.18} fill={DETAIL} />
      <ellipse cx={0} cy={-d * 0.06} rx={lamp} ry={lamp} fill={DETAIL} {...common} />
      <ellipse cx={0} cy={-d * 0.06} rx={lamp * 0.45} ry={lamp * 0.45} fill={FILL} {...common} />
    </>
  )
}

const teclado = ({ w, d }: P) => {
  const hw = w / 2
  const hd = d / 2
  const m = d * 0.1
  const rows = 4
  const cellH = (d - 2 * m) / rows
  const cols = Math.max(6, Math.round((w - 2 * m) / cellH))
  const cellW = (w - 2 * m) / cols
  const ix = cellW * 0.12
  const iy = cellH * 0.12
  const keys: ReactNode[] = []
  for (let row = 0; row < rows; row++) {
    const y = -hd + m + row * cellH + iy
    if (row < rows - 1) {
      for (let c = 0; c < cols; c++) {
        keys.push(
          <rect
            key={`${row}-${c}`}
            x={-hw + m + c * cellW + ix}
            y={y}
            width={cellW - 2 * ix}
            height={cellH - 2 * iy}
            rx={cellH * 0.12}
            fill={DETAIL}
            {...common}
            strokeWidth={0.6}
          />,
        )
      }
    } else {
      const side = 2
      keys.push(
        <rect
          key="space"
          x={-hw + m + side * cellW + ix}
          y={y}
          width={(cols - 2 * side) * cellW - 2 * ix}
          height={cellH - 2 * iy}
          rx={cellH * 0.12}
          fill={DETAIL}
          {...common}
          strokeWidth={0.6}
        />,
      )
    }
  }
  return (
    <>
      <R x={-hw} y={-hd} w={w} h={d} r={d * 0.15} />
      {keys}
    </>
  )
}

const monitor = ({ w, d }: P) => {
  const hw = w / 2
  const hd = d / 2
  return (
    <>
      <R x={-hw} y={-hd} w={w} h={d * 0.22} r={d * 0.05} fill={DETAIL} />
      <R x={-w * 0.04} y={-hd + d * 0.22} w={w * 0.08} h={d * 0.3} />
      <R x={-w * 0.18} y={-hd + d * 0.5} w={w * 0.36} h={d * 0.45} r={d * 0.1} />
    </>
  )
}

const tapete = ({ w, d }: P) => {
  const hw = w / 2
  const hd = d / 2
  const m = Math.min(w, d) * 0.06
  return (
    <>
      <R x={-hw} y={-hd} w={w} h={d} r={Math.min(w, d) * 0.02} />
      <R x={-hw + m} y={-hd + m} w={w - 2 * m} h={d - 2 * m} fill="none" />
      <R x={-hw + 2.2 * m} y={-hd + 2.2 * m} w={w - 4.4 * m} h={d - 4.4 * m} fill={DETAIL} dash />
    </>
  )
}

const planta = ({ w, d }: P) => {
  const m = Math.min(w, d) / 2
  return (
    <>
      <ellipse cx={0} cy={0} rx={m * 0.95} ry={m * 0.95} fill={FILL} {...common} />
      {Array.from({ length: 6 }, (_, k) => (
        <ellipse
          key={k}
          cx={0}
          cy={-m * 0.45}
          rx={m * 0.2}
          ry={m * 0.42}
          fill={DETAIL}
          transform={`rotate(${k * 60})`}
          {...common}
        />
      ))}
    </>
  )
}

const generico = ({ w, d }: P) => <R x={-w / 2} y={-d / 2} w={w} h={d} />

const SPRITES: Record<string, (p: P) => ReactNode> = {
  cama,
  sofa,
  cadeira,
  mesa,
  escrivaninha,
  'guarda-roupa': guardaRoupa,
  'armario-integrado': armarioIntegrado,
  estante,
  'criado-mudo': criadoMudo,
  teclado,
  monitor,
  tapete,
  planta,
  [GENERIC_KIND]: generico,
}

export function Sprite({ kind, w, d, open }: { kind: string; w: number; d: number; open?: boolean }) {
  const draw = SPRITES[kind] ?? generico
  return <>{draw({ w, d, open })}</>
}

/** Miniatura para listas e seletor. */
export function KindIcon({
  kind,
  w,
  d,
  size = 44,
}: {
  kind: string
  w: number
  d: number
  size?: number
}) {
  if (kind === DOOR_KIND) return <DoorIcon size={size} />
  if (kind === WINDOW_KIND) return <WindowIcon size={size} />
  const pad = Math.max(w, d) * 0.06
  return (
    <svg
      viewBox={`${-w / 2 - pad} ${-d / 2 - pad} ${w + 2 * pad} ${d + 2 * pad}`}
      width={size}
      height={size}
      aria-hidden
    >
      <Sprite kind={kind} w={w} d={d} />
    </svg>
  )
}

/** Ícone da janela (vista de cima): vão na parede com o caixilho e o vidro (linhas duplas). */
export function WindowIcon({ size = 40 }: { size?: number }) {
  const line = {
    stroke: STROKE,
    strokeWidth: 1.2,
    vectorEffect: 'non-scaling-stroke' as const,
    strokeLinejoin: 'round' as const,
  }
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      <rect x={0} y={30} width={18} height={20} fill={DETAIL} {...line} />
      <rect x={82} y={30} width={18} height={20} fill={DETAIL} {...line} />
      <rect x={18} y={30} width={64} height={20} fill={FILL} {...line} />
      <line x1={18} y1={37} x2={82} y2={37} {...line} />
      <line x1={18} y1={43} x2={82} y2={43} {...line} />
    </svg>
  )
}

/** Ícone da porta (vista de cima): vão na parede, folha aberta a 90° e o arco de giro. */
export function DoorIcon({ size = 40 }: { size?: number }) {
  const line = {
    stroke: STROKE,
    strokeWidth: 1.2,
    vectorEffect: 'non-scaling-stroke' as const,
    strokeLinejoin: 'round' as const,
  }
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      <rect x={0} y={8} width={22} height={16} fill={DETAIL} {...line} />
      <rect x={78} y={8} width={22} height={16} fill={DETAIL} {...line} />
      <path d="M 22 16 L 78 16 A 56 56 0 0 1 22 72 Z" fill="var(--accent)" fillOpacity={0.14} />
      <path
        d="M 78 16 A 56 56 0 0 1 22 72"
        fill="none"
        stroke="var(--accent)"
        strokeWidth={1.5}
        strokeDasharray="5 4"
        vectorEffect="non-scaling-stroke"
      />
      <rect x={20} y={16} width={4} height={56} fill={FILL} {...line} />
    </svg>
  )
}
