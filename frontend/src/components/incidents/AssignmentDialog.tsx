import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Textarea } from '@/src/components/ui/textarea';
import { DepartmentId } from '@/src/types';
import { DEPARTMENT_OPTIONS, getDepartmentLabel } from '@/src/utils/formatters';

export const DEPARTMENTS: DepartmentId[] = DEPARTMENT_OPTIONS;

interface AssignmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  referenceCode: string;
  defaultDepartment?: DepartmentId;
  defaultAssignee?: string;
  isLoading?: boolean;
  onConfirm: (data: {
    department: DepartmentId;
    assigneeName: string;
    assigneeContact?: string;
    notes?: string;
  }) => Promise<void>;
}

export function AssignmentDialog({
  open,
  onOpenChange,
  referenceCode,
  defaultDepartment = 'facilities',
  defaultAssignee = '',
  isLoading = false,
  onConfirm,
}: AssignmentDialogProps) {
  const [department, setDepartment] = useState<DepartmentId>(defaultDepartment);
  const [assigneeName, setAssigneeName] = useState(defaultAssignee);
  const [assigneeContact, setAssigneeContact] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDepartment(defaultDepartment);
      setAssigneeName(defaultAssignee);
      setAssigneeContact('');
      setNotes('');
      setError(null);
    }
  }, [open, defaultDepartment, defaultAssignee]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = assigneeName.trim();
    if (!trimmedName) {
      setError('Enter the lead technician or assignee name.');
      return;
    }
    setError(null);
    await onConfirm({
      department,
      assigneeName: trimmedName,
      assigneeContact: assigneeContact.trim() || undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm Department Assignment</DialogTitle>
          <DialogDescription>
            Assign incident <span className="font-mono font-medium">{referenceCode}</span> to a campus team.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="assign-department"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Department
            </label>
            <select
              id="assign-department"
              value={department}
              onChange={(e) => setDepartment(e.target.value as DepartmentId)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {DEPARTMENT_OPTIONS.map((dept) => (
                <option key={dept} value={dept}>
                  {getDepartmentLabel(dept)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="assign-technician"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Lead Technician / Assignee (required)
            </label>
            <Input
              id="assign-technician"
              placeholder="e.g., Ravi Kumar"
              value={assigneeName}
              onChange={(e) => setAssigneeName(e.target.value)}
            />
            {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
          </div>

          <div>
            <label
              htmlFor="assign-contact"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Contact / WhatsApp Phone or Email (optional)
            </label>
            <Input
              id="assign-contact"
              placeholder="e.g., +919876543210 or ravi@resolveiq.com"
              value={assigneeContact}
              onChange={(e) => setAssigneeContact(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="assign-notes"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Dispatch Notes (optional)
            </label>
            <Textarea
              id="assign-notes"
              placeholder="Instructions for the field crew..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="min-h-[80px]"
            />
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
            <Button type="submit" variant="primary" isLoading={isLoading}>
              Confirm Assignment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
