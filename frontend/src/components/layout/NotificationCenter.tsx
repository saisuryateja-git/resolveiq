import { useState } from 'react';
import { Bell, CheckCircle2, Clock, FolderKanban } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/src/contexts/AuthContext';
import { useComplaints } from '@/src/hooks/usePortalData';
import { formatRelativeTime, getStatusLabel } from '@/src/utils/formatters';

export function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: complaints = [] } = useComplaints();

  const recentUpdates = complaints
    .slice()
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5);

  const unreadCount = recentUpdates.filter(
    (c) =>
      c.status === 'resolved' ||
      c.status === 'in_incident' ||
      c.status === 'under_review'
  ).length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Toggle notifications"
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#101828] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#3B82F6] px-1 font-mono text-[10px] font-semibold tabular-nums text-white">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.97 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-lg"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <h3 className="font-display text-sm font-semibold text-[#101828]">
                  Recent Updates
                </h3>
                <span className="font-mono text-xs tabular-nums text-slate-400">
                  {recentUpdates.length} items
                </span>
              </div>

              {recentUpdates.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-500">
                  No recent complaint activity yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {recentUpdates.map((item) => {
                    const Icon =
                      item.status === 'resolved'
                        ? CheckCircle2
                        : item.status === 'in_incident'
                          ? FolderKanban
                          : Clock;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          if (user?.role === 'admin') {
                            navigate(`/admin/complaints/${item.id}`);
                          } else {
                            navigate(`/student/complaints/${item.id}`);
                          }
                        }}
                        className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 cursor-pointer"
                      >
                        <Icon
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            item.status === 'resolved'
                              ? 'text-emerald-600'
                              : 'text-blue-600'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-[#101828]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {item.referenceCode} · {getStatusLabel(item.status)}
                          </p>
                        </div>
                        <span className="font-mono text-[11px] tabular-nums text-slate-400 shrink-0">
                          {formatRelativeTime(item.updatedAt)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
