import {
  AnalyticsOverview,
  Assignment,
  AuthResponse,
  Complaint,
  CreateAssignmentPayload,
  CreateComplaintPayload,
  CreateIncidentPayload,
  DepartmentAnalytics,
  DuplicateMatch,
  Incident,
  LoginPayload,
  RegisterPayload,
  TrendPoint,
  UpdateAssignmentPayload,
  UpdateComplaintPayload,
  UpdateIncidentStatusPayload,
  User,
} from '@/src/types';
import { formatReferenceCode, getPriorityLabel } from '@/src/utils/formatters';

const DB_STORAGE_KEY = 'resolveiq_mock_db_v2';

interface StoredUser extends User {
  password: string;
}

interface MockDatabase {
  users: StoredUser[];
  complaints: Complaint[];
  incidents: Incident[];
  assignments: Assignment[];
  duplicates: DuplicateMatch[];
}

const delay = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms));

function createInitialDatabase(): MockDatabase {
  const now = new Date().toISOString();
  const student: StoredUser = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Demo Student',
    fullName: 'Demo Student',
    email: 'student@resolveiq.com',
    password: 'Student@1234',
    role: 'student',
    isActive: true,
    createdAt: now,
  };
  const admin: StoredUser = {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Demo Admin',
    fullName: 'Demo Admin',
    email: 'admin@resolveiq.com',
    password: 'Admin@1234',
    role: 'admin',
    isActive: true,
    createdAt: now,
  };

  return {
    users: [student, admin],
    complaints: [],
    incidents: [],
    assignments: [],
    duplicates: [],
  };
}

function loadDb(): MockDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialDatabase();
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as MockDatabase;
  } catch {
    return createInitialDatabase();
  }
}

function saveDb(db: MockDatabase): void {
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
}

function getUserFromToken(token?: string | null): StoredUser | null {
  if (!token) return null;
  const db = loadDb();
  const id = token.replace('mock-jwt-', '');
  return db.users.find((u) => u.id === id) || null;
}

function toPublicUser(u: StoredUser): User {
  const { password: _pw, ...pub } = u;
  return pub;
}

