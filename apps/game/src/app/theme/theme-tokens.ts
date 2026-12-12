/**
 * The theme contract of the design bible (`docs/design-bible/README.md`, machine form in
 * `docs/design-bible/tokens.yaml -> theme_contract`) as the app consumes it: a universe's
 * `tokens.yaml` is checked against the contract, its optional `controls` block is merged over
 * the engine defaults, and the result becomes the CSS custom properties the stylesheet reads.
 * Pure functions, no Angular and no Node: the build script (`scripts/build-themes.ts`) and the
 * `ThemeService` share them, and the tests drive them directly.
 */

export type BaseRole =
  | 'background'
  | 'surface'
  | 'surface_raised'
  | 'text'
  | 'text_muted'
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'border';
export type FeedbackRole =
  'positive' | 'negative' | 'neutral' | 'info' | 'success' | 'warning' | 'error';
export type Threshold = 'full' | 'low' | 'critical';
export type CheckDegree = 'critical' | 'success' | 'partial' | 'failure' | 'fumble';
export type ClueState = 'glimpsed' | 'available' | 'resolved';
export type ScaleKey = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';

export interface ThemeControls {
  hotspot: {
    shape: 'ring' | 'pin' | 'label';
    diameter: number;
    stroke: number;
    glimpsed: 'dashed' | 'faded';
    /** What marks a clue on the painting (05): a ring with a glyph, a magnifying glass, a scanner's reticle. */
    mark: 'glyph' | 'lens' | 'scan';
  };
  map_node: { width: number; border: number };
  resource_bar: {
    style: 'continuous' | 'segmented';
    height: number;
    segment_px: number;
    gap_px: number;
  };
  /** `face`: the time as text only, or with a watch dial whose hands move with game time. */
  clock: { thresholds_min: { low: number; critical: number }; low: string; critical: string; face: 'text' | 'dial' | 'ring' };
  button: { height: number; big: number; small: number; danger: 'outline' | 'filled' };
  focus_ring: { width: number; offset: number; color: string };
  placeholder: { frame: 'dashed' | 'solid'; show_file_name: boolean };
  portrait_frame: 'none' | 'line' | 'double' | 'ornament';
  location_frame: 'none' | 'line' | 'inset';
  /**
   * The picture of a clue as an object of the world (05): its frame and how a found one is
   * fastened. Colours are a hex value or a colour role.
   */
  clue: {
    frame: 'plain' | 'print' | 'card' | 'screen';
    fastener: 'none' | 'pin' | 'tape' | 'clip';
    edge: string;
    fastener_color: string;
    tilt_deg: number;
  };
  /**
   * The log as an object of the world (05): `panel` is the plain list; `paper` lays it on its own
   * sheet with its own ink. Colours are a hex value or a colour role (`surface`, `text_muted`).
   */
  log: {
    surface: 'panel' | 'paper';
    lines: 'none' | 'ruled' | 'scan';
    face: 'mono' | 'body' | 'display';
    slant: 'upright' | 'italic';
    tilt_deg: number;
    paper: string;
    ink: string;
    ink_muted: string;
    mark: string;
  };
}

/** A universe skin as the app loads it: `themes/<universe>.json`, written by the build step. */
export interface Theme {
  id: string;
  /** `color.modes` of the universe; the first one sets the browser's `color-scheme`. */
  modes: string[];
  color: {
    base: Record<BaseRole, string>;
    semantic: Record<FeedbackRole, string> & {
      health: Record<Threshold, string>;
      mental?: Record<Threshold, string>;
      check: Record<CheckDegree, string>;
      clue: Record<ClueState, string>;
    };
  };
  typography: {
    display: string;
    body: string;
    mono: string;
    scale: Record<ScaleKey, number>;
    line_height: number;
    min_body: number;
    weights: { body: number; strong: number; display: number };
    display_transform?: string;
    display_tracking_em?: number;
    numbers?: string;
    /** `@fontsource` package names (`typography.sources`, else derived from the faces). */
    sources: string[];
  };
  radius: { sm: number; md: number; lg: number };
  elevation: { levels: number; shadow?: string; raised_top_edge?: string };
  spacing: {
    unit: number;
    scale: number[];
    panel_padding: number;
    screen_padding: number;
    column_gap: number;
  };
  motion: { durations_ms: { fast: number; normal: number; slow: number }; easing: string };
  controls: ThemeControls;
  /** Stylesheets to link for the universe's faces, relative to the app base; filled by the build step. */
  fonts: string[];
}

