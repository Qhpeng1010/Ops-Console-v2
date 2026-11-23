import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateOpsPageSpec } from './validate-ops-page-spec.mjs';
import { loadRouteResources, resolveOpsPageRoute } from './lib/ops-page-routing.mjs';
import { recipeExecutorIds } from './lib/recipe-executors.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const generator = resolve(root, 'scripts/generate-html-page.mjs');
const positionalKey = /^field(?:undefined|\d+)$/u;

const cases = [
  {
    name: 'management-list',
    request: '宠物食品发货管理查询页面，条件：食品名称、食品类型、食品地区、发货状态、操作人；列表：发货编号、食品名称、食品类型、发货地区、发货状态、操作人、到货地区',
    recipes: ['management-list'],
    executed: ['management-list'],
    excludedResources: /(?:context-packs|page-patterns)\/(?:detail|form)\.md|frontend\.md|module-page\.md/u,
  },
  {
    name: 'management-list-detail-drawer',
    request: '宠物食品发货管理查询页面，条件：食品名称、食品类型、食品地区、发货状态、操作人；列表：发货编号、食品名称、食品类型、发货地区、发货状态、操作人、到货地区、操作：详情',
    recipes: ['management-list', 'detail-drawer'],
    executed: ['management-list', 'detail-drawer'],
    requiredResources: [
      'modules/operations/execution/context-packs/detail.md',
      'modules/operations/design-system/page-patterns/detail.md',
      'modules/operations/design-system/director-rules/02-page-composition.md',
      'modules/operations/design-system/director-rules/03-interaction-quality.md',
    ],
  },
  {
    name: 'common-list-capabilities',
    request: '分账商户查询列表，条件：商户名称、状态、金额、渠道等级；列表：分账ID、商户名称、金额、状态；支持新增表单、禁用、批量禁用、批量导出、上传文件、异步选项、总金额',
    recipes: ['management-list', 'form-modal', 'batch-tools', 'file-transfer', 'async-options', 'list-summary', 'row-action-confirm'],
    executed: ['management-list', 'form-modal', 'row-action-confirm', 'batch-tools', 'list-summary', 'file-transfer', 'async-options'],
    requiredResources: [
      'modules/operations/execution/context-packs/form.md',
      'modules/operations/design-system/page-patterns/form.md',
    ],
    excludedResources: /(?:context-packs|page-patterns)\/detail\.md|frontend\.md|module-page\.md/u,
    capabilityBundle: true,
  },
];

async function temporary(t) {
  const dir = await mkdtemp(resolve(tmpdir(), 'ops-recipe-coverage-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

function generate(target, requestFile) {
  const result = spawnSync(process.execPath, [generator, '--out', target, '--request-file', requestFile], {
    cwd: root,
    encoding: 'utf8',
    timeout: 30000,
  });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  return result.stdout;
}

test('recipe coverage baseline includes every executable recipe', () => {
  const covered = new Set(cases.flatMap(recipeCase => recipeCase.recipes));
  assert.deepEqual([...covered].sort(), recipeExecutorIds().sort());
});

for (const recipeCase of cases) {
  test(`recipe coverage baseline: ${recipeCase.name}`, async t => {
    const dir = await temporary(t);
    const requestFile = resolve(dir, 'request.txt');
    const target = resolve(dir, recipeCase.name);
    await writeFile(requestFile, recipeCase.request);

    const route = await resolveOpsPageRoute(recipeCase.request);
    assert.equal(route.mode, 'ops-page-spec');
    assert.deepEqual(route.route.recipes.map(recipe => recipe.id), recipeCase.recipes);

    const resources = await loadRouteResources(route);
    assert.deepEqual(resources.paths, [...new Set([...route.resourcePlan.bootstrap, ...route.resourcePlan.selected])]);
    if (recipeCase.excludedResources) assert(!resources.paths.some(path => recipeCase.excludedResources.test(path)));
    for (const path of recipeCase.requiredResources || []) assert(resources.paths.includes(path), path);

    generate(target, requestFile);
    const spec = JSON.parse(await readFile(resolve(target, 'page-spec.json'), 'utf8'));
    const generation = JSON.parse(await readFile(resolve(target, 'generation-resources.json'), 'utf8'));
    const valid = validateOpsPageSpec(spec);
    assert.equal(valid.valid, true, valid.errors.join('\n'));
    assert.deepEqual(generation.matchedRecipes.map(recipe => recipe.id), recipeCase.recipes);
    assert.deepEqual(generation.executedRecipes, recipeCase.executed);
    assert.equal(generation.repairSummary.strategy, 'single-pass-in-memory');
    assert.equal(generation.repairSummary.count, generation.repairs.length);
    assert.equal(generation.repairSummary.count, 0);

    const keys = [
      ...spec.list.query.fields.map(field => field.key),
      ...spec.list.table.columns.map(column => column.key),
    ];
    assert(keys.every(key => !positionalKey.test(key)));
    assert.equal(spec.list.table.rowKey, recipeCase.capabilityBundle ? 'splitId' : 'shipmentNo');
    if (recipeCase.capabilityBundle) {
      assert.deepEqual(spec.list.table.columns.map(column => column.title), ['分账ID', '商户名称', '金额', '状态']);
      assert.equal(spec.list.table.create.label, '新增');
      assert.equal(spec.list.table.rowActions[0].label, '禁用');
      assert.equal(spec.list.table.selection.enabled, true);
      assert.equal(spec.list.table.batchActions[0].label, '批量禁用');
      assert.equal(spec.list.table.statistics[0].label, '总金额');
      assert.equal(spec.list.table.upload.accept, '.csv,.xlsx,.xls');
      assert.equal(spec.list.query.fields.find(field => field.label === '状态').control, 'async-select');
    } else {
      assert.deepEqual(spec.list.table.columns.map(column => column.title), [
        '发货编号', '食品名称', '食品类型', '发货地区', '发货状态', '操作人', '到货地区',
      ]);
    }
    assert.equal(spec.list.table.columns.some(column => /^(?:操作|详情|明细)(?:$|[：:（(])/u.test(column.title)), false);
    if (recipeCase.name.endsWith('detail-drawer')) {
      assert.equal(spec.list.table.detail.title, '宠物食品发货管理查询详情');
      const columnKeys = new Set(spec.list.table.columns.map(column => column.key));
      for (const field of spec.list.table.detail.groups.flatMap(group => group.fields || [])) assert(columnKeys.has(field.key), field.key);
    } else {
      assert.equal(spec.list.table.detail, undefined);
    }
  });
}
