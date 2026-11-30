import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../model/store'
import { isWallMounted, OVERLAY_KINDS } from '../model/kinds'
import { DoorShape } from './DoorShape'
import { doorDistances, itemDistances } from './distances'
import {
  doorLocal,
  FULL_OPEN,
  maxOpenAngle,
  MIN_DOOR_CM,
  nearestWall,
  toGlobal,
  wallLength,
  wallMatrix,
  WALL_CM,
} from './doors'
import {
  collides,
  corners,
  footprint,
  isOutsideRoom,
  mountAt,
  snapAxis,
  normalizeAngle,
  snapPosition,
  snapToGrid,
} from './geometry'
import { FurnitureShape } from './FurnitureShape'
import { DND_PIECE, DND_TEMPLATE, isPieceDrag, type Piece } from '../ui/dnd'

interface ViewBox {
  x: number
  y: number
  w: number
  h: number
}

const MARGIN_CM = 70
const MIN_W = 40
const MAX_W = 20000

type Dir = -1 | 0 | 1
const MIN_SIZE_CM = 5
const ROTATE_STEP_DEG = 15

/** Alças de redimensionamento: (sx, sy) indica o lado/canto em coordenadas locais do móvel. */
const HANDLES: { sx: Dir; sy: Dir; cursor: string }[] = [
  { sx: -1, sy: -1, cursor: 'nwse-resize' },
  { sx: 0, sy: -1, cursor: 'ns-resize' },
  { sx: 1, sy: -1, cursor: 'nesw-resize' },
  { sx: 1, sy: 0, cursor: 'ew-resize' },
  { sx: 1, sy: 1, cursor: 'nwse-resize' },
  { sx: 0, sy: 1, cursor: 'ns-resize' },
  { sx: -1, sy: 1, cursor: 'nesw-resize' },
  { sx: -1, sy: 0, cursor: 'ew-resize' },
]

type Drag =
  | { kind: 'doorResize'; id: string; end: 'start' | 'end' }
  | { kind: 'door'; id: string; grab: number }
  | { kind: 'rotate'; id: string }
  | { kind: 'resize'; id: string; sx: Dir; sy: Dir }
  | { kind: 'item'; id: string; offX: number; offY: number }
  | { kind: 'pan'; startX: number; startY: number; vb: ViewBox; scale: number }

