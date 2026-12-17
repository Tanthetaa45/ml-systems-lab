/*
 * WHAT THIS FILE IS FOR
 * Draws one SchemaField: label, the right control for its type (number / text / select / JSON
 * textarea), the description, the allowed range and any error. It only reads field.control,
 * field.options and field.hint; the parsing rules live in the field classes.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   NewExperimentPage -> ConfigSchema.fields.map(field => <SchemaFieldInput field ... />)
 *
 * ON THE FRONTEND
 *   One row of the Configuration section, e.g. "Steps  [10]  Number of steps to run · 1 – 10000".
 */
import { errorClasses, hintClasses, inputClasses, labelClasses } from '@/components/ui/form'
import { cn } from '@/utils/cn'

import type { SchemaField } from './SchemaField'

interface Props {
  field: SchemaField
  value: string
  error: string | undefined
  onChange: (value: string) => void
}

/** Placeholder text: "none" for nullable fields, the default when there is one. */
function placeholderFor(field: SchemaField): string | undefined {
  if (field.nullable) return 'none'
  return field.hasDefault ? `default ${field.defaultText}` : undefined
}

/** The input element for the field's control type. */
function Control({ field, value, error, onChange, id }: Props & { id: string }) {
  const common = { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': `${id}-hint` }
  switch (field.control) {
    case 'select':
      return (
        <select {...common} value={value} onChange={(e) => onChange(e.target.value)} className={inputClasses}>
          <option value="">{field.hasDefault ? `Default (${field.defaultText || 'none'})` : '—'}</option>
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )
    case 'json':
      return (
        <textarea
          {...common}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
          spellCheck={false}
          className={cn(inputClasses, 'h-auto py-1.5 font-mono')}
        />
      )
    case 'number':
    case 'text':
      return (
        <input
          {...common}
          type="text"
          inputMode={field.control === 'number' ? 'decimal' : undefined}
          value={value}
          placeholder={placeholderFor(field)}
          onChange={(e) => onChange(e.target.value)}
          className={cn(inputClasses, field.control === 'number' && 'font-mono tabular-nums')}
        />
      )
  }
}

export function SchemaFieldInput(props: Props) {
  const { field, error } = props
  const id = `config-${field.key}`
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className={labelClasses}>
        {field.title}
        <span className="ml-1.5 font-mono text-[11px] font-normal text-fg-muted">{field.key}</span>
      </label>
      <Control {...props} id={id} />
      <p id={`${id}-hint`} className={error ? errorClasses : hintClasses}>
        {error ?? [field.description, field.hint].filter(Boolean).join(' · ')}
      </p>
    </div>
  )
}
