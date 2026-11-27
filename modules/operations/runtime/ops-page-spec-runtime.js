(function () {
  'use strict';

  const platform = window.OpsPlatform;
  if (!platform) throw new Error('Missing local shared platform bundle.');
  const { React, createRoot, App, Badge, Button, DatePicker, Divider,
    DownOutlined, Drawer, Dropdown, Empty, Form, Input, InputNumber, LeftOutlined, Modal, RightOutlined,
    Select, Space, Tooltip, Typography, Upload, UploadOutlined,
    PlatformProvider, PlatformShell, PlatformQueryForm, PlatformTable,
    PlatformTableToolbar, PlatformModuleDescriptions, PlatformModuleFormGrid, PlatformOverlayFormGrid, PlatformPageFooter, withModalDividers } = platform;
  const h = React.createElement;
  const spec = window.__OPS_PAGE_SPEC__;

  const formatValue = value => value === undefined || value === null || value === ''
    ? '—'
    : typeof value === 'object' ? value.text ?? value.value ?? '—' : String(value);
  const isEmpty = value => value === undefined || value === null || value === '' || Array.isArray(value) && value.length === 0;
  const isDescriptiveField = field => /说明|描述|简介|备注|内容/u.test([field.title, field.label].filter(Boolean).join(' '));
  const usesEllipsisTooltip = field => field.format === 'expandable-list' || field.ellipsis === true || field.ellipsis !== false && isDescriptiveField(field);
  const textColumnProps = field => ({
    width: field.width ?? (usesEllipsisTooltip(field) ? 260 : undefined),
    ellipsis: field.format === 'expandable-list' || (field.ellipsis ?? isDescriptiveField(field)),
  });
  const tooltipCell = text => text === '—' ? text : h(Tooltip, { title: text, placement: 'topLeft' },
    h('span', { className: 'ops-spec-ellipsis-cell' }, text));
  const normalizeOptions = options => (Array.isArray(options) ? options : []).map(option => {
    if (option && typeof option === 'object') return option;
    return { label: String(option ?? ''), value: option };
  });
  const actionColumnWidth = (baseWidth, actionCount) => {
    const base = Number(baseWidth) > 0 ? Number(baseWidth) : 130;
    const count = Math.max(1, Number(actionCount) || 1);
    return Math.max(96, base + (count - 2) * 16);
  };
  const visibleActionCount = (table, row) => (table.detail ? 1 : 0)
    + (table.rowActions || []).filter(action => !action.visibleWhen || String(row?.[action.visibleWhen.field]) === String(action.visibleWhen.value)).length;
  const maxVisibleActionCount = (table, rows) => Math.max(1, ...(rows || []).map(row => visibleActionCount(table, row)));

  function FileField({ value, onChange, accept, placeholder }) {
    const fileList = value ? [{ uid: 'ops-spec-upload', name: value.name, status: 'done' }] : [];
    return h('div', { className: 'ops-spec-file-control' },
      h(Upload, {
        accept,
        beforeUpload: () => false,
        maxCount: 1,
        fileList,
        onChange: info => {
          const file = info.fileList?.[0];
          onChange?.(file?.originFileObj || file || null);
        },
        onRemove: () => {
          onChange?.(null);
          return true;
        },
        'aria-label': placeholder,
      }, h(Button, { icon: h(UploadOutlined) }, '选择文件')),
    );
  }

  function RelatedOrdersField({ value, onChange, accept = '.xlsx,.xls,.csv', columns = [] }) {
    const [draft, setDraft] = React.useState({ orderNo: '', bankOrderNo: '', amount: '' });
    const rows = Array.isArray(value) ? value : [];
    const labels = Object.fromEntries((columns.length ? columns : [
      { key: 'orderNo', title: '订单号' }, { key: 'bankOrderNo', title: '银行订单号' }, { key: 'amount', title: '金额' },
    ]).map(column => [column.key, column.title]));
    const addRow = () => {
      if (!draft.orderNo?.trim()) return;
      onChange?.([...rows, { ...draft, amount: draft.amount === '' ? '' : Number(draft.amount) }]);
      setDraft({ orderNo: '', bankOrderNo: '', amount: '' });
    };
    const removeRow = index => onChange?.(rows.filter((_, rowIndex) => rowIndex !== index));
    const parseFile = info => {
      const file = info?.file?.originFileObj || info?.file;
      if (!file || typeof file.text !== 'function') return;
      void file.text().then(text => {
        const next = text.trim().split(/\r?\n/u).slice(1).map(line => {
          const cells = line.split(',').map(cell => cell.replace(/^"|"$/gu, '').trim());
          return { orderNo: cells[0] || '', bankOrderNo: cells[1] || '', amount: cells[2] ? Number(cells[2]) : '' };
        }).filter(row => row.orderNo);
        if (next.length) onChange?.([...rows, ...next]);
      });
    };
    return h('div', { className: 'ops-spec-related-orders' },
      h('div', { className: 'ops-spec-related-order-add' },
        h(Input, { value: draft.orderNo, placeholder: labels.orderNo || '订单号', onChange: event => setDraft(current => ({ ...current, orderNo: event.target.value })) }),
        h(Input, { value: draft.bankOrderNo, placeholder: labels.bankOrderNo || '银行订单号', onChange: event => setDraft(current => ({ ...current, bankOrderNo: event.target.value })) }),
        h(InputNumber, { value: draft.amount, min: 0, precision: 2, placeholder: labels.amount || '金额', onChange: amount => setDraft(current => ({ ...current, amount })) }),
        h(Button, { type: 'primary', onClick: addRow }, '添加'),
        h(Upload, { accept, beforeUpload: () => false, maxCount: 1, showUploadList: false, onChange: parseFile }, h(Button, { icon: h(UploadOutlined) }, '快速导入')),
      ),
      rows.length ? h('div', { className: 'ops-spec-related-order-list' },
        h('div', { className: 'ops-spec-related-order-head' }, ...[...columns, { key: 'action', title: '操作' }].map(column => h('span', { key: column.key }, column.title))),
        ...rows.map((row, index) => h('div', { className: 'ops-spec-related-order-row', key: `${row.orderNo || 'order'}-${index}` },
          ...columns.map(column => h('span', { key: column.key }, formatValue(row[column.key]))),
          h(Button, { type: 'link', className: 'table-action-link', onClick: () => removeRow(index) }, '删除'),
        )),
      ) : h(Typography.Text, { type: 'secondary' }, '暂无关联订单，请手工添加或快速导入'),
    );
  }

  function renderControl(field, optionState = {}, onAsyncLoad) {
    const props = { style: { width: '100%' }, placeholder: field.placeholder || `请输入${field.label}`, disabled: Boolean(field.disabled) };
    if (field.control === 'file') return h(FileField, { accept: field.accept, placeholder: field.placeholder || `请选择${field.label}` });
    if (field.control === 'related-orders') return h(RelatedOrdersField, { accept: field.accept, columns: field.columns });
    if (field.control === 'select') return h(Select, { ...props, allowClear: true, placeholder: field.placeholder || `请选择${field.label}`, options: normalizeOptions(field.options) });
    if (field.control === 'async-select') return h(Select, { ...props, allowClear: true, loading: Boolean(optionState.loading), placeholder: field.placeholder || `请选择${field.label}`, options: normalizeOptions(optionState.options), notFoundContent: optionState.error || undefined, onFocus: () => onAsyncLoad?.(field) });
    if (field.control === 'date') return h(DatePicker, { ...props, format: field.format || 'YYYY-MM-DD' });
    if (field.control === 'date-range') return h(DatePicker.RangePicker, { ...props, format: field.format || 'YYYY-MM-DD', placeholder: ['开始日期', '结束日期'] });
    if (field.control === 'number') return h(InputNumber, { ...props, min: field.min, max: field.max, precision: field.precision });
    if (field.control === 'textarea') return h(Input.TextArea, { ...props, autoSize: { minRows: field.minRows ?? 2, maxRows: field.maxRows ?? 2 }, showCount: Boolean(field.maxLength), maxLength: field.maxLength });
    return h(Input, { ...props, allowClear: true, maxLength: field.maxLength });
  }

  function maskValue(value, format, mask) {
    const raw = formatValue(value);
    if (raw === '—' || mask === false) return raw;
    if (typeof mask === 'string') return mask;
    if (mask && typeof mask === 'object' && typeof mask.pattern === 'string') {
      try { return raw.replace(new RegExp(mask.pattern, 'g'), mask.replacement || '****'); } catch { return raw; }
    }
    if (format === 'phone') return raw.length > 7 ? `${raw.slice(0, 3)}****${raw.slice(-4)}` : raw;
    if (format === 'credential') return raw.length > 8 ? `${raw.slice(0, 4)}********${raw.slice(-4)}` : raw;
    if (format === 'name') return raw.length > 1 ? `${raw.slice(0, 1)}${'*'.repeat(Math.max(1, raw.length - 1))}` : raw;
    if (format === 'sensitive') return raw.length > 2 ? `${raw.slice(0, 1)}${'*'.repeat(Math.max(2, raw.length - 2))}${raw.slice(-1)}` : raw;
    return raw;
  }

  function readField(row, field) {
    const value = row[field.key];
    if (field.format === 'status') return h(Badge, { className: 'ops-spec-status', status: field.statusTones?.[value] || field.statusTone || 'processing', text: formatValue(value) });
    if (field.format === 'category') return formatValue(value);
    if (field.format === 'amount') return isEmpty(value) ? '—' : `${Number(value).toLocaleString('zh-CN', { minimumFractionDigits: field.precision ?? 2, maximumFractionDigits: field.precision ?? 2 })}`;
    if (['name', 'phone', 'credential', 'sensitive'].includes(field.format)) return maskValue(value, field.format, field.mask);
    let text = formatValue(value);
    if (field.format === 'list') text = Array.isArray(value) ? value.map(formatValue).join(field.separator || '、') || '—' : formatValue(value);
    if (field.format === 'expandable-list') {
      const values = Array.isArray(value) ? value : isEmpty(value) ? [] : [value];
      text = values.map(item => formatValue(field.itemKey ? item?.[field.itemKey] : item)).join(field.separator || '、') || '—';
    }
    return usesEllipsisTooltip(field) ? tooltipCell(text) : text;
  }

  function downloadText(content, fileName, mime = 'text/csv;charset=utf-8') {
    if (typeof Blob === 'undefined' || !window.URL?.createObjectURL || !document?.createElement) return false;
    const url = window.URL.createObjectURL(new Blob([content], { type: mime }));
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = fileName; anchor.click();
    window.setTimeout(() => window.URL.revokeObjectURL?.(url), 0);
    return true;
  }

  function csv(rows, columns) {
    const escape = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
    return [columns.map(column => escape(column.title)).join(','), ...rows.map(row => columns.map(column => escape(formatValue(row[column.key]))).join(','))].join('\n');
  }

  function matchRow(row, fields, values) {
    return (fields || []).every(field => {
      const value = values[field.key];
      if (isEmpty(value)) return true;
      const actual = row[field.filterKey || field.key];
      if (field.control === 'select') return String(actual) === String(value);
      if (field.control === 'date') {
        const selected = value?.format?.('YYYY-MM-DD') || String(value || '').slice(0, 10);
        return String(actual || '').slice(0, 10) === selected;
      }
      if (field.control === 'date-range') {
        const start = value?.[0]?.format?.('YYYY-MM-DD');
        const end = value?.[1]?.format?.('YYYY-MM-DD');
        const date = String(actual || '').slice(0, 10);
        return (!start || date >= start) && (!end || date <= end);
      }
      const query = String(value).trim().toLocaleLowerCase();
      return String(actual ?? '').toLocaleLowerCase().includes(query);
    });
  }

  function normalizeQueryValues(fields, values) {
    return Object.fromEntries(Object.entries(values || {}).map(([key, value]) => {
      const field = (fields || []).find(item => item.key === key);
      if (field?.control === 'input' || field?.control === 'textarea') return [key, typeof value === 'string' ? value.trim() : value];
      if (field?.control === 'date') return [key, value?.format?.('YYYY-MM-DD') || value];
      return [key, value];
    }));
  }

  function applyAction(row, action, table, setRows, feedback, modal) {
    const update = () => {
      const next = { ...row, ...action.patch, updatedAt: new Date().toLocaleString('zh-CN', { hour12: false }) };
      setRows(current => action.remove
        ? current.filter(item => item[table.rowKey] !== row[table.rowKey])
        : current.map(item => item[table.rowKey] === row[table.rowKey] ? next : item));
      feedback.success(action.successMessage || '操作成功');
    };
    if (action.confirm) modal.confirm(withModalDividers({
      title: action.confirm.title || action.label,
      content: action.confirm.content || '确认执行此操作？',
      okText: action.confirm.okText || '确定',
      cancelText: action.confirm.cancelText || '取消',
      okButtonProps: action.danger ? { danger: true } : undefined,
      mask: { closable: true },
      onOk: update,
    }));
    else update();
  }

  function DetailContent({ record, independent = false }) {
    const detail = spec.list.table.detail;
    if (!detail) return null;
    return record && h('div', { className: independent ? 'page-stack platform-detail-stack platform-independent-detail' : 'page-stack platform-detail-stack' }, (detail.groups || []).map(group => h('section', { key: group.key, className: 'platform-detail-section' },
      h('h3', { className: 'ops-spec-detail-title' }, group.title),
      group.fields
        ? h(PlatformModuleDescriptions, { column: group.columns || 3, items: group.fields.map(field => ({
          key: field.key, label: field.label, span: field.span,
          children: h('span', { className: `ops-spec-description-value${usesEllipsisTooltip(field) ? ' ops-spec-description-value-ellipsis' : ''}` }, field.format === 'category'
            ? formatValue(record[field.key])
            : field.format === 'status' ? h(Badge, { status: field.statusTones?.[record[field.key]] || field.tone || 'processing', text: formatValue(record[field.key]) })
              : ['name', 'phone', 'credential', 'sensitive'].includes(field.format) ? maskValue(record[field.key], field.format, field.mask)
                : usesEllipsisTooltip(field) ? readField(record, field) : formatValue(record[field.key])),
        })) })
        : h(PlatformTable, { size: 'middle', rowKey: group.rowKey || 'id', scroll: { x: 'max-content' }, columns: (group.columns || []).map(column => ({ key: column.key, title: column.format === 'amount' ? `${column.title}(${column.unit})` : column.title, dataIndex: column.key, ...textColumnProps(column), align: column.align, render: (_, row) => readField(row, column) })), dataSource: record[group.dataKey] || [], pagination: { pageSize: 5, hideOnSinglePage: true } }),
    )));
  }

  function Detail({ record, onClose }) {
    const detail = spec.list.table.detail;
    if (!detail) return null;
    const content = DetailContent({ record });
    return h(Drawer, {
      className: 'platform-detail-overlay', title: detail.title, width: Math.min(detail.width || 860, window.innerWidth), open: Boolean(record), closable: { placement: 'end' }, onClose,
      footer: h('div', { className: 'platform-drawer-footer' }, h(Button, { onClick: onClose }, '关闭')),
    }, content);
  }

  function PlatformPagination({ current = 1, pageSize = 10, total = 0, pageSizes = [10, 20, 50], onChange }) {
    const sizes = pageSizes.map(Number).filter(size => Number.isFinite(size) && size > 0);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safeCurrent = Math.min(Math.max(1, current), totalPages);
    const pageItems = totalPages <= 7
      ? Array.from({ length: totalPages }, (_, index) => index + 1)
      : [1, safeCurrent > 3 ? 'ellipsis-start' : 2, ...[safeCurrent - 1, safeCurrent, safeCurrent + 1].filter(page => page > 1 && page < totalPages), safeCurrent < totalPages - 2 ? 'ellipsis-end' : totalPages - 1, totalPages]
        .filter((item, index, list) => list.indexOf(item) === index);
    const go = page => onChange?.(Math.min(Math.max(1, page), totalPages), pageSize);
    return h('div', { className: 'platform-table-pagination', 'aria-label': '分页' },
      h('div', { className: 'platform-pagination-summary' },
        h('span', { className: 'platform-pagination-total' }, `共 ${total} 条记录`),
        h(Select, { className: 'platform-pagination-size', value: pageSize, 'aria-label': '每页条数', options: sizes.map(size => ({ value: size, label: `${size}条/页` })), onChange: size => onChange?.(1, Number(size)) }),
      ),
      h('div', { className: 'platform-pagination-controls' },
        h('button', { type: 'button', className: 'platform-pagination-control', disabled: safeCurrent <= 1, 'aria-label': '第一页', onClick: () => go(1) }, h('span', { className: 'platform-pagination-glyph platform-pagination-glyph-first', 'aria-hidden': true })),
        h('button', { type: 'button', className: 'platform-pagination-control', disabled: safeCurrent <= 1, 'aria-label': '上一页', onClick: () => go(safeCurrent - 1) }, h(LeftOutlined)),
        h('div', { className: 'platform-pagination-pages' }, pageItems.map((item, index) => typeof item === 'number'
          ? h('button', { key: item, type: 'button', className: `platform-pagination-page${item === safeCurrent ? ' is-active' : ''}`, 'aria-current': item === safeCurrent ? 'page' : undefined, 'aria-label': `第 ${item} 页`, onClick: () => go(item) }, item)
          : h('span', { key: `${item}-${index}`, className: 'platform-pagination-ellipsis', 'aria-hidden': true }, '…'))),
        h('button', { type: 'button', className: 'platform-pagination-control', disabled: safeCurrent >= totalPages, 'aria-label': '下一页', onClick: () => go(safeCurrent + 1) }, h(RightOutlined)),
        h('button', { type: 'button', className: 'platform-pagination-control', disabled: safeCurrent >= totalPages, 'aria-label': '最后一页', onClick: () => go(totalPages) }, h('span', { className: 'platform-pagination-glyph platform-pagination-glyph-last', 'aria-hidden': true })),
      ),
    );
  }

  const terminalStore = { rows: null };
  function getTerminalRows(page) {
    if (!terminalStore.rows) terminalStore.rows = (page.rows || []).map(row => ({ ...row }));
    return terminalStore.rows;
  }

  function terminalStatus(value) {
    const tones = { 正常: 'success', 停用: 'default', 维修中: 'warning', 已绑定: 'success', 未绑定: 'default' };
    return h(Badge, { status: tones[value] || 'processing', text: formatValue(value) });
  }

  function terminalMatch(row, field, value) {
    if (isEmpty(value)) return true;
    const actual = row[field.key];
    if (field.control === 'select') return String(actual) === String(value);
    if (field.control === 'date-range') {
      const start = value?.[0]?.format?.('YYYY-MM-DD');
      const end = value?.[1]?.format?.('YYYY-MM-DD');
      const date = String(actual || '').slice(0, 10);
      return (!start || date >= start) && (!end || date <= end);
    }
    return String(actual ?? '').toLocaleLowerCase().includes(String(value).trim().toLocaleLowerCase());
  }

  function TerminalListPage({ page, openPage }) {
    const [form] = Form.useForm();
    const [rows, setRows] = React.useState(() => [...getTerminalRows(page)]);
    const [applied, setApplied] = React.useState({});
    const [density, setDensity] = React.useState('middle');
    const [currentPage, setCurrentPage] = React.useState(1);
    const [pageSize, setPageSize] = React.useState(10);
    const [refreshing, setRefreshing] = React.useState(false);
    const [visibleColumnKeys, setVisibleColumnKeys] = React.useState(() => (page.columns || []).map(column => column.key));
    React.useEffect(() => {
      const sync = () => setRows([...getTerminalRows(page)]);
      window.addEventListener('ops-terminal-data-changed', sync);
      return () => window.removeEventListener('ops-terminal-data-changed', sync);
    }, [page]);
    const filtered = rows.filter(row => (page.query || []).every(field => terminalMatch(row, field, applied[field.key])));
    const pageRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const dataColumns = (page.columns || []).map(column => ({
      key: column.key, title: column.title, dataIndex: column.key, width: column.width, ellipsis: column.ellipsis,
      render: value => column.format === 'status' ? terminalStatus(value) : formatValue(value),
    }));
    const columns = dataColumns.filter(column => visibleColumnKeys.includes(column.key));
    columns.push({
      key: 'action', title: '操作', fixed: 'right', width: actionColumnWidth(110, 1), align: 'center',
      render: (_, row) => h(Button, { type: 'link', className: 'table-action-link', onClick: () => {
        if (page.detailPresentation === 'page' && page.detailPageKey) openPage(page.detailPageKey, { terminalNo: String(row.terminalNo) });
      } }, '查看详情'),
    });
    function submit(values) { setApplied(values || {}); setCurrentPage(1); }
    function refresh() {
      if (refreshing) return;
      setRefreshing(true); setRows([...getTerminalRows(page)]);
      window.setTimeout(() => setRefreshing(false), 320);
    }
    const queryForm = h(PlatformQueryForm, { form, columns: 3, onFinish: submit,
      actions: h(React.Fragment, null,
        h(Button, { onClick: () => { form.resetFields(); submit({}); } }, '重置'),
        h(Button, { type: 'primary', htmlType: 'submit' }, '查询'))
    }, (page.query || []).map(field => h(Form.Item, { key: field.key, name: field.key, label: field.label }, renderControl(field))));
    const tableRegion = h('section', { className: 'table-region' },
      h(PlatformTableToolbar, { title: page.title, size: density, onSizeChange: setDensity, onRefresh: refresh, refreshLoading: refreshing,
        columnOptions: (page.columns || []).map(column => ({ key: column.key, label: column.title })),
        visibleColumnKeys, onVisibleColumnKeysChange: setVisibleColumnKeys,
        primaryAction: h(Button, { type: 'primary', onClick: () => {
          if (page.createPresentation === 'page' && page.formPageKey) openPage(page.formPageKey);
        } }, '新增终端') }),
      h(PlatformTable, { rowKey: 'terminalNo', size: density, columns, dataSource: pageRows, scroll: { x: 1400 }, pagination: false,
        locale: { emptyText: h(Empty, { description: '暂无符合条件的终端，请调整查询条件' }) } }),
        h(PlatformPagination, { current: currentPage, pageSize, total: filtered.length, pageSizes: [10, 20, 50],
          onChange: (next, size) => { setCurrentPage(next); if (size !== pageSize) setPageSize(size); } }));
    return h('div', { className: 'page-stack platform-list-stack' }, queryForm,
      h(Divider, { style: { margin: 0, borderColor: 'var(--ops-query-divider)' } }), tableRegion);
  }

  function TerminalCreatePage({ page, openPage }) {
    const [form] = Form.useForm();
    const { message: feedback } = App.useApp();
    const fields = [
      { key: 'terminalNo', label: '终端编号', control: 'input' },
      { key: 'merchantNo', label: '商户编号', control: 'input', required: true },
      { key: 'merchantName', label: '绑定商户名称', control: 'input', required: true },
      { key: 'serialNo', label: '终端序列号', control: 'input', required: true },
      { key: 'terminalType', label: '终端类型', control: 'select', required: true, options: [
        { label: 'POS 终端', value: 'POS 终端' }, { label: '扫码终端', value: '扫码终端' }, { label: '智能终端', value: '智能终端' },
      ] },
      { key: 'model', label: '终端型号', control: 'input', required: true },
      { key: 'communicationMode', label: '通信方式', control: 'select', required: true, options: [
        { label: '4G', value: '4G' }, { label: 'Wi-Fi', value: 'Wi-Fi' }, { label: '有线网络', value: '有线网络' },
      ] },
      { key: 'bindingStatus', label: '绑定状态', control: 'select', options: [
        { label: '已绑定', value: '已绑定' }, { label: '未绑定', value: '未绑定' },
      ] },
      { key: 'terminalStatus', label: '终端状态', control: 'select', options: [
        { label: '正常', value: '正常' }, { label: '停用', value: '停用' }, { label: '维修中', value: '维修中' },
      ] },
      { key: 'installedAt', label: '安装日期', control: 'date', required: true },
      { key: 'installLocation', label: '安装位置', control: 'input' },
      { key: 'remark', label: '备注', control: 'textarea', wide: true },
    ];
    function submit(values) {
      const row = {
        ...values,
        terminalNo: values.terminalNo?.trim() || `T${Date.now()}`,
        installedAt: values.installedAt?.format?.('YYYY-MM-DD') || values.installedAt || '',
        lastActiveAt: '—',
        bindingStatus: values.bindingStatus || '未绑定',
        terminalStatus: values.terminalStatus || '正常',
      };
      const rows = getTerminalRows(page);
      terminalStore.rows = [row, ...rows];
      window.dispatchEvent(new Event('ops-terminal-data-changed'));
      feedback.success('终端信息已新增');
      openPage(page.key);
    }
    const renderField = field => h(Form.Item, {
      key: field.key, name: field.key, label: field.label, className: field.wide ? 'platform-module-form-wide' : '',
      rules: field.required ? [{ required: true, message: `${field.control === 'select' ? '请选择' : '请输入'}${field.label}` }] : [],
    }, renderControl(field));
    const moduleStyle = { background: 'var(--ops-card-bg)', borderRadius: 4, padding: 16 };
    const titleStyle = { margin: '0 0 16px', fontSize: 16, fontWeight: window.__OPS_PLATFORM_CONFIG__.theme.token.fontWeightStrong || 500 };
    return h('div', { className: 'platform-module-form-page' },
      h(Form, { form, layout: 'vertical', onFinish: submit, initialValues: { bindingStatus: '未绑定', terminalStatus: '正常' } },
        h('section', { className: 'platform-module', style: moduleStyle },
          h(Typography.Title, { level: 4, style: titleStyle }, '终端基本信息'),
          h(PlatformModuleFormGrid, { columns: 3 }, fields.slice(0, 6).map(renderField)),
        ),
        h('section', { className: 'platform-module', style: moduleStyle },
          h(Typography.Title, { level: 4, style: titleStyle }, '终端部署与状态'),
          h(PlatformModuleFormGrid, { columns: 3 }, fields.slice(6).map(renderField)),
        ),
        h(PlatformPageFooter, {
          secondaryActions: h(Button, { onClick: () => openPage(page.key) }, '取消'),
          primaryAction: h(Button, { type: 'primary', onClick: () => form.submit() }, '保存'),
        }),
      ),
    );
  }

  function TerminalDetailPage({ page, params, openPage }) {
    const row = getTerminalRows(page).find(item => String(item.terminalNo) === String(params?.terminalNo));
    if (!row) return h('div', { className: 'page-stack platform-independent-detail-page' }, h(Empty, { description: '未找到对应终端' }));
    const value = (key, label, content = row[key]) => ({ key, label, children: formatValue(content) });
    return h('div', { className: 'page-stack platform-independent-detail-page' },
      h('section', { className: 'platform-module', style: { background: 'var(--ops-card-bg)', borderRadius: 4, padding: 16 } },
        h(Typography.Title, { level: 4, style: { margin: '0 0 12px', fontSize: 16, fontWeight: window.__OPS_PLATFORM_CONFIG__.theme.token.fontWeightStrong || 500 } }, '终端基本信息'),
        h(PlatformModuleDescriptions, { column: 3, items: [
          value('terminalNo', '终端编号'), value('merchantNo', '商户编号'), value('merchantName', '绑定商户名称'), value('serialNo', '终端序列号'),
          value('terminalType', '终端类型'), value('model', '终端型号'), value('communicationMode', '通信方式'), value('installLocation', '安装位置'),
          { key: 'terminalStatus', label: '终端状态', children: terminalStatus(row.terminalStatus) }, { key: 'bindingStatus', label: '绑定状态', children: terminalStatus(row.bindingStatus) },
        ] }),
      ),
      h('section', { className: 'platform-module', style: { background: 'var(--ops-card-bg)', borderRadius: 4, padding: 16 } },
        h(Typography.Title, { level: 4, style: { margin: '0 0 12px', fontSize: 16, fontWeight: window.__OPS_PLATFORM_CONFIG__.theme.token.fontWeightStrong || 500 } }, '终端生命周期'),
        h(PlatformModuleDescriptions, { column: 3, items: [value('installedAt', '安装日期'), value('lastActiveAt', '最后活跃时间'), value('remark', '备注', row.remark || '—')] }),
      ),
    );
  }

  const payeeStore = { rows: null };
  function getPayeeRows(page) {
    if (!payeeStore.rows) payeeStore.rows = (page.rows || []).map(row => ({ ...row }));
    return payeeStore.rows;
  }

  function payeeStatus(value) {
    const tones = { 启用: 'success', 停用: 'default' };
    return h(Badge, { status: tones[value] || 'processing', text: formatValue(value) });
  }

  function payeeMatch(row, field, value) {
    if (isEmpty(value)) return true;
    const actual = row[field.key];
    if (field.control === 'select') return String(actual) === String(value);
    return String(actual ?? '').toLocaleLowerCase().includes(String(value).trim().toLocaleLowerCase());
  }

  function PayeeEditorContent({ page, form, record, editing, onFinish }) {
    const fields = page.form?.fields || [];
    const renderField = field => h(Form.Item, {
      key: field.key, name: field.key, label: field.label, className: field.wide ? 'platform-overlay-form-wide' : '',
      rules: field.required ? [{ required: true, message: `${field.control === 'select' ? '请选择' : '请输入'}${field.label}` }] : [],
    }, renderControl({ ...field, disabled: editing && field.key === page.rowKey }));
    return h(Form, { form, layout: 'vertical', onFinish },
      h(PlatformOverlayFormGrid, { columns: page.form?.columns || 2 }, fields.map(renderField)),
    );
  }

  function PayeeDetailContent({ page, row }) {
    return h('div', { className: 'page-stack platform-detail-stack' }, (page.detail?.groups || []).map(group =>
      h('section', { key: group.key, className: 'platform-detail-section' },
        h('h3', { className: 'ops-spec-detail-title' }, group.title),
        h(PlatformModuleDescriptions, { column: group.columns || 3, items: payeeDetailItems(row, group.fields) }),
      ),
    ));
  }

  function PayeeListPage({ page, openPage }) {
    const [form] = Form.useForm();
    const [editorForm] = Form.useForm();
    const [rows, setRows] = React.useState(() => [...getPayeeRows(page)]);
    const [applied, setApplied] = React.useState({});
    const [density, setDensity] = React.useState('middle');
    const [currentPage, setCurrentPage] = React.useState(1);
    const [pageSize, setPageSize] = React.useState(10);
    const [refreshing, setRefreshing] = React.useState(false);
    const [visibleColumnKeys, setVisibleColumnKeys] = React.useState(() => (page.columns || []).map(column => column.key));
    const [editor, setEditor] = React.useState(null);
    const [selected, setSelected] = React.useState(null);
    const { message: feedback } = App.useApp();
    React.useEffect(() => {
      const sync = () => setRows([...getPayeeRows(page)]);
      window.addEventListener('ops-payee-data-changed', sync);
      return () => window.removeEventListener('ops-payee-data-changed', sync);
    }, [page]);
    React.useEffect(() => {
      editorForm.resetFields();
      editorForm.setFieldsValue(editor?.record || { payeeStatus: '启用' });
    }, [editorForm, editor?.mode, editor?.record?.[page.rowKey]]);
    const filtered = rows.filter(row => (page.query || []).every(field => payeeMatch(row, field, applied[field.key])));
    const pageRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const dataColumns = (page.columns || []).map(column => ({
      key: column.key, title: column.title, dataIndex: column.key, width: column.width, ellipsis: column.ellipsis,
      render: (_, row) => column.format === 'status' ? payeeStatus(row[column.key])
        : column.format === 'category' ? formatValue(row[column.key])
          : formatValue(row[column.key]),
    }));
    const columns = dataColumns.filter(column => visibleColumnKeys.includes(column.key));
    columns.push({
      key: 'action', title: '操作', fixed: 'right', width: actionColumnWidth(150, 2), align: 'center',
      render: (_, row) => h(Space, { size: 8 },
        h(Button, { type: 'link', className: 'table-action-link', onClick: () => {
          if (page.detailPresentation === 'page' && page.detailPageKey) openPage(page.detailPageKey, { [page.rowKey]: String(row[page.rowKey]) });
          else setSelected(row);
        } }, '查看详情'),
        h(Button, { type: 'link', className: 'table-action-link', onClick: () => {
          if (page.createPresentation === 'page' && page.editPageKey) openPage(page.editPageKey, { [page.rowKey]: String(row[page.rowKey]) });
          else setEditor({ mode: 'edit', record: row });
        } }, '编辑'),
      ),
    });
    function submit(values) { setApplied(values || {}); setCurrentPage(1); }
    function refresh() {
      if (refreshing) return;
      setRefreshing(true); setRows([...getPayeeRows(page)]);
      window.setTimeout(() => setRefreshing(false), 320);
    }
    const queryForm = h(PlatformQueryForm, { form, columns: 3, onFinish: submit,
      actions: h(React.Fragment, null,
        h(Button, { onClick: () => { form.resetFields(); submit({}); } }, '重置'),
        h(Button, { type: 'primary', htmlType: 'submit' }, '查询'))
    }, (page.query || []).map(field => h(Form.Item, { key: field.key, name: field.key, label: field.label }, renderControl(field))));
    const tableRegion = h('section', { className: 'table-region' },
      h(PlatformTableToolbar, { title: page.title, size: density, onSizeChange: setDensity, onRefresh: refresh, refreshLoading: refreshing,
        columnOptions: (page.columns || []).map(column => ({ key: column.key, label: column.title })),
        visibleColumnKeys, onVisibleColumnKeysChange: setVisibleColumnKeys,
        primaryAction: h(Button, { type: 'primary', onClick: () => {
          if (page.createPresentation === 'page' && page.formPageKey) openPage(page.formPageKey);
          else setEditor({ mode: 'create', record: null });
        } }, '新增入账方信息') }),
      h(PlatformTable, { rowKey: page.rowKey, size: density, columns, dataSource: pageRows, scroll: { x: page.scrollX || 'max-content' }, pagination: false,
        locale: { emptyText: h(Empty, { description: '暂无符合条件的入账方，请调整查询条件' }) } }),
      h(PlatformPagination, { current: currentPage, pageSize, total: filtered.length, pageSizes: page.pageSizes || [10, 20, 50],
        onChange: (next, size) => { setCurrentPage(next); if (size !== pageSize) setPageSize(size); } }));
    function closeEditor() { setEditor(null); editorForm.resetFields(); }
    function submitEditor(values) {
      const existing = editor?.record;
      const editing = editor?.mode === 'edit' && existing;
      const next = {
        ...existing,
        ...values,
        [page.rowKey]: values[page.rowKey]?.trim() || existing?.[page.rowKey] || `P${Date.now()}`,
        payeeStatus: values.payeeStatus || existing?.payeeStatus || '启用',
        updatedAt: new Date().toLocaleString('zh-CN', { hour12: false }),
      };
      payeeStore.rows = editing
        ? getPayeeRows(page).map(row => row[page.rowKey] === existing[page.rowKey] ? next : row)
        : [next, ...getPayeeRows(page)];
      window.dispatchEvent(new Event('ops-payee-data-changed'));
      feedback.success(editing ? '入账方信息已更新' : '入账方信息已新增');
      closeEditor();
    }
    const editorOpen = Boolean(editor);
    const editorTitle = editor?.mode === 'edit' ? (page.form?.editTitle || '编辑入账方信息') : (page.form?.title || '新增入账方信息');
    const editorPresentation = (page.form?.fields || []).length > 10 ? 'drawer' : 'modal';
    const editorContent = h(PayeeEditorContent, { page, form: editorForm, record: editor?.record, editing: editor?.mode === 'edit', onFinish: submitEditor });
    const editorOverlay = editorPresentation === 'drawer'
      ? h(Drawer, {
        className: 'platform-form-overlay', title: editorTitle, width: Math.min(page.form?.width || 860, window.innerWidth),
        open: editorOpen, closable: { placement: 'end' }, onClose: closeEditor,
        footer: h('div', { className: 'platform-drawer-footer' }, h(Space, { size: 8 },
          h(Button, { onClick: closeEditor }, '取消'),
          h(Button, { type: 'primary', onClick: () => editorForm.submit() }, editor?.mode === 'edit' ? '保存' : '新增'),
        )),
      }, editorContent)
      : h(Modal, {
        title: editorTitle, open: editorOpen, width: page.form?.width || 680,
        onCancel: closeEditor, onOk: () => editorForm.submit(), okText: editor?.mode === 'edit' ? '保存' : '新增', cancelText: '取消',
      }, editorContent);
    const detailOverlay = h(Drawer, {
      className: 'platform-detail-overlay', title: page.detail?.title || '入账方信息详情',
      width: Math.min(page.detail?.width || 860, window.innerWidth), open: Boolean(selected), closable: { placement: 'end' }, onClose: () => setSelected(null),
      footer: h('div', { className: 'platform-drawer-footer' }, h(Button, { onClick: () => setSelected(null) }, '关闭')),
    }, selected && h(PayeeDetailContent, { page, row: selected }));
    return h('div', { className: 'page-stack platform-list-stack' }, queryForm,
      h(Divider, { style: { margin: 0, borderColor: 'var(--ops-query-divider)' } }), tableRegion,
      editorOverlay, detailOverlay);
  }

  function payeeDetailItems(row, fields) {
    return (fields || []).map(field => ({
      key: field.key, label: field.label, span: field.span,
      children: field.format === 'status' ? payeeStatus(row[field.key])
        : field.format === 'category' ? formatValue(row[field.key])
          : h('span', { className: 'ops-spec-description-value' }, formatValue(row[field.key])),
    }));
  }

  function PayeeFormPage({ page, params, openPage }) {
    const [form] = Form.useForm();
    const { message: feedback } = App.useApp();
    const payeeNo = params?.[page.rowKey];
    const existing = getPayeeRows(page).find(row => String(row[page.rowKey]) === String(payeeNo));
    const editing = Boolean(existing);
    const fields = page.form?.fields || [];
    React.useEffect(() => {
      form.resetFields();
      form.setFieldsValue(existing || { payeeStatus: '启用' });
    }, [form, payeeNo, existing?.[page.rowKey]]);
    function submit(values) {
      const next = {
        ...existing,
        ...values,
        [page.rowKey]: values[page.rowKey]?.trim() || existing?.[page.rowKey] || `P${Date.now()}`,
        payeeStatus: values.payeeStatus || existing?.payeeStatus || '启用',
        updatedAt: new Date().toLocaleString('zh-CN', { hour12: false }),
      };
      payeeStore.rows = editing
        ? getPayeeRows(page).map(row => row[page.rowKey] === existing[page.rowKey] ? next : row)
        : [next, ...getPayeeRows(page)];
      window.dispatchEvent(new Event('ops-payee-data-changed'));
      feedback.success(editing ? '入账方信息已更新' : '入账方信息已新增');
      openPage(page.key);
    }
    const renderField = field => h(Form.Item, {
      key: field.key, name: field.key, label: field.label, className: field.wide ? 'platform-module-form-wide' : '',
      rules: field.required ? [{ required: true, message: `${field.control === 'select' ? '请选择' : '请输入'}${field.label}` }] : [],
    }, renderControl({ ...field, disabled: editing && field.key === page.rowKey }));
    const title = editing ? (page.form?.editTitle || '编辑入账方信息') : (page.form?.title || '新增入账方信息');
    return h('section', { className: 'platform-module platform-independent-form-module' },
      h(Form, { form, layout: 'vertical', onFinish: submit },
        h(Typography.Title, { level: 4, className: 'platform-independent-form-title' }, title),
        h(PlatformModuleFormGrid, { columns: page.form?.columns || 3 }, fields.map(renderField)),
        h('div', { className: 'platform-independent-form-actions' },
          h(Button, { type: 'primary', onClick: () => form.submit() }, editing ? '保存' : '新增'),
          h(Button, { onClick: () => openPage(page.key) }, '取消'),
        ),
      ),
    );
  }

  function PayeeDetailPage({ page, params }) {
    const row = getPayeeRows(page).find(item => String(item[page.rowKey]) === String(params?.[page.rowKey]));
    if (!row) return h('div', { className: 'page-stack platform-independent-detail-page' }, h(Empty, { description: '未找到对应入账方' }));
    return h('div', { className: 'page-stack platform-independent-detail-page' }, (page.detail?.groups || []).map(group =>
      h('section', { key: group.key, className: 'platform-module', style: { background: 'var(--ops-card-bg)', borderRadius: 4, padding: 16 } },
        h(Typography.Title, { level: 4, className: 'ops-spec-detail-title' }, group.title),
        h(PlatformModuleDescriptions, { column: group.columns || 3, items: payeeDetailItems(row, group.fields) }),
      ),
    ));
  }

  function ListPage({ openPage = () => {} } = {}) {
    const query = spec.list.query;
    const table = spec.list.table;
    const [form] = Form.useForm();
    const [createForm] = Form.useForm();
    const { message: feedback, modal } = App.useApp();
    const [applied, setApplied] = React.useState({});
    const [rows, setRows] = React.useState(table.rows || []);
    const [selected, setSelected] = React.useState(null);
    const [createOpen, setCreateOpen] = React.useState(false);
    const [density, setDensity] = React.useState('middle');
    const [currentPage, setCurrentPage] = React.useState(1);
    const [pageSize, setPageSize] = React.useState(table.pageSize || 10);
    const [refreshing, setRefreshing] = React.useState(false);
    const [visible, setVisible] = React.useState((table.columns || []).map(column => column.key));
    const [selectedKeys, setSelectedKeys] = React.useState([]);
    const [uploadStatus, setUploadStatus] = React.useState(null);
    const [asyncState, setAsyncState] = React.useState(() => Object.fromEntries((query.fields || []).filter(field => field.control === 'async-select').map(field => [field.key, { options: field.options?.items || [], loading: false }])));
    const shown = rows.filter(row => matchRow(row, query.fields, applied));
    const pageSizeOptions = (table.pageSizes || [10, 20, 50]).map(Number).filter(size => Number.isFinite(size) && size > 0);
    const pageRows = shown.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const queryFields = query.fields || [];
    const actualColumns = (table.columns || []).filter(column => visible.includes(column.key)).map(column => ({
      key: column.key, title: column.format === 'amount' ? `${column.title}(${column.unit})` : column.title,
      dataIndex: column.key, ...textColumnProps(column), align: column.align,
      render: (value, row) => readField(row, column),
    }));
    const rowActions = table.rowActions || [];
    const selectionEnabled = Boolean(table.selection?.enabled);
    const selectionKey = table.selection?.keyField || table.rowKey;
    const selectedRows = shown.filter(row => selectedKeys.includes(row[selectionKey]));
    if (table.detail || rowActions.length) actualColumns.push({
      key: 'action', title: '操作', fixed: 'right', width: table.actionDisplay === 'expanded'
        ? (table.actionWidth || 240)
        : actionColumnWidth(table.actionWidth || 150, maxVisibleActionCount(table, shown)), align: 'center',
      render: (_, row) => {
        const actions = [
          ...(table.detail ? [{ key: 'detail', label: '查看详情', onClick: () => table.detail.presentation === 'page'
            ? openPage(table.detail.pageKey, { [table.detail.routeParam || table.rowKey]: String(row[table.rowKey]) })
            : setSelected(row) }] : []),
          ...rowActions.filter(action => !action.visibleWhen || String(row[action.visibleWhen.field]) === String(action.visibleWhen.value))
            .map(action => ({ key: `row-action:${action.key}`, label: action.label, danger: Boolean(action.danger),
              onClick: () => applyAction(row, action, table, setRows, feedback, modal) })),
        ];
        const actionButton = action => h(Button, { key: action.key, type: 'link', className: 'table-action-link',
          danger: action.danger, onClick: action.onClick }, action.label);
        if (table.actionDisplay === 'expanded') {
          const lines = [];
          for (let index = 0; index < actions.length; index += 3) {
            lines.push(h('div', { key: index, className: 'ops-spec-row-actions-line' }, ...actions.slice(index, index + 3).map(actionButton)));
          }
          return h('div', { className: 'ops-spec-row-actions-expanded' }, ...lines);
        }
        if (actions.length < 3) return h(Space, { size: 8 }, ...actions.map(actionButton));
        return h(Space, { size: 8 },
          actionButton(actions[0]),
          h(Dropdown, {
            key: 'more', trigger: ['click'],
            menu: {
              items: actions.slice(1).map((action, index) => ({ key: String(index + 1), label: action.label, danger: action.danger })),
              onClick: ({ key }) => actions[Number(key)]?.onClick(),
            },
          }, h(Button, { type: 'link', className: 'table-action-link', icon: h(DownOutlined),
            iconPlacement: 'end' }, '更多')),
        );
      },
    });
    function refresh() {
      if (refreshing) return;
      setRefreshing(true);
      setApplied(current => ({ ...current }));
      window.setTimeout(() => setRefreshing(false), 320);
    }
    function submit(values) {
      const next = normalizeQueryValues(queryFields, values);
      setApplied(next); setCurrentPage(1);
      setSelectedKeys(keys => keys.filter(key => rows.some(row => String(row[selectionKey]) === String(key) && matchRow(row, queryFields, next))));
    }
    function loadAsyncOptions(field) {
      const current = asyncState[field.key] || {};
      if (current.loading || current.loaded) return;
      const options = field.options || {};
      setAsyncState(state => ({ ...state, [field.key]: { ...state[field.key], loading: true, error: undefined } }));
      window.setTimeout(() => {
        if (options.errorMessage) setAsyncState(state => ({ ...state, [field.key]: { ...state[field.key], loading: false, loaded: true, error: options.errorMessage } }));
        else setAsyncState(state => ({ ...state, [field.key]: { options: options.items || [], loading: false, loaded: true } }));
      }, Math.max(0, Number(options.delayMs || 0)));
    }
    function applyBatch(action) {
      if (!selectedRows.length) { feedback.info?.('请先选择记录'); return; }
      const update = () => {
        setRows(current => current.flatMap(row => {
          if (!selectedKeys.includes(row[selectionKey])) return [row];
          if (action.remove) return [];
          return [{ ...row, ...(action.patch || {}), updatedAt: new Date().toLocaleString('zh-CN', { hour12: false }) }];
        }));
        setSelectedKeys([]);
        feedback.success(action.successMessage || `已处理 ${selectedRows.length} 条记录`);
      };
      if (action.confirm) modal.confirm(withModalDividers({ title: action.confirm.title || action.label, content: action.confirm.content || `确认对 ${selectedRows.length} 条记录执行此操作？`, okText: action.confirm.okText || '确定', cancelText: '取消', okButtonProps: action.danger ? { danger: true } : undefined, mask: { closable: true }, onOk: update }));
      else update();
    }
    function handleUpload(info) {
      const file = info?.file?.originFileObj || info?.file;
      if (!file) return;
      const finish = content => {
        setUploadStatus({ name: file.name, size: file.size, content: String(content || '') });
        feedback.success(table.upload?.successMessage || `已读取文件：${file.name}`);
      };
      if (typeof file.text === 'function') void file.text().then(finish).catch(() => feedback.error?.('文件读取失败，请重试'));
      else finish('');
    }
    function exportRows(scope = table.export?.scope || 'all') {
      const source = scope === 'selected' ? selectedRows : scope === 'current-page' ? pageRows : shown;
      if (scope === 'selected' && !source.length) { feedback.info?.('请先选择记录'); return; }
      const columns = (table.columns || []).filter(column => visible.includes(column.key));
      downloadText(`\ufeff${csv(source, columns)}`, table.export?.fileName || `${table.title || '列表'}-${Date.now()}.csv`);
      feedback.success(table.export?.successMessage || '文件已生成');
    }
    const batchMenu = table.batchActions?.length ? { items: table.batchActions.map(action => ({ key: action.key, label: `${action.label}${selectedRows.length ? `（${selectedRows.length}）` : ''}`, danger: action.danger })), onClick: ({ key }) => applyBatch(table.batchActions.find(action => action.key === key)) } : undefined;
    const fileActions = [];
    if (table.upload) fileActions.push(h('span', { key: 'upload' },
      h(Upload, { accept: table.upload.accept, beforeUpload: () => false, maxCount: 1, showUploadList: false, onChange: handleUpload },
        h(Button, { icon: h(UploadOutlined) }, table.upload.label || '上传文件')),
      uploadStatus && h(Typography.Text, { type: 'secondary', style: { marginInlineStart: 8 } }, `已读取 ${uploadStatus.name}`)));
    if (table.downloads?.template) fileActions.push(h(Button, { key: 'template', onClick: () => { downloadText(table.downloads.template.content || '', table.downloads.template.fileName || '导入模板.csv'); feedback.success('模板已下载'); } }, table.downloads.template.label || '下载模板'));
    if (table.downloads?.result) fileActions.push(h(Button, { key: 'result', onClick: () => { downloadText(table.downloads.result.content || csv(rows, table.columns || []), table.downloads.result.fileName || '处理结果.csv'); feedback.success('结果已下载'); } }, table.downloads.result.label || '下载结果'));
    if (table.export) fileActions.push(h(Button, { key: 'export', onClick: () => exportRows() }, table.export.label || '导出'));
    const statistics = (table.statistics || []).map(stat => {
      const values = shown.map(row => Number(row[stat.key])).filter(value => Number.isFinite(value));
      const total = stat.aggregate === 'count' ? shown.length : values.reduce((sum, value) => sum + value, 0);
      const value = stat.format === 'amount' ? total.toLocaleString('zh-CN', { minimumFractionDigits: stat.precision ?? 2, maximumFractionDigits: stat.precision ?? 2 }) : String(total);
      return h('span', { key: stat.key, className: 'ops-spec-statistic' }, h('span', { className: 'ops-spec-label' }, stat.label), h('span', { className: 'ops-spec-statistic-value' }, `${value}${stat.unit ? ` ${stat.unit}` : ''}`));
    });
    const createFields = table.create?.form?.fields || [];
    const createPresentation = table.create && (createFields.length > 10 ? 'drawer' : table.create.presentation || 'modal');
    const submitting = React.useRef(false);
    function create(values) {
      if (submitting.current) return;
      submitting.current = true;
      const normalized = Object.fromEntries(Object.entries(values).map(([key, value]) => {
        const field = table.create.form.fields.find(item => item.key === key);
        if (field?.control === 'date') return [key, value?.format('YYYY-MM-DD') ?? null];
        if (field?.control === 'date-range') return [key, value?.map(item => item.format('YYYY-MM-DD')).join(' ~ ') ?? null];
        return [key, value];
      }));
      const id = `${table.idPrefix || 'SPEC'}${Date.now()}`;
      const rowKeyValue = normalized[table.rowKey] || table.create.defaults?.[table.rowKey] || id;
      const row = { ...table.create.defaults, ...normalized, [table.rowKey]: rowKeyValue };
      if (row.acceptanceTime && !row.acceptanceDate) row.acceptanceDate = String(row.acceptanceTime).slice(0, 10);
      if (Array.isArray(row.relatedOrders) && row.totalAmount === undefined) {
        row.totalAmount = row.relatedOrders.reduce((sum, order) => sum + (Number(order.amount) || 0), 0);
      }
      setRows(current => [row, ...current]);
      setApplied({}); form.resetFields(); createForm.resetFields(); setCurrentPage(1);
      setCreateOpen(false); createForm.resetFields();
      feedback.success(table.create.successMessage || '新增成功');
    }
    const createContent = table.create && h(
      Form,
      { form: createForm, layout: 'vertical', onFinish: create },
      h(
        PlatformOverlayFormGrid,
        { columns: table.create.form.columns || 2 },
        createFields.map(field => h(Form.Item, {
          key: field.key, name: field.key, label: field.label,
          className: field.wide ? 'platform-overlay-form-wide' : '',
          ...(field.control === 'file' ? {
            getValueFromEvent: file => file?.target?.files?.[0] || file || null,
          } : {}),
          rules: field.required ? [{ required: true, message: `${field.control === 'select' || field.control === 'file' ? '请选择' : '请输入'}${field.label}` }] : [],
        }, renderControl(field))),
      ),
    );
    const createOverlay = table.create && (createPresentation === 'drawer'
      ? h(Drawer, {
        className: 'platform-form-overlay', title: table.create.form.title, width: Math.min(table.create.width || 860, window.innerWidth),
        open: createOpen, closable: { placement: 'end' }, onClose: () => setCreateOpen(false),
        footer: h('div', { className: 'platform-drawer-footer' }, h(Space, { size: 8 },
          h(Button, { onClick: () => setCreateOpen(false) }, '取消'),
          h(Button, { type: 'primary', onClick: () => createForm.submit() }, table.create.form.submit?.label || '保存'),
        )),
      }, createContent)
      : h(Modal, {
        title: table.create.form.title, open: createOpen, width: table.create.width || 640,
        onCancel: () => setCreateOpen(false), onOk: () => createForm.submit(),
        okText: table.create.form.submit?.label || '保存', cancelText: '取消',
      }, createContent));
    return h('div', { className: 'page-stack platform-list-stack' },
      h(PlatformQueryForm, { form, columns: query.columns || 3, collapsible: Boolean(query.collapseThreshold), onFinish: submit,
        actions: h(React.Fragment, null,
          h(Button, { onClick: () => { form.resetFields(); setApplied({}); setCurrentPage(1); } }, '重置'),
          h(Button, { type: 'primary', htmlType: 'submit' }, '查询')),
      }, queryFields.map(field => h(Form.Item, { key: field.key, name: field.key, label: field.label }, renderControl(field, asyncState[field.key], loadAsyncOptions)))),
      h(Divider, { style: { margin: 0, borderColor: 'var(--ops-query-divider)' } }),
      h('section', { className: 'table-region' },
      h(PlatformTableToolbar, { title: h('span', { className: 'ops-spec-title-with-statistics' }, h('span', { className: 'ops-spec-title-label' }, table.title), statistics.length ? h('span', { className: 'ops-spec-statistics' }, ...statistics) : null), onRefresh: refresh, refreshLoading: refreshing, size: density, onSizeChange: setDensity,
          showRefresh: table.toolbar?.showRefresh === true, showDensity: table.toolbar?.showDensity === true,
          showColumnSettings: table.toolbar?.showColumnSettings !== false,
          columnOptions: table.columns.map(column => ({ key: column.key, label: column.format === 'amount' ? `${column.title}(${column.unit})` : column.title })),
          visibleColumnKeys: visible, onVisibleColumnKeysChange: setVisible,
          secondaryActions: h(Space, { size: 8, wrap: true }, ...fileActions,
            selectionEnabled && h(Typography.Text, { key: 'selection-count', type: 'secondary' }, `已选 ${selectedRows.length} 条`),
            batchMenu && h(Dropdown, { key: 'batch', menu: batchMenu, trigger: ['click'] }, h(Button, { disabled: !selectedRows.length }, '批量操作'))),
          primaryAction: table.create && h(Button, { type: 'primary', onClick: () => { submitting.current = false; setCreateOpen(true); } }, table.create.label),
        }),
        h(PlatformTable, { size: density, rowKey: selectionEnabled ? selectionKey : table.rowKey, columns: actualColumns, dataSource: pageRows,
          rowSelection: selectionEnabled ? { selectedRowKeys: selectedKeys, onChange: keys => setSelectedKeys(keys) } : undefined,
          scroll: { x: table.scrollX || 'max-content' }, pagination: false,
          locale: { emptyText: h(Empty, { description: '暂无符合条件的记录，请调整查询条件' }) },
        }),
        h(PlatformPagination, { current: currentPage, pageSize, total: shown.length, pageSizes: pageSizeOptions,
          onChange: (next, size) => { setCurrentPage(next); if (size !== pageSize) setPageSize(size); } }),
      ),
      createOverlay,
      h(Detail, { record: selected, onClose: () => setSelected(null) }),
    );
  }

  const configuredProjectKeys = (window.__OPS_PLATFORM_CONFIG__.projects || []).map(project => project.key);
  const projectKeys = [spec.shell.projectKey, ...configuredProjectKeys.filter(key => key !== spec.shell.projectKey)];
  const detail = spec.list.table.detail;
  const pages = [{ key: spec.shell.pageKey, title: spec.metadata.title, group: spec.shell.group,
    projectKeys, layout: 'plain', render: context => h(ListPage, context) }];
  if (detail?.presentation === 'page') pages.push({ key: detail.pageKey, title: detail.title, group: spec.shell.group,
    projectKeys, layout: detail.layout || 'single-module', showInMenu: false,
    render: context => {
      const id = context.params?.[detail.routeParam || spec.list.table.rowKey];
      const record = (spec.list.table.rows || []).find(row => String(row[spec.list.table.rowKey]) === String(id));
      return h('div', { className: 'page-stack platform-independent-detail-page' },
        record ? h(DetailContent, { record, independent: true }) : h(Empty, { description: '未找到对应对象' }));
    } });
  (spec.additionalPages || []).forEach(page => {
    if (page.type === 'terminal-list') {
      pages.push({ key: page.key, title: page.title, group: page.group || spec.shell.group,
        projectKeys: page.projectKeys || projectKeys, layout: 'plain', render: context => h(TerminalListPage, { page, ...context }) });
      if (page.createPresentation === 'page' && page.formPageKey) pages.push({ key: page.formPageKey, title: '新增终端', group: page.group || spec.shell.group,
        projectKeys: page.projectKeys || projectKeys, layout: 'single-module', showInMenu: false,
        render: context => h(TerminalCreatePage, { page, ...context }) });
      if (page.detailPresentation === 'page' && page.detailPageKey) pages.push({ key: page.detailPageKey, title: '终端详情', group: page.group || spec.shell.group,
        projectKeys: page.projectKeys || projectKeys, layout: 'multi-module', showInMenu: false,
        render: context => h(TerminalDetailPage, { page, ...context }) });
      return;
    }
    if (page.type === 'payee-list') {
      pages.push({ key: page.key, title: page.title, group: page.group || spec.shell.group,
        projectKeys: page.projectKeys || projectKeys, layout: 'plain', render: context => h(PayeeListPage, { page, ...context }) });
      if (page.createPresentation === 'page' && page.formPageKey) pages.push({ key: page.formPageKey, title: page.form?.title || '新增入账方信息', group: page.group || spec.shell.group,
        projectKeys: page.projectKeys || projectKeys, layout: 'single-module', showInMenu: false,
        render: context => h(PayeeFormPage, { page, ...context }) });
      if (page.createPresentation === 'page' && page.editPageKey) pages.push({ key: page.editPageKey, title: page.form?.editTitle || '编辑入账方信息', group: page.group || spec.shell.group,
        projectKeys: page.projectKeys || projectKeys, layout: 'single-module', showInMenu: false,
        render: context => h(PayeeFormPage, { page, ...context }) });
      if (page.detailPageKey && page.detailPresentation === 'page') pages.push({ key: page.detailPageKey, title: page.detail?.title || '入账方信息详情', group: page.group || spec.shell.group,
        projectKeys: page.projectKeys || projectKeys, layout: 'multi-module', showInMenu: false,
        render: context => h(PayeeDetailPage, { page, ...context }) });
    }
  });
  createRoot(document.getElementById('root')).render(
    h(PlatformProvider, null, h(PlatformShell, { pages })),
  );
}());
