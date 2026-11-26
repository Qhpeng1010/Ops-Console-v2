#!/usr/bin/env node
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadRouteResources, resolveOpsPageRoute, stripArtifactCreationPhrase } from './lib/ops-page-routing.mjs';
import { validateOpsPageSpec } from './validate-ops-page-spec.mjs';
import { buildOpsPageSpec } from './build-ops-page-spec.mjs';
import { executeListRecipes } from './lib/recipe-executors.mjs';
import { normalizeFieldLabel, stableFieldKey } from './lib/field-keys.mjs';
import { repairOpsPageSpec } from './lib/spec-repair.mjs';

const skillRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const knownFields = [
  { labels: ['商品名称'], key: 'productName', control: 'input', format: 'text' },
  { labels: ['交易时间'], key: 'transactionTime', control: 'date-range', format: 'date' },
  { labels: ['时间'], key: 'time', control: 'date-range', format: 'date' },
  { labels: ['交易ID', '交易 ID'], key: 'transactionId', control: 'input', format: 'text' },
  { labels: ['渠道商编', '渠道商编号'], key: 'channelMerchantNo', control: 'input', format: 'text' },
  { labels: ['渠道名称'], key: 'channelName', control: 'input', format: 'text' },
  { labels: ['交易类型'], key: 'transactionType', control: 'select', format: 'category', options: ['消费', '退款', '撤销', '预授权'] },
  { labels: ['分账商户名称'], key: 'splitMerchantName', control: 'input', format: 'text' },
  { labels: ['分账类型'], key: 'splitType', control: 'select', format: 'category', options: ['按比例分账', '按金额分账', '自动分账', '手动分账'] },
  { labels: ['分账ID', '分账 ID'], key: 'splitId', control: 'input', format: 'text' },
  { labels: ['入账方信息描述'], key: 'beneficiaryDescription', control: 'input', format: 'text' },
  { labels: ['食品地区', '发货地区'], key: 'shipmentRegion', control: 'input', format: 'text' },
  { labels: ['发货编号'], key: 'shipmentNo', control: 'input', format: 'text' },
  { labels: ['食品名称'], key: 'foodName', control: 'input', format: 'text' },
  { labels: ['食品类型'], key: 'foodType', control: 'input', format: 'text' },
  { labels: ['发货状态'], key: 'shipmentStatus', control: 'input', format: 'status' },
  { labels: ['操作人'], key: 'operator', control: 'input', format: 'text' },
  { labels: ['到货地区'], key: 'arrivalRegion', control: 'input', format: 'text' },
  { labels: ['商户编号', '商户ID', '用户ID', '编号', 'ID'], key: 'id', control: 'input', format: 'text' },
  { labels: ['商户名称', '用户名称', '客户名称', '名称'], key: 'name', control: 'input', format: 'text' },
  { labels: ['商户状态', '用户状态', '订单状态', '状态'], key: 'status', control: 'select', format: 'status', options: ['正常', '待审核', '启用', '停用'] },
  { labels: ['注册日期', '创建日期', '日期'], key: 'date', control: 'date', format: 'date' },
  { labels: ['创建时间', '提交时间', '更新时间'], key: 'createdAt', control: 'date', format: 'date' },
  { labels: ['手机号', '手机号码', '联系电话', '联系方式'], key: 'phone', control: 'input', format: 'text' },
  { labels: ['订单编号', '交易单号'], key: 'orderNo', control: 'input', format: 'text' },
  { labels: ['订单金额', '金额', '交易金额'], key: 'amount', control: 'number', format: 'amount', unit: '元' },
  { labels: ['类型', '反馈类型', '业务类型'], key: 'type', control: 'select', format: 'category', options: ['功能建议', '问题反馈', '投诉'] },
  { labels: ['备注', '描述', '内容'], key: 'description', control: 'textarea', format: 'text' },
  { labels: ['银行卡名称'], key: 'bankCardName', control: 'input', format: 'text' },
  { labels: ['银行卡编号'], key: 'bankCardNo', control: 'input', format: 'text' },
  { labels: ['开卡银行'], key: 'issuingBank', control: 'input', format: 'text' },
  { labels: ['开卡人姓名'], key: 'cardholderName', control: 'input', format: 'text' },
  { labels: ['开户行地址'], key: 'bankBranchAddress', control: 'input', format: 'text' },
  { labels: ['开户时间'], key: 'accountOpenedAt', control: 'date', format: 'date' },
  { labels: ['街道信息'], key: 'streetInfo', control: 'input', format: 'text' },
];
const genericAliases = new Set(['名称', '编号', '状态', '日期', 'ID', '类型', '金额']);

