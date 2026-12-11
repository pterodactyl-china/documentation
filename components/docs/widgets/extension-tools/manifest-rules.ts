/**
 * The checks the Panel runs on an extension.json, ported to run in the browser for the
 * ManifestChecker widget. Keep this file in step with the Panel (2.0-develop):
 *
 *   app/Services/Extensions/ExtensionManifest.php            constants (ID_REGEX, prefixes, ...)
 *   app/Services/Extensions/ExtensionManifestValidator.php   fromDirectory() and its helpers
 *   app/Services/Extensions/ExtensionRepository.php:64        directory must match the id
 *   app/Services/Extensions/ExtensionProviderLoader.php:117   provider found via autoload
 *   app/Services/Extensions/ExtensionCompatibility.php:121    requires.panel/sdk/php at enable
 *   app/Services/Extensions/ExtensionStylesheetInspector.php  builds need ui.prefix
 *   resources/scripts/extensions/registry.ts:562-583          screen path collisions at load
 *
 * The structure rules run through a small copy of the Laravel validator behaviour they rely on
 * (implicit rules, `sometimes`, wildcard expansion order, first-error reporting), with the
 * Panel's resources/lang/en/validation.php messages and Laravel's for the keys it lacks.
 *
 * Not ported: the Panel also refuses root prefixes that match the first segment of any core
 * route or an entry in public/, which only the Panel can list; it is noted in the result.
 */

import { VersionError, normalize, parseConstraints, satisfies } from './composer-semver';

// ---------------------------------------------------------------------------------------------
// ExtensionManifest.php constants
// ---------------------------------------------------------------------------------------------

/** ExtensionManifest.php:14 */
export const UI_ENTRY = 'dist/client.js';

/** ExtensionManifest.php:16-21 */
export const COMPONENT_NAMES = ['dashboard.serverCard', 'server.files.details', 'server.files.editor', 'server.files.manager'];

/** ExtensionManifest.php:24. PCRE `$` without the D modifier also matches before a final newline. */
export const ID_REGEX = '/^[a-z][a-z0-9-]{0,47}$/';

/** ExtensionManifest.php:27 */
export const ICON_REGEX = '/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/D';

/** ExtensionManifest.php:29 */
export const ICON_FILE_REGEX = '/^(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*\\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\\.(?:png|jpe?g|webp)$/D';

/** ExtensionManifest.php:30 */
export const RESERVED_IDS = ['pterodactyl', 'panel', 'core'];

/** ExtensionManifest.php:33 */
export const ROOT_PREFIX_REGEX = '/^[a-z][a-z0-9-]{0,47}$/';

/** ExtensionManifest.php:41-44 */
export const RESERVED_ROOT_PREFIXES = [
  'account', 'admin', 'api', 'assets', 'auth', 'daemon', 'extension-files', 'extensions',
  'favicons', 'locales', 'panel', 'sanctum', 'server', 'servers', 'storage', 'themes', 'up',
];

/** ExtensionManifest.php:47 */
export const UI_PREFIX_REGEX = '/^[a-z]{2,12}$/D';

/** ExtensionManifest.php:56-67 */
export const RESERVED_UI_PREFIXES = [
  'accent', 'active', 'after', 'animate', 'aria', 'aspect', 'autofill', 'backdrop', 'background',
  'before', 'blur', 'border', 'breakpoint', 'card', 'caution', 'chart', 'checked', 'color',
  'container', 'core', 'dark', 'data', 'default', 'destructive', 'disabled', 'drop', 'ease', 'editor',
  'empty', 'enabled', 'even', 'file', 'first', 'focus', 'font', 'foreground', 'group', 'has', 'hover',
  'in', 'inert', 'input', 'inset', 'invalid', 'landscape', 'last', 'layout', 'leading', 'lg', 'ltr',
  'marker', 'max', 'md', 'min', 'muted', 'noscript', 'not', 'nth', 'odd', 'only', 'open', 'optional',
  'panel', 'peer', 'perspective', 'placeholder', 'popover', 'portrait', 'primary', 'print', 'ptero',
  'radius', 'radix', 'required', 'ring', 'rtl', 'scrollbar', 'secondary', 'selection', 'shadow',
  'sidebar', 'sm', 'spacing', 'spinner', 'starting', 'state', 'success', 'sunken', 'supports', 'target',
  'terminal', 'text', 'theme', 'tracking', 'tw', 'valid', 'visited', 'warning', 'xl',
];

/** A PCRE literal such as '/^[a-z]+$/D' as a RegExp, keeping PCRE's meaning of a final `$`. */
export function pcre(literal: string): RegExp {
  const end = literal.lastIndexOf(literal[0]!);
  let body = literal.slice(1, end);
  const modifiers = literal.slice(end + 1);
  if (!modifiers.includes('D') && body.endsWith('$') && !body.endsWith('\\$')) {
    body = body.slice(0, -1) + '(?=\\n?$)';
  }
  return new RegExp(body, modifiers.includes('i') ? 'i' : '');
}

const isUsableUiPrefix = (prefix: string) => pcre(UI_PREFIX_REGEX).test(prefix) && !RESERVED_UI_PREFIXES.includes(prefix);

/** ExtensionManifest::defaultUiPrefix, line 138: initials, else letters, else letters + "ui". */
export function defaultUiPrefix(id: string): string {
  const words = id
    .split('-')
    .map((word) => [...word].filter((char) => char >= 'a' && char <= 'z').join(''))
    .filter((word) => word !== '');
  const letters = words.join('');
  const fallback = [...letters].slice(0, 10).join('') + 'ui';
  const initials = words.map((word) => word[0]).join('');
  return [initials.slice(0, 12), letters.slice(0, 12)].find(isUsableUiPrefix) ?? fallback;
}

// ---------------------------------------------------------------------------------------------
// PHP value helpers. json_decode($json, true) turns objects and lists into PHP arrays.
// ---------------------------------------------------------------------------------------------

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type PhpArray = Json[] | { [key: string]: Json };

const isArray = (value: unknown): value is PhpArray => typeof value === 'object' && value !== null;
const keysOf = (value: PhpArray) => Object.keys(value);
const count = (value: PhpArray) => keysOf(value).length;

/** array_is_list() */
const isList = (value: PhpArray) => Array.isArray(value) || keysOf(value).every((key, index) => key === String(index));

