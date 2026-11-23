import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOMAIN_PATH = 'modules/operations/domain.json';
const POLICY_PATH = 'modules/operations/execution/generation-policy.json';
const RECIPE_PATH = 'modules/operations/execution/recipes/recipe-registry.json';
const COMPONENT_REGISTRY_PATH = 'modules/operations/execution/capability-model/capability-registry.json';
const BOOTSTRAP_RESOURCES = [DOMAIN_PATH, POLICY_PATH, RECIPE_PATH, COMPONENT_REGISTRY_PATH];
const PREFIXES = ['$ops-console-v2', '$yee-boss-html-page-skill', '$ops-page-skill', '/ops:page'];
export const skillRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const resourceTextCache = new Map();

// Artifact phrases such as “新增一个查询列表” describe the page to generate,
// not a row-level create form. Remove them before matching business recipes.
export function stripArtifactCreationPhrase(rawRequest) {
  return String(rawRequest ?? '').replace(
    /(?:新增|新建|创建|生成)\s*(?:一个|一份|一张)?\s*[^。；;\n]{0,80}?(?:查询列表|列表|页面|查询)(?=[。；;\n]|$)/giu,
    '',
  ).trim();
}

async function readText(root, path) {
  const absolute = resolve(root, path);
  const cached = resourceTextCache.get(absolute);
  if (cached !== undefined) return cached;
  const content = await readFile(absolute, 'utf8');
  resourceTextCache.set(absolute, content);
  return content;
}

async function readJson(root, path) {
  return JSON.parse(await readText(root, path));
}

/** Read every resource selected by routing so generation cannot silently skip a matched rule. */
export async function loadRouteResources(route, root = skillRoot) {
  const plan = route?.resourcePlan || buildResourcePlan(route);
  const paths = [...new Set([...plan.bootstrap, ...plan.selected])];
  const entries = await Promise.all(paths.map(async path => [path, await readText(root, path)]));
  const documents = Object.fromEntries(entries);
  return { paths, documents, plan };
}

export function buildResourcePlan(route) {
  const declared = [...new Set([
    ...(route?.resources?.always || []),
    ...(route?.resources?.family || []),
    ...(route?.resources?.components || []),
    ...(route?.resources?.onDemand || []),
    ...(route?.resources?.generate || []),
  ])];
  const bootstrap = [...BOOTSTRAP_RESOURCES];
  const recipeIds = new Set(route?.route?.recipes?.map(recipe => recipe.id) || []);
  const explicitOnDemand = new Set(route?.resources?.onDemand || []);
  const keepSelected = path => {
    if (path.endsWith('/page-patterns/detail.md') || path.endsWith('/context-packs/detail.md')) {
      return recipeIds.has('detail-drawer') || route?.route?.family === 'detail' || explicitOnDemand.has(path);
    }
    if (path.endsWith('/page-patterns/form.md') || path.endsWith('/context-packs/form.md')) {
      return recipeIds.has('form-modal') || route?.route?.family === 'form' || explicitOnDemand.has(path);
    }
    if (path.endsWith('/page-patterns/module-page.md')) {
      return explicitOnDemand.has(path) || recipeIds.has('workspace-tab') || recipeIds.has('multi-module-workspace');
    }
    if (path.endsWith('/director-rules/02-page-composition.md') || path.endsWith('/director-rules/03-interaction-quality.md')) {
      return explicitOnDemand.has(path);
    }
    if (path.endsWith('/frontend.md')) return route?.mode === 'react';
    return true;
  };
  const selected = declared.filter(path => !bootstrap.includes(path) && keepSelected(path));
  const excluded = declared.filter(path => !bootstrap.includes(path) && !keepSelected(path));
  return {
    strategy: 'bootstrap-then-selected',
    bootstrap,
    selected,
    excluded,
  };
}

export function stripInvocation(rawRequest) {
  const source = String(rawRequest ?? '').trim();
  const token = source.match(/^\S+/)?.[0] || '';
  if (PREFIXES.includes(token)) return { explicit: true, request: source.slice(token.length).trim(), command: token };
  if (token.startsWith('/ops:') || token.startsWith('$ops-')) {
    return { explicit: true, request: source.slice(token.length).trim(), command: token, unknown: true };
  }
  return { explicit: false, request: source, command: null };
}

function scoreIntent(request, intent) {
  const matches = intent.signals.filter(signal => request.includes(signal));
  if (!matches.length) return null;
  const length = matches.reduce((total, signal) => total + signal.length, 0);
  return { matches, score: length * 100 + (intent.priority || 0), longest: Math.max(...matches.map(signal => signal.length)) };
}