function option(args, name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] || '' : '';
}

function splitLabels(value) {
  return String(value || '')
    .replace(/[：:]/g, ',')
    .split(/[、,，；;]|以及|和|及|与/g)
    .map(item => item.trim())
    .filter(Boolean)
    .map(item => item.replace(/^(?:查询条件|表格字段|表格列|列表字段|字段|包含|包括|只包含|只展示|展示|显示)\s*/u, '').trim())
    .filter(Boolean);
}

function clause(request, section) {
  const patterns = section === 'query'
    ? [
      /(?:查询条件|筛选条件|搜索条件)\s*(?:只包含|包含|包括|按|支持按)?\s*([^。；;\n]+)/u,
      /(?:【条件】|\[条件\]|条件\s*[:：])\s*([^。；;\n]+)/u,
    ]
    : [
      /(?:表格字段|表格列|列表字段|表格)\s*(?:只展示|展示|显示|包含|包括)?\s*([^。；;\n]+)/u,
      /(?:【列表】|【列表字段】|\[列表\]|\[列表字段\]|列表\s*[:：])\s*([^。；;\n]+)/u,
    ];
  for (const pattern of patterns) {
    const match = request.match(pattern);
    if (match) {
      const body = match[1].split(/，(?=支持|并|使用|需要|可|允许|表格|查询)/u)[0];
      return splitLabels(body);
    }
  }
  return [];
}

function resolveField(label, index) {
  const normalized = normalizeFieldLabel(label);
  const found = knownFields.find(field => field.labels.some(alias => normalizeFieldLabel(alias) === normalized))
    || knownFields.find(field => field.labels.some(alias => !genericAliases.has(alias) && normalized.includes(normalizeFieldLabel(alias))));
  if (found) return { ...found, label };
  return { key: stableFieldKey(label), label, control: 'input', format: 'text' };
}

function uniqueFields(labels, indexByLabel) {
  const fields = labels.map((label, index) => resolveField(
    label,
    indexByLabel?.get(normalizeFieldLabel(label)) ?? index,
  ));
  const seen = new Set();
  return fields.filter(field => {
    if (seen.has(field.key)) return false;
    seen.add(field.key);
    return true;
  });
}

function requestNameSource(request) {
  return String(request || '')
    .replace(/^\s*(?:用|使用)\s*(?:Ops Console v2|ops-console-v2|ops-page-skill|yee-boss-html-page-skill|Yee Boss HTML)\s*/iu, '')
    .replace(/^\s*(?:新)?(?:生成|创建|制作|做)\s*(?:一个|一份|一张)?\s*/u, '')
    .replace(/^\s*(?:新增|新建)\s*(?:一个|一份|一张)?\s*/u, '')
    .trim();
}

function titleFrom(request) {
  const source = requestNameSource(request);
  const match = source.match(/^([^。；;\n]+?)(?:的)?(?:页面|界面|列表|管理页|管理后台|页)(?:页面|界面|列表|管理页|管理后台)?/u);
  if (match?.[1]) {
    const candidate = match[1].trim().replace(/的$/u, '');
    return /查询$/u.test(candidate) ? candidate : `${candidate}列表`;
  }
  const fallback = source.match(/([\u4e00-\u9fffA-Za-z0-9]{2,24})(?:列表|管理|查询)/u)?.[0];
  return fallback || '运营数据列表';
}

function menuGroupFromTitle(title) {
  const group = String(title || '').replace(/(?:查询|列表|页面|界面|管理页|页)$/u, '').trim();
  return group || '业务管理';
}

function sampleValue(field, rowIndex) {
  if (field.options?.length) return field.options[rowIndex % field.options.length];
  if (field.format === 'amount') return (rowIndex + 1) * 1250;
  if (field.format === 'date') return `2026-11-${String(rowIndex + 1).padStart(2, '0')}`;
  if (field.key === 'id') return `D${String(rowIndex + 1).padStart(6, '0')}`;
  if (field.key === 'phone') return `1380000${String(rowIndex + 1).padStart(4, '0')}`;
  return `${field.label}${rowIndex + 1}`;
}

