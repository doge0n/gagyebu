import { useState } from 'react'
import type { ID, QuickItem } from '../../types'
import { CategoryDot } from '../../components/CategoryDot'
import { Icon } from '../../components/Icon'
import { Sheet } from '../../components/Sheet'
import { Button, Card } from '../../components/Page'
import { inputCls } from '../../components/ui'
import { showToast } from '../../components/Toast'
import { formatNumber, formatWon, parseAmount } from '../../lib/money'
import { groupQuickItems, parseQuickText, quickItemsToText } from '../../lib/quickText'
import { sortedCategories, useStore } from '../../store/useStore'

/** 자주 쓰는 내역: 주간 입력/날짜 시트에서 한 번 눌러 추가하는 버튼들 */
export function QuickItemManager() {
  const quickItems = useStore((s) => s.quickItems)
  const categories = useStore((s) => s.categories)
  const deleteQuickItem = useStore((s) => s.deleteQuickItem)
  const [editing, setEditing] = useState<ID | 'new' | null>(null)
  const [textOpen, setTextOpen] = useState(false)
  const cat = (id: ID) => categories.find((c) => c.id === id)

  return (
    <Card>
      <h2 className="text-sm font-semibold">자주 쓰는 내역</h2>
      <p className="mt-0.5 mb-3 text-xs text-neutral-500">입력 칸을 누르면 버튼으로 나타나고, 한 번 누르면 바로 추가돼요. '이동'으로 표시하면 이동 버튼 안에 나와요.</p>
      {groupQuickItems(quickItems).map((g) => (
        <div key={g.title} className="mb-2">
          <h3 className="text-xs font-medium text-neutral-500">{g.title}</h3>
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {g.items.map((q) =>
              editing === q.id ? (
                <li key={q.id} className="py-2">
                  <QuickItemForm item={q} onDone={() => setEditing(null)} />
                </li>
              ) : (
                <li key={q.id} className="flex items-center gap-2">
                  <button
                    onClick={() => setEditing(q.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 py-2.5 text-left text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800/50"
                  >
                    <CategoryDot color={cat(q.categoryId)?.color} />
                    <span className="font-medium">{q.label}</span>
                    <span className="text-neutral-500">
                      {cat(q.categoryId)?.name}
                      {q.move && ' · 이동'}
                    </span>
                    <span className="ml-auto shrink-0 font-medium">{q.variable && '약 '}{formatWon(q.amount)}</span>
                  </button>
                  <button
                    className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-red-600 dark:hover:bg-neutral-800"
                    onClick={() => deleteQuickItem(q.id)}
                    aria-label={`${q.label} 삭제`}
                  >
                    <Icon name="close" className="size-4" />
                  </button>
                </li>
              ),
            )}
          </ul>
        </div>
      ))}
      {editing === 'new' ? (
        <div className="mt-2">
          <QuickItemForm onDone={() => setEditing(null)} />
        </div>
      ) : (
        <div className="mt-2 flex gap-2">
          <Button onClick={() => setEditing('new')} disabled={!sortedCategories(categories).length}>
            <Icon name="plus" className="size-4" /> 추가
          </Button>
          <Button onClick={() => setTextOpen(true)}>글로 한 번에 편집</Button>
        </div>
      )}
      <Sheet open={textOpen} onClose={() => setTextOpen(false)} title="자주 쓰는 내역 편집">
        <QuickTextForm onDone={() => setTextOpen(false)} />
      </Sheet>
    </Card>
  )
}

function QuickItemForm({ item, onDone }: { item?: QuickItem; onDone: () => void }) {
  const categories = useStore((s) => s.categories)
  const addQuickItem = useStore((s) => s.addQuickItem)
  const updateQuickItem = useStore((s) => s.updateQuickItem)
  const sorted = sortedCategories(categories)
  const [label, setLabel] = useState(item?.label ?? '')
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? sorted[0]?.id)
  const [amountText, setAmountText] = useState(item ? formatNumber(item.amount) : '')
  const [move, setMove] = useState(!!item?.move)
  const [variable, setVariable] = useState(!!item?.variable)
  const [group, setGroup] = useState(item?.group ?? '')
  const amount = parseAmount(amountText)
  const valid = label.trim() && amount != null && categoryId

  return (
    <form
      className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_7rem_8rem_auto]"
      onSubmit={(e) => {
        e.preventDefault()
        if (!valid) return
        const data = { label: label.trim(), categoryId, amount: amount!, move: move || undefined, variable: variable || undefined, group: group.trim() || undefined }
        if (item) updateQuickItem(item.id, data)
        else addQuickItem(data)
        onDone()
      }}
      onKeyDown={(e) => e.key === 'Escape' && onDone()}
    >
      <input className={inputCls} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="이름 (예: 아아)" autoFocus />
      <select className={`${inputCls} w-auto`} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
        {sorted.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <input
        className={inputCls}
        value={amountText}
        onChange={(e) => setAmountText(e.target.value)}
        placeholder="금액 (4500)"
        inputMode="decimal"
      />
      <div className="col-span-full row-start-3 flex flex-wrap gap-x-4 gap-y-1 text-sm sm:row-start-2">
        <input className={inputCls} value={group} onChange={(e) => setGroup(e.target.value)} placeholder="묶음 이름 (선택, 예: 부산 일정)" aria-label="묶음 이름" />
        <label className="flex cursor-pointer items-center gap-1.5 py-1">
          <input type="checkbox" className="size-4 accent-neutral-900 dark:accent-white" checked={move} onChange={(e) => setMove(e.target.checked)} />
          이동 버튼에 넣기
        </label>
        <label className="flex cursor-pointer items-center gap-1.5 py-1">
          <input type="checkbox" className="size-4 accent-neutral-900 dark:accent-white" checked={variable} onChange={(e) => setVariable(e.target.checked)} />
          금액 확인 후 저장
        </label>
      </div>
      <div className="flex gap-1.5">
        <Button type="button" variant="ghost" onClick={onDone}>
          취소
        </Button>
        <Button type="submit" variant="primary" disabled={!valid}>
          저장
        </Button>
      </div>
    </form>
  )
}

/** 전체 목록을 글로 고치기. 여러 개를 한꺼번에 붙여넣거나 순서를 바꿀 때 */
function QuickTextForm({ onDone }: { onDone: () => void }) {
  const categories = useStore((s) => s.categories)
  const quickItems = useStore((s) => s.quickItems)
  const smallNumberAsMan = useStore((s) => s.settings.smallNumberAsMan)
  const setQuickItems = useStore((s) => s.setQuickItems)
  const [text, setText] = useState(() => quickItemsToText(quickItems, categories))
  const { items, errors } = parseQuickText(text, categories, quickItems, smallNumberAsMan)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (errors.length) return
        const before = quickItems
        setQuickItems(items)
        onDone()
        showToast(`${items.length}개로 저장했어요`, { label: '되돌리기', onClick: () => setQuickItems(before) })
      }}
    >
      <p className="mb-2 text-xs leading-relaxed text-neutral-500">
        한 줄에 하나씩 <b>이름 금액 #카테고리</b>로 적어요. [ ]는 묶음 제목이고, 금액 앞에 <b>약</b>을 붙이면 누를 때 금액을 확인해요. 여기서
        지운 줄은 버튼에서도 사라져요. 지출 기록은 바뀌지 않아요.
      </p>
      <textarea
        className={`${inputCls} h-72 resize-y leading-relaxed`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="자주 쓰는 내역"
        spellCheck={false}
      />
      {errors.length > 0 && <p className="mt-1 text-xs text-red-500">읽지 못한 줄: {errors.join(' / ')}</p>}
      <Button type="submit" variant="primary" className="mt-3 w-full" disabled={errors.length > 0}>
        {items.length}개 저장
      </Button>
    </form>
  )
}
