# Ops Console v2 页面域

服务运营、管理、查询、配置、审核和分析任务。业务名称与字段随需求，商户查询仅为可运行示例。

- HTML 预览按 Ops Console v2 规则组织菜单、页签、查询、表格、表单和浮层，使用本地 Runtime 的语义 HTML 与可访问交互。
- Shell 的位置关系由本地公共实现掌握，不依赖 MCP、Vue、ProLayout、Umi 或远程资源。
- 视觉和交互规则固定到 Ops Console v2 的主色、间距、密度和状态约定；业务对象、字段、数据和权限仍由每个需求明确。
- 默认中文；日期、币种、单位、时区和精度沿用项目与需求。未提供时记录假设，不从演示数据推断规则。
- 原型可使用本地数据；真实接口沿用项目适配层。两者分开验收。

共享样式数值以 [platform.config.json](platform.config.json) 为源，Ops Console v2 规则以 [director-rules](design-system/director-rules/) 为维护源，共享框架行为以 [shell-contract.md](shell/shell-contract.md) 为源。上游仓库只用于人工提炼规则，不进入生成依赖。单页例外只影响当前任务，除非用户要求修改平台。
