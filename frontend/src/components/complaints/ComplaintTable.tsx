import { ArrowRight } from 'lucide-react';
import { PriorityBadge } from '@/src/components/feedback/PriorityBadge';
import { StatusBadge } from '@/src/components/feedback/StatusBadge';
import { Complaint } from '@/src/types';
import {
  formatShortDate,
  getAIStatusLabel,
  getCategoryLabel,
  getDepartmentLabel,
} from '@/src/utils/formatters';

interface ComplaintTableProps {
  complaints: Complaint[];
  onSelect: (id: string) => void;
}

export function ComplaintTable({ complaints, onSelect }: ComplaintTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200/90 bg-white">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
            <th className="py-3 pl-5 pr-3 whitespace-nowrap">Reference</th>
            <th className="py-3 px-3">Complaint</th>
            <th className="py-3 px-3 whitespace-nowrap">Location</th>
            <th className="py-3 px-3 whitespace-nowrap">Category</th>
            <th className="py-3 px-3 whitespace-nowrap">Priority</th>
            <th className="py-3 px-3 whitespace-nowrap">Status</th>
            <th className="py-3 px-3 whitespace-nowrap">AI Triage</th>
            <th className="py-3 px-3 whitespace-nowrap">Department</th>
            <th className="py-3 px-3 text-right whitespace-nowrap">Submitted</th>
            <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {complaints.map((item) => (
            <tr
              key={item.id}
              onClick={() => onSelect(item.id)}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(item.id);
                }
              }}
              className="cursor-pointer transition-colors hover:bg-slate-50/80 focus-visible:bg-blue-50/50 focus-visible:outline-none"
            >
              <td className="py-3 pl-5 pr-3 font-mono text-xs font-medium tabular-nums text-slate-700 whitespace-nowrap">
                {item.referenceCode}
              </td>
              <td className="py-3 px-3 max-w-[240px]">
                <p className="truncate font-medium text-[#101828]">
                  {item.title}
                </p>
              </td>
              <td className="py-3 px-3 text-xs text-slate-600 max-w-[160px] truncate">
                {item.location}
              </td>
              <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                {getCategoryLabel(item.category)}
              </td>
              <td className="py-3 px-3 whitespace-nowrap">
                <PriorityBadge priority={item.priority} />
              </td>
              <td className="py-3 px-3 whitespace-nowrap">
                <StatusBadge status={item.status} />
              </td>
              <td className="py-3 px-3 whitespace-nowrap">
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                    item.aiStatus === 'completed'
                      ? 'bg-emerald-50 text-emerald-700'
                      : item.aiStatus === 'failed'
                        ? 'bg-red-50 text-red-700'
                        : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {getAIStatusLabel(item.aiStatus)}
                </span>
              </td>
              <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                {getDepartmentLabel(item.assignedDepartment)}
              </td>
              <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                {formatShortDate(item.createdAt)}
              </td>
              <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600">
                  Details
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
