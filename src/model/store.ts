import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { clampDoor, DEFAULT_DOOR_CM, nearestWall, wallLength } from '../canvas/doors'
import {
  mountAt,
  mountOnWall,
  normalizeAngle,
  snapAxis,
  snapPosition,
  snapToGrid,
  type Point,
} from '../canvas/geometry'
import { migrateV1, migrateV2, migrateV3, migrateV4, migrateV5, migrateV6 } from './migrate'
import { isWallKind, isWallMounted } from './kinds'
import type { Door, DoorKind, Item, Project, Room, Template, Wall } from './types'

interface State extends Project {
  selectedId: string | null
  snap: boolean
  /** Mostra as cotas (distâncias) da peça ou porta selecionada. */
  showDistances: boolean

  setRoom: (room: Room) => void
  addTemplate: (t: Omit<Template, 'id'>) => void
  removeTemplate: (id: string) => void
  /** `at`: ponto (cm) onde a peça foi solta ao arrastar; sem ele, vai para o centro. */
  placeTemplate: (id: string, at?: Point) => void
  /** Coloca uma peça no quarto sem salvá-la na lista de peças. */
  placePiece: (t: Omit<Template, 'id'>, at?: Point) => void
  updateItem: (id: string, patch: Partial<Omit<Item, 'id'>>) => void
  rotateItem: (id: string, deltaDeg: number) => void
  duplicateItem: (id: string) => void
  removeItem: (id: string) => void
  select: (id: string | null) => void
  setSnap: (snap: boolean) => void
  setShowDistances: (show: boolean) => void
  loadProject: (p: Project) => void

  toggleItemVisible: (id: string) => void
  toggleItemLocked: (id: string) => void
  /** Abre/fecha as gavetas (armário integrado). */
  toggleItemOpen: (id: string) => void
  /** direction: +1 sobe (fica por cima), -1 desce. */
  moveItem: (id: string, direction: 1 | -1) => void

  addDoor: (opts?: {
    kind?: DoorKind
    name?: string
    widthCm?: number
    wall?: Wall
    offsetCm?: number
  }) => void
  updateDoor: (id: string, patch: Partial<Omit<Door, 'id'>>) => void
  removeDoor: (id: string) => void
  toggleDoorOpen: (id: string) => void
  toggleDoorVisible: (id: string) => void
}

const uid = () => crypto.randomUUID()

