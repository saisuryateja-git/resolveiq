import {
  AIAnalysis,
  AnalyticsOverview,
  Assignment,
  AuthResponse,
  Complaint,
  ComplaintCategory,
  CreateAssignmentPayload,
  CreateComplaintPayload,
  CreateIncidentPayload,
  DepartmentAnalytics,
  DepartmentName,
  Incident,
  IncidentStatus,
  LoginPayload,
  PriorityLevel,
  RegisterPayload,
  StatusHistory,
  TrendPoint,
  UpdateAssignmentPayload,
  UpdateIncidentStatusPayload,
  User,
} from '@/src/types';

const DB_STORAGE_KEY = 'resolveiq_mock_db_v1';

interface StoredUser extends User {
  password: string;
}

interface MockDatabase {
  users: StoredUser[];
  complaints: Complaint[];
  incidents: Incident[];
  assignments: Assignment[];
}

const delay = (ms = 320) => new Promise((resolve) => setTimeout(resolve, ms));

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600 * 1000).toISOString();
const daysAgo = (d: number) => new Date(Date.now() - d * 24 * 3600 * 1000).toISOString();

function createInitialDatabase(): MockDatabase {
  const studentUser: StoredUser = {
    id: 'usr-stu-01',
    fullName: 'Aarav Sharma',
    email: 'aarav.sharma@university.edu',
    password: 'Student@123',
    role: 'student',
    hostelBlock: 'Hostel Block B',
    roomNumber: '204',
    studentId: '2024CS1084',
    avatarUrl: '/src/assets/images/avatar_student_profile_1797412951056.jpg',
    createdAt: daysAgo(90),
  };

  const studentUser2: StoredUser = {
    id: 'usr-stu-02',
    fullName: 'Maya Krishnan',
    email: 'maya.krishnan@university.edu',
    password: 'Student@123',
    role: 'student',
    hostelBlock: 'Hostel Block C',
    roomNumber: '312',
    studentId: '2024EE1042',
    createdAt: daysAgo(75),
  };

  const adminUser: StoredUser = {
    id: 'usr-adm-01',
    fullName: 'Arthur Davies',
    email: 'arthur.davies@university.edu',
    password: 'Admin@123',
    role: 'admin',
    department: 'Directorate of Campus Housing & Operations',
    avatarUrl: '/src/assets/images/avatar_admin_warden_1797412955023.jpg',
    createdAt: daysAgo(180),
  };

  const complaints: Complaint[] = [
    {
      id: 'cmp-1001',
      referenceCode: 'RIQ-2026-1041',
      studentId: studentUser.id,
      studentName: studentUser.fullName,
      studentEmail: studentUser.email,
      title: 'Continuous water leakage beneath washbasin trap',
      description:
        'Water is steadily dripping from the grey PVC drain trap beneath the sink in Room 204 bathroom. Pooling has started across the floor tiles near the entrance and is creating a slip hazard.',
      hostelBlock: 'Hostel Block B',
      roomNumber: '204',
      manualCategory: 'Plumbing',
      evidence: [
        {
          id: 'ev-1',
          name: 'sink_trap_leak_204.jpg',
          url: '/src/assets/images/evidence_plumbing_leak_1797412952890.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 412800,
        },
      ],
      status: 'in_progress',
      priority: 'high',
      category: 'Plumbing',
      assignedDepartment: 'Maintenance Department',
      incidentId: 'inc-1001',
      aiAnalysis: {
        summary:
          'Active drain-trap leak under bathroom sink causing standing water on floor tiles. Requires gasket replacement and isolation valve inspection.',
        category: 'Plumbing',
        subcategory: 'Drainage & Pipework',
        priority: 'high',
        recommendedDepartment: 'Maintenance Department',
        recommendedActions: [
          'Shut off under-sink angle valve if flow increases',
          'Dispatch plumbing technician with 40mm PVC trap washer kit',
          'Inspect adjacent Room 206 riser for shared dampness',
        ],
        approvalStatus: 'approved',
        reviewedBy: 'Arthur Davies',
        reviewedAt: hoursAgo(9),
        analysedAt: hoursAgo(11),
      },
      statusHistory: [
        {
          id: 'sh-101',
          status: 'submitted',
          label: 'Complaint submitted',
          actorName: 'Aarav Sharma',
          actorRole: 'student',
          timestamp: hoursAgo(12),
        },
        {
          id: 'sh-102',
          status: 'ai_analysed',
          label: 'AI triage completed',
          note: 'Classified under Plumbing · High priority',
          actorName: 'ResolveIQ Triage Engine',
          actorRole: 'system',
          timestamp: hoursAgo(11),
        },
        {
          id: 'sh-103',
          status: 'assigned',
          label: 'Assigned to Maintenance Department',
          note: 'Technician Ramesh Nair scheduled for inspection',
          actorName: 'Arthur Davies',
          actorRole: 'admin',
          timestamp: hoursAgo(9),
        },
        {
          id: 'sh-104',
          status: 'in_progress',
          label: 'Repair work in progress',
          note: 'Valve shut off; replacing corroded P-trap coupling and sealing joint.',
          actorName: 'Arthur Davies',
          actorRole: 'admin',
          timestamp: hoursAgo(3),
        },
      ],
      createdAt: hoursAgo(12),
      updatedAt: hoursAgo(3),
    },
    {
      id: 'cmp-1002',
      referenceCode: 'RIQ-2026-1042',
      studentId: studentUser.id,
      studentName: studentUser.fullName,
      studentEmail: studentUser.email,
      title: 'Corridor main switchboard buzzing and ceiling panel flickering',
      description:
        'The distribution board outside Room 212 on Floor 2 emits an intermittent electrical hum and one of the overhead LED fixtures flickers continuously after 7 PM.',
      hostelBlock: 'Hostel Block B',
      roomNumber: 'Corridor 2F',
      manualCategory: 'Electrical',
      evidence: [
        {
          id: 'ev-2',
          name: 'block_b_2f_switchboard.jpg',
          url: '/src/assets/images/evidence_electrical_panel_1797412953814.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 528900,
        },
      ],
      status: 'ai_analysed',
      priority: 'critical',
      category: 'Electrical',
      incidentId: 'inc-1002',
      aiAnalysis: {
        summary:
          'Audible buzzing at floor distribution panel combined with flickering luminaire indicates potential loose breaker terminal or failing ballast. Elevated fire-safety risk.',
        category: 'Electrical',
        subcategory: 'Distribution & Lighting',
        priority: 'critical',
        recommendedDepartment: 'Electrical & HVAC',
        recommendedActions: [
          'Perform thermal and torque check on Floor 2 main breaker',
          'Isolate faulty ceiling LED driver before night load peak',
          'Verify earthing continuity on Block B Floor 2 panel',
        ],
        approvalStatus: 'pending_review',
        analysedAt: hoursAgo(2),
      },
      statusHistory: [
        {
          id: 'sh-201',
          status: 'submitted',
          label: 'Complaint submitted',
          actorName: 'Aarav Sharma',
          actorRole: 'student',
          timestamp: hoursAgo(2.2),
        },
        {
          id: 'sh-202',
          status: 'ai_analysed',
          label: 'AI triage completed',
          note: 'Flagged as Critical · Recommended Electrical & HVAC',
          actorName: 'ResolveIQ Triage Engine',
          actorRole: 'system',
          timestamp: hoursAgo(2),
        },
      ],
      createdAt: hoursAgo(2.2),
      updatedAt: hoursAgo(2),
    },
    {
      id: 'cmp-1003',
      referenceCode: 'RIQ-2026-1035',
      studentId: studentUser.id,
      studentName: studentUser.fullName,
      studentEmail: studentUser.email,
      title: 'Broken wooden study chair backrest in Room 204',
      description:
        'The upper wooden rail on my room study chair cracked along the dowel joint and detached on the right side, making it unsafe to lean back.',
      hostelBlock: 'Hostel Block B',
      roomNumber: '204',
      manualCategory: 'Furniture',
      evidence: [
        {
          id: 'ev-3',
          name: 'study_chair_backrest.jpg',
          url: '/src/assets/images/evidence_broken_furniture_1797412953828.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 389100,
        },
      ],
      status: 'resolved',
      priority: 'medium',
      category: 'Furniture',
      assignedDepartment: 'Carpentry & Fixtures',
      incidentId: 'inc-1003',
      resolutionNotes:
        'Replaced damaged study chair with an inspected oak unit from Block B store. Old chair sent to carpentry workshop for rail reconstruction.',
      resolvedAt: daysAgo(2),
      aiAnalysis: {
        summary:
          'Structural fracture of wooden study chair backrest rail. Low safety urgency; straightforward replacement or workshop joinery repair.',
        category: 'Furniture',
        subcategory: 'Dormitory Seating',
        priority: 'medium',
        recommendedDepartment: 'Carpentry & Fixtures',
        recommendedActions: [
          'Issue replacement ergonomic/wooden chair from inventory',
          'Tag fractured chair for workshop repair',
        ],
        approvalStatus: 'approved',
        reviewedBy: 'Arthur Davies',
        reviewedAt: daysAgo(4),
        analysedAt: daysAgo(4),
      },
      statusHistory: [
        {
          id: 'sh-301',
          status: 'submitted',
          label: 'Complaint submitted',
          actorName: 'Aarav Sharma',
          actorRole: 'student',
          timestamp: daysAgo(4.2),
        },
        {
          id: 'sh-302',
          status: 'ai_analysed',
          label: 'AI triage completed',
          note: 'Classified under Furniture · Medium priority',
          actorName: 'ResolveIQ Triage Engine',
          actorRole: 'system',
          timestamp: daysAgo(4.1),
        },
        {
          id: 'sh-303',
          status: 'assigned',
          label: 'Assigned to Carpentry & Fixtures',
          note: 'Assigned to Workshop Team B',
          actorName: 'Arthur Davies',
          actorRole: 'admin',
          timestamp: daysAgo(4),
        },
        {
          id: 'sh-304',
          status: 'in_progress',
          label: 'Replacement dispatched',
          actorName: 'Arthur Davies',
          actorRole: 'admin',
          timestamp: daysAgo(3),
        },
        {
          id: 'sh-305',
          status: 'resolved',
          label: 'Incident resolved',
          note: 'Replaced damaged study chair with an inspected oak unit from Block B store.',
          actorName: 'Arthur Davies',
          actorRole: 'admin',
          timestamp: daysAgo(2),
        },
      ],
      createdAt: daysAgo(4.2),
      updatedAt: daysAgo(2),
    },
    {
      id: 'cmp-1004',
      referenceCode: 'RIQ-2026-1039',
      studentId: studentUser2.id,
      studentName: studentUser2.fullName,
      studentEmail: studentUser2.email,
      title: '5GHz Wi-Fi access point dropping packets on Block C 3rd floor',
      description:
        'Since yesterday evening, devices in Rooms 308–316 disconnect every 10 minutes with DNS timeout errors during evening study hours.',
      hostelBlock: 'Hostel Block C',
      roomNumber: '312',
      manualCategory: 'Network & Wi-Fi',
      evidence: [],
      status: 'assigned',
      priority: 'high',
      category: 'Network & Wi-Fi',
      assignedDepartment: 'IT & Campus Network',
      incidentId: 'inc-1004',
      aiAnalysis: {
        summary:
          'Recurring wireless drops affecting multiple rooms on Block C Floor 3 suggest access point channel congestion or PoE switch thermal throttling.',
        category: 'Network & Wi-Fi',
        subcategory: 'Wireless Access Point',
        priority: 'high',
        recommendedDepartment: 'IT & Campus Network',
        recommendedActions: [
          'Check AP-C3-02 uptime and PoE draw on floor switch',
          'Run packet-loss diagnostics on VLAN 34',
        ],
        approvalStatus: 'approved',
        reviewedBy: 'Arthur Davies',
        reviewedAt: hoursAgo(5),
        analysedAt: hoursAgo(6),
      },
      statusHistory: [
        {
          id: 'sh-401',
          status: 'submitted',
          label: 'Complaint submitted',
          actorName: 'Maya Krishnan',
          actorRole: 'student',
          timestamp: hoursAgo(6.5),
        },
        {
          id: 'sh-402',
          status: 'ai_analysed',
          label: 'AI triage completed',
          actorName: 'ResolveIQ Triage Engine',
          actorRole: 'system',
          timestamp: hoursAgo(6),
        },
        {
          id: 'sh-403',
          status: 'assigned',
          label: 'Assigned to IT & Campus Network',
          note: 'Network NOC ticket linked to AP-C3-02',
          actorName: 'Arthur Davies',
          actorRole: 'admin',
          timestamp: hoursAgo(5),
        },
      ],
      createdAt: hoursAgo(6.5),
      updatedAt: hoursAgo(5),
    },
    {
      id: 'cmp-1005',
      referenceCode: 'RIQ-2026-1031',
      studentId: studentUser2.id,
      studentName: studentUser2.fullName,
      studentEmail: studentUser2.email,
      title: 'North stairwell RFID access reader unresponsive',
      description:
        'Student ID cards fail to unlock the Block C North stairwell door after 10 PM; the reader LED remains red and requires manual guard override.',
      hostelBlock: 'Hostel Block C',
      roomNumber: 'North Stairwell',
      manualCategory: 'Security',
      evidence: [],
      status: 'resolved',
      priority: 'critical',
      category: 'Security',
      assignedDepartment: 'Campus Security',
      incidentId: 'inc-1005',
      resolutionNotes:
        'Re-seated loose RS-485 controller cable and updated card reader firmware. Verified access across 6 student ID badges.',
      resolvedAt: daysAgo(5),
      aiAnalysis: {
        summary:
          'Access-control reader failure on exterior hostel stairwell compromises perimeter security and egress control.',
        category: 'Security',
        subcategory: 'Access Control Hardware',
        priority: 'critical',
        recommendedDepartment: 'Campus Security',
        recommendedActions: [
          'Assign temporary night patrol check on North Stairwell',
          'Inspect RFID controller relay and power supply',
        ],
        approvalStatus: 'approved',
        reviewedBy: 'Arthur Davies',
        reviewedAt: daysAgo(6),
        analysedAt: daysAgo(6.2),
      },
      statusHistory: [
        {
          id: 'sh-501',
          status: 'submitted',
          label: 'Complaint submitted',
          actorName: 'Maya Krishnan',
          actorRole: 'student',
          timestamp: daysAgo(6.3),
        },
        {
          id: 'sh-502',
          status: 'ai_analysed',
          label: 'AI triage completed',
          actorName: 'ResolveIQ Triage Engine',
          actorRole: 'system',
          timestamp: daysAgo(6.2),
        },
        {
          id: 'sh-503',
          status: 'assigned',
          label: 'Assigned to Campus Security',
          actorName: 'Arthur Davies',
          actorRole: 'admin',
          timestamp: daysAgo(6),
        },
        {
          id: 'sh-504',
          status: 'in_progress',
          label: 'Controller inspection started',
          actorName: 'Arthur Davies',
          actorRole: 'admin',
          timestamp: daysAgo(5.4),
        },
        {
          id: 'sh-505',
          status: 'resolved',
          label: 'Incident resolved',
          note: 'Re-seated controller cable and verified student badge access.',
          actorName: 'Arthur Davies',
          actorRole: 'admin',
          timestamp: daysAgo(5),
        },
      ],
      createdAt: daysAgo(6.3),
      updatedAt: daysAgo(5),
    },
    {
      id: 'cmp-1006',
      referenceCode: 'RIQ-2026-1028',
      studentId: studentUser.id,
      studentName: studentUser.fullName,
      studentEmail: studentUser.email,
      title: 'Common washroom exhaust fan clogged and noisy',
      description:
        'The exhaust fan in Block B Wing 2 common washroom has heavy dust buildup and vibrates loudly whenever the lights are switched on.',
      hostelBlock: 'Hostel Block B',
      roomNumber: 'Wing 2 Bath',
      manualCategory: 'Housekeeping',
      evidence: [],
      status: 'resolved',
      priority: 'low',
      category: 'Housekeeping',
      assignedDepartment: 'Housekeeping Services',
      incidentId: 'inc-1006',
      resolutionNotes:
        'Cleaned louver grille and fan blades; lubricated motor housing. Ventilation airflow restored.',
      resolvedAt: daysAgo(8),
      aiAnalysis: {
        summary:
          'Ventilation exhaust fan accumulation causing acoustic vibration and reduced air extraction.',
        category: 'Housekeeping',
        subcategory: 'Washroom Ventilation',
        priority: 'low',
        recommendedDepartment: 'Housekeeping Services',
        recommendedActions: ['Deep-clean fan housing and intake louver'],
        approvalStatus: 'approved',
        reviewedBy: 'Arthur Davies',
        reviewedAt: daysAgo(9),
        analysedAt: daysAgo(9.2),
      },
      statusHistory: [
        {
          id: 'sh-601',
          status: 'submitted',
          label: 'Complaint submitted',
          actorName: 'Aarav Sharma',
          actorRole: 'student',
          timestamp: daysAgo(9.5),
        },
        {
          id: 'sh-602',
          status: 'ai_analysed',
          label: 'AI triage completed',
          actorName: 'ResolveIQ Triage Engine',
          actorRole: 'system',
          timestamp: daysAgo(9.2),
        },
        {
          id: 'sh-603',
          status: 'assigned',
          label: 'Assigned to Housekeeping Services',
          actorName: 'Arthur Davies',
          actorRole: 'admin',
          timestamp: daysAgo(9),
        },
        {
          id: 'sh-604',
          status: 'resolved',
          label: 'Incident resolved',
          note: 'Cleaned louver grille and fan blades.',
          actorName: 'Arthur Davies',
          actorRole: 'admin',
          timestamp: daysAgo(8),
        },
      ],
      createdAt: daysAgo(9.5),
      updatedAt: daysAgo(8),
    },
  ];

  const incidents: Incident[] = complaints.map((c) => ({
    id: c.incidentId!,
    referenceCode: c.referenceCode,
    complaintId: c.id,
    complaint: c,
    status: c.status,
    priority: c.priority || 'medium',
    category: c.category || 'Maintenance',
    assignedDepartment: c.assignedDepartment,
    assigneeName:
      c.assignedDepartment === 'Maintenance Department'
        ? 'Ramesh Nair'
        : c.assignedDepartment === 'IT & Campus Network'
          ? 'Priya Menon'
          : c.assignedDepartment === 'Carpentry & Fixtures'
            ? 'Workshop Team B'
            : c.assignedDepartment === 'Campus Security'
              ? 'Officer K. Verma'
              : c.assignedDepartment === 'Housekeeping Services'
                ? 'Sanitation Crew 2'
                : undefined,
    aiAnalysis: c.aiAnalysis,
    resolutionNotes: c.resolutionNotes,
    resolvedAt: c.resolvedAt,
    statusHistory: c.statusHistory,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }));

  const assignments: Assignment[] = incidents
    .filter((i) => i.assignedDepartment)
    .map((i, idx) => ({
      id: `asg-${100 + idx}`,
      incidentId: i.id,
      complaintId: i.complaintId,
      referenceCode: i.referenceCode,
      complaintTitle: i.complaint.title,
      hostelBlock: i.complaint.hostelBlock,
      roomNumber: i.complaint.roomNumber,
      priority: i.priority,
      department: i.assignedDepartment!,
      assigneeName: i.assigneeName,
      assignedBy: 'Arthur Davies',
      assignedAt:
        i.statusHistory.find((s) => s.status === 'assigned')?.timestamp || i.updatedAt,
      status:
        i.status === 'resolved'
          ? 'completed'
          : i.status === 'in_progress'
            ? 'in_progress'
            : 'assigned',
      notes: i.statusHistory.find((s) => s.status === 'assigned')?.note,
    }));

  return {
    users: [studentUser, studentUser2, adminUser],
    complaints,
    incidents,
    assignments,
  };
}

