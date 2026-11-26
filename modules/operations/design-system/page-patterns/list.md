# 列表页建议

任务顺序通常为筛选 → 查询结果与可选批量工具 → Table。只在需求有明确统计口径时增加指标。

默认查询页保持白底。用户要求列表动作打开新标签页时，只为目标业务页采用 [灰底白色模块布局](module-page.md)，来源查询页不改变；新标签页内单模块撑满可用内容区，多模块高度随内容适配。

查询条件默认使用 `PlatformQueryForm` 的 CSS Grid，列数为 3；只有用户明确要求时改为 4，不支持其他列数。条件之间的横向间距为 24px，换行纵向间距与页面区块间距读取 `platform.config.json.layout.elementGap`（默认 16px）。Form.Item 的 margin 设为 0，避免默认外边距与 gap 叠加。查询条件默认铺满网格，查询与重置等 `actions` 始终放在最后一列并右对齐；条件少时动作可与最后一项条件合并在同一行，条件填满时落到下一行最右侧。查询区默认不提供展开 / 收起；只有原始需求明确提出“展开筛选”“收起条件”或等价能力时才启用 `collapsible`，启用后收起仅显示首行；窄屏可退化为单列。按钮之间的横纵间距读取 `layout.buttonGap`（默认 8px），适用于查询操作、工具栏、表格行内操作和弹窗底部等按钮组。Space 通过平台 ConfigProvider 默认使用按钮间距；非按钮元素用 Space 时显式指定 `size={config.layout.elementGap}`。

查询条件的对齐按**查询区域**处理：所有可见 `Form.Item` 共用标签区宽度，宽度取当前可见字段最长标签的自然宽度；标签文字右对齐，冒号右侧不额外保留间距，控件区紧接标签列并从同一竖线开始。不能让标签宽度随单个字段变化导致不同字段的输入框起点漂移。响应式列数变化或展开 / 收起后重新按当前可见字段对齐；查询区内距仍为 16px，列间距仍为 24px，行间距仍为 `layout.elementGap`（默认 16px），不因对齐处理额外增加表单间距。

查询按钮区域整体保持右对齐；组内顺序固定为“辅助按钮在左、主按钮在右”，主按钮始终是该组最右侧的业务按钮，不能因 JSX 书写顺序或响应式换行反转。窄屏换行时仍保持辅助按钮在左、主按钮在右。

查询区与表格区之间默认使用 12px 高的 Yee 灰色分隔带，颜色通过主题变量 `var(--ops-query-divider)` 输出；浅色主题默认值来自 `layout.queryDividerColor`（默认 `#eff0f2`），深色主题必须使用暗色布局背景或对应主题 token，不能在页面上直接写死浅色配置值。Divider 作为 page-stack 中独立的布局元素，margin 设为 0，避免默认外边距与 gap 叠加；无中间提示时条件区到底部列表模块合计间隔为 12px。错误或结果提示位于分隔带后的结果区，区块内部间距仍按 16px 内容内距处理。

Form 字段对应查询参数，查询/重置回第一页。Table 用稳定业务 ID 作 rowKey；总数对应实际过滤结果。空结果保留筛选和列标题。操作列选择 Drawer/Modal/独立页要依据任务长度与来源上下文。

列表行操作需要二次确认时，遵循 [INT-17](../director-rules/03-interaction-quality.md)：使用 `App.useApp().modal.confirm(withModalDividers(...))` 的 Modal 提示形态，保留黄色警示图标、标题/正文/底部区域分割线和右下角操作按钮；危险操作确认按钮使用 danger，不改为普通受控 Modal 或 Popconfirm。确认前不改变数据；取消、遮罩关闭或 Escape 不执行操作。

平台表格默认使用中号规格，显式设置 `Table size="middle"`，不只依赖 ConfigProvider 的 componentSize。列表默认在表格上方使用 `PlatformTableToolbar` 展示标题和列设置；刷新、密度默认隐藏，只有需求明确要求时才分别传 `showRefresh` / `showDensity` 为 true。标题使用 16px、600 字重，继承平台字体栈；标题到表格默认间距取 `layout.tableToolbarGap`（12px）。普通查询列表必须传入 `columnOptions`、`visibleColumnKeys` 和 `onVisibleColumnKeysChange`，确保列设置按钮实际出现并能控制表格列；需要刷新时再为 `onRefresh` 接入真实刷新行为。系统副操作使用 32px 白底按钮、表单控件同源的 `--ops-control-border` 边框、4px 圆角和约 16px 图标，按钮之间保持 7px 间距；浅色主题由平台 token 映射为浅色边框，深色主题同步使用深色表单边框。业务主操作紧邻系统副操作左侧，辅助操作按顺序排列在主操作左侧；业务按钮使用 Ant `Button`，主操作为 `primary`，辅助操作为 `default`，业务操作组与系统副操作组之间保留 8px 间距。隐藏标题或副操作时，业务操作仍右对齐。密度下拉切换 `small / middle / large`，列设置用 Checkbox 控制可见列，刷新重新执行当前查询；这两项仅在对应能力开启时出现并必须绑定真实交互。此工具栏默认规则适用于普通查询列表；多模块页内的 Table 默认不显示独立标题、刷新、密度和列设置，按[模块页规则](module-page.md)处理。

表格状态字段默认使用 `PlatformTableValue` 的 Ant `Badge` 状态点并带文字，可切换为普通文字或 `Tag`；类型、种类、性质等分类字段默认使用纯文本，只有需求明确要求标签标识时才显式使用 `Tag`。状态与分类的展示方式由字段配置控制，不能用颜色替代文字语义。