function matchesRecipeSignal(request, signal) {
  // Do not treat the field label "创建时间" or "创建日期" as a request to create data.
  if (signal === '创建') return /创建(?!时间|日期)/u.test(request);
  if (['禁用', '启用', '删除', '下线', '作废'].includes(signal)) {
    return new RegExp(`(?<!批量)${signal}`, 'u').test(request);
  }
  return request.includes(signal);
}

function hasStructuredFieldList(request) {
  const source = String(request ?? '');
  if (/(?:字段|参数|属性|筛选项|查询项|数据项|表格字段|表格列|table值|table字段|columns|fields)\s*[:：]/i.test(source)) return true;
  return /[:：]\s*[^。！？\n]{1,32}(?:、|,)[^。！？\n]{1,96}/.test(source);
}

function componentIdsForRequest(request, family, secondary) {
  const ids = new Set();
  if (family === 'list') { ids.add('YeePage'); ids.add('YeeGrid'); }
  if (secondary.includes('form.modal')) ids.add('YeeModal');
  if (secondary.includes('detail.overlay') || secondary.includes('detail.route-binding')) ids.add('YeeDrawer');
  if (/上传|文件|导入|模板下载|结果下载|文件导出/i.test(request)) ids.add('YeeFileUpload');
  return [...ids];
}

