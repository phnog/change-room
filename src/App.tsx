import { useEffect, useRef, useState } from 'react'
import { RoomCanvas } from './canvas/RoomCanvas'
import { exportProject, parseProject } from './io/exportImport'
import { currentProject, useStore } from './model/store'
import { FurnitureList } from './ui/FurnitureList'
import { Inspector } from './ui/Inspector'
import { LayersPanel } from './ui/LayersPanel'
import { ItemDialog } from './ui/ItemDialog'
import { Modal } from './ui/Modal'
import { askDeleteItem, showMessage, useModal } from './ui/modalStore'
import { RoomForm } from './ui/RoomForm'

export default function App() {
  const snap = useStore((s) => s.snap)
  const setSnap = useStore((s) => s.setSnap)
  const showDistances = useStore((s) => s.showDistances)
  const setShowDistances = useStore((s) => s.setShowDistances)
  const loadProject = useStore((s) => s.loadProject)
  const fileRef = useRef<HTMLInputElement>(null)
  const [layersOpen, setLayersOpen] = useState(true)

  // Atalhos: R gira, Delete apaga, Esc desseleciona.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const m = useModal.getState()
      if (m.modal || m.itemDialogId) return // modal aberto: atalhos desativados
      const t = e.target as HTMLElement
      // Só ignora campos onde se digita; checkbox/botões/cor não devem bloquear os atalhos.
      const typing =
        t.isContentEditable ||
        t.tagName === 'TEXTAREA' ||
        t.tagName === 'SELECT' ||
        (t.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'color', 'file'].includes((t as HTMLInputElement).type))
      if (typing) return
      const { selectedId, rotateItem, select } = useStore.getState()
      if (e.key === 'Escape') select(null)
      if (!selectedId) return
      if (e.key === 'r' || e.key === 'R') rotateItem(selectedId, e.shiftKey ? -90 : 90)
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        askDeleteItem(selectedId)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const onImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      loadProject(parseProject(await file.text()))
    } catch (err) {
      showMessage('Não foi possível importar', err instanceof Error ? err.message : 'Falha ao importar.')
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <h1>Change Room</h1>
        <div className="topbar-actions">
          <label className="check">
            <input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} />
            Imã (grade/paredes)
          </label>
          <label className="check" title="Mostra a distância da peça ou porta selecionada até os móveis e paredes">
            <input
              type="checkbox"
              checked={showDistances}
              onChange={(e) => setShowDistances(e.target.checked)}
            />
            Distâncias
          </label>
          <button onClick={() => exportProject(currentProject())}>Exportar</button>
          <button onClick={() => fileRef.current?.click()}>Importar</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={onImport} />
        </div>
      </header>

      <main className="layout">
        <aside className="sidebar">
          <RoomForm />
          <Inspector />
          <FurnitureList />
        </aside>
        <div className={`stage ${layersOpen ? 'drawer-open' : ''}`}>
          <RoomCanvas />
          <div className="drawer">
            <button
              className="drawer-toggle"
              onClick={() => setLayersOpen((o) => !o)}
              aria-expanded={layersOpen}
              title={layersOpen ? 'Ocultar camadas' : 'Mostrar camadas'}
            >
              {layersOpen ? '›' : '‹'} Camadas
            </button>
            <div className="drawer-body" aria-hidden={!layersOpen}>
              <LayersPanel />
            </div>
          </div>
        </div>
      </main>
      <ItemDialog />
      <Modal />
    </div>
  )
}