/** The engine half of the bible (`docs/design-bible/tokens.yaml`), as far as the theme needs it. */
export interface EngineTokens {
  theme_contract: Record<string, string[] | string>;
  controls_defaults: ThemeControls;
  spacing: Theme['spacing'];
  motion: Theme['motion'];
}

export interface BuildResult {
  theme?: Theme;
  /** Contract violations: the build fails on any of these. */
  errors: string[];
  /** Keys the contract does not know or values it does not accept; reported, the default stays. */
  warnings: string[];
}

type Dict = Record<string, unknown>;

/** Contract groups a universe may leave out although the contract lists their keys (README: "mental ... when the universe has a mental resource, else omitted"). */
const OPTIONAL_GROUPS = new Set(['color.semantic.mental']);
/** Groups the CSS never reads; they are checked for presence and left out of the theme. */
const UNUSED_GROUPS = new Set(['icons', 'audio', 'color.illustration']);
const HEX = /^#[0-9a-f]{6}$/i;
const BASE_ROLES: BaseRole[] = [
  'background',
  'surface',
  'surface_raised',
  'text',
  'text_muted',
  'primary',
  'secondary',
  'accent',
  'border',
];
const CONTROL_ENUMS: Record<string, readonly string[]> = {
  'hotspot.shape': ['ring', 'pin', 'label'],
  'hotspot.glimpsed': ['dashed', 'faded'],
  'hotspot.mark': ['glyph', 'lens', 'scan'],
  'resource_bar.style': ['continuous', 'segmented'],
  'button.danger': ['outline', 'filled'],
  'placeholder.frame': ['dashed', 'solid'],
  portrait_frame: ['none', 'line', 'double', 'ornament'],
  location_frame: ['none', 'line', 'inset'],
  'clock.face': ['text', 'dial', 'ring'],
  'clue.frame': ['plain', 'print', 'card', 'screen'],
  'clue.fastener': ['none', 'pin', 'tape', 'clip'],
  'log.surface': ['panel', 'paper'],
  'log.lines': ['none', 'ruled', 'scan'],
  'log.face': ['mono', 'body', 'display'],
  'log.slant': ['upright', 'italic'],
};
/** Sub-keys a universe may add beside the engine defaults. */
const CONTROL_EXTRAS: Record<string, readonly string[]> = {
  resource_bar: ['segment_px', 'gap_px'],
};
const SEGMENT_DEFAULTS = { segment_px: 8, gap_px: 2 };

function isDict(x: unknown): x is Dict {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function at(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (isDict(o) ? o[k] : undefined), obj);
}

