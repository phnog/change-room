import { guessKind } from './kinds'

export const FLOOR_LAYER_ID = 'layer-chao'
export const FURNITURE_LAYER_ID = 'layer-moveis'

export function defaultLayers() {
  return [
    { id: FLOOR_LAYER_ID, name: 'Chão', visible: true, locked: false },
    { id: FURNITURE_LAYER_ID, name: 'Móveis', visible: true, locked: false },
  ]
}

/** Converte um projeto v1 (sem camadas) para v2: todos os móveis vão para "Móveis". */
export function migrateV1(raw: any): any {
  return {
    ...raw,
    version: 2,
    layers: defaultLayers(),
    items: (raw.items ?? []).map((i: any) => ({ ...i, layerId: FURNITURE_LAYER_ID })),
  }
}

/** v2 → v3: remove a cor e infere o tipo (ícone) pelo nome. */
export function migrateV2(raw: any): any {
  const withKind = ({ color: _color, ...rest }: any) => ({ ...rest, kind: guessKind(rest.name ?? '') })
  return {
    ...raw,
    version: 3,
    items: (raw.items ?? []).map(withKind),
    templates: (raw.templates ?? []).map(withKind),
  }
}

/** v3 → v4: some o conceito de camada compartilhada; cada móvel vira sua própria camada. */
export function migrateV3(raw: any): any {
  const layers: any[] = raw.layers ?? []
  const order = new Map(layers.map((l, i) => [l.id, i]))
  const byId = new Map(layers.map((l) => [l.id, l]))
  const items = (raw.items ?? [])
    .map((it: any, i: number) => ({ it, i, o: order.get(it.layerId) ?? 0 }))
    .sort((a: any, b: any) => a.o - b.o || a.i - b.i)
    .map(({ it }: any) => {
      const { layerId, ...rest } = it
      const l = byId.get(layerId)
      return { ...rest, visible: l ? l.visible : true, locked: l ? l.locked : false }
    })
  const { layers: _layers, ...rest } = raw
  return { ...rest, version: 4, items }
}

/** v4 → v5: adiciona a lista de portas (vazia). */
export function migrateV4(raw: any): any {
  return { ...raw, version: 5, doors: raw.doors ?? [] }
}

/** v6 → v7: portas ganham tipo (porta/janela) e móveis ganham gavetas abertas/fechadas. */
export function migrateV6(raw: any): any {
  return {
    ...raw,
    version: 7,
    items: (raw.items ?? []).map((i: any) => ({ ...i, open: i.open ?? false })),
    doors: (raw.doors ?? []).map((d: any) => ({ ...d, kind: d.kind ?? 'porta' })),
  }
}

/** v5 → v6: a porta passa a ser uma peça da lista (tipo "porta"). */
export function migrateV5(raw: any): any {
  const templates: any[] = raw.templates ?? []
  const hasDoor = templates.some((t) => t.kind === 'porta')
  return {
    ...raw,
    version: 6,
    templates: hasDoor
      ? templates
      : [{ id: 'tpl-porta', name: 'Porta', widthCm: 80, depthCm: 12, kind: 'porta' }, ...templates],
  }
}
