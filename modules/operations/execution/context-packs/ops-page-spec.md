# Ops Page Spec Context

用于常见运营后台列表：查询条件、表格、分页、列表内新增 Modal、详情 Drawer 或独立详情页，以及批量、文件、导出和单元格展示能力。

- 列表行操作如果只是跳转、直接更新或二次确认，可使用规格模式；如果行操作要打开自定义输入表单或带字段校验的 Modal（例如更换签约手机号），使用 React 模式表达完整表单状态。
- `table.selection` 和 `table.batchActions` 表达稳定的多选与批量 patch/remove 操作；批量确认前不改变数据，取消或遮罩关闭不执行。
- `table.upload`、`table.downloads.template`、`table.downloads.result` 和 `table.export` 使用浏览器本地文件能力生成或读取演示文件；没有后端时必须在 Change 说明中标记 Mock 边界。
- `table.create.form.fields[].control: "file"` 使用组件契约登记的 `YeeFileUpload`，由本地 Runtime 的 `Upload` + `UploadOutlined` 适配；不得生成原生 `<input type="file">` 业务控件。表单新增、上传、详情和交互能力必须在 `generation-resources.json` 中保留对应组件契约与注册表读取证据。
- `query.fields[].control: "async-select"` 支持 mock 延迟、选项加载状态和错误提示；连接真实接口时走 React 模式并保留 loading/error/retry。
- 列 `format` 支持 `name`、`phone`、`credential`、`sensitive` 脱敏，以及兼容格式 `expandable-list`；后者将全部条目拼接为普通文字并省略，悬停 Tooltip 显示全文，不渲染展开箭头或展开列表。说明、描述、简介、备注、内容类字段和显式 `ellipsis` 列遵循列表规则，脱敏只影响展示值，不修改源数据。
- `detail.presentation: "page"` 配合 `pageKey` 和 `routeParam` 进入 Shell 独立详情页，对象 ID 编码在 hash 查询参数中；缺少对象 ID 或记录时显示空状态。
- Runtime 是 Page Spec 的执行层，不是规则覆盖层：`additionalPages` 中的 `formPageKey` / `editPageKey` 只有在显式声明 `createPresentation: "page"` 时才会注册独立表单页，`detailPageKey` 只有在显式声明 `detailPresentation: "page"` 时才会注册独立详情页；未声明时按默认 Modal / Drawer 规则处理，规格校验会拒绝隐式独立页。

- `page-spec.json` 是唯一业务源文件，必须设置 `status: "ready"` 后再构建。
- `scripts/scaffold-ops-page-spec.mjs` 只创建 Change 和规格草稿，不安装 Node 依赖。
- `scripts/validate-ops-page-spec.mjs` 检查规格契约；`scripts/build-ops-page-spec.mjs` 使用 skill 内的 Runtime、CSS 和 vendor 生成 `preview.html`。
- 规格模式的预览只引用 Change 内 `preview-assets/`，vendor 来自 `modules/operations/runtime/vendor/`，不访问 CDN，也不依赖 Change 内 `node_modules`。
- 页面超出稳定规格能力时切换本 skill 内置 React 模式；React 页面不限制具体 Ant 组件种类，按页面契约记录组合、绑定和状态，仍按独立项目和本地依赖缓存构建，并输出本地 HTML 预览。

- **公共框架保持一致**：Runtime 只解释业务规格，页面由共享 `PlatformProvider` + `PlatformShell` 语义注册；查询、表格、工具栏、详情与新增布局使用 Shell 公共组件。不得为规格模式复制一套导航、页签、主题或查询 CSS。
- vendor 是随 skill 分发的本地运行包，构建核对来源指纹及资源摘要，版本不匹配时停止，不能回退到远程依赖或简化框架。正常生成不编译 vendor。
- `platform.config.json` 在生成时注入，主题、字体、布局配置与 React 保持同源。只注册本页所属项目，不生成空菜单。一级菜单分组默认从需求中的业务页面名推导，去掉“查询”“列表”“页面”等展示后缀；不得使用 skill 名称或品牌名作为业务分组。
- 公共源码维护才读取 [Shell 维护](../../shell/shell-maintenance.md)，日常列表生成不扩展读取范围。
