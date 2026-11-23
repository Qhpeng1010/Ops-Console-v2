# Shell 维护参考

仅在修改公共框架、复核样式实现或用户明确要求时读取。普通业务生成使用 [Shell 契约](shell-contract.md)。

## 截图到实现

- Header：整体高 50px（`shell.headerHeight`），必须横跨整个视口宽度；左侧品牌区与 Header 同高，品牌、项目切换入口、折叠按钮和页签均在白色 Header 内，展开态 Logo 左侧保留 3px 视觉补偿、右侧保留 12px 间距，收起态不继承该补偿；该补偿用于对齐展开态 `14px` 内距与收起态 `64px` 容器内居中后的 `17px` 左边距。Logo 与项目入口之间不添加竖向分割线。项目切换使用 Header 下方的普通 Dropdown 菜单，不使用侧边 Drawer；项目名使用 16px、500 字重，名称与箭头两端对齐，箭头右侧保留 8px，使用固定实色 `#595959`。页面滚动时固定在 top=0。默认搜索、全屏和个人中心工具必须有真实前端行为，不放无行为的装饰按钮。
- 左侧导航：Header 下方才开始约 224px 的白色应用侧栏，右侧使用细边框分隔；菜单项高 40px、上下外边距 4px、左右外边距 8px，保留 8px 圆角、浅蓝选中背景和主色文字，一级菜单缩进 16px、二级菜单缩进 32px，窄屏改 Ant Drawer。侧栏只占主体左列，不能把 Header 包进侧栏。
- 页签：Ant Tabs 位于 Header 内容区，激活页签使用 Yee 中性浅灰背景（`#f4f4f5`）和主色文字，不在内容区额外占一整行；标签高 32px、圆角 4px，首个标签左间距 4px，后续标签左间距 8px；可切换和关闭，关闭最后一页时保留默认页。
- 内容区：普通列表使用浅灰页面背景和主题容器色查询/结果模块；明确要求的新标签页按 [模块布局](../design-system/page-patterns/module-page.md) 使用主题感知页面背景和主题容器色模块，不重复搭建框架。
- Drawer 标题栏统一左右分布：标题在左侧，关闭按钮在最右侧；使用 Ant Drawer 的 `closable={{ placement: 'end' }}` 公共 API，详情 Drawer 和移动导航 Drawer 遵循此规则。项目切换使用 Header 下方的 Dropdown，不使用 Drawer。footer 内按钮始终右对齐，多个操作按辅助在左、主按钮在最右排列；只读详情 Drawer 通过 `footer` 提供右侧辅助“关闭”按钮，复用 `onClose`，按钮组间距取 `layout.buttonGap`。

`PlatformShell` 接收 `pages` 和可选 `tools`。每个页面含稳定 `key`、`title`、`group`、可选 `projectKeys`、可选 `icon` 元数据、`render({ openPage })`、可选 `canClose()`。`layout` 可选 plain（默认使用平台主题背景，浅色模式为白底）、single-module 或 multi-module；后两者使用主题感知页面背景、四周 12px 和 PlatformModule。`showInMenu: false` 的业务目标页仍进入路由 / 页签，可通过 openPage(key) 打开，但不添加侧栏菜单。导航中的二级页面菜单不显示图标。菜单、页签和面包屑由同一注册信息生成。

`platform.config.json.projects` 配置项目的唯一 `key` 和展示 `name`；页面的 `projectKeys` 限定所属项目，省略则供全部项目使用。仅展示有注册页面的项目，首个可用项目为默认入口。切换项目时菜单与工作区同步切换，各项目分别记忆打开页签及当前页；项目名省略显示时，Tooltip 和项目面板提供完整名称。收起侧栏时项目入口位于顶栏，窄屏位于顶栏及导航抽屉。

项目按钮文字使用 16px、500 字重；项目名与下拉箭头两端对齐，箭头右侧保留 8px，使用固定实色 `#595959`，不使用透明度；展开态 Logo 右侧保留 12px；品牌区和 Header 中的项目入口沿用正常文字色，悬停时使用浅蓝主色背景。

