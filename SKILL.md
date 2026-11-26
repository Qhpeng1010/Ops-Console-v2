---
name: ops-console-v2
description: 根据自然语言生成遵循 Ops Console v2 视觉、布局和交互规则的运营后台 HTML 预览。使用本地 Page Spec 与 Runtime，不依赖 MCP、Vue 或远程资源。
---

# Ops Console v2 运营后台页面

把自然语言需求转换为可直接打开的 `preview.html`。本 skill 复用运营后台页面的 Change、Page Spec、渐进式规则读取、静态校验和本地 Runtime 构建逻辑，把原 Yee Boss 页面规范固化在本地参考文件中。Yee Boss 仍作为兼容的组件和规则实现标识。

## 范围与边界

- 输入是运营人员、产品或设计同学的自然语言页面需求；输出是一个新的 `changes/YYYYMMDD-名称/` 和其中的 `preview.html`、`preview-assets/`、`page-spec.json`、`preview-build.json`。
- 不启动 MCP，不读取 `yee-boss-page-platform`，不安装 Vue 或远程依赖；预览是自包含 HTML，使用本地 React Runtime 复现 Ops Console v2 的页面外壳、表格、表单、弹窗和抽屉语义。
- 规则来源是 `modules/operations/design-system/director-rules/` 中的视觉、组合和交互规则；组件边界唯一维护在 `modules/operations/execution/component-contract.md`，机器可读映射在 `modules/operations/execution/capability-model/capability-registry.json`；`references/yee-boss-rules.md` 与 `references/yee-boss-components.md` 仅作为兼容索引。上游仓库只用于维护规则，不进入生成依赖，不改变现有 `ops-page-skill`。
- 常见查询列表、筛选、表格、分页、固定操作列及其阴影、批量动作、文件传输、导出、异步选项、脱敏、可展开单元格、列表内新增 Modal、详情 Drawer 和独立详情页走 Page Spec 快速入口；复杂看板、风险分析、Tabs、多模块工作台、审批、编辑器、自定义联动或未登记能力走本 skill 内置的 React/TypeScript 页面模式，同样构建为本地 `preview.html`。两种模式都不依赖 MCP 或 Vue。
- 每个新需求创建新 Change；同一页面的后续修改才复用已有 Change。`preview.html` 是派生产物，编辑源是 `page-spec.json`。

## 生成流程

确定当前 `SKILL.md` 所在目录为 `<skill-root>`。保持完整原始需求，先运行路由：

```bash
node <skill-root>/scripts/dispatch-ops-page-command.mjs --request-file <request.txt>
```

生成常见列表可以使用一条自然语言入口，它会创建规格、运行校验并构建 HTML：

```bash
node <skill-root>/scripts/generate-html-page.mjs \
  --out changes/YYYYMMDD-功能名称 \
  --request-file <request.txt>
```

入口只负责把可识别的自然语言填入 Page Spec；字段、文案、数据、操作和状态仍由需求决定。无法可靠识别的内容使用 `scaffold-ops-page-spec.mjs` 创建草稿，由模型补全后再构建：

```bash
node <skill-root>/scripts/scaffold-ops-page-spec.mjs --out changes/YYYYMMDD-功能名称 --request-file <request.txt>
node <skill-root>/scripts/validate-ops-page-spec.mjs changes/YYYYMMDD-功能名称/page-spec.json
node <skill-root>/scripts/build-ops-page-spec.mjs --spec changes/YYYYMMDD-功能名称/page-spec.json
```

实现时按以下顺序工作：

