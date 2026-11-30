import { useEffect, useState } from 'react'

interface Props {
  label: string
  value: number
  onCommit: (v: number) => void
  min?: number
  step?: number
  suffix?: string
}

/** Input numérico que só confirma valores válidos (permite digitar livremente). */
export function NumberField({ label, value, onCommit, min, step = 1, suffix = 'cm' }: Props) {
  const [text, setText] = useState(String(round(value)))

  useEffect(() => setText(String(round(value))), [value])

  const handle = (s: string) => {
    setText(s)
    const n = Number(s)
    if (s.trim() !== '' && Number.isFinite(n) && (min === undefined || n >= min)) onCommit(n)
  }

  return (
    <label className="field">
      <span>{label}</span>
      <div className="field-input">
        <input
          type="number"
          inputMode="decimal"
          value={text}
          step={step}
          min={min}
          onChange={(e) => handle(e.target.value)}
          onBlur={() => setText(String(round(value)))}
        />
        {suffix && <em>{suffix}</em>}
      </div>
    </label>
  )
}

const round = (n: number) => Math.round(n * 10) / 10
