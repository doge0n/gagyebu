import { formatWon } from '../lib/money'


/** 특별 지출 표시 */
export function SpecialBadge() {
  return (
    <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
      특별
    </span>
  )
}

/** 합계 아래 "평소 / 특별" 한 줄. 특별 지출이 없으면 표시하지 않음 */
export function SpecialSplit({ regular, special, className = '' }: { regular: number; special: number; className?: string }) {
  if (special === 0) return null
  return (
    <p className={`text-xs text-neutral-500 ${className}`}>
      평소 <b className="font-semibold text-neutral-900 dark:text-neutral-100">{formatWon(regular)}</b> · 특별{' '}
      <b className="font-semibold text-neutral-900 dark:text-neutral-100">{formatWon(special)}</b>
    </p>
  )
}
