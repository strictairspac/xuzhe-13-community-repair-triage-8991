import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { deductHeld, fitAssignments, limitsOf } from '../domain/resources'
import { occupancyOf, staleReason } from './occupancy'
import { readState, writeState } from './storage'
import { createSnapshot } from './snapshots'
import { validateFields } from './validation'
import type { Item } from '../core/types'
import type { Parameters, Role, State } from './types'

const lockName = 'repair-triage-write'

/** Serialise check-then-write across tabs so two near-simultaneous signs cannot both win. */
async function withLock<T>(task: () => Promise<T> | T): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) return navigator.locks.request(lockName, task)
  return task()
}

export function createWorkspace() {
  let current: State = readState() ?? { items: structuredClone(seedRecords), runs: [], handoffs: [], releases: [], invalidations: [], role: 'operator' }
  const observers = new Set<() => void>()

  function publish(next: State) {
    current = next
    for (const refresh of observers) refresh()
  }

  /** Another tab may have committed since we last read; take its state as authoritative. */
  function latest(): State {
    const stored = readState()
    if (stored) current = stored
    return current
  }

  function commit(next: State) {
    const settled = invalidate(next)
    const error = writeState(settled)
    if (!error) {
      // keep a fresh object identity so shallowRef observers re-render
      current = structuredClone(settled)
      for (const refresh of observers) refresh()
    }
    return error
  }

  function occupancy(state = current) {
    return occupancyOf(state.items, state.runs, state.handoffs, state.releases, state.invalidations)
  }

  /** A plan that no longer fits is marked unusable so later changes cannot revive it. */
  function invalidate(state: State): State {
    const problems: { runId: string; at: string; reason: string }[] = []
    for (const handoff of state.handoffs) {
      if (state.invalidations.some(row => row.runId === handoff.runId)) continue
      const run = state.runs.find(row => row.id === handoff.runId)
      if (!run) continue
      const reason = staleReason(state.items, run)
      if (reason) problems.push({ runId: run.id, at: new Date().toISOString(), reason })
    }
    if (!problems.length) return state
    return { ...state, invalidations: [...state.invalidations.filter(row => !problems.some(problem => problem.runId === row.runId)), ...problems] }
  }

  return {
    state: () => current,
    occupancy,
    reload() {
      const stored = readState()
      if (stored) publish(stored)
    },
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      latest()
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const held = occupancy(current)
      // An item already under an effective handoff keeps its slot; only the rest is re-triaged.
      const scope = current.items.filter(item => selected.includes(item.id) && !held.occupied.has(item.id))
      if (!scope.length) return '所选记录均已被已签交接单占用，或至少需选择一条未安排的记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const limits = deductHeld(limitsOf(current.items, parameters), held.benchUsed, held.partUsed)
        const run = createSnapshot(scope, parameters, scenario, limits)
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string): Promise<string> {
      return withLock(() => {
        latest()
        if (current.role !== 'reviewer') return '请切换到复核员后签发。'
        if (!note.trim()) return '请填写交接说明。'
        if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
        const fresh = readState() ?? current
        current = fresh
        const run = fresh.runs.find(row => row.id === runId)
        if (!run) return '这份演算记录已经不存在。'
        if (fresh.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
        const held = occupancy(fresh)
        if (fresh.invalidations.some(row => row.runId === runId)) return `本单已因工位或库存变化失效，请在${run.scenario}下重算后再签。`
        const stale = staleReason(fresh.items, run)
        if (stale) return `本单无法签发：${stale}。请重算后再签。`
        const limits = deductHeld(limitsOf(fresh.items, run.parameters), held.benchUsed, held.partUsed)
        const fit = fitAssignments(run.assignments ?? [], limits, new Map(), new Map())
        if ('error' in fit) return `本单无法签发：${fit.error}。名额与备件只够先签的那单，本单需重算或改约。`
        const handoffs = [...fresh.handoffs, { runId, at: new Date().toISOString(), note: note.trim() }]
        return commit({ ...fresh, handoffs })
      })
    },
    release(runId: string, itemId: string, note: string): Promise<string> {
      return withLock(() => {
        latest()
        if (current.role === 'reader') return '访客仅可查看已有结论。'
        if (!current.handoffs.some(handoff => handoff.runId === runId)) return '交接单尚未签发，无法释放占用。'
        if (!note.trim()) return '请填写改约说明。'
        const run = current.runs.find(row => row.id === runId)
        if (!run?.assignments?.some(assignment => assignment.itemId === itemId)) return '这份交接单没有该件的安排。'
        const fresh = readState() ?? current
        if (fresh.releases.some(release => release.runId === runId && release.itemId === itemId)) return '该件已释放，无需重复。'
        const releases = [...fresh.releases, { runId, itemId, at: new Date().toISOString(), note: note.trim() }]
        return commit({ ...fresh, releases })
      })
    },
  }
}

export const workspace = createWorkspace()

