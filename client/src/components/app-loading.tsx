import { Skeleton } from '@/components/ui/skeleton'
import { DestinyMark } from './destiny-mark'

export function AppLoading() {
  return (
    <main className="loading-page" aria-label="Loading Destiny Protocol">
      <DestinyMark />
      <div className="loading-card">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="mt-4 h-10 w-4/5" />
        <Skeleton className="mt-3 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-3/4" />
        <Skeleton className="mt-8 h-14 w-full rounded-2xl" />
        <Skeleton className="mt-4 h-14 w-full rounded-2xl" />
      </div>
    </main>
  )
}
