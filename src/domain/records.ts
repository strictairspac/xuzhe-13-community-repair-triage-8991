import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  {key: 'kind', label: '记录类型', type: 'select', options: ['收件', '工位', '备件']},
  {key: 'skills', label: '维修技能（工位可用 / 分隔）', type: 'text'},
  {key: 'part', label: '要求备件或备件代号', type: 'text'},
  {key: 'slots', label: '工位名额或备件数量', type: 'number', min: 0, max: 100, step: 1},
  {key: 'priority', label: '收件优先级', type: 'number', min: 1, max: 9, step: 1},
]

export const seedRecords: Item[] = [
  {id: 'R01', name: '夹页阅读灯', group: '居民收件', values: {kind: '收件', skills: '低压焊接', part: 'USB-A', slots: 0, priority: 9}, note: '插口变形，居民仅同意接口件更换。'},
  {id: 'R02', name: '帆布靠垫套', group: '居民收件', values: {kind: '收件', skills: '缝补', part: 'ZIP-5', slots: 0, priority: 8}, note: '拉链头遗失，布面完好。'},
  {id: 'R03', name: '壁挂纸巾架', group: '居民收件', values: {kind: '收件', skills: '紧固', part: '无', slots: 0, priority: 6}, note: '侧板摇晃，需要复紧原螺丝。'},
  {id: 'R04', name: '滚轮笔袋', group: '居民收件', values: {kind: '收件', skills: '缝补', part: '无', slots: 0, priority: 4}, note: '转角布缝开线。'},
  {id: 'R05', name: '电池小夜灯', group: '居民收件', values: {kind: '收件', skills: '低压焊接', part: '无', slots: 0, priority: 5}, note: '焊盘肉眼松脱，收件时已取出电池。'},
  {id: 'B01', name: '北窗低压台', group: '志愿工位', values: {kind: '工位', skills: '低压焊接', part: '无', slots: 2, priority: 1}, note: '谷鸣负责，接受一轮两件。'},
  {id: 'B02', name: '长桌双人工位', group: '志愿工位', values: {kind: '工位', skills: '缝补/紧固', part: '无', slots: 2, priority: 1}, note: '简蔚和唐荷轮班。'},
  {id: 'B03', name: '门廊手工具台', group: '志愿工位', values: {kind: '工位', skills: '紧固', part: '无', slots: 1, priority: 1}, note: '当班仅留一个检查名额。'},
  {id: 'P01', name: '直角 USB 接口', group: '共用备件', values: {kind: '备件', skills: '低压焊接', part: 'USB-A', slots: 1, priority: 1}, note: '料盒 A03 可动用一枚。'},
  {id: 'P02', name: '五号拉链头', group: '共用备件', values: {kind: '备件', skills: '缝补', part: 'ZIP-5', slots: 1, priority: 1}, note: '布套盒仅有一件。'},
]
