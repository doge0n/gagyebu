import { useState } from 'react'
import type { Expense, ID } from '../types'
import { labelShort } from '../lib/date'
import { formatWon } from '../lib/money'
import { sum } from '../lib/stats'
import { useStore } from '../store/useStore'
import { ExpenseEditForm } from './ExpenseEditForm'
import { Sheet } from './Sheet'
import { SpecialBadge } from './SpecialBadge'

/** 카테고리를 누르면 뜨는 내역. expenses는 지금 화면의 기간에 해당하는 지출 전체 */
export function CategoryDetailSheet({
  categoryId,
  expenses,
  onClose,
}: {
  categoryId: ID | null
  expenses: Expense[]
  onClose: () => void
}) {
  const name = useStore((s) => s.categories.find((c) => c.id === categoryId)?.name)
  return (
    <Sheet open={!!categoryId} onClose={onClose} title={name ?? ''}>
      {categoryId && <Body key={categoryId} list={expenses.filter((e) => e.categoryId === categoryId)} total={sum(expenses)} />}
    </Sheet>
  )
}

function Body({ list, total }: { list: Expense[]; total: number }) {
  const [byAmount, setByAmount] = useState(true)
  const [editingId, setEditingId] = useState<ID | null>(null)
  const sorted = [...list].sort((a, b) =>
    byAmount ? b.amount - a.amount || b.date.localeCompare(a.date) : b.date.localeCompare(a.date) || b.createdAt - a.createdAt,
  )
  const mine = sum(list)

  return (
    <div>
      <div className="flex items-end justify-between gap-2">
        <div>
          <p className="text-2xl font-bold tracking-tight">{formatWon(mine)}</p>
          <p className="text-xs text-neutral-500">
            {list.length}건{total > 0 && ` · 전체의 ${Math.round((mine / total) * 100)}%`}
          </p>
        </div>
        <div className="inline-flex rounded-lg bg-neutral-100 p-0.5 text-xs dark:bg-neutral-800">
          {[true, false].map((v) => (
            <button
              key={String(v)}
              onClick={() => setByAmount(v)}
              aria-pressed={byAmount === v}
              className={`rounded-md px-2.5 py-1.5 ${byAmount === v ? 'bg-white font-semibold shadow-sm dark:bg-neutral-600' : 'text-neutral-500'}`}
            >
              {v ? '금액순' : '날짜순'}
            </button>
          ))}
        </div>
      </div>

      {sorted.length === 0 ? (
        <p className="py-6 text-center text-sm text-neutral-500">남은 내역이 없어요.</p>
      ) : (
        <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
          {sorted.map((e) =>
            editingId === e.id ? (
              <li key={e.id} className="py-3">
                <ExpenseEditForm expense={e} onDone={() => setEditingId(null)} />
              </li>
            ) : (
              <li key={e.id}>
                <button
                  onClick={() => setEditingId(e.id)}
                  className="flex w-full items-center gap-2 py-2.5 text-left text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800/50"
                >
                  <span className="w-[4.5rem] shrink-0 text-xs text-neutral-500">{labelShort(e.date)}</span>
                  <span className="min-w-0 flex-1 truncate">{e.memo ?? <span className="text-neutral-400">메모 없음</span>}</span>
                  {e.special && <SpecialBadge />}
                  <span className="shrink-0 font-medium">{formatWon(e.amount)}</span>
                </button>
              </li>
            ),
          )}
        </ul>
      )}
      <p className="mt-3 text-xs text-neutral-500">내역을 누르면 고치거나 다른 카테고리로 옮길 수 있어요.</p>
    </div>
  )
}