function state(success, error = '保留输入并展示错误', recovery = '允许修正条件后重试') {
  return { pending: '显示加载状态并阻止重复操作', success, error, recovery };
}

function hasCreateIntent(request) {
  // “新增一个页面 / Change / 列表” describes the artifact, not a row form.
  const source = stripArtifactCreationPhrase(request)
    .replace(/(?:新增|新建|创建)\s*(?:一个\s*)?(?:Change|页面|列表|查询|模块|菜单)/giu, '');
  return /(?:新增|新建|创建|录入)[^。；;\n]{0,48}(?:弹窗|表单|Modal|字段|保存|提交|上传|配置)/iu.test(source)
    || /(?:支持|提供|列表操作|行操作)[^。；;\n]{0,48}(?:新增|新建|创建|录入)/iu.test(source);
}

function operationLabels(request, prefix = '') {
  const labels = ['禁用', '启用', '删除', '下线', '作废'];
  const rowRequest = prefix ? request : labels.reduce((source, label) => source.replaceAll(`批量${label}`, ''), request);
  return labels
    .filter(label => (prefix ? request : rowRequest).includes(`${prefix}${label}`))
    .map(label => `${prefix}${label}`);
}

function buildAction(label, tableFields, keyPrefix = '') {
  const actionType = label.replace(/^批量/u, '');
  const statusField = tableFields.find(field => field.format === 'status' || /状态/u.test(field.label));
  const statusValue = actionType === '禁用' ? '停用' : actionType === '启用' ? '正常' : actionType;
  return {
    key: `${keyPrefix}${stableFieldKey(label)}`,
    label,
    ...(actionType === '删除' ? { danger: true, remove: true } : actionType === '禁用' || actionType === '下线' || actionType === '作废' ? { danger: true } : {}),
    ...(statusField && actionType !== '删除' ? { patch: { [statusField.key]: statusValue } } : {}),
    confirm: {
      title: `确认${label}`,
      content: `确认对当前记录执行“${label}”吗？`,
      okText: '确认',
      cancelText: '取消',
    },
  };
}

function buildBatchActions(request, tableFields) {
  return operationLabels(request, '批量').map(label => buildAction(label, tableFields, 'batch-'));
}

function buildExport(title, scope = 'all') {
  return { label: '导出', scope, fileName: `${title || '列表'}.csv`, successMessage: '文件已生成' };
}

function buildFileTransfer(request, title) {
  const transfer = {};
  if (/上传文件|文件上传|上传/u.test(request)) {
    transfer.upload = { label: '上传文件', accept: '.csv,.xlsx,.xls', fileName: `${title || '列表'}-上传文件` };
  }
  if (/模板下载|导入模板/u.test(request)) {
    transfer.downloads = {
      template: { label: '下载模板', accept: 'text/csv', fileName: `${title || '列表'}-导入模板.csv`, content: '字段,示例\n',
      },
    };
  }
  if (/结果下载/u.test(request)) {
    transfer.downloads = {
      ...(transfer.downloads || {}),
      result: { label: '下载结果', accept: 'text/csv', fileName: `${title || '列表'}-处理结果.csv`, content: '结果\n',
      },
    };
  }
  if (/文件导出|导出/u.test(request)) transfer.export = buildExport(title);
  return transfer;
}

function buildStatistics(request, tableFields) {
  const amountField = tableFields.find(field => field.format === 'amount' || /金额|数额|价格|费用|售价|余额/u.test(field.label));
  const statistics = [];
  if (/总金额|金额合计/u.test(request)) {
    statistics.push({ key: amountField?.key || 'amount', label: '总金额', aggregate: 'sum', format: 'amount', unit: '元', precision: 2 });
  }
  if (/总数|数量汇总|合计|汇总|统计当前筛选结果/u.test(request) && !statistics.length) {
    statistics.push({ key: tableFields[0]?.key || 'id', label: '总数', aggregate: 'count', format: 'text' });
  }
  return statistics;
}

function buildAsyncFields(request, queryFields) {
  const candidates = [
    ...[...request.matchAll(/([\u4e00-\u9fffA-Za-z0-9_-]+)\s*(?:使用|采用|支持)(?:异步|远程)(?:选项|字典)/gu)].map(match => match[1]),
    ...splitLabels(request.match(/(?:异步字典|异步选项|远程选项|联动选项)\s*(?:字段|选项)?\s*[:：]?\s*([^。；;\n]+)/u)?.[1] || ''),
  ].map(normalizeFieldLabel);
  const knownLabels = new Set(queryFields.map(field => normalizeFieldLabel(field.label)));
  const labels = candidates.filter(label => knownLabels.has(label));
  return queryFields.filter(field => labels.includes(normalizeFieldLabel(field.label)) || (!labels.length && field.control === 'select'));
}

