<script setup lang="ts">
import type { Result, Tone } from '../core/types'
import PlotPanel from './PlotPanel.vue'
import MetricsStrip from './MetricsStrip.vue'
defineProps<{ result: Result; statuses?: Record<string, { label: string; tone: Tone }> }>()
</script>

<template>
  <div class="result-stack" data-testid="result">
    <section class="panel"><h2>{{ result.headline }}</h2><p>{{ result.summary }}</p><MetricsStrip :metrics="result.metrics" /></section>
    <section class="panel"><PlotPanel :plot="result.plot" />
      <ul class="findings"><li v-for="finding in result.findings" :key="finding.id">
        <div><h3>{{ finding.title }}</h3><p>{{ finding.detail }}</p></div>
        <div class="actions">
          <StatusPill v-if="statuses?.[finding.id]" :tone="statuses[finding.id].tone">{{ statuses[finding.id].label }}</StatusPill>
          <StatusPill :tone="finding.tone">{{ finding.value }}</StatusPill>
        </div>
      </li></ul>
    </section>
  </div>
</template>
