import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { App, Button, Drawer, Dropdown, Grid, Input, Menu, Modal, Space, Tabs, Tooltip, Typography, theme, type MenuProps } from 'antd';
import { DownOutlined, FullscreenExitOutlined, FullscreenOutlined, LogoutOutlined, MoonOutlined, ReloadOutlined, MenuFoldOutlined, MenuUnfoldOutlined, MenuOutlined, SearchOutlined, SunOutlined, UserOutlined } from '@ant-design/icons';
import config from './platform.config.json';
import { usePlatformTheme } from './PlatformProvider';
import './shell.css';

const logo = new URL('./logo.svg', import.meta.url).href;

export type PageContext = {
  openPage: (key: string, params?: Record<string, string>) => void;
  params?: Record<string, string>;
};
export type PlatformPage = {
  key: string;
  title: string;
  group: string;
  projectKeys?: string[];
  icon?: ReactNode;
  layout?: 'plain' | 'single-module' | 'multi-module';
  showInMenu?: boolean;
  render: (context: PageContext) => ReactNode;
  canClose?: () => boolean | Promise<boolean>;
};
type Session = { keys: string[]; active: string };
type Project = { key: string; name: string; pages: PlatformPage[] };
type Navigation = { projectKey: string; session: Session; params?: Record<string, string> };

function readSaved<T>(key: string): Partial<T> {
  try { return JSON.parse(sessionStorage.getItem(key) || '{}') ?? {}; } catch { return {}; }
}

function restore(project: Project, storageRoot: string, preferredKey?: string, ignoreSaved = false): Session {
  const valid = new Set(project.pages.map(page => page.key));
  const saved = ignoreSaved ? {} : readSaved<Session>(`${storageRoot}:${project.key}`);
  const keys = Array.isArray(saved.keys) ? [...new Set(saved.keys.filter(key => valid.has(key)))] : [];
  const active = preferredKey && valid.has(preferredKey) ? preferredKey
    : typeof saved.active === 'string' && valid.has(saved.active) ? saved.active : project.pages[0].key;
  if (!keys.includes(active)) keys.push(active);
  return { keys, active };
}

function isReloadNavigation() {
  try {
    const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    return entry?.type === 'reload' || (performance as Performance & { navigation?: { type?: number } }).navigation?.type === 1;
  } catch { return false; }
}

function routeFromHash(projects: Project[]) {
  try {
    const [path, query = ''] = window.location.hash.slice(1).replace(/^\/+/, '').split('?');
    const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
    const pageKey = parts.length === 1 ? parts[0] : parts[1];
    const project = projects.find(item => (parts.length === 1 || item.key === parts[0])
      && item.pages.some(page => page.key === pageKey));
    if (!project) return undefined;
    const params = Object.fromEntries(new URLSearchParams(query).entries());
    return { project, pageKey, params };
  } catch { return undefined; }
}

function routeHash(navigation: Navigation) {
  const query = new URLSearchParams(navigation.params || {}).toString();
  return `#${encodeURIComponent(navigation.projectKey)}/${encodeURIComponent(navigation.session.active)}${query ? `?${query}` : ''}`;
}

