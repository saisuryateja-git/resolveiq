import { cn } from '@/src/utils/cn';

export function LoadingSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('animate-pulse rounded-md bg-slate-200/75', className)}
      aria-hidden="true"
    />
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-xl border border-slate-200 bg-white p-5">
            <LoadingSkeleton className="h-3.5 w-24" />
            <LoadingSkeleton className="mt-3 h-8 w-16" />
            <LoadingSkeleton className="mt-3 h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <LoadingSkeleton className="h-5 w-48" />
        <div className="mt-4 space-y-3">
          {[1, 2, 3, 4].map((r) => (
            <LoadingSkeleton key={r} className="h-11 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