export async function resolveOpsPageRoute(rawRequest, root = skillRoot) {
  const invocation = stripInvocation(rawRequest);
  const [domain, policy, recipeRegistry, componentRegistry] = await Promise.all([
    readJson(root, DOMAIN_PATH),
    readJson(root, POLICY_PATH),
    readJson(root, RECIPE_PATH),
    readJson(root, COMPONENT_REGISTRY_PATH),
  ]);
  const directorRules = policy.directorRules || {};
  if (!invocation.request) {
    return { status: 'clarify', explicit: invocation.explicit, command: invocation.command, question: '请补充要生成的运营后台页面需求。' };
  }
  if (invocation.unknown) {
    return { status: 'unknown-command', command: invocation.command, supportedCommands: PREFIXES, question: `不支持快捷命令 ${invocation.command}，请使用 ${PREFIXES.join(' 或 ')}。` };
  }

  const candidates = domain.intents
    .map(intent => ({ intent, match: scoreIntent(invocation.request, intent) }))
    .filter(item => item.match)
    .sort((left, right) => right.match.score - left.match.score || right.match.longest - left.match.longest);
  const selected = candidates[0]?.intent;
  const explicitReact = /(?:React|react)\s*(?:模式|源码|实现)|自定义 React|任意复杂能力/i.test(invocation.request);
  const complexSignals = /审批流程|工作台|数据看板|仪表盘|图表|风险分析|Tabs|标签页分析|多模块|自定义画布|拖拽编排|富文本编辑器|多页面流程|特殊动画|复杂联动|复杂组合|远程选项|真实接口|新标签页|独立页|独立地址|业务页签|关联用户|关联列表|权限列表|关联数据|处理记录|沟通记录|操作记录|审核记录|导入结果|失败明细|导入进度|校验失败|解析|保存草稿|离开确认|独立表单|步骤表单/i;
  const changeCreationPattern = /(?:新增|新建|创建)\s*(?:一个\s*)?changes?\b/i;
  const recipeRequest = stripArtifactCreationPhrase(invocation.request).replace(changeCreationPattern, '');
  // The spec runtime supports standard list actions and confirm dialogs, but a row action
  // that opens a custom form/modal needs React so its fields, validation and submit states
  // can be expressed without inventing a second runtime-specific component contract.
  const editDrawer = /修改配置|编辑配置|修改信息|编辑信息|编辑\s*(?:Drawer|抽屉)|修改\s*(?:Drawer|抽屉)|行操作\s*(?:编辑|修改)/i.test(invocation.request);
  const standaloneForm = /独立表单|步骤表单|保存草稿|离开确认|表单页面|表单页/i.test(recipeRequest);
  const customRowForm = editDrawer || /(?:列表|表格|行操作|列表操作)[\s\S]{0,160}(?:更换|修改|编辑|输入|填写)[\s\S]{0,160}(?:弹窗|Modal|输入框|校验|确认)|(?:更换|修改|编辑)[\s\S]{0,30}(?:手机号|手机号码)[\s\S]{0,60}(?:弹窗|输入|校验|确认)/i.test(invocation.request);
  const listLanguage = /查询|列表|管理|筛选|搜索|条件|表格|table值|表格字段|列|记录|清单|检索|过滤/i.test(invocation.request);
  const formTask = /新增|新建|创建|编辑|录入/i.test(recipeRequest);
  const listLike = listLanguage || (hasStructuredFieldList(invocation.request) && !formTask);
  const family = selected?.family || (listLike ? policy.routing.defaultFamily : 'custom');
  const familyPolicy = policy.families[family];
  const commonList = (selected?.family === 'list' || listLike)
    && !complexSignals.test(invocation.request)
    && !customRowForm;
  const mode = explicitReact || !commonList
    ? 'react' : 'ops-page-spec';
  const modePolicy = policy.modes?.[mode] || {};
  const baseRecipeMatches = recipeRegistry.recipes
    .map(recipe => {
      if (!recipe.modes.includes(mode)) return null;
      if (recipe.match?.mode === 'combination') return null;
      if (family === 'result' && recipe.id === 'detail-drawer') return null;
      if (recipe.id === 'form-modal' && (editDrawer || standaloneForm)) return null;
      const matches = (recipe.match?.signals || []).filter(signal => matchesRecipeSignal(recipeRequest, signal));
      const familyMatch = recipe.match?.mode === 'family-or-semantic' && listLike;
      if (!matches.length && !familyMatch) return null;
      return {
        id: recipe.id,
        label: recipe.label,
        capabilities: recipe.capabilities || [],
        presentation: recipe.presentation,
        matches: familyMatch ? ['页面族:list', ...matches] : matches,
        score: (familyMatch ? 100 : 0) + matches.reduce((total, signal) => total + signal.length, 0),
      };
    })
    .filter(Boolean);
  const baseRecipeIds = new Set(baseRecipeMatches.map(recipe => recipe.id));
  const recipeMatches = [
    ...baseRecipeMatches,
    ...recipeRegistry.recipes.map(recipe => {
      if (!recipe.modes.includes(mode) || recipe.match?.mode !== 'combination') return null;
      if (recipe.families?.length && !recipe.families.includes(family)) return null;
      const requires = recipe.match.requires || [];
      if (!requires.length || !requires.every(id => baseRecipeIds.has(id))) return null;
      const signalMatches = (recipe.match.signals || []).filter(signal => recipeRequest.includes(signal));
      const requiredLabels = requires.map(id => baseRecipeMatches.find(item => item.id === id)?.label || id);
      return {
        id: recipe.id,
        label: recipe.label,
        capabilities: recipe.capabilities || [],
        presentation: recipe.presentation,
        requires,
        matches: [`组合:${requiredLabels.join('+')}`, ...signalMatches],
        score: 1000 + requires.length * 10 + signalMatches.reduce((total, signal) => total + signal.length, 0),
      };
    }).filter(Boolean),
  ].sort((left, right) => right.score - left.score);
  const hasRecipe = id => recipeMatches.some(recipe => recipe.id === id);
  const secondary = [];
  if (family === 'list' && /详情|查看/.test(invocation.request)) secondary.push('detail.overlay');
  if (family === 'list' && (/(?:新增|新建|编辑|录入)/.test(recipeRequest) || matchesRecipeSignal(recipeRequest, '创建'))) secondary.push('form.modal');
  if (family === 'list' && editDrawer) secondary.push('detail.overlay');
  if (family === 'list' && /勾选|多选|批量/.test(invocation.request)) secondary.push('table.selection', 'table.batch-actions');
  if (family === 'list' && /上传|导入|模板下载|结果下载|文件导出/.test(invocation.request)) secondary.push('table.file-transfer');
  if (family === 'list' && /导出|下载/.test(invocation.request)) secondary.push('table.export');
  if (family === 'list' && /异步字典|异步选项|远程选项/.test(invocation.request)) secondary.push('form.async-options');
  if (family === 'list' && /脱敏|可展开|展开单元格/.test(invocation.request)) secondary.push('table.cell-presentation');
  if (family === 'list' && /独立详情|详情页|对象 ID|路由参数/.test(invocation.request)) secondary.push('detail.route-binding');
  if (family === 'custom') secondary.push('composition');
  const componentIds = componentIdsForRequest(invocation.request, family, secondary);
  const componentMappings = componentIds.map(id => componentRegistry.componentMappings?.find(mapping => mapping.yeeComponent === id)).filter(Boolean);
  const unique = values => [...new Set(values.filter(Boolean))];
  const resources = {
    always: policy.knowledgeLoading.always,
    family: [familyPolicy.contextPack, familyPolicy.pagePattern],
    components: componentMappings.flatMap(mapping => mapping.ruleReferences || []),
    onDemand: [],
    generate: modePolicy.resources || domain.adapter.resources.generate,
    review: modePolicy.review || domain.adapter.resources.review
  };
  // Basic list generation reads the contract as a global invariant. Detail
  // overlays additionally keep the contract in the component evidence bucket
  // because the overlay mapping is resolved independently of the list shell.
  // Modal and file-upload requests retain the historical always-resource entry.
  const componentSpecific = componentIds.includes('YeeDrawer');
  if (componentSpecific) {
    resources.components = unique([...(resources.components || []), 'modules/operations/execution/component-contract.md']);
    resources.always = resources.always.filter(path => path !== 'modules/operations/execution/component-contract.md');
  }
  const hasOverlay = secondary.some(capability => capability.endsWith('.overlay') || capability.endsWith('.modal'));
  const needsCompositionRules = hasOverlay || /模块|新标签页|弹窗|抽屉|Modal|Drawer|子[页标]签|Tabs|步骤|工作台|风险分析|组合/i.test(invocation.request);
  const needsInteractionRules = hasOverlay || family === 'form' || /审批|校验|验证|提交|保存|发布|下线|删除|禁用|异步|上传|导入|导出|批量|脱敏|展开|遮罩|关闭|恢复|重试|复杂|特殊|弹窗|抽屉|Modal|Drawer/i.test(invocation.request);
  if (/模块|新标签页/.test(invocation.request)) resources.onDemand.push(policy.onDemand.modulePage);
  if (hasRecipe('detail-tabs-related-data') || hasRecipe('standalone-form-page')) resources.onDemand.push(policy.onDemand.modulePage);
  if (hasRecipe('file-import-task') || hasRecipe('result-recovery')) {
    resources.onDemand.push(policy.families.result.contextPack, policy.families.result.pagePattern);
  }
  if (secondary.includes('detail.overlay') || secondary.includes('detail.route-binding')) {
    resources.onDemand.push(policy.onDemand.detailContext, policy.onDemand.detailPagePattern);
  }
  if (secondary.includes('form.modal')) {
    resources.onDemand.push(policy.onDemand.formContext, policy.onDemand.formPagePattern);
  }
  if (needsCompositionRules || family === 'custom') resources.onDemand.push(directorRules.composition || policy.onDemand.compositionRules);
  if (needsInteractionRules) resources.onDemand.push(directorRules.interaction || policy.onDemand.interactionRules);
  if (family === 'custom') resources.onDemand.push(policy.onDemand.capabilities);
  const loaded = new Set();
  // Keep the historical rule buckets stable for consumers and tests. Component
  // references are loaded as a separate evidence bucket, after on-demand rules,
  // so a shared director rule is not reclassified as a component resource.
  for (const key of ['always', 'family', 'onDemand', 'generate', 'components']) {
    resources[key] = unique(resources[key]).filter(path => {
      if (loaded.has(path)) return false;
      loaded.add(path);
      return true;
    });
  }
  resources.review = unique(resources.review).filter(path => !loaded.has(path));
  const resourcePlan = buildResourcePlan({ resources });
  return {
    status: 'routed',
    skillRoot: resolve(root),
    explicit: invocation.explicit,
    command: invocation.command,
    request: invocation.request,
    route: {
      intent: selected?.id || 'default-list',
      family,
      mode,
      modeReason: mode === 'ops-page-spec'
        ? '列表需求只包含查询、表格、分页及常见 Modal/Drawer，使用本地规格运行时'
        : explicitReact ? '用户明确要求 React 模式'
          : customRowForm ? '列表行操作包含自定义输入弹窗和校验，使用 React 的完整能力'
            : selected?.family !== 'list' ? '需求未命中常见列表意图，保留 React 的完整能力' : '需求包含规格模式未覆盖的复杂或自定义能力，使用 React',
      reason: selected ? `命中${selected.id}页面意图` : '未命中特殊意图，使用查询列表默认页面族',
      matches: candidates[0]?.match?.matches || [],
      recipes: recipeMatches.map(recipe => ({ id: recipe.id, label: recipe.label, matches: recipe.matches, ...(recipe.requires ? { requires: recipe.requires } : {}) })),
    },
    componentMappings: componentMappings.map(mapping => mapping.yeeComponent),
    mode,
    capabilities: unique([...(familyPolicy.capabilities || []), ...secondary, ...recipeMatches.flatMap(recipe => recipe.capabilities), ...(mode === 'ops-page-spec' ? ['ops-page-spec'] : ['react'])]),
    resources,
    resourcePlan,
    commands: Object.fromEntries(Object.entries(domain.adapter.execution).filter(([name]) => name.endsWith('Command'))),
    boundaries: {
      sourceOfTruth: mode === 'ops-page-spec' ? 'page-spec.json' : 'page implementation plus page-spec.json',
      generatedFilesAreDerived: mode === 'ops-page-spec',
      browserAutomation: false,
      validationRequired: mode === 'ops-page-spec' ? policy.validation.opsPageSpecRequired : policy.validation.required,
      visualAcceptance: 'human'
    },
    reuse: policy.reuse
  };
}