function loadDb(): MockDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as MockDatabase;
    }
  } catch {
    // Fallback to clean seed
  }
  const initial = createInitialDatabase();
  saveDb(initial);
  return initial;
}

function saveDb(db: MockDatabase): void {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore quota errors
  }
}

function sanitizeUser(user: StoredUser): User {
  const { password: _password, ...safe } = user;
  return safe;
}

function analyseComplaintText(
  title: string,
  description: string,
  manualCategory?: ComplaintCategory
): AIAnalysis {
  const text = `${title} ${description}`.toLowerCase();

  let category: ComplaintCategory = manualCategory || 'Maintenance';
  let subcategory = 'General Facility Request';
  let recommendedDepartment: DepartmentName = 'Maintenance Department';
  let recommendedActions: string[] = [
    'Schedule on-site inspection by hostel maintenance crew',
    'Document room condition and log spare parts required',
  ];

  if (
    /water|leak|pipe|sink|drain|tap|plumb|toilet|flush|seepage|flood/.test(text) ||
    manualCategory === 'Plumbing'
  ) {
    category = 'Plumbing';
    subcategory = 'Water Supply & Drainage';
    recommendedDepartment = 'Maintenance Department';
    recommendedActions = [
      'Isolate local water shutoff valve to stop active leakage',
      'Inspect pipe joints, P-trap seals, and nearby floor drain',
      'Check adjacent rooms for moisture seepage',
    ];
  } else if (
    /electric|spark|wire|switch|socket|power|light|fan|ac|short|breaker|shock/.test(text) ||
    manualCategory === 'Electrical'
  ) {
    category = 'Electrical';
    subcategory = 'Wiring & Fixtures';
    recommendedDepartment = 'Electrical & HVAC';
    recommendedActions = [
      'Isolate affected MCB circuit before physical inspection',
      'Test socket polarity, earthing continuity, and load draw',
      'Replace faulty switch module or ballast assembly',
    ];
  } else if (
    /wifi|wi-fi|internet|router|network|ethernet|lan|signal|disconnect|dns/.test(text) ||
    manualCategory === 'Network & Wi-Fi'
  ) {
    category = 'Network & Wi-Fi';
    subcategory = 'Campus Wireless & LAN';
    recommendedDepartment = 'IT & Campus Network';
    recommendedActions = [
      'Verify floor access point telemetry and PoE switch port status',
      'Check DHCP lease pool and RF channel interference',
    ];
  } else if (
    /chair|desk|bed|table|cupboard|wardrobe|hinge|shelf|furniture|mattress/.test(text) ||
    manualCategory === 'Furniture'
  ) {
    category = 'Furniture';
    subcategory = 'Room Fixtures & Carpentry';
    recommendedDepartment = 'Carpentry & Fixtures';
    recommendedActions = [
      'Inspect structural joinery for repair vs. unit replacement',
      'Dispatch carpenter with standard hostel hardware kit',
    ];
  } else if (
    /clean|dirty|trash|garbage|smell|pest|sanit|hygiene|washroom|mold/.test(text) ||
    manualCategory === 'Housekeeping'
  ) {
    category = 'Housekeeping';
    subcategory = 'Sanitation & Upkeep';
    recommendedDepartment = 'Housekeeping Services';
    recommendedActions = [
      'Assign wing sanitation team for deep cleaning cycle',
      'Verify ventilation and waste bin turnaround schedule',
    ];
  } else if (
    /lock|door|key|security|rfid|camera|cctv|gate|alarm|unauthorized|safety/.test(text) ||
    manualCategory === 'Security'
  ) {
    category = 'Security';
    subcategory = 'Access Control & Safety';
    recommendedDepartment = 'Campus Security';
    recommendedActions = [
      'Verify access control logs and physical latch integrity',
      'Station interim security check until hardware is serviced',
    ];
  }

  let priority: PriorityLevel = 'medium';
  if (/spark|shock|fire|smoke|flood|burst|lock|unsafe|emergency|critical|short circuit/.test(text)) {
    priority = 'critical';
  } else if (/leak|no power|outage|broken|disconnect|drip|hazard|unusable|overflow/.test(text)) {
    priority = 'high';
  } else if (/noise|dust|minor|loose|paint|scuff/.test(text)) {
    priority = 'low';
  }

  return {
    summary: `Reported ${category.toLowerCase()} issue: "${title.trim()}". Preliminary assessment indicates ${priority} urgency requiring ${recommendedDepartment} review.`,
    category,
    subcategory,
    priority,
    recommendedDepartment,
    recommendedActions,
    approvalStatus: 'pending_review',
    analysedAt: new Date().toISOString(),
  };
}

