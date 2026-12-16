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
import { DepartmentName } from '@/src/types';

export const DEPARTMENTS: DepartmentName[] = [
  'Maintenance Department',
  'Electrical & HVAC',
  'IT & Campus Network',
  'Carpentry & Fixtures',
  'Housekeeping Services',
  'Campus Security',
];

interface AssignmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  referenceCode: string;
  defaultDepartment?: DepartmentName;
  defaultAssignee?: string;
  isLoading?: boolean;
  onConfirm: (data: {
    department: DepartmentName;
    assigneeName?: string;
    notes?: string;
  }) => Promise<void>;
}

export function AssignmentDialog({
  open,
  onOpenChange,
  referenceCode,
  defaultDepartment = 'Maintenance Department',
  defaultAssignee = '',
  isLoading = false,
  onConfirm,
}: AssignmentDialogProps) {
  const [department, setDepartment] = useState<DepartmentName>(defaultDepartment);
  const [assigneeName, setAssigneeName] = useState(defaultAssignee);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open) {
      setDepartment(defaultDepartment);
      setAssigneeName(defaultAssignee);
      setNotes('');
    }
  }, [open, defaultDepartment, defaultAssignee]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onConfirm({
      department,
      assigneeName: assigneeName.trim() || undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm Department Assignment</DialogTitle>
          <DialogDescription>
            Assign incident <span className="font-mono font-medium">{referenceCode}</span> to an operational campus team.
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
              onChange={(e) => setDepartment(e.target.value as DepartmentName)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="assign-technician"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Lead Technician / Assignee (optional)
            </label>
            <Input
              id="assign-technician"
              placeholder="e.g., Ramesh Nair"
              value={assigneeName}
              onChange={(e) => setAssigneeName(e.target.value)}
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
