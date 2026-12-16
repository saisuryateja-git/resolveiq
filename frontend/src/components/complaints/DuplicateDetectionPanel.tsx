import { Check, CopyCheck, Loader2, ScanSearch, X } from 'lucide-react';
import { toast } from 'sonner';
import { StatusBadge } from '@/src/components/feedback/StatusBadge';
import { Button } from '@/src/components/ui/button';
import {
  useDetectDuplicates,
  useDuplicateMatches,
  useReviewDuplicate,
} from '@/src/hooks/usePortalData';
import { formatDateTime, getDuplicateStatusLabel } from '@/src/utils/formatters';

interface DuplicateDetectionPanelProps {
  complaintId: string;
  isAdmin?: boolean;
  onSelectComplaint?: (id: string) => void;
}

export function DuplicateDetectionPanel({
  complaintId,
  isAdmin = false,
  onSelectComplaint,
}: DuplicateDetectionPanelProps) {
  const { data: matches = [], isLoading } = useDuplicateMatches(complaintId);
  const detectDuplicates = useDetectDuplicates();
  const reviewDuplicate = useReviewDuplicate();

  const handleDetect = async () => {
    try {
      const results = await detectDuplicates.mutateAsync(complaintId);
      if (results.length === 0) {
        toast.info('No duplicate complaints detected above similarity threshold.');
      } else {
        toast.success(`Found ${results.length} potential duplicate match${results.length === 1 ? '' : 'es'}.`);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to run duplicate detection'
      );
    }
  };

  const handleReview = async (
    matchId: string,
    status: 'confirmed' | 'dismissed'
  ) => {
    try {
      await reviewDuplicate.mutateAsync({ matchId, status, complaintId });
      toast.success(
        status === 'confirmed'
          ? 'Duplicate match confirmed'
          : 'Duplicate match dismissed'
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to save duplicate decision'
      );
    }
  };

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <CopyCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-[#101828]">
              Semantic Duplicate Detection
            </h3>
            <p className="text-xs text-slate-500">
              Embedding similarity check against active complaints
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          isLoading={detectDuplicates.isPending}
          loadingText="Scanning..."
          onClick={handleDetect}
        >
          <ScanSearch className="h-3.5 w-3.5" aria-hidden="true" />
          Detect Duplicates
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-6 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading duplicate matches...</span>
        </div>
      ) : matches.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">
          No duplicate candidates recorded yet. Run <span className="font-medium text-slate-700">Detect Duplicates</span> to compare against existing reports.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {matches.map((match) => {
            const similarityPct = Math.round(match.similarity * 1000) / 10;
            const statusClass =
              match.status === 'confirmed'
                ? 'bg-emerald-50 text-emerald-700'
                : match.status === 'dismissed'
                  ? 'bg-slate-100 text-slate-600'
                  : 'bg-amber-50 text-amber-700';

            return (
              <li
                key={match.id}
                className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold tabular-nums text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">
                      {similarityPct}% match
                    </span>
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${statusClass}`}
                    >
                      {getDuplicateStatusLabel(match.status)}
                    </span>
                    <StatusBadge status={match.duplicateOf.status} />
                  </div>

                  {onSelectComplaint ? (
                    <button
                      type="button"
                      onClick={() => onSelectComplaint(match.duplicateOf.id)}
                      className="text-left text-sm font-medium text-[#101828] hover:text-blue-600 hover:underline block truncate cursor-pointer"
                    >
                      {match.duplicateOf.referenceCode} · {match.duplicateOf.title}
                    </button>
                  ) : (
                    <p className="text-sm font-medium text-[#101828] truncate">
                      {match.duplicateOf.referenceCode} · {match.duplicateOf.title}
                    </p>
                  )}

                  <p className="font-mono text-[11px] tabular-nums text-slate-400">
                    Reported {formatDateTime(match.duplicateOf.createdAt)}
                  </p>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant={match.status === 'confirmed' ? 'primary' : 'outline'}
                      size="sm"
                      disabled={
                        reviewDuplicate.isPending || match.status === 'confirmed'
                      }
                      onClick={() => handleReview(match.id, 'confirmed')}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Confirm
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={
                        reviewDuplicate.isPending || match.status === 'dismissed'
                      }
                      onClick={() => handleReview(match.id, 'dismissed')}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Dismiss
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
