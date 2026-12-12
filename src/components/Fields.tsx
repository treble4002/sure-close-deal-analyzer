import { useState } from 'react'
import { formatNumberInput, parseNumberInput } from '../lib/format'

type NumberFieldProps = {
  label: string
  value: number | null
  onChange: (value: number | null) => void
  prefix?: string
  suffix?: string
  min?: number
  max?: number
  integer?: boolean
  hint?: string
  placeholder?: string
  testId?: string
  emptyValue?: number | null
  ariaLabel?: string
  dense?: boolean
}

export function NumberField({
  label,
  value,
  onChange,
  prefix,
  suffix,
  min,
  max,
  integer,
  hint,
  placeholder,
  testId,
  emptyValue = 0,
  ariaLabel,
  dense = false,
}: NumberFieldProps) {
  const [focused, setFocused] = useState(false)
  const [text, setText] = useState('')
  const display = focused ? text : value === null ? '' : formatNumberInput(value)

  function emit(next: number | null) {
    if (next === value) return
    onChange(next)
  }

  function commit(raw: string, blur: boolean) {
    if (raw.trim() === '') {
      emit(emptyValue)
      return
    }
    const parsed = parseNumberInput(raw)
    if (parsed === null) {
      if (blur) emit(value)
      return
    }
    let next = parsed
    if (blur && min !== undefined) next = Math.max(min, next)
    if (max !== undefined && next > max) next = max
    if (blur && integer) next = Math.round(next)
    emit(next)
  }

  return (
    <label className="block">
      {dense ? null : <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>}
      <span
        className={`flex items-center rounded-xl border border-line bg-white px-3 focus-within:border-gold-deep ${
          dense ? 'min-h-11' : 'min-h-12'
        }`}
      >
        {prefix ? <span className="pr-1 text-muted">{prefix}</span> : null}
        <input
          data-testid={testId}
          aria-label={ariaLabel ?? label}
          inputMode={integer ? 'numeric' : 'decimal'}
          autoComplete="off"
          placeholder={placeholder}
          className="w-full bg-transparent py-2.5 text-base text-ink outline-none tabular-nums placeholder:text-[#b7afa3]"
          value={display}
          onFocus={(event) => {
            setFocused(true)
            setText(value === null || value === 0 ? '' : String(value))
            event.currentTarget.select()
          }}
          onChange={(event) => {
            const raw = event.target.value
            setText(raw)
            commit(raw, false)
          }}
          onBlur={(event) => {
            commit(event.currentTarget.value, true)
            setFocused(false)
          }}
        />
        {suffix ? <span className="pl-1 text-sm text-muted">{suffix}</span> : null}
      </span>
      {hint ? <span className="mt-1.5 block text-xs leading-5 text-muted">{hint}</span> : null}
    </label>
  )
}
