<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { exportHandoff } from '../core/exports'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import OccupancyPanel from '../components/OccupancyPanel.vue'
import ResultPanel from '../components/ResultPanel.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const selected = ref('')
const note = ref('')
const error = ref('')
const run = computed(() => app.state.runs.find(row => row.id === selected.value) ?? app.state.runs[0])
const signed = computed(() => app.state.handoffs.find(item => item.runId === run.value?.id))
const occupancy = computed(() => workspace.occupancy(app.state))
const statuses = computed(() => {
  const map: Record<string, { label: string; tone: 'good' | 'warn' | 'neutral' }> = {}
  for (const entry of occupancy.value.entries) {
    if (entry.runId !== run.value?.id) continue
    map[entry.itemId] = entry.released
      ? { label: '已释放占用', tone: 'neutral' }
      : entry.occupying
        ? { label: '占用中', tone: 'good' }
        : { label: '未生效 · ' + entry.reason, tone: 'warn' }
  }
  return map
})
async function sign() { error.value = await workspace.sign(run.value!.id, note.value) }
function choose(id: string) {
  selected.value = id
  note.value = ''
  error.value = ''
}
// Keep this tab in step when the other tab signs or releases something.
function refresh() { workspace.reload() }
onMounted(() => window.addEventListener('storage', refresh))
onBeforeUnmount(() => window.removeEventListener('storage', refresh))
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" hint="检查输入快照和演算结论，签发并导出交接凭证。签发后占用的工位名额与备件会保留到改约。" />
    <div v-if="run" class="work-grid">
      <div class="result-stack">
        <section class="panel"><h2>演算历史</h2><div class="run-list">
          <button v-for="row in app.state.runs" :key="row.id" class="run-choice" :aria-pressed="run.id === row.id" @click="choose(row.id)">
            <strong>{{ row.scenario }}</strong><small>{{ rowTime(row.at) }} · {{ row.inputs.length }} 条输入</small>
          </button>
        </div></section>
        <section class="panel">
          <div class="actions"><h2>交接凭证</h2><StatusPill :tone="signed ? 'good' : 'neutral'">{{ signed ? '已签发' : '待签发' }}</StatusPill></div>
          <p v-if="signed" class="signed-note">{{ signed.note }}<br /><small>{{ rowTime(signed.at) }}</small></p>
          <label v-else class="field"><span>交接说明</span><textarea v-model="note" rows="3" :disabled="app.state.role !== 'reviewer'" /></label>
          <div class="actions action-row">
            <AppButton v-if="!signed" primary :disabled="app.state.role !== 'reviewer'" @click="sign">{{ meta.handoff }}</AppButton>
            <AppButton :disabled="!signed || app.state.role === 'reader'" @click="exportHandoff(run, signed, occupancy.entries.filter(entry => entry.runId === run.id))">导出凭证</AppButton>
          </div>
          <p v-if="error" class="feedback" role="alert">{{ error }}</p>
          <p v-if="!signed && app.state.role !== 'reviewer'">请切换到复核员签发。</p>
        </section>
        <OccupancyPanel :runs="app.state.runs" />
      </div>
      <ResultPanel :result="run.result" :statuses="statuses" />
    </div>
    <section v-else class="empty">暂无结果。<RouterLink class="app-link" to="/workbench">前往{{ meta.modules[2] }}</RouterLink></section>
  </main>
</template>
