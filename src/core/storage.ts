import { meta } from './workspace'
import type { State } from './types'

const key = meta.slug + ':workspace:v1'

export function readState(): State | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
    if (!['operator', 'reviewer', 'reader'].includes(data.role)) return
    if (!Array.isArray(data.releases)) data.releases = []
    if (!Array.isArray(data.invalidations)) data.invalidations = []
    for (const run of data.runs) {
      if (!Array.isArray(run.assignments)) run.assignments = assignedFrom(run, data.items)
    }
    return data
  } catch {
    return undefined
  }
}

/** Recover assignments for snapshots saved before occupancy existed. */
function assignedFrom(run: { result?: { findings?: { id: string; title: string; value: string; tone: string }[] } }, items: State['items']) {
  const findings = run.result?.findings ?? []
  return findings.filter(finding => finding.tone === 'good').map(finding => {
    const source = items.find(item => item.id === finding.id)
    const bench = items.find(item => item.name === finding.value)
    const part = String(source?.values.part ?? '').trim()
    return {
      itemId: finding.id,
      itemName: finding.title,
      benchId: bench?.id ?? '',
      benchName: finding.value,
      part: part === '无' ? '' : part,
      priority: Number(source?.values.priority) || 0,
    }
  })
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}
