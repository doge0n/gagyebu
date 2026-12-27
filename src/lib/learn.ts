import type { DateKey, Expense, ID } from '../types'
import { fromKey } from './date'

/**
 * 내 기록에서 반복되는 내역을 찾아 버튼·추천·자동완성에 쓴다.
 * 모두 이 기기 안에서 계산하고, 저장된 기록은 바꾸지 않는다.
 */
export interface Template {
  key: string
  /** 비어 있으면 메모 없는 내역 (화면에서 카테고리 이름으로 표시) */
  label: string
  categoryId: ID
  amount: number
  /** 금액이 늘 같으면 true → 누르면 바로 저장. 아니면 금액을 확인하고 저장 */
  fixed: boolean
  move: MoveInfo | null
  /** 기록된 날짜 (특별 지출 제외, 오래된 순) */
  uses: DateKey[]
  last: DateKey
}

export interface MoveInfo {
  /** 정리된 이름. 다시 해석해도 같은 이름이 나온다 */
  label: string
  taxi: boolean
  /** 출발/도착을 알아낸 경우 */
  hasPlace: boolean
}

const MODES: [string, RegExp][] = [
  ['무궁화', /무궁화호?/gi],
  ['KTX', /kt[xz]|케텍스|케이티엑스/gi],
  ['SRT', /srt/gi],
  ['ITX', /itx/gi],
  ['비행기', /비행기|항공/gi],
  ['지하철', /지하철/gi],
  ['버스', /(?:고속|시외|리무진)?버스(?:비|표)?/gi],
  ['택시', /택시비?/gi],
]
const ARROW = /\s*(?:->|[>ㅡ→~–—-])\s*/
const words = (s: string) => s.split(/\s+/).filter(Boolean)

/** "서울ㅡ부산 ktx", "주말 부산행 케텍스" → "부산행 KTX" / "시청역 ㅡ 집 택시" → "시청역 → 집 택시" */
export function parseMove(memo: string | undefined): MoveInfo | null {
  if (!memo) return null
  const mode = MODES.find(([, re]) => memo.search(re) >= 0)
  if (!mode) return null
  const [name, re] = mode
  const taxi = name === '택시'
  const rest = memo.replace(re, ' ')

  const round = rest.match(/(\S+)\s*왕복/)
  if (round) return { label: `${round[1]} 왕복 ${name}`, taxi, hasPlace: true }

  const parts = rest.split(ARROW).map(words).filter((p) => p.length)
  if (parts.length >= 2) {
    const from = parts[parts.length - 2].at(-1)!
    const to = parts[parts.length - 1][0]
    if (taxi) return { label: `${from} → ${to} 택시`, taxi, hasPlace: true }
    return { label: `${to.length > 2 ? to.replace(/역$/, '') : to}행 ${name}`, taxi, hasPlace: true }
  }
  const dest = rest.match(/(\S{2,}?)(?:[행향](?=\s|$)|\s?가는)/)
  if (dest) return { label: `${dest[1]}행 ${name}`, taxi, hasPlace: true }
  return { label: words(rest.replace(ARROW, ' ')).concat(name).join(' '), taxi, hasPlace: false }
}

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}]/gu, '')

export function templateKey(e: Pick<Expense, 'memo' | 'categoryId'>): string {
  const move = parseMove(e.memo)
  if (move) return `m:${squash(move.label)}`
  const memo = squash(e.memo ?? '')
  return memo ? `t:${memo}` : `c:${e.categoryId}`
}

/** 가장 자주 나온 금액 (같으면 최근 것). list는 오래된 순 */
function commonAmount(list: Expense[]): { amount: number; count: number } {
  const n = new Map<number, number>()
  let best = { amount: 0, count: 0 }
  for (const e of list) {
    const count = (n.get(e.amount) ?? 0) + 1
    n.set(e.amount, count)
  }
  for (const e of list) if (n.get(e.amount)! >= best.count) best = { amount: e.amount, count: n.get(e.amount)! }
  return best
}

const cache = new WeakMap<Expense[], Template[]>()

/** 기록 전체를 같은 내역끼리 묶는다 (같은 배열이면 다시 계산하지 않음) */
export function buildTemplates(expenses: Expense[]): Template[] {
  const hit = cache.get(expenses)
  if (hit) return hit
  const groups = new Map<string, Expense[]>()
  const sorted = [...expenses].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
  for (const e of sorted) {
    const k = templateKey(e)
    const g = groups.get(k)
    if (g) g.push(e)
    else groups.set(k, [e])
  }
  const out = [...groups].map(([key, list]): Template => {
    const latest = list[list.length - 1]
    const move = parseMove(latest.memo)
    const common = commonAmount(list)
    // 택시는 매번 달라서 항상 확인. 나머지 교통은 자주 나온 요금, 그 밖은 최근 두 번이 같으면 고정
    const fixed = move ? !move.taxi && common.count >= 2 : list.length >= 2 && list[list.length - 2].amount === latest.amount
    return {
      key,
      label: move?.label ?? latest.memo?.trim() ?? '',
      categoryId: latest.categoryId,
      amount: move && fixed ? common.amount : latest.amount,
      fixed,
      move,
      uses: list.filter((e) => !e.special).map((e) => e.date),
      last: latest.date,
    }
  })
  cache.set(expenses, out)
  return out
}

/** 이동 버튼: 두 번 이상 탄 구간. 기차·버스는 행선지를 알면 한 번만 타도 표시 */
export function moveTemplates(templates: Template[], limit = 10): Template[] {
  return templates
    .filter((t) => t.move?.hasPlace && (t.uses.length >= 2 || (!t.move.taxi && t.uses.length === 1)))
    .sort((a, b) => Number(a.move!.taxi) - Number(b.move!.taxi) || b.uses.length - a.uses.length || b.last.localeCompare(a.last))
    .slice(0, limit)
}

const dayGap = (a: DateKey, b: DateKey) => Math.abs(fromKey(a).getTime() - fromKey(b).getTime()) / 86400000

/** 그 요일에 자주 쓴 내역. 최근 기록일수록 비중이 크고, 그 날 이미 적은 내역은 뺀다 */
export function suggestForDate(templates: Template[], expenses: Expense[], date: DateKey, limit = 4): Template[] {
  const done = new Set(expenses.filter((e) => e.date === date).map(templateKey))
  const dow = fromKey(date).getDay()
  const scored: { t: Template; score: number }[] = []
  for (const t of templates) {
    if (t.uses.length < 2 || done.has(t.key)) continue
    let same = 0
    let score = 0
    for (const d of t.uses) {
      const isSame = fromKey(d).getDay() === dow
      if (isSame) same++
      score += (isSame ? 1 : 0.25) * Math.exp(-dayGap(d, date) / 45)
    }
    if (same) scored.push({ t, score })
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.t)
}

/** 메모 자동완성: 적은 글자가 들어간 예전 내역 */
export function searchTemplates(templates: Template[], text: string, limit = 4): Template[] {
  const q = squash(text)
  if (!q || /\d/.test(text)) return []
  return templates
    .filter((t) => t.label && squash(t.label).includes(q))
    .sort(
      (a, b) =>
        Number(squash(b.label).startsWith(q)) - Number(squash(a.label).startsWith(q)) ||
        b.uses.length - a.uses.length ||
        b.last.localeCompare(a.last),
    )
    .slice(0, limit)
}
