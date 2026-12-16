import {
  BusinessFormatId,
  BusinessFormatOption,
  ClosingEntityFormat,
  ClosingPeriodData,
  ClosingTask,
  FipModule,
  Operator,
  TaskStatus,
} from '../types/closing';
import { getDefaultDateMappingForPeriod } from '../utils/dateMapping';
import { computeDefaultTaskCodeMap, formatTaskMode } from '../utils/taskCodes';

export const CLOSING_ROLES = ['月结管理员A', '月结管理员B'] as const;

export const ENTITY_FORMAT_OPTIONS: ClosingEntityFormat[] = [
  'ALL',
  'Community Store',
  "Sam's",
  'Hyper',
];

export function normalizeClosingRole(ownerOrRole: string): string {
  if (ownerOrRole === '月结管理员A' || ownerOrRole === '月结管理员B') {
    return ownerOrRole;
  }
  if (
    ownerOrRole === 'Ada Dai' ||
    ownerOrRole.includes('Ada Dai') ||
    ownerOrRole.includes('System Maintenance')
  ) {
    return '月结管理员A';
  }
  return '月结管理员B';
}

export const BUSINESS_FORMATS: BusinessFormatOption[] = [
  { id: 'COMMUNITY_STORE', label: '月结' },
  { id: 'SAMS', label: '季结' },
  { id: 'HYPER', label: '年结' },
];

export const OPERATORS: Operator[] = [
  {
    id: 'op-1',
    name: 'Catherine Chen',
    role: 'BR-Tech-生产运维',
    department: 'Tech 生产运维',
    initials: 'CC',
  },
  {
    id: 'op-2',
    name: 'Ada Dai',
    role: 'GBS-System Maintenance',
    department: 'GBS系统运维组',
    initials: 'AD',
  },
  {
    id: 'op-3',
    name: 'Lydia Lv',
    role: 'Tech 运维跟进',
    department: 'Tech 供应链组',
    initials: 'LL',
  },
  {
    id: 'op-4',
    name: 'Sakina Wu',
    role: 'GBS-Community Store',
    department: 'GBS关账核查组',
    initials: 'SW',
  },
  {
    id: 'op-5',
    name: 'Evelyn Tang',
    role: 'Tech 运维跟进',
    department: 'Tech 财务研发组',
    initials: 'ET',
  },
  {
    id: 'op-6',
    name: 'Kitty Yao',
    role: 'GBS-Tax Service',
    department: 'GBS税务服务组',
    initials: 'KY',
  },
];

export const MODULE_LABELS: Record<FipModule, string> = {
  [FipModule.SBL]: '明细账管理',
  [FipModule.AR]: '应收收入',
  [FipModule.AP]: '应付结算',
  [FipModule.IC]: '关联交易',
  [FipModule.VA]: '返利计费',
  [FipModule.DCM]: '单据中心',
  [FipModule.INV]: '库存成本',
};

export const TASK_EXECUTOR_SCRIPTS = [
  '执行明细账明细查询报表',
  '执行凭证明细查询报表',
  '执行科目余额查询报表',
  '执行SBL月结关闭程序',
  '执行DCM期间开启检查程序',
  '执行库存账进销存一致性检查报表',
  '执行库存账负库存及成本差异检查报表',
  '执行关联交易月末对账检查报表',
  '执行季度库存跌价准备测算报表',
  '执行年度库存盘点盈亏核对报表',
  '执行年度试算平衡表核对程序',
] as const;

export function getDefaultExecutorScript(
  task: Pick<ClosingTask, 'id' | 'parentId' | 'title' | 'checkTools' | 'operationMode'>
): string {
  const mode = formatTaskMode(task.operationMode);
  if (mode !== '自动') return '';

  const id = task.id;
  const pid = task.parentId ?? '';
  const title = task.title ?? '';
  const tools = task.checkTools ?? '';

  if (
    id === 'T-17' ||
    pid === 'T-17' ||
    tools.includes('科目余额查询报表')
  ) {
    return '执行科目余额查询报表';
  }
  if (
    id === 'T-18' ||
    pid === 'T-18' ||
    id === 'Q-13' ||
    pid === 'Q-13' ||
    tools.includes('明细账明细查询报表')
  ) {
    return '执行明细账明细查询报表';
  }
  if (
    id === 'T-19' ||
    pid === 'T-19' ||
    tools.includes('凭证明细查询报表')
  ) {
    return '执行凭证明细查询报表';
  }
  if (
    id === 'T-20' ||
    pid === 'T-20' ||
    id === 'Q-14' ||
    pid === 'Q-14' ||
    id === 'Y-16' ||
    pid === 'Y-16' ||
    title.includes('SBL期间关闭')
  ) {
    return '执行SBL月结关闭程序';
  }
  if (
    id === 'T-06' ||
    pid === 'T-06' ||
    id === 'Q-05' ||
    pid === 'Q-05' ||
    id === 'Y-06' ||
    pid === 'Y-06' ||
    title.includes('DCM期间打开')
  ) {
    return '执行DCM期间开启检查程序';
  }
  if (id === 'T-07' || pid === 'T-07') {
    return '执行库存账进销存一致性检查报表';
  }
  if (id === 'T-08' || pid === 'T-08') {
    return '执行库存账负库存及成本差异检查报表';
  }
  if (
    id === 'T-11' ||
    pid === 'T-11' ||
    id === 'Q-10' ||
    pid === 'Q-10' ||
    id === 'Y-11' ||
    pid === 'Y-11'
  ) {
    return '执行关联交易月末对账检查报表';
  }
  if (id === 'Q-06' || pid === 'Q-06') {
    return '执行季度库存跌价准备测算报表';
  }
  if (id === 'Y-07' || pid === 'Y-07') {
    return '执行年度库存盘点盈亏核对报表';
  }
  if (id === 'Y-15' || pid === 'Y-15') {
    return '执行年度试算平衡表核对程序';
  }
  return TASK_EXECUTOR_SCRIPTS[0];
}