/** (string) $value */
function phpString(value: Json | undefined): string {
  if (value === true) return '1';
  if (value === false || value === null || value === undefined) return '';
  return String(value);
}

const phpTrim = (value: string) => value.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '');

/** is_numeric() */
function isNumeric(value: Json | undefined): boolean {
  if (typeof value === 'number') return Number.isFinite(value);
  return typeof value === 'string' && /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(value);
}

/** filter_var($value, FILTER_VALIDATE_INT) !== false */
function isInteger(value: Json | undefined): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isSafeInteger(value);
  return typeof value === 'string' && /^[ \t\r\n\v]*[+-]?(0|[1-9]\d*)[ \t\r\n\v]*$/.test(value) && Number.isSafeInteger(Number(value));
}

/** Arr::get / Arr::has on dot paths. */
function lookup(data: Json, path: string): { found: boolean; value: Json | undefined } {
  let current: Json | undefined = data;
  for (const segment of path.split('.')) {
    if (!isArray(current) || !Object.hasOwn(current, segment)) return { found: false, value: undefined };
    current = (current as Record<string, Json>)[segment];
  }
  return { found: true, value: current };
}
const get = (data: Json, path: string) => lookup(data, path).value ?? null;
const has = (data: Json, path: string) => lookup(data, path).found;

// ---------------------------------------------------------------------------------------------
// The Laravel validator, as far as ExtensionManifestValidator::validateManifestStructure needs it
// ---------------------------------------------------------------------------------------------

interface Rule {
  name: string;
  params: string[];
  /** Rule::in / Rule::notIn / regex keep their parameter whole. */
  pattern?: RegExp;
}

function rule(source: string): Rule {
  const colon = source.indexOf(':');
  if (colon === -1) return { name: source, params: [] };
  const name = source.slice(0, colon);
  const parameter = source.slice(colon + 1);
  if (name === 'regex') return { name, params: [parameter], pattern: pcre(parameter) };
  return { name, params: parameter.split(',') };
}

const inRule = (values: readonly string[]): Rule => ({ name: 'in', params: [...values] });
const notInRule = (values: readonly string[]): Rule => ({ name: 'not_in', params: [...values] });

export interface StructureRule {
  attribute: string;
  rules: Rule[];
  /** What the rule asks for, in plain words, for the checklist. */
  label: string;
  /** ExtensionManifestValidator.php line. */
  line: number;
}

const r = (attribute: string, rules: Array<string | Rule>, label: string, line: number): StructureRule => ({
  attribute,
  rules: rules.map((item) => (typeof item === 'string' ? rule(item) : item)),
  label,
  line,
});

const eggRules = (key: 'eggFeatures' | 'eggTags', line: number) => [
  r(`ui.screens.*.when.${key}`, ['sometimes', 'prohibited_unless:ui.screens.*.area,server', 'array:any,all'], '仅限服务器页面；包含 any 和/或 all 的对象', line),
  r(`ui.screens.*.when.${key}.*`, ['required', 'array', 'list', 'min:1', 'max:32'], '1 到 32 个值的列表', line + 1),
  r(`ui.screens.*.when.${key}.*.*`, ['required', 'string', 'max:100'], '最多 100 个字符的字符串', line + 2),
];

/** ExtensionManifestValidator.php:92-140, in the same order. */
export const STRUCTURE_RULES: StructureRule[] = [
  r('id', ['required', 'string'], '必填，字符串', 93),
  r('name', ['required', 'string'], '必填，字符串', 94),
  r('version', ['required', 'string', 'max:64'], '必填，最多 64 个字符的字符串', 95),
  r('description', ['nullable', 'string'], '字符串或 null', 96),
  r('author', ['nullable', 'string'], '字符串或 null', 97),
  r('provider', ['nullable', 'string'], '字符串或 null', 98),
  r('icon', ['nullable', 'string', 'max:255'], '最多 255 个字符的字符串，或 null', 107),
  r('autoload', ['sometimes', 'array'], '一个对象', 99),
  r('requires', ['sometimes', 'array:panel,sdk,php,extensions'], '仅包含 panel、sdk、php 和 extensions 的对象', 100),
  r('requires.panel', ['sometimes', 'string', 'max:255'], '最多 255 个字符的字符串', 101),
  r('requires.sdk', ['required_with:ui.components', 'string', 'max:255'], '最多 255 个字符的字符串，与 ui.components 一起必填', 102),
  r('requires.php', ['sometimes', 'string', 'max:255'], '最多 255 个字符的字符串', 103),
  r('requires.extensions', ['sometimes', 'array', 'max:64'], '最多 64 个条目的对象', 104),
  r('requires.extensions.*', ['required', 'string', 'max:255'], '每个约束都是最多 255 个字符的字符串', 105),
  r('ui', ['sometimes', 'array'], '一个对象', 106),
  r('ui.entry', ['required_with:ui', 'string'], '与 ui 一起必填，字符串', 107),
  r('ui.mode', ['sometimes', 'string'], '字符串', 108),
  r('ui.prefix', ['sometimes', 'filled', 'string', `regex:${UI_PREFIX_REGEX}`, notInRule(RESERVED_UI_PREFIXES)], '2 到 12 个小写字母，且不是保留名称', 109),
  r('ui.components', ['sometimes', 'array', 'list', 'max:64'], '最多 64 个名称的列表', 110),
  r('ui.components.*', ['required', 'string', 'distinct:strict', inRule(COMPONENT_NAMES)], '受支持的组件名称，每个只能出现一次', 111),
  r('ui.screens', ['sometimes', 'array', 'list', 'max:64'], '最多 64 个页面的列表', 112),
  r('ui.screens.*', ['required', 'array:id,area,path,nav,permission,parent,when'], '仅包含 id、area、path、nav、permission、parent 和 when 的对象', 113),
  r('ui.screens.*.id', ['required', 'string', 'max:48', 'regex:/^[a-z][a-z0-9-]*$/', 'distinct:strict'], '必填；小写字母、数字和连字符，以字母开头；且唯一', 114),
  r('ui.screens.*.area', ['required', 'string', 'in:account,server,admin'], '必填；account、server 或 admin', 115),
  r('ui.screens.*.path', ['required', 'string', 'max:255', 'regex:~^[a-z][a-z0-9-]*(?:/(?:[a-z][a-z0-9-]*|\\$[a-zA-Z][a-zA-Z0-9_]*))*/?$~'], '必填；第一段为静态段，其后为静态段或 $命名段', 116),
  r('ui.screens.*.parent', ['sometimes', 'string', 'prohibited_unless:ui.screens.*.area,admin', 'in:admin.node,admin.server,admin.egg,admin.user'], '仅限管理端页面；admin.node、admin.server、admin.egg 或 admin.user', 117),
  r('ui.screens.*.nav', ['sometimes', 'array:label,exact,params,order,group,badge,icon', 'required_array_keys:label'], '包含 label 的对象，且只能包含 label、exact、params、order、group、badge 和 icon', 118),
  r('ui.screens.*.nav.label', ['required_with:ui.screens.*.nav', 'string', 'max:100'], '最多 100 个字符的字符串', 119),
  r('ui.screens.*.nav.exact', ['sometimes', 'boolean:strict'], 'true 或 false', 120),
  r('ui.screens.*.nav.params', ['sometimes', 'array'], '一个对象', 121),
  r('ui.screens.*.nav.params.*', ['required', 'string', 'max:255'], '最多 255 个字符的非空字符串', 122),
  r('ui.screens.*.nav.order', ['sometimes', 'integer', 'between:-10000,10000'], '-10000 到 10000 之间的整数', 123),
  r('ui.screens.*.nav.group', ['sometimes', 'string', 'max:100'], '最多 100 个字符的字符串', 124),
  r('ui.screens.*.nav.badge', ['sometimes', 'string', 'max:32'], '最多 32 个字符的字符串', 125),
  r('ui.screens.*.nav.icon', ['sometimes', 'string', 'max:64', `regex:${ICON_REGEX}`], 'lucide 图标名称，例如 life-buoy', 126),
  r('ui.screens.*.when', ['sometimes', 'array:eggFeatures,eggTags,match,runtime'], '仅包含 eggFeatures、eggTags、match 和 runtime 的对象', 127),
  ...eggRules('eggFeatures', 128),
  ...eggRules('eggTags', 131),
  r('ui.screens.*.when.match', ['sometimes', 'string', 'in:all,any'], 'all 或 any', 134),
  r('ui.screens.*.when.runtime', ['sometimes', 'boolean:strict'], 'true 或 false', 135),
  r('ui.screens.*.permission', ['sometimes', 'prohibited_unless:ui.screens.*.area,server', 'array', 'list'], '仅限服务器页面；列表', 136),
  r('ui.screens.*.permission.*', ['required', 'string', 'max:100'], '最多 100 个字符的字符串', 137),
  r('routes', ['sometimes', 'array:root'], '仅包含 root 的对象', 138),
  r('routes.root', ['sometimes', 'array', 'list', 'max:8'], '最多 8 个前缀的列表', 139),
  r('routes.root.*', ['required', 'string', 'distinct:strict', `regex:${ROOT_PREFIX_REGEX}`], '小写 slug，每个只能出现一次', 140),
];

