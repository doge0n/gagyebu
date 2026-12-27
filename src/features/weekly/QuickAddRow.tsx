import { useMemo, useState, type Ref } from 'react'
import type { DateKey, Expense, ID, QuickItem } from '../../types'
import { CategoryDot } from '../../components/CategoryDot'
import { showToast } from '../../components/Toast'
import { todayKey, weekdayKo } from '../../lib/date'
import { buildTemplates, moveTemplates, searchTemplates, suggestForDate, type Template } from '../../lib/learn'
import { formatWon } from '../../lib/money'
import { groupQuickItems } from '../../lib/quickText'
import { parseEntry } from '../../lib/quickLine'
import { BIG_AMOUNT, tripForDate } from '../../lib/stats'
import { FALLBACK_CATEGORY_ID } from '../../store/defaults'
import { sortedCategories, useStore, type NewExpense } from '../../store/useStore'
import { TemplateChips, type Chip } from './TemplateChips'

/**
 * 날짜별 입력 칸. 한 칸에 "4500 스벅", "교통 2 숙박 5" 모두 입력 → Enter.
 * 칸이 비었을 때 Tab/↓ = 다음 날, Shift+Tab/↑ = 이전 날.
 */
export function QuickAddRow({
  date,
  categoryId,
  onCategoryChange,
  inputRef,
  onMove,
  autoFocus,
  alwaysSuggest,
}: {
  date: DateKey
  categoryId: ID
  onCategoryChange: (id: ID) => void
  inputRef?: Ref<HTMLInputElement>
  onMove?: (dir: 1 | -1) => boolean
  autoFocus?: boolean
  /** 입력 칸을 누르지 않아도 추천을 보여줌 (하루만 보는 화면) */
  alwaysSuggest?: boolean
}) {
  const categories = useStore((s) => s.categories)
  const trips = useStore((s) => s.trips)
  const quickItems = useStore((s) => s.quickItems)
  const settings = useStore((s) => s.settings)
  const addExpenses = useStore((s) => s.addExpenses)
  const deleteExpenses = useStore((s) => s.deleteExpenses)
  const updateExpenses = useStore((s) => s.updateExpenses)
  const expenses = useStore((s) => s.expenses)
  const [text, setText] = useState('')
  const [moveOpen, setMoveOpen] = useState(false)

  const sorted = sortedCategories(categories)
  const items = parseEntry(text, categories, categoryId, { smallNumberAsMan: settings.smallNumberAsMan })
  const catOf = (id: ID) => categories.find((c) => c.id === id)
  const autoTripId = settings.autoTagTrips ? tripForDate(trips, date)?.id : undefined

  const templates = buildTemplates(expenses)
  const toChip = (t: Template): Chip => ({
    key: t.key,
    label: t.label || (catOf(t.categoryId)?.name ?? '?'),
    memo: t.label || undefined,
    categoryId: catOf(t.categoryId) ? t.categoryId : FALLBACK_CATEGORY_ID,
    amount: t.amount,
    fixed: t.fixed,
  })
  const quickChip = (q: QuickItem): Chip => ({
    key: q.id,
    label: q.label,
    memo: q.memo ?? q.label,
    categoryId: q.categoryId,
    amount: q.amount,
    fixed: !q.variable,
  })
  const groups = groupQuickItems(quickItems.filter((q) => !q.move))
  // 직접 만든 묶음이 있으면 교통편은 거기서 고르므로 요일 추천에서는 뺀다
  const hasGroup = quickItems.some((q) => q.group)
  const candidates = useMemo(
    () => suggestForDate(hasGroup ? templates.filter((t) => !t.move) : templates, expenses, date, 12),
    [templates, expenses, date, hasGroup],
  ).map(toChip)
  // 위 버튼에 이미 있거나 이름이 같은 추천은 한 번만
  const shown = new Set(quickItems.map((q) => q.label))
  const suggested = candidates.filter((c) => !shown.has(c.label) && shown.add(c.label)).slice(0, 4)
  const matches = searchTemplates(templates, text).map(toChip)
  const moveChips = moveOpen ? [...quickItems.filter((q) => q.move).map(quickChip), ...moveTemplates(templates).map(toChip)] : []

  const add = (list: NewExpense[]) => {
    const created = addExpenses(list)
    const big = created.filter((e: Expense) => e.amount >= BIG_AMOUNT)
    if (big.length) {
      showToast(`${formatWon(big[0].amount)} 저장. 큰 지출이네요`, {
        label: '특별 지출로 표시',
        onClick: () => updateExpenses(new Map(big.map((e) => [e.id, { special: true }]))),
      })
    }
    return { created, big: big.length > 0 }
  }

  /** 버튼으로 추가: 잘못 누르기 쉬워 되돌리기를 같이 보여준다 */
  const addChip = (c: Chip, amount: number) => {
    const { created, big } = add([{ date, amount, categoryId: c.categoryId, memo: c.memo, tripId: autoTripId }])
    setText('')
    if (!big) {
      showToast(`${c.label} ${formatWon(amount)} 추가`, { label: '되돌리기', onClick: () => deleteExpenses(created.map((e) => e.id)) })
    }
  }

  const submit = () => {
    if (items.length === 0) return
    add(items.map((it) => ({ date, amount: it.amount, categoryId: it.categoryId, memo: it.memo, tripId: autoTripId })))
    // 한 건만 입력했을 때만 기본 카테고리를 바꿈 (여러 건 줄은 기본값 유지)
    if (items.length === 1) onCategoryChange(items[0].categoryId)
    setText('')
  }

  const current = catOf(categoryId)

  return (
    <div className="group/add mt-2">
      <div className="flex items-stretch gap-2">
        {/* 기본 카테고리 (숫자만 입력했을 때 적용) */}
        <label className="relative flex shrink-0 items-center gap-1.5 rounded-xl border border-neutral-200 px-2.5 text-sm dark:border-neutral-700">
          <CategoryDot color={current?.color ?? '#999'} />
          <span className="min-w-[2.5em]">{current?.name}</span>
          <select
            tabIndex={-1}
            aria-label="기본 카테고리"
            className="absolute inset-0 cursor-pointer opacity-0"
            value={categoryId}
            onChange={(e) => onCategoryChange(e.target.value)}
          >
            {sorted.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <input
          ref={inputRef}
          autoFocus={autoFocus}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return // 한글 조합 중 Enter 무시
            if (e.key === 'Enter') {
              e.preventDefault()
              submit()
            } else if (e.key === 'Escape') {
              setText('')
            } else if (!text && (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey))) {
              if (onMove?.(1)) e.preventDefault()
            } else if (!text && (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey))) {
              if (onMove?.(-1)) e.preventDefault()
            }
          }}
          placeholder="4500 커피 · 교통 2 숙박 5"
          className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-base outline-none placeholder:text-neutral-400 focus:border-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:focus:border-neutral-400"
          enterKeyHint="done"
          autoComplete="off"
        />
        <button
          type="button"
          tabIndex={-1}
          aria-expanded={moveOpen}
          onClick={() => setMoveOpen((o) => !o)}
          className={`shrink-0 rounded-xl border px-3 text-sm ${
            moveOpen
              ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900'
              : 'border-neutral-200 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800'
          }`}
        >
          이동
        </button>
      </div>

      {/* 이동: 자주 타는 구간을 눌러 추가 */}
      {moveOpen && (
        <div className="mt-2 rounded-xl border border-neutral-200 p-2 dark:border-neutral-700">
          {moveChips.length > 0 ? (
            <TemplateChips title="이동 · 자주 타는 것" chips={moveChips} onAdd={addChip} />
          ) : (
            <p className="px-1 py-1 text-xs text-neutral-500">
              아직 자주 타는 구간이 없어요. "서울행 버스 1.7만"처럼 몇 번 적으면 여기에 나와요. 설정 → 자주 쓰는 내역에서 직접 만들 수도 있어요.
            </p>
          )}
        </div>
      )}

      {/* 미리보기 / 자동완성 */}
      {text.trim() && (
        <>
          {items.length > 0 && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 px-1 text-xs">
              {items.map((it, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-1.5 py-0.5 dark:bg-neutral-800">
                  <CategoryDot color={catOf(it.categoryId)?.color ?? '#999'} className="size-1.5" />
                  {catOf(it.categoryId)?.name} {formatWon(it.amount)}
                  {it.memo && <span className="text-neutral-500">· {it.memo}</span>}
                </span>
              ))}
              <span className="text-neutral-400">↵ Enter로 저장</span>
            </div>
          )}
          {items.length === 0 &&
            (matches.length > 0 ? (
              <TemplateChips title="예전에 적은 내역" chips={matches} onAdd={addChip} />
            ) : (
              <p className="mt-1.5 px-1 text-xs text-neutral-500">금액도 같이 적어주세요. 예: {text.trim()} 5000</p>
            ))}
        </>
      )}

      {/* 추천 + 자주 쓰는 내역. 주간 화면에서는 오늘이거나 입력 칸을 눌렀을 때만 */}
      {!text && !moveOpen && (
        <div className={alwaysSuggest || date === todayKey() ? '' : 'hidden group-focus-within/add:block'}>
          {groups.map((g) => (
            <TemplateChips key={g.title} title={g.title} chips={g.items.map(quickChip)} onAdd={addChip} />
          ))}
          <TemplateChips title={`${weekdayKo(date)}요일에 자주 쓴 내역`} chips={suggested} onAdd={addChip} />
        </div>
      )}
    </div>
  )
}
