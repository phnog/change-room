import { create } from 'zustand'
import { useStore } from '../model/store'

export interface ModalConfig {
  title: string
  message: string
  confirmLabel?: string
  /** null = sem botão de cancelar (modal só informativo). */
  cancelLabel?: string | null
  danger?: boolean
  onConfirm?: () => void
}

interface ModalState {
  modal: ModalConfig | null
  open: (c: ModalConfig) => void
  close: () => void
  /** Móvel cujo diálogo de tamanho/rotação está aberto. */
  itemDialogId: string | null
  openItemDialog: (id: string) => void
  closeItemDialog: () => void
}

export const useModal = create<ModalState>()((set) => ({
  modal: null,
  open: (modal) => set({ modal }),
  close: () => set({ modal: null }),
  itemDialogId: null,
  openItemDialog: (id) => set({ itemDialogId: id }),
  closeItemDialog: () => set({ itemDialogId: null }),
}))

/** Pede confirmação antes de excluir um móvel ou uma porta. */
export function askDeleteItem(id: string) {
  const st = useStore.getState()
  const item = st.items.find((i) => i.id === id)
  const door = st.doors.find((d) => d.id === id)
  const target = item ?? door
  if (!target) return
  const noun = item ? 'móvel' : door?.kind === 'janela' ? 'janela' : 'porta'
  useModal.getState().open({
    title: `Excluir ${noun}`,
    message: `Excluir "${target.name}" do quarto? Essa ação não pode ser desfeita.`,
    confirmLabel: 'Excluir',
    danger: true,
    onConfirm: () => (item ? useStore.getState().removeItem(id) : useStore.getState().removeDoor(id)),
  })
}

export function showMessage(title: string, message: string) {
  useModal.getState().open({ title, message, confirmLabel: 'OK', cancelLabel: null })
}