/** ExtensionManifestValidator.php:141-167 */
const CUSTOM_MESSAGES: Record<string, string> = {
  'id.required': 'manifest 字段 "id" 为必填项，且必须是字符串。',
  'id.string': 'manifest 字段 "id" 为必填项，且必须是字符串。',
  'name.required': 'manifest 字段 "name" 为必填项，且必须是字符串。',
  'name.string': 'manifest 字段 "name" 为必填项，且必须是字符串。',
  'version.required': 'manifest 字段 "version" 为必填项，且必须是字符串。',
  'version.string': 'manifest 字段 "version" 为必填项，且必须是字符串。',
  'version.max': 'manifest 字段 "version" 不能超过 64 个字符。',
  'provider.string': 'manifest "provider" 必须是类名字符串。',
  'icon.string': 'manifest "icon" 必须是 lucide 图标名称或图片路径字符串。',
  'icon.max': 'manifest "icon" 不能超过 255 个字符。',
  'autoload.array': 'manifest "autoload" 必须把 "Vendor\\\\Prefix\\\\" 映射到源码目录。',
  'ui.array': 'manifest "ui" 必须是带有 "entry" 路径的对象。',
  'ui.entry.required_with': 'manifest "ui" 必须是带有 "entry" 路径的对象。',
  'ui.entry.string': 'manifest "ui" 必须是带有 "entry" 路径的对象。',
  'ui.mode.string': 'manifest "ui.mode" 必须是字符串。',
  'ui.prefix.filled': `manifest "ui.prefix" 必须匹配 ${UI_PREFIX_REGEX}。`,
  'ui.prefix.string': `manifest "ui.prefix" 必须匹配 ${UI_PREFIX_REGEX}。`,
  'ui.prefix.regex': `manifest "ui.prefix" 必须匹配 ${UI_PREFIX_REGEX}。`,
  'ui.prefix.not_in': 'manifest "ui.prefix" 是 Tailwind 变体、主题命名空间或 Panel 名称，不能用作前缀。',
  'requires.sdk.required_with': '组件替换必须声明 "requires.sdk" 版本约束。',
  'ui.components.*.in': 'manifest "ui.components" 必须包含受支持的组件名称。',
  'ui.screens.*.permission.prohibited_unless': '页面 "permission" 仅在服务器页面上受支持。',
  'ui.screens.*.nav.icon.regex': '导航 "icon" 必须是 lucide 图标名称，例如 "life-buoy"。',
  'ui.screens.*.when.eggFeatures.prohibited_unless': '页面的 "when" egg 规则仅在服务器页面上受支持。',
  'ui.screens.*.when.eggTags.prohibited_unless': '页面的 "when" egg 规则仅在服务器页面上受支持。',
  'routes.array': 'manifest "routes" 必须是带有 "root" 列表的对象。',
  'routes.root.*.regex': `manifest "routes.root" 前缀必须匹配 ${ROOT_PREFIX_REGEX}。`,
  'routes.root.*.distinct': 'manifest "routes.root" 前缀必须唯一。',
};