项目切换使用 Header 下方的 Ant Dropdown，下拉面板与项目切换按钮等宽，列表字号 12px、白色背景和 4px 圆角；当前项目使用主色文字和浅蓝背景标记，点击其他项目后关闭下拉并同步切换页签与侧栏。按钮、Esc 和点击外部关闭遵循 Ant Dropdown；`canClose()` 拒绝时保留当前项目及下拉状态。项目名与箭头之间不额外挤压，箭头右侧固定保留 16px。

`canClose()` 返回 boolean 或 Promise<boolean>，用于 dirty 表单关闭确认。同一项目的侧栏与页签切换保留已打开页的挂载状态；跨项目切换（含浏览器前进后退）先检查原项目所有已打开页的 `canClose()`，任一拒绝则保留当前项目。通过后卸载原项目页面。默认跨项目返回及刷新只恢复页签 ID，不承诺恢复内存里的业务输入；需要恢复业务输入的页面自行补草稿等策略，需要防刷新丢失时补 beforeunload。页面配置 `shell.resetOnReload: true` 时改用重置模式：浏览器刷新、Shell 顶部刷新和页签刷新都清理旧 hash、项目 / 页签 sessionStorage 和内存页签，恢复首个可用项目的首个初始页，且不保留旧页签或业务输入。

`platform.config.json` 是共享主题与布局输入，`PlatformProvider` 提供 ConfigProvider + App。`shell.css` 以框架 class 为主，并仅通过稳定的 Ant 语义 class 补充公共 Shell 的尺寸、状态和布局，不依赖生成的 hash class。

模块页的可用最小高度按动态视口减去顶栏和页签栏计算；single-module 的一个直接子 PlatformModule 填满四周灰边以内的空间，长内容继续自然增高；multi-module 的模块不拉伸，随内容自适应。外侧灰边取 layout.newTabPadding（默认 12px），模块间距取 layout.newTabModuleGap（默认 12px），浅色背景取 layout.newTabBackground，深色背景切换为主题的 `colorBgLayout`，不能把浅色背景硬编码到深色模式。无页签栏时不扣除页签高度；隐藏页仍遵循 hidden。组件标题使用主题色竖条和可选 description，副描述不自动生成。

查询列表使用 [PlatformQueryForm](./PlatformQueryForm.tsx)（或等价的 Ant Form + CSS Grid）：默认三列，仅允许三列或四列；默认不显示展开 / 收起，只有需求明确要求折叠筛选时才传 `collapsible`。每个查询区域的 Form.Item 标签区按最长可见标签统一宽度，标签右对齐，标签与控件间距固定为 8px，控件左边缘保持对齐；响应式列数或明确启用的展开状态变化时重新计算。查询区内距保持 16px，列间距保持 24px，行间距保持 `layout.elementGap`（默认 16px），对齐规则不能额外扩大字段间距。`actions` 容器始终占据最后一列并右对齐，条件不足一整行时与最后一项条件共行，条件填满时自动落到下一行最右侧。窄屏退化为单列。普通查询列表区域的工具栏由业务页面按需组合 `PlatformTableToolbar`；默认显示标题和列设置，刷新、密度默认隐藏，需求明确要求时才传 `showRefresh` / `showDensity` 为 true。普通列表必须传入 `columnOptions`、`visibleColumnKeys` 和 `onVisibleColumnKeysChange`，确保列设置有真实交互；需要刷新时再为 `onRefresh` 接入真实刷新行为。系统副操作为 32px 白底、使用表单控件同源 `--ops-control-border` 的边框、4px 圆角按钮，图标约 16px，按钮间距 7px；浅色和深色主题都跟随平台表单边框 token。业务操作组与系统副操作组之间保留 8px。业务主操作通过 `primaryAction` 使用 Ant `Button type="primary"`，辅助操作通过 `secondaryActions` 使用普通 Ant Button，不使用 link / text 按钮；业务按钮间距为 `layout.buttonGap`（8px）。隐藏标题或设置项时业务操作仍右对齐。`extra` 兼容自定义内容，并排在主操作之前。状态 / 种类单元格复用 [PlatformTableValue](./PlatformTableValue.tsx) 的默认 Badge / Tag 语义，种类型默认无颜色，明确需要彩色标识时传色值，并可按字段切换为文字。

