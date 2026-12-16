import {
  AIAnalysis,
  AIAnalysisStatus,
  Assignment,
  AssignmentStatus,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  DepartmentId,
  DuplicateMatch,
  DuplicateMatchStatus,
  Incident,
  IncidentStatus,
  PriorityLevel,
  TriageMode,
  User,
  UserRole,
} from '@/src/types';
import { formatReferenceCode } from '@/src/utils/formatters';

export interface BackendUser {
  id: string;
  email: string;
  full_name?: string;
  name?: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface BackendAIAnalysis {
  id: string;
  category: ComplaintCategory;
  subcategory: string;
  priority: PriorityLevel;
  department: DepartmentId;
  summary: string;
  affected_people: number | null;
  duration: string | null;
  recommended_actions: string[];
  confidence: number;
  reasoning: string;
  created_at: string;
  triage_mode?: TriageMode | string | null;
  auto_dispatch_eligible?: boolean | null;
}

export interface BackendComplaint {
  id: string;
  title: string;
  description: string;
  location: string;
  status: ComplaintStatus;
  ai_status: AIAnalysisStatus;
  submitted_by_id: string;
  incident_id: string | null;
  created_at: string;
  updated_at: string;
  analysis: BackendAIAnalysis | null;
}

export interface BackendDuplicateMatch {
  id: string;
  complaint_id: string;
  duplicate_of_id: string;
  similarity: number;
  status: DuplicateMatchStatus;
  reviewed_by_id: string | null;
  reviewed_at: string | null;
  created_at: string;
  duplicate_of: {
    id: string;
    title: string;
    status: ComplaintStatus;
    submitted_by_id: string;
    created_at: string;
  };
}

export interface BackendIncident {
  id: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  priority: PriorityLevel;
  department: DepartmentId;
  status: IncidentStatus;
  created_by_id: string;
  approved_by_id: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
  complaints: BackendComplaint[];
}

export interface BackendAssignment {
  id: string;
  incident_id: string;
  assignee_name: string;
  assignee_contact: string | null;
  assigned_to_user_id: string | null;
  department: DepartmentId;
  notes: string | null;
  status: AssignmentStatus;
  assigned_by_id: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export function mapUser(raw: BackendUser): User {
  const displayName = (raw.full_name ?? raw.name ?? raw.email ?? '').trim();
  return {
    id: raw.id,
    name: displayName,
    fullName: displayName,
    email: raw.email,
    role: raw.role,
    isActive: raw.is_active,
    createdAt: raw.created_at,
  };
}

export function mapAnalysis(raw: BackendAIAnalysis): AIAnalysis {
  const autoDispatchEligible =
    typeof raw.auto_dispatch_eligible === 'boolean'
      ? raw.auto_dispatch_eligible
      : raw.triage_mode
        ? raw.triage_mode === 'auto_assign_with_override'
        : raw.confidence >= 0.8 &&
          raw.department !== 'other' &&
          raw.category !== 'other';

  const triageMode: TriageMode =
    raw.triage_mode === 'auto_assign_with_override' ||
    raw.triage_mode === 'human_review_required'
      ? raw.triage_mode
      : autoDispatchEligible
        ? 'auto_assign_with_override'
        : 'human_review_required';

  return {
    id: raw.id,
    category: raw.category,
    subcategory: raw.subcategory,
    priority: raw.priority,
    department: raw.department,
    summary: raw.summary,
    affectedPeople: raw.affected_people ?? null,
    duration: raw.duration ?? null,
    recommendedActions: Array.isArray(raw.recommended_actions)
      ? raw.recommended_actions
      : [],
    confidence: raw.confidence,
    reasoning: raw.reasoning || '',
    createdAt: raw.created_at,
    triageMode,
    autoDispatchEligible,
  };
}

export function mapComplaint(raw: BackendComplaint): Complaint {
  const analysis = raw.analysis ? mapAnalysis(raw.analysis) : null;
  return {
    id: raw.id,
    referenceCode: formatReferenceCode(raw.id),
    title: raw.title,
    description: raw.description,
    location: raw.location,
    status: raw.status,
    aiStatus: raw.ai_status,
    submittedById: raw.submitted_by_id,
    incidentId: raw.incident_id ?? null,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    analysis,
    priority: analysis?.priority,
    category: analysis?.category,
    assignedDepartment: analysis?.department,
  };
}

export function mapDuplicateMatch(raw: BackendDuplicateMatch): DuplicateMatch {
  return {
    id: raw.id,
    complaintId: raw.complaint_id,
    duplicateOfId: raw.duplicate_of_id,
    similarity: raw.similarity,
    status: raw.status,
    reviewedById: raw.reviewed_by_id ?? null,
    reviewedAt: raw.reviewed_at ?? null,
    createdAt: raw.created_at,
    duplicateOf: {
      id: raw.duplicate_of.id,
      referenceCode: formatReferenceCode(raw.duplicate_of.id),
      title: raw.duplicate_of.title,
      status: raw.duplicate_of.status,
      submittedById: raw.duplicate_of.submitted_by_id,
      createdAt: raw.duplicate_of.created_at,
    },
  };
}

export function mapIncident(raw: BackendIncident): Incident {
  return {
    id: raw.id,
    referenceCode: formatReferenceCode(raw.id),
    title: raw.title,
    description: raw.description,
    category: raw.category,
    priority: raw.priority,
    department: raw.department,
    status: raw.status,
    createdById: raw.created_by_id,
    approvedById: raw.approved_by_id ?? null,
    resolvedAt: raw.resolved_at ?? null,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    complaints: Array.isArray(raw.complaints) ? raw.complaints.map(mapComplaint) : [],
  };
}

export function mapAssignment(raw: BackendAssignment): Assignment {
  return {
    id: raw.id,
    incidentId: raw.incident_id,
    incidentReferenceCode: formatReferenceCode(raw.incident_id),
    assigneeName: raw.assignee_name,
    assigneeContact: raw.assignee_contact ?? null,
    assignedToUserId: raw.assigned_to_user_id ?? null,
    department: raw.department,
    notes: raw.notes ?? null,
    status: raw.status,
    assignedById: raw.assigned_by_id,
    completedAt: raw.completed_at ?? null,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}