export function RoomCanvas() {
  const room = useStore((s) => s.room)
  const items = useStore((s) => s.items)
  const selectedId = useStore((s) => s.selectedId)
  const snap = useStore((s) => s.snap)
  const showDistances = useStore((s) => s.showDistances)
  const select = useStore((s) => s.select)
  const updateItem = useStore((s) => s.updateItem)
  const doors = useStore((s) => s.doors)
  const updateDoor = useStore((s) => s.updateDoor)
  const toggleDoorOpen = useStore((s) => s.toggleDoorOpen)
  const placeTemplate = useStore((s) => s.placeTemplate)
  const placePiece = useStore((s) => s.placePiece)

  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<Drag | null>(null)
  const [rotating, setRotating] = useState(false)

  const fitView = useCallback(
    (): ViewBox => ({
      x: -MARGIN_CM,
      y: -MARGIN_CM,
      w: room.widthCm + MARGIN_CM * 2,
      h: room.heightCm + MARGIN_CM * 2,
    }),
    [room.widthCm, room.heightCm],
  )
  const [vb, setVb] = useState<ViewBox>(fitView)

  // Reenquadra quando as dimensões do quarto mudam.
  useEffect(() => setVb(fitView()), [fitView])

  const toSvg = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current!
    const m = svg.getScreenCTM()!.inverse()
    const pt = new DOMPoint(clientX, clientY).matrixTransform(m)
    return { x: pt.x, y: pt.y }
  }, [])

  // Zoom com a roda, centrado no cursor (listener não-passivo para poder dar preventDefault).
  useEffect(() => {
    const svg = svgRef.current!
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const factor = Math.exp(e.deltaY * 0.0015)
      const p = toSvg(e.clientX, e.clientY)
      setVb((v) => zoomAt(v, p.x, p.y, factor))
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [toSvg])

  const zoomCenter = (factor: number) =>
    setVb((v) => zoomAt(v, v.x + v.w / 2, v.y + v.h / 2, factor))

  const onItemPointerDown = (e: React.PointerEvent, id: string) => {
    e.stopPropagation()
    select(id)
    const item = items.find((i) => i.id === id)!
    const p = toSvg(e.clientX, e.clientY)
    drag.current = { kind: 'item', id, offX: p.x - item.xCm, offY: p.y - item.yCm }
    svgRef.current!.setPointerCapture(e.pointerId)
  }

  const onDoorPointerDown = (e: React.PointerEvent, id: string) => {
    e.stopPropagation()
    select(id)
    const door = doors.find((d) => d.id === id)!
    const p = toSvg(e.clientX, e.clientY)
    const along = door.wall === 'top' || door.wall === 'bottom' ? p.x : p.y
    // grab evita que a porta "pule" para o ponteiro ao começar a arrastar.
    drag.current = { kind: 'door', id, grab: door.offsetCm - along }
    svgRef.current!.setPointerCapture(e.pointerId)
  }

  const onDoorEndPointerDown = (e: React.PointerEvent, id: string, end: 'start' | 'end') => {
    e.stopPropagation()
    drag.current = { kind: 'doorResize', id, end }
    svgRef.current!.setPointerCapture(e.pointerId)
  }

  const onHandlePointerDown = (e: React.PointerEvent, id: string, sx: Dir, sy: Dir) => {
    e.stopPropagation()
    drag.current = { kind: 'resize', id, sx, sy }
    svgRef.current!.setPointerCapture(e.pointerId)
  }

  const onRotatePointerDown = (e: React.PointerEvent, id: string) => {
    e.stopPropagation()
    drag.current = { kind: 'rotate', id }
    setRotating(true)
    svgRef.current!.setPointerCapture(e.pointerId)
  }

  const onBgPointerDown = (e: React.PointerEvent) => {
    select(null)
    const scale = svgRef.current!.getScreenCTM()!.a
    drag.current = { kind: 'pan', startX: e.clientX, startY: e.clientY, vb, scale }
    svgRef.current!.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    if (d.kind === 'doorResize') {
      const door = useStore.getState().doors.find((x) => x.id === d.id)
      if (!door) return
      const p = toSvg(e.clientX, e.clientY)
      const along = door.wall === 'top' || door.wall === 'bottom' ? p.x : p.y
      const len = wallLength(room, door.wall)
      const { x0, x1 } = doorLocal(door)
      const useSnap = snap && !e.altKey
      const fit = (w: number, max: number) =>
        Math.min(max, Math.max(MIN_DOOR_CM, useSnap ? snapToGrid(w) : w))
      // O batente oposto fica parado; só o batente arrastado acompanha o ponteiro.
      if (d.end === 'end') {
        const w = fit(along - x0, len - x0)
        updateDoor(d.id, { widthCm: w, offsetCm: x0 + w / 2 })
      } else {
        const w = fit(x1 - along, x1)
        updateDoor(d.id, { widthCm: w, offsetCm: x1 - w / 2 })
      }
    } else if (d.kind === 'door') {
      const door = useStore.getState().doors.find((x) => x.id === d.id)
      if (!door) return
      const p = toSvg(e.clientX, e.clientY)
      // A porta só existe nas paredes: gruda na parede mais próxima do ponteiro.
      const { wall, along } = nearestWall(room, p.x, p.y)
      let offset = wall === door.wall ? along + d.grab : along
      if (snap && !e.altKey) offset = snapToGrid(offset)
      updateDoor(d.id, { wall, offsetCm: offset })
    } else if (d.kind === 'rotate') {
      const item = useStore.getState().items.find((i) => i.id === d.id)
      if (!item) return
      const p = toSvg(e.clientX, e.clientY)
      // A alça fica "em cima" do móvel (-90°), então somamos 90° ao ângulo do ponteiro.
      let deg = (Math.atan2(p.y - item.yCm, p.x - item.xCm) * 180) / Math.PI + 90
      if (snap && !e.altKey) deg = Math.round(deg / ROTATE_STEP_DEG) * ROTATE_STEP_DEG
      updateItem(d.id, { rotationDeg: normalizeAngle(deg) })
    } else if (d.kind === 'resize') {
      const item = useStore.getState().items.find((i) => i.id === d.id)
      if (!item) return
      const p = toSvg(e.clientX, e.clientY)
      const rad = (item.rotationDeg * Math.PI) / 180
      const cos = Math.cos(rad)
      const sin = Math.sin(rad)
      // Ponteiro em coordenadas locais do móvel (sem rotação, origem no centro).
      const dx = p.x - item.xCm
      const dy = p.y - item.yCm
      const lx = dx * cos + dy * sin
      const ly = -dx * sin + dy * cos
      const useSnap = snap && !e.altKey
      const fit = (v: number) => Math.max(MIN_SIZE_CM, useSnap ? snapToGrid(v) : v)
      // A borda oposta fica fixa; só a borda arrastada acompanha o ponteiro.
      const newW = d.sx !== 0 ? fit(d.sx * lx + item.widthCm / 2) : item.widthCm
      const newD = d.sy !== 0 ? fit(d.sy * ly + item.depthCm / 2) : item.depthCm
      const shiftX = d.sx * (newW - item.widthCm) / 2
      const shiftY = d.sy * (newD - item.depthCm) / 2
      updateItem(d.id, {
        widthCm: newW,
        depthCm: newD,
        xCm: item.xCm + shiftX * cos - shiftY * sin,
        yCm: item.yCm + shiftX * sin + shiftY * cos,
      })
    } else if (d.kind === 'item') {
      const item = useStore.getState().items.find((i) => i.id === d.id)
      if (!item) return
      const p = toSvg(e.clientX, e.clientY)
      if (isWallMounted(item.kind)) {
        // Preso à parede: gruda na parede mais próxima do ponteiro e só desliza ao longo dela.
        const { wall } = nearestWall(room, p.x, p.y)
        const horizontal = wall === 'top' || wall === 'bottom'
        let along = horizontal ? p.x - d.offX : p.y - d.offY
        if (snap && !e.altKey) along = snapAxis(along, item.widthCm / 2, wallLength(room, wall))
        const m = mountAt(item, room, wall, along)
        updateItem(d.id, { xCm: m.xCm, yCm: m.yCm, rotationDeg: m.rotationDeg })
        return
      }
      const pos = snapPosition(item, p.x - d.offX, p.y - d.offY, room, snap && !e.altKey)
      updateItem(d.id, { xCm: pos.x, yCm: pos.y })
    } else {
      const dx = (e.clientX - d.startX) / d.scale
      const dy = (e.clientY - d.startY) / d.scale
      setVb({ ...d.vb, x: d.vb.x - dx, y: d.vb.y - dy })
    }
  }

  // Arrastar-e-soltar do menu de peças: a peça entra onde foi solta.
  const [dropping, setDropping] = useState(false)

  const onDragOver = (e: React.DragEvent) => {
    if (!isPieceDrag(e)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    setDropping(true)
  }

  const onDrop = (e: React.DragEvent) => {
    setDropping(false)
    if (!isPieceDrag(e)) return
    e.preventDefault()
    const at = toSvg(e.clientX, e.clientY)
    const id = e.dataTransfer.getData(DND_TEMPLATE)
    if (id) {
      placeTemplate(id, at)
      return
    }
    try {
      placePiece(JSON.parse(e.dataTransfer.getData(DND_PIECE)) as Piece, at)
    } catch {
      // Dado inválido: ignora.
    }
  }

  const endDrag = () => {
    drag.current = null
    setRotating(false)
  }

  // Estado de aviso por móvel: fora do quarto ou colidindo com outro.
  const warnings = useMemo(() => {
    // Móveis ocultos não contam. Tapete/monitor/teclado ficam sobre outros móveis de propósito.
    // Gavetas abertas contam como parte do móvel (footprint).
    const visible = items.filter((i) => i.visible).map(footprint)
    const set = new Set<string>()
    for (const a of visible) {
      if (isOutsideRoom(a, room)) set.add(a.id)
      if (OVERLAY_KINDS.includes(a.kind)) continue
      for (const b of visible) {
        if (a.id !== b.id && !OVERLAY_KINDS.includes(b.kind) && collides(a, b)) set.add(a.id)
      }
    }
    return set
  }, [items, room])

  // Quanto cada porta aberta consegue abrir: para no primeiro móvel do caminho
  // (tapete/monitor/teclado não contam). Ausente = abre os 90° inteiros.
  const doorAngles = useMemo(() => {
    const map = new Map<string, number>()
    const solid = items
      .filter((i) => i.visible && !OVERLAY_KINDS.includes(i.kind))
      .map((it) => corners(footprint(it)))
    for (const door of doors) {
      if (!door.open || !door.visible || door.kind === 'janela') continue
      const angle = maxOpenAngle(room, door, solid)
      if (angle < FULL_OPEN) map.set(door.id, angle)
    }
    return map
  }, [doors, items, room])

  const fontSize = Math.max(6, vb.w / 70)
  const handleSize = vb.w / 60
  const selected = items.find((i) => i.id === selectedId)
  const selectedDoor = doors.find((d) => d.id === selectedId)
  const iconR = vb.w / 45
  const gridStep = vb.w > 1500 ? 100 : 50

  const measures = useMemo(() => {
    if (!showDistances) return []
    if (selected?.visible) {
      // Tapete/monitor/teclado ficam sobre outros móveis: não contam como obstáculo.
      const others = items.filter(
        (i) => i.visible && i.id !== selected.id && !OVERLAY_KINDS.includes(i.kind),
      )
      return itemDistances(footprint(selected), others.map(footprint), room)
    }
    if (selectedDoor?.visible) return doorDistances(selectedDoor, room, fontSize * 1.5)
    return []
  }, [showDistances, selected, selectedDoor, items, room, fontSize])

  return (
    <div
      className={`canvas-wrap ${dropping ? 'dropping' : ''}`}
      onDragOver={onDragOver}
      onDragLeave={(e) => {
        // Ignora dragleave ao passar entre elementos filhos.
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropping(false)
      }}
      onDrop={onDrop}
    >
      <svg
        ref={svgRef}
        className="canvas"
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <defs>
          <pattern id="grid" width={gridStep} height={gridStep} patternUnits="userSpaceOnUse">
            <path
              d={`M ${gridStep} 0 L 0 0 0 ${gridStep}`}
              fill="none"
              stroke="var(--grid)"
              strokeWidth={vb.w / 1200}
            />
          </pattern>
        </defs>

        {/* Fundo clicável: limpa seleção e permite arrastar a vista */}
        <rect
          x={vb.x}
          y={vb.y}
          width={vb.w}
          height={vb.h}
          fill="transparent"
          onPointerDown={onBgPointerDown}
        />

        <rect
          x={0}
          y={0}
          width={room.widthCm}
          height={room.heightCm}
          fill="var(--floor)"
          pointerEvents="none"
        />
        <rect
          x={0}
          y={0}
          width={room.widthCm}
          height={room.heightCm}
          fill="url(#grid)"
          pointerEvents="none"
        />
        {/* Paredes: faixa de WALL_CM em volta da área útil do quarto */}
        <path
          d={`M ${-WALL_CM} ${-WALL_CM} H ${room.widthCm + WALL_CM} V ${room.heightCm + WALL_CM} H ${-WALL_CM} Z M 0 0 V ${room.heightCm} H ${room.widthCm} V 0 Z`}
          fill="var(--wall)"
          fillRule="evenodd"
          pointerEvents="none"
        />

        {/* Cotas do quarto */}
        <text
          x={room.widthCm / 2}
          y={-WALL_CM - fontSize * 0.6}
          fontSize={fontSize}
          textAnchor="middle"
          fill="var(--muted)"
          pointerEvents="none"
        >
          {formatCm(room.widthCm)}
        </text>
        <text
          x={-WALL_CM - fontSize * 0.6}
          y={room.heightCm / 2}
          fontSize={fontSize}
          textAnchor="middle"
          fill="var(--muted)"
          transform={`rotate(-90 ${-WALL_CM - fontSize * 0.6} ${room.heightCm / 2})`}
          pointerEvents="none"
        >
          {formatCm(room.heightCm)}
        </text>

        {/* Portas: embutidas na parede; com a porta aberta aparece o arco de giro */}
        {doors
          .filter((door) => door.visible)
          .map((door) => (
            <DoorShape
              key={door.id}
              door={door}
              room={room}
              selected={door.id === selectedId}
              openAngle={doorAngles.get(door.id) ?? FULL_OPEN}
              fontSize={fontSize}
              onPointerDown={(e) => onDoorPointerDown(e, door.id)}
            />
          ))}

        {/* Cada móvel é uma camada: do primeiro (embaixo) ao último (topo); ocultos não aparecem */}
        {items
          .filter((item) => item.visible)
          .map((item) => (
            <FurnitureShape
              key={item.id}
              item={item}
              selected={item.id === selectedId}
              warning={warnings.has(item.id)}
              locked={item.locked}
              fontSize={fontSize}
              onPointerDown={(e) => onItemPointerDown(e, item.id)}
            />
          ))}

        {/* Cotas: distância da peça/porta selecionada até móveis e paredes */}
        {measures.map((m, i) => {
          const len = Math.hypot(m.x2 - m.x1, m.y2 - m.y1)
          // Perpendicular unitária para os traços nas pontas da cota.
          const px = -(m.y2 - m.y1) / len
          const py = (m.x2 - m.x1) / len
          const t = handleSize * 0.4
          return (
            <g key={i} pointerEvents="none" stroke="var(--measure)" strokeWidth={1.5}>
              <line x1={m.x1} y1={m.y1} x2={m.x2} y2={m.y2} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
              {[[m.x1, m.y1], [m.x2, m.y2]].map(([x, y], k) => (
                <line key={k} x1={x - px * t} y1={y - py * t} x2={x + px * t} y2={y + py * t} vectorEffect="non-scaling-stroke" />
              ))}
              <text
                x={(m.x1 + m.x2) / 2}
                y={(m.y1 + m.y2) / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={fontSize}
                fontWeight={600}
                fill="var(--measure)"
                stroke="var(--floor)"
                strokeWidth={fontSize / 3}
                paintOrder="stroke"
                style={{ userSelect: 'none' }}
              >
                {formatCm(m.value)}
              </text>
            </g>
          )
        })}

        {/* Controles da porta selecionada: botões acima dela (fora da parede) e alças nas pontas */}
        {selectedDoor && selectedDoor.visible && (() => {
          const door = selectedDoor
          const c = toGlobal(room, door.wall, door.offsetCm, -WALL_CM - iconR * 1.7)
          const gap = iconR * 2.4
          const { x0, x1, hy } = doorLocal(door)
          const resizeCursor = door.wall === 'top' || door.wall === 'bottom' ? 'ew-resize' : 'ns-resize'
          const isWindow = door.kind === 'janela'
          const buttons = [
            {
              dx: -gap,
              title: 'Trocar o lado da dobradiça',
              active: false,
              run: () => updateDoor(door.id, { hinge: door.hinge === 'start' ? 'end' : 'start' }),
              glyph: <path d="M -9 -3 H 9 M 5 -7 L 9 -3 L 5 1 M 9 4 H -9 M -5 0 L -9 4 L -5 8" />,
            },
            {
              dx: 0,
              title: door.open ? 'Fechar porta' : 'Abrir porta e mostrar o arco de giro',
              active: door.open,
              run: () => toggleDoorOpen(door.id),
              glyph: (
                <>
                  <path d="M -8 7 H 8" />
                  <path d="M -6 7 V -7" />
                  <path d="M -6 -7 A 14 14 0 0 1 8 7" strokeDasharray="2.5 2.5" />
                </>
              ),
            },
            {
              dx: gap,
              title: door.swing === 'in' ? 'Abre para dentro: clique para abrir para fora' : 'Abre para fora: clique para abrir para dentro',
              active: false,
              run: () => updateDoor(door.id, { swing: door.swing === 'in' ? 'out' : 'in' }),
              glyph: <path d="M -9 0 H 9 M 0 -3 V -10 M -3 -7 L 0 -10 L 3 -7 M 0 3 V 10 M -3 7 L 0 10 L 3 7" />,
            },
          ]
            // Janela não abre: sem botões, só as alças de largura.
            .filter(() => !isWindow)
          return (
            <>
              {/* Alças de tamanho nas duas pontas do vão */}
              <g transform={wallMatrix(room, door.wall)}>
                {([['start', x0], ['end', x1]] as const).map(([end, x]) => (
                  <rect
                    key={end}
                    x={x - handleSize / 2}
                    y={hy - handleSize / 2}
                    width={handleSize}
                    height={handleSize}
                    rx={handleSize * 0.2}
                    fill="var(--panel)"
                    stroke="var(--accent)"
                    strokeWidth={handleSize / 5}
                    style={{ cursor: resizeCursor }}
                    onPointerDown={(e) => onDoorEndPointerDown(e, door.id, end)}
                  >
                    <title>Arraste para mudar a largura da porta</title>
                  </rect>
                ))}
              </g>

              {buttons.map((b) => (
                <g
                  key={b.title}
                  transform={`translate(${c.x + b.dx} ${c.y})`}
                  style={{ cursor: 'pointer' }}
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    b.run()
                  }}
                >
                  <circle
                    r={iconR}
                    fill={b.active ? 'var(--accent)' : 'var(--panel)'}
                    stroke="var(--accent)"
                    strokeWidth={iconR / 8}
                  />
                  <g
                    transform={`scale(${iconR / 14})`}
                    fill="none"
                    stroke={b.active ? '#fff' : 'var(--accent)'}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {b.glyph}
                  </g>
                  <title>{b.title}</title>
                </g>
              ))}
            </>
          )
        })()}

        {/* Alças de redimensionamento do móvel selecionado */}
        {selected && !selected.locked && selected.visible && (
          <g transform={`translate(${selected.xCm} ${selected.yCm}) rotate(${selected.rotationDeg})`}>
            {/* Alça de rotação: arraste o círculo em volta do centro do móvel (preso à parede não gira) */}
            {!isWallMounted(selected.kind) && (
            <>
            <line
              x1={0}
              y1={-selected.depthCm / 2}
              x2={0}
              y2={-selected.depthCm / 2 - handleSize * 3}
              stroke="var(--accent)"
              strokeWidth={handleSize / 6}
              pointerEvents="none"
            />
            <circle
              cx={0}
              cy={-selected.depthCm / 2 - handleSize * 3}
              r={handleSize * 0.75}
              fill="var(--panel)"
              stroke="var(--accent)"
              strokeWidth={handleSize / 5}
              style={{ cursor: rotating ? 'grabbing' : 'grab' }}
              onPointerDown={(e) => onRotatePointerDown(e, selected.id)}
            >
              <title>Arraste para girar (Alt: sem encaixe de 15°)</title>
            </circle>
            </>
            )}
            {rotating && (
              <text
                transform={`rotate(${-selected.rotationDeg})`}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={fontSize * 1.4}
                fill="var(--text)"
                stroke="var(--floor)"
                strokeWidth={fontSize / 3}
                paintOrder="stroke"
                pointerEvents="none"
                style={{ userSelect: 'none' }}
              >
                {Math.round(selected.rotationDeg)}°
              </text>
            )}
            {HANDLES.map((h) => (
              <rect
                key={`${h.sx},${h.sy}`}
                x={(h.sx * selected.widthCm) / 2 - handleSize / 2}
                y={(h.sy * selected.depthCm) / 2 - handleSize / 2}
                width={handleSize}
                height={handleSize}
                rx={handleSize * 0.2}
                fill="var(--panel)"
                stroke="var(--accent)"
                strokeWidth={handleSize / 5}
                style={{ cursor: h.cursor }}
                onPointerDown={(e) => onHandlePointerDown(e, selected.id, h.sx, h.sy)}
              />
            ))}
          </g>
        )}
      </svg>

      <div className="zoom-controls">
        <button onClick={() => zoomCenter(0.8)} title="Aproximar">+</button>
        <button onClick={() => zoomCenter(1.25)} title="Afastar">−</button>
        <button onClick={() => setVb(fitView())} title="Enquadrar quarto">⤢</button>
      </div>
    </div>
  )
}

function zoomAt(v: ViewBox, px: number, py: number, factor: number): ViewBox {
  const w = Math.min(MAX_W, Math.max(MIN_W, v.w * factor))
  const f = w / v.w
  return {
    x: px - (px - v.x) * f,
    y: py - (py - v.y) * f,
    w,
    h: v.h * f,
  }
}

export function formatCm(cm: number): string {
  const rounded = Math.round(cm * 10) / 10
  return `${rounded} cm`
}
