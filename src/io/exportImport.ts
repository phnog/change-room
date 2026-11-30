import { GENERIC_KIND, isKind } from '../model/kinds'
import { clampDoor } from '../canvas/doors'
import { migrateV1, migrateV2, migrateV3, migrateV4, migrateV5, migrateV6 } from '../model/migrate'
import type { Project } from '../model/types'

export function exportProject(project: Project) {
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'meu-quarto.json'
  a.click()
  URL.revokeObjectURL(url)
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isStr = (v: unknown): v is string => typeof v === 'string'

/** Valida e normaliza um JSON de projeto. Lança Error com mensagem legível. */
export function parseProject(text: string): Project {
  let raw: any
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('Arquivo não é um JSON válido.')
  }
  if (raw && raw.version === 1) raw = migrateV1(raw)
  if (raw && raw.version === 2) raw = migrateV2(raw)
  if (raw && raw.version === 3) raw = migrateV3(raw)
  if (raw && raw.version === 4) raw = migrateV4(raw)
  if (raw && raw.version === 5) raw = migrateV5(raw)
  if (raw && raw.version === 6) raw = migrateV6(raw)
  if (!raw || raw.version !== 7) throw new Error('Versão de projeto não suportada.')
  const room = raw.room
  if (!room || !isNum(room.widthCm) || !isNum(room.heightCm) || room.widthCm <= 0 || room.heightCm <= 0)
    throw new Error('Dimensões do quarto inválidas.')
  if (!Array.isArray(raw.items) || !Array.isArray(raw.templates) || !Array.isArray(raw.doors))
    throw new Error('Projeto incompleto.')

  for (const i of raw.items) {
    if (
      !isStr(i.id) || !isStr(i.name) || !isStr(i.kind) ||
      typeof i.visible !== 'boolean' || typeof i.locked !== 'boolean' || typeof i.open !== 'boolean' ||
      !isNum(i.widthCm) || !isNum(i.depthCm) || i.widthCm <= 0 || i.depthCm <= 0 ||
      !isNum(i.xCm) || !isNum(i.yCm) || !isNum(i.rotationDeg)
    )
      throw new Error('Há um móvel inválido no arquivo.')
  }
  for (const t of raw.templates) {
    if (
      !isStr(t.id) || !isStr(t.name) || !isStr(t.kind) ||
      !isNum(t.widthCm) || !isNum(t.depthCm) || t.widthCm <= 0 || t.depthCm <= 0
    )
      throw new Error('Há uma peça inválida no arquivo.')
  }
  for (const d of raw.doors) {
    if (
      !isStr(d.id) || !isStr(d.name) || !['porta', 'janela'].includes(d.kind) ||
      !['top', 'right', 'bottom', 'left'].includes(d.wall) ||
      !isNum(d.offsetCm) || !isNum(d.widthCm) || d.widthCm <= 0 ||
      !['start', 'end'].includes(d.hinge) || !['in', 'out'].includes(d.swing) ||
      typeof d.open !== 'boolean' || typeof d.visible !== 'boolean'
    )
      throw new Error('Há uma porta ou janela inválida no arquivo.')
  }
  // Janela não abre.
  raw.doors = raw.doors.map((d: any) =>
    clampDoor(raw.room, d.kind === 'janela' ? { ...d, open: false } : d),
  )
  // Tipos desconhecidos (arquivo de versão futura) viram retângulo simples.
  for (const x of [...raw.items, ...raw.templates]) if (!isKind(x.kind)) x.kind = GENERIC_KIND
  return raw as Project
}