查询 `actions` 组内顺序固定为辅助按钮在左、主按钮在右；主按钮必须是组内最右侧业务按钮，响应式换行也保持该顺序。

表格使用 [PlatformTable](./PlatformTable.tsx) 时默认列左对齐，可传 `columnAlign="center"` 或 `"right"` 调整未单独声明的列；单列 Ant `align` 优先。不要用全局 CSS 覆盖 `th` / `td` 的对齐规则。

表格发生横向溢出时，操作列默认固定在右侧：使用 `fixed: 'right'`，并配置 `scroll.x`；`PlatformTable` 会识别标题为“操作”或 action/actions 键的列并自动补齐这两个设置，显式的 `fixed` 和 `scroll` 优先级更高。固定列沿用 Ant Table 的 `*-shadow` 伪元素阴影；固定单元格需要保持独立层叠上下文和不透明背景，但带阴影标记的单元格必须允许 `overflow: visible`，不得用 `contain: paint` 裁剪阴影。

多模块页内的详情复用同文件导出的 `PlatformModuleDescriptions`，默认三列，行间距读取 `layout.moduleDetailRowGap`（12px）；可通过 `column`、`rowGap` 按要求调整。它仅通过局部 ConfigProvider 设置 Descriptions Token，不影响详情抽屉。详情模块传 `detail`，相邻详情模块由公共 Shell 使用灰色分割线分隔，模块标题下不重复放线。含 Table 的模块显式设置 `hasTable`（包括表格与详情混合的模块），自动移除标题下分割线及标题到表格顶部的 16px 留白；模块内表格不传 Table.title、不默认插入 PlatformTableToolbar；用户要求某项工具时，将其余 show* 参数设为 false，仅启用指定项并绑定真实交互。Tabs 自身导航线、表头及表格行分隔线保留。

多模块表单使用同文件导出的 `PlatformModuleFormGrid`，默认 `columns={3}`，父级 Ant `Form` 使用 `layout="vertical"`；列间、行间读取 `layout.elementGap`（16px），可将单个字段设置为 `platform-module-form-wide` 占满整行，窄屏自动单列。新增 / 编辑页通过 `PlatformPageFooter` 默认启用全局吸底操作栏；详情页默认不启用。操作栏使用 Ant `Space`，始终右对齐，辅助操作在左、主操作在最右，间距读取 `layout.buttonGap`（8px），允许页面显式传 `visible`、`summary` 或自定义 actions。

Modal / Drawer 表单使用 `PlatformOverlayFormGrid`，默认两列，字段行间和列间均为 `layout.elementGap`（16px）；新增 / 编辑不超过 10 个字段默认使用 Modal，超过 10 个字段使用 Drawer，只有需求明确要求独立页时才切换到独立表单规则；编辑复用新增的浮层类型、字段布局和校验。需要占满整行的字段使用 `platform-overlay-form-wide`。单列表单也保持字段间 16px 纵向间距，查询、表单、按钮、label 和 Table 正文默认常规体 400；所有语义加粗由 `theme.token.fontWeightStrong` 设为 500（中黑体），Table 表头同步 `theme.components.Table.fontWeightStrong`，主列表和详情内表格一致。深色主题下主按钮只保留主题主色填充，不出现白色底边、白色边框或默认阴影；该规则同时覆盖页面内按钮和挂载在 Shell 外的 Modal / Drawer Portal。字体统一由 `PlatformProvider` 的主题继承标准系统字体栈，含挂载于 Shell 外的弹层；Shell 不默认注册本地字体别名。

