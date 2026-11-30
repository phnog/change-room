import type { Template } from '../model/types'

/** Tipos de dado do arrastar-e-soltar do menu de peças para a planta. */
export const DND_TEMPLATE = 'application/x-change-room-template' // id de peça salva
export const DND_PIECE = 'application/x-change-room-piece' // peça nova (JSON), sem salvar

export type Piece = Omit<Template, 'id'>

export function isPieceDrag(e: React.DragEvent): boolean {
  const types = e.dataTransfer.types
  return types.includes(DND_TEMPLATE) || types.includes(DND_PIECE)
}