function PlatformNavigation({ pages, activeKey, collapsed, themeMode, onSelect }: {
  pages: PlatformPage[]; activeKey: string; collapsed: boolean; themeMode: 'light' | 'dark'; onSelect: (key: string) => void;
}) {
  const currentGroup = `group:${pages.find(page => page.key === activeKey)!.group}`;
  const [openGroup, setOpenGroup] = useState<string | undefined>(() => collapsed ? undefined : currentGroup);
  useEffect(() => { setOpenGroup(collapsed ? undefined : currentGroup); }, [activeKey, currentGroup, collapsed]);
  const menuPages = pages.filter(page => page.showInMenu !== false);
  const groups = [...new Set(menuPages.map(page => page.group))];
  const items: MenuProps['items'] = groups.map(group => ({
    key: `group:${group}`, label: group, icon: <MenuOutlined />, className: 'platform-navigation-group',
    children: menuPages.filter(page => page.group === group).map(page => ({
      key: page.key, label: page.title, className: 'platform-navigation-page',
    })),
  }));
  const navigationStyle = {
    '--ops-menu-hover-bg': themeMode === 'dark' ? config.theme.components.Menu.darkItemHoverBg : config.theme.components.Menu.itemHoverBg,
    '--ops-menu-parent-color': themeMode === 'dark' ? config.theme.components.Menu.darkItemColor : config.theme.components.Menu.itemColor,
  } as CSSProperties;
  return <Menu theme={themeMode} mode="inline" inlineCollapsed={collapsed}
    inlineIndent={16}
    classNames={{ root: 'platform-navigation', popup: { root: 'platform-navigation-popup' } }}
    styles={{ root: navigationStyle,
      itemContent: { fontWeight: 400 }, subMenu: { itemContent: { fontWeight: 400 } },
      popup: { root: navigationStyle } }}
    items={items} selectedKeys={[activeKey]} openKeys={openGroup ? [openGroup] : []}
    onOpenChange={keys => setOpenGroup(keys.find(key => key !== openGroup) ?? keys[0])}
    onClick={({ key }) => onSelect(key)} />;
}