详情抽屉或同一内容容器内的分组，使用 `.page-stack` 包裹相邻 `.platform-detail-section`：父级 gap 在线前留 16px，后组 padding-top 在线后留 16px，均来自 `layout.elementGap`。详情 Drawer 加 `platform-detail-overlay`，其内容区四边沿用 Ant 默认 `24px` body padding，分组标题到内容使用 `layout.detailTitleGap`（默认 12px）；Modal 保持现有标题分割线、正文留白和底部操作区标准。Drawer 通过 `PlatformProvider` 的 `drawer.styles.root` 接收 `--ops-element-gap`、`--ops-detail-divider` 和 `--ops-detail-title-gap`；Modal 继续通过 `ModalDividerDefaults` 使用原有间距，不使用详情 Drawer 覆盖。不要通过修改挂载位置或全局覆盖 Ant 样式解决。独立新标签页的 Card 外间距仍使用 `layout.newTabModuleGap`。

平台主色默认 #436bef，由 `theme.token.colorPrimary` 统一维护。白色导航的选中项、链接、信息提示、主按钮、分页和页签按主题派生，成功、警告和错误保留独立语义色。一、二级菜单、项目列表与面包屑统一为常规字重 400，当前项、选中项和展开状态均不加粗；HTML Runtime 通过公开语义属性和本地样式表达这些状态。

一、二级菜单行高约 40px（`Menu.itemHeight`），一级菜单使用线性菜单图标，二级菜单纯文字、同一缩进线左对齐。导航采用白色背景，菜单项保留 8px 圆角、8px 外边距和 4px 顶部留白；一级菜单缩进 16px、二级菜单缩进 32px；选中项背景使用主色 12% 透明度、文字使用 `#436bef`，悬停使用更浅的主色背景。颜色由配置的 Menu Token 维护，选中项悬停通过公开的 `classNames` / 菜单项 `className` 补充，避免依赖 Ant 内部选择器。

导航选中态高亮二级菜单文字；当前页面所属的一级分组文字、图标和箭头同步使用主色，其他分组保持普通文字色。当前安装的 Ant Menu / rc-menu 中，`styles.subMenu.itemTitle` 未作用于该父级标题，因此通过公开的菜单项 `className`（platform-navigation-group）配合 `[role="menuitem"][aria-expanded]` 局部设置，颜色来自主题主色；不依赖 Ant 内部类名，不改动二级菜单选中色。

`PlatformNavigation` 使用受控 `openKeys` 同时最多展开一个分组，展开新分组自动关闭旧分组，再次点击可全部收起。进入页面、切换页签或项目时只展开当前页面的分组；收起侧栏时关闭内嵌展开项，子菜单浮层仍互斥；恢复侧栏时定位当前页。桌面与窄屏抽屉复用同一组件。

页签位于白色 Header 内容区，四角圆角为 `shell.tabsBorderRadius`（默认 4px），自身高约 32px。选中时使用 Yee 中性浅灰背景（`#f4f4f5`）和主色文字，未选中为透明背景及 `colorTextSecondary`；文字 14px、字重 400，首个页签左间距 4px、后续页签左间距 8px，关闭图标沿用当前文字色。通过公开的 Tabs 语义 classNames / styles 及 `[role="tab"][aria-selected]` 表达状态，保留 Ant 的键盘导航、关闭、溢出菜单与焦点行为。

Header 下方侧栏展开宽度为 224px（`shell.sidebarWidth`），收起宽度仍由 `shell.collapsedWidth` 控制。品牌标识统一使用本目录 [Logo](./logo.svg)，在白色 Header 内显示；品牌 Logo 外层和内部图形均使用 `brand.logoHeight`（默认 30px），并通过 flex 在品牌容器内居中对齐。脚手架将该资源与 Shell 一起复制。`brand.logoUrl` 可覆盖内置 SVG；留空表示使用内置 Logo。

运行时统一使用 `logo.svg`，展开和收起状态只调整品牌区布局，不再维护两份 Logo 资源。

