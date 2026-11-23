# Yee Boss 组件契约

这是组件约束的唯一维护入口，定义语义组件和实现适配层之间的关系。

## 两层约束

组件使用必须同时满足两层：

1. **语义层**：使用 `Yee*` 组件语义和对应的 Yee Boss 视觉、组合、交互规则。语义组件的映射、适用范围和验收要求登记在 `capability-registry.json`。
2. **实现层**：业务页面只能使用公共适配层导出的控件和图标。React 页面从复制到 `src/platform/YeeBossUI.tsx` 的适配层导入；ops-page-spec Runtime 从 `modules/operations/runtime/platform-entry.ts` 编译出的本地 `OpsPlatform` 导出获取。业务代码不得直接导入 `antd` 或 `@ant-design/icons`，也不得在页面内用原生元素替代已登记的组件。

`antd` 和 `@ant-design/icons` 是当前适配层的内部实现依赖，不是业务页面的第二套组件规范。若底层库替换，只修改适配层和 Runtime，不修改业务组件语义。

## 组件读取规则

- 每次生成都读取本契约；路由命中组件能力时，再读取 `capability-registry.json`，并把实际读取路径写入 Change 的 `generation-resources.json`。
- `query`、`table` 使用 `YeeGrid` 映射，分页使用 `YeePagination` / `PlatformPagination` 语义；Modal 表单使用 `YeeModal` 和 `PlatformOverlayFormGrid`；详情抽屉使用 `YeeDrawer`；文件选择使用 `YeeFileUpload`。
- 新增 / 编辑默认按字段数分流：不超过 10 个字段使用 `YeeModal`，超过 10 个字段使用 `YeeDrawer`；只有需求明确要求独立新标签页 / 独立页面时才使用 `PlatformModuleFormGrid` 的独立表单页。编辑复用新增表单的呈现和校验规则。
- 列表详情默认使用 `YeeDrawer`；只有需求明确要求独立详情页、新标签页或独立分享链接时，才使用 `detail.presentation: "page"` 和独立详情模块。
- `YeePagination` 的实现必须使用本地语义按钮和每页条数选择，禁止直接导出或渲染 Ant `Pagination` 组件；固定分页结构由平台 Runtime 和适配层维护。
- 独立表单页使用 `PlatformFormModule` 的既有分组样式：白色背景、4px 圆角、16px 标题和 16px 内边距；内部 `PlatformModuleFormGrid` 默认使用 3 列，仅在业务明确需要时传 `columns={4}`。分组或多表单页使用 `PlatformPageFooter` 通栏吸底，`secondaryActions` 在左、`primaryAction` 在最右，间距固定为 8px；少量表单改用模块内居中操作，主按钮在左、辅助按钮在右，不启用全局 footer。
- 独立详情页的 `PlatformModule` 必须保持白色模块、16px 加粗标题、16px 上下左右内边距和 12px 模块间距；只读正文使用 `PlatformModuleDescriptions` 等详情描述组件。详情页不添加顶部返回列表按钮或配套页面级标题。
- `YeeFileUpload` 的标准实现是适配层的 `Upload` 和 `UploadOutlined`，本地预览使用 `beforeUpload={() => false}`；禁止使用裸的 `<input type="file">` 作为业务上传控件。没有真实接口时只选择和校验本地文件，不虚构上传地址。
- 组件缺少稳定适配层时，先扩展适配层、Runtime 入口和注册表，再生成页面；不能在业务页面临时声明第三套组件约束。

## 来源边界

- 语义和验收：`modules/operations/design-system/director-rules/`、页面族规则和本契约。
- 机器可读映射：`modules/operations/execution/capability-model/capability-registry.json`。
- React 公共适配层：`modules/operations/shell/YeeBossUI.tsx`。
- ops-page-spec 公共适配层：`modules/operations/runtime/platform-entry.ts` 和编译后的本地 vendor。
- `references/yee-boss-components.md` 只作兼容索引，不得新增第二份组件映射或实现规则。
