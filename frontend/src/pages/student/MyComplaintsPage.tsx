import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ClipboardList, FilePlus2, LayoutGrid, Search, Table2 } from 'lucide-react';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { ComplaintCard } from '@/src/components/complaints/ComplaintCard';
import { ComplaintTable } from '@/src/components/complaints/ComplaintTable';
import { EmptyState } from '@/src/components/feedback/EmptyState';
import { DashboardSkeleton } from '@/src/components/feedback/LoadingSkeleton';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { useComplaints } from '@/src/hooks/usePortalData';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending Triage' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' },
];

export function MyComplaintsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: complaints = [], isLoading } = useComplaints();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(
    searchParams.get('status') || 'all'
  );
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const categories = useMemo(() => {
    const set = new Set<string>();
    complaints.forEach((c) => {
      if (c.category) set.add(c.category);
    });
    return Array.from(set);
  }, [complaints]);

  const filtered = useMemo(() => {
    return complaints
      .filter((c) => {
        if (statusFilter === 'pending') {
          if (c.status !== 'submitted' && c.status !== 'ai_analysed') return false;
        } else if (statusFilter !== 'all' && c.status !== statusFilter) {
          return false;
        }

        if (categoryFilter !== 'all' && c.category !== categoryFilter) {
          return false;
        }

        if (priorityFilter !== 'all' && c.priority !== priorityFilter) {
          return false;
        }

        if (search.trim()) {
          const q = search.toLowerCase();
          const match =
            c.title.toLowerCase().includes(q) ||
            c.referenceCode.toLowerCase().includes(q) ||
            c.description.toLowerCase().includes(q) ||
            c.hostelBlock.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff =
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        return sortOrder === 'newest' ? diff : -diff;
      });
  }, [complaints, statusFilter, categoryFilter, priorityFilter, search, sortOrder]);

  const handleStatusChange = (key: string) => {
    setStatusFilter(key);
    if (key === 'all') {
      searchParams.delete('status');
    } else {
      searchParams.set('status', key);
    }
    setSearchParams(searchParams, { replace: true });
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
            My Complaints
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track status transitions, assigned maintenance departments, and resolution updates.
          </p>
        </div>
        <Button variant="primary" onClick={() => navigate('/student/submit')}>
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          New Complaint
        </Button>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Segmented Status Controls */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleStatusChange(tab.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-slate-600 hover:text-[#101828]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="Card view"
              className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-[#101828] shadow-xs'
                  : 'text-slate-500 hover:text-[#101828]'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-[#101828] shadow-xs'
                  : 'text-slate-500 hover:text-[#101828]'
              }`}
            >
              <Table2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              placeholder="Search title or reference..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828] focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828] focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            aria-label="Sort complaints"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828] focus:border-blue-500 focus:outline-none"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No matching complaints"
          description={
            complaints.length === 0
              ? 'You have not submitted any hostel complaints yet.'
              : 'Try adjusting your search or filter selections.'
          }
          actionLabel={
            complaints.length === 0 ? 'Submit Complaint' : 'Clear Filters'
          }
          onAction={() => {
            if (complaints.length === 0) {
              navigate('/student/submit');
            } else {
              setSearch('');
              handleStatusChange('all');
              setCategoryFilter('all');
              setPriorityFilter('all');
            }
          }}
        />
      ) : viewMode === 'table' ? (
        <ComplaintTable
          complaints={filtered}
          onSelect={(id) => navigate(`/student/complaints/${id}`)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <AnimatePresence mode="popLayout">
            {filtered.map((c, idx) => (
              <ComplaintCard
                key={c.id}
                complaint={c}
                index={idx}
                onSelect={(id) => navigate(`/student/complaints/${id}`)}
              />
            ))}
          </AnimatePresence>
        </div>
      )}
    </AnimatedPage>
  );
}
