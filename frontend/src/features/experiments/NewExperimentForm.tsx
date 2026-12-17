/*
 * WHAT THIS FILE IS FOR
 * The form for one chosen module: name, the module's own config fields (generated from its JSON
 * Schema by ConfigSchema), workload, seed, device, and "save as draft". Validates locally first
 * (field errors inline), then POSTs; server-side errors (400 field list, 409 inactive module)
 * are shown under the submit button. The page renders it with key={module.id}, so switching
 * modules starts a fresh form.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   NewExperimentPage -> <NewExperimentForm module /> -> experimentApi.create(request)
 *   -> POST /api/experiments (ExperimentController.create -> ExperimentService.create)
 *   -> 201 ExperimentResponse -> navigate to /experiments/{id}.
 *
 * ON THE FRONTEND
 *   Three panels: Run (name/seed/device), Configuration (generated fields), Workload; then the
 *   "Create & queue" / "Save draft" button.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { errorClasses, hintClasses, inputClasses, labelClasses } from '@/components/ui/form'
import { Panel } from '@/components/ui/Panel'
import { experimentApi, experimentKeys } from '@/services/api/experiments'
import { describeError } from '@/services/http-client'
import type { CreateExperimentRequest, PaperModule } from '@/types/api'
import { cn } from '@/utils/cn'

import { ConfigSchema } from './schema/SchemaField'
import { SchemaFieldInput } from './schema/SchemaFieldInput'

type FormErrors = Record<string, string>

export function NewExperimentForm({ module }: { module: PaperModule }) {
  const schema = useMemo(() => ConfigSchema.from(module.configSchema), [module.configSchema])
  const [configValues, setConfigValues] = useState(() => schema.initialValues())
  const [name, setName] = useState(`${module.name} run`)
  const [seed, setSeed] = useState('42')
  const [device, setDevice] = useState(module.supportedDevices[0] ?? 'cpu')
  const [generator, setGenerator] = useState('synthetic')
  const [params, setParams] = useState('{}')
  const [draft, setDraft] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})

  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const create = useMutation({
    mutationFn: (request: CreateExperimentRequest) => experimentApi.create(request),
    onSuccess: async (experiment) => {
      await queryClient.invalidateQueries({ queryKey: experimentKeys.all })
      await navigate(`/experiments/${experiment.id}`)
    },
  })

  /** Validate everything locally; returns the request, or null after recording the errors. */
  const buildRequest = (): CreateExperimentRequest | null => {
    const { config, errors: configErrors } = schema.build(configValues)
    const next: FormErrors = { ...configErrors }
    if (!name.trim()) next.name = 'Required'
    if (!/^\d+$/.test(seed.trim())) next.seed = 'A whole number ≥ 0'
    if (!generator.trim()) next.generator = 'Required'
    let parsedParams: Record<string, unknown> = {}
    try {
      const value: unknown = JSON.parse(params || '{}')
      if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error()
      parsedParams = value as Record<string, unknown>
    } catch {
      next.params = 'Must be a JSON object, e.g. {"n": 1024}'
    }
    setErrors(next)
    if (Object.keys(next).length > 0) return null
    return {
      name: name.trim(),
      implementationId: module.id,
      config,
      workload: { generator: generator.trim(), params: parsedParams },
      seed: Number(seed),
      device,
      draft,
    }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const request = buildRequest()
    if (request) create.mutate(request)
  }

  let submitLabel = draft ? 'Save draft' : 'Create & queue'
  if (create.isPending) submitLabel = 'Creating…'

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <Panel title="Run">
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
          <TextField id="name" label="Name" value={name} onChange={setName} error={errors.name} />
          <TextField id="seed" label="Seed" value={seed} onChange={setSeed} error={errors.seed} hint="Same seed + config = same run" mono />
          <div className="grid gap-1.5">
            <label htmlFor="device" className={labelClasses}>Device</label>
            <select id="device" value={device} onChange={(e) => setDevice(e.target.value)} className={inputClasses}>
              {module.supportedDevices.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <p className={hintClasses}>Supported by this module</p>
          </div>
        </div>
      </Panel>

      <Panel title="Configuration" description={<span className="font-mono">{module.moduleKey}@{module.version}</span>}>
        {schema.fields.length === 0 ? (
          <p className="text-[13px] text-fg-muted">This module takes no configuration.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {schema.fields.map((field) => (
              <SchemaFieldInput
                key={field.key}
                field={field}
                value={configValues[field.key] ?? ''}
                error={errors[field.key]}
                onChange={(value) => setConfigValues((prev) => ({ ...prev, [field.key]: value }))}
              />
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Workload" description="The input the module runs on: a generator name plus its parameters">
        <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
          <TextField id="generator" label="Generator" value={generator} onChange={setGenerator} error={errors.generator} mono />
          <div className="grid gap-1.5">
            <label htmlFor="params" className={labelClasses}>Parameters</label>
            <textarea
              id="params"
              rows={3}
              spellCheck={false}
              value={params}
              onChange={(e) => setParams(e.target.value)}
              aria-invalid={errors.params ? true : undefined}
              className={cn(inputClasses, 'h-auto py-1.5 font-mono')}
            />
            <p className={errors.params ? errorClasses : hintClasses}>{errors.params ?? 'JSON object'}</p>
          </div>
        </div>
      </Panel>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {create.isError && <p role="alert" className={cn(errorClasses, 'mr-auto')}>{describeError(create.error)}</p>}
        <label className="flex items-center gap-2 text-[13px] text-fg-muted">
          <input type="checkbox" checked={draft} onChange={(e) => setDraft(e.target.checked)} className="size-3.5" />
          Save as draft (don&apos;t queue yet)
        </label>
        <button type="submit" disabled={create.isPending} className={buttonClasses({ variant: 'primary' })}>
          {submitLabel}
        </button>
      </div>
    </form>
  )
}

interface TextFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error: string | undefined
  hint?: string
  mono?: boolean
}

function TextField({ id, label, value, onChange, error, hint, mono }: TextFieldProps) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className={labelClasses}>{label}</label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        className={cn(inputClasses, mono && 'font-mono')}
      />
      {(error ?? hint) && <p className={error ? errorClasses : hintClasses}>{error ?? hint}</p>}
    </div>
  )
}
