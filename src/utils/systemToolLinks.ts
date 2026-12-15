import { ClosingTask, FipModule } from '../types/closing';

export interface SystemToolLink {
  id: string;
  kind: 'report' | 'action';
  label: string;
  systemName: string;
  targetPath: string;
  description: string;
  sampleColumns?: string[];
  sampleRows?: string[][];
}

const MODULE_PATH_PREFIX: Record<FipModule, string> = {
  [FipModule.SBL]: 'sbl',
  [FipModule.AR]: 'ar',
  [FipModule.AP]: 'ap',
  [FipModule.IC]: 'ic',
  [FipModule.VA]: 'va',
  [FipModule.DCM]: 'dcm',
  [FipModule.INV]: 'inv',
};

export function getTaskToolLinks(
  task: ClosingTask,
  allTasks?: ClosingTask[]
): SystemToolLink[] {
  const modPrefix = MODULE_PATH_PREFIX[task.module] ?? 'fip';

  // Specific child task mappings for T-07 and T-08
  if (task.id.startsWith('sc-7-') && allTasks) {
    const parent = allTasks.find((t) => t.id === 'T-07');
    if (parent) {
      const parentLinks = getTaskToolLinks(parent);
      const idx = Number(task.id.split('-').pop()) - 1;
      if (!Number.isNaN(idx) && parentLinks[idx]) {
        return [parentLinks[idx]];
      }
    }
  }

  if (task.id.startsWith('sc-8-') && allTasks) {
    const parent = allTasks.find((t) => t.id === 'T-08');
    if (parent) {
      const parentLinks = getTaskToolLinks(parent);
      const idx = Number(task.id.split('-').pop()) - 1;
      if (idx === 0 || idx === 2) return [parentLinks[0]];
      if (idx === 1) return [parentLinks[1]];
      if (parentLinks[2]) return [parentLinks[2]];
    }
  }

  if (task.id === 'T-07') {
    return [
      {
        id: 't7-rep-1',
        kind: 'report',
        label: '库存账期间汇总表',
        systemName: 'FIP 库存核算报表中心',
        targetPath: '/fip/inv/reports/period-summary',
        description: '核对库存账期间汇总表与库存事务流水进销存一致性。',
        sampleColumns: ['仓库/业态', '期初数量', '本期入库', '本期出库', '期末余额', '流水核对'],
        sampleRows: [
          ['Community Store 华东仓', '128,450', '46,210', '44,890', '129,770', '一致'],
          ['Community Store 华南仓', '94,120', '31,040', '29,880', '95,280', '一致'],
          ['Community Store 华北仓', '76,300', '22,410', '21,950', '76,760', '一致'],
        ],
      },
      {
        id: 't7-rep-2',
        kind: 'report',
        label: '以销定采明细表',
        systemName: 'FIP 寄售业务对账报表',
        targetPath: '/fip/inv/reports/consignment-match',
        description: '检查寄售业务采购入库数量/金额与销售出库匹配情况。',
        sampleColumns: ['供应商编码', '寄售销售数量', '寄售采购匹配', '差异数量', '处置状态'],
        sampleRows: [
          ['V-100284', '18,420', '18,420', '0', '已匹配'],
          ['V-100519', '9,105', '9,105', '0', '已匹配'],
        ],
      },
      {
        id: 't7-rep-3',
        kind: 'report',
        label: 'FIP库存账数量余额对账表(OIC)',
        systemName: 'OIC 业财对账平台',
        targetPath: '/oic/inv/balance-reconcile',
        description: '核对FIP期末库存账数量与业务WMS期末库存数量一致性。',
        sampleColumns: ['公司代码', 'FIP期末数量', '业务期末数量', '差异数量', '对账结论'],
        sampleRows: [
          ['CN01', '301,810', '301,810', '0', '无差异'],
          ['CN02', '184,220', '184,195', '+25', '待核查'],
        ],
      },
      {
        id: 't7-rep-4',
        kind: 'report',
        label: 'FIP库存账数量发生额对账表(OIC)',
        systemName: 'OIC 业财对账平台',
        targetPath: '/oic/inv/movement-reconcile',
        description: '核对期间库存发生额与业务库存发生额一致性。',
        sampleColumns: ['公司代码', 'FIP本期发生', '业务本期发生', '差异', '对账结论'],
        sampleRows: [
          ['CN01', '99,660', '99,660', '0', '无差异'],
          ['CN02', '62,410', '62,410', '0', '无差异'],
        ],
      },
    ];
  }

  if (task.id === 'T-08') {
    return [
      {
        id: 't8-rep-1',
        kind: 'report',
        label: '库存事务流水明细表',
        systemName: 'FIP 库存核算报表中心',
        targetPath: '/fip/inv/reports/transaction-ledger',
        description: '核查库存账期末负库存与库存流水明细记录。',
        sampleColumns: ['单据编号', '交易类型', '门店/仓库', '数量', '明细账状态'],
        sampleRows: [
          ['INV-202612-8821', '门店调拨出库', 'CS-SZ-019', '-120', '已入明细账'],
          ['INV-202612-8822', '采购收货入库', 'CS-SH-042', '+360', '已入明细账'],
        ],
      },
      {
        id: 't8-rep-2',
        kind: 'report',
        label: '库存快照明细表(含导出)',
        systemName: 'FIP 库存快照中心',
        targetPath: '/fip/inv/reports/snapshot-export',
        description: '导出并分析库存账成本差异发生额及期末负库存风险。',
        sampleColumns: ['物料类别', '期末库存数量', '成本差异发生额', '负库存SKU数'],
        sampleRows: [
          ['生鲜商品', '48,920', '¥1,240.50', '0'],
          ['快消日百', '252,890', '¥0.00', '0'],
        ],
      },
      {
        id: 't8-rep-3',
        kind: 'report',
        label: 'FIP库存发生额与明细账对账表',
        systemName: 'FIP 业财对账中心',
        targetPath: '/fip/inv/reports/sbl-reconcile',
        description: '检查库存相关明细账与SAP凭证一致性。',
        sampleColumns: ['科目代码', '库存发生额', 'SBL明细账', 'SAP凭证', '状态'],
        sampleRows: [
          ['1405010000 库存商品', '¥8,420,110.00', '¥8,420,110.00', '¥8,420,110.00', '一致'],
        ],
      },
    ];
  }

  if (task.id === 'T-11') {
    return [
      {
        id: 't11-rep-1',
        kind: 'report',
        label: '关联交易月末对账报表',
        systemName: 'FIP IC 对账报表中心',
        targetPath: '/fip/ic/reports/month-end-reconcile',
        description: '查看关联交易月末对账明细报表及汇总报表，排查开票前/付款前/付款后对账失败单据。',
        sampleColumns: ['对账环节', '关联单据数', '通过数', '异常数', '规则状态'],
        sampleRows: [
          ['开票前对账', '1,420', '1,420', '0', '全部通过'],
          ['付款前对账', '980', '980', '0', '全部通过'],
          ['付款后对账', '845', '845', '0', '全部通过'],
        ],
      },
      {
        id: 't11-act-1',
        kind: 'action',
        label: 'IC期间管理执行页',
        systemName: 'FIP 会计期间控制中心',
        targetPath: '/fip/ic/period-control',
        description: '联动打开关联交易（IC）期间控制页面，支持系统强控检查及关闭操作。',
      },
    ];
  }

  if (task.id === 'T-15') {
    return [
      {
        id: 't15-act-1',
        kind: 'action',
        label: '增值税结转执行页',
        systemName: 'FIP 税务月结作业中心',
        targetPath: '/fip/sbl/vat-carryover-job',
        description: '直接联动运行“增值税月结结转”批处理程序，生成销项税/进项税转出分录。',
      },
    ];
  }

  if (task.id === 'T-16') {
    return [
      {
        id: 't16-act-1',
        kind: 'action',
        label: '发票比对工作台',
        systemName: 'FIP 进项税比对中心',
        targetPath: '/fip/sbl/vat-input-reconcile',
        description: '获取发票中心本期勾选来源FIP的可抵扣发票有效税额并进行比对。',
      },
      {
        id: 't16-rep-1',
        kind: 'report',
        label: '凭证明细查询报表',
        systemName: 'FIP 明细账报表中心',
        targetPath: '/fip/sbl/reports/voucher-detail?account=2203010100',
        description: '查询科目=2203010100（应交税费-增值税-增值税进项）、状态=已过账的结转凭证。',
        sampleColumns: ['会计科目', '发票中心勾选税额', '明细账进项结转', '差异金额', '状态'],
        sampleRows: [
          ['2203010100 增值税进项', '¥1,284,590.32', '¥1,284,590.32', '¥0.00', '无差异'],
        ],
      },
    ];
  }

  if (task.id === 'T-17') {
    return [
      {
        id: 't17-rep-1',
        kind: 'report',
        label: '科目余额查询报表',
        systemName: 'FIP 明细账报表中心',
        targetPath: '/fip/sbl/reports/account-balance',
        description: '查看增值税销项税/进项税转出科目期末余额是否为 0。',
        sampleColumns: ['科目代码', '科目名称', '本期借方', '本期贷方', '期末余额'],
        sampleRows: [
          ['2203010500', '应交税费-增值税-转出未交增值税', '¥2,418,300.00', '¥2,418,300.00', '¥0.00'],
        ],
      },
    ];
  }

  if (task.id === 'T-18') {
    return [
      {
        id: 't18-rep-1',
        kind: 'report',
        label: '明细账明细查询报表',
        systemName: 'FIP 明细账报表中心',
        targetPath: '/fip/sbl/reports/sbl-unposted-check',
        description: '排查当月已生成明细账但尚未生成会计凭证的异常单据。',
        sampleColumns: ['业务模块', '明细账记录数', '未生成凭证数', '强控校验'],
        sampleRows: [
          ['AR / AP / IC / INV', '42,890', '0', '校验通过'],
        ],
      },
    ];
  }

  if (task.id === 'T-19') {
    return [
      {
        id: 't19-rep-1',
        kind: 'report',
        label: '凭证明细查询报表',
        systemName: 'FIP 明细账报表中心',
        targetPath: '/fip/sbl/reports/voucher-unposted-check',
        description: '排查已生成凭证但尚未完成过账的异常凭证。',
        sampleColumns: ['凭证类别', '总凭证数', '未过账凭证数', '强控校验'],
        sampleRows: [
          ['FIP 自动过账凭证', '18,640', '0', '校验通过'],
        ],
      },
    ];
  }

  // Click-to-execute period open/close tasks or general tasks
  const isPeriodAction =
    task.title.includes('期间打开') || task.title.includes('期间关闭');

  if (isPeriodAction) {
    const actionLabel = task.title.includes('期间打开')
      ? `${task.module}期间开启页`
      : `${task.module}期间关闭页`;
    return [
      {
        id: `${task.id}-act`,
        kind: 'action',
        label: actionLabel,
        systemName: 'FIP 会计期间控制中心',
        targetPath: `/fip/${modPrefix}/period-control`,
        description: `点击直接跳转至 ${task.module}（${task.moduleName}）会计期间控制执行页，完成期间状态切换。`,
      },
    ];
  }

  if (task.checkTools.includes('查看报表')) {
    return [
      {
        id: `${task.id}-rep`,
        kind: 'report',
        label: `${task.module}核对报表`,
        systemName: 'FIP 报表中心',
        targetPath: `/fip/${modPrefix}/reports/closing-check`,
        description: task.checkTools,
        sampleColumns: ['核对项目', '检查结果', '状态'],
        sampleRows: [[task.title, '待核查', '就绪']],
      },
    ];
  }

  if (task.parentId && allTasks) {
    const parent = allTasks.find((t) => t.id === task.parentId);
    if (parent && task.checkTools === parent.checkTools) {
      const parentLinks = getTaskToolLinks(parent);
      if (parentLinks.length > 0) return [parentLinks[0]];
    }
  }

  return [
    {
      id: `${task.id}-act`,
      kind: 'action',
      label: `${task.module}作业执行页`,
      systemName: 'FIP 作业控制台',
      targetPath: `/fip/${modPrefix}/closing-workbench`,
      description: `联动进入 ${task.module} 月结作业页面执行相关操作。`,
    },
  ];
}

export function getSubCheckLinkedTool(
  task: ClosingTask,
  subCheckIndex: number
): SystemToolLink | null {
  const links = getTaskToolLinks(task);
  if (links.length === 0) return null;

  if (task.id === 'T-07') {
    // Sub-check 1 -> rep-1 (库存账期间汇总表)
    // Sub-check 2 -> rep-2 (以销定采明细表)
    // Sub-check 3 -> rep-3 (FIP库存账数量余额对账表)
    // Sub-check 4 -> rep-4 (FIP库存账数量发生额对账表)
    return links[subCheckIndex] ?? links[0];
  }

  if (task.id === 'T-08') {
    if (subCheckIndex === 0 || subCheckIndex === 2) return links[0];
    if (subCheckIndex === 1) return links[1];
    return links[2] ?? links[0];
  }

  return links[0];
}
