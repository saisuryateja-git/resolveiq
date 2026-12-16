import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Building2, RotateCcw, Server, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { DEPARTMENTS } from '@/src/components/incidents/AssignmentDialog';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { useAuth } from '@/src/contexts/AuthContext';
import { mockService } from '@/src/mocks/mockService';
import { isRemoteApiConfigured } from '@/src/services/api';

export function AdminSettingsPage() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const remoteConfigured = isRemoteApiConfigured();

  const handleResetDemo = () => {
    mockService.resetDemoData();
    localStorage.removeItem('resolveiq_celebrated_resolutions');
    queryClient.invalidateQueries();
    setConfirmResetOpen(false);
    toast.success('Workspace data restored to initial baseline');
  };

  return (
    <AnimatedPage className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
          Operations Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Administrator profile, campus department directory, and API connection configuration.
        </p>
      </div>

      {/* Administrator Profile */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-full object-cover border border-slate-200"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#101828] text-base font-semibold text-white">
                {user?.fullName
                  ?.split(' ')
                  .map((n) => n[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
            )}
            <div>
              <h2 className="font-display text-lg font-semibold text-[#101828]">
                {user?.fullName}
              </h2>
              <p className="text-sm text-slate-500">{user?.email}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {user?.department || 'Hostel Operations & Maintenance'}
              </p>
            </div>
          </div>

          <Button variant="outline" size="sm" onClick={logout}>
            Sign Out
          </Button>
        </div>
      </div>

      {/* Active Operational Departments */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-6">
        <div className="flex items-center gap-2 mb-4">
          <Building2 className="h-4 w-4 text-slate-500" />
          <h2 className="font-display text-base font-semibold text-[#101828]">
            Configured Campus Departments
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {DEPARTMENTS.map((dept) => (
            <div
              key={dept}
              className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 text-sm text-[#101828]"
            >
              <span>{dept}</span>
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            </div>
          ))}
        </div>
      </div>

      {/* Backend Connection & Demo Store */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Server className="h-4 w-4 text-slate-500" />
          <h2 className="font-display text-base font-semibold text-[#101828]">
            API Data Source
          </h2>
        </div>

        <p className="text-sm text-slate-600">
          {remoteConfigured
            ? `Connected to remote ResolveIQ API (${import.meta.env.VITE_API_BASE_URL}).`
            : 'VITE_API_BASE_URL is not configured. Running on the isolated local service layer with persistent browser storage.'}
        </p>

        {!remoteConfigured && (
          <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <div>
              <p className="text-sm font-medium text-[#101828]">
                Reset Local Workspace Data
              </p>
              <p className="text-xs text-slate-500">
                Restores initial hostel complaints, incidents, and assignments.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirmResetOpen(true)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Data
            </Button>
          </div>
        )}
      </div>

      <Dialog open={confirmResetOpen} onOpenChange={setConfirmResetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset local workspace data?</DialogTitle>
            <DialogDescription>
              This will clear any newly submitted complaints or status edits in this browser and restore the initial hostel dataset.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmResetOpen(false)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleResetDemo}>
              Confirm Reset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AnimatedPage>
  );
}