1. 读取路由返回的 `resources.always` 和命中的页面族资源；组件契约和组件注册表属于每次生成的基础资源，需求涉及新增、详情、弹窗、抽屉、上传或复杂交互时再读取对应按需规则。
2. 将页面识别为列表、表单、详情、结果、看板或自定义组合。常见列表使用 Page Spec；其他页面族使用 React/TypeScript 页面模式，复用同一套 Yee Boss 主题、Shell 契约和本地依赖缓存。
3. 按 [页面契约](modules/operations/execution/page-contract.md) 编写 `page-spec.json`。列表规格必须有稳定 `rowKey`、真实查询字段、列格式、mock 数据、分页和每个可见操作的状态。
4. 使用 [Yee Boss 基础视觉规则](modules/operations/design-system/director-rules/01-visual-foundations.md) 做视觉决策：主色使用 `#436bef`，页面底色使用 `#f1f3f6`，侧栏、顶栏、页签、查询区、表格、Modal、Drawer 和空/错/加载状态遵循同一套密度和间距。列表查询和表格默认沿用 Yee UI 的 3 列查询网格、16px 内距、12px 分隔带和 16px 列表标题；查询区的标签列按当前可见字段最长标签统一宽度，标签右对齐，控件从同一竖线开始，冒号右侧不额外保留间距；查询区与结果区分隔带必须使用主题感知的 `var(--ops-query-divider)`，不能直接写死浅色 `queryDividerColor`；保留 24px 列间距和 16px 行间距，不因对齐额外拉开字段距离。查询区默认不显示展开 / 收起，只有需求明确提出折叠筛选时才启用该能力。不要把 `ops-page-skill` 的深色或装饰性运营风格带入页面。
5. 在内存中对生成的 Page Spec 做一次冲突修复：去重字段键、绑定查询字段与列表列、移除操作文案列、选择稳定 `rowKey`、推断日期 / 状态 / 类型 / 金额格式，并修复详情字段引用；修复后的规格只校验一次再写入 Change，修复记录写入 `generation-resources.json` 的 `repairSummary`。随后做页面级轻量自检：运行 `validate-ops-page-spec.mjs` 和 `build-ops-page-spec.mjs`。构建会校验共享 Runtime 指纹并生成自包含预览；只有共享规则、公共 Runtime、平台配置、依赖或生成器发生变化时，才运行维护级 `check-skill.mjs` 和完整回归测试。输入未变化时不重复运行已经通过的检查。

### 配方优先与防偏离

这是所有页面生成的强制约定，不只适用于列表：

- 先按 `recipe-registry.json` 选择并组合所有匹配的已登记配方，再决定实现模式。配方覆盖页面骨架、载体和稳定交互；只有没有匹配配方，或需求明确超出配方能力时，才进入 React/custom。用户明确指定 Modal、Drawer、独立页等载体时，以用户指定为准。
- 常见组合包括：`management-list` + `detail-drawer`、`management-list` + `form-modal`、`management-list` + `edit-drawer`、`detail-tabs-related-data`、`standalone-form-page`、`result-recovery`、`batch-tools`、`file-transfer` 和 `multi-module-workspace`。命中多个配方时组合实现，不要因为页面不是标准列表就跳过配方。
- Page Spec 快速入口当前有 8 个可执行基础配方：`management-list`、`form-modal`、`detail-drawer`、`row-action-confirm`、`batch-tools`、`list-summary`、`file-transfer` 和 `async-options`。它们以列表骨架为基础按插槽组合；编辑抽屉、工作区、详情 Tabs、导入任务、独立表单页和结果恢复页仍走 React 模板。
- 查询条件 + 列表字段命中 `management-list`；“查看详情 / 详情 / 明细”再组合 `detail-drawer`。配方只决定页面骨架，不替换用户给出的业务字段。
- “新增一个页面 / Change / 列表 / 查询”描述的是要生成的页面，不是新增业务数据；只有需求明确出现新增记录、表单、弹窗、字段、保存、提交或上传时，才组合 `form-modal` 并生成新增入口。
- 保留用户字段的顺序和标签。`操作（查看详情）`、`操作：查看详情` 等文本是行操作，不是数据列；详情动作由 `detail-drawer` 生成。不要把操作文案渲染成一列普通数据，也不要因为通用别名“名称 / 编号 / ID”而丢弃带业务前缀的字段（例如“渠道名称”）。
- 查询字段和列表字段必须一一对应到真实业务键；“时间”默认使用日期范围控件，明确的单日日期才使用单日控件；存在交易 ID、订单号等稳定标识时优先作为 `rowKey`。
- 未明确提出的新增、编辑、上传、导出、统计、Tabs、业务字典和复杂联动不自动补齐。确需演示选项时写入 `assumptions`，并保持页面操作范围与需求一致。