本地预览以 `#项目key/页面key` 定位项目与页签，也兼容旧的 `#页面key` 链接（选择首个包含该页的项目）。sessionStorage 只存项目和页签 ID，项目记录相互隔离；项目菜单不是鉴权边界。接入有路由的项目时应替换为项目路由和状态方案，保留一致性与关闭回退契约，不再创建第二个 URL 管理器。若开启 `shell.resetOnReload`，首次加载识别为浏览器 reload 时不得采纳旧 hash 和旧 sessionStorage，顶部刷新按钮也必须调用同一重置入口。

Shell 只遵循本文件、`shell-contract.md` 和平台配置中的区域关系、白色 Header、白色侧栏、页签与模块规则；不从历史页面内容推断商户菜单数量、按钮颜色、头像或悬浮工具等能力。

`PlatformModule` 可传 `tabs: TabsProps` 组合 Ant 线型 Tabs，默认 `tabsMode="header"`：有有效 tabs 时隐藏模块 title / description，标题与 Tabs 二选一；extra 进入 Tabs 操作区，不留下空标题栏。只有用户明确要求标题下加子 Tabs 时设置 `tabsMode="subtabs"`，同时显示标题与 Tabs。该能力供多模块页面按需使用，默认与第一个内容模块融合，标签和正文位于同一 Card 内，用户也可指定其他模块。页面范围的 activeKey/onChange 由页面管理以切换模块组；模块范围通过 items.children 切换局部内容。业务 Tabs 不修改 Shell 页签与路由，默认保留已访问面板；条件渲染的状态保留由页面负责。单模块不默认添加。

带 Tabs 的模块正文容器取消顶部 16px 内边距（paddingTop: 0），由 Ant Tabs 自身提供标签留白；左右、底部和 Tabs 到正文间距仍为 layout.elementGap（默认 16px）。普通无 Tabs 模块保持原内边距，外侧主题背景与模块间距仍为 12px。


顶栏默认工具区由 Shell 提供：Ant 搜索按钮打开页面搜索弹窗，过滤当前注册且可见的页面并支持跨项目跳转；全屏按钮调用公开的浏览器 Fullscreen API，监听 fullscreenchange 更新图标，不支持时通过 App 消息反馈；个人中心按钮展示头像，点击后使用 240px 宽、左右 16px 内距的紧凑 Ant Dropdown 面板展示 `shell.userName`、`shell.userEmail` 和“退出登录”操作，姓名 14px、邮箱 12px、退出操作 14px，退出操作必须有真实反馈。`tools` 属性仅追加业务自定义工具，不替换默认三项。

## 规格模式共享包

`runtime/platform-entry.ts` 直接导出本目录公共组件；`scripts/build-spec-runtime.mjs` 只在维护框架或依赖时运行，将 React 模板锁定的依赖和本目录源码编译成经典脚本及 CSS。只对配置输入与 Logo 文件加载作离线适配：配置由 Change 注入，原始 SVG 内嵌为 data URI。不会复制或改写导航、顶栏、页签、查询布局和交互实现。

先使用已准备的本地 React 项目或缓存编译，再执行两份生成回归测试及 check-skill。源码、Logo、锁文件或维护入口变更会让旧共享包失效；普通页面构建只做规格校验、Runtime 指纹校验和复制，不隐式安装依赖或编译。配置数值变更无需重编译，在下次构建预览时注入。

独立表单页补充规则：分组或多表单信息默认使用 `PlatformModuleFormGrid columns={3}`，只有业务明确需要时才使用 `columns={4}`；各分组模块为白色 4px 圆角。此类新增 / 编辑页使用通栏白色 `PlatformPageFooter` 吸底，操作组右对齐，辅助按钮在左、主按钮在最右、间距 8px。少量表单信息改为单模块内居中操作，不使用全局 footer，主按钮在左、辅助按钮在右、间距 8px。

独立详情页补充规则：每个信息分组使用主题容器色模块（浅色模式为白色），模块标题为 16px 加粗，模块上下左右内边距为 16px，模块间距为 12px，正文使用 `PlatformModuleDescriptions` 等详情描述组件。页面顶部不添加返回列表按钮或与其配套的页面级标题，模块标题仍保留。
