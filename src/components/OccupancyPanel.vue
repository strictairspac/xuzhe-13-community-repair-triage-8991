<script setup lang="ts">
import { computed, ref } from 'vue'
import { occupancyOf } from '../core/occupancy'
import { rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import type { OccupancyEntry, Snapshot } from '../core/types'

const props = defineProps<{ runs: Snapshot[] }>()
const app = useWorkspace()
const note = ref('')
const editing = ref('')
const error = ref('')
const occupancy = computed(() => occupancyOf(app.state.items, app.state.runs, app.state.handoffs, app.state.releases, app.state.invalidations))
const runOf = (id: string) => props.runs.find(run => run.id === id)
const released = computed(() => app.state.releases)
const rows = computed(() => occupancy.value.handoffs.flatMap(group => group.entries))
const totals = computed(() => {
  const list: { id: string; name: string; used: number; total: number }[] = []
  for (const item of app.state.items) {
    if (item.values.kind !== '工位') continue
    const used = occupancy.value.benchUsed.get(item.id) ?? 0
    if (used) list.push({ id: item.id, name: item.name, used, total: Number(item.values.slots) || 0 })
  }
  return list
})
const parts = computed(() => [...occupancy.value.partUsed.entries()].map(([code, used]) => ({ code, used })))

function start(entry: OccupancyEntry) {
  editing.value = entry.runId + '\u0000' + entry.itemId
  note.value = ''
  error.value = ''
}
async function submit(entry: OccupancyEntry) {
  error.value = await workspace.release(entry.runId, entry.itemId, note.value)
  if (!error.value) editing.value = ''
}
</script>

<template>
  <section class="panel">
    <div class="actions"><h2>工位占用</h2><StatusPill :tone="rows.some(entry => entry.occupying) ? 'good' : 'neutral'">{{ rows.filter(entry => entry.occupying).length }} 件占用中</StatusPill></div>
    <p>已签发交接单的物件持续占着工位名额和备件；后续分流只使用余量。停台或库存变化会使旧方案失效，需重算后再签。</p>
    <dl class="metrics">
      <div v-for="row in totals" :key="row.id" class="metric"><dt>{{ row.name }}</dt><dd><strong>{{ row.used }} / {{ row.total }}</strong><small>已占用 / 接件名额</small></dd></div>
      <div v-for="row in parts" :key="row.code" class="metric"><dt>备件 {{ row.code }}</dt><dd><strong>{{ row.used }}</strong><small>已占用件数</small></dd></div>
    </dl>
    <div v-if="!rows.length" class="empty">暂无已签发交接单占用。</div>
    <ul v-else class="findings occupancy-list"><li v-for="entry in rows" :key="entry.runId + entry.itemId">
      <div>
        <h3>{{ entry.itemName }}<small> · {{ runOf(entry.runId)?.scenario ?? '已删除的方案' }}</small></h3>
        <p>{{ entry.benchName }}<span v-if="entry.part"> · 备件 {{ entry.part }}</span><span v-if="entry.reason"> · {{ entry.reason }}</span></p>
        <p v-if="editing === entry.runId + '\u0000' + entry.itemId" class="field"><span>改约说明</span><textarea v-model="note" rows="2" /></p>
      </div>
      <div class="actions">
        <StatusPill :tone="entry.occupying ? 'good' : entry.released ? 'neutral' : 'warn'">{{ entry.occupying ? '占用中' : entry.released ? '已释放' : '未生效' }}</StatusPill>
        <AppButton v-if="entry.occupying && app.state.role !== 'reader'" class="small-button" @click="start(entry)">释放</AppButton>
        <AppButton v-if="editing === entry.runId + '\u0000' + entry.itemId" primary class="small-button" @click="submit(entry)">确认改约</AppButton>
      </div>
    </li></ul>
    <p v-if="error" class="feedback" role="alert">{{ error }}</p>
    <div v-if="released.length" class="release-log"><h3>改约记录</h3>
      <ul><li v-for="row in released" :key="row.runId + row.itemId"><span>{{ app.state.items.find(item => item.id === row.itemId)?.name ?? row.itemId }}</span><small>{{ row.note }} · {{ rowTime(row.at) }}</small></li></ul>
    </div>
  </section>
</template>