/** resources/lang/en/validation.php, falling back to Laravel's own lines for list, prohibited_unless and required_array_keys. */
const LINES: Record<string, string | Record<'numeric' | 'string' | 'array', string>> = {
  array: ':attribute 必须是一个数组。',
  between: {
    numeric: ':attribute 必须介于 :min 和 :max 之间。',
    string: ':attribute 必须介于 :min 和 :max 个字符之间。',
    array: ':attribute 必须包含 :min 到 :max 个项目。',
  },
  boolean: ':attribute 字段必须为 true 或 false。',
  distinct: ':attribute 字段存在重复值。',
  filled: ':attribute 字段为必填项。',
  in: '所选的 :attribute 无效。',
  integer: ':attribute 必须是一个整数。',
  list: ':attribute 字段必须是一个列表。',
  max: {
    numeric: ':attribute 不能大于 :max。',
    string: ':attribute 不能超过 :max 个字符。',
    array: ':attribute 不能多于 :max 个项目。',
  },
  min: {
    numeric: ':attribute 不能小于 :min。',
    string: ':attribute 至少为 :min 个字符。',
    array: ':attribute 至少包含 :min 个项目。',
  },
  not_in: '所选的 :attribute 无效。',
  prohibited_unless: '当 :other 为 :values 时，:attribute 字段被禁止。',
  regex: ':attribute 格式无效。',
  required: ':attribute 字段为必填项。',
  required_array_keys: ':attribute 字段必须包含以下条目：:values。',
  required_with: '当 :values 存在时，:attribute 字段为必填项。',
  string: ':attribute 必须是一个字符串。',
};

const IMPLICIT = new Set(['required', 'required_with', 'filled']);
const SIZE_RULES = new Set(['max', 'min', 'between']);
const DEPENDENT = new Set(['required_with', 'prohibited_unless']);

/**
 * Concrete attributes for a wildcard pattern, in the order ValidationData::initializeAndGatherData
 * yields them: nothing unless the path before the first `*` exists, every key of each `*`, and
 * literal segments after a `*` whether or not they exist (data_set fills them in).
 */
function expandWildcard(data: Json, pattern: string): string[] {
  const leading = pattern.split('*')[0]!.replace(/\.$/, '');
  if (leading && !has(data, leading)) return [];

  const out: string[] = [];
  const walk = (segments: string[], value: Json | undefined, prefix: string) => {
    if (segments.length === 0) {
      out.push(prefix);
      return;
    }
    const [segment, ...rest] = segments as [string, ...string[]];
    const join = (key: string) => (prefix ? `${prefix}.${key}` : key);
    if (segment === '*') {
      if (isArray(value)) for (const key of keysOf(value)) walk(rest, (value as Record<string, Json>)[key], join(key));
      return;
    }
    const child = isArray(value) && Object.hasOwn(value, segment) ? (value as Record<string, Json>)[segment] : undefined;
    walk(rest, child, join(segment));
  };
  walk(pattern.split('.'), data, '');
  return out;
}

/** Str::snake, then underscores to spaces, as getDisplayableAttribute does for explicit attributes. */
function displayable(attribute: string, implicit: Set<string>): string {
  if (implicit.has(attribute)) return attribute;
  const snake = /^[a-z0-9_.]*$/.test(attribute) ? attribute : attribute.replace(/(.)(?=[A-Z])/g, '$1_').toLowerCase();
  return snake.replace(/_/g, ' ');
}

export interface StructureFailure {
  attribute: string;
  pattern: string;
  rule: string;
  message: string;
}

export interface StructureOutcome {
  /** Every failure, in the order Laravel adds them. The first is what the Panel reports. */
  failures: StructureFailure[];
  /** Concrete attributes per rule pattern. */
  attributes: Map<string, string[]>;
}