生成器已经内置上述页面创建与业务新增的区分、精确字段匹配和操作列过滤；模型补规格时仍需按这些约定复核 `page-spec.json`。

生成前必须让路由返回并实际读取 `resources.always`、命中的页面族 context pack / page pattern、按需配方规则和生成资源；生成器会将已读取的路径写入 Change 的 `generation-resources.json`。出现“查看 / 详情 / 明细 / 抽屉”时，必须同时读取详情 context pack、详情 page pattern、组合规则和交互规则；出现新增 / 编辑 / 录入弹窗时，必须同时读取表单 context pack、表单 page pattern、组合规则和交互规则。

复杂页面使用以下入口：

```bash
node <skill-root>/scripts/scaffold-page.mjs --out changes/YYYYMMDD-功能名称 --request-file <request.txt>
node <skill-root>/scripts/prepare-preview.mjs --project changes/YYYYMMDD-功能名称
cd changes/YYYYMMDD-功能名称 && node scripts/build-preview.mjs
```

## 交互与实现要求

- 标准交互必须有真实前端行为：查询、重置、分页、列显隐、表单校验、提交反馈、详情打开和关闭都要可操作；列表刷新或密度切换只有在需求显式开启时才提供，并且必须接入真实行为。没有后端时使用明确范围的 mock 数据，不虚构接口、权限或调度。
- 公共壳层必须保留 Vue 项目的顶栏刷新、亮/暗主题切换、全屏、圆形用户菜单、页签切换/关闭，以及列表默认保留的列设置图标真实行为；列表刷新和密度图标默认隐藏，只有需求显式开启时才显示并接入真实行为。图标按钮要有 Tooltip 和 `aria-label`。
- HTML 运行时用语义 HTML 和可访问属性映射 Yee Boss 组件：`YeePage` 对应页面容器，`YeeGrid` 对应查询区与表格，`YeeDescriptions` 对应只读详情，`YeeModal`/`YeeDrawer` 对应受控浮层。不得在页面中声明不存在的 MCP 或 Vue API。
- 业务页面源码不得直接导入 `antd` 或 `@ant-design/icons`；统一从复制到 `src/platform/YeeBossUI.tsx` 的 Yee Boss 适配层获取控件和图标。ops-page-spec Runtime 统一从 `platform-entry.ts` 的 `OpsPlatform` 公共导出获取。Ant 仅允许存在于公共 Shell / Runtime 适配层，属于可替换的内部实现，不是业务页面规范或组件来源。上传字段必须使用适配层的 `Upload`，不能用裸原生文件输入替代。
- 普通列表使用白色内容区和细分隔线；不嵌套无意义的卡片。金额单位紧接表头，状态值保留文字语义；空数据、加载、错误和恢复入口必须可见且互不混淆。
- 列表横向溢出时，操作列必须固定在右侧并配置 `scroll.x`；固定列必须保留 Ant Table 的 `*-shadow` 阴影，带阴影标记的固定单元格不得被 `overflow: hidden` 或 `contain: paint` 裁剪。该规则由列表 context pack、列表 page pattern 和交互规则共同约束。
- 页面内不显示“本地演示”“由 Runtime 生成”等实现说明，除非用户明确要求；mock 范围与未接入能力写入 `review.md` 或 Change 说明。
- HTML 必须只引用 `./preview-assets/`，不引用 CDN、远程字体或外部图片；交付时给出 `preview.html` 的绝对路径，并说明浏览器检查是否实际执行。

## 详情 Drawer 强制配方

只要需求出现“查看详情 / 详情 / 明细 / 抽屉”，详情浮层必须使用 Yee Boss 详情抽屉配方。不能只写一个裸的底层 `Drawer`，也不能把关闭按钮留在标题左侧。

React 页面必须满足以下契约：

```tsx
<Drawer
  className="platform-detail-overlay"
  title="详情标题"
  open={Boolean(record)}
  width={Math.min(860, window.innerWidth)}
  closable={{ placement: 'end' }}
  onClose={onClose}
  footer={<div className="platform-drawer-footer"><Button onClick={onClose}>关闭</Button></div>}
>
  <PlatformModuleDescriptions column={3} items={detailItems} />
</Drawer>
```

