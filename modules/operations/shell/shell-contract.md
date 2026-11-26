# Shell 业务接入契约

独立项目由脚手架复制本目录到 `src/platform/`。普通生成只读取本契约，导入这些公共接口；布局维护、截图和样式实现见 [Shell 维护参考](shell-maintenance.md)，仅修改公共框架时读取。

## 页面注册

`PlatformShell` 提供 Header、侧栏、页签、项目切换和内容出口。Header 必须保持白色 50px 高并横跨整个视口，侧栏只能位于 Header 下方并占主体左列，内容从主体右列开始；不要在业务页面重复创建一套 Header 或侧栏。

Header 项目切换入口使用 16px、500 字重的项目名，名称与箭头两端对齐，箭头右侧保留 8px；展开态 Logo 右侧保留 12px。品牌 Logo 外层和内部图形均默认为 30px，并在品牌容器内垂直、水平居中。项目 Dropdown 面板与入口按钮等宽。个人中心 Dropdown 使用 240px 宽的紧凑面板，左右内距 16px、上下内距 12px/6px，展示 `shell.userName`、`shell.userEmail` 和“退出登录”操作，姓名 14px、邮箱 12px、退出操作 14px，退出必须有真实反馈。

```tsx
import type { PlatformPage } from './platform/PlatformShell';
export const pages: PlatformPage[] = [{
  key: 'business-page', title: '业务页面', group: '业务分组',
  projectKeys: ['platform-settings'],
  render: () => <BusinessPage />,
}];
```

可选 `layout`：`plain` 为平台主题背景上的查询/结果模块（浅色模式为浅灰背景和白色模块）；明确要求的新标签目标页用 `single-module` / `multi-module`。`showInMenu: false` 隐藏业务目标页菜单，仍可用 `render({ openPage })` 的 `openPage(key, params)` 打开。`canClose(): boolean | Promise<boolean>` 可阻止有未保存内容的页签关闭/跨项目切换。项目在复制后的 `platform.config.json.projects` 定义，仅保留实际生成的项目与导航。

页面配置可显式设置 `shell.resetOnReload: true`。开启后浏览器刷新忽略旧的 URL 页签和 `sessionStorage` 导航状态，清理旧的项目 / 页签记录并恢复首个可用项目的首个初始页面；Shell 顶部刷新和页签刷新也使用同一重置入口。同一次打开期间的页签切换仍按正常 Shell 行为工作。默认不启用。

一级菜单的 `group` 默认使用业务页面名推导，去掉“查询”“列表”“页面”等展示后缀；skill 名称、产品品牌名和运行时名称不作为业务分组。

路由为 `#项目key/页面key?对象参数=值`，刷新恢复页签 ID 和对象参数；sessionStorage 不保存业务数据。同项目页签保持挂载，跨项目卸载业务页。需要刷新恢复业务输入时由页面明确实现。列表打开隐藏的新标签详情时，当前对象 ID 必须通过路由参数、可恢复的页面状态或页面约定的 sessionStorage 绑定保存；不能只依赖模块级内存变量，否则刷新详情页会退化为空状态。详情页在绑定缺失时才显示空状态。

## 查询与列表

- `PlatformQueryForm`：继承 Ant Form props，`columns={3 | 4}`，默认不显示展开 / 收起；只有需求明确要求时才传 `collapsible` 和 `defaultExpanded`。children 为 Form.Item，`actions` 放查询/重置。所有可见 Form.Item 共用标签区宽度（取最长可见标签），标签右对齐，标签与控件间距 8px，控件左边缘保持对齐；响应式列数或明确启用的展开状态变化时重新对齐。查询按钮用 `htmlType="submit"`，操作区自动靠最后一列右侧；收起只显示首行，Form 保留字段值。
- `PlatformQueryForm` 的 `actions` 按钮区域整体右对齐，组内顺序必须是辅助按钮在左、主按钮在右；主按钮始终是组内最右侧业务按钮，窄屏换行不得反转顺序。
- `PlatformTable<T>`：继承 Ant Table props，可传 `columnAlign="left" | "center" | "right"`；单列 `align` 优先。操作列用 `key: 'action'` 或标题“操作”，横向溢出时自动固定右侧，仍应按字段宽度传入 `scroll.x`。固定列保留 Ant Table 的 `*-shadow` 伪元素阴影；带阴影标记的固定单元格不得被 `overflow: hidden` 或 `contain: paint` 裁剪，同时保持不透明背景和独立层叠上下文。行操作按[列表页规则](../design-system/page-patterns/list.md)统计当前行可见项，3 项及以上默认使用 Ant Dropdown；用户明确要求展开时每行最多 3 个文字按钮并换行，规格模式设置 `list.table.actionDisplay: "expanded"`。文字按钮组之间固定使用 `layout.buttonGap`（默认 8px），React 操作列不要显式使用 `Space size={0}`。业务维护 rows、查询、loading、error、分页和列显隐状态。
- 列表分页使用 `PlatformPagination` / `YeePagination` 语义组件；实现由本地按钮、页码和共享 `Select` 每页条数选择组成，首末页使用“竖线 + 箭头”图标，禁用态为 `#CCCCCC`，当前页固定为平台主色实心方块和白色文字，并保留焦点环；摘要内部间距为 12px，右侧分页控件组间距为 4px；禁止直接渲染 Ant `Pagination`、浏览器原生 `<select>` 或手写 listbox。
- `PlatformTableToolbar`：`title`、`primaryAction`、`secondaryActions`；`onRefresh`、`refreshLoading`；`size` / `onSizeChange`（small/middle/large）；`columnOptions: { key, label }[]`、`visibleColumnKeys` / `onVisibleColumnKeysChange`。`showTitle` 和 `showColumnSettings` 默认 true，`showRefresh` 和 `showDensity` 默认 false；只有需求明确要求刷新或密度时才显式开启。标题继承平台字体栈，使用 16px 和显式 600 字重；业务按钮用 Ant Button，主操作 primary，辅助 default；设置工具使用内置图标。
- `PlatformTableValue`：`kind="status"`、`label`、Ant Badge 的 `status` 默认呈现状态点；`kind="category"` 默认纯文本。`display="status" | "tag" | "text"` 可切换，只有显式 `display="tag"` 才使用 Tag，`color` 为可选增强。

