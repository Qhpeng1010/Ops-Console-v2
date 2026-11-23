# 运营后台 Detail Context

命中独立详情页或用户明确要求完整详情展示时读取。列表内查看详情使用 Yee Boss `YeeDrawer` 语义和 `PlatformModuleDescriptions`；React 页面从 `src/platform/YeeBossUI.tsx` 获取 Drawer，不直接导入底层 UI 库。详情 Drawer 统一加 `platform-detail-overlay`，关闭按钮固定右侧，底部使用 `.platform-drawer-footer` 右对齐“关闭”，内容区四边使用平台默认 24px 内距，分组标题到内容使用 `layout.detailTitleGap`（默认 12px）；Modal 沿用现有弹窗标准，分组之间仍保留 16px → 灰线 → 16px。

独立详情页使用白色 `PlatformModule` 分隔信息，每个模块标题为 16px 加粗，模块上下左右内边距为 16px，模块间距为 12px，正文沿用 `PlatformModuleDescriptions` 等详情描述组件。页面顶部不添加返回列表按钮或与其配套的页面级标题，模块标题仍保留。
