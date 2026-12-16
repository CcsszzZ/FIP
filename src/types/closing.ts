export enum TaskStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
}

export enum FipModule {
  SBL = 'SBL',
  AR = 'AR',
  AP = 'AP',
  IC = 'IC',
  VA = 'VA',
  DCM = 'DCM',
  INV = 'INV',
}

export type ClosingDayPhase = 'D-1' | 'D1' | 'D2';

export type WorkdayOption = 'D-1 (工作日)' | 'D-1 (自然日)' | 'D1' | 'D2';

export interface ClosingDateMapping {
  'D-1 (工作日)': string;
  'D-1 (自然日)': string;
  D1: string;
  D2: string;
}

export interface Operator {
  id: string;
  name: string;
  role: string;
  department: string;
  initials: string;
}

export interface SubCheckItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface ExecutionHistoryEntry {
  id: string;
  action: 'STARTED' | 'COMPLETED' | 'REOPENED' | 'UPDATED_NOTE';
  operatorName: string;
  operatorRole: string;
  timestamp: string;
  note?: string;
}

export interface TaskAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  uploadedBy: string;
  uploadedAt: string;
  dataUrl?: string;
}

export type AutoTaskHealthStatus = '正常' | '异常';

export type ClosingEntityFormat =
  | 'ALL'
  | 'Community Store'
  | "Sam's"
  | 'Hyper';

export interface ClosingTask {
  id: string; // Parent: 'T-01' ... 'T-20'; Child: 'sc-...' or 'sub-...'
  taskCode?: string; // Independently configurable task code (no system cascading)
  businessFormat?: ClosingEntityFormat; // 业态：ALL / Community Store / Sam's / Hyper
  parentId?: string | null; // Null/undefined for top-level task; parent task id for child task
  seq: number; // Parent sequence (1..20) or child sequence within parent (1..N)
  workdayLabel: string;
  phase: ClosingDayPhase;
  cutoffTime: string;
  system: string;
  module: FipModule;
  moduleName: string;
  title: string;
  description: string;
  checkpoint: string;
  dependencyIds: string[];
  dependencyLabel: string;
  estimatedDuration: string;
  checkTools: string;
  requiresLeadCheck: 'Y' | 'N';
  operationMode: string;
  executorScript?: string;
  autoStatus?: AutoTaskHealthStatus | null;
  reportResult?: string | null;
  reportUrl?: string | null;
  hardControl: string;
  sopCode?: string;
  sopName?: string;
  wmTeam: string;
  wmOwner: string;
  status: TaskStatus;
  executedBy: string | null;
  executedByRole: string | null;
  executedAt: string | null;
  startedBy: string | null;
  startedAt: string | null;
  remark: string;
  subChecks: SubCheckItem[];
  history: ExecutionHistoryEntry[];
  attachments?: TaskAttachment[];
}

export type BusinessFormatId = 'COMMUNITY_STORE' | 'SAMS' | 'HYPER';

export interface BusinessFormatOption {
  id: BusinessFormatId;
  label: string;
}

export interface ClosingPeriodData {
  periodId: string;
  periodLabel: string;
  isArchived: boolean;
  selectedFormat?: BusinessFormatId;
  dateMapping: ClosingDateMapping;
  tasksByFormat: Record<BusinessFormatId, ClosingTask[]>;
}
