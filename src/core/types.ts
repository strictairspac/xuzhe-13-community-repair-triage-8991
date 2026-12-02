export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack' }
export type Assignment = { itemId: string; itemName: string; benchId: string; benchName: string; part: string; priority: number }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot; assignments?: Assignment[] }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Snapshot = { id: string; at: string; scenario: string; parameters: Parameters; inputs: string[]; result: Result; assignments?: Assignment[] }
export type Handoff = { runId: string; at: string; note: string }
export type Release = { runId: string; itemId: string; at: string; note: string }
export type Invalidation = { runId: string; at: string; reason: string }
export type State = { items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; releases: Release[]; invalidations: Invalidation[]; role: Role }
export type Capacity = { benchUsed: Record<string, number>; partUsed: Record<string, number> }

export type OccupancyEntry = {
  runId: string
  itemId: string
  itemName: string
  benchId: string
  benchName: string
  part: string
  released: boolean
  occupying: boolean
  reason: string
}
export type HandoffOccupancy = { runId: string; valid: boolean; reason: string; entries: OccupancyEntry[] }
export type Occupancy = {
  handoffs: HandoffOccupancy[]
  benchUsed: Map<string, number>
  partUsed: Map<string, number>
  occupied: Map<string, { runId: string; benchName: string }>
  entries: OccupancyEntry[]
}
