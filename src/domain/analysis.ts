import type { Finding, Item, Parameters, Result } from '../core/types'
import { FlowNetwork } from './flow'

const number = (value: number | string | undefined) => Math.max(0, Math.floor(Number(value) || 0))
const skillsOf = (item: Item) => String(item.values.skills).split(/[/、，,]/).map(skill => skill.trim()).filter(Boolean)
const code = (item: Item) => String(item.values.part ?? '').trim()

export function evaluate(items: Item[], parameters: Parameters): Result {
  const queue = items.filter(item => item.values.kind === '收件')
  const stations = items.filter(item => item.values.kind === '工位')
  const reserve = number(parameters.reserve)
  const cap = number(parameters.benchCap)
  const stock = new Map<string, number>()
  for (const item of items.filter(item => item.values.kind === '备件')) {
    stock.set(code(item), (stock.get(code(item)) ?? 0) + number(item.values.slots))
  }

  const flow = new FlowNetwork()
  const source = flow.node()
  const sink = flow.node()
  const parts = new Map<string, number>()
  for (const [part, count] of stock) {
    const node = flow.node()
    flow.connect(source, node, Math.max(0, count - reserve))
    parts.set(part, node)
  }
  const benches = stations.map(item => {
    const node = flow.node()
    const available = skillsOf(item).filter(skill => skill !== parameters.closed)
    const slots = available.length ? Math.min(cap, number(item.values.slots)) : 0
    flow.connect(node, sink, slots)
    return {item, node, available, slots}
  })
  const evaluated = queue.map(item => {
    const node = flow.node()
    const part = code(item)
    const noPart = part === '' || part === '无'
    const from = noPart ? source : parts.get(part)
    if (from !== undefined) flow.connect(from, node, 1, -number(item.values.priority))
    const required = skillsOf(item)
    const compatible = benches.filter(bench => required.length && required.every(skill => bench.available.includes(skill)))
    const links = compatible.map(bench => ({bench, edge: flow.connect(node, bench.node, 1)}))
    return {item, part, noPart, compatible, links}
  })
  flow.maximize(source, sink)

  const used = new Map<string, number>()
  const findings: Finding[] = evaluated.map(({item, part, noPart, compatible, links}) => {
    const selected = links.find(({edge}) => edge.capacity === 0)?.bench
    if (selected) {
      used.set(selected.item.id, (used.get(selected.item.id) ?? 0) + 1)
      return {id: item.id, title: item.name, detail: noPart ? '可沿用原件。' : `为本件备妥 ${part} × 1。`, value: selected.item.name, tone: 'good'}
    }
    const noStock = !noPart && (stock.get(part) ?? 0) <= reserve
    const detail = noStock ? `备件 ${part} 无可用件。` : compatible.some(bench => bench.slots > 0) ? '工位名额或同款备件已分配。' : '没有符合技能的开放名额。'
    return {id: item.id, title: item.name, detail, value: '前台改约', tone: 'warn'}
  })
  const assigned = findings.filter(item => item.tone === 'good').length
  return {
    headline: queue.length ? `安排 ${assigned} 件，改约 ${queue.length - assigned} 件` : '收件台暂无待分流物件',
    summary: '按可完成件数和收件优先级分配。请在通知居民前复核备件实物和工位当班人。',
    metrics: [
      {label: '分配名额', value: `${assigned} / ${queue.length}`, detail: '已排 / 收件总数'},
      {label: '可开工位', value: String(benches.filter(bench => bench.slots > 0).length), detail: '有技能且留有接件名额'},
      {label: '可用备件', value: String([...stock.values()].reduce((sum, count) => sum + Math.max(0, count - reserve), 0)), detail: '扣除每款留存量'},
    ],
    findings,
    plot: {title: '当班工位接件', unit: '件', variant: 'bars', marks: benches.map(bench => ({label: bench.item.name, value: used.get(bench.item.id) ?? 0, limit: bench.slots}))},
  }
}