export const mockService = {
  resetDemoData(): void {
    const initial = createInitialDatabase();
    saveDb(initial);
  },

  async register(payload: RegisterPayload): Promise<AuthResponse> {
    await delay();
    const db = loadDb();
    const email = payload.email.trim().toLowerCase();
    if (db.users.some((u) => u.email === email)) {
      throw new Error('An account with this email already exists.');
    }
    const user: StoredUser = {
      id: crypto.randomUUID(),
      name: payload.fullName,
      fullName: payload.fullName,
      email,
      password: payload.password,
      role: 'student',
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    saveDb(db);
    return {
      accessToken: `mock-jwt-${user.id}`,
      tokenType: 'bearer',
      expiresIn: 86400,
      user: toPublicUser(user),
    };
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    await delay();
    const db = loadDb();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === payload.email.trim().toLowerCase()
    );
    if (!user || user.password !== payload.password) {
      throw new Error('Invalid email or password.');
    }
    return {
      accessToken: `mock-jwt-${user.id}`,
      tokenType: 'bearer',
      expiresIn: 86400,
      user: toPublicUser(user),
    };
  },

  async getMe(token?: string | null): Promise<User> {
    await delay(100);
    const user = getUserFromToken(token);
    if (!user) throw new Error('Not authenticated.');
    return toPublicUser(user);
  },

  async createComplaint(
    payload: CreateComplaintPayload,
    token?: string | null
  ): Promise<Complaint> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user) throw new Error('Not authenticated.');
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const complaint: Complaint = {
      id,
      referenceCode: formatReferenceCode(id),
      title: payload.title,
      description: payload.description,
      location: payload.location,
      status: 'submitted',
      aiStatus: 'completed',
      submittedById: user.id,
      incidentId: null,
      createdAt: now,
      updatedAt: now,
      priority: 'medium',
      category: 'maintenance',
      assignedDepartment: 'facilities',
      analysis: {
        id: crypto.randomUUID(),
        category: 'maintenance',
        subcategory: 'general_maintenance',
        priority: 'medium',
        department: 'facilities',
        summary: payload.description.slice(0, 140),
        affectedPeople: 1,
        duration: null,
        recommendedActions: ['Inspect reported location and assess repair scope'],
        confidence: 0.85,
        reasoning: 'Standard local fallback classification.',
        createdAt: now,
        triageMode: 'auto_assign_with_override',
        autoDispatchEligible: true,
      },
    };
    db.complaints.unshift(complaint);
    saveDb(db);
    return complaint;
  },

  async getComplaints(token?: string | null): Promise<Complaint[]> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user) throw new Error('Not authenticated.');
    if (user.role === 'admin') return db.complaints;
    return db.complaints.filter((c) => c.submittedById === user.id);
  },

  async getComplaintById(id: string, token?: string | null): Promise<Complaint> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user) throw new Error('Not authenticated.');
    const found = db.complaints.find((c) => c.id === id);
    if (!found || (user.role !== 'admin' && found.submittedById !== user.id)) {
      throw new Error('Complaint not found.');
    }
    return found;
  },

  async updateComplaint(
    id: string,
    payload: UpdateComplaintPayload,
    token?: string | null
  ): Promise<Complaint> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user) throw new Error('Not authenticated.');
    const idx = db.complaints.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('Complaint not found.');
    db.complaints[idx] = {
      ...db.complaints[idx],
      ...payload,
      updatedAt: new Date().toISOString(),
    };
    saveDb(db);
    return db.complaints[idx];
  },

  async deleteComplaint(id: string, token?: string | null): Promise<void> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user) throw new Error('Not authenticated.');
    db.complaints = db.complaints.filter((c) => c.id !== id);
    saveDb(db);
  },

  async retryAnalysis(id: string, token?: string | null): Promise<Complaint> {
    return this.getComplaintById(id, token);
  },

  async detectDuplicates(
    complaintId: string,
    token?: string | null
  ): Promise<DuplicateMatch[]> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user) throw new Error('Not authenticated.');
    return db.duplicates.filter((d) => d.complaintId === complaintId);
  },

  async getDuplicates(
    complaintId: string,
    token?: string | null
  ): Promise<DuplicateMatch[]> {
    await delay(100);
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user) throw new Error('Not authenticated.');
    return db.duplicates.filter((d) => d.complaintId === complaintId);
  },

  async reviewDuplicate(
    matchId: string,
    status: 'confirmed' | 'dismissed',
    token?: string | null
  ): Promise<DuplicateMatch> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Admin required.');
    const idx = db.duplicates.findIndex((d) => d.id === matchId);
    if (idx === -1) throw new Error('Duplicate match not found.');
    db.duplicates[idx] = {
      ...db.duplicates[idx],
      status,
      reviewedById: user.id,
      reviewedAt: new Date().toISOString(),
    };
    saveDb(db);
    return db.duplicates[idx];
  },

  async getIncidents(token?: string | null): Promise<Incident[]> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user) throw new Error('Not authenticated.');
    return db.incidents;
  },

  async getIncidentById(id: string, token?: string | null): Promise<Incident> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user) throw new Error('Not authenticated.');
    const found = db.incidents.find((i) => i.id === id);
    if (!found) throw new Error('Incident not found.');
    return found;
  },

  async createIncident(
    payload: CreateIncidentPayload,
    token?: string | null
  ): Promise<Incident> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Admin required.');
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const linked = db.complaints.filter((c) => payload.complaintIds.includes(c.id));
    const incident: Incident = {
      id,
      referenceCode: formatReferenceCode(id),
      title: payload.title,
      description: payload.description,
      category: payload.category || 'other',
      priority: payload.priority,
      department: payload.department,
      status: 'open',
      createdById: user.id,
      approvedById: user.id,
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
      complaints: linked,
    };
    db.incidents.unshift(incident);
    saveDb(db);
    return incident;
  },

  async updateIncidentStatus(
    id: string,
    payload: UpdateIncidentStatusPayload,
    token?: string | null
  ): Promise<Incident> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Admin required.');
    const idx = db.incidents.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error('Incident not found.');
    db.incidents[idx] = {
      ...db.incidents[idx],
      status: payload.status,
      resolvedAt: payload.status === 'resolved' ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    };
    saveDb(db);
    return db.incidents[idx];
  },

  async getAssignments(token?: string | null): Promise<Assignment[]> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user) throw new Error('Not authenticated.');
    return db.assignments;
  },

  async createAssignment(
    payload: CreateAssignmentPayload,
    token?: string | null
  ): Promise<Assignment> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Admin required.');
    const now = new Date().toISOString();
    const assignment: Assignment = {
      id: crypto.randomUUID(),
      incidentId: payload.incidentId,
      incidentReferenceCode: formatReferenceCode(payload.incidentId),
      assigneeName: payload.assigneeName,
      assigneeContact: payload.assigneeContact ?? null,
      assignedToUserId: payload.assignedToUserId ?? null,
      department: payload.department || 'facilities',
      notes: payload.notes ?? null,
      status: 'assigned',
      assignedById: user.id,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    db.assignments.unshift(assignment);
    saveDb(db);
    return assignment;
  },

  async updateAssignment(
    id: string,
    payload: UpdateAssignmentPayload,
    token?: string | null
  ): Promise<Assignment> {
    await delay();
    const db = loadDb();
    const user = getUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Admin required.');
    const idx = db.assignments.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Assignment not found.');
    db.assignments[idx] = {
      ...db.assignments[idx],
      ...payload,
      updatedAt: new Date().toISOString(),
    };
    saveDb(db);
    return db.assignments[idx];
  },

  async getAnalyticsOverview(token?: string | null): Promise<AnalyticsOverview> {
    await delay();
    const user = getUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Admin required.');
    const db = loadDb();
    return {
      totalComplaints: db.complaints.length,
      complaintsByStatus: {
        submitted: 0,
        under_review: 0,
        in_incident: 0,
        resolved: 0,
        rejected: 0,
        closed: 0,
      },
      complaintsByPriority: {},
      complaintsByDepartment: {},
      aiAnalysis: { pending: 0, completed: 0, failed: 0 },
      totalIncidents: db.incidents.length,
      incidentsByStatus: { open: 0, in_progress: 0, resolved: 0, closed: 0 },
      totalAssignments: db.assignments.length,
      assignmentsByStatus: { assigned: 0, in_progress: 0, completed: 0, cancelled: 0 },
      resolvedIncidents: 0,
      resolutionRate: 0,
      averageResolutionHours: null,
      openIncidents: 0,
      criticalIncidents: 0,
      priorityDistribution: (['critical', 'high', 'medium', 'low'] as const).map(
        (p) => ({
          priority: p,
          label: getPriorityLabel(p),
          count: 0,
        })
      ),
      categoryDistribution: [],
    };
  },

  async getDepartmentAnalytics(
    token?: string | null
  ): Promise<DepartmentAnalytics[]> {
    await delay();
    const user = getUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Admin required.');
    return [];
  },

  async getTrends(token?: string | null): Promise<TrendPoint[]> {
    await delay();
    const user = getUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Admin required.');
    return [];
  },
};
