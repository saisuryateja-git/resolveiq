export type UserRole = 'student' | 'admin';

export type ComplaintCategory =
  | 'maintenance'
  | 'safety'
  | 'cleanliness'
  | 'academics'
  | 'administration'
  | 'hostel'
  | 'infrastructure'
  | 'welfare'
  | 'other';

export type PriorityLevel = 'low' | 'medium' | 'high' | 'critical';

export type DepartmentId =
  | 'facilities'
  | 'hostel_administration'
  | 'academic_office'
  | 'security'
  | 'administration'
  | 'sanitation'
  | 'it_support'
  | 'other';

// Alias retained for component ergonomics
export type DepartmentName = DepartmentId;

export type ComplaintStatus =
  | 'submitted'
  | 'under_review'
  | 'in_incident'
  | 'resolved'
  | 'rejected'
  | 'closed';

export type AIAnalysisStatus = 'pending' | 'completed' | 'failed';

export type IncidentStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export type AssignmentStatus =
  | 'assigned'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type DuplicateMatchStatus = 'pending' | 'confirmed' | 'dismissed';

export type TriageMode =
  | 'auto_assign_with_override'
  | 'human_review_required';

export interface User {
  id: string;
  name: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: User;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
}

export interface AIAnalysis {
  id: string;
  category: ComplaintCategory;
  subcategory: string;
  priority: PriorityLevel;
  department: DepartmentId;
  summary: string;
  affectedPeople: number | null;
  duration: string | null;
  recommendedActions: string[];
  confidence: number;
  reasoning: string;
  createdAt: string;
  triageMode: TriageMode;
  autoDispatchEligible: boolean;
}

export interface Complaint {
  id: string;
  referenceCode: string;
  title: string;
  description: string;
  location: string;
  status: ComplaintStatus;
  aiStatus: AIAnalysisStatus;
  submittedById: string;
  incidentId: string | null;
  createdAt: string;
  updatedAt: string;
  analysis: AIAnalysis | null;
  // Derived convenience accessors from analysis
  priority?: PriorityLevel;
  category?: ComplaintCategory;
  assignedDepartment?: DepartmentId;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface DuplicateOfSummary {
  id: string;
  referenceCode: string;
  title: string;
  status: ComplaintStatus;
  submittedById: string;
  createdAt: string;
}

export interface DuplicateMatch {
  id: string;
  complaintId: string;
  duplicateOfId: string;
  similarity: number;
  status: DuplicateMatchStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  createdAt: string;
  duplicateOf: DuplicateOfSummary;
}

export interface Incident {
  id: string;
  referenceCode: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  priority: PriorityLevel;
  department: DepartmentId;
  status: IncidentStatus;
  createdById: string;
  approvedById: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  complaints: Complaint[];
}

export interface Assignment {
  id: string;
  incidentId: string;
  incidentReferenceCode: string;
  assigneeName: string;
  assigneeContact: string | null;
  assignedToUserId: string | null;
  department: DepartmentId;
  notes: string | null;
  status: AssignmentStatus;
  assignedById: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateComplaintPayload {
  title: string;
  description: string;
  location: string;
}

export interface UpdateComplaintPayload {
  title?: string;
  description?: string;
  location?: string;
  status?: ComplaintStatus;
}

export interface CreateIncidentPayload {
  title: string;
  description: string;
  category?: ComplaintCategory;
  priority: PriorityLevel;
  department: DepartmentId;
  complaintIds: string[];
}

export interface UpdateIncidentStatusPayload {
  status: IncidentStatus;
  note?: string;
}

export interface CreateAssignmentPayload {
  incidentId: string;
  assigneeName: string;
  assigneeContact?: string;
  assignedToUserId?: string;
  department?: DepartmentId;
  notes?: string;
}

export interface UpdateAssignmentPayload {
  status?: AssignmentStatus;
  assigneeName?: string;
  assigneeContact?: string | null;
  assignedToUserId?: string | null;
  department?: DepartmentId;
  notes?: string | null;
}

export interface AnalyticsOverview {
  totalComplaints: number;
  complaintsByStatus: Record<ComplaintStatus, number>;
  complaintsByPriority: Partial<Record<PriorityLevel, number>>;
  complaintsByDepartment: Partial<Record<DepartmentId, number>>;
  aiAnalysis: Record<AIAnalysisStatus, number>;
  totalIncidents: number;
  incidentsByStatus: Record<IncidentStatus, number>;
  totalAssignments: number;
  assignmentsByStatus: Record<AssignmentStatus, number>;
  resolvedIncidents: number;
  resolutionRate: number;
  averageResolutionHours: number | null;
  // Derived UI distributions
  openIncidents: number;
  criticalIncidents: number;
  priorityDistribution: Array<{
    priority: PriorityLevel;
    label: string;
    count: number;
  }>;
  categoryDistribution: Array<{
    category: string;
    count: number;
  }>;
}

export interface DepartmentAnalytics {
  department: DepartmentId;
  complaints: number;
  incidents: number;
  openIncidents: number;
  resolvedIncidents: number;
  assignments: number;
}

export interface TrendPoint {
  date: string;
  period: string;
  complaints: number;
  incidents: number;
  resolvedIncidents: number;
}

export interface TrendsOverview {
  days: number;
  fromDate: string;
  toDate: string;
  series: TrendPoint[];
}
