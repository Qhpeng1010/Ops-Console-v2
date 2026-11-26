import { access, readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { verifySpecRuntime } from './lib/spec-runtime-integrity.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const json = async path => JSON.parse(await readFile(join(root, path), 'utf8'));
async function exists(path) { try { await access(path); } catch { errors.push(`Missing resource: ${path}`); } }
async function scan(folder) {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git', 'changes', '.cache', 'preview-assets'].includes(entry.name)) continue;
    const path = join(folder, entry.name);
    if (entry.isDirectory()) { await scan(path); continue; }
    if (extname(path) === '.json') {
      try { JSON.parse(await readFile(path, 'utf8')); } catch (error) { errors.push(`${path}: ${error.message}`); }
    }
    if (extname(path) === '.md') {
      const contents = await readFile(path, 'utf8');
      for (const match of contents.matchAll(/\]\(([^)]+)\)/g)) {
        const target = match[1].split('#')[0];
        if (!target || /^[a-z]+:/i.test(target)) continue;
        await exists(resolve(dirname(path), decodeURIComponent(target)));
      }
    }
  }
}
try {
  await scan(root);
  await verifySpecRuntime(root);
  const index = await json('modules/operations/rules-index.json');
  for (const path of [...index.always, ...Object.values(index.pagePatterns), ...Object.values(index.onDemand), ...Object.values(index.contextPacks ?? {})]) await exists(join(root, path));
  for (const [name, path] of Object.entries(index.directorRules ?? {})) {
    if (typeof path !== 'string' || !path.trim()) errors.push(`Invalid director rule path: ${name}`);
    else await exists(join(root, path));
  }
  const domain = await json('modules/operations/domain.json');
  const policy = await json('modules/operations/execution/generation-policy.json');
  if (domain.version !== 1 || domain.module !== 'operations') errors.push('operations domain must use version 1');
  if (policy.schemaVersion !== 1 || policy.system !== 'operations') errors.push('operations generation policy must use schemaVersion 1');
  if (policy.knowledgeLoading?.mode !== 'progressive') errors.push('knowledgeLoading.mode must be progressive');
  if (policy.validation?.defaultMode !== 'page-light' || policy.validation?.defaultScope !== 'validate-spec-and-build-preview') {
    errors.push('validation must default to page-light spec validation and preview build');
  }
  if (policy.routing?.recipePriority !== 'match-and-compose-before-mode-selection' || !String(policy.routing?.recipeFallback || '').includes('no-compatible-recipe')) {
    errors.push('routing must prefer compatible recipes before custom mode');
  }
  if (!Number.isInteger(policy.performance?.standardOpsPageSpecTargetSeconds) || policy.performance.standardOpsPageSpecTargetSeconds <= 0 || policy.performance.standardOpsPageSpecTargetSeconds > 420) {
    errors.push('performance.standardOpsPageSpecTargetSeconds must be an integer between 1 and 420');
  }
  if (policy.performance?.rerun !== 'only after failure or input change') errors.push('performance.rerun must limit reruns to failures or input changes');
  if (policy.reuse?.shell !== 'copy-and-sync-from-skill-source-before-react-preview') errors.push('React Shell reuse must synchronize from the canonical skill source before preview');
  if (JSON.stringify(policy.knowledgeLoading?.always ?? []) !== JSON.stringify(domain.adapter?.resources?.always ?? [])) errors.push('domain and generation policy always resources are out of sync');
  for (const name of ['visual', 'composition', 'interaction']) {
    if (policy.directorRules?.[name] !== index.directorRules?.[name]) errors.push(`director rule index and generation policy are out of sync: ${name}`);
  }
  if (!policy.knowledgeLoading?.always?.includes(index.directorRules?.visual)) errors.push('visual director rule must be an always resource');
  if (!policy.knowledgeLoading?.always?.includes('modules/operations/execution/component-contract.md')) errors.push('component contract must be an always resource');
  if (!policy.knowledgeLoading?.always?.includes('modules/operations/execution/capability-model/capability-registry.json')) errors.push('component registry must be an always resource');
  if (!policy.onDemand?.compositionRules || !policy.onDemand?.interactionRules) errors.push('composition and interaction director rules must have onDemand aliases');
  for (const key of ['detailContext', 'detailPagePattern', 'formContext', 'formPagePattern']) {
    if (!policy.onDemand?.[key]) errors.push(`onDemand.${key} must be configured for recipe loading`);
  }
  const policyResources = [
    ...(policy.knowledgeLoading?.always ?? []),
    ...Object.values(policy.directorRules ?? {}),
    ...Object.values(policy.families ?? {}).flatMap(item => [item.contextPack, item.pagePattern]),
    ...Object.values(policy.onDemand ?? {}),
    ...(domain.adapter?.resources?.generate ?? []),
    ...(domain.adapter?.resources?.review ?? []),
    ...Object.values(policy.modes ?? {}).flatMap(mode => mode.resources ?? []),
    ...Object.values(policy.modes ?? {}).flatMap(mode => mode.review ?? []),
    ...Object.values(policy.modes ?? {}).map(mode => mode.runtime).filter(Boolean),
    ...Object.values(policy.modes ?? {}).map(mode => mode.vendor).filter(Boolean)
  ];
  for (const path of policyResources) {
    const target = join(root, path);
    await exists(target);
    if (path.endsWith('/')) {
      try {
        const entries = await readdir(target);
        if (!entries.length) errors.push(`Runtime vendor directory is empty: ${path}`);
      } catch { /* exists() already recorded the missing directory */ }
    }
  }
  for (const path of [
    ...(domain.adapter?.execution?.shell?.sources ?? []),
    ...(domain.adapter?.execution?.shell?.assets ?? [])
  ]) await exists(join(root, 'modules/operations/shell', path));
  const familyIds = new Set(Object.keys(policy.families ?? {}));
  for (const intent of domain.intents ?? []) {
    if (!intent.id || !familyIds.has(intent.family) || !Array.isArray(intent.signals) || !intent.signals.length) {
      errors.push(`Invalid operations route intent: ${intent.id || 'missing'}`);
    }
  }
  for (const key of ['dispatchCommand', 'scaffoldCommand', 'prepareCommand', 'buildCommand', 'validateCommand', 'specScaffoldCommand', 'specBuildCommand', 'specValidateCommand', 'finishCommand', 'checkCommand']) {
    if (typeof domain.adapter?.execution?.[key] !== 'string' || !domain.adapter.execution[key].trim()) errors.push(`Missing operations execution command: ${key}`);
  }
  for (const mode of ['ops-page-spec', 'react']) {
    if (!policy.modes?.[mode]?.purpose || !Array.isArray(policy.modes[mode].families)) errors.push(`Missing generation mode: ${mode}`);
  }
  const config = await json('modules/operations/platform.config.json');
  if (config.schemaVersion !== 1) errors.push('Unsupported platform schemaVersion');
  if (!['light', 'dark'].includes(config.appearance)) errors.push('appearance must be light/dark');
  if (!['default', 'compact'].includes(config.density)) errors.push('density must be default/compact');
  if (!['small', 'middle', 'large'].includes(config.componentSize)) errors.push('componentSize must be small/middle/large');
  if (!Number.isFinite(config.layout?.elementGap) || config.layout.elementGap <= 0) errors.push('layout.elementGap must be positive');
  if (!Number.isFinite(config.layout?.buttonGap) || config.layout.buttonGap <= 0) errors.push('layout.buttonGap must be positive');
  for (const key of ['newTabPadding', 'newTabModuleGap', 'moduleDetailRowGap', 'tableToolbarGap', 'detailTitleGap', 'modalDividerGap', 'queryColumnGap', 'queryRowGap']) {
    if (!Number.isFinite(config.layout?.[key]) || config.layout[key] <= 0) errors.push(`layout.${key} must be positive`);
  }
  if (!Number.isFinite(config.layout?.queryLabelGap) || config.layout.queryLabelGap < 0) errors.push('layout.queryLabelGap must be zero or positive');
  if (typeof config.layout?.newTabBackground !== 'string' || !config.layout.newTabBackground.trim()) errors.push('layout.newTabBackground must be a nonempty string');
  if (typeof config.layout?.queryDividerColor !== 'string' || !config.layout.queryDividerColor.trim()) errors.push('layout.queryDividerColor must be a nonempty string');
  if (typeof config.layout?.modalDividerColor !== 'string' || !config.layout.modalDividerColor.trim()) errors.push('layout.modalDividerColor must be a nonempty string');
  if (!config.brand?.name?.trim() || typeof config.brand.logoUrl !== 'string') errors.push('brand name and logoUrl required');
  if (!Number.isFinite(config.brand?.logoHeight) || config.brand.logoHeight <= 0) errors.push('brand.logoHeight must be positive');
  if (!Array.isArray(config.projects) || !config.projects.length) errors.push('projects must be a nonempty array');
  else {
    const projectKeys = new Set();
    for (const project of config.projects) {
      if (typeof project.key !== 'string' || !project.key.trim() || projectKeys.has(project.key)) errors.push('Project keys must be nonempty and unique');
      if (typeof project.name !== 'string' || !project.name.trim()) errors.push('Project names must be nonempty');
      projectKeys.add(project.key);
    }
  }
  const logoSvgPath = join(root, 'modules/operations/shell', 'logo.svg');
  await exists(logoSvgPath);
  const logoSvg = await readFile(logoSvgPath, 'utf8');
  if (!/^<svg\b/u.test(logoSvg) || !logoSvg.includes('viewBox="0 0 28 28"') || !logoSvg.includes('<path') || logoSvg.includes('data:image')) {
    errors.push('Canonical Shell logo.svg must be the self-contained Shell SVG brand asset');
  }
  const shellCss = await readFile(join(root, 'modules/operations/shell', 'shell.css'), 'utf8');
  for (const invariant of [
    '.platform-page .ant-table-tbody > tr > td.ant-table-cell-fix-right',
    '.ant-table-cell-fix-end-shadow',
    'overflow: visible',
    'background-image: none !important',
    '.table-action-link { display: inline-block',
  ]) if (!shellCss.includes(invariant)) errors.push(`Canonical Shell missing fixed-column invariant: ${invariant}`);
  for (const invariant of ['height: 44px !important', 'box-sizing: border-box !important', 'line-height: 22px !important', 'padding-block: 0 !important', '.platform-pagination-control:disabled { color: #CCCCCC']) {
    if (!shellCss.includes(invariant)) errors.push(`Canonical Shell missing visual rule: ${invariant}`);
  }
  if (/ant-table-cell-fix-(?:left|right|start|end)[^{]*\{[^}]*contain:\s*paint/u.test(shellCss)) {
    errors.push('Canonical Shell must not clip fixed-column shadow pseudo-elements with contain: paint');
  }
  const buildPreview = await readFile(join(root, 'assets/frontend-template/scripts/build-preview.mjs'), 'utf8');
  if (!buildPreview.includes('sync-platform-copy.mjs') || !buildPreview.includes('syncCanonicalPlatform')) {
    errors.push('React preview build must synchronize canonical platform sources before compiling');
  }
  if (!buildPreview.includes("'--configLoader', 'runner'")) {
    errors.push('React preview build must use the runner config loader for deterministic Vite builds');
  }
  const viteConfig = await readFile(join(root, 'assets/frontend-template/vite.config.ts'), 'utf8');
  if (!viteConfig.includes('assetsInlineLimit: 0')) errors.push('React preview Vite config must preserve SVG assets as files');
  const yeeBossAdapter = await readFile(join(root, 'modules/operations/shell/YeeBossUI.tsx'), 'utf8');
  if (!yeeBossAdapter.includes("from 'antd'") || !yeeBossAdapter.includes("from '@ant-design/icons'")) {
    errors.push('YeeBossUI adapter must own the underlying UI library imports');
  }
  if (!yeeBossAdapter.includes('Upload') || !yeeBossAdapter.includes('UploadOutlined')) errors.push('YeeBossUI adapter must expose the official Upload component and icon');
  const componentContract = await readFile(join(root, 'modules/operations/execution/component-contract.md'), 'utf8');
  for (const requirement of ['语义层', '实现层', 'YeeFileUpload', 'Upload', '禁止使用裸的 `<input type="file">`']) {
    if (!componentContract.includes(requirement)) errors.push(`Component contract missing boundary: ${requirement}`);
  }
  const specRuntime = await readFile(join(root, 'modules/operations/runtime/ops-page-spec-runtime.js'), 'utf8');
  if (!specRuntime.includes('h(Upload') || !specRuntime.includes('UploadOutlined') || !specRuntime.includes('beforeUpload: () => false')) {
    errors.push('Ops Page Spec Runtime must implement YeeFileUpload with the official Upload adapter');
  }
  if (/<input[^>]+type=["']file["']/u.test(specRuntime)) {
    errors.push('Ops Page Spec Runtime must not add a business-level native file input');
  }
  for (const invariant of ['platform-pagination-glyph-first', 'platform-pagination-glyph-last', 'actionColumnWidth', 'maxVisibleActionCount', "key: 'action', title: '操作', fixed: 'right'", "if (field.format === 'category') return formatValue(value)"]) {
    if (!specRuntime.includes(invariant)) errors.push(`Ops Page Spec Runtime missing visual rule: ${invariant}`);
  }
  const specRuntimeCss = await readFile(join(root, 'modules/operations/runtime/ops-page-spec.css'), 'utf8');
  for (const invariant of ['.platform-pagination-glyph {', 'width: 18px; height: 18px', 'width: 1.5px; border-radius: .75px', '.platform-pagination-glyph-first::after', 'left: 7px; border-left: 1.5px solid currentColor', '.platform-pagination-glyph-last::after', 'right: 7px; border-right: 1.5px solid currentColor']) {
    if (!specRuntimeCss.includes(invariant)) errors.push(`Ops Page Spec Runtime CSS missing pagination glyph rule: ${invariant}`);
  }
  for (const invariant of ['.platform-independent-detail-page { gap: var(--ops-detail-module-gap, 12px); }', '.platform-independent-detail { gap: var(--ops-detail-module-gap, 12px); }', '.platform-independent-detail > .platform-detail-section { padding: 16px; background: var(--ops-card-bg); border-radius: 4px; }']) {
    if (!specRuntimeCss.includes(invariant)) errors.push(`Ops Page Spec Runtime CSS missing detail-module styling: ${invariant}`);
  }
  if (!specRuntime.includes("h(Select, { className: 'platform-pagination-size'")) {
    errors.push('Ops Page Spec Runtime must use shared Select for pagination size');
  }
  const templatePages = await readFile(join(root, 'assets/frontend-template/src/pages.tsx'), 'utf8');
  if (/from\s+['"](?:antd|@ant-design\/icons)(?:\/[^'"]*)?['"]/u.test(templatePages)) {
    errors.push('Frontend business template must not import Ant directly; use YeeBossUI');
  }
  if (!buildPreview.includes('assertBusinessPagesUseYeeAdapter')) {
    errors.push('React preview build must reject direct Ant imports in business pages');
  }
  const syncPlatform = await readFile(join(root, 'scripts/sync-platform-copy.mjs'), 'utf8');
  if (!syncPlatform.includes("modules/operations/platform.config.json")) {
    errors.push('React platform synchronization must copy the canonical platform config');
  }
  const routing = await readFile(join(root, 'scripts/lib/ops-page-routing.mjs'), 'utf8');
  if (!routing.includes('loadRouteResources') || !routing.includes('policy.onDemand.detailPagePattern')) {
    errors.push('Routing must load matched resources and detail pattern rules');
  }
  for (const scriptName of ['generate-html-page.mjs', 'scaffold-page.mjs', 'scaffold-ops-page-spec.mjs']) {
    const script = await readFile(join(root, 'scripts', scriptName), 'utf8');
    if (!script.includes('loadRouteResources') || !script.includes('generation-resources.json')) {
      errors.push(`${scriptName} must read and record routed resources before generation`);
    }
  }
  const listRules = await readFile(join(root, 'modules/operations/design-system/page-patterns/list.md'), 'utf8');
  for (const requirement of ['columnOptions', 'visibleColumnKeys', 'onVisibleColumnKeysChange', 'onRefresh', '默认不提供展开 / 收起', '只有原始需求明确提出', '*-shadow', 'overflow: visible', 'contain: paint', '44px', '类型、种类、性质等分类字段默认使用纯文本', '操作列 `align: \'center\'`']) {
    if (!listRules.includes(requirement)) errors.push(`List pattern must require wired toolbar capability: ${requirement}`);
  }
  const listContext = await readFile(join(root, 'modules/operations/execution/context-packs/list.md'), 'utf8');
  for (const requirement of ['*-shadow', 'overflow: visible', 'contain: paint', '44px', "align: 'center'", '类型、种类、性质等分类字段默认使用纯文本', '竖线 + 箭头', '#CCCCCC']) {
    if (!listContext.includes(requirement)) errors.push(`List context must preserve fixed-column shadow guidance: ${requirement}`);
  }
  const interactionRules = await readFile(join(root, 'modules/operations/design-system/director-rules/03-interaction-quality.md'), 'utf8');
  if (!interactionRules.includes('INT-15 REQUIRED') || !interactionRules.includes('*-shadow') || !interactionRules.includes('不能被 `overflow: hidden` 或 `contain: paint` 裁剪')) {
    errors.push('Interaction rules must preserve fixed-column shadows');
  }
  if (!interactionRules.includes('INT-18 DEFAULT') || !interactionRules.includes('字段多不能单独触发展开能力')) {
    errors.push('Interaction rules must keep query collapse opt-in');
  }
  if (!interactionRules.includes('竖线 + 箭头') || !interactionRules.includes('#CCCCCC')) {
    errors.push('Interaction rules must define pagination endpoint glyph and disabled color');
  }
  if (/<PlatformQueryForm[^>]*\bcollapsible\b/u.test(templatePages)) {
    errors.push('Frontend template must not enable query collapse by default');
  }
  const detailRules = await readFile(join(root, 'modules/operations/design-system/page-patterns/detail.md'), 'utf8');
  for (const requirement of ['platform-detail-overlay', "closable={{ placement: 'end' }}", '.platform-drawer-footer', 'PlatformModuleDescriptions']) {
    if (!detailRules.includes(requirement)) errors.push(`Detail Drawer pattern must require: ${requirement}`);
  }
  const detailTemplate = await readFile(join(root, 'assets/frontend-template/src/pages.tsx'), 'utf8');
  for (const requirement of ['className="platform-detail-overlay"', "closable={{ placement: 'end' }}", 'platform-drawer-footer', 'PlatformModuleDescriptions']) {
    if (!detailTemplate.includes(requirement)) errors.push(`Frontend template must include Detail Drawer recipe: ${requirement}`);
  }
  const detailRuntime = await readFile(join(root, 'modules/operations/runtime/ops-page-spec-runtime.js'), 'utf8');
  for (const requirement of ["className: 'platform-detail-overlay'", "closable: { placement: 'end' }", 'platform-drawer-footer', 'PlatformModuleDescriptions']) {
    if (!detailRuntime.includes(requirement)) errors.push(`Page Spec Runtime must include Detail Drawer recipe: ${requirement}`);
  }
  if (!/\.platform-detail-overlay\s+\.ant-drawer-body\s*\{[^}]*\bpadding:\s*24px\s*;[^}]*background:\s*var\(--ops-card-bg\)/u.test(shellCss)) {
    errors.push('Canonical Shell must provide a white theme-container Detail Drawer body with 24px padding');
  }
  for (const invariant of ['.platform-detail-stack { display: grid; gap: var(--ops-detail-module-gap, 12px);', '.platform-detail-section { min-width: 0; padding: 16px; background: var(--ops-card-bg); border-radius: 4px; }']) {
    if (!shellCss.includes(invariant)) errors.push(`Canonical Shell missing detail-module styling: ${invariant}`);
  }
  for (const invariant of [
    '.platform-detail-overlay .platform-detail-stack { display: block; gap: 0; }',
    '.platform-detail-overlay .platform-detail-stack > .platform-detail-section { min-width: 0; padding: 0; background: transparent; border-radius: 0; }',
    '.platform-detail-overlay .platform-detail-stack > .platform-detail-section + .platform-detail-section { margin-top: 24px; border-top: 1px solid var(--ops-detail-divider, rgba(0, 0, 0, 0.08)); padding-top: 24px; }',
  ]) {
    if (!shellCss.includes(invariant)) errors.push(`Canonical Shell missing Drawer-specific description styling: ${invariant}`);
  }
  if (/^\.platform-detail-section\s*\+\s*\.platform-detail-section\s*\{[^}]*border-top:/mu.test(shellCss)) {
    errors.push('Canonical Shell must scope horizontal detail dividers to Drawer content');
  }
  for (const invariant of ['column-gap: var(--ops-query-column-gap, 24px)', 'row-gap: var(--ops-query-row-gap, 16px)', 'gap: var(--ops-query-label-gap, 0)', 'grid-column: -2 / -1']) {
    if (!shellCss.includes(invariant)) errors.push(`Canonical Shell missing query alignment invariant: ${invariant}`);
  }
  const queryForm = await readFile(join(root, 'modules/operations/shell/PlatformQueryForm.tsx'), 'utf8');
  if (!queryForm.includes('const labelWidth = items.reduce') || !queryForm.includes('`${labelWidth}px`')) {
    errors.push('PlatformQueryForm must align every visible field to one shared label width');
  }
  for (const key of ['sidebarWidth', 'collapsedWidth', 'headerHeight', 'tabsHeight', 'tabsFontSize', 'tabsDotSize', 'tabsCloseIconScale', 'projectPanelWidth', 'projectPanelHeightPercent', 'projectPanelFontSize', 'contentPadding']) {
    if (!Number.isFinite(config.shell?.[key]) || config.shell[key] <= 0) errors.push(`shell.${key} must be positive`);
  }
  if (config.shell.collapsedWidth >= config.shell.sidebarWidth) errors.push('collapsedWidth must be smaller than sidebarWidth');
  if (config.shell.projectPanelHeightPercent > 100) errors.push('shell.projectPanelHeightPercent must not exceed 100');
  if (!Number.isFinite(config.shell.tabsBorderRadius) || config.shell.tabsBorderRadius < 0) errors.push('shell.tabsBorderRadius must be nonnegative');
  if (!Number.isFinite(config.shell.tabsGap) || config.shell.tabsGap < 0) errors.push('shell.tabsGap must be nonnegative');
  if (typeof config.shell.projectPanelBackground !== 'string' || !config.shell.projectPanelBackground.trim()) errors.push('shell.projectPanelBackground must be a nonempty string');
  if (typeof config.shell.userName !== 'string' || !config.shell.userName.trim()) errors.push('shell.userName must be a nonempty string');
  if (typeof config.shell.userEmail !== 'string' || !config.shell.userEmail.trim()) errors.push('shell.userEmail must be a nonempty string');
  if (typeof config.shell.showTabs !== 'boolean') errors.push('shell.showTabs must be boolean');
  if (!config.theme?.token || !config.theme?.components) errors.push('theme.token and theme.components required');
  const registry = await json('modules/operations/execution/capability-model/capability-registry.json');
  if (!Array.isArray(registry.componentMappings) || !registry.componentMappings.length) errors.push('Capability registry must contain componentMappings');
  else {
    const componentIds = new Set();
    for (const mapping of registry.componentMappings) {
      if (typeof mapping.yeeComponent !== 'string' || !mapping.yeeComponent.trim() || componentIds.has(mapping.yeeComponent)) errors.push(`Duplicate/missing Yee component mapping: ${mapping.yeeComponent || 'missing'}`);
      componentIds.add(mapping.yeeComponent);
      if (!Array.isArray(mapping.ruleReferences) || !mapping.ruleReferences.length) errors.push(`Yee component mapping needs rule references: ${mapping.yeeComponent || 'missing'}`);
      if (!Array.isArray(mapping.runtime) || !mapping.runtime.length) errors.push(`Yee component mapping needs runtime mapping: ${mapping.yeeComponent || 'missing'}`);
      if (!['semantic-compatible', 'standard-query-list', 'semantic-guidance'].includes(mapping.support)) errors.push(`Unknown Yee component mapping support: ${mapping.yeeComponent || 'missing'}`);
      for (const path of mapping.ruleReferences ?? []) await exists(join(root, path));
    }
    const uploadMapping = registry.componentMappings.find(mapping => mapping.yeeComponent === 'YeeFileUpload');
    if (!uploadMapping?.runtime?.includes('Upload') || uploadMapping.runtime.includes('native file input')) errors.push('YeeFileUpload must map to the official Upload adapter, not native file input');
    if (!uploadMapping?.ruleReferences?.includes('modules/operations/execution/component-contract.md')) errors.push('YeeFileUpload mapping must reference the component contract');
  }
  const ids = new Set();
  for (const capability of registry.capabilities) {
    if (!capability.id || ids.has(capability.id)) errors.push(`Duplicate/missing capability id: ${capability.id}`);
    ids.add(capability.id);
    if (!['guidance', 'example', 'extension'].includes(capability.status)) errors.push(`Unknown capability status: ${capability.id}`);
    if (capability.status === 'example' && !capability.source) errors.push(`Example needs source: ${capability.id}`);
    for (const path of [capability.source, capability.reference].filter(Boolean)) await exists(join(root, path));
  }
  const recipes = await json('modules/operations/execution/recipes/recipe-registry.json');
  if (recipes.schemaVersion !== 1) errors.push('recipe registry must use schemaVersion 1');
  if (recipes.strategy !== 'composable-semantic-suggestions') errors.push('recipe registry must use composable semantic suggestions');
  if (recipes.rules?.selection !== 'prefer-compatible-recipes-before-custom-mode') errors.push('recipe registry must prefer compatible recipes before custom mode');
  if (!Array.isArray(recipes.recipes) || !recipes.recipes.length) errors.push('recipe registry must contain recipes');
  else {
    const recipeIds = new Set();
    const executableRecipeIds = new Set(['management-list', 'form-modal', 'detail-drawer', 'row-action-confirm', 'batch-tools', 'list-summary', 'file-transfer', 'async-options']);
    for (const recipe of recipes.recipes) {
      if (typeof recipe.id !== 'string' || !recipe.id.trim() || recipeIds.has(recipe.id)) errors.push(`Duplicate/missing recipe id: ${recipe.id || 'missing'}`);
      recipeIds.add(recipe.id);
      if (typeof recipe.label !== 'string' || !recipe.label.trim()) errors.push(`Recipe label required: ${recipe.id || 'missing'}`);
      if (!Array.isArray(recipe.families) || !recipe.families.length) errors.push(`Recipe families required: ${recipe.id || 'missing'}`);
      if (!Array.isArray(recipe.modes) || !recipe.modes.length) errors.push(`Recipe modes required: ${recipe.id || 'missing'}`);
      if (!['family-or-semantic', 'semantic', 'combination'].includes(recipe.match?.mode)) errors.push(`Recipe match mode invalid: ${recipe.id || 'missing'}`);
      if (recipe.match?.mode === 'combination') {
        if (!Array.isArray(recipe.match?.requires) || !recipe.match.requires.length) errors.push(`Recipe dependencies required: ${recipe.id || 'missing'}`);
      } else if (!Array.isArray(recipe.match?.signals) || !recipe.match.signals.length) {
        errors.push(`Recipe signals required: ${recipe.id || 'missing'}`);
      }
      if (!Array.isArray(recipe.capabilities) || !recipe.capabilities.length) errors.push(`Recipe capabilities required: ${recipe.id || 'missing'}`);
      if (executableRecipeIds.has(recipe.id)) {
        if (typeof recipe.execution?.executor !== 'string' || !recipe.execution.executor.trim()) errors.push(`Executable recipe needs execution.executor: ${recipe.id}`);
        if (typeof recipe.execution?.generator !== 'string' || !recipe.execution.generator.trim()) errors.push(`Executable recipe needs execution.generator: ${recipe.id}`);
        if (!Array.isArray(recipe.execution?.slots) || !recipe.execution.slots.length) errors.push(`Executable recipe needs execution.slots: ${recipe.id}`);
      }
    }
    for (const recipe of recipes.recipes) {
      for (const dependency of recipe.match?.requires ?? []) {
        if (!recipeIds.has(dependency)) errors.push(`Recipe dependency missing: ${recipe.id || 'missing'} -> ${dependency}`);
      }
    }
  }
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('Skill resources, local links, JSON, platform settings, Yee Boss adapter boundaries and capability references passed. UI behavior requires a preview build.');
} catch (error) { console.error(error.message); process.exitCode = 1; }
