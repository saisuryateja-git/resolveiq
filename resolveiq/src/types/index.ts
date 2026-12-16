export type UserRole = 'student' | 'admin';

export type ComplaintCategory =
  | 'Plumbing'
  | 'Electrical'
  | 'Furniture'
  | 'Network & Wi-Fi'
  | 'Housekeeping'
  | 'Maintenance'
  | 'Security';

export type PriorityLevel = 'low' | 'medium' | 'high' | 'critical';

export type IncidentStatus =
  | 'submitted'
  | 'ai_analysed'
  | 'assigned'
  | 'in_progress'
  | 'resolved'
  | 'rejected';

export type DepartmentName =
  | 'Maintenance Department'
  | 'Electrical & HVAC'
  | 'IT & Campus Network'
  | 'Housekeeping Services'
  | 'Carpentry & Fixtures'
  | 'Campus Security';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  hostelBlock?: string;
  roomNumber?: string;
  studentId?: string;
  department?: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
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
  role: UserRole;
  hostelBlock?: string;
  roomNumber?: string;
}

export interface EvidenceAttachment {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  sizeBytes?: number;
}

export interface AIAnalysis {
  summary: string;
  category: ComplaintCategory;
  subcategory: string;
  priority: PriorityLevel;
  recommendedDepartment: DepartmentName;
  recommendedActions: string[];
  approvalStatus: 'pending_review' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  analysedAt: string;
}

export interface StatusHistory {
  id: string;
  status: IncidentStatus;
  label: string;
  note?: string;
  actorName: string;
  actorRole: UserRole | 'system';
  timestamp: string;
}

export interface Assignment {
  id: string;
  incidentId: string;
  complaintId: string;
  referenceCode: string;
  complaintTitle: string;
  hostelBlock: string;
  roomNumber: string;
  priority: PriorityLevel;
  department: DepartmentName;
  assigneeName?: string;
  assignedBy: string;
  assignedAt: string;
  status: 'assigned' | 'accepted' | 'in_progress' | 'completed';
  notes?: string;
}

export interface Complaint {
  id: string;
  referenceCode: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  title: string;
  description: string;
  hostelBlock: string;
  roomNumber: string;
  manualCategory?: ComplaintCategory;
  evidence: EvidenceAttachment[];
  status: IncidentStatus;
  priority?: PriorityLevel;
  category?: ComplaintCategory;
  assignedDepartment?: DepartmentName;
  aiAnalysis?: AIAnalysis;
  incidentId?: string;
  resolutionNotes?: string;
  resolvedAt?: string;
  statusHistory: StatusHistory[];
  createdAt: string;
  updatedAt: string;
}

export interface Incident {
  id: string;
  referenceCode: string;
  complaintId: string;
  complaint: Complaint;
  status: IncidentStatus;
  priority: PriorityLevel;
  category: ComplaintCategory;
  assignedDepartment?: DepartmentName;
  assigneeName?: string;
  aiAnalysis?: AIAnalysis;
  resolutionNotes?: string;
  resolvedAt?: string;
  statusHistory: StatusHistory[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateComplaintPayload {
  title: string;
  description: string;
  hostelBlock: string;
  roomNumber: string;
  manualCategory?: ComplaintCategory;
  evidence?: EvidenceAttachment[];
}

export interface CreateIncidentPayload {
  complaintId: string;
  priority?: PriorityLevel;
  assignedDepartment?: DepartmentName;
}

export interface UpdateIncidentStatusPayload {
  status: IncidentStatus;
  note?: string;
  resolutionNotes?: string;
  approvalStatus?: 'approved' | 'rejected';
}

export interface CreateAssignmentPayload {
  incidentId: string;
  department: DepartmentName;
  assigneeName?: string;
  notes?: string;
}

export interface UpdateAssignmentPayload {
  department?: DepartmentName;
  assigneeName?: string;
  status?: Assignment['status'];
  notes?: string;
}

export interface AnalyticsOverview {
  totalComplaints: number;
  openIncidents: number;
  criticalIncidents: number;
  resolvedIncidents: number;
  pendingIncidents: number;
  inProgressIncidents: number;
  averageResolutionHours?: number;
  priorityDistribution: Array<{
    priority: PriorityLevel;
    label: string;
    count: number;
  }>;
  categoryDistribution: Array<{
    category: string;
    count: number;
  }>;
  statusDistribution: Array<{
    status: string;
    count: number;
  }>;
}

export interface DepartmentAnalytics {
  department: DepartmentName;
  assignedCount: number;
  inProgressCount: number;
  resolvedCount: number;
  avgResolutionHours?: number;
}

export interface TrendPoint {
  period: string;
  submitted: number;
  resolved: number;
  critical: number;
}
