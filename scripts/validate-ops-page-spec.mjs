#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const controls = new Set(['input', 'file', 'select', 'async-select', 'date', 'date-range', 'number', 'textarea', 'related-orders']);
const formats = new Set(['text', 'amount', 'status', 'category', 'date', 'name', 'phone', 'credential', 'sensitive', 'list', 'expandable-list']);
const text = value => typeof value === 'string' && value.trim().length > 0;
const unique = values => new Set(values).size === values.length;
function issue(errors, condition, message) { if (!condition) errors.push(message); }
function fields(errors, list, path) {
  issue(errors, Array.isArray(list) && list.length > 0, `${path} must be a non-empty array.`);
  if (!Array.isArray(list)) return;
  const keys = list.map(field => field?.key);
  issue(errors, keys.every(text) && unique(keys), `${path} keys must be unique non-empty strings.`);
  list.forEach((field, index) => {
    issue(errors, text(field?.label), `${path}[${index}].label is required.`);
    issue(errors, controls.has(field?.control), `${path}[${index}].control is unsupported.`);
    if (field?.control === 'select') issue(errors, Array.isArray(field.options) && field.options.length > 0, `${path}[${index}].options is required for select.`);
    if (field?.control === 'file') issue(errors, field.accept === undefined || text(field.accept), `${path}[${index}].accept must be a non-empty string for file controls.`);
    if (field?.control === 'related-orders') {
      issue(errors, field.accept === undefined || text(field.accept), `${path}[${index}].accept must be a non-empty string for related-orders controls.`);
      issue(errors, field.columns === undefined || Array.isArray(field.columns), `${path}[${index}].columns must be an array for related-orders controls.`);
    }
    if (field?.control === 'async-select') {
      issue(errors, field.options && typeof field.options === 'object' && !Array.isArray(field.options), `${path}[${index}].options must be an object for async-select.`);
      issue(errors, (field.options?.mode || 'mock') === 'mock', `${path}[${index}].options.mode must be mock for ops-page-spec.`);
      if ((field.options?.mode || 'mock') === 'mock') issue(errors, Array.isArray(field.options?.items), `${path}[${index}].options.items is required for mock async-select.`);
    }
  });
}
function actionList(errors, list, path) {
  if (list === undefined) return;
  issue(errors, Array.isArray(list), `${path} must be an array.`);
  if (!Array.isArray(list)) return;
  const keys = list.map(action => action?.key);
  issue(errors, keys.every(text) && unique(keys), `${path} keys must be unique non-empty strings.`);
  list.forEach((action, index) => {
    issue(errors, text(action?.label), `${path}[${index}].label is required.`);
    issue(errors, action?.patch === undefined || action.patch && typeof action.patch === 'object' && !Array.isArray(action.patch), `${path}[${index}].patch must be an object when provided.`);
    if (action?.confirm) issue(errors, typeof action.confirm === 'object' && text(action.confirm.title || action.label), `${path}[${index}].confirm must contain a title.`);
  });
}
function fileAction(errors, value, path) {
  if (value === undefined) return;
  issue(errors, value && typeof value === 'object' && !Array.isArray(value), `${path} must be an object.`);
  if (!value || typeof value !== 'object') return;
  issue(errors, value.accept === undefined || text(value.accept), `${path}.accept must be a non-empty string.`);
  issue(errors, value.fileName === undefined || text(value.fileName), `${path}.fileName must be a non-empty string.`);
}
function statistics(errors, list, path) {
  if (list === undefined) return;
  issue(errors, Array.isArray(list) && list.length > 0, `${path} must be a non-empty array.`);
  if (!Array.isArray(list)) return;
  const keys = list.map(stat => stat?.key);
  issue(errors, keys.every(text) && unique(keys), `${path} keys must be unique non-empty strings.`);
  list.forEach((stat, index) => {
    issue(errors, text(stat?.label), `${path}[${index}].label is required.`);
    issue(errors, ['sum', 'count'].includes(stat?.aggregate), `${path}[${index}].aggregate must be sum or count.`);
    issue(errors, stat?.format === undefined || ['text', 'amount'].includes(stat.format), `${path}[${index}].format must be text or amount.`);
    issue(errors, stat?.precision === undefined || Number.isInteger(stat.precision) && stat.precision >= 0, `${path}[${index}].precision must be a non-negative integer.`);
    if (stat?.format === 'amount') issue(errors, stat.unit === undefined || text(stat.unit), `${path}[${index}].unit must be a non-empty string for amount.`);
  });
}
function additionalPages(errors, list) {
  if (list === undefined) return;
  issue(errors, Array.isArray(list), 'additionalPages must be an array.');
  if (!Array.isArray(list)) return;
  const keys = list.map(page => page?.key);
  issue(errors, keys.every(text) && unique(keys), 'additionalPages keys must be unique non-empty strings.');
  list.forEach((page, index) => {
    const path = `additionalPages[${index}]`;
    issue(errors, text(page?.key), `${path}.key is required.`);
    issue(errors, text(page?.title), `${path}.title is required.`);
    issue(errors, text(page?.type), `${path}.type is required.`);
    if (page?.createPresentation !== undefined) issue(errors, ['modal', 'drawer', 'page'].includes(page.createPresentation), `${path}.createPresentation must be modal, drawer or page.`);
    if (page?.detailPresentation !== undefined) issue(errors, ['drawer', 'page'].includes(page.detailPresentation), `${path}.detailPresentation must be drawer or page.`);
    if (page?.formPageKey !== undefined) issue(errors, text(page.formPageKey), `${path}.formPageKey must be a non-empty string.`);
    if (page?.editPageKey !== undefined) issue(errors, text(page.editPageKey), `${path}.editPageKey must be a non-empty string.`);
    if (page?.detailPageKey !== undefined) issue(errors, text(page.detailPageKey), `${path}.detailPageKey must be a non-empty string.`);
    if (page?.formPageKey !== undefined || page?.editPageKey !== undefined) issue(errors, page?.createPresentation === 'page', `${path}.formPageKey/editPageKey require createPresentation=page.`);
    if (page?.createPresentation === 'page') issue(errors, text(page.formPageKey), `${path}.formPageKey is required for page createPresentation.`);
    if (page?.detailPageKey !== undefined) issue(errors, page?.detailPresentation === 'page', `${path}.detailPageKey requires detailPresentation=page.`);
    if (page?.detailPresentation === 'page') issue(errors, text(page.detailPageKey), `${path}.detailPageKey is required for page detailPresentation.`);
  });
}
function validate(spec) {
  const errors = [];
  issue(errors, spec && typeof spec === 'object' && !Array.isArray(spec), 'Page Spec must be an object.');
  if (!spec || typeof spec !== 'object') return errors;
  issue(errors, spec.schemaVersion === 1, 'schemaVersion must be 1.');
  issue(errors, spec.runtime === 'ops-page-spec', 'runtime must be ops-page-spec.');
  issue(errors, spec.metadata && text(spec.metadata.changeId) && text(spec.metadata.title) && text(spec.metadata.family) && text(spec.metadata.request), 'metadata requires changeId, title, family and request.');
  issue(errors, spec.metadata?.family === 'list', 'ops-page-spec currently supports family=list.');
  issue(errors, spec.shell && text(spec.shell.projectKey) && text(spec.shell.group) && text(spec.shell.pageKey), 'shell requires projectKey, group and pageKey.');
  const query = spec.list?.query;
  fields(errors, query?.fields, 'list.query.fields');
  issue(errors, query?.collapseThreshold === undefined || Number.isInteger(query.collapseThreshold) && query.collapseThreshold > 0, 'list.query.collapseThreshold must be a positive integer.');
  const table = spec.list?.table;
  issue(errors, table && text(table.rowKey) && text(table.title), 'list.table requires rowKey and title.');
  issue(errors, table?.actionDisplay === undefined || table.actionDisplay === 'expanded', 'list.table.actionDisplay must be expanded when provided.');
  if (table?.toolbar !== undefined) {
    issue(errors, table.toolbar && typeof table.toolbar === 'object' && !Array.isArray(table.toolbar), 'list.table.toolbar must be an object.');
    for (const key of ['showRefresh', 'showDensity', 'showColumnSettings']) {
      issue(errors, table.toolbar?.[key] === undefined || typeof table.toolbar[key] === 'boolean', `list.table.toolbar.${key} must be boolean when provided.`);
    }
  }
  if (table?.selection) {
    issue(errors, typeof table.selection === 'object' && !Array.isArray(table.selection), 'list.table.selection must be an object.');
    issue(errors, table.selection.enabled === undefined || typeof table.selection.enabled === 'boolean', 'list.table.selection.enabled must be boolean.');
    issue(errors, table.selection.keyField === undefined || text(table.selection.keyField), 'list.table.selection.keyField must be a non-empty string.');
  }
  actionList(errors, table?.rowActions, 'list.table.rowActions');
  actionList(errors, table?.batchActions, 'list.table.batchActions');
  fileAction(errors, table?.upload, 'list.table.upload');
  fileAction(errors, table?.downloads?.template, 'list.table.downloads.template');
  fileAction(errors, table?.downloads?.result, 'list.table.downloads.result');
  statistics(errors, table?.statistics, 'list.table.statistics');
  if (table?.export) {
    issue(errors, typeof table.export === 'object' && !Array.isArray(table.export), 'list.table.export must be an object.');
    issue(errors, ['all', 'selected', 'current-page'].includes(table.export.scope || 'all'), 'list.table.export.scope must be all, selected or current-page.');
    issue(errors, table.export.fileName === undefined || text(table.export.fileName), 'list.table.export.fileName must be a non-empty string.');
  }
  if (table?.create) {
    fields(errors, table.create.form?.fields, 'list.table.create.form.fields');
    issue(errors, text(table.create.label) && text(table.create.form?.title), 'list.table.create requires label and form.title.');
    issue(errors, table.create.presentation === undefined || ['modal', 'drawer'].includes(table.create.presentation), 'list.table.create.presentation must be modal or drawer.');
  }
  const columns = table?.columns;
  issue(errors, Array.isArray(columns) && columns.length > 0, 'list.table.columns must be a non-empty array.');
  if (Array.isArray(columns)) {
    const keys = columns.map(column => column?.key);
    issue(errors, keys.every(text) && unique(keys), 'list.table column keys must be unique non-empty strings.');
    columns.forEach((column, index) => {
      issue(errors, text(column?.title), `list.table.columns[${index}].title is required.`);
      issue(errors, formats.has(column?.format ?? 'text'), `list.table.columns[${index}].format is unsupported.`);
      if (column?.format === 'amount') issue(errors, text(column.unit), `list.table.columns[${index}].unit is required for amount.`);
      if (column?.format === 'expandable-list') issue(errors, column.itemKey === undefined || text(column.itemKey), `list.table.columns[${index}].itemKey must be a non-empty string when provided.`);
    });
  }
  const rows = table?.rows;
  issue(errors, Array.isArray(rows), 'list.table.rows must be an array.');
  if (Array.isArray(rows)) {
    const ids = rows.map(row => row?.[table.rowKey]);
    issue(errors, ids.every(value => value !== undefined && value !== null && value !== '') && unique(ids), 'list.table row keys must be unique.');
  }
  const detail = table?.detail;
  if (detail) {
    issue(errors, text(detail.title), 'list.table.detail.title is required.');
    issue(errors, Array.isArray(detail.groups) && detail.groups.length > 0, 'list.table.detail.groups must be non-empty.');
    issue(errors, detail.presentation === undefined || ['drawer', 'page'].includes(detail.presentation), 'list.table.detail.presentation must be drawer or page.');
    if (detail.presentation === 'page') {
      issue(errors, text(detail.pageKey), 'list.table.detail.pageKey must be a non-empty string for page presentation.');
      issue(errors, text(detail.routeParam), 'list.table.detail.routeParam must be a non-empty string for page presentation.');
    }
    (detail.groups || []).forEach((group, index) => {
      issue(errors, text(group?.key) && text(group?.title), `list.table.detail.groups[${index}] requires key and title.`);
      issue(errors, Array.isArray(group?.fields) || Array.isArray(group?.columns), `list.table.detail.groups[${index}] requires fields or columns.`);
    });
  }
  additionalPages(errors, spec.additionalPages);
  return errors;
}
export function validateOpsPageSpec(spec) { const errors = validate(spec); return { valid: errors.length === 0, errors }; }
const arg = process.argv[2];
if (arg && process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const spec = JSON.parse(await readFile(resolve(arg), 'utf8'));
    const result = validateOpsPageSpec(spec);
    if (!result.valid) throw new Error(result.errors.join('\n'));
    if (spec.metadata?.changeId !== basename(dirname(resolve(arg)))) throw new Error('metadata.changeId must match the Change directory.');
    console.log('Ops Page Spec validation passed.');
  } catch (error) { console.error(`Ops Page Spec validation failed:\n${error.message}`); process.exitCode = 1; }
}
