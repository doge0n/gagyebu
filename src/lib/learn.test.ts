import { describe, expect, it } from 'vitest'
import type { Expense } from '../types'
import { DEFAULT_CATEGORIES } from '../store/defaults'
import { buildTemplates, moveTemplates, parseMove, searchTemplates, suggestForDate } from './learn'
import { parseEntry } from './quickLine'
import { looseWeekends, splitSpecial } from './stats'
import { tidyProposals } from './tidy'

let n = 0
const ex = (date: string, amount: number, memo?: string, more: Partial<Expense> = {}): Expense => ({
  id: `e${n++}`,
  date,
  amount,
  memo,
  categoryId: 'cat-transport',
  createdAt: n,
  ...more,
})

describe('parseMove', () => {
  it.each([
    ['서울역ㅡ부산 ktx', '부산행 KTX'],
    ['주말 부산행 케텍스', '부산행 KTX'],
    ['서울 > 부산 ktz', '부산행 KTX'],
    ['부산가는 버스', '부산행 버스'],
    ['부산 왕복 고속버스비', '부산 왕복 버스'],
    ['시청역 ㅡ 집 택시', '시청역 → 집 택시'],
    ['회식후 시청역>집 택시', '시청역 → 집 택시'],
    ['택시 ㅡ시청역>집', '시청역 → 집 택시'],
  ])('%s → %s', (memo, label) => {
    expect(parseMove(memo)?.label).toBe(label)
    // 버튼으로 저장한 메모를 다시 읽어도 같은 내역
    expect(parseMove(label)?.label).toBe(label)
  })
  it('교통수단이 없으면 null', () => {
    expect(parseMove('빙수 ㅡ 회식 후')).toBeNull()
    expect(parseMove(undefined)).toBeNull()
  })
})

describe('buildTemplates', () => {
  it('요금이 같은 버스는 고정, 택시는 항상 확인', () => {
    const t = moveTemplates(
      buildTemplates([
        ex('2026-01-04', 17000, '부산행 버스'),
        ex('2026-01-11', 17000, '서울>부산 버스'),
        ex('2026-01-18', 34000, '부산행 버스'),
        ex('2026-01-02', 7200, '시청역>집 택시'),
        ex('2026-01-09', 7200, '시청역>집 택시'),
      ]),
    )
    expect(t.map((x) => [x.label, x.amount, x.fixed])).toEqual([
      ['부산행 버스', 17000, true],
      ['시청역 → 집 택시', 7200, false],
    ])
  })
})

describe('suggestForDate', () => {
  const list = [ex('2026-01-02', 5000, '택배'), ex('2026-01-09', 5000, '택배'), ex('2026-01-05', 9000, '한 번뿐')]
  it('같은 요일에 반복된 것만, 이미 적은 날은 제외', () => {
    expect(suggestForDate(buildTemplates(list), list, '2026-01-16').map((t) => t.label)).toEqual(['택배'])
    expect(suggestForDate(buildTemplates(list), list, '2026-01-14')).toEqual([])
    expect(suggestForDate(buildTemplates(list), list, '2026-01-09')).toEqual([])
  })
  it('특별 지출은 추천하지 않음', () => {
    const s = list.map((e) => ({ ...e, special: true }))
    expect(suggestForDate(buildTemplates(s), s, '2026-01-16')).toEqual([])
  })
})

it('searchTemplates: 일부만 쳐도 찾고, 숫자가 있으면 찾지 않음', () => {
  const t = buildTemplates([ex('2026-01-02', 7200, '시청역>집 택시')])
  expect(searchTemplates(t, '시청').map((x) => x.label)).toEqual(['시청역 → 집 택시'])
  expect(searchTemplates(t, '시청 5000')).toEqual([])
})

it('tidyProposals: 기타에서만 옮기고 공과금은 어디서든', () => {
  const p = tidyProposals(
    [
      ex('2026-01-01', 1, '미용실', { categoryId: 'cat-etc' }),
      ex('2026-01-01', 1, '엄마랑 점심', { categoryId: 'cat-food' }),
      ex('2026-01-01', 1, '전기세', { categoryId: 'cat-shopping' }),
    ],
    DEFAULT_CATEGORIES,
  )
  expect(p.map((m) => [m.expense.memo, m.toId])).toEqual([
    ['전기세', 'cat-bills'],
    ['미용실', 'cat-beauty'],
  ])
})

it('splitSpecial / looseWeekends', () => {
  const es = [ex('2026-01-02', 10), ex('2026-01-03', 20, 'x', { special: true }), ex('2026-01-04', 30), ex('2026-01-05', 99)]
  expect(splitSpecial(es)).toEqual({ regular: 139, special: 20 })
  expect(looseWeekends(es, [])).toEqual([{ start: '2026-01-02', end: '2026-01-04', count: 3, total: 60 }])
  const trip = { id: 't', name: 'x', region: 'x', startDate: '2026-01-04', endDate: '2026-01-05' }
  expect(looseWeekends(es, [trip])).toEqual([])
})

it("이름에 '·'가 있는 카테고리도 숫자만 입력하면 그대로 들어감", () => {
  const cats = [...DEFAULT_CATEGORIES, { id: 'cat-family', name: '선물·가족', color: '#000', order: 9 }]
  expect(parseEntry('45000 케이크', cats, 'cat-family')).toEqual([
    { categoryId: 'cat-family', amount: 45000, memo: '케이크', unmatchedWord: undefined },
  ])
  expect(parseEntry('선물 30000', cats, 'cat-etc')[0].categoryId).toBe('cat-family')
})
