import assert from 'node:assert/strict';
import test from 'node:test';
import {
  composeListWithDetail,
  executeListRecipes,
  generateDetailDrawer,
  generateAsyncOptions,
  generateBatchTools,
  generateFileTransfer,
  generateFormModal,
  generateListSummary,
  generateManagementList,
  generateRowActionConfirm,
  recipeExecutorIds,
} from './lib/recipe-executors.mjs';

const input = {
  title: '宠物食品发货管理查询',
  queryFields: [
    { key: 'foodName', label: '食品名称', control: 'input' },
    { key: 'shipmentRegion', label: '食品地区', control: 'input' },
  ],
  tableFields: [
    { key: 'shipmentNo', label: '发货编号', format: 'text' },
    { key: 'foodName', label: '食品名称', format: 'text' },
  ],
  rowKey: 'shipmentNo',
  rows: [{ shipmentNo: 'SHP-001', foodName: '成犬粮' }],
  detail: {
    title: '宠物食品发货管理查询详情',
    groups: [{ key: 'basic', title: '基本信息', fields: [{ key: 'shipmentNo', label: '发货编号', format: 'text' }] }],
  },
};

test('management-list and detail-drawer compose the standard list slots', () => {
  const base = generateManagementList(input);
  const detail = generateDetailDrawer(input.detail);
  const composed = composeListWithDetail(base, detail);
  const result = executeListRecipes(['management-list', 'detail-drawer'], input);
  assert.deepEqual(result.executed, ['management-list', 'detail-drawer']);
  assert.deepEqual(result.list, composed);
  assert.equal(result.list.query.columns, 3);
  assert.deepEqual(result.list.query.fields.map(field => field.key), ['foodName', 'shipmentRegion']);
  assert.equal(result.list.table.rowKey, 'shipmentNo');
  assert.deepEqual(result.list.table.columns.map(column => column.key), ['shipmentNo', 'foodName']);
  assert.equal(result.list.table.detail.title, '宠物食品发货管理查询详情');
  assert.deepEqual(result.list.table.detail.groups[0].fields, [{ key: 'shipmentNo', label: '发货编号' }]);
});

test('recipe executor preserves the standard list fallback boundary', () => {
  assert.equal(executeListRecipes(['detail-drawer'], input), null);
  assert.deepEqual(recipeExecutorIds(), [
    'management-list', 'form-modal', 'detail-drawer', 'row-action-confirm',
    'batch-tools', 'list-summary', 'file-transfer', 'async-options',
  ]);
});

test('common list capability recipes produce executable Page Spec extensions', () => {
  const capabilityInput = {
    ...input,
    title: '商户列表',
    queryFields: [{ key: 'status', label: '状态', control: 'select', options: ['正常', '停用'] }],
    tableFields: [
      { key: 'id', label: '编号', format: 'text' },
      { key: 'amount', label: '金额', format: 'amount', unit: '元' },
    ],
    rowKey: 'id',
    create: { label: '新增', presentation: 'modal', form: { title: '新增商户', fields: [{ key: 'status', label: '状态', control: 'select', options: ['正常', '停用'] }] } },
    rowActions: [{ key: 'disable', label: '禁用', danger: true, patch: { status: '停用' } }],
    batchActions: [{ key: 'batch-disable', label: '批量禁用', danger: true, patch: { status: '停用' } }],
    selection: { enabled: true, keyField: 'id' },
    statistics: [{ key: 'amount', label: '总金额', aggregate: 'sum', format: 'amount', unit: '元', precision: 2 }],
    upload: { label: '上传文件', accept: '.csv', fileName: '商户列表-上传文件' },
    export: { label: '导出', scope: 'all', fileName: '商户列表.csv' },
    asyncFields: [{ key: 'status', label: '状态' }],
    asyncOptions: { status: [{ label: '正常', value: '正常' }] },
  };
  assert.deepEqual(generateFormModal(capabilityInput).form.fields.map(field => field.key), ['status']);
  assert.equal(generateRowActionConfirm(capabilityInput)[0].confirm.title, '确认禁用');
  assert.equal(generateBatchTools(capabilityInput).selection.enabled, true);
  assert.equal(generateListSummary(capabilityInput).statistics[0].aggregate, 'sum');
  assert.equal(generateFileTransfer(capabilityInput).upload.accept, '.csv');
  assert.equal(generateAsyncOptions(capabilityInput)[0].control, 'async-select');
  const result = executeListRecipes([
    'management-list', 'form-modal', 'row-action-confirm', 'batch-tools',
    'list-summary', 'file-transfer', 'async-options',
  ], capabilityInput);
  assert.deepEqual(result.executed, [
    'management-list', 'form-modal', 'row-action-confirm', 'batch-tools',
    'list-summary', 'file-transfer', 'async-options',
  ]);
  assert.equal(result.list.table.create.label, '新增');
  assert.equal(result.list.table.rowActions[0].confirm.title, '确认禁用');
  assert.equal(result.list.table.selection.keyField, 'id');
  assert.equal(result.list.table.statistics[0].key, 'amount');
  assert.equal(result.list.table.upload.fileName, '商户列表-上传文件');
  assert.equal(result.list.query.fields[0].control, 'async-select');
});
