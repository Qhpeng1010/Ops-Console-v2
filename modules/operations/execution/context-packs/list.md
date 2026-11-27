# 运营后台 List Context

命中查询列表、搜索、表格或管理后台时读取。只加载本页模式和列表规则，不读取其他页面族。

- 页面模式：`modules/operations/design-system/page-patterns/list.md`
- 查询与表格复用 Runtime 的 `PlatformQueryForm`、`PlatformTableToolbar`、`PlatformTable` 和 `PlatformTableValue` 语义
- 查询条件按项目查询表单对齐：当前可见字段共用标签区宽度，取最长可见标签并右对齐，控件左边缘保持一致；标签与控件间距 8px，保留 24px 列间距、16px 行间距和 16px 查询区内距
- 查询区默认不显示展开 / 收起；只有原始需求明确要求折叠筛选时才启用 `PlatformQueryForm` 的 `collapsible`
- 横向溢出时操作列固定在右侧并配置 `scroll.x`；固定列保留 Ant Table 的 `*-shadow` 阴影，带阴影标记的单元格必须允许 `overflow: visible`，不能用 `contain: paint` 裁剪阴影
- 表格表头、正文行和单元格统一强制 44px 高度并垂直居中，使用 border-box 避免 Ant 默认行高或边框撑高；只有操作列设置 `align: 'center'`，其他列保持默认左对齐；类型、种类、性质等分类字段默认使用纯文本，只有需求明确要求时才显式使用 Tag
- 说明、描述、简介、备注和内容类文本，以及显式设置 `ellipsis` 的列，显示普通单行省略文字并通过 Tooltip 悬停查看全文；默认列宽 260px，显式宽度优先。禁止 `<details>/<summary>` 和蓝色展开箭头；`expandable-list` 兼容为完整拼接文本后省略并提示全文
- 列表分页统一使用 `PlatformPagination` / `YeePagination` 语义组件，使用共享 `Select` 组件实现每页条数，不能直接使用 Ant `Pagination`、浏览器原生 `<select>` 或手写 listbox；总数、页码、首末页、前后页和每页条数必须有真实行为；首末页使用约 18px、1.5px 笔画、线与箭头间留 1px 间距的“竖线 + 箭头”图标并保持左右对称，禁用态颜色为 `#CCCCCC`；每页条数选择使用固定宽度和标准 Select 焦点态。
- 需要查看详情时在列表上下文中按需使用 Yee Boss `YeeDrawer` 映射，详情保留 `platform-detail-overlay`；需要新增时按需使用 `YeeModal` 映射或独立页，不改变 Shell。React 业务源码只从 `src/platform/YeeBossUI.tsx` 取得控件，不直接导入底层 UI 库
- 列表可以按需求组合多选、批量动作、上传/模板下载/结果下载、导出、异步选项和脱敏；长文本使用省略与 Tooltip 提示全文，`expandable-list` 只作为拼接文字格式兼容，不渲染可展开单元格。作用范围、错误恢复和本地 Mock 边界写进规格与 review 说明
- 操作列宽度按当前数据中最多的可见操作数计算：以两项操作的配置宽度为基准，单项减少 16px，每增加一项依次增加 16px；显式展开操作模式沿用其专用宽度
- 独立详情页通过 `openPage(pageKey, { [routeParam]: objectId })` 绑定 URL 参数，刷新后由 `PageContext.params` 恢复对象，不使用模块级内存作为唯一来源
- 复杂审批、模块页、特殊交互只在需求明确涉及时再读取对应 onDemand 规则
