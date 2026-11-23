// Executable recipe layer for standard Page Spec compositions.
// Recipes own the page skeleton; callers provide business fields and rows.

function queryField(field) {
  const options = Array.isArray(field.options)
    ? field.options.map(value => value && typeof value === 'object' ? value : ({ label: value, value }))
    : field.options;
  return {
    key: field.key,
    label: field.label,
    control: field.control,
    ...(options ? { options } : {}),
  };
}

function tableColumn(field) {
  return {
    key: field.key,
    title: field.label,
    format: field.format,
    ...(field.unit ? { unit: field.unit } : {}),
  };
}

function detailField(field) {
  return { key: field.key, label: field.label };
}

export function generateManagementList(input) {
  return {
    query: {
      columns: input.queryColumns || 3,
      fields: (input.queryFields || []).map(queryField),
    },
    table: {
      rowKey: input.rowKey,
      title: input.title,
      columns: (input.tableFields || []).map(tableColumn),
      rows: input.rows || [],
      pageSize: input.pageSize || 10,
      pageSizes: input.pageSizes || [10, 20, 50],
      ...(input.create ? { create: input.create } : {}),
    },
  };
}

export function generateDetailDrawer(input) {
  if (!input) return null;
  return {
    title: input.title,
    ...(input.width ? { width: input.width } : {}),
    groups: (input.groups || []).map(group => ({
      key: group.key,
      title: group.title,
      ...(group.columns ? { columns: group.columns } : {}),
      fields: (group.fields || []).map(detailField),
    })),
  };
}

export function composeListWithDetail(list, detail) {
  if (!detail) return list;
  return { ...list, table: { ...list.table, detail } };
}

export function generateFormModal(input) {
  const source = input.create || {};
  const form = source.form || {};
  return {
    label: source.label || input.formLabel || '新增',
    presentation: source.presentation || input.formPresentation || 'modal',
    ...(source.width || input.formWidth ? { width: source.width || input.formWidth } : {}),
    form: {
      title: form.title || input.formTitle || `新增${input.title || '记录'}`,
      fields: (form.fields || input.formFields || input.queryFields || []).map(queryField),
      ...(form.columns ? { columns: form.columns } : {}),
      ...(form.submit ? { submit: form.submit } : {}),
    },
    ...(source.defaults ? { defaults: source.defaults } : {}),
  };
}

export function generateRowActionConfirm(input) {
  return (input.rowActions || []).map(action => ({
    ...action,
    confirm: action.confirm || {
      title: `确认${action.label}`,
      content: `确认对当前记录执行“${action.label}”吗？`,
      okText: '确认',
      cancelText: '取消',
    },
  }));
}

export function generateBatchTools(input) {
  return {
    selection: input.selection || { enabled: true, keyField: input.rowKey },
    ...(input.batchActions?.length ? { batchActions: input.batchActions } : {}),
    ...(input.export ? { export: input.export } : {}),
  };
}

export function generateListSummary(input) {
  return { statistics: input.statistics || [] };
}

export function generateFileTransfer(input) {
  return {
    ...(input.upload ? { upload: input.upload } : {}),
    ...(input.downloads ? { downloads: input.downloads } : {}),
    ...(input.export ? { export: input.export } : {}),
  };
}

export function generateAsyncOptions(input) {
  const asyncKeys = new Set((input.asyncFields || []).map(field => field.key));
  return (input.queryFields || []).map(field => {
    if (!asyncKeys.has(field.key)) return queryField(field);
    return queryField({
      ...field,
      control: 'async-select',
      options: Array.isArray(field.options)
        ? { mode: 'mock', items: field.options }
        : field.options || { mode: 'mock', items: input.asyncOptions?.[field.key] || [] },
    });
  });
}

export function composeListWithFormModal(list, create) {
  return { ...list, table: { ...list.table, create } };
}

export function composeListWithRowActions(list, rowActions) {
  return rowActions?.length ? { ...list, table: { ...list.table, rowActions } } : list;
}

export function composeListWithBatchTools(list, tools) {
  return {
    ...list,
    table: {
      ...list.table,
      ...(tools.selection ? { selection: tools.selection } : {}),
      ...(tools.batchActions ? { batchActions: tools.batchActions } : {}),
      ...(tools.export ? { export: tools.export } : {}),
    },
  };
}

export function composeListWithSummary(list, summary) {
  return { ...list, table: { ...list.table, statistics: summary.statistics } };
}

export function composeListWithFileTransfer(list, transfer) {
  return {
    ...list,
    table: {
      ...list.table,
      ...(transfer.upload ? { upload: transfer.upload } : {}),
      ...(transfer.downloads ? { downloads: transfer.downloads } : {}),
      ...(transfer.export ? { export: transfer.export } : {}),
    },
  };
}

export function composeListWithAsyncOptions(list, fields) {
  return { ...list, query: { ...list.query, fields } };
}

const executors = {
  'management-list': generateManagementList,
  'form-modal': generateFormModal,
  'detail-drawer': generateDetailDrawer,
  'row-action-confirm': generateRowActionConfirm,
  'batch-tools': generateBatchTools,
  'list-summary': generateListSummary,
  'file-transfer': generateFileTransfer,
  'async-options': generateAsyncOptions,
};

export function executeListRecipes(recipeIds, input) {
  const ids = new Set(recipeIds || []);
  if (!ids.has('management-list')) return null;
  let list = generateManagementList(input);
  const executed = ['management-list'];
  if (ids.has('form-modal')) {
    list = composeListWithFormModal(list, generateFormModal(input));
    executed.push('form-modal');
  }
  if (ids.has('detail-drawer')) {
    list = composeListWithDetail(list, generateDetailDrawer(input.detail));
    executed.push('detail-drawer');
  }
  if (ids.has('row-action-confirm')) {
    list = composeListWithRowActions(list, generateRowActionConfirm(input));
    executed.push('row-action-confirm');
  }
  if (ids.has('batch-tools')) {
    list = composeListWithBatchTools(list, generateBatchTools(input));
    executed.push('batch-tools');
  }
  if (ids.has('list-summary')) {
    list = composeListWithSummary(list, generateListSummary(input));
    executed.push('list-summary');
  }
  if (ids.has('file-transfer')) {
    list = composeListWithFileTransfer(list, generateFileTransfer(input));
    executed.push('file-transfer');
  }
  if (ids.has('async-options')) {
    list = composeListWithAsyncOptions(list, generateAsyncOptions(input));
    executed.push('async-options');
  }
  return {
    list,
    executed,
  };
}

export function recipeExecutorIds() {
  return Object.keys(executors);
}
