import {
  AIAnalysisStatus,
  AssignmentStatus,
  ComplaintCategory,
  ComplaintStatus,
  DepartmentId,
  DuplicateMatchStatus,
  IncidentStatus,
  PriorityLevel,
  TriageMode,
} from '@/src/types';

export const CATEGORY_OPTIONS: ComplaintCategory[] = [
  'maintenance',
  'safety',
  'cleanliness',
  'academics',
  'administration',
  'hostel',
  'infrastructure',
  'welfare',
  'other',
];

export const DEPARTMENT_OPTIONS: DepartmentId[] = [
  'facilities',
  'hostel_administration',
  'academic_office',
  'security',
  'administration',
  'sanitation',
  'it_support',
  'other',
];

export const PRIORITY_OPTIONS: PriorityLevel[] = [
  'low',
  'medium',
  'high',
  'critical',
];

export const COMPLAINT_STATUS_OPTIONS: ComplaintStatus[] = [
  'submitted',
  'under_review',
  'in_incident',
  'resolved',
  'rejected',
  'closed',
];

export const INCIDENT_STATUS_OPTIONS: IncidentStatus[] = [
  'open',
  'in_progress',
  'resolved',
  'closed',
];

export const ASSIGNMENT_STATUS_OPTIONS: AssignmentStatus[] = [
  'assigned',
  'in_progress',
  'completed',
  'cancelled',
];

const CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  maintenance: 'Maintenance',
  safety: 'Safety',
  cleanliness: 'Cleanliness',
  academics: 'Academics',
  administration: 'Administration',
  hostel: 'Hostel',
  infrastructure: 'Infrastructure',
  welfare: 'Welfare',
  other: 'Other',
};

const DEPARTMENT_LABELS: Record<DepartmentId, string> = {
  facilities: 'Facilities',
  hostel_administration: 'Hostel Administration',
  academic_office: 'Academic Office',
  security: 'Security',
  administration: 'Administration',
  sanitation: 'Sanitation',
  it_support: 'IT Support',
  other: 'Other',
};

const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under Review',
  in_incident: 'In Incident',
  resolved: 'Resolved',
  rejected: 'Rejected',
  closed: 'Closed',
};

const INCIDENT_STATUS_LABELS: Record<IncidentStatus, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

const ASSIGNMENT_STATUS_LABELS: Record<AssignmentStatus, string> = {
  assigned: 'Assigned',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const AI_STATUS_LABELS: Record<AIAnalysisStatus, string> = {
  pending: 'AI Pending',
  completed: 'AI Completed',
  failed: 'AI Failed',
};

const DUPLICATE_STATUS_LABELS: Record<DuplicateMatchStatus, string> = {
  pending: 'Pending Review',
  confirmed: 'Confirmed Duplicate',
  dismissed: 'Dismissed',
};

const TRIAGE_MODE_LABELS: Record<TriageMode, string> = {
  auto_assign_with_override: 'Auto-Assigned (Override)',
  human_review_required: 'Human Review Required',
};

export function formatReferenceCode(id: string): string {
  return `RIQ-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

export function formatSnakeCaseLabel(value?: string | null): string {
  if (!value) return '—';
  return value
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatDateTime(isoString?: string | null): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(isoString?: string | null): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatRelativeTime(isoString?: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatShortDate(isoString);
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getCategoryLabel(category?: ComplaintCategory | string | null): string {
  if (!category) return 'Pending';
  return CATEGORY_LABELS[category as ComplaintCategory] ?? formatSnakeCaseLabel(category);
}

export function getDepartmentLabel(department?: DepartmentId | string | null): string {
  if (!department) return 'Unassigned';
  return DEPARTMENT_LABELS[department as DepartmentId] ?? formatSnakeCaseLabel(department);
}

export function getPriorityLabel(priority?: PriorityLevel | null): string {
  if (!priority) return 'Pending triage';
  return PRIORITY_LABELS[priority] ?? formatSnakeCaseLabel(priority);
}

export function getStatusLabel(
  status: ComplaintStatus | IncidentStatus | AssignmentStatus | string
): string {
  if (status in COMPLAINT_STATUS_LABELS) {
    return COMPLAINT_STATUS_LABELS[status as ComplaintStatus];
  }
  if (status in INCIDENT_STATUS_LABELS) {
    return INCIDENT_STATUS_LABELS[status as IncidentStatus];
  }
  if (status in ASSIGNMENT_STATUS_LABELS) {
    return ASSIGNMENT_STATUS_LABELS[status as AssignmentStatus];
  }
  return formatSnakeCaseLabel(status);
}

export function getAIStatusLabel(status: AIAnalysisStatus): string {
  return AI_STATUS_LABELS[status] ?? formatSnakeCaseLabel(status);
}

export function getDuplicateStatusLabel(status: DuplicateMatchStatus): string {
  return DUPLICATE_STATUS_LABELS[status] ?? formatSnakeCaseLabel(status);
}

export function getTriageModeLabel(mode: TriageMode): string {
  return TRIAGE_MODE_LABELS[mode] ?? formatSnakeCaseLabel(mode);
}