export function PlatformShell({ pages: allPages, tools }: { pages: PlatformPage[]; tools?: ReactNode }) {
  if (!allPages.length || new Set(allPages.map(page => page.key)).size !== allPages.length) {
    throw new Error('PlatformShell requires nonempty pages with unique keys.');
  }
  const projects = useMemo(() => config.projects.map(project => ({ ...project,
    pages: allPages.filter(page => !page.projectKeys || page.projectKeys.includes(project.key)),
  })).filter(project => project.pages.length), [allPages]);
  if (!projects.length) throw new Error('PlatformShell requires at least one project with registered pages.');
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const { mode: themeMode, setMode } = usePlatformTheme();
  const screens = Grid.useBreakpoint();
  const mobile = screens.md === false;
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [projectSearch, setProjectSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userOpen, setUserOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [viewRevision, setViewRevision] = useState(0);
  const [switching, setSwitching] = useState(false);
  const projectSwitchRef = useRef<HTMLButtonElement>(null);
  const [projectPanelWidth, setProjectPanelWidth] = useState<number>();
  const busy = useRef(false);
  const scrollNewPageToTop = useRef(false);
  const storageRoot = `ops-shell:${window.location.pathname}`;
  const resetOnReloadEnabled = config.shell.resetOnReload === true;
  const resetOnReload = resetOnReloadEnabled && isReloadNavigation();
  const [navigation, setNavigation] = useState<Navigation>(() => {
    const route = resetOnReload ? undefined : routeFromHash(projects);
    const saved = resetOnReload ? {} : readSaved<{ projectKey: string }>(storageRoot);
    const project = route?.project ?? projects.find(item => item.key === saved.projectKey) ?? projects[0];
    return { projectKey: project.key, session: restore(project, storageRoot, resetOnReload ? undefined : route?.pageKey, resetOnReload), params: resetOnReload ? undefined : route?.params };
  });
  const navigationRef = useRef(navigation);
  const project = projects.find(item => item.key === navigation.projectKey)!;
  const pages = project.pages;
  const session = navigation.session;

  const commit = useCallback((next: Navigation, replace = false) => {
    navigationRef.current = next;
    setNavigation(next);
    try {
      sessionStorage.setItem(storageRoot, JSON.stringify({ projectKey: next.projectKey }));
      sessionStorage.setItem(`${storageRoot}:${next.projectKey}`, JSON.stringify(next.session));
    } catch { /* Navigation still works without persistence. */ }
    const hash = routeHash(next);
    if (window.location.hash !== hash) window.history[replace ? 'replaceState' : 'pushState'](null, '', hash);
  }, [storageRoot]);

  const navigate = useCallback(async (target: Project, pageKey?: string, params?: Record<string, string>, fromHistory = false) => {
    if (busy.current) {
      if (fromHistory) window.history.replaceState(null, '', routeHash(navigationRef.current));
      return;
    }
    const previous = navigationRef.current;
    const changedProject = target.key !== previous.projectKey;
    busy.current = true;
    if (changedProject) setSwitching(true);
    try {
      if (changedProject) {
        const previousPages = projects.find(item => item.key === previous.projectKey)!.pages;
        for (const key of previous.session.keys) {
          const page = previousPages.find(item => item.key === key);
          if (page?.canClose && !await page.canClose()) {
            if (fromHistory) window.history.replaceState(null, '', routeHash(previous));
            return;
          }
        }
      }
      const nextSession = changedProject ? restore(target, storageRoot, pageKey) : previous.session;
      const active = pageKey && target.pages.some(page => page.key === pageKey) ? pageKey : nextSession.active;
      scrollNewPageToTop.current = !nextSession.keys.includes(active);
      commit({ projectKey: target.key, session: {
        keys: nextSession.keys.includes(active) ? nextSession.keys : [...nextSession.keys, active], active,
      }, params: pageKey && active === pageKey ? params : changedProject ? undefined : previous.params }, fromHistory);
      setMobileOpen(false);
      setProjectOpen(false);
    } catch {
      void message.error('切换失败，请重试');
      if (fromHistory) window.history.replaceState(null, '', routeHash(previous));
    } finally {
      busy.current = false;
      setSwitching(false);
    }
  }, [commit, message, projects, storageRoot]);

  function openPage(key: string, params?: Record<string, string>) { void navigate(project, key, params); }

  async function closePage(key: string) {
    if (busy.current || session.keys.length <= 1) return;
    busy.current = true;
    try {
      const page = pages.find(item => item.key === key);
      if (page?.canClose && !await page.canClose()) return;
      const index = session.keys.indexOf(key);
      if (index < 0) return;
      const keys = session.keys.filter(item => item !== key);
      commit({ projectKey: project.key, session: { keys,
        active: session.active === key ? keys[Math.max(0, index - 1)] : session.active,
      } }, true);
    } catch { void message.error('关闭失败，请重试'); }
    finally { busy.current = false; }
  }

  const clearSavedNavigation = useCallback(() => {
    try {
      Object.keys(sessionStorage)
        .filter(key => key === storageRoot || key.startsWith(`${storageRoot}:`))
        .forEach(key => sessionStorage.removeItem(key));
    } catch { /* Navigation still works without persistence. */ }
  }, [storageRoot]);
  useEffect(() => {
    if (resetOnReload) clearSavedNavigation();
    commit(navigationRef.current, true);
  }, [clearSavedNavigation, commit, resetOnReload]);
  useEffect(() => {
    if (scrollNewPageToTop.current) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      scrollNewPageToTop.current = false;
    }
  }, [session.active]);
  useEffect(() => {
    const handleHash = () => {
      const route = routeFromHash(projects);
      if (route) void navigate(route.project, route.pageKey, route.params, true);
      else window.history.replaceState(null, '', routeHash(navigationRef.current));
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [navigate, projects]);

  useEffect(() => {
    const handleFullscreen = () => setFullscreen(document.fullscreenElement === document.documentElement);
    document.addEventListener('fullscreenchange', handleFullscreen);
    return () => document.removeEventListener('fullscreenchange', handleFullscreen);
  }, []);

  const searchablePages = projects.flatMap(item => item.pages
    .filter(page => page.showInMenu !== false)
    .map(page => ({ page, project: item })));
  const filteredPages = searchablePages.filter(({ page, project: item }) => {
    const query = searchQuery.trim().toLocaleLowerCase();
    return !query || `${page.title} ${page.group} ${item.name}`.toLocaleLowerCase().includes(query);
  }).slice(0, 8);
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else throw new Error('unsupported');
    } catch { void message.info('当前环境不支持全屏'); }
  };
  const resetNavigation = () => {
    const initialProject = projects[0];
    const initialSession = restore(initialProject, storageRoot, undefined, true);
    clearSavedNavigation();
    commit({ projectKey: initialProject.key, session: initialSession }, true);
  };
  const refreshTab = (key: string) => {
    if (resetOnReloadEnabled) {
      resetNavigation();
      return;
    }
    if (key === session.active) setViewRevision(value => value + 1);
  };
  const openTabInNewWindow = (key: string) => {
    const target = `${window.location.href.split('#')[0]}${routeHash({ projectKey: project.key,
      session: { keys: session.keys, active: key }, params: key === session.active ? navigation.params : undefined })}`;
    window.open(target, '_blank', 'noopener,noreferrer');
  };
  const filteredProjects = projects.filter(item => item.name.toLocaleLowerCase().includes(projectSearch.trim().toLocaleLowerCase()));
  const openSearchResult = (projectTarget: Project, pageKey: string) => {
    setSearchOpen(false); setSearchQuery(''); void navigate(projectTarget, pageKey);
  };
  const logout = () => {
    setUserOpen(false);
    void message.info('已退出登录');
  };
  const userMenu = <div className="platform-user-dropdown-panel" role="menu" aria-label="个人中心菜单">
    <div className="platform-user-profile">
      <Typography.Text className="platform-user-profile-name">{config.shell.userName}</Typography.Text>
      <Typography.Text className="platform-user-profile-email">{config.shell.userEmail}</Typography.Text>
    </div>
    <div className="platform-user-dropdown-divider" />
    <button type="button" className="platform-user-logout" role="menuitem" onClick={logout}>
      <LogoutOutlined aria-hidden="true" />
      <span>退出登录</span>
    </button>
  </div>;
  const headerTools = <div className="platform-header-tools">
    <Tooltip title="刷新">
      <Button type="text" className="platform-header-tool" aria-label="刷新页面" icon={<ReloadOutlined />} onClick={() => refreshTab(session.active)} />
    </Tooltip>
    <Tooltip title={themeMode === 'dark' ? '切换到亮色主题' : '切换到暗色主题'}>
      <Button type="text" className="platform-header-tool" aria-label={themeMode === 'dark' ? '切换到亮色主题' : '切换到暗色主题'}
        icon={themeMode === 'dark' ? <SunOutlined /> : <MoonOutlined />} onClick={() => setMode(themeMode === 'dark' ? 'light' : 'dark')} />
    </Tooltip>
    <Tooltip title={fullscreen ? '退出全屏' : '全屏'}>
      <Button type="text" className="platform-header-tool" aria-label={fullscreen ? '退出全屏' : '全屏'}
        icon={fullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />} onClick={() => void toggleFullscreen()} />
    </Tooltip>
    <Dropdown open={userOpen} onOpenChange={setUserOpen} popupRender={() => userMenu}
      rootClassName="platform-user-dropdown" placement="bottomRight" trigger={['click']}>
      <Button type="text" className="platform-user-switch" aria-label="个人中心" aria-expanded={userOpen} aria-haspopup="menu">
        <span className="platform-user-avatar"><UserOutlined /></span><span className="platform-user-label">{config.shell.userName}</span><DownOutlined className="platform-user-chevron" />
      </Button>
    </Dropdown>
  </div>;
  const tabActionMenu: MenuProps = {
    items: [
      { key: 'close', label: '关闭', disabled: session.keys.length <= 1 },
      { key: 'pin', label: '固定' },
      { key: 'refresh', label: '重新加载' },
      { key: 'open', label: '在新窗口打开' },
      { type: 'divider' },
      { key: 'close-left', label: '关闭左侧标签页', disabled: session.keys.indexOf(session.active) <= 0 },
      { key: 'close-right', label: '关闭右侧标签页', disabled: session.keys.indexOf(session.active) >= session.keys.length - 1 },
      { key: 'close-other', label: '关闭其它标签页', disabled: session.keys.length <= 1 },
      { key: 'close-all', label: '关闭全部标签页', disabled: session.keys.length <= 1 },
    ],
    onClick: ({ key }) => {
      if (key === 'close') void closePage(session.active);
      if (key === 'refresh') refreshTab(session.active);
      if (key === 'open') openTabInNewWindow(session.active);
      if (key === 'pin') void message.info('当前标签页已固定');
      if (key === 'close-left' || key === 'close-right' || key === 'close-other' || key === 'close-all') {
        const activeIndex = session.keys.indexOf(session.active);
        const keep = key === 'close-left' ? session.keys.slice(activeIndex)
          : key === 'close-right' ? session.keys.slice(0, activeIndex + 1)
            : [session.active];
        commit({ projectKey: project.key, session: { keys: keep, active: session.active } }, true);
      }
    },
  };

  const menu = (inlineCollapsed: boolean) => <PlatformNavigation key={`${project.key}:${inlineCollapsed}:${themeMode}`}
    pages={pages} activeKey={session.active} collapsed={inlineCollapsed} themeMode={themeMode} onSelect={openPage} />;
  const projectSwitcher = () => <Dropdown
    open={projectOpen}
    onOpenChange={(open) => { setProjectOpen(open); if (!open) setProjectSearch(''); }}
    trigger={['click']}
    placement="bottomLeft"
    rootClassName="platform-project-dropdown"
    popupRender={() => <div className="platform-project-dropdown-panel" role="dialog" aria-label="切换项目"
      style={{ width: projectPanelWidth || (mobile ? 160 : Math.max(126, sideWidth - 58)), background: token.colorBgContainer, borderColor: token.colorBorderSecondary }}>
      <Input
        className="platform-project-search"
        aria-label="搜索项目"
        placeholder="搜索项目"
        prefix={<SearchOutlined />}
        allowClear
        value={projectSearch}
        onChange={event => setProjectSearch(event.target.value)}
        onKeyDown={event => event.stopPropagation()}
      />
      <div className="platform-project-list" role="listbox" aria-label="项目列表">
        {filteredProjects.map(item => <button
          key={item.key}
          type="button"
          role="option"
          aria-selected={item.key === project.key}
          className={item.key === project.key ? 'platform-project-option is-current' : 'platform-project-option'}
          disabled={switching}
          onClick={() => void navigate(item)}
        >{item.name}</button>)}
        {!filteredProjects.length && <div className="platform-project-empty">没有找到匹配项目</div>}
      </div>
    </div>}>
    <Button ref={projectSwitchRef} type="text" className="platform-project-switch" style={{ color: token.colorText, fontWeight: 500 }}
      aria-label={`切换项目，当前：${project.name}`} aria-expanded={projectOpen} aria-haspopup="menu" loading={switching}
      onClick={() => setMobileOpen(false)}>
      <span className="platform-project-name" style={{ color: 'inherit' }}>{project.name}</span><DownOutlined className="platform-project-chevron" />
    </Button>
  </Dropdown>;
  const brand = (compact = false) => <div className={`platform-brand${compact ? ' is-collapsed' : ''}`}>
    <span className="platform-brand-logo">
      <img src={config.brand.logoUrl || logo}
        alt={config.brand.name} />
    </span>
    {!compact && projectSwitcher()}
  </div>;
  const sideWidth = mobile ? 0 : collapsed ? config.shell.collapsedWidth : config.shell.sidebarWidth;
  useLayoutEffect(() => {
    const updateProjectPanelWidth = () => {
      const width = projectSwitchRef.current?.getBoundingClientRect().width;
      if (width) setProjectPanelWidth(Math.round(width));
    };
    updateProjectPanelWidth();
    window.addEventListener('resize', updateProjectPanelWidth);
    return () => window.removeEventListener('resize', updateProjectPanelWidth);
  }, [sideWidth, mobile]);
  const pageClass = (page: PlatformPage) => `platform-page platform-page--${page.layout ?? 'plain'}`;
  const styles = {
    '--ops-sidebar-width': `${sideWidth}px`,
    '--ops-header-height': `${config.shell.headerHeight}px`,
    '--ops-tabs-height': '0px',
    '--ops-new-tab-bg': themeMode === 'light' ? config.layout.newTabBackground : token.colorBgLayout,
    '--ops-new-tab-padding': `${config.layout.newTabPadding}px`,
    '--ops-new-tab-module-gap': `${config.layout.newTabModuleGap}px`,
    '--ops-content-padding': `${mobile ? token.padding : config.shell.contentPadding}px`,
    '--ops-element-gap': `${config.layout.elementGap}px`,
    '--ops-button-gap': `${config.layout.buttonGap}px`,
    '--ops-query-column-gap': `${config.layout.queryColumnGap}px`,
    '--ops-query-row-gap': `${config.layout.queryRowGap}px`,
    '--ops-query-label-gap': `${config.layout.queryLabelGap}px`,
    '--ops-table-toolbar-gap': `${config.layout.tableToolbarGap}px`,
    '--ops-detail-title-gap': `${config.layout.detailTitleGap}px`,
    '--ops-font-weight': `${config.theme.token?.fontWeight ?? 400}`,
    '--ops-strong-font-weight': `${config.theme.token?.fontWeightStrong ?? 500}`,
    '--ops-detail-divider': config.layout.queryDividerColor,
    '--ops-query-divider': themeMode === 'dark' ? token.colorBgLayout : config.layout.queryDividerColor,
    '--ops-logo-height': `${config.brand.logoHeight}px`,
    '--ops-bg': themeMode === 'light' ? config.layout.newTabBackground : token.colorBgLayout,
    '--ops-border': token.colorBorderSecondary,
    '--ops-control-border': token.colorBorder,
    '--ops-border-secondary': token.colorBorderSecondary,
    '--ops-sidebar-bg': token.colorBgContainer,
    '--ops-brand-bg': token.colorBgContainer,
    '--ops-brand-color': token.colorText,
    '--ops-card-bg': token.colorBgContainer,
    '--ops-table-head-bg': themeMode === 'light' ? '#f7f7f8' : token.colorFillAlter,
    // Dark theme fill tokens can be translucent; fixed cells must fully cover the scrolled table.
    '--ops-table-fixed-head-bg': themeMode === 'dark' ? token.colorBgContainer : '#f7f7f8',
    '--ops-table-fixed-bg': token.colorBgContainer,
    '--ops-table-fixed-hover-bg': themeMode === 'dark'
      ? `color-mix(in srgb, ${token.colorBgContainer} 92%, ${token.colorPrimary} 8%)`
      : token.colorPrimaryBg,
    '--ops-control-bg': token.colorBgContainer,
    '--ops-tab-active-bg': themeMode === 'dark' ? token.colorBgTextHover : '#f4f4f5',
    '--ops-tab-active-color': token.colorPrimary,
    '--ops-tab-close-color': token.colorTextTertiary,
    '--ops-tab-bg': token.colorBgContainer,
    '--ops-tab-color': token.colorTextSecondary,
    '--ops-tab-border': token.colorBorder,
    '--ops-tab-hover': token.colorPrimaryHover,
    '--ops-tab-dot-size': `${config.shell.tabsDotSize}px`,
    '--ops-text': token.colorText,
    '--ops-text-muted': token.colorTextSecondary,
    '--ops-primary': token.colorPrimary,
    '--ops-primary-hover': token.colorPrimaryHover,
    '--ops-primary-bg': themeMode === 'dark' ? token.colorBgTextHover : token.colorPrimaryBg,
    '--ops-primary-bg-soft': themeMode === 'dark' ? 'color-mix(in srgb, #436bef 14%, transparent)' : 'color-mix(in srgb, #436bef 7%, transparent)',
  } as CSSProperties;

  return <div className="platform-shell" style={styles}>
    <header className="platform-header" aria-label="顶部导航">
      <div className="platform-header-brand">{brand(collapsed)}</div>
      <div className="platform-header-center">
        <Tooltip title={mobile ? '打开菜单' : collapsed ? '展开菜单' : '收起菜单'}>
          <Button type="text" aria-label={mobile ? '打开菜单' : collapsed ? '展开菜单' : '收起菜单'}
            icon={collapsed || mobile ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => mobile ? setMobileOpen(true) : setCollapsed(value => !value)} />
        </Tooltip>
        {mobile && <div className="platform-header-project">{projectSwitcher()}</div>}
        {config.shell.showTabs && <Tabs type="editable-card" hideAdd activeKey={session.active}
          classNames={{ root: 'platform-header-tabs', item: 'platform-tab-item' }}
          styles={{
            header: { height: config.shell.headerHeight, margin: 0, paddingInline: token.paddingXS,
              borderBottom: 0 },
            item: { height: config.shell.tabsHeight - token.paddingXXS * 2, paddingBlock: 0,
              paddingInline: token.paddingXS, alignSelf: 'center', borderRadius: config.shell.tabsBorderRadius,
              marginInlineStart: config.shell.tabsGap, marginInlineEnd: 0,
              fontSize: config.shell.tabsFontSize, fontWeight: 400 },
            remove: { color: 'var(--ops-tab-close-color)', marginInlineStart: 0,
              fontSize: config.shell.tabsFontSize * config.shell.tabsCloseIconScale },
          }}
          onChange={openPage} onEdit={(key, action) => { if (action === 'remove') void closePage(String(key)); }}
          items={session.keys.map(key => {
            const page = pages.find(item => item.key === key)!;
            return { key, label: <Dropdown trigger={['contextMenu']} menu={{ items: [
              { key: 'refresh', label: '刷新' },
              { key: 'open', label: '在新窗口打开' },
            ], onClick: ({ key: action }) => action === 'refresh' ? refreshTab(key) : openTabInNewWindow(key) }}>
              <span className="platform-tab-label">
                {key === session.active && <span className="platform-tab-dot" aria-hidden="true" />}{page.title}
              </span>
            </Dropdown>, closable: session.keys.length > 1 };
          })} />}
        <Dropdown menu={tabActionMenu} trigger={['click']} placement="bottomLeft">
          <Button type="text" className="platform-header-tab-actions" aria-label="标签页操作" icon={<DownOutlined />} />
        </Dropdown>
      </div>
      <div className="platform-header-actions">{headerTools}{tools}</div>
    </header>
    <div className="platform-shell-body">
      {!mobile && <aside className="platform-sidebar" aria-label="应用导航">{menu(collapsed)}</aside>}
      <div className="platform-workspace">
        <main className="platform-main" key={project.key}>{session.keys.map(key => {
          const page = pages.find(item => item.key === key)!;
          return <section key={`${key}:${key === session.active ? viewRevision : 0}`} className={pageClass(page)} hidden={key !== session.active} aria-label={page.title}>
            {page.render({ openPage, params: navigation.params })}
          </section>;
        })}</main>
      </div>
    </div>
    <Modal title="搜索页面" open={searchOpen} footer={null} onCancel={() => { setSearchOpen(false); setSearchQuery(''); }} width={480}
      afterOpenChange={open => { if (!open) setSearchQuery(''); }}>
      <Space orientation="vertical" size={config.layout.elementGap} style={{ width: '100%' }}>
        <Input autoFocus allowClear prefix={<SearchOutlined />} placeholder="搜索页面名称或分组" value={searchQuery}
          onChange={event => setSearchQuery(event.target.value)}
          onPressEnter={() => { const first = filteredPages[0]; if (first) openSearchResult(first.project, first.page.key); }} />
        <Menu selectable={false} items={filteredPages.map(({ page, project: item }) => ({
          key: `${item.key}/${page.key}`, label: <Space orientation="vertical" size={0}>
            <span>{page.title}</span><Typography.Text type="secondary" style={{ fontSize: 12 }}>{item.name} / {page.group}</Typography.Text>
          </Space>,
        }))} onClick={({ key }) => { const [projectKey, pageKey] = String(key).split('/'); const target = projects.find(item => item.key === projectKey); if (target) openSearchResult(target, pageKey); }} />
        {!filteredPages.length && <Typography.Text type="secondary">没有找到匹配页面</Typography.Text>}
      </Space>
    </Modal>
    <Drawer title={config.brand.name} placement="left" closable={{ placement: 'end' }} open={mobileOpen} onClose={() => setMobileOpen(false)}
      styles={{ body: { padding: 0, background: config.shell.sidebarBackground } }}>
      <div style={styles}>{brand()}{menu(false)}</div>
    </Drawer>
  </div>;
}
