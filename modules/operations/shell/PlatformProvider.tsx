import { createContext, useContext, useMemo, useState, type CSSProperties, type PropsWithChildren } from 'react';
import { App, ConfigProvider, theme, type ThemeConfig } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import config from './platform.config.json';
import { ModalDividerDefaults } from './modalDividers';

export type PlatformThemeMode = 'light' | 'dark';

type PlatformThemeContextValue = {
  mode: PlatformThemeMode;
  setMode: (mode: PlatformThemeMode) => void;
};

const PlatformThemeContext = createContext<PlatformThemeContextValue | null>(null);

export function usePlatformTheme() {
  const context = useContext(PlatformThemeContext);
  if (!context) throw new Error('usePlatformTheme must be used inside PlatformProvider.');
  return context;
}

export function PlatformProvider({ children }: PropsWithChildren) {
  const [mode, setMode] = useState<PlatformThemeMode>(config.appearance === 'dark' ? 'dark' : 'light');
  const algorithms = useMemo(() => {
    const next = [mode === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm];
    if (config.density === 'compact') next.push(theme.compactAlgorithm);
    return next;
  }, [mode]);
  const customTheme: ThemeConfig = useMemo(() => ({ ...config.theme, algorithm: algorithms }), [algorithms]);
  const resolvedTokens = useMemo(() => theme.getDesignToken(customTheme), [customTheme]);
  return (
    <ConfigProvider locale={zhCN}
      componentSize={config.componentSize as 'small' | 'middle' | 'large'}
      space={{ size: config.layout.buttonGap }}
      drawer={{ styles: { root: {
        // Portaled drawers cannot inherit layout variables from PlatformShell.
        '--ops-element-gap': `${config.layout.elementGap}px`,
        '--ops-detail-divider': config.layout.queryDividerColor,
        '--ops-detail-title-gap': `${config.layout.detailTitleGap}px`,
        '--ops-card-bg': resolvedTokens.colorBgContainer,
      } as CSSProperties } }}
      theme={{ ...customTheme,
        token: { colorLink: customTheme.token?.colorPrimary, colorInfo: customTheme.token?.colorPrimary,
          ...customTheme.token }, components: {
        ...customTheme.components,
        Form: { itemMarginBottom: config.layout.elementGap, ...customTheme.components?.Form },
        Menu: { itemSelectedColor: customTheme.token?.colorPrimary,
          ...customTheme.components?.Menu, collapsedWidth: config.shell.collapsedWidth },
      } }}>
      <PlatformThemeContext.Provider value={{ mode, setMode }}>
        <ModalDividerDefaults><App>{children}</App></ModalDividerDefaults>
      </PlatformThemeContext.Provider>
    </ConfigProvider>
  );
}
