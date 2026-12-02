import type { Assignment, Item, Parameters } from '../core/types'

export const number = (value: number | string | undefined) => Math.max(0, Math.floor(Number(value) || 0))
export const skillsOf = (item: Item) => String(item.values.skills ?? '').split(/[/、，,]/).map(skill => skill.trim()).filter(Boolean)
export const code = (item: Item) => String(item.values.part ?? '').trim()
export const noPart = (part: string) => part === '' || part === '无'

export type BenchLimit = { item: Item; slots: number; available: string[] }
export type Limits = { benches: Map<string, BenchLimit>; stock: Map<string, number> }

/** Physical capacity from the current records. Reserved stock stays included in `stock`. */
export function limitsOf(items: Item[], parameters: Parameters, freshStock = false): Limits {
  const reserve = freshStock ? 0 : number(parameters.reserve)
  const cap = number(parameters.benchCap)
  const benches = new Map<string, BenchLimit>()
  const stock = new Map<string, number>()
  for (const item of items) {
    if (item.values.kind === '工位') {
      const available = skillsOf(item).filter(skill => skill !== parameters.closed)
      benches.set(item.id, { item, available, slots: available.length ? Math.min(cap, number(item.values.slots)) : 0 })
    } else if (item.values.kind === '备件') {
      stock.set(code(item), (stock.get(code(item)) ?? 0) + number(item.values.slots))
    }
  }
  for (const [part, count] of stock) stock.set(part, Math.max(0, count - reserve))
  return { benches, stock }
}

/** Fit a fixed set of assignments into capacity that has already been netted of earlier holders. */
export function fitAssignments(assignments: Assignment[], limits: Limits, benchUsed: Map<string, number>, partUsed: Map<string, number>) {
  const nextBench = new Map(benchUsed)
  const nextPart = new Map(partUsed)
  const error = fitReason(assignments, limits)
  if (error) return { error } as const
  for (const assignment of assignments) {
    const bench = limits.benches.get(assignment.benchId)!
    bench.slots -= 1
    nextBench.set(assignment.benchId, (nextBench.get(assignment.benchId) ?? 0) + 1)
    if (!noPart(assignment.part)) {
      limits.stock.set(assignment.part, (limits.stock.get(assignment.part) ?? 0) - 1)
      nextPart.set(assignment.part, (nextPart.get(assignment.part) ?? 0) + 1)
    }
  }
  return { benchUsed: nextBench, partUsed: nextPart } as const
}

/** Reason the assignment set will not fit, without mutating limits. */
export function fitReason(assignments: Assignment[], limits: Limits): string {
  const slots = new Map<string, number>()
  const stock = new Map(limits.stock)
  for (const assignment of assignments) {
    const row = limits.benches.get(assignment.benchId)
    if (!row) return `工位「${assignment.benchName}」已停用或不存在`
    slots.set(assignment.benchId, (slots.get(assignment.benchId) ?? 0) + 1)
    if ((slots.get(assignment.benchId) ?? 0) > row.slots) return `工位「${row.item.name}」名额不足`
    if (!noPart(assignment.part)) {
      if ((stock.get(assignment.part) ?? 0) <= 0) return `备件 ${assignment.part} 余量不足`
      stock.set(assignment.part, (stock.get(assignment.part) ?? 0) - 1)
    }
  }
  return ''
}

/** Take earlier holders out of a fresh limit set so a later run can only use the remainder. */
export function deductHeld(limits: Limits, benchUsed: Map<string, number>, partUsed: Map<string, number>) {
  for (const [id, used] of benchUsed) {
    const bench = limits.benches.get(id)
    if (bench) bench.slots = Math.max(0, bench.slots - used)
  }
  for (const [part, used] of partUsed) if (limits.stock.has(part)) limits.stock.set(part, Math.max(0, (limits.stock.get(part) ?? 0) - used))
  return limits
}
