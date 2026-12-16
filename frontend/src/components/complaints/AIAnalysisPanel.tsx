import {
  AlertTriangle,
  Bot,
  Clock,
  Cpu,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { PriorityBadge } from '@/src/components/feedback/PriorityBadge';
import { AIAnalysis, AIAnalysisStatus } from '@/src/types';
import {
  formatDateTime,
  formatSnakeCaseLabel,
  getAIStatusLabel,
  getCategoryLabel,
  getDepartmentLabel,
  getTriageModeLabel,
} from '@/src/utils/formatters';

interface AIAnalysisPanelProps {
  analysis: AIAnalysis | null | undefined;
  aiStatus?: AIAnalysisStatus;
  isRetryingAnalysis?: boolean;
  onRetryAnalysis?: () => void;
}

export function AIAnalysisPanel({
  analysis,
  aiStatus = analysis ? 'completed' : 'pending',
  isRetryingAnalysis = false,
  onRetryAnalysis,
}: AIAnalysisPanelProps) {
  if (!analysis) {
    const isFailed = aiStatus === 'failed';
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-slate-700">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                isFailed ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
              }`}
            >
              {isFailed ? (
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Clock className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-[#101828]">
                AI Triage Assessment
              </h3>
              <p className="text-xs text-slate-500">
                Status: {getAIStatusLabel(aiStatus)}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
              isFailed
                ? 'bg-red-50 text-red-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            {getAIStatusLabel(aiStatus)}
          </span>
        </div>

        <p className="mt-3 text-sm text-slate-600">
          {isFailed
            ? 'Automated AI triage could not complete when this complaint was submitted. Your complaint is safely saved — retry AI analysis below.'
            : 'AI classification is currently pending for this complaint record.'}
        </p>

        {onRetryAnalysis && (
          <div className="mt-4 flex justify-end">
            <Button
              type="button"
              variant={isFailed ? 'primary' : 'outline'}
              size="sm"
              isLoading={isRetryingAnalysis}
              loadingText="Analyzing..."
              onClick={onRetryAnalysis}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry AI Analysis
            </Button>
          </div>
        )}
      </div>
    );
  }

  const isAutoAssigned =
    analysis.autoDispatchEligible ||
    analysis.triageMode === 'auto_assign_with_override';
  const confidencePct = Math.round((analysis.confidence ?? 0) * 100);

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
              Processed {formatDateTime(analysis.createdAt)} · {confidencePct}% confidence
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="guardrail-triage-badge"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
              isAutoAssigned
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                : 'bg-amber-50 text-amber-700 border border-amber-200/80'
            }`}
          >
            {isAutoAssigned ? (
              <Bot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{getTriageModeLabel(analysis.triageMode)}</span>
          </span>

          {onRetryAnalysis && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              isLoading={isRetryingAnalysis}
              onClick={onRetryAnalysis}
              title="Refresh AI analysis"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Re-analyze</span>
            </Button>
          )}
        </div>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-slate-700">
        {analysis.summary}
      </p>

      {analysis.reasoning && (
        <p className="mt-2 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
          <span className="font-semibold text-slate-700">Triage Rationale: </span>
          {analysis.reasoning}
        </p>
      )}

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs text-slate-500">Category &amp; Subcategory</p>
          <p className="mt-1 text-sm font-medium text-[#101828]">
            {getCategoryLabel(analysis.category)}
          </p>
          <p className="text-xs text-slate-500">
            {formatSnakeCaseLabel(analysis.subcategory)}
          </p>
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
            {getDepartmentLabel(analysis.department)}
          </p>
        </div>
      </div>

      {(analysis.affectedPeople !== null || analysis.duration) && (
        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
          {analysis.affectedPeople !== null && (
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Est. affected: <strong className="text-[#101828]">{analysis.affectedPeople}</strong>
            </span>
          )}
          {analysis.duration && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Duration: <strong className="text-[#101828]">{analysis.duration}</strong>
            </span>
          )}
        </div>
      )}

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
    </div>
  );
}
