import { useMemo, useState } from 'react'
import type { Expense, ID } from '../../types'
import { Button, Card } from '../../components/Page'
import { Sheet } from '../../components/Sheet'
import { showToast } from '../../components/Toast'
import { labelShort } from '../../lib/date'
import { formatWon } from '../../lib/money'
import { nextPaletteColor } from '../../lib/palette'
import { BIG_AMOUNT } from '../../lib/stats'
import { tidyProposals } from '../../lib/tidy'
import { useStore } from '../../store/useStore'

interface Row {
  expense: Expense
  note?: string
}

/** 예전 기록 정리: 제안 목록을 보여주고, 체크한 것만 바꾼다 */
export function TidySection() {
  const expenses = useStore((s) => s.expenses)
  const categories = useStore((s) => s.categories)
  const updateExpenses = useStore((s) => s.updateExpenses)
  const addCategory = useStore((s) => s.addCategory)
  const [open, setOpen] = useState<'category' | 'special' | null>(null)

  const moves = useMemo(() => tidyProposals(expenses, categories), [expenses, categories])
  const big = useMemo(
    () => expenses.filter((e) => e.amount >= BIG_AMOUNT && !e.special).sort((a, b) => b.amount - a.amount),
    [expenses],
  )

  const applyMoves = (ids: Set<ID>) => {
    const picked = moves.filter((m) => ids.has(m.expense.id))
    for (const m of new Map(picked.map((p) => [p.toId, p])).values()) {
      const cats = useStore.getState().categories
      if (!cats.some((c) => c.id === m.toId)) addCategory(m.toName, nextPaletteColor(cats.map((c) => c.color)), m.toId)
    }
    updateExpenses(new Map(picked.map((m) => [m.expense.id, { categoryId: m.toId }])))
    setOpen(null)
    showToast(`${picked.length}건을 옮겼어요`, {
      label: '되돌리기',
      onClick: () => updateExpenses(new Map(picked.map((m) => [m.expense.id, { categoryId: m.expense.categoryId }]))),
    })
  }

  const applySpecial = (ids: Set<ID>) => {
    updateExpenses(new Map([...ids].map((id) => [id, { special: true }])))
    setOpen(null)
    showToast(`${ids.size}건을 특별 지출로 표시했어요`, {
      label: '되돌리기',
      onClick: () => updateExpenses(new Map([...ids].map((id) => [id, { special: undefined }]))),
    })
  }

  return (
    <Card>
      <h2 className="text-sm font-semibold">기록 정리</h2>
      <p className="mt-0.5 mb-2 text-xs text-neutral-500">목록을 먼저 보여드리고, 체크한 것만 바꿔요. 금액·날짜·메모는 그대로예요.</p>
      <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
        <TidyRow
          title="카테고리 나누기"
          desc="공과금, 미용, 선물·가족처럼 섞여 있는 지출 옮기기"
          count={moves.length}
          onOpen={() => setOpen('category')}
        />
        <TidyRow
          title="큰 지출 표시하기"
          desc={`${formatWon(BIG_AMOUNT)} 이상을 특별 지출로 빼서 예산과 따로 보기`}
          count={big.length}
          onOpen={() => setOpen('special')}
        />
      </ul>

      <Sheet open={open === 'category'} onClose={() => setOpen(null)} title="카테고리 나누기">
        <PickList
          rows={moves.map((m) => ({
            expense: m.expense,
            note: `${categories.find((c) => c.id === m.expense.categoryId)?.name ?? '?'} → ${m.toName}`,
          }))}
          action="옮기기"
          onApply={applyMoves}
        />
      </Sheet>
      <Sheet open={open === 'special'} onClose={() => setOpen(null)} title="특별 지출로 표시">
        <PickList rows={big.map((expense) => ({ expense }))} action="표시하기" onApply={applySpecial} />
      </Sheet>
    </Card>
  )
}

function TidyRow({ title, desc, count, onOpen }: { title: string; desc: string; count: number; onOpen: () => void }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <span>
        <span className="block text-sm">{title}</span>
        <span className="mt-0.5 block text-xs text-neutral-500">{desc}</span>
      </span>
      {count > 0 ? (
        <Button className="shrink-0" onClick={onOpen}>
          {count}건 보기
        </Button>
      ) : (
        <span className="shrink-0 text-xs text-neutral-500">정리할 것 없음</span>
      )}
    </li>
  )
}

function PickList({ rows, action, onApply }: { rows: Row[]; action: string; onApply: (ids: Set<ID>) => void }) {
  const [off, setOff] = useState<Set<ID>>(new Set())
  const picked = rows.filter((r) => !off.has(r.expense.id)).map((r) => r.expense.id)
  return (
    <div>
      <p className="mb-2 text-xs text-neutral-500">바꾸고 싶지 않은 것은 체크를 빼세요.</p>
      <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
        {rows.map(({ expense: e, note }) => (
          <li key={e.id}>
            <label className="flex cursor-pointer items-center gap-3 py-2.5 text-sm">
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-neutral-900 dark:accent-white"
                checked={!off.has(e.id)}
                onChange={() =>
                  setOff((s) => {
                    const n = new Set(s)
                    if (!n.delete(e.id)) n.add(e.id)
                    return n
                  })
                }
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate">{e.memo ?? '메모 없음'}</span>
                <span className="block text-xs text-neutral-500">
                  {labelShort(e.date)}
                  {note && ` · ${note}`}
                </span>
              </span>
              <span className="shrink-0 font-medium">{formatWon(e.amount)}</span>
            </label>
          </li>
        ))}
      </ul>
      <Button variant="primary" className="mt-3 w-full" disabled={!picked.length} onClick={() => onApply(new Set(picked))}>
        {picked.length}건 {action}
      </Button>
    </div>
  )
}
