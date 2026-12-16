import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Building2, FolderKanban, Search, User } from 'lucide-react';
import { toast } from 'sonner';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { EmptyState } from '@/src/components/feedback/EmptyState';
import { DashboardSkeleton } from '@/src/components/feedback/LoadingSkeleton';
import { PriorityBadge } from '@/src/components/feedback/PriorityBadge';
import { DEPARTMENTS } from '@/src/components/incidents/AssignmentDialog';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { useAssignments, useUpdateAssignment } from '@/src/hooks/usePortalData';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { Assignment } from '@/src/types';
import { formatShortDate } from '@/src/utils/formatters';

const ASSIGNMENT_STATUS_LABELS: Record<Assignment['status'], string> = {
  assigned: 'Assigned',
  accepted: 'Accepted',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export function AdminAssignmentsPage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { data: assignments = [], isLoading } = useAssignments();
  const updateAssignment = useUpdateAssignment();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Assignment['status']>('all');
  const [deptFilter, setDeptFilter] = useState('all');

  const filtered = useMemo(() => {
    return assignments.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (deptFilter !== 'all' && a.department !== deptFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          a.referenceCode.toLowerCase().includes(q) ||
          a.complaintTitle.toLowerCase().includes(q) ||
          (a.assigneeName || '').toLowerCase().includes(q) ||
          a.department.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [assignments, statusFilter, deptFilter, search]);

  const handleStatusChange = async (
    assignment: Assignment,
    nextStatus: Assignment['status']
  ) => {
    try {
      await updateAssignment.mutateAsync({
        id: assignment.id,
        payload: { status: nextStatus },
      });
      toast.success(
        `Assignment ${assignment.referenceCode} updated to ${ASSIGNMENT_STATUS_LABELS[nextStatus]}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to update assignment'
      );
    }
  };

  if (isLoading) {
    return (
      <AnimatedPage>
        <DashboardSkeleton />
      </AnimatedPage>
    );
  }

  return (
    <AnimatedPage className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
            Department Assignments
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track active field dispatches across campus maintenance, electrical, IT, and security teams.
          </p>
        </div>
        <Button variant="outline" onClick={() => navigate('/admin/incidents')}>
          Assign New Incident
        </Button>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          {(['all', 'assigned', 'in_progress', 'completed'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === tab
                  ? 'bg-white text-[#101828] shadow-xs'
                  : 'text-slate-600 hover:text-[#101828]'
              }`}
            >
              {tab === 'all' ? 'All Assignments' : ASSIGNMENT_STATUS_LABELS[tab]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              placeholder="Search reference, technician, or complaint..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828]"
          >
            <option value="all">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Assignment Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No matching assignments"
          description="Assign an open incident from the Incident Management queue to dispatch a department team."
          actionLabel="Open Incidents"
          onAction={() => navigate('/admin/incidents')}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <AnimatePresence mode="popLayout">
            {filtered.map((asg, idx) => (
              <motion.div
                key={asg.id}
                layout={!reduced}
                initial={reduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.2, delay: Math.min(idx * 0.03, 0.2) }}
                className="rounded-xl border border-slate-200/90 bg-white p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-medium tabular-nums text-slate-700">
                          {asg.referenceCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {asg.hostelBlock} · Room {asg.roomNumber}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/incidents/${asg.incidentId}`)}
                        className="mt-1.5 text-left font-display text-base font-semibold text-[#101828] hover:text-blue-600 line-clamp-1 cursor-pointer"
                      >
                        {asg.complaintTitle}
                      </button>
                    </div>

                    <button
                      type="button"
                      aria-label={`Open ${asg.referenceCode}`}
                      onClick={() => navigate(`/admin/incidents/${asg.incidentId}`)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600 shrink-0 cursor-pointer"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <PriorityBadge priority={asg.priority} />
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                        asg.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : asg.status === 'in_progress'
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {ASSIGNMENT_STATUS_LABELS[asg.status]}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-1 text-slate-600">
                    <div className="flex items-center gap-1.5 font-medium text-[#101828]">
                      <Building2 className="h-3.5 w-3.5 text-slate-400" />
                      <span>{asg.department}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <User className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {asg.assigneeName || 'Team dispatch'} · Assigned{' '}
                        {formatShortDate(asg.assignedAt)}
                      </span>
                    </div>
                  </div>

                  <select
                    aria-label={`Update assignment status for ${asg.referenceCode}`}
                    value={asg.status}
                    disabled={updateAssignment.isPending}
                    onChange={(e) =>
                      handleStatusChange(asg, e.target.value as Assignment['status'])
                    }
                    className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#101828] focus:border-blue-500 focus:outline-none"
                  >
                    <option value="assigned">Assigned</option>
                    <option value="accepted">Accepted</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </AnimatedPage>
  );
}
