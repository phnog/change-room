import { doorLocal, toGlobal, wallLength } from './doors'
import { boundingBox } from './geometry'
import type { Door, Item, Room } from '../model/types'

/** Uma cota: segmento de (x1,y1) a (x2,y2) em cm, com o comprimento já medido. */
export interface Measure {
  x1: number
  y1: number
  x2: number
  y2: number
  value: number
}

/** Abaixo disso as peças estão encostadas: não vale desenhar a cota. */
const MIN_GAP_CM = 0.5

type Box = ReturnType<typeof boundingBox>

/**
 * Distâncias do móvel até o obstáculo mais próximo em cada direção (esquerda, direita,
 * cima, baixo): outro móvel que esteja "de frente" naquele eixo ou a parede.
 * Usa a caixa envolvente, então em móveis girados fora de 90° a medida é aproximada.
 */
export function itemDistances(sel: Item, others: Item[], room: Room): Measure[] {
  const b = boundingBox(sel)
  const boxes = others.map(boundingBox)
  const out: Measure[] = []

  // Horizontal (x): o obstáculo precisa sobrepor o móvel no eixo y.
  for (const dir of [-1, 1] as const) {
    const from = dir > 0 ? b.maxX : b.minX
    let to = dir > 0 ? room.widthCm : 0
    let hit: Box | null = null
    for (const o of boxes) {
      if (o.maxY <= b.minY || o.minY >= b.maxY) continue
      const edge = dir > 0 ? o.minX : o.maxX
      if (dir * (edge - from) < -0.01) continue // atrás ou sobreposto
      if (dir * (edge - to) < 0) {
        to = edge
        hit = o
      }
    }
    const value = dir * (to - from)
    if (value < MIN_GAP_CM) continue
    const y = hit ? mid(Math.max(b.minY, hit.minY), Math.min(b.maxY, hit.maxY)) : mid(b.minY, b.maxY)
    out.push({ x1: from, y1: y, x2: to, y2: y, value })
  }

  // Vertical (y): o obstáculo precisa sobrepor o móvel no eixo x.
  for (const dir of [-1, 1] as const) {
    const from = dir > 0 ? b.maxY : b.minY
    let to = dir > 0 ? room.heightCm : 0
    let hit: Box | null = null
    for (const o of boxes) {
      if (o.maxX <= b.minX || o.minX >= b.maxX) continue
      const edge = dir > 0 ? o.minY : o.maxY
      if (dir * (edge - from) < -0.01) continue
      if (dir * (edge - to) < 0) {
        to = edge
        hit = o
      }
    }
    const value = dir * (to - from)
    if (value < MIN_GAP_CM) continue
    const x = hit ? mid(Math.max(b.minX, hit.minX), Math.min(b.maxX, hit.maxX)) : mid(b.minX, b.maxX)
    out.push({ x1: x, y1: from, x2: x, y2: to, value })
  }

  return out
}

/** Distância de cada batente da porta até a ponta (canto) da sua parede. */
export function doorDistances(door: Door, room: Room, insetCm: number): Measure[] {
  const { x0, x1 } = doorLocal(door)
  const len = wallLength(room, door.wall)
  const out: Measure[] = []
  for (const [a, c] of [[0, x0], [x1, len]] as const) {
    if (c - a < MIN_GAP_CM) continue
    const p = toGlobal(room, door.wall, a, insetCm)
    const q = toGlobal(room, door.wall, c, insetCm)
    out.push({ x1: p.x, y1: p.y, x2: q.x, y2: q.y, value: c - a })
  }
  return out
}

const mid = (a: number, b: number) => (a + b) / 2
