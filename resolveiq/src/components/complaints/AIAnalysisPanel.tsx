import { Check, Cpu, ShieldAlert, X } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { PriorityBadge } from '@/src/components/feedback/PriorityBadge';
import { AIAnalysis } from '@/src/types';
import { formatDateTime } from '@/src/utils/formatters';

interface AIAnalysisPanelProps {
  analysis?: AIAnalysis;
  canReview?: boolean;
  isReviewing?: boolean;
  onReviewDecision?: (decision: 'approved' | 'rejected') => void;
}

export function AIAnalysisPanel({
  analysis,
  canReview = false,
  isReviewing = false,
  onReviewDecision,
}: AIAnalysisPanelProps) {
  if (!analysis) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2.5 text-slate-700">
          <Cpu className="h-4 w-4 text-slate-500" />
          <h3 className="font-display text-base font-semibold text-[#101828]">
            AI Triage Assessment
          </h3>
        </div>
        <p className="mt-2 text-sm text-slate-500">
          AI classification details are not yet available for this complaint record.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Cpu className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-[#101828]">
              AI Triage Analysis
            </h3>
            <p className="font-mono text-xs tabular-nums text-slate-500">
              Processed {formatDateTime(analysis.analysedAt)}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
            analysis.approvalStatus === 'approved'
              ? 'bg-emerald-50 text-emerald-700'
              : analysis.approvalStatus === 'rejected'
                ? 'bg-red-50 text-red-700'
                : 'bg-amber-50 text-amber-700'
          }`}
        >
          {analysis.approvalStatus === 'approved'
            ? 'Recommendation Approved'
            : analysis.approvalStatus === 'rejected'
              ? 'Recommendation Overridden'
              : 'Pending Admin Review'}
        </span>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-slate-700">
        {analysis.summary}
      </p>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs text-slate-500">Category &amp; Subcategory</p>
          <p className="mt-1 text-sm font-medium text-[#101828]">
            {analysis.category}
          </p>
          <p className="text-xs text-slate-500">{analysis.subcategory}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Assessed Priority</p>
          <div className="mt-1">
            <PriorityBadge priority={analysis.priority} />
          </div>
        </div>
        <div>
          <p className="text-xs text-slate-500">Recommended Department</p>
          <p className="mt-1 text-sm font-medium text-[#101828]">
            {analysis.recommendedDepartment}
          </p>
        </div>
      </div>

      {analysis.recommendedActions.length > 0 && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <p className="text-xs font-medium text-slate-500 mb-2">
            Recommended Field Actions
          </p>
          <ul className="space-y-1.5">
            {analysis.recommendedActions.map((action, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm text-slate-700">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 text-blue-600 shrink-0" />
                <span>{action}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {canReview && onReviewDecision && analysis.approvalStatus === 'pending_review' && (
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200/80 pt-4">
          <Button
            variant="outline"
            size="sm"
            isLoading={isReviewing}
            onClick={() => onReviewDecision('rejected')}
          >
            <X className="h-3.5 w-3.5" />
            Reject Suggestion
          </Button>
          <Button
            variant="primary"
            size="sm"
            isLoading={isReviewing}
            onClick={() => onReviewDecision('approved')}
          >
            <Check className="h-3.5 w-3.5" />
            Approve Recommendation
          </Button>
        </div>
      )}
    </div>
  );
}