/** Checks a universe `tokens.yaml` against the contract and merges it over the engine defaults. */
export function buildTheme(id: string, engine: EngineTokens, universe: unknown): BuildResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isDict(universe)) return { errors: [`${id}: tokens.yaml is not a mapping`], warnings };

  for (const [group, keys] of Object.entries(engine.theme_contract)) {
    if (!Array.isArray(keys)) continue; // 'optional' blocks: controls, typography.sources, audio.layers, audio.ambience
    const block = at(universe, group);
    if (block === undefined) {
      if (!OPTIONAL_GROUPS.has(group)) errors.push(`${id}: missing ${group} (${keys.join(', ')})`);
      continue;
    }
    if (!isDict(block)) {
      errors.push(`${id}: ${group} must be a mapping with ${keys.join(', ')}`);
      continue;
    }
    for (const key of keys) {
      if (block[key] === undefined) errors.push(`${id}: missing ${group}.${key}`);
      else if (
        group.startsWith('color.') &&
        !UNUSED_GROUPS.has(group) &&
        !HEX.test(String(block[key]))
      ) {
        errors.push(
          `${id}: ${group}.${key} must be a hex colour like #15181B, got ${JSON.stringify(block[key])}`,
        );
      }
    }
  }
  const scale = at(universe, 'typography.scale');
  for (const key of ['xs', 'sm', 'md', 'lg', 'xl', 'xxl'] as const) {
    if (isDict(scale) && typeof scale[key] !== 'number')
      errors.push(`${id}: typography.scale.${key} must be a number in px`);
  }
  for (const key of ['sm', 'md', 'lg'] as const) {
    const radius = at(universe, 'radius');
    if (isDict(radius) && radius[key] !== undefined && typeof radius[key] !== 'number')
      errors.push(`${id}: radius.${key} must be a number in px`);
  }
  if (errors.length > 0) return { errors, warnings };

  const color = universe['color'] as Dict;
  const semantic = color['semantic'] as Dict;
  const typography = universe['typography'] as Dict;
  const base = Object.fromEntries(
    BASE_ROLES.map((r) => [r, (color['base'] as Dict)[r] as string]),
  ) as Record<BaseRole, string>;
  const modes = Array.isArray(color['modes']) ? (color['modes'] as unknown[]).map(String) : [];
  const weights = isDict(typography['weights']) ? typography['weights'] : {};

  const theme: Theme = {
    id,
    modes,
    color: {
      base,
      semantic: {
        ...(pick(semantic, [
          'positive',
          'negative',
          'neutral',
          'info',
          'success',
          'warning',
          'error',
        ]) as Record<FeedbackRole, string>),
        health: pick(semantic['health'] as Dict, ['full', 'low', 'critical']) as Record<
          Threshold,
          string
        >,
        ...(semantic['mental'] !== undefined
          ? {
              mental: pick(semantic['mental'] as Dict, ['full', 'low', 'critical']) as Record<
                Threshold,
                string
              >,
            }
          : {}),
        check: pick(semantic['check'] as Dict, [
          'critical',
          'success',
          'partial',
          'failure',
          'fumble',
        ]) as Record<CheckDegree, string>,
        clue: pick(semantic['clue'] as Dict, ['glimpsed', 'available', 'resolved']) as Record<
          ClueState,
          string
        >,
      },
    },
    typography: {
      display: String(typography['display']),
      body: String(typography['body']),
      mono: String(typography['mono']),
      scale: scale as Record<ScaleKey, number>,
      line_height: Number(typography['line_height']),
      min_body: Number(typography['min_body']),
      weights: {
        body: numberOr(weights['body'], 400),
        strong: numberOr(weights['strong'], 600),
        display: numberOr(weights['display'], numberOr(weights['strong'], 600)),
      },
      ...(typeof typography['display_transform'] === 'string'
        ? { display_transform: typography['display_transform'] }
        : {}),
      ...(typeof typography['display_tracking_em'] === 'number'
        ? { display_tracking_em: typography['display_tracking_em'] }
        : {}),
      ...(typeof typography['numbers'] === 'string' ? { numbers: typography['numbers'] } : {}),
      sources: fontSources(id, typography, warnings),
    },
    radius: { ...{ sm: 0, md: 0, lg: 0 }, ...(universe['radius'] as Theme['radius']) },
    elevation: elevationOf(universe['elevation'] as Dict),
    spacing: engine.spacing,
    motion: engine.motion,
    controls: mergeControls(id, engine.controls_defaults, universe['controls'], warnings),
    fonts: [],
  };
  return { theme, errors, warnings };
}

function pick(obj: Dict, keys: readonly string[]): Dict {
  return Object.fromEntries(keys.map((k) => [k, obj[k]]));
}

function numberOr(x: unknown, fallback: number): number {
  return typeof x === 'number' ? x : fallback;
}

function elevationOf(e: Dict): Theme['elevation'] {
  const out: Theme['elevation'] = { levels: numberOr(e['levels'], 3) };
  if (typeof e['shadow'] === 'string' && e['shadow'] !== 'none') out.shadow = e['shadow'];
  if (typeof e['raised_top_edge'] === 'string' && HEX.test(e['raised_top_edge']))
    out.raised_top_edge = e['raised_top_edge'];
  return out;
}

/**
 * `typography.sources` as a list of `@fontsource` packages. Without a list (the key is missing,
 * or says only `fontsource`), the first family of each face names the package, as fontsource
 * does: `'Libre Caslon Text'` -> `@fontsource/libre-caslon-text`.
 */
