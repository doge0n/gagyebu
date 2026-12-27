import { useState, type ReactNode } from 'react'
import type { ID } from '../../types'
import { CategoryDot } from '../../components/CategoryDot'
import { Button } from '../../components/Page'
import { inputCls } from '../../components/ui'
import { formatNumber, formatWon, parseAmount } from '../../lib/money'
import { useStore } from '../../store/useStore'

/** 눌러서 추가하는 버튼 하나 */
export interface Chip {
  key: string
  label: string
  memo?: string
  categoryId: ID
  amount: number
  /** true면 바로 저장, false면 금액을 확인하고 저장 */
  fixed: boolean
}

export function TemplateChips({ title, chips, onAdd }: { title?: ReactNode; chips: Chip[]; onAdd: (c: Chip, amount: number) => void }) {
  const categories = useStore((s) => s.categories)
  const [confirming, setConfirming] = useState<Chip | null>(null)
  if (confirming) {
    return (
      <AmountConfirm
        chip={confirming}
        onCancel={() => setConfirming(null)}
        onSave={(amount) => {
          onAdd(confirming, amount)
          setConfirming(null)
        }}
      />
    )
  }
  if (!chips.length) return null
  return (
    <div className="mt-2 px-1">
      {title && <p className="mb-1 text-[11px] font-medium text-neutral-500">{title}</p>}
      <div className="flex flex-wrap gap-1.5">
        {chips.map((c) => (
          <button
            key={c.key}
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()} // 입력 칸 포커스 유지
            onClick={() => (c.fixed ? onAdd(c, c.amount) : setConfirming(c))}
            className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
          >
            <CategoryDot color={categories.find((x) => x.id === c.categoryId)?.color} className="size-1.5" />
            <span className="truncate">{c.label}</span>
            <span className="shrink-0 text-neutral-500">
              {c.fixed ? '' : '약 '}
              {formatWon(c.amount)}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

function AmountConfirm({ chip, onSave, onCancel }: { chip: Chip; onSave: (amount: number) => void; onCancel: () => void }) {
  const smallNumberAsMan = useStore((s) => s.settings.smallNumberAsMan)
  const [text, setText] = useState(formatNumber(chip.amount))
  const amount = parseAmount(text, { smallNumberAsMan })
  return (
    <form
      className="mt-2 rounded-xl bg-neutral-50 p-3 dark:bg-neutral-800/60"
      onSubmit={(e) => {
        e.preventDefault()
        if (amount != null) onSave(amount)
      }}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
    >
      <p className="mb-1.5 text-sm">
        {chip.label} <span className="text-xs text-neutral-500">{amount != null ? formatWon(amount) : '금액을 확인하세요'}</span>
      </p>
      <div className="flex gap-2">
        <input
          className={inputCls}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.target.select()}
          inputMode="decimal"
          aria-label={`${chip.label} 금액`}
          autoFocus
        />
        <Button type="button" variant="ghost" className="shrink-0" onClick={onCancel}>
          취소
        </Button>
        <Button type="submit" variant="primary" className="shrink-0" disabled={amount == null}>
          저장
        </Button>
      </div>
    </form>
  )
}
