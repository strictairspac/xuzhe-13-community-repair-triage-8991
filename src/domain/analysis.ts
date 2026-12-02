import type { Assignment, Finding, Item, Mark, Metric, Parameters, Result } from '../core/types'
import { code, limitsOf, noPart, number, skillsOf } from './resources'
import type { Limits } from './resources'
import { FlowNetwork } from './flow'

export function evaluate(items: Item[], parameters: Parameters, given?: Limits): Result {
  return evaluateWith(items, parameters, given ?? limitsOf(items, parameters))
}

/** Evaluate using explicit capacity limits (already net of handoffs that are still holding slots). */
export function evaluateWith(items: Item[], parameters: Parameters, limits: Limits): Result {
  const queue = items.filter(item => item.values.kind === '收件')
  const benches = [...limits.benches.values()]
  const held = new Map<string, number>()

  const flow = new FlowNetwork()
  const source = flow.node()
  const sink = flow.node()
  const parts = new Map<string, number>()
  for (const [part, available] of limits.stock) {
    const node = flow.node()
    flow.connect(source, node, available)
    parts.set(part, node)
  }
  const benchNodes = benches.map(bench => {
    const node = flow.node()
    flow.connect(node, sink, bench.slots)
    return { bench, node }
  })
  const evaluated = queue.map(item => {
    const node = flow.node()
    const part = code(item)
    const from = noPart(part) ? source : parts.get(part)
    if (from !== undefined) flow.connect(from, node, 1, -number(item.values.priority))
    const required = skillsOf(item)
    const compatible = benchNodes.filter(({ bench }) => required.length && required.every(skill => bench.available.includes(skill)))
    const links = compatible.map(({ bench, node: target }) => ({ bench, edge: flow.connect(node, target, 1) }))
    return { item, part, compatible, links }
  })
  flow.maximize(source, sink)

  const assigned: Assignment[] = []
  const findings: Finding[] = evaluated.map(({ item, part, compatible, links }) => {
    const selected = links.find(({ edge }) => edge.capacity === 0)?.bench
    if (selected) {
      const bench = selected
      held.set(bench.item.id, (held.get(bench.item.id) ?? 0) + 1)
      assigned.push({ itemId: item.id, itemName: item.name, benchId: bench.item.id, benchName: bench.item.name, part: noPart(part) ? '' : part, priority: number(item.values.priority) })
      return { id: item.id, title: item.name, detail: noPart(part) ? '可沿用原件。' : `为本件备妥 ${part} × 1。`, value: bench.item.name, tone: 'good' }
    }
    const noStock = !noPart(part) && (limits.stock.get(part) ?? 0) <= 0
    const detail = noStock ? `备件 ${part} 无可用件。` : compatible.some(({ bench }) => bench.slots > 0) ? '工位名额或同款备件已分配。' : '没有符合技能的开放名额。'
    return { id: item.id, title: item.name, detail, value: '前台改约', tone: 'warn' }
  })
  const count = findings.filter(item => item.tone === 'good').length
  const metrics: Metric[] = [
    { label: '分配名额', value: `${count} / ${queue.length}`, detail: '本批已排 / 收件数' },
    { label: '剩余工位', value: String(benches.filter(bench => bench.slots > 0).length), detail: '扣除已签单占用与停台' },
    { label: '可用备件', value: String([...limits.stock.values()].reduce((sum, value) => sum + value, 0)), detail: '扣除已签单占用与留存量' },
  ]
  const marks: Mark[] = benches.map(bench => ({ label: bench.item.name, value: held.get(bench.item.id) ?? 0, limit: bench.slots })) as Mark[]
  return {
    headline: queue.length ? `安排 ${count} 件，改约 ${queue.length - count} 件` : '收件台暂无待分流物件',
    summary: '按可完成件数和收件优先级分配，仅使用已签发交接单之外的空余工位与备件。请在通知居民前复核备件实物和工位当班人。',
    metrics,
    findings,
    plot: { title: '当班剩余工位接件', unit: '件', variant: 'bars', marks },
    assignments: assigned,
  }
}
