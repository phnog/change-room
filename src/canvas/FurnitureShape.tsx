import { GENERIC_KIND, hasDrawers } from '../model/kinds'
import type { Item } from '../model/types'
import { drawerExtCm } from './geometry'
import { Sprite } from './sprites'

interface Props {
  item: Item
  selected: boolean
  warning: boolean
  locked: boolean
  fontSize: number
  onPointerDown: (e: React.PointerEvent) => void
}

export function FurnitureShape({ item, selected, warning, locked, fontSize, onPointerDown }: Props) {
  const { widthCm: w, depthCm: d } = item
  const fs = Math.min(fontSize, Math.min(w, d) / 3.5)
  const highlighted = selected || warning
  // Ícones já identificam o móvel; o nome só aparece quando selecionado ou sem ícone.
  const showLabel = selected || item.kind === GENERIC_KIND
  // Gavetas abertas avançam pela frente (+y): destaque e clique cobrem essa área também.
  const ext = item.open && hasDrawers(item.kind) ? drawerExtCm(d) : 0

  return (
    <g
      transform={`translate(${item.xCm} ${item.yCm}) rotate(${item.rotationDeg})`}
      onPointerDown={onPointerDown}
      style={{ cursor: 'move' }}
      pointerEvents={locked ? 'none' : undefined}
    >
      {/* Área de clique cobrindo o retângulo inteiro */}
      <rect x={-w / 2} y={-d / 2} width={w} height={d + ext} fill="transparent" />
      <Sprite kind={item.kind} w={w} d={d} open={item.open} />

      {highlighted && (
        <rect
          x={-w / 2}
          y={-d / 2}
          width={w}
          height={d + ext}
          fill={warning ? 'var(--danger)' : 'var(--accent)'}
          fillOpacity={0.12}
          stroke={warning ? 'var(--danger)' : 'var(--accent)'}
          strokeWidth={fontSize / 4}
          strokeDasharray={warning ? `${fontSize / 2} ${fontSize / 3}` : undefined}
          pointerEvents="none"
        />
      )}

      {/* Texto sempre na horizontal: contra-rotaciona */}
      {showLabel && (
        <g transform={`rotate(${-item.rotationDeg})`} pointerEvents="none">
          <text
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={fs}
            y={selected ? -fs * 0.6 : 0}
            fill="var(--text)"
            stroke="var(--floor)"
            strokeWidth={fs / 4}
            paintOrder="stroke"
            style={{ userSelect: 'none' }}
          >
            {item.name}
          </text>
          {selected && (
            <text
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={fs * 0.8}
              y={fs * 0.6}
              fill="var(--text)"
              stroke="var(--floor)"
              strokeWidth={fs / 4}
              paintOrder="stroke"
              style={{ userSelect: 'none' }}
            >
              {round(w)}×{round(d)}
            </text>
          )}
        </g>
      )}
    </g>
  )
}

const round = (n: number) => Math.round(n * 10) / 10
