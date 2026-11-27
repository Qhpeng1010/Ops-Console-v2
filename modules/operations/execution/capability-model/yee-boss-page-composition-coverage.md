# GitLab 页面组合覆盖清单

这份清单用于检查当前 skill 对 Yee Boss 页面组合的覆盖范围。它描述的是“规则语义和生成能力”的覆盖，不代表引入 `yee-boss-ui` 的 Vue 代码，也不代表复用了 GitLab 的组件 API。

## 来源和基线

- [yee-boss-ui](http://gitlab.yeepay.com/fe/boss/yee-boss-ui)：组件、主题 Token、Grid、详情和浮层语义的主要参考。
- [boss-standalone-app](http://gitlab.yeepay.com/fe/template/boss-standalone-app)：Header、Sidebar、Tabs、项目切换和内容出口等 Shell 框架参考。
- [boss-ui-example](https://qaboss.yeepay.com/boss-ui-example/index.html#/)：组件用法、视觉状态和交互结果的验收参考。

当前清单是已观察内容的规则基线，不声明已同步 GitLab 最新 commit。上游来源只用于人工维护规则，生成时不访问、不复制、不安装 Vue 或 VXE 依赖。

## 状态定义

- **已覆盖**：当前生成链有稳定入口和本地实现，可以生成该类常见页面组合。
- **部分覆盖**：页面结构或语义可以表达，但有真实组件能力、后端接入或高级交互缺口。
- **规则指导**：可以通过 React 自定义模式实现，当前没有标准化 Page Spec 或公共 Runtime 能力。
- **框架边界**：属于宿主应用的登录、权限、路由或接口接入，不纳入独立 HTML 页面生成。
- **暂不覆盖**：当前 Runtime 没有可靠实现，不能用静态结构宣称支持。

## 覆盖矩阵

| ID | GitLab 页面组合/能力 | 主要语义组件 | 当前生成模式 | 本地实现或规则来源 | 状态 | 当前边界 |
| --- | --- | --- | --- | --- | --- | --- |
| YEE-CMP-01 | 应用 Shell | `YeeAppShell`、`YeeHeader`、`YeeSidebar`、`YeeTabs` | Page Spec / React 共用 | `PlatformShell`、`shell-contract.md`、`shell-maintenance.md` | **已覆盖** | 只覆盖可见 Shell；登录、权限和宿主路由不在生成范围 |
| YEE-CMP-02 | 标准查询列表 | `YeePage`、`YeeGrid` | `ops-page-spec` | `PlatformQueryForm`、`PlatformTableToolbar`、`PlatformTable`、列表规则 | **已覆盖** | 适用于查询、表格、分页和常见行操作 |
| YEE-CMP-03 | 列表新增/编辑 | `YeeGrid`、`YeeModal` | `ops-page-spec` / React | Ant Modal、`PlatformOverlayFormGrid`、表单规则 | **已覆盖** | 复杂字段联动和自定义校验转 React 模式 |
| YEE-CMP-04 | 列表详情抽屉 | `YeeDrawer`、`YeeDescriptions` | `ops-page-spec` / React | Ant Drawer、`platform-detail-overlay`、`PlatformModuleDescriptions` | **已覆盖** | 复杂关联记录、权限列表等嵌套详情转 React 模式 |
| YEE-CMP-05 | 独立详情页 | `YeePage`、`YeeDescriptions` | React | detail/page-patterns、Shell 页面注册 | **已覆盖** | 对象 ID 需要通过路由参数或可恢复状态绑定 |
| YEE-CMP-06 | 独立表单页 | `YeePage`、表单组件 | React | Form 页面族、`PlatformModuleFormGrid`、`PlatformPageFooter` | **已覆盖** | 业务字段和真实接口由需求提供 |
| YEE-CMP-07 | 单模块/多模块业务页 | `YeePage`、Tabs、Descriptions、Table | React | `PlatformModule`、module-page 规则 | **已覆盖** | 业务 Tabs 与 Shell 页签保持不同层级 |
| YEE-CMP-08 | 结果与恢复页 | Result、进度、摘要、重试 | React | result 页面族和 recovery 规则 | **部分覆盖** | 有页面族和交互规则，尚未形成统一 Result 公共组件 |
| YEE-CMP-09 | Dashboard/趋势分析 | Statistic、筛选器、图表、下钻 | React | dashboard 页面族；图表沿用项目图表依赖 | **部分覆盖** | 图表类型和专业可视化依赖业务项目，不能由 Ant 原语统一覆盖 |
| YEE-CMP-10 | 审批/流程工作台 | Steps、Timeline、Form、Modal | React | capability registry 的 `workflow.approval` | **规则指导** | 需要按具体流程自定义，不属于标准 Page Spec |
| YEE-CMP-11 | 自定义画布/复杂组合 | Canvas、拖拽、复杂联动 | React | custom 页面族和组合规则 | **规则指导** | 需要额外依赖时单独登记，不用列表结构伪装 |
| YEE-CMP-12 | 批量操作/导出 | Table、Dropdown、Checkbox、Download | `ops-page-spec` / React | Runtime batch/export 能力、列表规则 | **已覆盖** | 预览使用本地 Mock，不代表真实后端权限和文件服务 |
| YEE-CMP-13 | 文件上传/导入 | `YeeFileUpload` | `ops-page-spec` / React | 本地文件选择、文件传输规则 | **部分覆盖** | 支持预览生命周期；真实上传地址、鉴权和服务协议由宿主接入 |
| YEE-CMP-14 | 长文本省略/全文提示 | `Tooltip` + 文本省略 | Page Spec / React | `title`、Tooltip 和单元格展示规则；说明类字段不使用展开箭头 | **部分覆盖** | 规格 Runtime 统一说明类列的省略和悬停全文提示；未复现上游组件的全部 props/slots |
| YEE-CMP-15 | VXE 高级 Grid | 可编辑单元格、树表、虚拟滚动、VXE API | 暂无稳定模式 | 当前只保留能力缺口记录 | **暂不覆盖** | 不能因为使用 `Table` 就宣称等同于 VXE Grid |
| YEE-CMP-16 | 登录/权限/菜单接口/KeepAlive | 宿主应用能力 | 不进入独立 HTML | `boss-standalone-app` 仅作 Shell 参考 | **框架边界** | 页面只表达可见菜单、页签和状态，不虚构鉴权实现 |

## 组件到实现的机器映射

详细的规则引用和本地实现见 [capability-registry.json](capability-registry.json) 的 `componentMappings`。当前映射约定如下：

```text
YeeAppShell / Header / Sidebar / Tabs -> PlatformShell + shell rules
YeeGrid                         -> PlatformQueryForm + PlatformTable*
YeePage                         -> platform page container + page patterns
YeeDescriptions                 -> PlatformModuleDescriptions / Ant Descriptions
YeeModal                        -> Ant Modal + PlatformOverlayFormGrid + withModalDividers
YeeDrawer                       -> Ant Drawer + platform-detail-overlay
YeeFileUpload                   -> local file input + page-specific state
YeeEllipsisText                 -> title/details-summary + cell presentation rules
```

## 覆盖结论

当前 skill 可以覆盖 Yee Boss 常见的列表、表单、详情、浮层、模块页和 Shell 组合；复杂 Dashboard、审批、画布和真实文件服务可以通过 React 模式或宿主接入继续实现。Yee Grid 的 VXE 专属能力、真实上传服务和完整 Vue 组件 API 尚未覆盖。

要把某项从“部分覆盖”提升为“已覆盖”，必须同时具备：明确规则引用、稳定生成入口、本地实现或宿主接入边界，以及对应的页面组合证据。组件名称相同不能单独作为覆盖证明。