const defaultTemplates: Template[] = [
  { id: 'tpl-porta', name: 'Porta', widthCm: 80, depthCm: 12, kind: 'porta' },
  { id: 'tpl-cama', name: 'Cama de casal', widthCm: 160, depthCm: 200, kind: 'cama' },
  { id: 'tpl-guarda', name: 'Guarda-roupa', widthCm: 200, depthCm: 60, kind: 'guarda-roupa' },
  { id: 'tpl-mesa', name: 'Escrivaninha', widthCm: 120, depthCm: 60, kind: 'escrivaninha' },
  { id: 'tpl-cadeira', name: 'Cadeira', widthCm: 45, depthCm: 45, kind: 'cadeira' },
  { id: 'tpl-teclado', name: 'Teclado', widthCm: 45, depthCm: 15, kind: 'teclado' },
]

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      version: 7,
      room: { widthCm: 300, heightCm: 400 },
      items: [],
      doors: [],
      templates: defaultTemplates,
      selectedId: null,
      snap: true,
      showDistances: true,

      // Ao redimensionar o quarto, portas e móveis presos à parede continuam nas paredes.
      setRoom: (room) =>
        set((s) => ({
          room,
          doors: s.doors.map((d) => clampDoor(room, d)),
          items: s.items.map((i) => mountOnWall(i, room)),
        })),

      addTemplate: (t) =>
        set((s) => ({ templates: [...s.templates, { ...t, id: uid() }] })),

      removeTemplate: (id) =>
        set((s) => ({ templates: s.templates.filter((t) => t.id !== id) })),

      placeTemplate: (id, at) => {
        const t = get().templates.find((x) => x.id === id)
        if (t) get().placePiece(t, at)
      },

      placePiece: (t, at) => {
        const { room, snap } = get()
        if (isWallKind(t.kind)) {
          // Solta na parede mais próxima do ponto onde a porta/janela foi largada.
          const pos = at ? nearestWall(room, at.x, at.y) : undefined
          get().addDoor({
            kind: t.kind,
            name: t.name,
            widthCm: t.widthCm,
            wall: pos?.wall,
            offsetCm: pos && (snap ? snapToGrid(pos.along) : pos.along),
          })
          return
        }
        const item: Item = {
          id: uid(),
          name: t.name,
          widthCm: t.widthCm,
          depthCm: t.depthCm,
          kind: t.kind,
          xCm: room.widthCm / 2,
          yCm: room.heightCm / 2,
          rotationDeg: 0,
          visible: true,
          locked: false,
          open: false,
        }
        let placed = item
        if (isWallMounted(item.kind)) {
          // Preso à parede: vai para a parede mais próxima de onde foi solto (ou a de cima).
          const pos = at
            ? nearestWall(room, at.x, at.y)
            : { wall: 'top' as const, along: room.widthCm / 2 }
          const len = wallLength(room, pos.wall)
          const along = snap ? snapAxis(pos.along, item.widthCm / 2, len) : pos.along
          placed = mountAt(item, room, pos.wall, along)
        } else if (at) {
          const p = snapPosition(item, at.x, at.y, room, snap)
          placed = { ...item, xCm: p.x, yCm: p.y }
        }
        // Novo móvel entra como a camada do topo.
        set((s) => ({ items: [...s.items, placed], selectedId: placed.id }))
      },

      updateItem: (id, patch) =>
        set((s) => ({
          // Móvel preso à parede volta para a parede depois de qualquer edição.
          items: s.items.map((i) => (i.id === id ? mountOnWall({ ...i, ...patch }, s.room) : i)),
        })),

      rotateItem: (id, deltaDeg) =>
        set((s) => ({
          items: s.items.map((i) =>
            // Preso à parede não gira: a frente sempre aponta para o quarto.
            i.id === id && !isWallMounted(i.kind)
              ? { ...i, rotationDeg: normalizeAngle(i.rotationDeg + deltaDeg) }
              : i,
          ),
        })),

      duplicateItem: (id) =>
        set((s) => {
          const idx = s.items.findIndex((i) => i.id === id)
          if (idx < 0) return s
          const src = s.items[idx]
          const copy: Item = mountOnWall(
            { ...src, id: uid(), xCm: src.xCm + 20, yCm: src.yCm + 20 },
            s.room,
          )
          const items = [...s.items]
          items.splice(idx + 1, 0, copy) // logo acima do original
          return { items, selectedId: copy.id }
        }),

      removeItem: (id) =>
        set((s) => ({
          items: s.items.filter((i) => i.id !== id),
          selectedId: s.selectedId === id ? null : s.selectedId,
        })),

      select: (id) => set({ selectedId: id }),
      setSnap: (snap) => set({ snap }),
      setShowDistances: (showDistances) => set({ showDistances }),

      loadProject: (p) =>
        set({
          room: p.room,
          items: p.items.map((i) => mountOnWall(i, p.room)),
          doors: p.doors,
          templates: p.templates,
          selectedId: null,
        }),

      toggleItemVisible: (id) =>
        set((s) => ({
          items: s.items.map((i) => (i.id === id ? { ...i, visible: !i.visible } : i)),
          // Ocultar o selecionado tira a seleção (ficaria invisível).
          selectedId: s.selectedId === id ? null : s.selectedId,
        })),

      toggleItemLocked: (id) =>
        set((s) => ({
          items: s.items.map((i) => (i.id === id ? { ...i, locked: !i.locked } : i)),
          selectedId: s.selectedId === id ? null : s.selectedId,
        })),

      toggleItemOpen: (id) =>
        set((s) => ({
          items: s.items.map((i) => (i.id === id ? { ...i, open: !i.open } : i)),
        })),

      moveItem: (id, direction) =>
        set((s) => {
          const i = s.items.findIndex((x) => x.id === id)
          const j = i + direction
          if (i < 0 || j < 0 || j >= s.items.length) return s
          const items = [...s.items]
          ;[items[i], items[j]] = [items[j], items[i]]
          return { items }
        }),

      addDoor: (opts) => {
        const { room, doors } = get()
        const kind = opts?.kind ?? 'porta'
        // Primeira porta usa o nome base; as seguintes ganham número ("Porta 2", ...).
        const base = opts?.name?.trim() || (kind === 'janela' ? 'Janela' : 'Porta')
        const same = doors.filter((d) => d.name === base || d.name.startsWith(`${base} `)).length
        const name = same ? `${base} ${same + 1}` : base
        const wall = opts?.wall ?? 'bottom'
        const len = wallLength(room, wall)
        const door: Door = clampDoor(room, {
          id: uid(),
          name,
          kind,
          wall,
          offsetCm: opts?.offsetCm ?? len / 2,
          widthCm: opts?.widthCm ?? DEFAULT_DOOR_CM,
          hinge: 'start',
          swing: 'in',
          open: false,
          visible: true,
        })
        set((s) => ({ doors: [...s.doors, door], selectedId: door.id }))
      },

      updateDoor: (id, patch) =>
        set((s) => ({
          doors: s.doors.map((d) => {
            if (d.id !== id) return d
            const next = clampDoor(s.room, { ...d, ...patch })
            // Janela não abre.
            return next.kind === 'janela' ? { ...next, open: false } : next
          }),
        })),

      removeDoor: (id) =>
        set((s) => ({
          doors: s.doors.filter((d) => d.id !== id),
          selectedId: s.selectedId === id ? null : s.selectedId,
        })),

      toggleDoorOpen: (id) =>
        set((s) => ({
          doors: s.doors.map((d) => (d.id === id && d.kind !== 'janela' ? { ...d, open: !d.open } : d)),
        })),

      toggleDoorVisible: (id) =>
        set((s) => ({
          doors: s.doors.map((d) => (d.id === id ? { ...d, visible: !d.visible } : d)),
          selectedId: s.selectedId === id ? null : s.selectedId,
        })),
    }),
    {
      name: 'change-room',
      version: 7,
      migrate: (persisted: any, version) => {
        let s = persisted
        if (version < 2) s = migrateV1(s)
        if (version < 3) s = migrateV2(s)
        if (version < 4) s = migrateV3(s)
        if (version < 5) s = migrateV4(s)
        if (version < 6) s = migrateV5(s)
        if (version < 7) s = migrateV6(s)
        return s
      },
      partialize: (s) => ({
        version: s.version,
        room: s.room,
        items: s.items,
        doors: s.doors,
        templates: s.templates,
        snap: s.snap,
        showDistances: s.showDistances,
      }),
    },
  ),
)

export function currentProject(): Project {
  const { room, items, doors, templates } = useStore.getState()
  return { version: 7, room, items, doors, templates }
}
