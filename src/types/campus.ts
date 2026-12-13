export type UserRole = 'admin' | 'lecturer' | 'student';
export type ClassSection = 'Class A' | 'Class B';

export interface CampusUser {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  department: string;
  departments?: string[];
  section?: ClassSection;
  semester?: string;
  usn?: string;
  subjects?: string[];
  designation?: string;
  active: boolean;
}

export interface CampusEvent {
  id: string;
  title: string;
  category: string;
  date: string;
  time: string;
  venue: string;
  description: string;
  posterUrl?: string;
  links?: { label: string; url: string }[];
  createdAt: string;
}

export interface TimetableVersion {
  id: string;
  version: string;
  branch: string;
  semester?: string;
  section: ClassSection | 'Both';
  effectiveFrom: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  isActive: boolean;
  uploadedBy: string;
  uploadedAt: string;
}

export interface TimetableSlot {
  id: string;
  branch: string;
  semester: string;
  section: ClassSection;
  day: string;
  period: string;
  subject: string;
  lecturerId: string;
  lecturerName: string;
  roomId: string;
  roomName: string;
  status: 'scheduled' | 'rescheduled';
  rescheduleNote?: string;
}

export interface CampusNotice {
  id: string;
  title: string;
  content: string;
  priority: 'High' | 'Normal';
  audience: string;
  createdAt: string;
  author: string;
}

export interface AcademicResource {
  id: string;
  title: string;
  type: 'Syllabus' | 'Notes' | 'Question Bank';
  branch: string;
  semester: string;
  subjectCode: string;
  fileName: string;
  fileUrl: string;
  uploadedAt: string;
}

export interface ExamSeat {
  id: string;
  usn: string;
  studentName: string;
  branch: string;
  semester: string;
  section?: ClassSection;
  subject: string;
  examDate: string;
  session: string;
  hall: string;
  seatNumber: string;
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  isbn: string;
  department: string;
  shelf: string;
  totalCopies: number;
  availableCopies: number;
}

export interface Complaint {
  id: string;
  studentId: string;
  studentName: string;
  usn: string;
  category: string;
  subject: string;
  description: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  adminRemark?: string;
  createdAt: string;
}

export interface CampusNotification {
  id: string;
  title: string;
  message: string;
  targetRole: 'all' | UserRole;
  type: string;
  readBy: string[];
  createdAt: string;
}

export interface LecturerAvailability {
  id: string;
  lecturerId: string;
  lecturerName: string;
  day: string;
  periods: string[];
  date: string;
  branches: string[];
  reason: string;
  status: 'Pending AI Review' | 'Processed' | 'Approved';
  createdAt: string;
}

export interface RescheduleProposal {
  id: string;
  requestId: string;
  originalSlot: TimetableSlot;
  originalSlotId: string;
  strategy: 'substitute_lecturer' | 'reschedule_slot';
  newDay: string;
  newPeriod: string;
  newLecturerId: string;
  newLecturerName: string;
  newRoomId: string;
  newRoomName: string;
  reasoning: string;
  conflictFree: boolean;
  approvalStatus: 'Pending Approval' | 'Approved' | 'Rejected';
}

export type ResourceSimStatus = 'Operational' | 'Backup Power' | 'Degraded' | 'Offline';

export interface CampusResource {
  id: string;
  name: string;
  type: string;
  buildingId: string;
  capacity: number;
  unit: string;
  status: string;
  dependsOn: string[];
  loadKw: number;
  simStatus?: ResourceSimStatus;
  impactReason?: string;
}

export interface SimulationSnapshot {
  id: string;
  name: string;
  faultedIds: string[];
  upsActive: boolean;
  facultyUnavailableCount: number;
  summary: {
    totalResources: number;
    operational: number;
    backupPower: number;
    degraded: number;
    offline: number;
    affectedClassesCount: number;
    capacityLossPct: number;
  };
  createdAt: string;
}

export interface CampusDatabase {
  users: CampusUser[];
  events: CampusEvent[];
  timetableVersions: TimetableVersion[];
  timetables: TimetableSlot[];
  notices: CampusNotice[];
  academicResources: AcademicResource[];
  examSeats: ExamSeat[];
  libraryBooks: LibraryBook[];
  complaints: Complaint[];
  notifications: CampusNotification[];
  lecturerAvailability: LecturerAvailability[];
  rescheduledClasses: RescheduleProposal[];
  campusResources: CampusResource[];
  simulations: SimulationSnapshot[];
}

export type CampusBuildingId =
  | 'admin_block'
  | 'cse_block'
  | 'mech_block'
  | 'civil_block'
  | 'library'
  | 'auditorium'
  | 'playground';

export interface CampusBuildingInfo {
  id: CampusBuildingId;
  label: string;
  shortLabel: string;
  category: string;
  zone: string;
  branches: string[];
  floors: string[];
  directionsFromGate: string;
  position: [number, number, number];
  cameraOffset: [number, number, number];
  accentHex: string;
}