function getCurrentUserFromToken(token?: string | null): StoredUser | null {
  if (!token) return null;
  const db = loadDb();
  const userId = token.replace('mock-jwt-', '');
  return db.users.find((u) => u.id === userId) || null;
}

export const mockService = {
  resetDemoData(): void {
    const fresh = createInitialDatabase();
    saveDb(fresh);
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    await delay(420);
    const db = loadDb();
    const email = payload.email.trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || user.password !== payload.password) {
      throw new Error('Invalid email or password. Please verify your credentials.');
    }
    return {
      token: `mock-jwt-${user.id}`,
      user: sanitizeUser(user),
    };
  },

  async register(payload: RegisterPayload): Promise<AuthResponse> {
    await delay(480);
    const db = loadDb();
    const email = payload.email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error('An account with this university email already exists.');
    }
    const newUser: StoredUser = {
      id: `usr-${Date.now()}`,
      fullName: payload.fullName.trim(),
      email,
      password: payload.password,
      role: payload.role,
      hostelBlock: payload.hostelBlock || (payload.role === 'student' ? 'Hostel Block A' : undefined),
      roomNumber: payload.roomNumber || (payload.role === 'student' ? '101' : undefined),
      department:
        payload.role === 'admin' ? 'Hostel Operations & Maintenance' : undefined,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    saveDb(db);
    return {
      token: `mock-jwt-${newUser.id}`,
      user: sanitizeUser(newUser),
    };
  },

  async getMe(token?: string | null): Promise<User> {
    await delay(180);
    const user = getCurrentUserFromToken(token);
    if (!user) {
      throw new Error('Session expired. Please sign in again.');
    }
    return sanitizeUser(user);
  },

  async getComplaints(token?: string | null): Promise<Complaint[]> {
    await delay(260);
    const db = loadDb();
    const user = getCurrentUserFromToken(token);
    if (!user) throw new Error('Unauthorized');
    const items =
      user.role === 'admin'
        ? db.complaints
        : db.complaints.filter((c) => c.studentId === user.id);
    return [...items].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async getComplaintById(id: string, token?: string | null): Promise<Complaint> {
    await delay(220);
    const db = loadDb();
    const user = getCurrentUserFromToken(token);
    if (!user) throw new Error('Unauthorized');
    const found = db.complaints.find((c) => c.id === id);
    if (!found) throw new Error('Complaint record not found.');
    if (user.role !== 'admin' && found.studentId !== user.id) {
      throw new Error('You do not have permission to view this complaint.');
    }
    return found;
  },

  async createComplaint(
    payload: CreateComplaintPayload,
    token?: string | null
  ): Promise<Complaint> {
    await delay(850);
    const db = loadDb();
    const user = getCurrentUserFromToken(token);
    if (!user) throw new Error('Please sign in to submit a complaint.');

    const now = new Date().toISOString();
    const seq = 1043 + db.complaints.length;
    const complaintId = `cmp-${Date.now()}`;
    const incidentId = `inc-${Date.now()}`;
    const referenceCode = `RIQ-2026-${seq}`;

    const aiAnalysis = analyseComplaintText(
      payload.title,
      payload.description,
      payload.manualCategory
    );

    const statusHistory: StatusHistory[] = [
      {
        id: `sh-${Date.now()}-1`,
        status: 'submitted',
        label: 'Complaint submitted',
        actorName: user.fullName,
        actorRole: user.role,
        timestamp: now,
      },
      {
        id: `sh-${Date.now()}-2`,
        status: 'ai_analysed',
        label: 'AI triage completed',
        note: `Identified ${aiAnalysis.category} · ${aiAnalysis.priority} priority · Recommended ${aiAnalysis.recommendedDepartment}`,
        actorName: 'ResolveIQ Triage Engine',
        actorRole: 'system',
        timestamp: new Date(Date.now() + 800).toISOString(),
      },
    ];

    const newComplaint: Complaint = {
      id: complaintId,
      referenceCode,
      studentId: user.id,
      studentName: user.fullName,
      studentEmail: user.email,
      title: payload.title.trim(),
      description: payload.description.trim(),
      hostelBlock: payload.hostelBlock,
      roomNumber: payload.roomNumber.trim(),
      manualCategory: payload.manualCategory,
      evidence: payload.evidence || [],
      status: 'ai_analysed',
      priority: aiAnalysis.priority,
      category: aiAnalysis.category,
      aiAnalysis,
      incidentId,
      statusHistory,
      createdAt: now,
      updatedAt: now,
    };

    const newIncident: Incident = {
      id: incidentId,
      referenceCode,
      complaintId,
      complaint: newComplaint,
      status: 'ai_analysed',
      priority: aiAnalysis.priority,
      category: aiAnalysis.category,
      aiAnalysis,
      statusHistory,
      createdAt: now,
      updatedAt: now,
    };

    db.complaints.unshift(newComplaint);
    db.incidents.unshift(newIncident);
    saveDb(db);
    return newComplaint;
  },

  async getIncidents(token?: string | null): Promise<Incident[]> {
    await delay(260);
    const db = loadDb();
    const user = getCurrentUserFromToken(token);
    if (!user || user.role !== 'admin') {
      throw new Error('Administrator access required.');
    }
    return [...db.incidents].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async getIncidentById(id: string, token?: string | null): Promise<Incident> {
    await delay(220);
    const db = loadDb();
    const user = getCurrentUserFromToken(token);
    if (!user || user.role !== 'admin') {
      throw new Error('Administrator access required.');
    }
    const found = db.incidents.find((i) => i.id === id);
    if (!found) throw new Error('Incident not found.');
    return found;
  },

  async createIncident(
    payload: CreateIncidentPayload,
    token?: string | null
  ): Promise<Incident> {
    await delay(300);
    const db = loadDb();
    const user = getCurrentUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Administrator access required.');

    const complaint = db.complaints.find((c) => c.id === payload.complaintId);
    if (!complaint) throw new Error('Source complaint not found.');

    const existing = db.incidents.find((i) => i.complaintId === complaint.id);
    if (existing) return existing;

    const now = new Date().toISOString();
    const incident: Incident = {
      id: `inc-${Date.now()}`,
      referenceCode: complaint.referenceCode,
      complaintId: complaint.id,
      complaint,
      status: payload.assignedDepartment ? 'assigned' : complaint.status,
      priority: payload.priority || complaint.priority || 'medium',
      category: complaint.category || 'Maintenance',
      assignedDepartment: payload.assignedDepartment,
      aiAnalysis: complaint.aiAnalysis,
      statusHistory: complaint.statusHistory,
      createdAt: now,
      updatedAt: now,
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
    await delay(340);
    const db = loadDb();
    const user = getCurrentUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Administrator access required.');

    const idx = db.incidents.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error('Incident not found.');

    const incident = db.incidents[idx];
    const now = new Date().toISOString();

    const updatedAi = incident.aiAnalysis
      ? {
          ...incident.aiAnalysis,
          approvalStatus: payload.approvalStatus || incident.aiAnalysis.approvalStatus,
          reviewedBy: payload.approvalStatus ? user.fullName : incident.aiAnalysis.reviewedBy,
          reviewedAt: payload.approvalStatus ? now : incident.aiAnalysis.reviewedAt,
        }
      : undefined;

    const statusLabels: Record<IncidentStatus, string> = {
      submitted: 'Complaint submitted',
      ai_analysed: 'AI triage reviewed',
      assigned: 'Department assigned',
      in_progress: 'Work in progress',
      resolved: 'Incident resolved',
      rejected: 'Closed / Rejected',
    };

    const nextHistoryEntry: StatusHistory = {
      id: `sh-${Date.now()}`,
      status: payload.status,
      label: payload.approvalStatus
        ? `AI recommendation ${payload.approvalStatus}`
        : statusLabels[payload.status],
      note: payload.resolutionNotes || payload.note,
      actorName: user.fullName,
      actorRole: 'admin',
      timestamp: now,
    };

    const updatedHistory = [...incident.statusHistory, nextHistoryEntry];
    const resolvedAt = payload.status === 'resolved' ? now : incident.resolvedAt;
    const resolutionNotes = payload.resolutionNotes || incident.resolutionNotes;

    const updatedIncident: Incident = {
      ...incident,
      status: payload.status,
      aiAnalysis: updatedAi,
      resolutionNotes,
      resolvedAt,
      statusHistory: updatedHistory,
      updatedAt: now,
    };

    // Sync complaint record
    const cIdx = db.complaints.findIndex((c) => c.id === incident.complaintId);
    if (cIdx !== -1) {
      db.complaints[cIdx] = {
        ...db.complaints[cIdx],
        status: payload.status,
        aiAnalysis: updatedAi,
        resolutionNotes,
        resolvedAt,
        statusHistory: updatedHistory,
        updatedAt: now,
      };
      updatedIncident.complaint = db.complaints[cIdx];
    }

    // Sync assignment record if exists
    const aIdx = db.assignments.findIndex((a) => a.incidentId === id);
    if (aIdx !== -1) {
      db.assignments[aIdx] = {
        ...db.assignments[aIdx],
        status:
          payload.status === 'resolved'
            ? 'completed'
            : payload.status === 'in_progress'
              ? 'in_progress'
              : db.assignments[aIdx].status,
      };
    }

    db.incidents[idx] = updatedIncident;
    saveDb(db);
    return updatedIncident;
  },

  async getAssignments(token?: string | null): Promise<Assignment[]> {
    await delay(240);
    const db = loadDb();
    const user = getCurrentUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Administrator access required.');
    return [...db.assignments].sort(
      (a, b) => new Date(b.assignedAt).getTime() - new Date(a.assignedAt).getTime()
    );
  },

  async createAssignment(
    payload: CreateAssignmentPayload,
    token?: string | null
  ): Promise<Assignment> {
    await delay(360);
    const db = loadDb();
    const user = getCurrentUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Administrator access required.');

    const incIdx = db.incidents.findIndex((i) => i.id === payload.incidentId);
    if (incIdx === -1) throw new Error('Incident not found.');

    const incident = db.incidents[incIdx];
    const now = new Date().toISOString();

    const historyEntry: StatusHistory = {
      id: `sh-${Date.now()}`,
      status: 'assigned',
      label: `Assigned to ${payload.department}`,
      note: payload.assigneeName
        ? `Lead technician: ${payload.assigneeName}${payload.notes ? ` — ${payload.notes}` : ''}`
        : payload.notes,
      actorName: user.fullName,
      actorRole: 'admin',
      timestamp: now,
    };

    const nextHistory = [...incident.statusHistory, historyEntry];
    const nextAi = incident.aiAnalysis
      ? {
          ...incident.aiAnalysis,
          approvalStatus: 'approved' as const,
          reviewedBy: user.fullName,
          reviewedAt: now,
        }
      : undefined;

    const nextStatus: IncidentStatus =
      incident.status === 'submitted' || incident.status === 'ai_analysed'
        ? 'assigned'
        : incident.status;

    const updatedIncident: Incident = {
      ...incident,
      status: nextStatus,
      assignedDepartment: payload.department,
      assigneeName: payload.assigneeName,
      aiAnalysis: nextAi,
      statusHistory: nextHistory,
      updatedAt: now,
    };

    const cIdx = db.complaints.findIndex((c) => c.id === incident.complaintId);
    if (cIdx !== -1) {
      db.complaints[cIdx] = {
        ...db.complaints[cIdx],
        status: nextStatus,
        assignedDepartment: payload.department,
        aiAnalysis: nextAi,
        statusHistory: nextHistory,
        updatedAt: now,
      };
      updatedIncident.complaint = db.complaints[cIdx];
    }

    db.incidents[incIdx] = updatedIncident;

    const existingAsgIdx = db.assignments.findIndex((a) => a.incidentId === incident.id);
    const assignment: Assignment = {
      id: existingAsgIdx !== -1 ? db.assignments[existingAsgIdx].id : `asg-${Date.now()}`,
      incidentId: incident.id,
      complaintId: incident.complaintId,
      referenceCode: incident.referenceCode,
      complaintTitle: incident.complaint.title,
      hostelBlock: incident.complaint.hostelBlock,
      roomNumber: incident.complaint.roomNumber,
      priority: incident.priority,
      department: payload.department,
      assigneeName: payload.assigneeName,
      assignedBy: user.fullName,
      assignedAt: now,
      status: nextStatus === 'in_progress' ? 'in_progress' : nextStatus === 'resolved' ? 'completed' : 'assigned',
      notes: payload.notes,
    };

    if (existingAsgIdx !== -1) {
      db.assignments[existingAsgIdx] = assignment;
    } else {
      db.assignments.unshift(assignment);
    }

    saveDb(db);
    return assignment;
  },

  async updateAssignment(
    id: string,
    payload: UpdateAssignmentPayload,
    token?: string | null
  ): Promise<Assignment> {
    await delay(280);
    const db = loadDb();
    const user = getCurrentUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Administrator access required.');

    const idx = db.assignments.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Assignment not found.');

    const updated: Assignment = {
      ...db.assignments[idx],
      ...payload,
    };
    db.assignments[idx] = updated;

    const incIdx = db.incidents.findIndex((i) => i.id === updated.incidentId);
    if (incIdx !== -1) {
      db.incidents[incIdx] = {
        ...db.incidents[incIdx],
        assignedDepartment: updated.department,
        assigneeName: updated.assigneeName,
        updatedAt: new Date().toISOString(),
      };
      const cIdx = db.complaints.findIndex((c) => c.id === updated.complaintId);
      if (cIdx !== -1) {
        db.complaints[cIdx].assignedDepartment = updated.department;
      }
    }

    saveDb(db);
    return updated;
  },

  async getAnalyticsOverview(token?: string | null): Promise<AnalyticsOverview> {
    await delay(240);
    const db = loadDb();
    const user = getCurrentUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Administrator access required.');

    const incidents = db.incidents;
    const resolved = incidents.filter((i) => i.status === 'resolved');
    const open = incidents.filter((i) => i.status !== 'resolved' && i.status !== 'rejected');
    const critical = open.filter((i) => i.priority === 'critical');
    const pending = incidents.filter(
      (i) => i.status === 'submitted' || i.status === 'ai_analysed'
    );
    const inProgress = incidents.filter(
      (i) => i.status === 'assigned' || i.status === 'in_progress'
    );

    // Compute average resolution time strictly from actual resolved records
    let avgHours: number | undefined;
    const durations = resolved
      .filter((i) => i.resolvedAt && i.createdAt)
      .map(
        (i) =>
          (new Date(i.resolvedAt!).getTime() - new Date(i.createdAt).getTime()) /
          (1000 * 3600)
      )
      .filter((h) => h > 0);
    if (durations.length > 0) {
      avgHours = Number(
        (durations.reduce((acc, v) => acc + v, 0) / durations.length).toFixed(1)
      );
    }

    const priorities: PriorityLevel[] = ['critical', 'high', 'medium', 'low'];
    const priorityLabels: Record<PriorityLevel, string> = {
      critical: 'Critical',
      high: 'High',
      medium: 'Medium',
      low: 'Low',
    };

    const priorityDistribution = priorities.map((p) => ({
      priority: p,
      label: priorityLabels[p],
      count: incidents.filter((i) => i.priority === p).length,
    }));

    const categoryMap = new Map<string, number>();
    for (const inc of incidents) {
      categoryMap.set(inc.category, (categoryMap.get(inc.category) || 0) + 1);
    }
    const categoryDistribution = Array.from(categoryMap.entries()).map(([category, count]) => ({
      category,
      count,
    }));

    const statusCounts: Array<{ status: string; count: number }> = [
      { status: 'Pending Triage', count: pending.length },
      { status: 'Assigned / Active', count: inProgress.length },
      { status: 'Resolved', count: resolved.length },
    ];

    return {
      totalComplaints: db.complaints.length,
      openIncidents: open.length,
      criticalIncidents: critical.length,
      resolvedIncidents: resolved.length,
      pendingIncidents: pending.length,
      inProgressIncidents: inProgress.length,
      averageResolutionHours: avgHours,
      priorityDistribution,
      categoryDistribution,
      statusDistribution: statusCounts,
    };
  },

  async getDepartmentAnalytics(token?: string | null): Promise<DepartmentAnalytics[]> {
    await delay(240);
    const db = loadDb();
    const user = getCurrentUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Administrator access required.');

    const departments: DepartmentName[] = [
      'Maintenance Department',
      'Electrical & HVAC',
      'IT & Campus Network',
      'Carpentry & Fixtures',
      'Housekeeping Services',
      'Campus Security',
    ];

    return departments.map((department) => {
      const deptIncidents = db.incidents.filter(
        (i) => i.assignedDepartment === department
      );
      const assignedCount = deptIncidents.filter((i) => i.status === 'assigned').length;
      const inProgressCount = deptIncidents.filter((i) => i.status === 'in_progress').length;
      const resolvedList = deptIncidents.filter((i) => i.status === 'resolved');
      const durations = resolvedList
        .filter((i) => i.resolvedAt)
        .map(
          (i) =>
            (new Date(i.resolvedAt!).getTime() - new Date(i.createdAt).getTime()) /
            (1000 * 3600)
        )
        .filter((h) => h > 0);
      const avgResolutionHours =
        durations.length > 0
          ? Number((durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(1))
          : undefined;

      return {
        department,
        assignedCount,
        inProgressCount,
        resolvedCount: resolvedList.length,
        avgResolutionHours,
      };
    });
  },

  async getTrends(token?: string | null): Promise<TrendPoint[]> {
    await delay(240);
    const db = loadDb();
    const user = getCurrentUserFromToken(token);
    if (!user || user.role !== 'admin') throw new Error('Administrator access required.');

    // Build honest daily buckets over the last 10 days from actual records in db
    const buckets: TrendPoint[] = [];
    for (let offset = 9; offset >= 0; offset--) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const dayKey = d.toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
      }).format(d);

      const submitted = db.incidents.filter(
        (i) => i.createdAt.slice(0, 10) === dayKey
      ).length;
      const resolved = db.incidents.filter(
        (i) => i.resolvedAt && i.resolvedAt.slice(0, 10) === dayKey
      ).length;
      const critical = db.incidents.filter(
        (i) => i.createdAt.slice(0, 10) === dayKey && i.priority === 'critical'
      ).length;

      buckets.push({
        period: label,
        submitted,
        resolved,
        critical,
      });
    }
    return buckets;
  },
};
