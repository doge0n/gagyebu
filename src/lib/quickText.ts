import type { Category, ID, QuickItem } from '../types'
import { FALLBACK_CATEGORY_ID } from '../store/defaults'
import { newId } from './id'
import { parseMove } from './learn'
import { parseAmount } from './money'
import { matchCategory } from './quickLine'

/** 묶음이 없는 항목의 제목 */
export const NO_GROUP = '자주 쓰는 내역'

/** 정해둔 순서대로 (순서가 없는 예전 항목은 뒤에, 원래 순서 유지) */
export function sortedQuickItems(items: QuickItem[]): QuickItem[] {
  return [...items].sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9))
}

/** 묶음별로 나누기. 이름 있는 묶음이 먼저, 묶음 없는 것은 마지막 */
export function groupQuickItems(items: QuickItem[]): { title: string; items: QuickItem[] }[] {
  const m = new Map<string, QuickItem[]>()
  for (const q of sortedQuickItems(items)) {
    const title = q.group ?? NO_GROUP
    m.set(title, [...(m.get(title) ?? []), q])
  }
  return [...m].map(([title, list]) => ({ title, items: list })).sort((a, b) => Number(a.title === NO_GROUP) - Number(b.title === NO_GROUP))
}

/**
 * [부산 일정]
 * KTX 59800 #교통
 * 시청역 → 집 택시 약 7000 #교통
 */
export function quickItemsToText(items: QuickItem[], categories: Category[]): string {
  return groupQuickItems(items)
    .map(({ title, items: list }) =>
      [
        `[${title}]`,
        ...list.map((q) => {
          const cat = categories.find((c) => c.id === q.categoryId)
          return `${q.label} ${q.variable ? '약 ' : ''}${q.amount}${cat ? ` #${cat.name}` : ''}`
        }),
      ].join('\n'),
    )
    .join('\n\n')
}

/** 글을 자주 쓰는 내역으로. '약'이 있으면 금액 확인 후 저장, #카테고리는 생략 가능 */
export function parseQuickText(
  text: string,
  categories: Category[],
  current: QuickItem[],
  smallNumberAsMan: boolean,
): { items: QuickItem[]; errors: string[] } {
  const items: QuickItem[] = []
  const errors: string[] = []
  const left = [...current]
  let group: string | undefined
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const head = line.match(/^\[(.+)\]$/)
    if (head) {
      const name = head[1].trim()
      group = name === NO_GROUP ? undefined : name
      continue
    }
    const m = line.match(/^(.+?)\s+(약\s*)?(\d\S*)(?:\s+#\s*(.+))?$/)
    const amount = m && parseAmount(m[3], { smallNumberAsMan })
    if (!m || !amount) {
      errors.push(line)
      continue
    }
    const label = m[1].trim()
    const named = m[4] && categories.find((c) => c.name.trim() === m[4].trim())
    if (m[4] && !named) {
      errors.push(`${line} (없는 카테고리)`)
      continue
    }
    // 같은 이름은 기존 항목을 이어서 쓴다 (메모 등 다른 설정 유지)
    const i = left.findIndex((q) => q.label === label)
    const old = i >= 0 ? left.splice(i, 1)[0] : undefined
    const guess = (): ID => {
      const transport = parseMove(label) && categories.find((c) => c.id === 'cat-transport')
      return (transport || label.split(/\s+/).map((w) => matchCategory(w, categories)).find(Boolean))?.id ?? FALLBACK_CATEGORY_ID
    }
    items.push({
      ...old,
      id: old?.id ?? newId(),
      label,
      amount,
      categoryId: named ? named.id : (old?.categoryId ?? guess()),
      variable: m[2] ? true : undefined,
      group,
      order: items.length,
    })
  }
  return { items, errors }
}