/** ExtensionManifestValidator::validateManifestStructure, lines 88-173. */
export function validateStructure(data: Json): StructureOutcome {
  // ValidationRuleParser::explodeRules keeps explicit attributes in place and appends each
  // wildcard's concrete attributes after them, so those are validated last.
  const explicit: Array<[string, StructureRule]> = [];
  const expanded: Array<[string, StructureRule]> = [];
  const implicit = new Set<string>();
  const attributes = new Map<string, string[]>();
  for (const structure of STRUCTURE_RULES) {
    if (structure.attribute.includes('*')) {
      const concrete = expandWildcard(data, structure.attribute);
      attributes.set(structure.attribute, concrete);
      for (const attribute of concrete) {
        implicit.add(attribute);
        expanded.push([attribute, structure]);
      }
    } else {
      attributes.set(structure.attribute, [structure.attribute]);
      explicit.push([structure.attribute, structure]);
    }
  }

  const failures: StructureFailure[] = [];

  const required = (value: Json | undefined) => {
    if (value === null || value === undefined) return false;
    if (typeof value === 'string' && phpTrim(value) === '') return false;
    if (isArray(value) && count(value) < 1) return false;
    return true;
  };

  for (const [attribute, structure] of [...explicit, ...expanded]) {
    const value = get(data, attribute);
    const ruleNames = structure.rules.map((item) => item.name);
    const hasNumeric = ruleNames.includes('integer');
    const failed = new Set<string>();

    // Validator::getExplicitKeys + replaceAsterisksInParameters for dependent rules.
    const wildcardKeys = (() => {
      const regex = new RegExp('^' + structure.attribute.split('.').map((part) => (part === '*' ? '([^.]*)' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('\\.') + '$');
      return regex.exec(attribute)?.slice(1) ?? [];
    })();
    const resolve = (parameter: string) => {
      let index = 0;
      return parameter.replace(/\*/g, () => wildcardKeys[index++] ?? '*');
    };

    const size = (subject: Json | undefined) => {
      if (hasNumeric && isNumeric(subject)) return Number(phpTrim(String(subject)));
      if (isArray(subject)) return count(subject);
      return [...phpString(subject)].length;
    };
    const sizeType = hasNumeric ? 'numeric' : ruleNames.includes('array') || ruleNames.includes('list') ? 'array' : 'string';

    for (const item of structure.rules) {
      if (item.name === 'sometimes' || item.name === 'nullable') continue;
      const params = DEPENDENT.has(item.name) ? item.params.map(resolve) : item.params;

      // Validator::isValidatable
      const isImplicit = IMPLICIT.has(item.name);
      const present = typeof value === 'string' && phpTrim(value) === '' ? isImplicit : has(data, attribute) || isImplicit;
      const optional = !ruleNames.includes('sometimes') || has(data, attribute);
      const nullable = isImplicit || !ruleNames.includes('nullable') || value !== null || !has(data, attribute);
      if (!(present && optional && nullable)) continue;

      let ok: boolean;
      switch (item.name) {
        case 'required':
          ok = required(value);
          break;
        case 'required_with':
          ok = params.every((other) => !required(get(data, other))) ? true : required(value);
          break;
        case 'filled':
          ok = has(data, attribute) ? required(value) : true;
          break;
        case 'string':
          ok = typeof value === 'string';
          break;
        case 'array':
          ok = isArray(value) && (params.length === 0 || keysOf(value).every((key) => params.includes(key)));
          break;
        case 'list':
          ok = isArray(value) && isList(value);
          break;
        case 'max':
          ok = size(value) <= Number(params[0]);
          break;
        case 'min':
          ok = size(value) >= Number(params[0]);
          break;
        case 'between':
          ok = size(value) >= Number(params[0]) && size(value) <= Number(params[1]);
          break;
        case 'integer':
          ok = isInteger(value);
          break;
        case 'boolean':
          ok = value === true || value === false;
          break;
        case 'in':
          ok = !isArray(value) && params.includes(phpString(value));
          break;
        case 'not_in':
          ok = !(!isArray(value) && params.includes(phpString(value)));
          break;
        case 'regex':
          ok = (typeof value === 'string' || isNumeric(value)) && item.pattern!.test(phpString(value));
          break;
        case 'distinct': {
          const siblings = (attributes.get(structure.attribute) ?? []).filter((other) => other !== attribute);
          const same = (other: Json | undefined) =>
            isArray(value) || isArray(other) ? JSON.stringify(other) === JSON.stringify(value) : other === value;
          ok = !siblings.some((other) => {
            const sibling = lookup(data, other);
            return sibling.found && !isArray(sibling.value) && same(sibling.value);
          });
          break;
        }
        case 'prohibited_unless': {
          const [otherPath, ...allowed] = params as [string, ...string[]];
          const other = get(data, otherPath);
          const matches =
            typeof other === 'boolean'
              ? allowed.some((candidate) => (candidate === 'true') === other && (candidate === 'true' || candidate === 'false'))
              : other === null
                ? allowed.includes('null')
                : allowed.includes(phpString(other));
          ok = matches ? true : !required(value);
          break;
        }
        case 'required_array_keys':
          ok = isArray(value) && params.every((key) => Object.hasOwn(value, key));
          break;
        default:
          ok = true;
      }

      if (!ok) {
        failed.add(item.name);
        failures.push({ attribute, pattern: structure.attribute, rule: item.name, message: message(attribute, item.name, params, sizeType) });
      }

      // Validator::shouldStopValidating: a failed implicit rule ends this attribute.
      if (ruleNames.some((name) => IMPLICIT.has(name)) && [...failed].some((name) => IMPLICIT.has(name))) break;
    }
  }

  function message(attribute: string, ruleName: string, params: string[], sizeType: 'numeric' | 'string' | 'array'): string {
    // FormatsMessages::getFromLocalArray: custom keys may hold `*`, matching one segment.
    for (const [key, text] of Object.entries(CUSTOM_MESSAGES)) {
      const regex = new RegExp('^' + key.split('*').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^.]*') + '$');
      if (regex.test(`${attribute}.${ruleName}`)) return text;
    }
    const line = LINES[ruleName] ?? ':attribute 无效。';
    let text = typeof line === 'string' ? line : line[SIZE_RULES.has(ruleName) ? sizeType : 'string'];
    text = text.replace(':attribute', displayable(attribute, implicit));
    switch (ruleName) {
      case 'max':
        return text.replace(':max', params[0]!);
      case 'min':
        return text.replace(':min', params[0]!);
      case 'between':
        return text.replace(':min', params[0]!).replace(':max', params[1]!);
      case 'required_with':
        return text.replace(':values', params.map((other) => displayable(other, implicit)).join(' / '));
      case 'prohibited_unless':
        return text.replace(':other', displayable(params[0]!, implicit)).replace(':values', params.slice(1).join(', '));
      case 'required_array_keys':
        return text.replace(':values', params.join(', '));
      default:
        return text;
    }
  }

  return { failures, attributes };
}

// ---------------------------------------------------------------------------------------------
// The full check: structure, then the rest of fromDirectory(), then discovery and later checks
// ---------------------------------------------------------------------------------------------

export type Stage = 'read' | 'discover' | 'enable' | 'build' | 'browser';
export type Status = 'pass' | 'fail' | 'warn' | 'skip';

export interface CheckResult {
  key: string;
  /** Which part of the Panel runs the check. */
  stage: Stage;
  /** A heading the checklist groups rows under. */
  group: string;
  label: string;
  path: string;
  status: Status;
  /** The Panel's message for this failure or warning. */
  message?: string;
  /** A short note on what the check cannot see from here. */
  note?: string;
  source: string;
}

export interface ManifestReport {
  results: CheckResult[];
  /** What the Panel reports when it reads the manifest (install, enable, discovery), if anything. */
  rejection?: CheckResult;
  /** The id the checks used, when there is one. */
  id?: string;
}

export interface CheckOptions {
  directory: string;
  installed: { panel: string; sdk: string; php: string };
}

const V = 'ExtensionManifestValidator.php';

/** Core paths per area and resource tab, as buildRouteTree passes them to prepareExtensions (routeTree.ts:1162-1175). */
const CORE_PATHS: Record<string, string[]> = {
  account: ['api', 'ssh', 'activity'],
  server: ['files', 'databases', 'schedules', 'users', 'backups', 'network', 'startup', 'settings', 'activity'],
  admin: ['activity', 'settings', 'users', 'locations', 'nodes', 'servers', 'databases', 'mounts', 'eggs', 'tags', 'extensions', 'api'],
  'admin.node': ['settings', 'configuration', 'allocation', 'servers'],
  'admin.server': ['details', 'build', 'startup', 'database', 'mounts', 'manage', 'delete'],
  'admin.egg': ['tags', 'variables', 'script'],
  'admin.user': [],
};

export function checkManifest(source: string, options: CheckOptions): ManifestReport {
  const results: CheckResult[] = [];
  const add = (result: CheckResult) => results.push(result);

  // ExtensionManifestValidator.php:23-27
  let data: Json;
  try {
    data = JSON.parse(source) as Json;
  } catch {
    const result: CheckResult = {
      key: 'json',
      stage: 'read',
      group: '文件',
      label: '可解析为 JSON',
      path: 'extension.json',
      status: 'fail',
      message: `extensions/${options.directory}/extension.json 不是有效的 JSON。`,
      source: `${V}:23-27`,
    };
    return { results: [result], rejection: result };
  }

  // ExtensionManifestValidator.php:90
  if (!isArray(data)) {
    const result: CheckResult = {
      key: 'object',
      stage: 'read',
      group: '文件',
      label: '是 JSON 对象',
      path: 'extension.json',
      status: 'fail',
      message: '扩展 manifest 必须是 JSON 对象。',
      source: `${V}:90`,
    };
    return { results: [result], rejection: result };
  }

  // Structure (Laravel validator)
  const structure = validateStructure(data);
  const firstStructureFailure = structure.failures[0];
  for (const item of STRUCTURE_RULES) {
    const concrete = structure.attributes.get(item.attribute) ?? [];
    const failure = structure.failures.find((candidate) => candidate.pattern === item.attribute);
    const applies = concrete.some((attribute) => has(data, attribute));
    add({
      key: `structure:${item.attribute}`,
      stage: 'read',
      group: '结构',
      label: item.label,
      path: failure?.attribute ?? item.attribute,
      status: failure ? 'fail' : applies ? 'pass' : 'skip',
      message: failure?.message,
      source: `${V}:${item.line}`,
    });
  }

  const value = (path: string) => get(data, path);
  const str = (path: string) => (typeof value(path) === 'string' ? (value(path) as string) : undefined);
  const id = str('id');
  const requires = isArray(value('requires')) ? (value('requires') as Record<string, Json>) : {};

  // Versions: ExtensionManifestValidator.php:31-41. Composer messages are wrapped.
  const versionRow = (key: string, path: string, label: string, run: () => void) => {
    let status: Status = 'pass';
    let message: string | undefined;
    try {
      run();
    } catch (error) {
      status = 'fail';
      message = '扩展版本或要求无效：' + (error instanceof VersionError ? error.message : String(error));
    }
    add({ key, stage: 'read', group: '版本', label, path, status, message, source: `${V}:31-41` });
  };
  if (str('version') !== undefined) {
    versionRow('version', 'version', '可解析为 Composer 版本', () => normalize(str('version')!));
  }
  for (const runtime of ['panel', 'sdk', 'php'] as const) {
    const constraint = requires[runtime];
    if (typeof constraint === 'string') {
      versionRow(`requires.${runtime}`, `requires.${runtime}`, '可解析为 Composer 约束', () => parseConstraints(constraint));
    }
  }
  const dependencies = isArray(requires.extensions) ? (requires.extensions as Record<string, Json>) : {};
  for (const [dependency, constraint] of Object.entries(dependencies)) {
    if (typeof constraint === 'string') {
      versionRow(`requires.extensions.${dependency}`, `requires.extensions.${dependency}`, '可解析为 Composer 约束', () => parseConstraints(constraint));
    }
  }

  // ExtensionManifestValidator.php:43-45
  for (const dependency of Object.keys(dependencies)) {
    const ok = pcre(ID_REGEX).test(dependency) && dependency !== id;
    add({
      key: `dependency:${dependency}`,
      stage: 'read',
      group: '版本',
      label: '指定了有效的扩展 id，且不是自身',
      path: `requires.extensions.${dependency}`,
      status: ok ? 'pass' : 'fail',
      message: ok ? undefined : '扩展依赖必须是有效的标识符，且不能是该扩展自身。',
      source: `${V}:43-45`,
    });
  }

  // Screens: ExtensionManifestValidator.php:47-60 and validateScreenCondition, 181-189
  const screens = Array.isArray(value('ui.screens')) ? (value('ui.screens') as Json[]) : [];
  screens.forEach((screen, index) => {
    if (!isArray(screen) || Array.isArray(screen)) return;
    const base = `ui.screens.${index}`;
    const path = screen.path;
    if (typeof path !== 'string') return;
    const parameters = path.split('/').filter((segment) => segment.startsWith('$'));

    let paramMessage: string | undefined;
    if (parameters.includes('$id')) paramMessage = 'id 路径参数由 Panel 保留。';
    else if (new Set(parameters).size !== parameters.length) paramMessage = '页面路径参数必须唯一。';
    add({
      key: `screen:${index}:params`,
      stage: 'read',
      group: '页面',
      label: '路径参数唯一，且不包含 $id',
      path: `${base}.path`,
      status: paramMessage ? 'fail' : parameters.length ? 'pass' : 'skip',
      message: paramMessage,
      source: `${V}:48-50`,
    });

    if (screen.nav !== undefined && screen.nav !== null) {
      const names = parameters.map((parameter) => parameter.slice(1));
      const nav = screen.nav;
      const defaults = isArray(nav) && isArray((nav as Record<string, Json>).params) ? Object.keys((nav as Record<string, Json>).params as PhpArray) : [];
      const ok = names.every((name) => defaults.includes(name)) && defaults.every((name) => names.includes(name));
      add({
        key: `screen:${index}:nav-params`,
        stage: 'read',
        group: '页面',
        label: 'nav.params 恰好提供路径参数',
        path: `${base}.nav.params`,
        status: ok ? (names.length || defaults.length ? 'pass' : 'skip') : 'fail',
        message: ok ? undefined : '导航参数必须恰好提供页面的路径参数。',
        source: `${V}:51-55`,
      });
    }

    if (screen.when !== undefined && screen.when !== null && isArray(screen.when)) {
      const when = screen.when as Record<string, Json>;
      const rules = (['eggFeatures', 'eggTags'] as const).filter((name) => Object.hasOwn(when, name));
      let conditionMessage: string | undefined;
      if (rules.length === 0 && when.runtime !== true) conditionMessage = '页面的 "when" 必须声明 egg 规则或 "runtime": true。';
      else if (when.match !== undefined && when.match !== null && rules.length < 2)
        conditionMessage = '页面的 "when.match" 会组合 "eggFeatures" 与 "eggTags"，且要求两者都存在。';
      else {
        const emptyRule = rules.find((name) => isArray(when[name]) && count(when[name] as PhpArray) === 0);
        if (emptyRule) conditionMessage = `页面的 "when.${emptyRule}" 必须列出 "any" 或 "all" 值。`;
      }
      add({
        key: `screen:${index}:when`,
        stage: 'read',
        group: '页面',
        label: 'when 限定了一些条件',
        path: `${base}.when`,
        status: conditionMessage ? 'fail' : 'pass',
        message: conditionMessage,
        source: `${V}:181-189`,
      });
    }
  });

  // Root prefixes: ExtensionManifestValidator.php:200-216 (static list only)
  const roots = Array.isArray(value('routes.root')) ? (value('routes.root') as Json[]) : [];
  roots.forEach((prefix, index) => {
    if (typeof prefix !== 'string') return;
    const reserved = RESERVED_ROOT_PREFIXES.includes(prefix);
    add({
      key: `root:${index}`,
      stage: 'read',
      group: '路由',
      label: '不是 Panel 使用的前缀',
      path: `routes.root.${index}`,
      status: reserved ? 'fail' : 'pass',
      message: reserved ? `根路径前缀 "/${prefix}" 由 Panel 保留。` : undefined,
      note: reserved ? undefined : 'Panel 还会拒绝任何核心路由的第一段以及 public/ 中的任何内容。',
      source: `${V}:200-216`,
    });
  });

  // Identity: ExtensionManifestValidator.php:64-67
  if (id !== undefined) {
    const matchesRegex = pcre(ID_REGEX).test(id);
    add({
      key: 'id:regex',
      stage: 'read',
      group: '标识',
      label: `匹配 ${ID_REGEX}`,
      path: 'id',
      status: matchesRegex ? 'pass' : 'fail',
      message: matchesRegex ? undefined : `扩展 id "${id}" 必须匹配 ${ID_REGEX}。`,
      source: `${V}:64-65`,
    });
    const reserved = RESERVED_IDS.includes(id);
    add({
      key: 'id:reserved',
      stage: 'read',
      group: '标识',
      label: '不是 pterodactyl、panel 或 core',
      path: 'id',
      status: reserved ? 'fail' : 'pass',
      message: reserved ? `扩展 id "${id}" 是保留名称。` : undefined,
      source: `${V}:67`,
    });
  }

  // Autoload: normalizeAutoload, ExtensionManifestValidator.php:223-235
  const autoload = value('autoload');
  const autoloadPrefixes: string[] = [];
  if (isArray(autoload)) {
    for (const [prefix, directory] of Object.entries(autoload)) {
      // json_decode turns decimal integer keys into ints, which is_string() rejects.
      const prefixIsString = !/^(0|-?[1-9]\d*)$/.test(prefix);
      const mapOk = prefixIsString && typeof directory === 'string' && prefix.endsWith('\\');
      add({
        key: `autoload:${prefix}:map`,
        stage: 'read',
        group: '自动加载',
        label: '把以 \\ 结尾的命名空间前缀映射到目录',
        path: `autoload."${prefix}"`,
        status: mapOk ? 'pass' : 'fail',
        message: mapOk ? undefined : 'manifest "autoload" 必须把 "Vendor\\\\Prefix\\\\" 映射到源码目录。',
        source: `${V}:227`,
      });
      if (typeof directory === 'string') {
        const relative = !directory.startsWith('/') && !directory.includes('..');
        add({
          key: `autoload:${prefix}:relative`,
          stage: 'read',
          group: '自动加载',
          label: '目录是包内的相对路径',
          path: `autoload."${prefix}"`,
          status: relative ? 'pass' : 'fail',
          message: relative ? undefined : 'manifest "autoload" 的目录必须是包内的相对路径。',
          source: `${V}:229`,
        });
      }
      if (mapOk) autoloadPrefixes.push(prefix);
    }
  }

  // UI: normalizeUi, ExtensionManifestValidator.php:241-256
  const ui = value('ui');
  const hasUi = ui !== null && ui !== undefined;
  if (isArray(ui)) {
    const entry = (ui as Record<string, Json>).entry;
    if (typeof entry === 'string') {
      const normalized = entry.replace(/\\/g, '/');
      const relative = !normalized.startsWith('/') && !normalized.includes('..');
      add({
        key: 'ui:entry:relative',
        stage: 'read',
        group: '前端',
        label: '入口是包内的相对路径',
        path: 'ui.entry',
        status: relative ? 'pass' : 'fail',
        message: relative ? undefined : 'manifest "ui.entry" 必须是包内的相对路径。',
        source: `${V}:247-248`,
      });
      const exact = normalized === UI_ENTRY;
      add({
        key: 'ui:entry:exact',
        stage: 'read',
        group: '前端',
        label: `入口是 ${UI_ENTRY}`,
        path: 'ui.entry',
        status: exact ? 'pass' : 'fail',
        message: exact ? undefined : `manifest "ui.entry" 必须是 "${UI_ENTRY}"。`,
        source: `${V}:250`,
      });
    } else if (count(ui) === 0) {
      // An empty "ui" passes the validator, then $ui['entry'] is read anyway.
      add({
        key: 'ui:entry:missing',
        stage: 'read',
        group: '前端',
        label: '包含入口',
        path: 'ui.entry',
        status: 'fail',
        message: 'Undefined array key "entry"',
        note: '这是 PHP 警告，而不是 manifest 错误，因此命令会失败而不显示通常的错误消息。',
        source: `${V}:247`,
      });
    }
    const mode = (ui as Record<string, Json>).mode ?? 'native';
    if (typeof mode === 'string') {
      const native = mode === 'native';
      add({
        key: 'ui:mode',
        stage: 'read',
        group: '前端',
        label: '模式为 native',
        path: 'ui.mode',
        status: native ? 'pass' : 'fail',
        message: native ? undefined : `不支持的 ui.mode "${mode}" —— 此 Panel 仅支持：native。`,
        source: `${V}:252-253`,
      });
    }
  }

  // ExtensionManifestValidator.php:72-73
  const provider = value('provider');
  if (typeof provider === 'string') {
    add({
      key: 'provider',
      stage: 'read',
      group: '后端',
      label: 'Provider 不是空字符串',
      path: 'provider',
      status: provider === '' ? 'fail' : 'pass',
      message: provider === '' ? 'manifest "provider" 必须是类名字符串。' : undefined,
      source: `${V}:72-73`,
    });
  }

  // ExtensionManifestValidator.php:80-81
  const icon = value('icon');
  if (typeof icon === 'string' && icon.length <= 255) {
    const name = pcre(ICON_REGEX).test(icon);
    const file = pcre(ICON_FILE_REGEX).test(icon);
    add({
      key: 'icon',
      stage: 'read',
      group: '标识',
      label: name ? '图标是 lucide 图标名称' : '图标是 lucide 图标名称或包内的图片',
      path: 'icon',
      status: name || file ? 'pass' : 'fail',
      message:
        name || file
          ? undefined
          : 'manifest "icon" 必须是 lucide 图标名称（例如 "life-buoy"），或是包内 .png、.jpg 或 .webp 图片的相对路径。',
      note: file
        ? '图片必须存在、为 PNG、JPEG 或 WebP 格式、每边不超过 2048 px 且大小不超过 512 KB，并且位于包内。p:extension:doctor 会检查该文件；不运行它时，扩展列表会显示首字母。'
        : undefined,
      source: `${V}:80-81`,
    });
  }

  // ExtensionRepository.php:64-66
  if (id !== undefined) {
    const matches = id === options.directory;
    add({
      key: 'directory',
      stage: 'discover',
      group: '标识',
      label: '与目录名一致',
      path: 'id',
      status: matches ? 'pass' : 'fail',
      message: matches ? undefined : `扩展目录 "${options.directory}" 必须与其 manifest 的 id "${id}" 一致。`,
      source: 'ExtensionRepository.php:64-66',
    });
  }

  // ExtensionProviderLoader.php:117-118. Composer's vendor/autoload.php may also provide it.
  if (typeof provider === 'string' && provider !== '') {
    const found = autoloadPrefixes.some((prefix) => provider.startsWith(prefix));
    add({
      key: 'provider:autoload',
      stage: 'enable',
      group: '后端',
      label: 'Provider 类位于某个自动加载前缀之下',
      path: 'provider',
      status: found ? 'pass' : 'warn',
      message: found ? undefined : `未通过 manifest 的自动加载映射找到 Provider 类 ${provider}。`,
      note: found ? undefined : '除非随包附带的 vendor/autoload.php 定义了该类，否则加载扩展时会以此消息失败。',
      source: 'ExtensionProviderLoader.php:117-118',
    });
  }

  // ExtensionCompatibility::runtimeFailureReason, line 121
  for (const runtime of ['panel', 'sdk', 'php'] as const) {
    const constraint = requires[runtime];
    if (typeof constraint !== 'string' || id === undefined) continue;
    const installed = options.installed[runtime];
    let status: Status;
    let message: string | undefined;
    let note: string | undefined;
    try {
      status = satisfies(installed, constraint) ? 'pass' : 'fail';
      if (status === 'fail') message = `扩展 "${id}" 要求 ${runtime} ${constraint}；已安装版本为 ${installed}。`;
    } catch (error) {
      status = 'skip';
      note = error instanceof VersionError ? error.message : String(error);
    }
    add({
      key: `compat:${runtime}`,
      stage: 'enable',
      group: '兼容性',
      label: `接受已安装的 ${runtime === 'php' ? 'PHP' : runtime === 'sdk' ? 'SDK' : 'Panel'} 版本（${installed}）`,
      path: `requires.${runtime}`,
      status,
      message,
      note,
      source: 'ExtensionCompatibility.php:121-135',
    });
  }

  // ExtensionStylesheetInspector::conflictReason, lines 48-53
  if (hasUi && id !== undefined) {
    const prefix = value('ui.prefix');
    const declared = typeof prefix === 'string' && prefix !== '';
    const suggested = defaultUiPrefix(id);
    add({
      key: 'prefix:build',
      stage: 'build',
      group: '前端',
      label: '声明其构建使用的 Tailwind 前缀',
      path: 'ui.prefix',
      status: declared ? 'pass' : 'warn',
      message: declared
        ? undefined
        : `扩展 "${id}" 在 dist/{file} 中带有 Tailwind 工具类（{classes}），但没有声明 Tailwind 前缀 —— 请在 extension.json 的 "ui" 中添加 "prefix": "${suggested}"，使用 \`prefix(${suggested})\` 构建 Tailwind，把它的类写成 \`${suggested}:flex\`（参见 SDK README 的 "Styling" 一节），然后重新构建。`,
      note: declared ? undefined : '安装、启用、doctor 和打包都会拒绝 CSS 中带有 Tailwind 工具类或主题变量却没有前缀的构建。',
      source: 'ExtensionStylesheetInspector.php:48-53',
    });
  }

  // registry.ts prepareExtensions, lines 562-583: the browser refuses screens that collide.
  if (id !== undefined) {
    const claimed = new Map<string, number>();
    screens.forEach((screen, index) => {
      if (!isArray(screen) || Array.isArray(screen)) return;
      const { path, area, parent } = screen as Record<string, Json>;
      if (typeof path !== 'string' || typeof area !== 'string' || !(area in CORE_PATHS)) return;
      const normalized = path.replace(/\/+$/, '');
      const first = normalized.split('/')[0]!;
      const scope = typeof parent === 'string' ? parent : area;
      let failure: string | undefined;
      if ((CORE_PATHS[scope] ?? []).includes(first)) {
        failure = `页面 "${normalized}" 与 ${area} 中的核心路径冲突`;
      } else {
        const key = `${scope}:${normalized.replace(/\$[a-zA-Z][a-zA-Z0-9_]*/g, '$param')}`;
        if (claimed.has(key)) failure = `页面 "${normalized}" 与扩展 "${id}" 冲突`;
        else claimed.set(key, index);
      }
      add({
        key: `browser:${index}`,
        stage: 'browser',
        group: '页面',
        label: '路径在其区域内未被占用',
        path: `ui.screens.${index}.path`,
        status: failure ? 'fail' : 'pass',
        message: failure,
        note: failure ? 'Panel 会安装它，但浏览器不会加载该扩展。' : undefined,
        source: 'registry.ts:573-583',
      });
    });
  }

  // The order fromDirectory() runs in decides what the Panel reports.
  const order = [
    'structure',
    'version',
    'requires',
    'dependency',
    'screen',
    'root',
    'id',
    'autoload',
    'ui',
    'provider',
    'icon',
    'directory',
  ];
  let rejection: CheckResult | undefined;
  if (firstStructureFailure) {
    rejection = results.find((result) => result.key === `structure:${firstStructureFailure.pattern}`);
    if (rejection) rejection = { ...rejection, path: firstStructureFailure.attribute, message: firstStructureFailure.message };
  } else {
    for (const prefix of order.slice(1)) {
      rejection = results.find(
        (result) =>
          (result.stage === 'read' || result.stage === 'discover') &&
          result.status === 'fail' &&
          (result.key === prefix || result.key.startsWith(prefix + ':') || result.key.startsWith(prefix + '.'))
      );
      if (rejection) break;
    }
  }

  return { results, rejection, id };
}