- `Drawer`、`Button` 和 `PlatformModuleDescriptions` 从 `src/platform/YeeBossUI.tsx` 获取；业务页面不得直接导入底层 UI 库。
- `className="platform-detail-overlay"` 是详情抽屉语义类，提供主题容器底色（浅色模式为白色）和 24px 内容区内距。
- `closable={{ placement: 'end' }}` 固定右上角关闭按钮；footer 必须用 `.platform-drawer-footer` 右对齐只读“关闭”按钮。
- 详情正文使用 `PlatformModuleDescriptions`。Drawer 分组放在白色内容区内，使用 `.platform-detail-stack` 与 `.platform-detail-section`；相邻分组沿用 1px 横向分隔线，线条上下各留 24px，不套用独立详情页的卡片样式。
- 白色信息模块、16px 内距、4px 圆角和 12px 模块间距只用于明确打开的新标签独立详情页。
- Page Spec Runtime 已内置这套配方；React 页面必须在 `src/pages.tsx` 中逐项检查以上属性后再构建。

## 验证

默认只做页面级轻量检查，目标是几秒内完成；人工视觉和交互检查由交付者自行执行：

```bash
node <skill-root>/scripts/validate-ops-page-spec.mjs <change>/page-spec.json
node <skill-root>/scripts/build-ops-page-spec.mjs --spec <change>/page-spec.json
```

不要在普通页面需求上默认运行 `check-skill.mjs`、完整 Node 回归测试、浏览器自动化或依赖安装。只有共享规则、公共 Runtime、平台配置、依赖或生成器发生变化时，才运行维护级检查：

```bash
node <skill-root>/scripts/check-skill.mjs
node --test scripts/test-generation.mjs scripts/test-recipe-executors.mjs scripts/test-recipe-coverage.mjs scripts/test-spec-runtime.mjs
```

使用 `finish-ops-page.mjs` 时默认执行页面级轻量检查；需要维护级检查时追加 `--maintenance`。浏览器截图和交互验收属于人工检查。

生成结束后只交付 Change 内的 `preview.html` 和相关源文件。浏览器截图和交互验收属于人工检查；未执行时必须明确标记为待人工检查。

## 维护入口

- Yee Boss 规则与组件语义：`modules/operations/design-system/director-rules/01-visual-foundations.md`、`02-page-composition.md`、`03-interaction-quality.md`
- Yee Boss 页面组合覆盖清单：`modules/operations/execution/capability-model/yee-boss-page-composition-coverage.md`
- 主题和布局数值：`modules/operations/platform.config.json`
- 页面族与运行策略：`modules/operations/design-system/`、`modules/operations/execution/`
- 本地 HTML 构建：`scripts/generate-html-page.mjs`、`scripts/build-ops-page-spec.mjs`、`modules/operations/runtime/`

## 样式控制链

- `modules/operations/platform.config.json` 提供主色、背景、字体、Header / 侧栏尺寸、页签、间距和 Menu Token 等数值输入。
- `modules/operations/shell/PlatformShell.tsx` 控制页面壳层结构和交互：全宽 Header、Header 下方的左侧应用导航、项目切换、页签、主题、全屏和用户菜单。
- `modules/operations/shell/shell.css` 控制公共 Shell 的实际 CSS：Header 全宽约束、侧栏主体左列、菜单层级、选中态、页签、内容区布局和表格固定列阴影。
- `modules/operations/shell/PlatformTableToolbar.tsx` 与同目录样式控制列表标题右侧的列设置按钮，以及按需开启的刷新、密度按钮；默认只保留列设置。
- `modules/operations/runtime/ops-page-spec-runtime.js` 把自然语言 Page Spec 映射为查询区、表格、分页和浮层组件；它复用上述 Shell，不单独定义一套导航视觉。
- `scripts/build-spec-runtime.mjs` 将 Shell、Provider 和页面组件编译为本地 Runtime；修改公共 Shell 后必须重新构建 Runtime，旧 Change 的 `preview-assets/vendor/` 不会自动更新。

