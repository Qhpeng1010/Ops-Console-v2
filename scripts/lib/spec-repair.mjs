import { normalizeFieldLabel, stableFieldKey } from './field-keys.mjs';

const positionalKey = /^field(?:undefined|\d+)$/u;

function isActionLabel(value) {
  const label = String(value || '').trim();
  return /^(?:查看|查看详情|详情|明细)(?:\s*[（(].*[）)])?$/u.test(label)
    || /^(?:操作|动作)$/u.test(label)
    || /^(?:操作|动作)\s*(?:[:：-]\s*.+|[（(].+[）)])$/u.test(label);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function uniqueKey(candidate, label, used) {
  let key = candidate && !positionalKey.test(candidate) ? candidate : stableFieldKey(label);
  if (!used.has(key)) return key;
  const suffix = stableFieldKey(label).replace(/^custom_/u, '');
  key = `${key}_${suffix}`;
  let index = 2;
  while (used.has(key)) key = `${key}_${index++}`;
  return key;
}

function inferFormat(field, current) {
  if (current && current !== 'text') return current;
  const label = normalizeFieldLabel(field.title || field.label);
  if (/金额|数额|价格|费用|售价|余额/u.test(label)) return 'amount';
  if (/状态/u.test(label)) return 'status';
  if (/类型|类别/u.test(label)) return 'category';
  if (/时间|日期/u.test(label)) return 'date';
  return current || 'text';
}

function repairQueryFields(query, repairs) {
  const fields = Array.isArray(query?.fields) ? query.fields : [];
  const used = new Set();
  const byLabel = new Map();
  const keyMaps = new Map();
  const repaired = fields.map(field => {
    const next = { ...field };
    const oldKey = next.key;
    const labelKey = normalizeFieldLabel(next.label);
    const key = uniqueKey(next.key, next.label, used);
    if (oldKey !== key) repairs.push(`query.${next.label}: ${oldKey || 'missing'} -> ${key}`);
    next.key = key;
    used.add(key);
    if (oldKey && !keyMaps.has(oldKey)) keyMaps.set(oldKey, key);
    if (labelKey) byLabel.set(labelKey, key);
    if (next.control === 'input' && /时间|日期/u.test(labelKey)) {
      next.control = 'date-range';
      repairs.push(`query.${next.label}: input -> date-range`);
    }
    return next;
  });
  query.fields = repaired;
  return { byLabel, keyMaps, used };
}

function repairTable(table, queryInfo, repairs) {
  const originalColumns = Array.isArray(table.columns) ? table.columns : [];
  // Query fields and table columns intentionally share keys when they describe
  // the same business value. Only columns need to be unique among themselves.
  const used = new Set();
  const columnKeyMaps = new Map();
  const kept = [];
  const columnSources = [];
  for (const column of originalColumns) {
    if (isActionLabel(column.title)) {
      repairs.push(`table.${column.title}: removed action text column`);
      continue;
    }
    const oldKey = column.key;
    const boundKey = queryInfo.byLabel.get(normalizeFieldLabel(column.title));
    const key = boundKey || uniqueKey(column.key, column.title, used);
    if (oldKey !== key) repairs.push(`table.${column.title}: ${oldKey || 'missing'} -> ${key}`);
    const next = { ...column, key, format: inferFormat(column, column.format) };
    used.add(key);
    if (oldKey && !columnKeyMaps.has(oldKey)) columnKeyMaps.set(oldKey, key);
    kept.push(next);
    columnSources.push({ column: next, sourceKey: oldKey });
  }
  table.columns = kept;
  const rowKey = columnKeyMaps.get(table.rowKey) || table.rowKey;
  const preferred = kept.find(column => /(?:id|no|code)$/iu.test(column.key) || /(?:ID|编号|编码|单号)$/u.test(column.title || ''));
  const nextRowKey = kept.some(column => column.key === rowKey) ? rowKey : preferred?.key || kept[0]?.key;
  if (table.rowKey !== nextRowKey && nextRowKey) repairs.push(`table.rowKey: ${table.rowKey || 'missing'} -> ${nextRowKey}`);
  table.rowKey = nextRowKey;
  table.rows = (Array.isArray(table.rows) ? table.rows : []).map(row => Object.fromEntries(
    columnSources.map(({ column, sourceKey }) => [column.key, sourceKey ? row[sourceKey] ?? row[column.key] : row[column.key]]),
  ));
  return { columnKeyMaps, columns: kept };
}

function repairDetails(table, detailInfo, repairs) {
  if (!table.detail?.groups) return;
  table.detail.groups = table.detail.groups.map(group => ({
    ...group,
    fields: (group.fields || []).filter(field => {
      if (isActionLabel(field.label)) {
        repairs.push(`detail.${field.label}: removed action text field`);
        return false;
      }
      return true;
    }).map(field => {
      const bound = detailInfo.columns.find(column => normalizeFieldLabel(column.title) === normalizeFieldLabel(field.label));
      return { ...field, key: bound?.key || detailInfo.columnKeyMaps.get(field.key) || field.key };
    }),
  }));
}

export function repairOpsPageSpec(input) {
  const spec = clone(input);
  const repairs = [];
  spec.list ||= {};
  const query = spec.list.query || (spec.list.query = { fields: [] });
  const table = spec.list.table || (spec.list.table = { columns: [], rows: [] });
  const queryInfo = repairQueryFields(query, repairs);
  const tableInfo = repairTable(table, queryInfo, repairs);
  repairDetails(table, tableInfo, repairs);
  return { spec, repairs };
}
