import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, Search } from 'lucide-react';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { ComplaintTable } from '@/src/components/complaints/ComplaintTable';
import { EmptyState } from '@/src/components/feedback/EmptyState';
import { DashboardSkeleton } from '@/src/components/feedback/LoadingSkeleton';
import { Input } from '@/src/components/ui/input';
import { useComplaints } from '@/src/hooks/usePortalData';

export function AdminComplaintsPage() {
  const navigate = useNavigate();
  const { data: complaints = [], isLoading } = useComplaints();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [blockFilter, setBlockFilter] = useState('all');

  const blocks = useMemo(() => {
    const set = new Set<string>();
    complaints.forEach((c) => set.add(c.hostelBlock));
    return Array.from(set);
  }, [complaints]);

  const filtered = useMemo(() => {
    return complaints.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (blockFilter !== 'all' && c.hostelBlock !== blockFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          c.title.toLowerCase().includes(q) ||
          c.referenceCode.toLowerCase().includes(q) ||
          c.studentName.toLowerCase().includes(q) ||
          c.hostelBlock.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [complaints, statusFilter, blockFilter, search]);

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
          All Student Complaints
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Review every submitted hostel complaint and inspect its linked operational incident.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/90 bg-white p-4 sm:grid-cols-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <Input
            placeholder="Search reference, student, or issue..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828]"
        >
          <option value="all">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="ai_analysed">AI Analysed</option>
          <option value="assigned">Assigned</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
        </select>

        <select
          aria-label="Filter by hostel block"
          value={blockFilter}
          onChange={(e) => setBlockFilter(e.target.value)}
          className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828]"
        >
          <option value="all">All Hostel Blocks</option>
          {blocks.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No complaints match these filters"
          description="Try clearing your search query or selecting all hostel blocks."
          actionLabel="Reset Filters"
          onAction={() => {
            setSearch('');
            setStatusFilter('all');
            setBlockFilter('all');
          }}
        />
      ) : (
        <ComplaintTable
          complaints={filtered}
          onSelect={(complaintId) => {
            const match = complaints.find((c) => c.id === complaintId);
            if (match?.incidentId) {
              navigate(`/admin/incidents/${match.incidentId}`);
            } else {
              navigate('/admin/incidents');
            }
          }}
        />
      )}
    </AnimatedPage>
  );
}
