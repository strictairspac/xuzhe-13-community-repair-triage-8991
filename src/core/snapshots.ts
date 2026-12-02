import { evaluateWith } from '../domain/analysis'
import type { Limits } from '../domain/resources'
import type { Item, Parameters, Snapshot } from './types'

export function createSnapshot(items: Item[], values: Parameters, scenario: string, limits: Limits): Snapshot {
  const inputs = items.map(item => item.name + ' · ' + item.id)
  const parameters = { ...values }
  const result = evaluateWith(items, parameters, limits)
  return {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    scenario, parameters, inputs,
    result,
    assignments: result.assignments ?? [],
  }
}