function createSpec(changeId, request, route) {
  const queryLabels = clause(request, 'query');
  const tableLabels = clause(request, 'table').filter(label => !/^(?:操作|查看详情|详情|明细)(?:\s*[（(].*[）)])?$/u.test(label));
  const allLabels = [...queryLabels, ...tableLabels];
  const indexByLabel = new Map();
  allLabels.forEach(label => {
    const key = normalizeFieldLabel(label);
    if (!indexByLabel.has(key)) indexByLabel.set(key, indexByLabel.size);
  });
  const queryFields = uniqueFields(queryLabels.length ? queryLabels : ['关键词'], indexByLabel);
  const queryFieldByLabel = new Map(queryFields.map(field => [normalizeFieldLabel(field.label), field]));
  const tableFields = uniqueFields(tableLabels.length ? tableLabels : queryLabels.length ? queryLabels : ['编号', '名称', '状态'], indexByLabel)
    .map(field => queryFieldByLabel.get(normalizeFieldLabel(field.label)) || field);
  const stableKey = tableFields.find(field => /(?:id|no|code)$/iu.test(field.key) || /(?:ID|编号|编码|单号)$/u.test(field.label));
  if (!stableKey) tableFields.unshift(resolveField('编号', 0));
  const rowKey = stableKey?.key || tableFields[0].key;
  const title = titleFrom(request);
  const rows = Array.from({ length: 8 }, (_, index) => Object.fromEntries(tableFields.map(field => [field.key, sampleValue(field, index)])));
  const recipeIds = route?.route?.recipes?.map(recipe => recipe.id) || [];
  const actions = [
    { id: 'search', regionId: 'query', trigger: '提交查询条件或按回车', behavior: '按已提交条件过滤本地数据并回到第一页', states: state('显示匹配结果和总数') },
    { id: 'reset', regionId: 'query', trigger: '点击重置', behavior: '清空筛选条件并恢复第一页', states: state('恢复全部记录') },
    { id: 'paginate', regionId: 'results', trigger: '切换页码或每页条数', behavior: '保留查询条件读取目标页', states: state('显示目标页数据') },
  ];
  const hasCreate = recipeIds.includes('form-modal') || hasCreateIntent(request);
  const hasDetail = /详情|查看|明细/.test(request);
  if (hasCreate) actions.push({ id: 'create', regionId: 'results', trigger: '点击新增并提交表单', behavior: '校验字段、插入一条本地 mock 记录并刷新列表', states: state('关闭弹窗并展示新增记录', '保留填写内容并展示校验错误', '修正字段后重试') });
  if (hasDetail) actions.push({ id: 'view-detail', regionId: 'results', trigger: '点击查看详情', behavior: '打开当前记录的只读详情抽屉', states: state('展示完整详情', '展示读取错误', '关闭后重新打开') });
  const create = hasCreate ? {
    label: '新增',
    presentation: 'modal',
    form: {
      title: `新增${title.replace(/列表$/u, '')}`,
      fields: queryFields.map(field => ({
        key: field.key,
        label: field.label,
        control: field.control,
        ...(field.options ? { options: field.options.map(value => ({ label: value, value })) } : {}),
      })),
    },
  } : undefined;
  const detail = hasDetail ? {
    title: `${title.replace(/列表$/u, '')}详情`,
    groups: [{ key: 'basic', title: '基本信息', fields: tableFields }],
  } : undefined;
  const recipeInput = {
    queryFields,
    tableFields,
    rows,
    rowKey,
    title,
    create,
    detail,
    rowActions: recipeIds.includes('row-action-confirm') ? operationLabels(request).map(label => buildAction(label, tableFields)) : [],
    batchActions: recipeIds.includes('batch-tools') ? buildBatchActions(request, tableFields) : [],
    selection: recipeIds.includes('batch-tools') ? { enabled: true, keyField: rowKey } : undefined,
    statistics: recipeIds.includes('list-summary') ? buildStatistics(request, tableFields) : [],
    ...((recipeIds.includes('file-transfer') || recipeIds.includes('batch-tools')) ? buildFileTransfer(request, title) : {}),
    asyncFields: recipeIds.includes('async-options') ? buildAsyncFields(request, queryFields) : [],
  };
  const recipeResult = executeListRecipes(recipeIds, recipeInput);
  const list = recipeResult?.list || {
    query: { fields: queryFields.map(field => ({ key: field.key, label: field.label, control: field.control, ...(field.options ? { options: field.options.map(value => ({ label: value, value })) } : {}) })) },
    table: {
      rowKey,
      title,
      columns: tableFields.map(field => ({ key: field.key, title: field.label, format: field.format, ...(field.unit ? { unit: field.unit } : {}) })),
      rows,
      pageSize: 10,
      pageSizes: [10, 20, 50],
      ...(create ? { create } : {}),
      ...(detail ? { detail } : {}),
    },
  };
  const spec = {
    schemaVersion: 1,
    status: 'ready',
    runtime: 'ops-page-spec',
    metadata: { changeId, title, family: 'list', request },
    shell: { projectKey: 'merchant-service', projectName: '商户服务管理', group: menuGroupFromTitle(title), pageKey: changeId, brand: 'Ops Console v2' },
    list,
    assumptions: ['页面使用本地 mock 数据，未接入真实 API、认证和权限服务。', '字段和选项按自然语言中明确的业务信息生成，未明确的字段采用可替换演示值。'],
    decisions: [{ subject: '输出形态', choice: 'Ops Console v2 规则映射到本地 HTML Runtime', reason: '保留可直接打开的预览和真实交互，不依赖 MCP 或 Vue 构建环境。' }],
  };
  return { spec, executedRecipes: recipeResult?.executed || ['management-list'] };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('node scripts/generate-html-page.mjs --out changes/{change-id} (--request-file {request-file} | --request "自然语言需求")');
    return;
  }
  const outputArg = option(args, '--out');
  const requestArg = option(args, '--request-file');
  const inlineRequest = option(args, '--request');
  if (!outputArg || (!requestArg && !inlineRequest) || (requestArg && inlineRequest)) throw new Error('Use --out and exactly one of --request-file or --request; see --help.');
  const request = requestArg ? await readFile(resolve(requestArg), 'utf8') : inlineRequest;
  if (!request.trim()) throw new Error('Request file must not be empty.');
  const route = await resolveOpsPageRoute(request);
  if (route.status !== 'routed' || route.route.family !== 'list' || route.mode !== 'ops-page-spec') {
    throw new Error(`This HTML entry currently supports common list requests only; routed to ${route.route?.family || 'unknown'} / ${route.mode || 'unknown'}.`);
  }
  const routeResources = await loadRouteResources(route);
  const projectRoot = resolve(skillRoot, outputArg);
  try { await access(projectRoot); throw new Error(`Change already exists: ${projectRoot}`); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const changeId = basename(projectRoot);
  const generated = createSpec(changeId, request, route);
  const rawSpec = generated.spec;
  const repairResult = repairOpsPageSpec(rawSpec);
  const spec = repairResult.spec;
  const result = validateOpsPageSpec(spec);
  if (!result.valid) throw new Error(`Repaired Ops Page Spec is invalid:\n${result.errors.join('\n')}`);
  await mkdir(projectRoot, { recursive: true });
  await writeFile(resolve(projectRoot, '.gitignore'), 'dist/\nnode_modules/\n.preview-build-/\n');
  await writeFile(resolve(projectRoot, 'page-spec.json'), `${JSON.stringify(spec, null, 2)}\n`);
  await writeFile(resolve(projectRoot, 'generation-resources.json'), `${JSON.stringify({
    schemaVersion: 1,
    mode: route.mode,
    family: route.route.family,
    matchedRecipes: route.route.recipes,
    componentMappings: route.componentMappings,
    executedRecipes: generated.executedRecipes,
    repairs: repairResult.repairs,
    repairSummary: {
      strategy: 'single-pass-in-memory',
      count: repairResult.repairs.length,
      changes: repairResult.repairs,
    },
    resourcePlan: route.resourcePlan,
    componentResources: route.resources.components,
    loaded: routeResources.paths,
  }, null, 2)}\n`);
  console.log('Ops Page Spec validation passed.');
  await buildOpsPageSpec(resolve(projectRoot, 'page-spec.json'));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch(error => { console.error(`Ops Console v2 HTML generation failed: ${error.message}`); process.exitCode = 1; });
}

