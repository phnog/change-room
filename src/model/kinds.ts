import type { DoorKind } from './types'

export interface KindInfo {
  id: string
  label: string
  /** Medidas padrão em cm (largura × profundidade) ao escolher o tipo. */
  widthCm: number
  depthCm: number
}

export const KINDS: KindInfo[] = [
  { id: 'cama', label: 'Cama', widthCm: 160, depthCm: 200 },
  { id: 'sofa', label: 'Sofá', widthCm: 180, depthCm: 90 },
  { id: 'cadeira', label: 'Cadeira', widthCm: 45, depthCm: 45 },
  { id: 'mesa', label: 'Mesa', widthCm: 120, depthCm: 80 },
  { id: 'escrivaninha', label: 'Escrivaninha', widthCm: 120, depthCm: 60 },
  { id: 'guarda-roupa', label: 'Guarda-roupa', widthCm: 200, depthCm: 60 },
  { id: 'armario-integrado', label: 'Armário integrado', widthCm: 180, depthCm: 60 },
  { id: 'estante', label: 'Estante', widthCm: 80, depthCm: 30 },
  { id: 'criado-mudo', label: 'Criado-mudo', widthCm: 45, depthCm: 40 },
  { id: 'teclado', label: 'Teclado', widthCm: 45, depthCm: 15 },
  { id: 'monitor', label: 'Monitor', widthCm: 55, depthCm: 20 },
  { id: 'tapete', label: 'Tapete', widthCm: 160, depthCm: 230 },
  { id: 'planta', label: 'Planta', widthCm: 40, depthCm: 40 },
  { id: 'porta', label: 'Porta', widthCm: 80, depthCm: 12 },
  { id: 'janela', label: 'Janela', widthCm: 100, depthCm: 12 },
  { id: 'generico', label: 'Retângulo', widthCm: 100, depthCm: 50 },
]

export const GENERIC_KIND = 'generico'
/** Porta não é um móvel: vira uma porta embutida na parede ao ser colocada. */
export const DOOR_KIND = 'porta'
/** Janela: como a porta, fica na parede, mas não abre. */
export const WINDOW_KIND = 'janela'

/** Tipos que ficam na parede (viram `Door`, não `Item`). */
export const isWallKind = (id: string): id is DoorKind => id === DOOR_KIND || id === WINDOW_KIND

/** Tipos que podem ser aplicados a um móvel (exclui porta e janela). */
export const FURNITURE_KINDS = KINDS.filter((k) => !isWallKind(k.id))

/** Móveis com gavetas que podem ser abertas (a área das gavetas conta para colisões). */
export const DRAWER_KINDS = ['armario-integrado']
export const hasDrawers = (kind: string) => DRAWER_KINDS.includes(kind)

/** Móveis presos à parede: costas na parede, frente para dentro do quarto, só deslizam ao longo dela. */
export const WALL_MOUNTED_KINDS = ['armario-integrado']
export const isWallMounted = (kind: string) => WALL_MOUNTED_KINDS.includes(kind)

export const isKind = (id: unknown): id is string =>
  typeof id === 'string' && KINDS.some((k) => k.id === id)

export const kindInfo = (id: string): KindInfo =>
  KINDS.find((k) => k.id === id) ?? KINDS[KINDS.length - 1]

/** Palpite do tipo a partir do nome (usado ao migrar dados antigos que só tinham cor). */
export function guessKind(name: string): string {
  const n = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
  if (/cabeceira|criado/.test(n)) return 'criado-mudo'
  if (/escrivaninha|bancada|mesa de trabalho/.test(n)) return 'escrivaninha'
  if (/armario (integrado|embutido)/.test(n)) return 'armario-integrado'
  if (/guarda|armario|roupeiro/.test(n)) return 'guarda-roupa'
  if (/cama|colchao/.test(n)) return 'cama'
  if (/sofa/.test(n)) return 'sofa'
  if (/cadeira|banqueta/.test(n)) return 'cadeira'
  if (/mesa/.test(n)) return 'mesa'
  if (/estante|prateleira/.test(n)) return 'estante'
  if (/teclado/.test(n)) return 'teclado'
  if (/monitor|tela|\btv\b/.test(n)) return 'monitor'
  if (/tapete/.test(n)) return 'tapete'
  if (/planta|vaso/.test(n)) return 'planta'
  return GENERIC_KIND
}

/** Tipos que ficam por cima/embaixo de outros móveis de propósito (não geram aviso de sobreposição). */
export const OVERLAY_KINDS = ['tapete', 'monitor', 'teclado']
