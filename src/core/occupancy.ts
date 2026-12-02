import type { Handoff, HandoffOccupancy, Invalidation, Item, Occupancy, OccupancyEntry, Release, Snapshot } from '../core/types'
import { code, deductHeld, fitReason, limitsOf, noPart, skillsOf } from '../domain/resources'

const key = (runId: string, itemId: string) => runId + '\u0000' + itemId

/** Why a plan no longer fits the current records at all (bench stopped, stock cut). */
export function staleReason(items: Item[], run: Snapshot): string {
  const limits = limitsOf(items, run.parameters)
  const demand = new Map<string, number>()
  const perBench = new Map<string, number>()
  for (const assignment of run.assignments ?? []) {
    const bench = limits.benches.get(assignment.benchId)
    if (!bench) return `工位「${assignment.benchName}」已停用或不存在`
    const item = items.find(row => row.id === assignment.itemId)
    if (!item) return `收件「${assignment.itemName}」已移出台账`
    const required = skillsOf(item)
    if (required.length && !required.every(skill => bench.available.includes(skill))) return `工位「${bench.item.name}」已不含${required.join('、')}技能`
    perBench.set(assignment.benchId, (perBench.get(assignment.benchId) ?? 0) + 1)
    if ((perBench.get(assignment.benchId) ?? 0) > bench.slots) return `工位「${bench.item.name}」接件名额已减`
    if (noPart(code(item))) continue
    demand.set(code(item), (demand.get(code(item)) ?? 0) + 1)
    if ((limits.stock.get(code(item)) ?? 0) < (demand.get(code(item)) ?? 0)) return `备件 ${code(item)} 库存已减`
  }
  return ''
}

/**
 * Occupancy in signing order. A handoff takes effect only if its plan is still
 * physically possible and its unchanged assignments fit after earlier holders.
 * Effective handoffs keep holding their slot and spare part until the front desk
 * releases that specific item. A plan invalidated by a stopped bench or shrunken
 * stock stays invalid — it must be recalculated and signed anew, never silently revived.
 */
export function occupancyOf(items: Item[], runs: Snapshot[], handoffs: Handoff[], releases: Release[], invalidations: Invalidation[] = []): Occupancy {
  const runById = new Map(runs.map(run => [run.id, run]))
  const released = new Set(releases.map(release => key(release.runId, release.itemId)))
  const invalid = new Map(invalidations.map(row => [row.runId, row.reason]))
  const benchUsed = new Map<string, number>()
  const partUsed = new Map<string, number>()
  const occupied = new Map<string, { runId: string; benchName: string }>()
  const entries: OccupancyEntry[] = []
  const grouped: HandoffOccupancy[] = []
  const order = [...handoffs].sort((a, b) => a.at.localeCompare(b.at))

  for (const handoff of order) {
    const run = runById.get(handoff.runId)
    if (!run) {
      grouped.push({ runId: handoff.runId, valid: false, reason: '演算记录已不存在', entries: [] })
      continue
    }
    const all = run.assignments ?? []
    // Each item the desk released frees its slot and stock before this plan is placed.
    const live = all.filter(assignment => !released.has(key(run.id, assignment.itemId)))
    const limits = deductHeld(limitsOf(items, run.parameters), benchUsed, partUsed)
    const reason = invalid.get(run.id) || staleReason(items, run) || fitReason(live, limits)
    if (reason) {
      const list = all.map(assignment => {
        const isReleased = released.has(key(run.id, assignment.itemId))
        return blank(run, assignment, isReleased, isReleased ? '前台已释放该件占用' : reason)
      })
      entries.push(...list)
      grouped.push({ runId: run.id, valid: false, reason, entries: list })
      continue
    }
    const list: OccupancyEntry[] = []
    for (const assignment of live) {
      benchUsed.set(assignment.benchId, (benchUsed.get(assignment.benchId) ?? 0) + 1)
      if (!noPart(assignment.part)) partUsed.set(assignment.part, (partUsed.get(assignment.part) ?? 0) + 1)
      occupied.set(assignment.itemId, { runId: run.id, benchName: assignment.benchName })
      list.push({ ...blank(run, assignment, false, ''), occupying: true })
    }
    for (const assignment of all) {
      if (released.has(key(run.id, assignment.itemId))) list.push({ ...blank(run, assignment, true, '前台已释放该件占用'), occupying: false })
    }
    entries.push(...list)
    grouped.push({ runId: run.id, valid: true, reason: '', entries: list })
  }
  return { handoffs: grouped, benchUsed, partUsed, occupied, entries }
}

function blank(run: Snapshot, assignment: { itemId: string; itemName: string; benchId: string; benchName: string; part: string }, released: boolean, reason: string): OccupancyEntry {
  return { runId: run.id, itemId: assignment.itemId, itemName: assignment.itemName, benchId: assignment.benchId, benchName: assignment.benchName, part: assignment.part, released, occupying: false, reason }
}
