import assert from 'node:assert/strict';
import test from 'node:test';
import { validateOpsPageSpec } from './validate-ops-page-spec.mjs';
import { repairOpsPageSpec } from './lib/spec-repair.mjs';

function malformedSpec() {
  return {
    schemaVersion: 1,
    status: 'ready',
    runtime: 'ops-page-spec',
    metadata: { changeId: 'repair-fixture', title: '渠道查询', family: 'list', request: '渠道查询' },
    shell: { projectKey: 'merchant-service', group: '查询', pageKey: 'repair-fixture' },
    list: {
      query: { fields: [
        { key: 'field1', label: '渠道名称', control: 'input' },
        { key: 'field1', label: '创建时间', control: 'input' },
      ] },
      table: {
        rowKey: 'field3',
        title: '渠道查询',
        columns: [
          { key: 'field1', title: '渠道名称', format: 'text' },
          { key: 'field2', title: '创建时间', format: 'text' },
          { key: 'field3', title: '操作（详情）', format: 'text' },
        ],
        rows: [{ field1: '银联商务', field2: '2026-11-23', field3: '详情' }],
        detail: { title: '渠道详情', groups: [{ key: 'basic', title: '基本信息', fields: [
          { key: 'field1', label: '渠道名称' },
          { key: 'field3', label: '详情' },
        ] }] },
      },
    },
  };
}

test('repairs field keys, bindings, action columns, row key and inferred formats once', () => {
  const { spec, repairs } = repairOpsPageSpec(malformedSpec());
  const result = validateOpsPageSpec(spec);
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.equal(spec.list.query.fields[0].key, spec.list.table.columns[0].key);
  assert.equal(spec.list.query.fields[1].control, 'date-range');
  assert.equal(spec.list.table.columns[1].format, 'date');
  assert.equal(spec.list.table.columns.length, 2);
  assert.equal(spec.list.table.rowKey, spec.list.table.columns[0].key);
  assert.equal(spec.list.table.detail.groups[0].fields.length, 1);
  assert(repairs.length >= 4);
  assert(spec.list.table.rows[0][spec.list.table.columns[0].key]);
});

test('keeps shared query and table keys while removing colon action labels', () => {
  const input = malformedSpec();
  input.list.query.fields[0] = { key: 'region', label: '食品地区', control: 'input' };
  input.list.table.columns = [
    { key: 'region', title: '发货地区', format: 'text' },
    { key: 'action', title: '操作：查看详情', format: 'text' },
  ];
  input.list.table.rows = [{ region: '华东', action: '详情' }];
  input.list.table.rowKey = 'region';
  const { spec } = repairOpsPageSpec(input);
  assert.deepEqual(spec.list.table.columns.map(column => column.title), ['发货地区']);
  assert.equal(spec.list.table.columns[0].key, 'region');
  assert.equal(spec.list.table.rows[0].region, '华东');
});

test('maps rows from original keys before repaired keys when keys collide', () => {
  const input = malformedSpec();
  input.list.query.fields = [{ key: 'name', label: '代理商名称', control: 'input' }];
  input.list.table.columns = [
    { key: 'field1', title: '代理商名称', format: 'text' },
    { key: 'name', title: '名称', format: 'text' },
  ];
  input.list.table.rows = [{ field1: '代理商 A', name: '展示名称 B' }];
  input.list.table.rowKey = 'field1';
  const { spec } = repairOpsPageSpec(input);
  assert.equal(spec.list.table.rows[0].name, '代理商 A');
  const secondKey = spec.list.table.columns[1].key;
  assert.notEqual(secondKey, 'name');
  assert.equal(spec.list.table.rows[0][secondKey], '展示名称 B');
});
