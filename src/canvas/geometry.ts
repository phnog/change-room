import { hasDrawers, isWallMounted } from '../model/kinds'
import type { Item, Room, Wall } from '../model/types'

export interface Point {
  x: number
  y: number
}

export const GRID_CM = 5
export const WALL_SNAP_CM = 10

export function snapToGrid(v: number, step = GRID_CM): number {
  return Math.round(v / step) * step
}

/** Os 4 cantos do móvel já rotacionado, em cm. */
export function corners(item: Item): Point[] {
  const rad = (item.rotationDeg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const hw = item.widthCm / 2
  const hd = item.depthCm / 2
  return [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ].map(([dx, dy]) => ({
    x: item.xCm + dx * cos - dy * sin,
    y: item.yCm + dx * sin + dy * cos,
  }))
}

/** Quanto as gavetas avançam para fora da frente do móvel quando abertas (cm). */
export const drawerExtCm = (depthCm: number) => depthCm * 0.75

/**
 * Área ocupada de fato: o próprio móvel ou, com as gavetas abertas, o móvel mais
 * as gavetas para fora da frente (+y local). Usado em colisões e distâncias.
 */
export function footprint(item: Item): Item {
  if (!item.open || !hasDrawers(item.kind)) return item
  const ext = drawerExtCm(item.depthCm)
  const rad = (item.rotationDeg * Math.PI) / 180
  return {
    ...item,
    depthCm: item.depthCm + ext,
    xCm: item.xCm - (ext / 2) * Math.sin(rad),
    yCm: item.yCm + (ext / 2) * Math.cos(rad),
  }
}

export function boundingBox(item: Item) {
  const pts = corners(item)
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  }
}

export function isOutsideRoom(item: Item, room: Room): boolean {
  const eps = 0.01
  const b = boundingBox(item)
  return (
    b.minX < -eps ||
    b.minY < -eps ||
    b.maxX > room.widthCm + eps ||
    b.maxY > room.heightCm + eps
  )
}

/** SAT para dois retângulos rotacionados. Encostar não conta como colisão. */
export function collides(a: Item, b: Item): boolean {
  const pa = corners(a)
  const pb = corners(b)
  for (const poly of [pa, pb]) {
    for (let i = 0; i < 4; i++) {
      const p1 = poly[i]
      const p2 = poly[(i + 1) % 4]
      const axis = { x: p2.y - p1.y, y: p1.x - p2.x }
      const [minA, maxA] = project(pa, axis)
      const [minB, maxB] = project(pb, axis)
      if (maxA <= minB + 0.01 || maxB <= minA + 0.01) return false
    }
  }
  return true
}

function project(pts: Point[], axis: Point): [number, number] {
  let min = Infinity
  let max = -Infinity
  for (const p of pts) {
    const d = p.x * axis.x + p.y * axis.y
    if (d < min) min = d
    if (d > max) max = d
  }
  return [min, max]
}

/**
 * Posição final do centro ao arrastar: gruda nas paredes (se perto) e,
 * senão, na grade. Considera a caixa envolvente do móvel rotacionado.
 */
export function snapPosition(
  item: Item,
  x: number,
  y: number,
  room: Room,
  enabled: boolean,
): Point {
  if (!enabled) return { x, y }
  const moved = { ...item, xCm: x, yCm: y }
  const b = boundingBox(moved)
  const halfW = (b.maxX - b.minX) / 2
  const halfH = (b.maxY - b.minY) / 2
  return {
    x: snapAxis(x, halfW, room.widthCm),
    y: snapAxis(y, halfH, room.heightCm),
  }
}

export function snapAxis(center: number, half: number, length: number): number {
  const toMin = center - half
  const toMax = length - (center + half)
  if (Math.abs(toMin) <= WALL_SNAP_CM) return half
  if (Math.abs(toMax) <= WALL_SNAP_CM) return length - half
  return snapToGrid(center)
}

/** Rotação de um móvel encostado em cada parede (a frente, +y local, aponta para dentro). */
const WALL_ROTATION: Record<Wall, number> = { top: 0, right: 90, bottom: 180, left: 270 }
const WALLS_BY_ROTATION: Wall[] = ['top', 'right', 'bottom', 'left']

/**
 * Encosta o móvel na parede: costas na face interna, frente para o quarto.
 * `along` = posição do centro ao longo da parede (limitada para caber nela).
 */
export function mountAt(item: Item, room: Room, wall: Wall, along: number): Item {
  const horizontal = wall === 'top' || wall === 'bottom'
  const len = horizontal ? room.widthCm : room.heightCm
  const half = item.widthCm / 2
  const a = len >= item.widthCm ? Math.min(Math.max(along, half), len - half) : len / 2
  const hd = item.depthCm / 2
  const rotationDeg = WALL_ROTATION[wall]
  switch (wall) {
    case 'top':
      return { ...item, rotationDeg, xCm: a, yCm: hd }
    case 'bottom':
      return { ...item, rotationDeg, xCm: a, yCm: room.heightCm - hd }
    case 'left':
      return { ...item, rotationDeg, xCm: hd, yCm: a }
    case 'right':
      return { ...item, rotationDeg, xCm: room.widthCm - hd, yCm: a }
  }
}

/** Parede em que um móvel preso à parede está (deduzida da rotação). */
export function mountedWall(item: Item): Wall {
  return WALLS_BY_ROTATION[Math.round(normalizeAngle(item.rotationDeg) / 90) % 4]
}

/** Reaplica a regra "preso à parede" (após editar medidas, mudar o quarto, importar...). */
export function mountOnWall(item: Item, room: Room): Item {
  if (!isWallMounted(item.kind)) return item
  const wall = mountedWall(item)
  return mountAt(item, room, wall, wall === 'top' || wall === 'bottom' ? item.xCm : item.yCm)
}

export function normalizeAngle(deg: number): number {
  return ((deg % 360) + 360) % 360
}

/** Interseção de dois polígonos convexos (SAT). Apenas encostar não conta. */
export function polygonsIntersect(pa: Point[], pb: Point[]): boolean {
  for (const poly of [pa, pb]) {
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i]
      const p2 = poly[(i + 1) % poly.length]
      const axis = { x: p2.y - p1.y, y: p1.x - p2.x }
      if (axis.x === 0 && axis.y === 0) continue
      const [minA, maxA] = project(pa, axis)
      const [minB, maxB] = project(pb, axis)
      if (maxA <= minB + 0.01 || maxB <= minA + 0.01) return false
    }
  }
  return true
}
