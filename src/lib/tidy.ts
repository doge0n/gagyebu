import type { Category, Expense, ID } from '../types'
import { FALLBACK_CATEGORY_ID } from '../store/defaults'

export interface TidyMove {
  expense: Expense
  toId: ID
  toName: string
}

/** 정리 대상 카테고리. id가 고정이라 두 기기에서 만들어도 겹치지 않는다 */
const RULES: { id: ID; name: string; words: RegExp; anyCategory?: boolean }[] = [
  { id: 'cat-bills', name: '공과금', words: /전기세|전기\s?공과금|전기요금|가스|수도세|수도요금|관리비|통신비|공과금/, anyCategory: true },
  { id: 'cat-beauty', name: '미용', words: /미용실|제모|네일|피부과|이발|헤어/ },
  { id: 'cat-family', name: '선물·가족', words: /생신|생일|선물|부모님|엄마|아빠|용돈|축의|부의/ },
  { id: 'cat-transport', name: '교통', words: /전기차|주유|주차|톨비|통행료/ },
]

/** '기타'에 섞인 지출(공과금은 모든 카테고리)을 어디로 옮기면 좋을지 제안만 한다 */
export function tidyProposals(expenses: Expense[], categories: Category[]): TidyMove[] {
  const out: TidyMove[] = []
  for (const e of expenses) {
    if (!e.memo) continue
    const rule = RULES.find((r) => (r.anyCategory || e.categoryId === FALLBACK_CATEGORY_ID) && r.words.test(e.memo!))
    if (!rule) continue
    // 같은 이름으로 직접 만든 카테고리가 있으면 그쪽으로
    const target = categories.find((c) => c.id === rule.id) ?? categories.find((c) => c.name.trim() === rule.name)
    const toId = target?.id ?? rule.id
    if (toId !== e.categoryId) out.push({ expense: e, toId, toName: target?.name ?? rule.name })
  }
  return out.sort((a, b) => a.toName.localeCompare(b.toName) || b.expense.date.localeCompare(a.expense.date))
}
