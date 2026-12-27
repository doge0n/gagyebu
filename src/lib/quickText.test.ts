import { expect, it } from 'vitest'
import { DEFAULT_CATEGORIES } from '../store/defaults'
import { groupQuickItems, parseQuickText, quickItemsToText } from './quickText'

const old = [{ id: 'keep', label: '커피', categoryId: 'cat-cafe', amount: 4500, memo: '아메리카노' }]
const text = `[부산 일정]
KTX 5.98
시청역 → 집 택시 약 7000

[자주 쓰는 내역]
커피 3500
운동 약 7,000 #기타`

it('묶음·약·카테고리를 읽고, 같은 이름은 기존 항목을 유지', () => {
  const { items, errors } = parseQuickText(text, DEFAULT_CATEGORIES, old, true)
  expect(errors).toEqual([])
  expect(items.map((q) => [q.label, q.amount, q.categoryId, !!q.variable, q.group])).toEqual([
    ['KTX', 59800, 'cat-transport', false, '부산 일정'],
    ['시청역 → 집 택시', 7000, 'cat-transport', true, '부산 일정'],
    ['커피', 3500, 'cat-cafe', false, undefined],
    ['운동', 7000, 'cat-etc', true, undefined],
  ])
  expect(items[2]).toMatchObject({ id: 'keep', memo: '아메리카노' })
  // 다시 글로 바꿨다 읽어도 같고, 다른 기기에서 순서가 섞여 와도 원래 순서로 보임
  expect(parseQuickText(quickItemsToText(items, DEFAULT_CATEGORIES), DEFAULT_CATEGORIES, items, true).items).toEqual(items)
  expect(groupQuickItems([...items].reverse()).map((g) => g.title)).toEqual(['부산 일정', '자주 쓰는 내역'])
  expect(groupQuickItems([...items].reverse())[0].items[0].label).toBe('KTX')
})

it('못 읽은 줄은 알려준다', () => {
  expect(parseQuickText('금액없음\n커피 4500 #없는것', DEFAULT_CATEGORIES, [], true).errors).toHaveLength(2)
})
