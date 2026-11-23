# 运营后台 List Context

命中查询列表、搜索、表格或管理后台时读取。只加载本页模式和列表规则，不读取其他页面族。

- 页面模式：`modules/operations/design-system/page-patterns/list.md`
- 查询与表格复用 Runtime 的 `PlatformQueryForm`、`PlatformTableToolbar`、`PlatformTable` 和 `PlatformTableValue` 语义
- 查询条件按项目查询表单对齐：当前可见字段共用标签区宽度，取最长可见标签并右对齐，控件左边缘保持一致；标签与控件间距 8px，保留 24px 列间距、16px 行间距和 16px 查询区内距
- 查询区默认不显示展开 / 收起；只有原始需求明确要求折叠筛选时才启用 `PlatformQueryForm` 的 `collapsible`
- 横向溢出时操作列固定在右侧并配置 `scroll.x`；固定列保留 Ant Table 的 `*-shadow` 阴影，带阴影标记的单元格必须允许 `overflow: visible`，不能用 `contain: paint` 裁剪阴影
- 列表分页统一使用 `PlatformPagination` / `YeePagination` 语义组件，使用本地按钮和原生 `<select>`，不得直接使用 Ant `Pagination`；总数、页码、首末页、前后页和每页条数必须有真实行为
- 需要查看详情时在列表上下文中按需使用 Yee Boss `YeeDrawer` 映射，详情保留 `platform-detail-overlay`；需要新增时按需使用 `YeeModal` 映射或独立页，不改变 Shell。React 业务源码只从 `src/platform/YeeBossUI.tsx` 取得控件，不直接导入底层 UI 库
- 列表可以按需求组合多选、批量动作、上传/模板下载/结果下载、导出、异步选项、脱敏和可展开单元格；作用范围、错误恢复和本地 Mock 边界写进规格与 review 说明
- 独立详情页通过 `openPage(pageKey, { [routeParam]: objectId })` 绑定 URL 参数，刷新后由 `PageContext.params` 恢复对象，不使用模块级内存作为唯一来源
- 复杂审批、模块页、特殊交互只在需求明确涉及时再读取对应 onDemand 规则
