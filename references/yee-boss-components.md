# Yee Boss HTML 组件映射索引

本文件只保留历史引用兼容入口，不是独立维护源。Yee Boss 的组件语义、两层实现边界和读取规则统一维护在 `modules/operations/execution/component-contract.md`；视觉、组合和交互细节维护在三个 `director-rules` 文件中。

生成页面时读取组件契约和命中的 `director-rules` 规则，并使用本地 Runtime 的语义 HTML 和公共 Shell 映射。机器可读的组件映射位于 `modules/operations/execution/capability-model/capability-registry.json` 的 `componentMappings`，命中对应能力时由路由加载。业务页面只使用 Yee Boss 语义组件和 `src/platform/YeeBossUI.tsx` 适配层，不直接导入 `antd` 或 `@ant-design/icons`；ops-page-spec 使用同一契约对应的 `platform-entry.ts` 公共导出。Ant 只作为当前本地 Shell / Runtime 的内部实现依赖，不作为业务页面规范来源。
