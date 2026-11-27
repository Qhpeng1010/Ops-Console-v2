# Yee Boss 基础视觉规则

这是本 skill 的基础视觉维护入口；主题数值见 `modules/operations/platform.config.json`。Yee Boss 的视觉规则由 `yee-boss-ui` 提供参考，使用 `boss-ui-example` 做视觉验收；这两个来源只用于人工提炼规则，不作为生成依赖。

| 编号 | 等级 | 规则 |
| --- | --- | --- |
| YEE-VIS-01 | REQUIRED | 页面必须使用 Yee Boss 主色 `#436bef`、悬停色 `#5f81f1`、按下色 `#1e4eeb` 和焦点环；业务页面不得另设一套主色。 |
| YEE-VIS-02 | REQUIRED | 页面使用 50px 白色 Header、224px 白色侧栏（可折叠到 64px）、`#f1f3f6` 浅灰内容背景、白色业务模块和浅蓝选中态；业务内容不嵌套第二套导航。 |
| YEE-VIS-03 | REQUIRED | 查询、表格、表单、详情、弹窗和抽屉使用语义 HTML 或 Runtime 公共组件，保留键盘焦点、禁用、校验和关闭行为。 |
| YEE-VIS-04 | DEFAULT | 页面背景为 `#f1f3f6`，业务内容区为白色；普通列表不包无意义 Card，查询和表格区内距为 16px，区块之间使用 12px 灰色分隔带。 |
| YEE-VIS-05 | DEFAULT | 元素间距 16px，按钮间距 8px，工具栏到表格间距 12px；边角默认 4px，大容器最多 8px。 |
| YEE-VIS-06 | REQUIRED | 普通文本使用系统字体栈和 400 字重，列表标题和表头使用 Yee UI 的 600 语义强调；其他语义强调按组件默认值，不通过装饰性字重制造层级。 |
| YEE-VIS-07 | REQUIRED | 表格列使用稳定 key，金额单位紧接表头，状态显示文字语义；缺失值不得默认为 0。 |
| YEE-VIS-08 | REQUIRED | 页面必须区分加载、空数据、错误和可恢复状态；错误不能伪装为空数据。 |
| YEE-VIS-09 | DEFAULT | 内容超长时使用省略和可访问的全文提示，不让长编号、表头和操作文字破坏列布局；说明类单元格使用普通省略文字与 Tooltip，不使用展开箭头。 |
| YEE-VIS-10 | REQUIRED | 页面只引用本地 `preview-assets/`，不加载 CDN、远程字体、远程图片或 MCP 资源。 |
| YEE-VIS-11 | REQUIRED | 查询区沿用项目查询表单节奏：容器内距 16px，三列网格列间距 24px、行间距 16px；当前可见字段共用一条标签列，宽度取最长可见标签，标签右对齐，标签与控件间距 8px，控件左边缘保持一致；查询 / 重置动作占最后一列并右对齐。 |
| YEE-VIS-12 | REQUIRED | 列表工具栏默认只显示列设置；刷新、密度按需求显式开启。所有显示的系统副操作使用与表单控件同源的 `--ops-control-border` 边框 token；浅色和深色主题都禁止硬编码另一套边框颜色。 |
| YEE-VIS-13 | REQUIRED | 深色主题下主按钮保持主题主色填充，不出现白色底边、白色边框或默认阴影；页面内按钮和 Modal / Drawer Portal 内按钮使用同一套主按钮规则。 |
| YEE-VIS-14 | REQUIRED | 列表表头、正文行和单元格统一强制 44px 高度并垂直居中，使用 border-box 避免 Ant 默认行高或边框撑到 47px；类型、种类、性质等分类字段默认使用纯文本，操作列单独居中，其他列保持默认左对齐。 |

## 组件映射

HTML 页面采用 [Yee Boss 组件映射](../../../../references/yee-boss-components.md)。映射描述结构和行为，不要求在 HTML 中伪造 Vue 组件名或 MCP API。

## Yee Boss 视觉契约

- `--yee-*` 是主题语义参考；生成页面实际使用 `platform.config.json` 中登记的颜色、字体、间距、密度和 Shell 尺寸。
- `YeeHeader`、`YeeSidebar`、`YeeTabs`、`YeePage`、`YeeGrid`、`YeeDescriptions`、`YeeModal` 和 `YeeDrawer` 必须使用同一套颜色、边角、间距、层级和状态反馈，不为单个业务页面另设主题。
- 列表标题右侧的统计项与标题保持同一行展示，统计项之间间距为 12px；统计文字统一 14px、常规字重，金额数值使用主色 `#436bef`，不得用加粗替代层级。
- `YeeGrid` 的查询区、工具栏、表格和分页应保持 3 列查询网格、16px 内距、24px 列间距、16px 行间距、统一标签列、8px 标签控件间距、12px 分隔带和 44px 表头/单元格密度；操作列单独居中，类型、种类、性质等分类字段默认纯文本；VXE Grid 的特有能力不因名称相同而自动获得。
- `YeeDescriptions` 使用只读标签和值的分组布局；长编号和长文本使用省略并提供 Tooltip 全文提示，说明类字段使用普通文字，不使用展开箭头。
- `YeeModal`、`YeeDrawer` 和文件上传区域的视觉状态必须能区分默认、加载、成功、失败和禁用；不要用颜色单独替代文字语义。

