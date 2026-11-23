# 页面契约 v1

page-spec.json 记录需求与验收，不是低代码渲染 schema。代码与契约由助手同步维护，未知字段允许扩展，不能在 JSON 内执行脚本。

| 字段 | 约定 |
| --- | --- |
| schemaVersion | 1 |
| status | draft / ready；ready 仅表示契约已填写，不等于页面验收通过 |
| request | 完整原始自然语言需求 |
| title | 页面名称 |
| family | list / form / detail / dashboard / result / custom 或新任务名称 |
| dataMode | mock / connected / static |
| regions | 非空数组，每项有唯一 id、purpose、components 字符串数组 |
| actions | 每项唯一 id、regionId、trigger、behavior、states；只读静态页可为空 |
| actions[].states | pending / success / error / recovery 四项说明；不适用时写清原因 |
| assumptions | 假设字符串数组 |
| decisions | 关键选择数组，每项 subject / choice / reason |
| shell | 可选对象；`resetOnReload: true` 时浏览器刷新、Shell 刷新和页签刷新均清理旧页签 / URL / 内存导航状态并恢复首个可用项目的首个初始页面，默认 `false` |
| extensions | 可选对象，存新能力、字段定义、绑定、页面组合等 |

多页面在 extensions.pages 声明 key、title、入口和返回关系，extensions.bindings 声明传入/传出 ID 或筛选；业务字段定义也可置于 extensions.fields。列表规格中的 `selection`、`batchActions`、`upload`、`downloads`、`export`、`async-select`、脱敏格式、默认新增 Modal、详情 Drawer 和 `detail.presentation: "page"` 是已实现的稳定扩展；新增 / 编辑超过 10 个字段时使用 Drawer，只有需求明确要求独立页时才记录独立页面入口；未知复杂能力写入 `extensions` 后走 React/custom。

对 `ops-page-spec` 的 `additionalPages`，Runtime 只能执行已声明的载体：`formPageKey` / `editPageKey` 必须同时声明 `createPresentation: "page"`，`detailPageKey` 必须同时声明 `detailPresentation: "page"`。没有显式 `page` 标记时，不能通过页面 key 绕过默认的新增 / 编辑 Modal 或 Drawer 以及详情 Drawer 规则；校验器和 Runtime 都必须拒绝或忽略这类隐式独立页。

涉及新标签页时，在 extensions.pages 记录对应页面的 layout（plain / single-module / multi-module）、showInMenu、来源入口和返回目标；decisions 说明为何用单模块或多模块。默认查询列表、首页保持 plain；用户明确要求的新标签目标页使用主题感知的模块页背景：浅色模式为灰底，深色模式为主题 `colorBgLayout`，内容模块使用主题容器色。模块 description 仅在用户提供或要求时记录，不自动补写；弹窗禁止标题副描述。

## 示例（契约描述，不代表模板已有审批功能）

```json
{
  "schemaVersion": 1,
  "status": "ready",
  "request": "做一个审批工作台，选择记录后在右侧审批，失败能重试",
  "title": "审批工作台",
  "family": "custom",
  "dataMode": "mock",
  "regions": [
    { "id": "records", "purpose": "选择待处理对象", "components": ["Table"] },
    { "id": "review", "purpose": "查看信息并审批", "components": ["Descriptions", "Form", "Button"] }
  ],
  "actions": [{
    "id": "approve", "regionId": "review", "trigger": "选择对象并提交审批意见",
    "behavior": "更新本地演示记录的状态并刷新左右区域",
    "states": { "pending": "提交按钮 loading", "success": "状态更新并反馈", "error": "保留意见显示错误", "recovery": "修正后重试" }
  }],
  "assumptions": ["使用本地模拟数据，未接真实审批接口"],
  "decisions": [{ "subject": "布局", "choice": "左右工作台", "reason": "保持选择与审批上下文" }],
  "extensions": { "bindings": [{ "from": "records.selectedId", "to": "review.recordId" }] }
}
```

validate-page-spec.mjs 只校验上述核心类型、非空值、唯一 ID、动作的区域引用和 ready 状态，不审核业务真实性、API、组件是否实际使用或 UI 行为。验收证据另写 review.md。

多模块业务 Tabs 可在 extensions.moduleTabs 中记录 pageKey、moduleId / position、scope（page 或 module）、items、defaultActiveKey 和 preserveState；decisions 说明位置和切换范围。默认 tabsMode 为 header，标题与 Tabs 二选一；仅用户明确要求时记录 subtabs 及对应需求依据。顶部 Tabs 与首个内容模块属于同一模块，不登记为空导航卡片。该字段是需求记录，不是自动渲染协议。单模块不默认补充 Tabs。

`shell.resetOnReload` 是页面级刷新策略开关。开启时，运行时必须把浏览器 reload、Shell 顶部刷新和页签刷新统一到重置导航入口，删除旧的项目 / 页签 sessionStorage 记录并移除旧 hash 参数，再定位首个可用项目的首个初始页面；正常页签切换、打开和关闭仍按 Shell 规则工作。关闭或省略时，刷新按 `shell-contract.md` 的 URL / sessionStorage 恢复规则处理。

列表 `table.toolbar` 可选配置 `showRefresh`、`showDensity`、`showColumnSettings`。默认只显示列设置；刷新和密度默认隐藏，只有需求明确要求时设置对应字段为 `true`。
