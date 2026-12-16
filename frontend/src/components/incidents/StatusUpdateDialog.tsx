import React, { useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Button } from '@/src/components/ui/button';
import { Textarea } from '@/src/components/ui/textarea';
import { IncidentStatus } from '@/src/types';
import { getStatusLabel } from '@/src/utils/formatters';

interface StatusUpdateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  referenceCode: string;
  currentStatus: IncidentStatus;
  targetStatus?: IncidentStatus;
  isLoading?: boolean;
  onConfirm: (data: {
    status: IncidentStatus;
    note?: string;
  }) => Promise<void>;
}

const ALLOWED_TRANSITIONS: Record<IncidentStatus, IncidentStatus[]> = {
  open: ['in_progress', 'resolved', 'closed'],
  in_progress: ['resolved', 'open', 'closed'],
  resolved: ['closed', 'in_progress'],
  closed: [],
};

export function StatusUpdateDialog({
  open,
  onOpenChange,
  referenceCode,
  currentStatus,
  targetStatus,
  isLoading = false,
  onConfirm,
}: StatusUpdateDialogProps) {
  const allowedOptions = useMemo(
    () => ALLOWED_TRANSITIONS[currentStatus] || [],
    [currentStatus]
  );

  const [status, setStatus] = useState<IncidentStatus>(
    targetStatus && allowedOptions.includes(targetStatus)
      ? targetStatus
      : allowedOptions[0] || currentStatus
  );
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const nextDefault =
        targetStatus && allowedOptions.includes(targetStatus)
          ? targetStatus
          : allowedOptions[0] || currentStatus;
      setStatus(nextDefault);
      setNote('');
      setError(null);
    }
  }, [open, currentStatus, targetStatus, allowedOptions]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (allowedOptions.length === 0) {
      setError('Closed incidents cannot transition to another status.');
      return;
    }
    if (status === 'resolved' && note.trim().length < 5) {
      setError('Please enter brief resolution notes describing how the issue was fixed.');
      return;
    }
    setError(null);
    await onConfirm({
      status,
      note: note.trim() || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update Incident Status</DialogTitle>
          <DialogDescription>
            Record a verified workflow update for{' '}
            <span className="font-mono font-medium">{referenceCode}</span>.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="incident-status-select"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              New Status
            </label>
            <select
              id="incident-status-select"
              value={status}
              disabled={allowedOptions.length === 0}
              onChange={(e) => setStatus(e.target.value as IncidentStatus)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {allowedOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {getStatusLabel(opt)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="status-notes"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              {status === 'resolved'
                ? 'Resolution Notes (required)'
                : 'Progress / Activity Note (optional)'}
            </label>
            <Textarea
              id="status-notes"
              placeholder={
                status === 'resolved'
                  ? 'Describe the repair completed and verification performed...'
                  : 'Provide a concise update for the operations log...'
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={status === 'resolved' ? 'default' : 'primary'}
              disabled={allowedOptions.length === 0}
              isLoading={isLoading}
            >
              {status === 'resolved' ? 'Mark Resolved' : 'Save Status Update'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
