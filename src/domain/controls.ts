import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  {key: 'closed', label: '停用工位技能', type: 'select', options: ['无', '低压焊接', '缝补', '紧固']},
  {key: 'reserve', label: '每种备件留存', type: 'number', unit: '件', min: 0, max: 10, step: 1},
  {key: 'benchCap', label: '每工位最多接件', type: 'number', unit: '件', min: 1, max: 25, step: 1},
]

export const scenarios: Scenario[] = [
  {name: '周六常规班', description: '三个工位齐开，盘点备件可在本场使用。', values: {closed: '无', reserve: 0, benchCap: 4}},
  {name: '北窗停台', description: '低压焊接志愿者缺勤，其他工位正常开台。', values: {closed: '低压焊接', reserve: 0, benchCap: 4}},
  {name: '外展保留料', description: '为流动修理摊保留每种备件一件，每台预留一个名额。', values: {closed: '无', reserve: 1, benchCap: 1}},
]
