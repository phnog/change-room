export interface Room {
  widthCm: number
  heightCm: number
}

/** Peça salva na lista pessoal (modelo reutilizável). */
export interface Template {
  id: string
  name: string
  widthCm: number
  depthCm: number
  kind: string
}

/** Móvel colocado no quarto. Cada móvel é sua própria camada: a ordem no array define o empilhamento (o último fica por cima). x/y = centro, em cm. Rotação em graus em torno do centro. */
export interface Item {
  id: string
  name: string
  widthCm: number
  depthCm: number
  kind: string
  xCm: number
  yCm: number
  rotationDeg: number
  visible: boolean
  locked: boolean
  /** Gavetas abertas (só tem efeito nos tipos com gaveta, ex.: armário integrado). */
  open: boolean
}

export type Wall = 'top' | 'right' | 'bottom' | 'left'

/** Porta ou janela: as duas ficam na parede; só a porta abre. */
export type DoorKind = 'porta' | 'janela'

/**
 * Porta ou janela embutida em uma parede. offsetCm = posição do centro ao longo da parede
 * (top/bottom: da esquerda p/ a direita; left/right: de cima p/ baixo).
 */
export interface Door {
  id: string
  name: string
  /** Janela fica na parede mas não abre (open é sempre false). */
  kind: DoorKind
  wall: Wall
  offsetCm: number
  widthCm: number
  /** Lado da dobradiça: começo ou fim da parede (na direção de offsetCm). */
  hinge: 'start' | 'end'
  /** Sentido de abertura: para dentro ou para fora do quarto. */
  swing: 'in' | 'out'
  open: boolean
  visible: boolean
}

export interface Project {
  version: 7
  room: Room
  items: Item[]
  templates: Template[]
  doors: Door[]
}