查询与列表放 `.page-stack`，中间放 Ant Divider（margin 0、颜色使用主题变量 `var(--ops-query-divider)`；浅色主题默认值由 `layout.queryDividerColor` 提供，深色主题由平台主题 token 提供）。表格区域使用 `.table-region`，行内操作 Button 可用 `.table-action-link`。普通列表使用白色查询模块和白色结果模块，不包无意义 Card。

## 弹层与详情

- 新增/编辑用 Ant Modal，`PlatformOverlayFormGrid` 包裹纵向 Form.Item，默认两列、可用 `columns={1}`；占满行用 `platform-overlay-form-wide`。字段间距由网格统一提供。
- 普通 Modal 自动继承标题、底部分割线；`App.useApp().modal.confirm/info` 等方法弹窗，以及列表行操作二次确认，都将参数先交给 `withModalDividers(options)`，统一显示 warning 图标、标题/正文/底部区域分割线和右下角操作按钮。危险确认按钮传 `okButtonProps={{ danger: true }}`。无副标题。遮罩关闭与取消行为一致，保存期间防重复提交。
- Ant Drawer 使用 `closable={{ placement: 'end' }}`；footer 用 `.platform-drawer-footer` 右对齐按钮，只读详情保留“关闭”。
- 详情 Drawer 加 `className="platform-detail-overlay"`，内容区使用主题容器底色（浅色模式为白色），四边保留 `24px` body padding；正文优先使用 `PlatformModuleDescriptions`。相邻详情分组沿用横向分隔线，线条上下各留 24px，不使用独立详情页的模块卡片样式。独立新标签详情页才使用白色主题容器模块、16px 内距、4px 圆角和 12px 模块间距。Modal 保持现有标题分割线、正文留白和底部操作区标准；平台 Provider 通过 Drawer root 样式注入主题容器色与分隔线变量。
- `PlatformModuleDescriptions` 继承 Ant Descriptions props，默认三列、行间 12px，支持 `column`、`rowGap`。详情内 Table 默认不加独立工具栏；格式遵守同一表头、状态、单位规则。

## 多模块页面（仅命中时）

先读 [module-page.md](../design-system/page-patterns/module-page.md)。`PlatformModule` 为主题容器色 Card（浅色模式为白色），支持 `title`、`extra`、`detail`、`hasTable`；详情传 detail，含表格传 hasTable。需要业务 Tabs 时传 Ant `TabsProps` 给 `tabs`，默认取代模块标题；仅明确要求标题下子 Tabs 时用 `tabsMode="subtabs"`。

`PlatformFormModule` 用于独立表单页的既有分组样式：主题容器色背景（浅色模式为白色）、4px 圆角、16px 标题和 16px 内边距。其内部 `PlatformModuleFormGrid` 默认 `columns={3}`，仅支持业务显式切换到 `columns={4}`；占满行用 `platform-module-form-wide`，窄屏自动单列。分组或多表单页使用 `PlatformPageFooter` 通栏主题容器色吸底操作，传 `primaryAction`、`secondaryActions`；操作组右对齐，组件默认按 `secondaryActions` 在左、`primaryAction` 在最右、间距 `layout.buttonGap`（8px）排列，详情默认无 footer。少量独立表单不使用 `PlatformPageFooter`，在所属模块内居中放置行内操作，顺序改为主按钮在左、辅助按钮在右，间距仍为 8px。

独立详情页的每个 `PlatformModule` 使用主题容器色背景（浅色模式为白色）、16px 标题字号和加粗字重、上下左右 16px 内边距；模块之间使用 12px 间距，不使用纵向灰色分割线，正文复用 `PlatformModuleDescriptions` 等详情描述组件。独立详情页不渲染页面顶部的返回列表按钮或与其配套的页面级标题，模块标题仍由 `PlatformModule` 提供。

## 主题与框架边界

`PlatformProvider` 包含 ConfigProvider + App、中文 locale、主题和弹层间距；`main.tsx` 已接入。字体沿用系统栈，正文 400、所有语义加粗和表头 500（中黑体）。各数值读复制后的平台配置，页面不重写导航、Logo、项目切换、页签和顶栏工具，不反向导入技能绝对路径。

所有静态 Logo 与构建资源随 Change 输出；开发时的 node_modules 可以是缓存链接，`preview.html` 运行不依赖该链接。
