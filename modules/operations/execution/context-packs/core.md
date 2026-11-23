# 运营后台 Core Context

只在每次生成开始读取这一包。它覆盖业务域、平台配置、Yee Boss 基础视觉和 HTML 组件语义。

- 业务域：`modules/operations/DOMAIN.md`
- 平台配置：`modules/operations/platform.config.json`
- 基础视觉：`modules/operations/design-system/director-rules/01-visual-foundations.md`
- Yee Boss 规则：`modules/operations/design-system/director-rules/01-visual-foundations.md`、`02-page-composition.md`、`03-interaction-quality.md`
- Yee Boss 规则索引：`references/yee-boss-rules.md`
- Yee Boss 组件映射：`references/yee-boss-components.md`
- Yee Boss 组件契约：`modules/operations/execution/component-contract.md`

页面组合和交互验收不属于每次生成的核心包：分发器只在需求命中时读取
`director-rules/02-page-composition.md` 和 `director-rules/03-interaction-quality.md`，保持渐进式加载。

页面默认复用 `modules/operations/shell/` 的 PlatformShell 语义。Shell 是框架输入，不随需求重绘；HTML 预览使用本地 Runtime 的原生语义元素，不依赖 MCP、Vue 或远程资源。组件来源只用于维护本地组件契约和映射，不触发生成时远程读取；命中上传、Modal、Drawer、表格等已登记能力时，必须读取对应组件映射。业务数据未接后端时，将 mock 与持久化范围写入 `page-spec.json` 和 `review.md`；页面内的演示或实现说明仅用户明确要求时添加（见 `director-rules/03-interaction-quality.md` 的 INT-09）。