function fontSources(id: string, typography: Dict, warnings: string[]): string[] {
  const listed = typography['sources'];
  if (Array.isArray(listed)) return [...new Set(listed.map(String))];
  const derived = [
    ...new Set(
      ['display', 'body', 'mono']
        .map((slot) => firstFamily(String(typography[slot])))
        .filter((f) => f !== undefined),
    ),
  ].map((family) => `@fontsource/${family.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
  warnings.push(
    `${id}: typography.sources is not a list of @fontsource packages; derived ${derived.join(', ')} from the faces`,
  );
  return derived;
}

/** The first family of a CSS `font-family` list, unquoted; undefined for generic families alone. */
export function firstFamily(stack: string): string | undefined {
  const first = stack
    .split(',')[0]
    ?.trim()
    .replace(/^['"]|['"]$/g, '');
  if (
    !first ||
    /^(serif|sans-serif|monospace|system-ui|ui-monospace|cursive|fantasy|inherit)$/i.test(first)
  )
    return undefined;
  return first;
}

function mergeControls(
  id: string,
  defaults: ThemeControls,
  given: unknown,
  warnings: string[],
): ThemeControls {
  const merged = structuredClone(defaults) as unknown as Dict;
  merged['resource_bar'] = { ...SEGMENT_DEFAULTS, ...(merged['resource_bar'] as Dict) };
  if (given === undefined) return merged as unknown as ThemeControls;
  if (!isDict(given)) {
    warnings.push(`${id}: controls must be a mapping; engine defaults kept`);
    return merged as unknown as ThemeControls;
  }
  const unknownKeys: string[] = [];
  for (const [key, value] of Object.entries(given)) {
    const current = merged[key];
    if (current === undefined) {
      unknownKeys.push(key);
      continue;
    }
    if (!isDict(current)) {
      // scalar control: portrait_frame, location_frame
      if (acceptEnum(id, key, value, warnings)) merged[key] = value;
      continue;
    }
    if (!isDict(value)) {
      warnings.push(`${id}: controls.${key} must be a mapping; engine default kept`);
      continue;
    }
    for (const [sub, v] of Object.entries(value)) {
      if (current[sub] === undefined && !(CONTROL_EXTRAS[key] ?? []).includes(sub)) {
        unknownKeys.push(`${key}.${sub}`);
        continue;
      }
      if (isDict(current[sub]) && isDict(v)) current[sub] = { ...(current[sub] as Dict), ...v };
      else if (acceptEnum(id, `${key}.${sub}`, v, warnings)) current[sub] = v;
    }
  }
  if (unknownKeys.length > 0)
    warnings.push(
      `${id}: controls keys outside the contract (05) ignored: ${unknownKeys.join(', ')}`,
    );
  return merged as unknown as ThemeControls;
}

function acceptEnum(id: string, path: string, value: unknown, warnings: string[]): boolean {
  const allowed = CONTROL_ENUMS[path];
  if (allowed && !allowed.includes(String(value))) {
    warnings.push(
      `${id}: controls.${path} = ${JSON.stringify(value)} is not a theme value (${allowed.join(' | ')}); engine default kept`,
    );
    return false;
  }
  return true;
}

/** A colour a control names: a hex value as it is, else a colour role. */
export function colorValue(value: string): string {
  return HEX.test(value) ? value : roleVar(value);
}

/** `primary` -> `var(--color-primary)`, `health.low` -> `var(--color-health-low)`. */
export function roleVar(role: string): string {
  return `var(--color-${role.replace(/[._]/g, '-')})`;
}

/** The CSS custom properties a theme sets on the document root. */
export function themeVariables(theme: Theme): Record<string, string> {
  const v: Record<string, string> = {};
  const px = (n: number) => `${n}px`;
  /** Sizes in rem so the whole UI follows the root font size (the UI scale, 05); hairlines stay px. */
  const rem = (n: number) => `${n / 16}rem`;
  for (const role of BASE_ROLES) v[`--color-${role.replace('_', '-')}`] = theme.color.base[role];
  const s = theme.color.semantic;
  for (const role of [
    'positive',
    'negative',
    'neutral',
    'info',
    'success',
    'warning',
    'error',
  ] as const)
    v[`--color-${role}`] = s[role];
  for (const group of ['health', 'mental', 'check', 'clue'] as const) {
    const values = s[group];
    if (!values) continue;
    for (const [state, hex] of Object.entries(values)) v[`--color-${group}-${state}`] = hex;
  }
  if (theme.modes[0] === 'dark' || theme.modes[0] === 'light') v['--color-scheme'] = theme.modes[0];

  const t = theme.typography;
  v['--font-display'] = t.display;
  v['--font-body'] = t.body;
  v['--font-mono'] = t.mono;
  for (const [key, size] of Object.entries(t.scale)) v[`--text-${key}`] = rem(size);
  v['--line-height'] = String(t.line_height);
  v['--weight-body'] = String(t.weights.body);
  v['--weight-strong'] = String(t.weights.strong);
  v['--weight-display'] = String(t.weights.display);
  v['--display-transform'] = t.display_transform ?? 'none';
  v['--display-tracking'] =
    t.display_tracking_em !== undefined ? `${t.display_tracking_em}em` : '0';
  v['--numeric'] = t.numbers === 'tabular' ? 'tabular-nums' : 'normal';

  for (const [key, r] of Object.entries(theme.radius)) v[`--radius-${key}`] = px(r);
  v['--surface-raised-edge'] = theme.elevation.raised_top_edge ?? 'transparent';
  v['--shadow-raised'] = theme.elevation.shadow ?? 'none';

  theme.spacing.scale.forEach((n, i) => (v[`--space-${i + 1}`] = rem(n)));
  v['--panel-padding'] = rem(theme.spacing.panel_padding);
  v['--screen-padding'] = rem(theme.spacing.screen_padding);
  v['--column-gap'] = rem(theme.spacing.column_gap);
  for (const [key, ms] of Object.entries(theme.motion.durations_ms))
    v[`--motion-${key}`] = `${ms}ms`;
  v['--motion-easing'] = theme.motion.easing;

  const c = theme.controls;
  v['--bar-height'] = rem(c.resource_bar.height);
  v['--bar-segment'] = rem(c.resource_bar.segment_px);
  v['--bar-gap'] = px(c.resource_bar.gap_px);
  v['--button-height'] = rem(c.button.height);
  v['--button-height-big'] = rem(c.button.big);
  v['--button-height-small'] = rem(c.button.small);
  v['--hotspot-diameter'] = rem(c.hotspot.diameter);
  v['--hotspot-stroke'] = px(c.hotspot.stroke);
  v['--map-node-width'] = rem(c.map_node.width);
  v['--map-node-border'] = px(c.map_node.border);
  v['--focus-ring-width'] = px(c.focus_ring.width);
  v['--focus-ring-offset'] = px(c.focus_ring.offset);
  v['--focus-ring-color'] = roleVar(c.focus_ring.color);
  v['--clock-low-color'] = roleVar(c.clock.low);
  v['--clock-critical-color'] = roleVar(c.clock.critical);
  // A theme file written before the log control existed has no `log`: the plain list stays.
  if (c.log) {
    v['--log-paper'] = colorValue(c.log.paper);
    v['--log-ink'] = colorValue(c.log.ink);
    v['--log-ink-muted'] = colorValue(c.log.ink_muted);
    v['--log-mark'] = colorValue(c.log.mark);
    v['--log-face'] = `var(--font-${c.log.face})`;
    v['--log-slant'] = c.log.slant === 'italic' ? 'italic' : 'normal';
    v['--log-tilt'] = `${c.log.tilt_deg}deg`;
  }
  if (c.clue) {
    v['--clue-edge'] = colorValue(c.clue.edge);
    v['--clue-fastener'] = colorValue(c.clue.fastener_color);
    v['--clue-tilt'] = `${c.clue.tilt_deg}deg`;
  }
  return v;
}

/** The `data-*` attributes on the document root for the controls whose look is a choice, not a number. */
export function themeAttributes(theme: Theme): Record<string, string> {
  const c = theme.controls;
  return {
    'data-theme': theme.id,
    'data-danger': c.button.danger,
    'data-bar-style': c.resource_bar.style,
    'data-hotspot-shape': c.hotspot.shape,
    'data-hotspot-glimpsed': c.hotspot.glimpsed,
    'data-hotspot-mark': c.hotspot.mark ?? 'glyph',
    'data-placeholder-frame': c.placeholder.frame,
    'data-placeholder-name': String(c.placeholder.show_file_name),
    'data-portrait-frame': c.portrait_frame,
    'data-location-frame': c.location_frame,
    'data-log-surface': c.log?.surface ?? 'panel',
    'data-log-lines': c.log?.lines ?? 'none',
    'data-clue-frame': c.clue?.frame ?? 'plain',
    'data-clue-fastener': c.clue?.fastener ?? 'none',
  };
}
