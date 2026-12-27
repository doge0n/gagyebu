import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import type { Trip } from '../../types'
import { Icon } from '../../components/Icon'
import { Button, Card, Page } from '../../components/Page'
import { SampleDataBanner } from '../../components/SampleDataBanner'
import { labelShort } from '../../lib/date'
import { formatWon } from '../../lib/money'
import { looseWeekends, regionGroups, tripStat } from '../../lib/stats'
import { useStore } from '../../store/useStore'
import { RegionCompare } from './RegionCompare'
import { TripCard } from './TripCard'
import { TripFormSheet, type TripInitial } from './TripFormSheet'

/** 가장 최근 여행의 지역 */
function lastRegion(trips: Trip[]): string {
  return [...trips].sort((a, b) => b.startDate.localeCompare(a.startDate))[0]?.region ?? ''
}

export function TripsPage() {
  const navigate = useNavigate()
  const trips = useStore((s) => s.trips)
  const expenses = useStore((s) => s.expenses)
  const [formOpen, setFormOpen] = useState(false)
  const [initial, setInitial] = useState<TripInitial>()
  const weekends = useMemo(() => looseWeekends(expenses, trips), [expenses, trips])
  const openForm = (init?: TripInitial) => {
    setInitial(init)
    setFormOpen(true)
  }

  const stats = useMemo(
    () => trips.map((t) => tripStat(t, expenses)).sort((a, b) => b.trip.startDate.localeCompare(a.trip.startDate)),
    [trips, expenses],
  )
  const groups = useMemo(() => regionGroups(stats), [stats])

  return (
    <Page
      title="여행"
      right={
        <Button onClick={() => openForm()}>
          <Icon name="plus" className="size-4" /> 새 여행
        </Button>
      }
    >
      <SampleDataBanner />
      {trips.length > 0 && weekends.length > 0 && (
        <Card className="mb-6">
          <h2 className="text-sm font-semibold">아직 안 묶은 주말</h2>
          <p className="mt-0.5 mb-1 text-xs text-neutral-500">다녀온 주말이면 눌러서 여행으로 묶으세요. 지역과 날짜는 바꿀 수 있어요.</p>
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {weekends.map((w) => (
              <li key={w.start} className="flex items-center justify-between gap-3 py-2">
                <span className="text-sm">
                  {labelShort(w.start)} ~ {labelShort(w.end)}
                  <span className="block text-xs text-neutral-500">
                    {w.count}건 · {formatWon(w.total)}
                  </span>
                </span>
                <Button
                  className="shrink-0"
                  onClick={() => openForm({ region: lastRegion(trips), startDate: w.start, endDate: w.end })}
                >
                  묶기
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {stats.length === 0 ? (
        <Card className="text-center text-sm text-neutral-500">
          <p>아직 여행이 없어요.</p>
          <p className="mt-1 text-xs">
            "새 여행"으로 만들거나, 주간 입력에서 지출을 체크한 뒤 "✈ 여행 태그"로 만들 수 있어요.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-neutral-500">지역별 비교</h2>
              <div className="space-y-3">
                {groups.map((g) => (
                  <RegionCompare key={g.region} group={g} />
                ))}
              </div>
            </section>
          )}
          <section>
            <h2 className="mb-2 text-sm font-semibold text-neutral-500">전체 여행 {stats.length}개</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {stats.map((s) => (
                <TripCard key={s.trip.id} stat={s} />
              ))}
            </div>
          </section>
        </div>
      )}
      <TripFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initial={initial}
        onSaved={(t) => !initial && navigate(`/trips/${t.id}`)}
      />
    </Page>
  )
}
