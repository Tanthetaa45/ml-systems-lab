/*
 * WHAT THIS FILE IS FOR
 * Checks the schema-driven form against the real schema the worker's DummyConfig emits
 * (Pydantic model_json_schema()): the right field class per property, defaults, range checks,
 * nullable "int | None" fields, and omitting empty inputs so the module's defaults apply.
 */
import { describe, expect, it } from 'vitest'

import { BooleanField, ConfigSchema, EnumField, IntegerField, JsonField, NumberField } from './SchemaField'

// Copied from DummyConfig.model_json_schema() in worker/src/mlsl_worker/diagnostics/dummy_experiment.py
const DUMMY_SCHEMA = {
  additionalProperties: false,
  properties: {
    steps: { default: 10, description: 'Number of steps to run', maximum: 10000, minimum: 1, title: 'Steps', type: 'integer' },
    step_seconds: { default: 0.2, description: 'Sleep per step', maximum: 60, minimum: 0, title: 'Step Seconds', type: 'number' },
    fail_at_step: {
      anyOf: [{ minimum: 0, type: 'integer' }, { type: 'null' }],
      default: null,
      description: 'Raise an error at this step',
      title: 'Fail At Step',
    },
  },
  title: 'DummyConfig',
  type: 'object',
}

describe('ConfigSchema', () => {
  const schema = ConfigSchema.from(DUMMY_SCHEMA)

  it('creates one field class per JSON-Schema type', () => {
    const [steps, seconds, failAt] = schema.fields
    expect(steps).toBeInstanceOf(IntegerField)
    expect(seconds).toBeInstanceOf(NumberField)
    expect(failAt).toBeInstanceOf(IntegerField) // anyOf [integer, null] -> nullable integer
    expect(failAt?.nullable).toBe(true)
    expect(steps?.hint).toBe('1 – 10000')
  })

  it('pre-fills defaults and builds a typed config', () => {
    const values = schema.initialValues()
    expect(values).toEqual({ steps: '10', step_seconds: '0.2', fail_at_step: '' })
    expect(schema.build({ ...values, fail_at_step: '3' })).toEqual({
      config: { steps: 10, step_seconds: 0.2, fail_at_step: 3 },
      errors: {},
    })
  })

  it('reports range and type errors per field', () => {
    const { errors } = schema.build({ steps: '0', step_seconds: 'fast', fail_at_step: '1.5' })
    expect(errors).toEqual({ steps: 'Must be ≥ 1', step_seconds: 'Must be a number', fail_at_step: 'Must be a whole number' })
  })

  it('leaves empty optional inputs out so the module default applies', () => {
    expect(schema.build({ steps: '', step_seconds: '', fail_at_step: '' }).config).toEqual({})
  })

  it('handles enum, boolean, required and unknown types', () => {
    const other = ConfigSchema.from({
      required: ['mode'],
      properties: {
        mode: { enum: ['fast', 'exact'], type: 'string' },
        verbose: { type: 'boolean', default: false },
        shape: { type: 'array' },
      },
    })
    const [mode, verbose, shape] = other.fields
    expect(mode).toBeInstanceOf(EnumField)
    expect(verbose).toBeInstanceOf(BooleanField)
    expect(shape).toBeInstanceOf(JsonField)
    expect(other.build({ mode: '', verbose: 'true', shape: '[1,2]' })).toEqual({
      config: { verbose: true, shape: [1, 2] },
      errors: { mode: 'Required' },
    })
  })
})
