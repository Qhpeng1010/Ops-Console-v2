# Ops Console v2 运营后台 Skill

这个 skill 将自然语言页面需求生成可直接打开的 `preview.html`。它沿用运营后台页面的 Change、Page Spec、渐进式规则读取、校验和本地 Runtime 构建流程，页面规则来自 Ops Console v2（兼容 Yee Boss）的本地化规则参考，不依赖 MCP 或 Vue 工程。

正式调用名为 `$ops-console-v2`；已有需求中的 `$yee-boss-html-page-skill`、`$ops-page-skill` 和 `/ops:page` 仍保持兼容。

## 快速开始

准备一个需求文件，例如：

```text
生成商户查询列表，查询条件包含商户名称和商户状态，表格展示商户名称、商户状态、注册日期，支持查询、重置和分页，使用本地 Mock 数据。
```

直接生成：

```bash
node scripts/generate-html-page.mjs \
  --out changes/20261118-merchant-list \
  --request-file request.txt
```

输出目录包含：

```text
changes/20261118-merchant-list/
├── page-spec.json
├── preview.html
├── preview-assets/
└── preview-build.json
```

`preview.html` 可以直接在浏览器打开。所有脚本和样式都来自同目录的 `preview-assets/`，不需要启动开发服务器。
需求文件只作为 `--request-file` 的输入，不会复制到 Change 输出目录。

## 手动规格流程

当需求无法由自动入口可靠识别时，先创建草稿，补全 `page-spec.json` 后构建：

```bash
node scripts/scaffold-ops-page-spec.mjs --out changes/20261118-feature --request-file request.txt
node scripts/validate-ops-page-spec.mjs changes/20261118-feature/page-spec.json
node scripts/build-ops-page-spec.mjs --spec changes/20261118-feature/page-spec.json
```

路由和按需规则由 `scripts/dispatch-ops-page-command.mjs` 提供。主题数值在 `modules/operations/platform.config.json`；Ops Console v2 的视觉和组件语义由本地化规则维护，兼容索引位于 `references/yee-boss-rules.md`、`references/yee-boss-components.md`。

## 检查

页面生成默认只做当前 Change 的轻量检查，目标是几秒内完成；人工视觉和交互检查由交付者执行：

```bash
node scripts/validate-ops-page-spec.mjs changes/20261118-feature/page-spec.json
node scripts/build-ops-page-spec.mjs --spec changes/20261118-feature/page-spec.json
```

普通页面需求不要默认运行维护级检查、完整回归测试、浏览器自动化或依赖安装。只有共享规则、公共 Runtime、平台配置、依赖或生成器变更后，再运行：

```bash
node scripts/check-skill.mjs
node --test scripts/test-generation.mjs scripts/test-recipe-executors.mjs scripts/test-recipe-coverage.mjs scripts/test-spec-runtime.mjs
```

浏览器截图和交互验收不在默认构建链路中，由人工确认。页面交付时应说明 mock 数据和真实后端的边界。

## 能力分流

规格模式已支持多选与批量 patch/remove、文件上传、模板/结果下载、CSV 导出、异步 mock 选项、独立详情页 URL 参数、脱敏和可展开单元格。文件动作只生成本地演示文件，不代表真实后端已接入。

Tabs、风险分析、指标图表、多模块详情、复杂联动、带字段校验的自定义操作和未登记的新能力自动进入 React/custom 模式；React 页面可以自由组合 Ant 组件和本地平台 Shell，仍需遵守稳定 `rowKey`、真实 loading/error/recovery、可恢复路由和验收证据要求。能力登记表用于发现参考实现，不是组件白名单。