function createBase20Tasks(): ClosingTask[] {
  return [
    {
      id: 'T-01',
      seq: 1,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '10:00',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: 'SBL期间打开',
      description: '打开明细账（SBL）目标会计期间，为后续各子模块期间开启和凭证过账提供基础通道。',
      checkpoint: '/',
      dependencyIds: [],
      dependencyLabel: '/',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手动',
      hardControl: 'N/A',
      sopCode: 'SBL004',
      sopName: 'SBL004 明细账月末关账SOP手册',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: 'Ada Dai',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-1-1', label: '核对SBL目标会计期间配置', checked: false },
        { id: 'sc-1-2', label: '执行SBL期间打开操作并确认状态生效', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-02',
      seq: 2,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '11:00',
      system: 'FIP',
      module: FipModule.AR,
      moduleName: MODULE_LABELS[FipModule.AR],
      title: 'AR期间打开',
      description: '在SBL期间打开后，开启应收收入模块（AR）会计期间。',
      checkpoint: '/',
      dependencyIds: ['T-01'],
      dependencyLabel: 'SBL期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手动',
      hardControl: 'N/A',
      sopCode: 'AR006',
      sopName: 'AR006 AR-会计期间管理-标准操作流程',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: 'Ada Dai',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-2-1', label: '确认SBL期间已打开', checked: false },
        { id: 'sc-2-2', label: '手动开启AR会计期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-03',
      seq: 3,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '11:00',
      system: 'FIP',
      module: FipModule.AP,
      moduleName: MODULE_LABELS[FipModule.AP],
      title: 'AP期间打开',
      description: '在SBL期间打开后，开启应付结算模块（AP）会计期间。',
      checkpoint: '/',
      dependencyIds: ['T-01'],
      dependencyLabel: 'SBL期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手动',
      hardControl: 'N/A',
      sopCode: 'AP008',
      sopName: 'AP008 月结_标准操作流程',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: 'Ada Dai',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-3-1', label: '确认SBL期间已打开', checked: false },
        { id: 'sc-3-2', label: '手动开启AP会计期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-04',
      seq: 4,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '11:00',
      system: 'FIP',
      module: FipModule.IC,
      moduleName: MODULE_LABELS[FipModule.IC],
      title: 'IC期间打开',
      description: '在SBL期间打开后，开启关联交易模块（IC）会计期间。',
      checkpoint: '/',
      dependencyIds: ['T-01'],
      dependencyLabel: 'SBL期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手动',
      hardControl: 'N/A',
      sopCode: 'IC006',
      sopName: 'IC006 关联交易月末关账SOP手册',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: 'Ada Dai',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-4-1', label: '确认SBL期间已打开', checked: false },
        { id: 'sc-4-2', label: '手动开启IC会计期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-05',
      seq: 5,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '11:30',
      system: 'FIP',
      module: FipModule.VA,
      moduleName: MODULE_LABELS[FipModule.VA],
      title: 'VA期间打开',
      description: '在IC、AP及AR期间打开后，开启返利计费模块（VA）会计期间。',
      checkpoint: '/',
      dependencyIds: ['T-02', 'T-03', 'T-04'],
      dependencyLabel: 'IC&AP&AR期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手动',
      hardControl: 'N/A',
      sopCode: 'VA001',
      sopName: 'VA001 FIP_VA_返利配置类及开票SOP',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: 'Ada Dai',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-5-1', label: '确认IC、AP、AR期间均已打开', checked: false },
        { id: 'sc-5-2', label: '手动开启VA会计期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-06',
      seq: 6,
      workdayLabel: 'D-1 (自然日)',
      phase: 'D-1',
      cutoffTime: '12:00',
      system: 'FIP',
      module: FipModule.DCM,
      moduleName: MODULE_LABELS[FipModule.DCM],
      title: 'DCM期间打开',
      description: '在VA期间打开后，开启单据中心（DCM）新会计期间，保障上下游单据顺利接入。',
      checkpoint: '/',
      dependencyIds: ['T-05'],
      dependencyLabel: 'VA期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'DCM001',
      sopName: 'DCM001 单据中心期间管理SOP',
      wmTeam: 'GBS-System Maintenance/系统自动',
      wmOwner: 'Ada Dai',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-6-1', label: '确认VA期间已打开并检查系统自动打开DCM期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-07',
      seq: 7,
      workdayLabel: 'D1',
      phase: 'D1',
      cutoffTime: '11:00',
      system: 'FIP',
      module: FipModule.INV,
      moduleName: MODULE_LABELS[FipModule.INV],
      title: '库存月结检查并处理差异Ⅰ',
      description:
        '通过运行报表检查以下内容：1. 库存账进销存一致性检查（期间汇总与流水一致）；2. 检查寄售业务采购与销售匹配；3. 检查期末库存数量与业务库存期末数量一致性；4. 检查期间库存发生额与业务库存发生额一致性。',
      checkpoint: '报表无差异或差异问题已处置或明确处置结论',
      dependencyIds: [],
      dependencyLabel: '/',
      estimatedDuration: '2h',
      checkTools:
        '查看报表：库存账期间汇总表、FIP库存账数量发生额对账表（OIC）、FIP库存账数量余额对账表（OIC）、以销定采明细表',
      requiresLeadCheck: 'N',
      operationMode: '系统自动出具报表；负责团队跟进差异项闭环',
      hardControl: 'N/A',
      sopCode: 'INV004',
      sopName: 'INV004 库存快照管理和查询流程',
      wmTeam: 'Tech（运维跟进）/GBS-Community Store（Check）',
      wmOwner: 'Tech: Lydia Lv | GBS: Sakina Wu',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-7-1', label: '库存账进销存一致性及期末库存差异检查', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-08',
      seq: 8,
      workdayLabel: 'D1',
      phase: 'D1',
      cutoffTime: '12:00',
      system: 'FIP',
      module: FipModule.INV,
      moduleName: MODULE_LABELS[FipModule.INV],
      title: '库存月结检查并处理差异Ⅱ',
      description:
        '通过运行报表检查以下内容：1. 检查库存账期末负库存情况；2. 检查并分析库存账成本差异发生额；3. 检查库存流水与明细账一致性；4. 检查库存相关明细账与SAP凭证一致性。',
      checkpoint: '报表无差异且负库存风险低或差异问题已处置或明确处置结论',
      dependencyIds: ['T-07'],
      dependencyLabel: '库存月结检查并处理差异Ⅰ',
      estimatedDuration: '1h',
      checkTools:
        '查看报表：库存事务流水明细表、库存快照明细表（含导出）、FIP库存发生额与明细账对账表',
      requiresLeadCheck: 'N',
      operationMode: '系统自动出具报表；负责团队跟进差异项闭环',
      hardControl: 'N/A',
      sopCode: 'INV004',
      sopName: 'INV004 库存快照管理和查询流程',
      wmTeam: 'Tech（运维跟进）/GBS-Community Store（Check）',
      wmOwner: 'Tech: Lydia Lv | GBS: Sakina Wu',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-8-1', label: '库存账负库存、成本差异及明细账与SAP凭证一致性检查', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-09',
      seq: 9,
      workdayLabel: 'D1',
      phase: 'D1',
      cutoffTime: '13:00',
      system: 'FIP',
      module: FipModule.DCM,
      moduleName: MODULE_LABELS[FipModule.DCM],
      title: 'DCM期间关闭',
      description: '手动关闭单据中心（DCM）当月会计期间。',
      checkpoint: '/',
      dependencyIds: [],
      dependencyLabel: '/',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手动',
      hardControl: 'N/A',
      sopCode: 'DCM001',
      sopName: 'DCM001 单据中心期间管理SOP',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: 'Ada Dai',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-9-1', label: '确认DCM当月业务单据已处理完成', checked: false },
        { id: 'sc-9-2', label: '手动执行DCM期间关闭', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-10',
      seq: 10,
      workdayLabel: 'D1',
      phase: 'D1',
      cutoffTime: '18:00',
      system: 'FIP',
      module: FipModule.VA,
      moduleName: MODULE_LABELS[FipModule.VA],
      title: 'VA期间关闭（10个检查项通过）',
      description: '确认返利计费模块（VA）10个检查项全部通过后，手动关闭VA期间。',
      checkpoint: '/',
      dependencyIds: [],
      dependencyLabel: '/',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手动',
      hardControl: 'N/A',
      sopCode: 'VA001',
      sopName: 'VA001 FIP_VA_返利配置类及开票SOP',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: 'Ada Dai',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-10-1', label: '确认VA模块10个检查项全部通过', checked: false },
        { id: 'sc-10-2', label: '手动执行VA期间关闭', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-11',
      seq: 11,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '12:00',
      system: 'FIP',
      module: FipModule.IC,
      moduleName: MODULE_LABELS[FipModule.IC],
      title: '结账前对账检查（关联交易单对账检查、月末对账检查）',
      description:
        '通过运行报表进行检查：结账前对账检查（关联交易单对账检查、月末对账检查）。',
      checkpoint:
        '期间内关联交易单不存在对账失败的数据。系统自动检查开票前对账、付款前对账、付款后对账三次对账，无对账失败的数据。获取对账规则配置，并对账通过。',
      dependencyIds: ['T-07', 'T-08', 'T-09'],
      dependencyLabel: '1. 检查库存成本模块的数据一致性 2. 检查上下游接口例外数据是否处理完毕',
      estimatedDuration: '2h',
      checkTools: '查看报表：关联交易月末对账明细报表、关联交易月末对账汇总报表',
      requiresLeadCheck: 'Y',
      operationMode: '1. 月结期间：点击“期间关闭”，系统自动检查；2. 日常：手动执行报表，负责团队跟进差异项闭环',
      hardControl: 'Y',
      sopCode: 'IC006',
      sopName: 'IC006 关联交易月末关账SOP手册',
      wmTeam: 'GBS-System Maintenance（执行）/ Tech（运维跟进异常）/ GBS-Community Store（知悉）',
      wmOwner: 'Tech: Evelyn Tang | GBS: Ada Dai / Sakina Wu',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-11-1', label: '核查关联交易月末对账报表并确认三次对账无失败数据', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-12',
      seq: 12,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '12:00',
      system: 'FIP',
      module: FipModule.IC,
      moduleName: MODULE_LABELS[FipModule.IC],
      title: 'IC期间关闭（4项检查项完成）',
      description: '确认关联交易模块（IC）4项检查项全部完成后，手动执行IC期间关闭。',
      checkpoint: '/',
      dependencyIds: [],
      dependencyLabel: '/',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手动',
      hardControl: 'N/A',
      sopCode: 'IC006',
      sopName: 'IC006 关联交易月末关账SOP手册',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: 'Ada Dai',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-12-1', label: '确认IC模块4项检查项全部完成', checked: false },
        { id: 'sc-12-2', label: '手动执行IC期间关闭', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-13',
      seq: 13,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '12:30',
      system: 'FIP',
      module: FipModule.AP,
      moduleName: MODULE_LABELS[FipModule.AP],
      title: 'AP期间关闭（2项检查项完成）',
      description: '确认应付结算模块（AP）2项检查项全部完成后，手动执行AP期间关闭。',
      checkpoint: '/',
      dependencyIds: [],
      dependencyLabel: '/',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手动',
      hardControl: 'N/A',
      sopCode: 'AP008',
      sopName: 'AP008 月结_标准操作流程',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: 'Ada Dai',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-13-1', label: '确认AP模块2项检查项全部完成', checked: false },
        { id: 'sc-13-2', label: '手动执行AP期间关闭', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-14',
      seq: 14,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '12:30',
      system: 'FIP',
      module: FipModule.AR,
      moduleName: MODULE_LABELS[FipModule.AR],
      title: 'AR期间关闭（6项检查项完成）',
      description: '确认应收收入模块（AR）6项检查项全部完成后，手动执行AR期间关闭。',
      checkpoint: '/',
      dependencyIds: [],
      dependencyLabel: '/',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手动',
      hardControl: 'N/A',
      sopCode: 'AR006',
      sopName: 'AR006 AR-会计期间管理-标准操作流程',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: 'Ada Dai',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-14-1', label: '确认AR模块6项检查项全部完成', checked: false },
        { id: 'sc-14-2', label: '手动执行AR期间关闭', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-15',
      seq: 15,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '13:30',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '增值税结转-销项税/进项税转出（B/S entry）',
      description: '在AR、AP、DCM期间关闭后，运行增值税月结结转程序，生成销项税/进项税转出分录。',
      checkpoint: '/',
      dependencyIds: ['T-09', 'T-13', 'T-14'],
      dependencyLabel: 'AR、AP、DCM期间关闭',
      estimatedDuration: '1h',
      checkTools: '运行程序：增值税月结结转',
      requiresLeadCheck: 'Y',
      operationMode: '手动',
      hardControl: 'N/A',
      sopCode: 'SBL003',
      sopName: 'SBL003-明细账增值税月结',
      wmTeam: 'GBS-Tax Service',
      wmOwner: 'Kitty Yao',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-15-1', label: '确认AR、AP、DCM期间已关闭', checked: false },
        { id: 'sc-15-2', label: '运行“增值税月结结转”程序并确认执行完成', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-16',
      seq: 16,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '14:00',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '增值税月结转完成-进项税',
      description: '通过手工操作进行检查：增值税月结转完成-进项税。',
      checkpoint: '发票中心勾选的发票与明细账结转的明细进行比对，无因取消认证失败等的差异',
      dependencyIds: ['T-15'],
      dependencyLabel: '增值税结转-销项税/进项税转出（B/S entry）',
      estimatedDuration: '0.5h',
      checkTools:
        '检查：手工进行比对，获取发票中心本期勾选的来源FIP的可抵扣发票的有效税额，比对本期凭证进项税结转的金额（报表/凭证明细查询报表，科目=2203010100/应交税费-增值税-增值税进项，状态=已过账，凭证类别=增值税结转）',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N',
      sopCode: 'SBL004',
      sopName: 'SBL004 明细账月末关账SOP手册',
      wmTeam: 'GBS-Tax Service（执行）/ Tech（运维跟进异常）',
      wmOwner: 'Tech: Evelyn Tang | GBS: Kitty Yao',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-16-1', label: '提取发票中心本期勾选来源FIP可抵扣发票有效税额', checked: false },
        { id: 'sc-16-2', label: '比对明细账进项税结转金额，确认无取消认证失败差异', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-17',
      seq: 17,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '14:00',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '增值税月结转完成-销项税/进项税转出',
      description: '通过运行报表进行检查：增值税月结转完成-销项税/进项税转出。',
      checkpoint: '期末科目余额为0',
      dependencyIds: ['T-15'],
      dependencyLabel: '增值税结转-销项税/进项税转出（B/S entry）',
      estimatedDuration: '0.5h',
      checkTools: '查看报表：科目余额查询报表',
      requiresLeadCheck: 'Y',
      operationMode: '半自动',
      hardControl: 'N',
      sopCode: 'SBL004',
      sopName: 'SBL004 明细账月末关账SOP手册',
      wmTeam: 'GBS-Tax Service（执行）/ Tech（运维跟进异常）',
      wmOwner: 'Tech: Evelyn Tang | GBS: Kitty Yao',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-17-1', label: '运行“科目余额查询报表”检查销项税/进项税转出科目', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-18',
      seq: 18,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '16:30',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '明细账未生成凭证异常检查',
      description: '通过运行报表进行检查：明细账未生成凭证异常检查。',
      checkpoint: '报表无差异',
      dependencyIds: ['T-12', 'T-13', 'T-14'],
      dependencyLabel: '明细账与上游财务单据一致性对账完成',
      estimatedDuration: '1h',
      checkTools: '查看报表：明细账明细查询报表',
      requiresLeadCheck: 'N',
      operationMode: '自动',
      hardControl: 'Y',
      sopCode: 'SBL004',
      sopName: 'SBL004 明细账月末关账SOP手册',
      wmTeam: 'Tech（运维跟进）/ GBS-Community Store（关账前Check）',
      wmOwner: 'Tech: Evelyn Tang | GBS: Sakina Wu',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-18-1', label: '运行“明细账明细查询报表”排查未生成凭证记录并确认无差异', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-19',
      seq: 19,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '16:30',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '凭证未过账异常检查',
      description: '通过运行报表进行检查：凭证未过账异常检查。',
      checkpoint: '报表无差异',
      dependencyIds: ['T-12', 'T-13', 'T-14'],
      dependencyLabel: '明细账与上游财务单据一致性对账完成',
      estimatedDuration: '1h',
      checkTools: '查看报表：凭证明细查询报表',
      requiresLeadCheck: 'N',
      operationMode: '自动',
      hardControl: 'Y',
      sopCode: 'SBL004',
      sopName: 'SBL004 明细账月末关账SOP手册',
      wmTeam: 'Tech（运维跟进）/ GBS-Community Store（关账前Check）',
      wmOwner: 'Tech: Evelyn Tang | GBS: Sakina Wu',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-19-1', label: '运行“凭证明细查询报表”核查未过账凭证并确认无差异', checked: false },
      ],
      history: [],
    },
    {
      id: 'T-20',
      seq: 20,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '20:00',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: 'SBL期间关闭（7项期间关闭的系统强控项检查完成）',
      description: '确认明细账（SBL）7项期间关闭的系统强控项检查完成后，手动执行SBL期间关闭。',
      checkpoint: '/',
      dependencyIds: [],
      dependencyLabel: '/',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '自动',
      hardControl: 'N/A',
      sopCode: 'SBL004',
      sopName: 'SBL004 明细账月末关账SOP手册',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: 'Ada Dai',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'sc-20-1', label: '确认7项期间关闭系统强控项检查完成并关闭SBL期间', checked: false },
      ],
      history: [],
    },
  ];
}

function createSamsTasks(): ClosingTask[] {
  return [
    {
      id: 'Q-01',
      seq: 1,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '09:30',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '季度SBL关账期间打开',
      description: '打开季度结账对应的明细账（SBL）目标会计期间，保障季度调整凭证过账通道开启。',
      checkpoint: '/',
      dependencyIds: [],
      dependencyLabel: '/',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'SBL004',
      sopName: 'SBL004 明细账季末关账SOP手册',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-1-1', label: '核对季度SBL目标会计期间配置', checked: false },
        { id: 'q-1-2', label: '执行季度SBL期间打开并确认状态生效', checked: false },
      ],
      history: [],
    },
    {
      id: 'Q-02',
      seq: 2,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '10:30',
      system: 'FIP',
      module: FipModule.AR,
      moduleName: MODULE_LABELS[FipModule.AR],
      title: '季度应收与递延收入AR期间打开',
      description: '在季度SBL期间打开后，开启应收收入模块（AR）季度结账期间。',
      checkpoint: '/',
      dependencyIds: ['Q-01'],
      dependencyLabel: '季度SBL关账期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'AR006',
      sopName: 'AR006 AR-会计期间管理-标准操作流程',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-2-1', label: '确认季度SBL期间已打开', checked: false },
        { id: 'q-2-2', label: '手动开启季度AR会计期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'Q-03',
      seq: 3,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '10:30',
      system: 'FIP',
      module: FipModule.AP,
      moduleName: MODULE_LABELS[FipModule.AP],
      title: '季度应付及暂估AP期间打开',
      description: '在季度SBL期间打开后，开启应付结算模块（AP）季度结账期间。',
      checkpoint: '/',
      dependencyIds: ['Q-01'],
      dependencyLabel: '季度SBL关账期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'AP008',
      sopName: 'AP008 季结_标准操作流程',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-3-1', label: '确认季度SBL期间已打开', checked: false },
        { id: 'q-3-2', label: '手动开启季度AP会计期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'Q-04',
      seq: 4,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '11:00',
      system: 'FIP',
      module: FipModule.VA,
      moduleName: MODULE_LABELS[FipModule.VA],
      title: '季度供应商返利VA期间打开',
      description: '开启季度返利计费模块（VA）会计期间，准备季度阶梯返利清算。',
      checkpoint: '/',
      dependencyIds: ['Q-02', 'Q-03'],
      dependencyLabel: 'AR&AP期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'VA001',
      sopName: 'VA001 FIP_VA_季度返利配置与结算SOP',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-4-1', label: '确认AR、AP期间均已打开', checked: false },
        { id: 'q-4-2', label: '手动开启季度VA会计期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'Q-05',
      seq: 5,
      workdayLabel: 'D-1 (自然日)',
      phase: 'D-1',
      cutoffTime: '11:30',
      system: 'FIP',
      module: FipModule.DCM,
      moduleName: MODULE_LABELS[FipModule.DCM],
      title: '季度单据中心DCM期间打开',
      description: '确认VA期间已打开后，自动检测并开启季度单据中心（DCM）新会计期间。',
      checkpoint: '/',
      dependencyIds: ['Q-04'],
      dependencyLabel: '季度供应商返利VA期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'DCM001',
      sopName: 'DCM001 单据中心期间管理SOP',
      wmTeam: 'GBS-System Maintenance/系统自动',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-5-1', label: '确认VA期间已打开并检查系统自动打开季度DCM期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'Q-06',
      seq: 6,
      workdayLabel: 'D1',
      phase: 'D1',
      cutoffTime: '11:30',
      system: 'FIP',
      module: FipModule.INV,
      moduleName: MODULE_LABELS[FipModule.INV],
      title: '季度库存跌价准备及滞销品减值测试核对',
      description: '运行季度库龄分析与跌价准备计提报表，核对滞销品及临期商品减值测试结果。',
      checkpoint: '库存跌价准备计提准确且明细账与业务台账一致',
      dependencyIds: [],
      dependencyLabel: '/',
      estimatedDuration: '2h',
      checkTools: '查看报表：季度库龄结构分析表、库存跌价准备测算表',
      requiresLeadCheck: 'N',
      operationMode: '自动',
      hardControl: 'N/A',
      sopCode: 'INV008',
      sopName: 'INV008 季度库存减值与跌价准备流程',
      wmTeam: 'Tech（运维跟进）/ GBS（关账前Check）',
      wmOwner: '月结管理员B',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-6-1', label: '季度库龄结构及跌价准备测算报表自动核对检查', checked: false },
      ],
      history: [],
    },
    {
      id: 'Q-07',
      seq: 7,
      workdayLabel: 'D1',
      phase: 'D1',
      cutoffTime: '14:00',
      system: 'FIP',
      module: FipModule.VA,
      moduleName: MODULE_LABELS[FipModule.VA],
      title: '季度供应商阶梯返利重算及清算核对',
      description: '按照季度采购达成率重算阶梯返利金额，比对合同约定比例与VA系统清算单据。',
      checkpoint: '季度阶梯返利重算结果与VA结算单据一致',
      dependencyIds: ['Q-04'],
      dependencyLabel: '季度供应商返利VA期间打开',
      estimatedDuration: '1.5h',
      checkTools: '查看报表：季度供应商返利达成率及清算核对表',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N',
      sopCode: 'VA003',
      sopName: 'VA003 季度阶梯返利重算SOP',
      wmTeam: 'GBS-VA结算组',
      wmOwner: '月结管理员B',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-7-1', label: '导出季度供应商采购达成率并复核返利阶梯档位', checked: false },
        { id: 'q-7-2', label: '核对VA系统季度返利补差单据与明细账凭证', checked: false },
      ],
      history: [],
    },
    {
      id: 'Q-08',
      seq: 8,
      workdayLabel: 'D1',
      phase: 'D1',
      cutoffTime: '16:00',
      system: 'FIP',
      module: FipModule.AP,
      moduleName: MODULE_LABELS[FipModule.AP],
      title: '季度暂估入库冲回及跨期费用清理核对',
      description: '清理超过90天未匹配发票的暂估入库单据，复核季度跨期预提与摊销费用。',
      checkpoint: '长账龄暂估已处置且跨期费用计提完整',
      dependencyIds: ['Q-03'],
      dependencyLabel: '季度应付及暂估AP期间打开',
      estimatedDuration: '1.5h',
      checkTools: '查看报表：季度暂估账龄明细表、跨期费用摊销检查表',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N',
      sopCode: 'AP012',
      sopName: 'AP012 季度暂估清理与跨期费用SOP',
      wmTeam: 'GBS-AP应付组',
      wmOwner: '月结管理员B',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-8-1', label: '排查超90天未核销暂估单据并完成冲回确认', checked: false },
        { id: 'q-8-2', label: '复核季度水电租金等跨期费用预提凭证', checked: false },
      ],
      history: [],
    },
    {
      id: 'Q-09',
      seq: 9,
      workdayLabel: 'D1',
      phase: 'D1',
      cutoffTime: '17:30',
      system: 'FIP',
      module: FipModule.DCM,
      moduleName: MODULE_LABELS[FipModule.DCM],
      title: '季度DCM期间关闭',
      description: '确认季度业务单据及调整单全部接入后，手动关闭DCM会计期间。',
      checkpoint: '/',
      dependencyIds: ['Q-05'],
      dependencyLabel: '季度单据中心DCM期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'DCM001',
      sopName: 'DCM001 单据中心期间管理SOP',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-9-1', label: '确认季度DCM单据处理完成并手动关闭期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'Q-10',
      seq: 10,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '11:30',
      system: 'FIP',
      module: FipModule.IC,
      moduleName: MODULE_LABELS[FipModule.IC],
      title: '季度关联交易对账及合并抵销核对',
      description: '核查本季度内关联方往来、内部调拨及服务费结算的双方对账一致性，保障合并抵销无差异。',
      checkpoint: '季度关联交易对账全部通过且合并抵销余额为0',
      dependencyIds: ['Q-06', 'Q-09'],
      dependencyLabel: '库存减值复核及DCM期间关闭',
      estimatedDuration: '2h',
      checkTools: '查看报表：季度关联交易对账汇总表、合并抵销差异明细表',
      requiresLeadCheck: 'Y',
      operationMode: '自动',
      hardControl: 'Y',
      sopCode: 'IC008',
      sopName: 'IC008 季度关联交易合并抵销SOP',
      wmTeam: 'GBS-System Maintenance / Tech',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-10-1', label: '运行季度关联交易对账及合并抵销自动核查', checked: false },
      ],
      history: [],
    },
    {
      id: 'Q-11',
      seq: 11,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '13:30',
      system: 'FIP',
      module: FipModule.AP,
      moduleName: MODULE_LABELS[FipModule.AP],
      title: '季度AP及AR期间关闭',
      description: '确认季度暂估清理及应收核对完成后，统一关闭AP与AR期间。',
      checkpoint: '/',
      dependencyIds: ['Q-07', 'Q-08'],
      dependencyLabel: '季度返利及暂估核对完成',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'AP008',
      sopName: 'AP008 季结_标准操作流程',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-11-1', label: '手动执行季度AP期间关闭', checked: false },
        { id: 'q-11-2', label: '手动执行季度AR期间关闭', checked: false },
      ],
      history: [],
    },
    {
      id: 'Q-12',
      seq: 12,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '15:00',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '季度增值税差额核对与所得税预缴校验',
      description: '复核本季度增值税进销项差额调整及企业所得税季度预缴税额计算底稿。',
      checkpoint: '季度税务测算与明细账应交税费科目一致',
      dependencyIds: ['Q-09', 'Q-11'],
      dependencyLabel: 'DCM、AP及AR期间关闭',
      estimatedDuration: '1.5h',
      checkTools: '查看报表：季度应交税费明细表、所得税预缴测算底稿',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'SBL009',
      sopName: 'SBL009 季度税务结转与预缴SOP',
      wmTeam: 'GBS-Tax Service',
      wmOwner: '月结管理员B',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-12-1', label: '核对本季度增值税申报口径与明细账差异', checked: false },
        { id: 'q-12-2', label: '确认季度所得税预缴计提凭证过账无误', checked: false },
      ],
      history: [],
    },
    {
      id: 'Q-13',
      seq: 13,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '17:00',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '季度明细账未生成凭证及未过账异常检查',
      description: '自动排查季度结账期间内是否存在未生成凭证或未过账的明细账异常单据。',
      checkpoint: '报表无差异',
      dependencyIds: ['Q-10', 'Q-12'],
      dependencyLabel: '关联交易合并核对及税务校验完成',
      estimatedDuration: '1h',
      checkTools: '查看报表：明细账明细查询报表、凭证明细查询报表',
      requiresLeadCheck: 'N',
      operationMode: '自动',
      hardControl: 'Y',
      sopCode: 'SBL004',
      sopName: 'SBL004 明细账季末关账SOP手册',
      wmTeam: 'Tech（运维跟进）/ GBS（关账前Check）',
      wmOwner: '月结管理员B',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-13-1', label: '运行季度明细账未生成凭证及未过账自动排查', checked: false },
      ],
      history: [],
    },
    {
      id: 'Q-14',
      seq: 14,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '19:30',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '季度SBL期间关闭（季结强控项检查完成）',
      description: '确认季结期间关闭强控项检查全部通过后，执行季度SBL期间关闭。',
      checkpoint: '/',
      dependencyIds: ['Q-13'],
      dependencyLabel: '季度明细账未生成凭证及未过账异常检查',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '自动',
      hardControl: 'N/A',
      sopCode: 'SBL004',
      sopName: 'SBL004 明细账季末关账SOP手册',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'q-14-1', label: '确认季结强控项全部通过并关闭季度SBL期间', checked: false },
      ],
      history: [],
    },
  ];
}

function createHyperTasks(): ClosingTask[] {
  return [
    {
      id: 'Y-01',
      seq: 1,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '09:30',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '年度SBL结账期间打开',
      description: '开启年度结账及第13调整期间的明细账（SBL）会计通道，支持年终审计调整过账。',
      checkpoint: '/',
      dependencyIds: [],
      dependencyLabel: '/',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'SBL010',
      sopName: 'SBL010 年度关账与第13期间SOP手册',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-1-1', label: '核对年度结账及调整期间参数设置', checked: false },
        { id: 'y-1-2', label: '执行年度SBL结账期间打开并确认生效', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-02',
      seq: 2,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '10:30',
      system: 'FIP',
      module: FipModule.AR,
      moduleName: MODULE_LABELS[FipModule.AR],
      title: '年度应收AR结账期间打开',
      description: '开启应收收入模块（AR）年度结账期间，支持全年坏账准备及收入截止性调整。',
      checkpoint: '/',
      dependencyIds: ['Y-01'],
      dependencyLabel: '年度SBL结账期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'AR010',
      sopName: 'AR010 年度应收关账标准操作流程',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-2-1', label: '确认年度SBL期间已打开', checked: false },
        { id: 'y-2-2', label: '手动开启年度AR会计期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-03',
      seq: 3,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '10:30',
      system: 'FIP',
      module: FipModule.AP,
      moduleName: MODULE_LABELS[FipModule.AP],
      title: '年度应付AP结账期间打开',
      description: '开启应付结算模块（AP）年度结账期间，准备年度应付账款清查及跨年发票核对。',
      checkpoint: '/',
      dependencyIds: ['Y-01'],
      dependencyLabel: '年度SBL结账期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'AP015',
      sopName: 'AP015 年结_标准操作流程',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-3-1', label: '确认年度SBL期间已打开', checked: false },
        { id: 'y-3-2', label: '手动开启年度AP会计期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-04',
      seq: 4,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '11:00',
      system: 'FIP',
      module: FipModule.IC,
      moduleName: MODULE_LABELS[FipModule.IC],
      title: '年度关联交易IC期间打开',
      description: '开启关联交易模块（IC）年度结账期间，用于全年内部往来清查与抵销。',
      checkpoint: '/',
      dependencyIds: ['Y-01'],
      dependencyLabel: '年度SBL结账期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'IC010',
      sopName: 'IC010 年度关联交易关账SOP手册',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-4-1', label: '确认年度SBL期间已打开并开启IC期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-05',
      seq: 5,
      workdayLabel: 'D-1 (工作日)',
      phase: 'D-1',
      cutoffTime: '11:30',
      system: 'FIP',
      module: FipModule.VA,
      moduleName: MODULE_LABELS[FipModule.VA],
      title: '年度返利VA期间打开',
      description: '开启返利及通道费模块（VA）年度结账期间，进行全年协议年终清算。',
      checkpoint: '/',
      dependencyIds: ['Y-02', 'Y-03', 'Y-04'],
      dependencyLabel: 'AR、AP及IC期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'VA010',
      sopName: 'VA010 年度返利年终清算SOP',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-5-1', label: '确认上游期间打开后开启年度VA期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-06',
      seq: 6,
      workdayLabel: 'D-1 (自然日)',
      phase: 'D-1',
      cutoffTime: '12:00',
      system: 'FIP',
      module: FipModule.DCM,
      moduleName: MODULE_LABELS[FipModule.DCM],
      title: '年度单据中心DCM期间打开',
      description: '在VA期间打开后，检测并开启年度单据中心（DCM）会计期间。',
      checkpoint: '/',
      dependencyIds: ['Y-05'],
      dependencyLabel: '年度返利VA期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'DCM001',
      sopName: 'DCM001 单据中心期间管理SOP',
      wmTeam: 'GBS-System Maintenance/系统自动',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-6-1', label: '确认VA期间已打开并自动检查开启年度DCM期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-07',
      seq: 7,
      workdayLabel: 'D1',
      phase: 'D1',
      cutoffTime: '11:30',
      system: 'FIP',
      module: FipModule.INV,
      moduleName: MODULE_LABELS[FipModule.INV],
      title: '年度全口径库存盘点差异核销及减值计提',
      description: '复核年末全国门店及大仓实物盘点盘盈盘亏核销凭证，核对全年库存跌价准备期末余额。',
      checkpoint: '盘点差异全部核销且年末存货账实一致',
      dependencyIds: [],
      dependencyLabel: '/',
      estimatedDuration: '2.5h',
      checkTools: '查看报表：年末库存盘点盈亏汇总表、存货跌价准备年末核对表',
      requiresLeadCheck: 'Y',
      operationMode: '自动',
      hardControl: 'Y',
      sopCode: 'INV012',
      sopName: 'INV012 年末库存盘点与减值核对SOP',
      wmTeam: 'Tech（运维跟进）/ GBS（Check）',
      wmOwner: '月结管理员B',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-7-1', label: '自动核对年末库存盘点盈亏汇总与明细账一致性', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-08',
      seq: 8,
      workdayLabel: 'D1',
      phase: 'D1',
      cutoffTime: '14:00',
      system: 'FIP',
      module: FipModule.VA,
      moduleName: MODULE_LABELS[FipModule.VA],
      title: '年度供应商返利及通道费年终清算核对',
      description: '完成全年供应商销售返利、陈列费及年终激励返利的最终对账确认与结算调整。',
      checkpoint: '年度返利清算清单与供应商确认函及VA开票一致',
      dependencyIds: ['Y-05'],
      dependencyLabel: '年度返利VA期间打开',
      estimatedDuration: '2h',
      checkTools: '查看报表：年度供应商返利清算汇总表、通道费年终核对表',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N',
      sopCode: 'VA010',
      sopName: 'VA010 年度返利年终清算SOP',
      wmTeam: 'GBS-VA结算组',
      wmOwner: '月结管理员B',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-8-1', label: '逐户复核年度大额供应商返利年终清算金额', checked: false },
        { id: 'y-8-2', label: '核对VA系统年终补计提/冲回调整凭证', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-09',
      seq: 9,
      workdayLabel: 'D1',
      phase: 'D1',
      cutoffTime: '16:00',
      system: 'FIP',
      module: FipModule.AR,
      moduleName: MODULE_LABELS[FipModule.AR],
      title: '年度应收账款账龄重分类及坏账准备复核',
      description: '生成年末应收账款、预收账款重分类调整分录，并复核预期信用损失坏账准备计提。',
      checkpoint: '年末应收坏账准备计提充分且往来重分类无误',
      dependencyIds: ['Y-02'],
      dependencyLabel: '年度应收AR结账期间打开',
      estimatedDuration: '1.5h',
      checkTools: '查看报表：年末应收账龄及坏账测算表、往来重分类明细表',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N',
      sopCode: 'AR012',
      sopName: 'AR012 年末坏账准备与往来重分类SOP',
      wmTeam: 'GBS-AR应收组',
      wmOwner: '月结管理员B',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-9-1', label: '核对年末应收账款账龄划分与预期信用损失计提', checked: false },
        { id: 'y-9-2', label: '复核应收/预收及应付/预付重分类凭证', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-10',
      seq: 10,
      workdayLabel: 'D1',
      phase: 'D1',
      cutoffTime: '17:30',
      system: 'FIP',
      module: FipModule.DCM,
      moduleName: MODULE_LABELS[FipModule.DCM],
      title: '年度DCM期间关闭',
      description: '确认全年业务单据截止性检查完成后，关闭年度单据中心（DCM）期间。',
      checkpoint: '/',
      dependencyIds: ['Y-06'],
      dependencyLabel: '年度单据中心DCM期间打开',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'DCM001',
      sopName: 'DCM001 单据中心期间管理SOP',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-10-1', label: '确认年度截止性单据接入完成并关闭DCM期间', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-11',
      seq: 11,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '11:30',
      system: 'FIP',
      module: FipModule.IC,
      moduleName: MODULE_LABELS[FipModule.IC],
      title: '年度关联交易全年对账及合并报表抵销校验',
      description: '校验全年内部关联销售、调拨及往来余额双方核对一致，输出审计用合并抵销底稿。',
      checkpoint: '全年关联交易对账无差异且合并抵销底稿平衡',
      dependencyIds: ['Y-04', 'Y-07', 'Y-10'],
      dependencyLabel: '库存盘点核销及DCM期间关闭',
      estimatedDuration: '2h',
      checkTools: '查看报表：全年关联交易对账汇总表、合并抵销底稿校验表',
      requiresLeadCheck: 'Y',
      operationMode: '自动',
      hardControl: 'Y',
      sopCode: 'IC010',
      sopName: 'IC010 年度关联交易关账SOP手册',
      wmTeam: 'GBS-System Maintenance / Tech',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-11-1', label: '运行年度关联交易全口径对账及合并抵销自动校验', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-12',
      seq: 12,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '13:00',
      system: 'FIP',
      module: FipModule.AP,
      moduleName: MODULE_LABELS[FipModule.AP],
      title: '年度IC、AP及AR期间关闭',
      description: '确认年度往来重分类、暂估截止性及关联交易校验完成后，关闭IC、AP与AR期间。',
      checkpoint: '/',
      dependencyIds: ['Y-08', 'Y-09', 'Y-11'],
      dependencyLabel: '返利清算、坏账复核及关联交易校验完成',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'AP015',
      sopName: 'AP015 年结_标准操作流程',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-12-1', label: '手动执行年度IC及AP期间关闭', checked: false },
        { id: 'y-12-2', label: '手动执行年度AR期间关闭', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-13',
      seq: 13,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '14:30',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '年度递延所得税资产/负债重算与汇算清缴准备',
      description: '根据年末暂时性差异重算递延所得税资产与负债余额，核对所得税费用及纳税调整底稿。',
      checkpoint: '递延所得税重算凭证准确且税务底稿勾稽一致',
      dependencyIds: ['Y-12'],
      dependencyLabel: '年度IC、AP及AR期间关闭',
      estimatedDuration: '1.5h',
      checkTools: '查看报表：递延所得税重算底稿、年度应交所得税测算表',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      sopCode: 'SBL012',
      sopName: 'SBL012 年度所得税与递延税款SOP',
      wmTeam: 'GBS-Tax Service',
      wmOwner: '月结管理员B',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-13-1', label: '核对年末资产负债账面价值与计税基础暂时性差异', checked: false },
        { id: 'y-13-2', label: '复核递延所得税调整分录及年末余额', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-14',
      seq: 14,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '16:30',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '年度本年利润结转及损益科目余额清零校验',
      description: '运行年度损益结转程序，将全部损益类科目结转至“本年利润”并转入“未分配利润”，校验损益科目期末余额为0。',
      checkpoint: '全部损益类及本年利润科目年末结转后余额为0',
      dependencyIds: ['Y-13'],
      dependencyLabel: '年度递延所得税重算完成',
      estimatedDuration: '1h',
      checkTools: '运行程序：年度损益结转；查看报表：科目余额表',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'Y',
      sopCode: 'SBL010',
      sopName: 'SBL010 年度关账与第13期间SOP手册',
      wmTeam: 'GBS-总账报表组',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-14-1', label: '执行年度损益结转至本年利润及未分配利润', checked: false },
        { id: 'y-14-2', label: '核对全年科目余额表损益科目余额均为0', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-15',
      seq: 15,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '18:00',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '年度审计底稿备查账与明细账一致性核对',
      description: '自动校验年度总账、明细账与外部审计底稿试算平衡表勾稽关系及未过账凭证排查。',
      checkpoint: '试算平衡表及审计底稿勾稽无差异',
      dependencyIds: ['Y-14'],
      dependencyLabel: '年度本年利润结转及损益科目清零校验',
      estimatedDuration: '1h',
      checkTools: '查看报表：年度试算平衡表、明细账与总账核对报表',
      requiresLeadCheck: 'N',
      operationMode: '自动',
      hardControl: 'Y',
      sopCode: 'SBL010',
      sopName: 'SBL010 年度关账与第13期间SOP手册',
      wmTeam: 'Tech（运维跟进）/ GBS（审计配合Check）',
      wmOwner: '月结管理员B',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-15-1', label: '运行年度总账与明细账试算平衡自动校验', checked: false },
      ],
      history: [],
    },
    {
      id: 'Y-16',
      seq: 16,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '20:00',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '年度SBL期间关闭（年结强控项检查完成）',
      description: '确认年度关账强控项全部通过并锁定年度会计期间，完成年结闭环。',
      checkpoint: '/',
      dependencyIds: ['Y-15'],
      dependencyLabel: '年度审计底稿备查账与明细账一致性核对',
      estimatedDuration: '/',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '自动',
      hardControl: 'N/A',
      sopCode: 'SBL010',
      sopName: 'SBL010 年度关账与第13期间SOP手册',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: '月结管理员A',
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [
        { id: 'y-16-1', label: '确认年结强控项全部通过并锁定年度SBL期间', checked: false },
      ],
      history: [],
    },
  ];
}

function seedActiveFormatTasks(
  baseTasks: ClosingTask[],
  formatLabel: string
): ClosingTask[] {
  const applyCompleted = (
    t: ClosingTask,
    idx: number,
    opName: string,
    opRole: string,
    startTime: string,
    endTime: string,
    remark: string
  ) => {
    t.status = TaskStatus.COMPLETED;
    t.startedBy = opName;
    t.startedAt = startTime;
    t.executedBy = opName;
    t.executedByRole = opRole;
    t.executedAt = endTime;
    t.remark = remark;
    t.subChecks = t.subChecks.map((sc) => ({ ...sc, checked: true }));
    t.history = [
      {
        id: `h-${t.id}-1`,
        action: 'STARTED',
        operatorName: opName,
        operatorRole: opRole,
        timestamp: startTime,
        note: '开始执行结账检查与操作',
      },
      {
        id: `h-${t.id}-2`,
        action: 'COMPLETED',
        operatorName: opName,
        operatorRole: opRole,
        timestamp: endTime,
        note: remark,
      },
    ];
    void idx;
  };

  const completedLimit = baseTasks.length >= 15 ? 14 : 2;
  baseTasks.slice(0, completedLimit).forEach((t, idx) => {
    const matchedOp =
      OPERATORS.find(
        (op) => t.wmOwner === op.name || t.wmOwner.includes(op.name)
      ) ?? OPERATORS[1];
    const day =
      t.phase === 'D-1'
        ? '2026-12-31'
        : t.phase === 'D1'
        ? '2027-01-01'
        : '2027-01-04';
    const [hh, mm] = t.cutoffTime.split(':').map(Number);
    const execHour = String(Math.max(8, hh - (idx % 2 === 0 ? 0 : 1))).padStart(
      2,
      '0'
    );
    const execMin = String((mm + 42 - idx) % 60).padStart(2, '0');
    const startMin = String(Math.max(0, Number(execMin) - 14)).padStart(
      2,
      '0'
    );
    const startTs = `${day} ${execHour}:${startMin}:12`;
    const endTs = `${day} ${execHour}:${execMin}:48`;

    applyCompleted(
      t,
      idx,
      matchedOp.name,
      matchedOp.role,
      startTs,
      endTs,
      `2026-12 ${formatLabel} ${t.title} 已完成。`
    );
  });

  return baseTasks;
}

function seedArchivedFormatTasks(baseTasks: ClosingTask[]): ClosingTask[] {
  baseTasks.forEach((t, idx) => {
    const matchedOp =
      OPERATORS.find(
        (op) => t.wmOwner === op.name || t.wmOwner.includes(op.name)
      ) ?? OPERATORS[1];
    const day =
      t.phase === 'D-1'
        ? '2026-11-30'
        : t.phase === 'D1'
        ? '2026-12-01'
        : '2026-12-02';
    const [hh, mm] = t.cutoffTime.split(':').map(Number);
    const execHour = String(Math.max(8, hh - (idx % 2 === 0 ? 0 : 1))).padStart(
      2,
      '0'
    );
    const execMin = String((mm + 42 - idx) % 60).padStart(2, '0');
    const startMin = String(Math.max(0, Number(execMin) - 14)).padStart(
      2,
      '0'
    );
    const startTs = `${day} ${execHour}:${startMin}:12`;
    const endTs = `${day} ${execHour}:${execMin}:48`;

    t.status = TaskStatus.COMPLETED;
    t.startedBy = matchedOp.name;
    t.startedAt = startTs;
    t.executedBy = matchedOp.name;
    t.executedByRole = matchedOp.role;
    t.executedAt = endTs;
    t.remark = '2026-11历史结账例行检查通过，已完成关账操作。';
    t.subChecks = t.subChecks.map((sc) => ({ ...sc, checked: true }));
    t.history = [
      {
        id: `nov-h-${t.id}-1`,
        action: 'STARTED',
        operatorName: matchedOp.name,
        operatorRole: matchedOp.role,
        timestamp: startTs,
        note: '启动当期结账任务',
      },
      {
        id: `nov-h-${t.id}-2`,
        action: 'COMPLETED',
        operatorName: matchedOp.name,
        operatorRole: matchedOp.role,
        timestamp: endTs,
        note: t.remark,
      },
    ];
  });
  return baseTasks;
}

const CHILD_TOOL_OVERRIDES: Record<string, string> = {
  'sc-7-1': '查看报表：库存账期间汇总表',
  'sc-7-2': '查看报表：以销定采明细表',
  'sc-7-3': '查看报表：FIP库存账数量余额对账表(OIC)',
  'sc-7-4': '查看报表：FIP库存账数量发生额对账表(OIC)',
  'sc-8-1': '查看报表：库存事务流水明细表',
  'sc-8-2': '查看报表：库存快照明细表（含导出）',
  'sc-8-3': '查看报表：库存事务流水明细表',
  'sc-8-4': '查看报表：FIP库存发生额与明细账对账表',
};

const CHILD_OWNER_OVERRIDES: Record<string, string> = {
  'sc-7-1': 'Lydia Lv',
  'sc-7-2': 'Sakina Wu',
  'sc-7-3': 'Lydia Lv',
  'sc-7-4': 'Sakina Wu',
  'sc-8-1': 'Lydia Lv',
  'sc-8-2': 'Sakina Wu',
  'sc-8-3': 'Lydia Lv',
  'sc-8-4': 'Sakina Wu',
};

export function getSemiAutoReportResult(
  task: Pick<
    ClosingTask,
    'id' | 'parentId' | 'title' | 'checkTools' | 'executorScript'
  >
): string {
  const id = task.id;
  const pid = task.parentId;
  const title = task.title ?? '';
  const tools = task.checkTools ?? '';
  const script = task.executorScript ?? '';

  if (
    script === '执行科目余额查询报表' ||
    id === 'T-17' ||
    id === 'sc-17-1' ||
    pid === 'T-17' ||
    title.includes('销项税/进项税转出') ||
    tools.includes('科目余额查询报表')
  ) {
    return '余额：0.00 元';
  }
  if (script === '执行明细账明细查询报表') {
    return '未生成凭证记录：0 条';
  }
  if (script === '执行凭证明细查询报表') {
    return '未过账凭证：0 条';
  }
  if (script === '执行SBL月结关闭程序') {
    return 'SBL期间状态：可关闭';
  }
  if (
    script === '执行DCM期间开启检查程序' ||
    id === 'T-06' ||
    id === 'sc-6-1' ||
    pid === 'T-06'
  ) {
    return '报表期间状态：已开启';
  }
  if (
    script === '执行库存账进销存一致性检查报表' ||
    id === 'T-07' ||
    id === 'sc-7-1' ||
    pid === 'T-07'
  ) {
    return '库存差异余额：0.00 元';
  }
  if (
    script === '执行库存账负库存及成本差异检查报表' ||
    id === 'T-08' ||
    id === 'sc-8-1' ||
    pid === 'T-08'
  ) {
    return '负库存余额：0.00 元';
  }
  if (
    script === '执行关联交易月末对账检查报表' ||
    id === 'T-11' ||
    id === 'sc-11-1' ||
    pid === 'T-11'
  ) {
    return '对账差异余额：0.00 元';
  }
  return '报表余额：0.00 元';
}

export function getSemiAutoReportUrl(
  task: Pick<ClosingTask, 'id' | 'taskCode' | 'module'>,
  periodId: string
): string {
  const cleanPeriod = periodId.replace(/[^0-9a-zA-Z-]/g, '') || '2026-12';
  const rawCode = (task.taskCode || task.id).replace(/[^0-9a-zA-Z_-]/g, '');
  const mod = (task.module || 'FIP').toLowerCase();
  return `https://fip-bi.internal/reports/${cleanPeriod}/${mod}/${rawCode}`;
}

function expandSubChecksToChildTasks(
  parentTasks: ClosingTask[],
  periodId: string
): ClosingTask[] {
  const result: ClosingTask[] = [];
  for (const parent of parentTasks) {
    const parentMode = formatTaskMode(parent.operationMode);
    const parentIsAuto = parentMode === '自动';
    const parentIsSemiAuto = parentMode === '半自动';
    const defaultAutoStatus =
      parentIsAuto && parent.status === TaskStatus.COMPLETED
        ? parent.autoStatus ?? '正常'
        : null;
    const defaultReportResult =
      parentIsSemiAuto && parent.status === TaskStatus.COMPLETED
        ? parent.reportResult ?? getSemiAutoReportResult(parent)
        : null;

    const cleanParent: ClosingTask = {
      ...parent,
      parentId: null,
      autoStatus: defaultAutoStatus,
      reportResult: defaultReportResult,
      reportUrl:
        parentIsSemiAuto && parent.status === TaskStatus.COMPLETED
          ? parent.reportUrl ?? getSemiAutoReportUrl(parent, periodId)
          : null,
      subChecks: [],
    };
    result.push(cleanParent);

    const rawChildren = parent.subChecks ?? [];
    const children = parentMode !== '手工' ? rawChildren.slice(0, 1) : rawChildren;
    children.forEach((sc, idx) => {
      const isDone =
        parent.status === TaskStatus.COMPLETED ? true : sc.checked;
      const childAutoStatus =
        parentIsAuto && isDone ? parent.autoStatus ?? '正常' : null;
      const childReportResult =
        parentIsSemiAuto && isDone
          ? parent.reportResult ?? getSemiAutoReportResult(parent)
          : null;
      const childReportUrl =
        parentIsSemiAuto && isDone
          ? parent.reportUrl ??
            getSemiAutoReportUrl(
              {
                id: sc.id,
                taskCode: sc.id,
                module: parent.module,
              },
              periodId
            )
          : null;
      result.push({
        id: sc.id,
        parentId: parent.id,
        seq: idx + 1,
        workdayLabel: parent.workdayLabel,
        phase: parent.phase,
        cutoffTime: parent.cutoffTime,
        system: parent.system,
        module: parent.module,
        moduleName: parent.moduleName,
        title: sc.label,
        description: sc.label,
        checkpoint: parent.checkpoint,
        dependencyIds: [],
        dependencyLabel: '/',
        estimatedDuration: parent.estimatedDuration === '/' ? '30m' : parent.estimatedDuration,
        checkTools: CHILD_TOOL_OVERRIDES[sc.id] ?? parent.checkTools,
        requiresLeadCheck: parent.requiresLeadCheck,
        operationMode: parent.operationMode,
        autoStatus: childAutoStatus,
        reportResult: childReportResult,
        reportUrl: childReportUrl,
        hardControl: parent.hardControl,
        wmTeam: parent.wmTeam,
        wmOwner: CHILD_OWNER_OVERRIDES[sc.id] ?? parent.wmOwner,
        status: isDone ? TaskStatus.COMPLETED : TaskStatus.PENDING,
        executedBy: isDone ? parent.executedBy ?? parent.startedBy ?? 'Ada Dai' : null,
        executedByRole: isDone ? parent.executedByRole : null,
        executedAt: isDone ? parent.executedAt ?? parent.startedAt ?? null : null,
        startedBy: isDone ? parent.startedBy ?? parent.executedBy ?? 'Ada Dai' : null,
        startedAt: isDone ? parent.startedAt ?? parent.executedAt ?? null : null,
        remark: '',
        subChecks: [],
        history: [],
      });
    });
  }

  const defaultCodes = computeDefaultTaskCodeMap(result);
  return result.map((t) => {
    const resolvedCode = t.taskCode ?? defaultCodes.get(t.id) ?? '';
    const isSemiAutoDone =
      formatTaskMode(t.operationMode) === '半自动' &&
      t.status === TaskStatus.COMPLETED;
    return {
      ...t,
      taskCode: resolvedCode,
      businessFormat: t.businessFormat ?? 'ALL',
      executorScript: t.executorScript ?? getDefaultExecutorScript(t),
      wmOwner: normalizeClosingRole(t.wmOwner),
      reportUrl: isSemiAutoDone
        ? getSemiAutoReportUrl(
            { id: t.id, taskCode: resolvedCode, module: t.module },
            periodId
          )
        : t.reportUrl ?? null,
    };
  });
}

export function createInitialFormatTasks(
  periodId: string,
  formatId: BusinessFormatId
): ClosingTask[] {
  const raw =
    formatId === 'COMMUNITY_STORE' || formatId === 'HYPER'
      ? createBase20Tasks()
      : createSamsTasks();
  const formatLabel =
    BUSINESS_FORMATS.find((f) => f.id === formatId)?.label ?? formatId;
  const seeded =
    periodId === '2026-11'
      ? seedArchivedFormatTasks(raw)
      : seedActiveFormatTasks(raw, formatLabel);
  return expandSubChecksToChildTasks(seeded, periodId);
}

function buildActiveDecember2026Period(): ClosingPeriodData {
  return {
    periodId: '2026-12',
    periodLabel: '2026年12月',
    isArchived: false,
    dateMapping: getDefaultDateMappingForPeriod('2026-12'),
    tasksByFormat: {
      COMMUNITY_STORE: createInitialFormatTasks('2026-12', 'COMMUNITY_STORE'),
      SAMS: createInitialFormatTasks('2026-12', 'SAMS'),
      HYPER: createInitialFormatTasks('2026-12', 'HYPER'),
    },
  };
}

function buildArchivedNovember2026Period(): ClosingPeriodData {
  return {
    periodId: '2026-11',
    periodLabel: '2026年11月',
    isArchived: true,
    dateMapping: getDefaultDateMappingForPeriod('2026-11'),
    tasksByFormat: {
      COMMUNITY_STORE: createInitialFormatTasks('2026-11', 'COMMUNITY_STORE'),
      SAMS: createInitialFormatTasks('2026-11', 'SAMS'),
      HYPER: createInitialFormatTasks('2026-11', 'HYPER'),
    },
  };
}

export function createInitialPeriods(): ClosingPeriodData[] {
  return [buildActiveDecember2026Period(), buildArchivedNovember2026Period()];
}
