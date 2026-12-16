import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, Search } from 'lucide-react';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { ComplaintTable } from '@/src/components/complaints/ComplaintTable';
import { EmptyState } from '@/src/components/feedback/EmptyState';
import { DashboardSkeleton } from '@/src/components/feedback/LoadingSkeleton';
import { Input } from '@/src/components/ui/input';
import { useComplaints } from '@/src/hooks/usePortalData';
import {
  COMPLAINT_STATUS_OPTIONS,
  getStatusLabel,
} from '@/src/utils/formatters';

export function AdminComplaintsPage() {
  const navigate = useNavigate();
  const { data: complaints = [], isLoading } = useComplaints();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [aiFilter, setAiFilter] = useState('all');

  const filtered = useMemo(() => {
    return complaints.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (aiFilter !== 'all' && c.aiStatus !== aiFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          c.title.toLowerCase().includes(q) ||
          c.referenceCode.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [complaints, statusFilter, aiFilter, search]);

  if (isLoading) {
    return (
      <AnimatedPage>
        <DashboardSkeleton />
      </AnimatedPage>
    );
  }

  return (
    <AnimatedPage className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
          All Submitted Complaints
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Inspect every student complaint, run semantic duplicate detection, and escalate or link to operational incidents.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/90 bg-white p-4 sm:grid-cols-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <Input
            placeholder="Search reference, location, or issue..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <select
          aria-label="Filter by complaint status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828]"
        >
          <option value="all">All Complaint Statuses</option>
          {COMPLAINT_STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {getStatusLabel(st)}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by AI status"
          value={aiFilter}
          onChange={(e) => setAiFilter(e.target.value)}
          className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828]"
        >
          <option value="all">All AI Triage States</option>
          <option value="completed">AI Completed</option>
          <option value="pending">AI Pending</option>
          <option value="failed">AI Failed</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No complaints match these filters"
          description="Try clearing your search query or selecting all statuses."
          actionLabel="Reset Filters"
          onAction={() => {
            setSearch('');
            setStatusFilter('all');
            setAiFilter('all');
          }}
        />
      ) : (
        <ComplaintTable
          complaints={filtered}
          onSelect={(complaintId) => navigate(`/admin/complaints/${complaintId}`)}
        />
      )}
    </AnimatedPage>
  );
}
