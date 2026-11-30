import type { Door, Room, Wall } from '../model/types'
import { polygonsIntersect, type Point } from './geometry'

/** Espessura da parede (cm), desenhada fora da área útil do quarto. */
export const WALL_CM = 12
export const DOOR_LEAF_CM = 4
export const MIN_DOOR_CM = 40
export const DEFAULT_DOOR_CM = 80

export const WALL_LABEL: Record<Wall, string> = {
  top: 'superior',
  bottom: 'inferior',
  left: 'esquerda',
  right: 'direita',
}

export const wallLength = (room: Room, wall: Wall) =>
  wall === 'top' || wall === 'bottom' ? room.widthCm : room.heightCm

/**
 * Cada parede tem um referencial local: x corre ao longo da parede, y=0 é a face
 * interna e y>0 aponta para dentro do quarto (a parede ocupa y ∈ [-WALL_CM, 0]).
 */
export function wallMatrix(room: Room, wall: Wall): string {
  switch (wall) {
    case 'top':
      return 'matrix(1 0 0 1 0 0)'
    case 'bottom':
      return `matrix(1 0 0 -1 0 ${room.heightCm})`
    case 'left':
      return 'matrix(0 1 1 0 0 0)'
    case 'right':
      return `matrix(0 1 -1 0 ${room.widthCm} 0)`
  }
}

export function toGlobal(room: Room, wall: Wall, lx: number, ly: number): Point {
  switch (wall) {
    case 'top':
      return { x: lx, y: ly }
    case 'bottom':
      return { x: lx, y: room.heightCm - ly }
    case 'left':
      return { x: ly, y: lx }
    case 'right':
      return { x: room.widthCm - ly, y: lx }
  }
}

/** Parede mais próxima do ponto e a posição projetada ao longo dela. */
export function nearestWall(room: Room, x: number, y: number): { wall: Wall; along: number } {
  const dist: Record<Wall, number> = {
    top: Math.abs(y),
    bottom: Math.abs(y - room.heightCm),
    left: Math.abs(x),
    right: Math.abs(x - room.widthCm),
  }
  const wall = (Object.keys(dist) as Wall[]).reduce((a, b) => (dist[b] < dist[a] ? b : a))
  return { wall, along: wall === 'top' || wall === 'bottom' ? x : y }
}

/** Mantém a porta inteira dentro do comprimento da parede. */
export function clampDoor(room: Room, door: Door): Door {
  const len = wallLength(room, door.wall)
  const widthCm = Math.min(Math.max(door.widthCm, Math.min(MIN_DOOR_CM, len)), len)
  const offsetCm = Math.min(Math.max(door.offsetCm, widthCm / 2), len - widthCm / 2)
  return { ...door, widthCm, offsetCm }
}

/** Geometria da porta no referencial local da parede. */
export function doorLocal(door: Door) {
  const x0 = door.offsetCm - door.widthCm / 2
  const x1 = x0 + door.widthCm
  const hy = -WALL_CM / 2 // dobradiça no meio da espessura da parede
  const hx = door.hinge === 'start' ? x0 : x1
  const dir = door.hinge === 'start' ? 1 : -1 // da dobradiça em direção ao outro batente
  const s = door.swing === 'in' ? 1 : -1 // sentido de giro (+y = para dentro)
  const w = door.widthCm
  return { x0, x1, hx, hy, dir, s, w }
}

/** Abertura total da porta (90°), em radianos. */
export const FULL_OPEN = Math.PI / 2

/** Ponta da folha aberta no ângulo `t` (0 = fechada, FULL_OPEN = 90°), em coordenadas locais. */
export function leafTip(door: Door, t: number) {
  const { hx, hy, dir, s, w } = doorLocal(door)
  return { x: hx + dir * w * Math.cos(t), y: hy + s * w * Math.sin(t) }
}

/** Setor varrido pela folha até o ângulo `angle`, em coordenadas locais: caminhos SVG. */
export function swingPaths(door: Door, angle = FULL_OPEN) {
  const { hx, hy, dir, s, w } = doorLocal(door)
  const e0 = leafTip(door, 0) // ponta da folha fechada
  const e1 = leafTip(door, angle)
  const sweep = dir * s > 0 ? 1 : 0
  const arc = `A ${w} ${w} 0 0 ${sweep} ${e1.x} ${e1.y}`
  return {
    arc: `M ${e0.x} ${e0.y} ${arc}`,
    sector: `M ${hx} ${hy} L ${e0.x} ${e0.y} ${arc} Z`,
  }
}

/** Setor de giro até `angle` como polígono convexo em coordenadas globais (para testar colisões). */
export function swingPolygon(room: Room, door: Door, angle = FULL_OPEN, steps = 16): Point[] {
  const { hx, hy } = doorLocal(door)
  const pts: Point[] = [toGlobal(room, door.wall, hx, hy)]
  for (let i = 0; i <= steps; i++) {
    const p = leafTip(door, (i / steps) * angle)
    pts.push(toGlobal(room, door.wall, p.x, p.y))
  }
  return pts
}

/**
 * Maior ângulo (até 90°) que a porta consegue abrir sem bater em nenhum dos obstáculos
 * (polígonos convexos em coordenadas globais). Busca binária: o setor só cresce com o ângulo.
 */
export function maxOpenAngle(room: Room, door: Door, obstacles: Point[][]): number {
  const blocked = (a: number) =>
    obstacles.some((o) => polygonsIntersect(swingPolygon(room, door, a), o))
  if (!blocked(FULL_OPEN)) return FULL_OPEN
  let lo = 0
  let hi = FULL_OPEN
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2
    if (blocked(mid)) hi = mid
    else lo = mid
  }
  return lo
}