表格列默认左对齐。需要整体居中或右对齐时使用 `PlatformTable columnAlign="center"` / `"right"`，单列在 Ant column 上设置的 `align` 优先；因此可以整体调整后为操作列、金额列等保留单独对齐方式。不要用全局 CSS 覆盖表头或单元格对齐。

金额列按 [VIS-26](../director-rules/01-visual-foundations.md) 将单位统一写在表头“字段名(单位)”中，使用英文半角括号 `()`，单元格不重复单位；列设置名称与表头同步，混合单位按真实业务类型区分。

当表格内容可能超出内容区宽度时，操作列默认使用 Ant Table 的 `fixed: 'right'` 固定在右侧，并确保表格配置了 `scroll.x`（未显式配置时 `PlatformTable` 使用 `max-content`）。操作列优先识别 `title: '操作'`、`key/dataIndex: 'action'` 或 `key/dataIndex: 'actions'`；用户显式设置 `fixed` 时保留用户配置。其他列随内容横向滚动。普通表头和单元格必须 `overflow: hidden`，避免文本或自定义内容绘制到相邻列；固定列还必须使用不透明的表头/单元格背景、位于滚动单元格之上的层级和独立层叠上下文，固定列带 `*-shadow` 标记时必须将该单元格设为 `overflow: visible`，允许 Ant 伪元素阴影越出单元格边界，不能用 `contain: paint` 或 `overflow: hidden` 裁剪阴影。固定列的默认、悬停和选中态背景都必须使用 `!important` 并清除背景图，确保 Ant 的行悬停规则不会覆盖固定列；固定操作列内的文字按钮必须限制最大宽度并在超出时省略。

```tsx
<PlatformTable columnAlign="center" columns={[
  { title: '编号', dataIndex: 'id' },
  { title: '操作', key: 'action', align: 'center', render: renderActions },
]} />
```

表格区域的入口按钮、批量工具或局部操作放入 `PlatformTableToolbar.secondaryActions` / `primaryAction`，与默认标题及右侧列设置并列；明确要求刷新或密度时，再与对应系统副操作并列。查询区只保留筛选与查询 / 重置动作，避免把表格行为混入条件网格。`extra` 保留为自定义内容的兼容插槽，位置在主操作之前。

分页统一使用 Yee Boss `PlatformPagination` 语义：总数、第一页、上一页、页码、下一页、最后一页和每页条数选择保持同一行；第一页和最后一页使用视觉尺寸约 18px、1.5px 笔画、线与箭头间留 1px 间距的“竖线 + 箭头”图标，左右结构保持对称，禁用态颜色固定为 `#CCCCCC`；每页条数选择使用固定宽度的自绘箭头，获得焦点时只改变边框、焦点阴影和箭头颜色，不改变控件尺寸或箭头位置；当前页必须是平台主色实心方块、白色文字，固定 32px 尺寸，并保留可见焦点环；当前页的 hover / active 状态不得退化为描边或浅色背景，其他页码与禁用态按平台中性样式处理。分页摘要内部间距为 12px，右侧分页控件组间距为 4px；业务页面和 Runtime 不得直接渲染 Ant `Pagination`，不得混用 Ant 分页的页码、间距或默认跳转样式；规格模式和 React 页面都必须通过本地平台适配层输出该分页结构。

表头和正文的字号、内边距使用同一规格；表头默认 500 中黑体，正文为 400 常规体，遵循 [VIS-25](../director-rules/01-visual-foundations.md)；表头、正文行和单元格统一强制为 44px 高度，盒模型使用 border-box，垂直居中，默认单行内容不因 Ant 内置行高或边框变成 47px。行内操作使用 Ant `Button type="link"` 配合共享 `table-action-link` 样式，去除按钮额外高度、边框与内边距，避免默认 32px 按钮撑高正文。该类通过局部 `border-width: 0 !important` 保持所有交互状态的零边框宽度，防止 Ant 的 hover/active 边框简写重新增加透明边框、挤高行并移动文字；保留组件的变色及焦点反馈。操作列内文字按钮之间固定使用 `layout.buttonGap`（默认 8px），React 实现必须给操作按钮组显式传入该间距，不能用 `size={0}` 覆盖平台默认值。只有操作列 `align: 'center'`，其他列默认保持左对齐，用户显式配置的其他列对齐方式继续生效。操作列以两项操作的配置宽度为基准，只有一个操作时宽度减少 16px，每增加一项操作依次增加 16px；验收时检查表头、正文行高、操作列居中、操作列宽度和按钮间 8px 间距，以及悬停前后尺寸与位置一致。

操作数量按**当前行实际可见的操作**计算，包含查看详情，互斥的启用 / 禁用只计当前可见的一项。少于 3 项时按顺序显示文字按钮；达到 3 项时默认首项直显，剩余操作按原顺序放入 Ant Dropdown 的“更多”菜单，危险操作保留危险态，需二次确认的操作使用统一的 `modal.confirm(withModalDividers(...))` Modal 提示形态。用户明确要求操作“不收起”或“全部展示”时，所有操作改为文字按钮，按原顺序每行最多 3 项，超过 3 项自动换行；列宽不足时同组操作也随可用宽度换行，窄屏仍可通过表格横向滚动查看。规格模式在 `list.table.actionDisplay` 设为 `"expanded"` 开启展开，省略该字段即使用默认收起规则；React 页面按相同行为实现。

批量操作说明作用范围，筛选变化后处理失效选择；导出说明当前页/选中项/全部结果并真正生成数据文件。没有后端时仅承诺本地演示范围。
