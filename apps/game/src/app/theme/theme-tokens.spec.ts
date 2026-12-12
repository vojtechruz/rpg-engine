import { blend, contrastFailures, contrastRatio } from './contrast';
import { buildTheme, firstFamily, roleVar, themeAttributes, themeVariables, type EngineTokens } from './theme-tokens';

const engine: EngineTokens = {
  theme_contract: {
    'color.base': ['background', 'surface', 'surface_raised', 'text', 'text_muted', 'primary', 'secondary', 'accent', 'border'],
    'color.semantic': ['positive', 'negative', 'neutral', 'info', 'success', 'warning', 'error'],
    'color.semantic.health': ['full', 'low', 'critical'],
    'color.semantic.mental': ['full', 'low', 'critical'],
    'color.semantic.check': ['critical', 'success', 'partial', 'failure', 'fumble'],
    'color.semantic.clue': ['glimpsed', 'available', 'resolved'],
    'color.illustration': ['max_saturation', 'value_range', 'allowed_accents'],
    typography: ['display', 'body', 'mono', 'scale', 'line_height', 'min_body'],
    radius: ['sm', 'md', 'lg'],
    elevation: ['levels'],
    icons: ['families'],
    audio: ['mood'],
    'typography.sources': 'optional',
    controls: 'optional',
  },
  controls_defaults: {
    hotspot: { shape: 'ring', diameter: 44, stroke: 2, glimpsed: 'dashed', mark: 'glyph' },
    map_node: { width: 180, border: 2 },
    resource_bar: { style: 'continuous', height: 8, segment_px: 8, gap_px: 2 },
    clock: { thresholds_min: { low: 60, critical: 30 }, low: 'warning', critical: 'error', face: 'text' },
    button: { height: 36, big: 48, small: 26, danger: 'outline' },
    focus_ring: { width: 2, offset: 2, color: 'primary' },
    placeholder: { frame: 'dashed', show_file_name: true },
    portrait_frame: 'none',
    location_frame: 'none',
    clue: { frame: 'plain', fastener: 'none', edge: 'border', fastener_color: 'primary', tilt_deg: 0 },
    log: { surface: 'panel', lines: 'none', face: 'mono', slant: 'upright', tilt_deg: 0, paper: 'surface', ink: 'text', ink_muted: 'text_muted', mark: 'negative' },
  },
  spacing: { unit: 4, scale: [4, 8, 12, 16, 24, 32, 48], panel_padding: 12, screen_padding: 16, column_gap: 16 },
  motion: { durations_ms: { fast: 120, normal: 200, slow: 320 }, easing: 'ease-out' },
};

/** A universe tokens.yaml as parsed: dark slate, every contract key present. */
function universe(): Record<string, unknown> {
  return structuredClone({
    color: {
      base: { background: '#15181B', surface: '#1E2327', surface_raised: '#293036', text: '#D9D2C3', text_muted: '#948D80', primary: '#D8B36A', secondary: '#5B6B78', accent: '#4C9C98', border: '#3A4249' },
      illustration: { max_saturation: 0.55, value_range: [0.04, 0.9], allowed_accents: ['#D8B36A'] },
      semantic: {
        positive: '#8CA882', negative: '#E57F72', neutral: '#948D80', info: '#8FA6B8', success: '#8CA882', warning: '#D8B36A', error: '#E57F72',
        health: { full: '#8CA882', low: '#D8B36A', critical: '#E57F72' },
        mental: { full: '#9A9CCB', low: '#B98AC9', critical: '#DB78A8' },
        check: { critical: '#E6C97F', success: '#8CA882', partial: '#D8B36A', failure: '#E57F72', fumble: '#F2A79C' },
        clue: { glimpsed: '#6E7F8C', available: '#D8B36A', resolved: '#948D80' },
      },
      modes: ['dark'],
    },
    typography: {
      display: "'Libre Caslon Text', Georgia, serif", body: "'Source Serif 4', Georgia, serif", mono: "'Courier Prime', Consolas, monospace",
      scale: { xs: 12, sm: 14, md: 16, lg: 20, xl: 28, xxl: 40 }, line_height: 1.5, min_body: 14, weights: { body: 400, strong: 600, display: 400 }, numbers: 'tabular',
      sources: ['@fontsource/libre-caslon-text', '@fontsource/source-serif-4', '@fontsource/courier-prime'],
    },
    radius: { sm: 0, md: 2, lg: 4 },
    elevation: { levels: 3, shadow: 'none' },
    icons: { families: ['attribute'] },
    audio: { mood: ['muffled'] },
  });
}

describe('buildTheme', () => {
  it('merges the controls a universe overrides over the engine defaults and keeps the rest', () => {
    const u = universe();
    u['controls'] = { resource_bar: { style: 'segmented', segment_px: 6 }, focus_ring: { offset: 1 } };
    const { theme, errors, warnings } = buildTheme('sample', engine, u);
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
    expect(theme?.controls.resource_bar).toEqual({ style: 'segmented', height: 8, segment_px: 6, gap_px: 2 });
    expect(theme?.controls.focus_ring).toEqual({ width: 2, offset: 1, color: 'primary' });
    expect(theme?.controls.button).toEqual(engine.controls_defaults.button);
    expect(theme?.spacing).toEqual(engine.spacing);
    expect(theme?.modes).toEqual(['dark']);
  });

  it('fails on a missing contract key and names it', () => {
    const u = universe();
    delete ((u['color'] as Record<string, Record<string, unknown>>)['semantic']!['clue'] as Record<string, unknown>)['resolved'];
    delete (u['typography'] as Record<string, unknown>)['mono'];
    const { theme, errors } = buildTheme('sample', engine, u);
    expect(theme).toBeUndefined();
    expect(errors).toEqual(['sample: missing color.semantic.clue.resolved', 'sample: missing typography.mono']);
  });

  it('fails on a missing group and on a colour that is not hex', () => {
    const u = universe();
    delete u['radius'];
    (u['color'] as Record<string, Record<string, unknown>>)['base']!['accent'] = 'teal';
    const { errors } = buildTheme('sample', engine, u);
    expect(errors).toContain('sample: radius is missing (sm, md, lg)'.replace('radius is missing', 'missing radius'));
    expect(errors.some((e) => e.startsWith('sample: color.base.accent must be a hex colour'))).toBe(true);
  });

  it('treats mental as optional and leaves it out of the theme', () => {
    const u = universe();
    delete (u['color'] as Record<string, Record<string, unknown>>)['semantic']!['mental'];
    const { theme, errors } = buildTheme('sample', engine, u);
    expect(errors).toEqual([]);
    expect(theme?.color.semantic.mental).toBeUndefined();
    expect(themeVariables(theme!)['--color-mental-low']).toBeUndefined();
  });

  it('warns about control keys and values outside the contract and keeps the defaults', () => {
    const u = universe();
    u['controls'] = { height: 36, hotspot: { glimpsed: 'hidden', core: 'surface' }, portrait_frame: 'line' };
    const { theme, warnings } = buildTheme('sample', engine, u);
    expect(theme?.controls.hotspot.glimpsed).toBe('dashed');
    expect(theme?.controls.portrait_frame).toBe('line');
    expect(warnings).toEqual([
      'sample: controls.hotspot.glimpsed = "hidden" is not a theme value (dashed | faded); engine default kept',
      'sample: controls keys outside the contract (05) ignored: height, hotspot.core',
    ]);
  });

  it('derives the font packages from the faces when typography.sources is not a list', () => {
    const u = universe();
    (u['typography'] as Record<string, unknown>)['sources'] = 'fontsource';
    const { theme, warnings } = buildTheme('sample', engine, u);
    expect(theme?.typography.sources).toEqual(['@fontsource/libre-caslon-text', '@fontsource/source-serif-4', '@fontsource/courier-prime']);
    expect(warnings[0]).toMatch(/typography.sources is not a list/);
    (u['typography'] as Record<string, unknown>)['sources'] = ['@fontsource/ibm-plex-sans', '@fontsource/ibm-plex-sans'];
    expect(buildTheme('sample', engine, u).theme?.typography.sources).toEqual(['@fontsource/ibm-plex-sans']);
  });

  it('reads the first family of a font stack', () => {
    expect(firstFamily("'IBM Plex Sans Condensed', 'Segoe UI', sans-serif")).toBe('IBM Plex Sans Condensed');
    expect(firstFamily('Georgia, serif')).toBe('Georgia');
    expect(firstFamily('monospace')).toBeUndefined();
  });
});

describe('themeVariables', () => {
  it('keeps the log a plain list by default and lays it on paper where a universe says so', () => {
    const plain = buildTheme('sample', engine, universe()).theme!;
    expect(themeAttributes(plain)['data-log-surface']).toBe('panel');
    expect(themeVariables(plain)['--log-paper']).toBe('var(--color-surface)');
    expect(themeVariables(plain)['--log-ink-muted']).toBe('var(--color-text-muted)');

    const u = universe();
    u['controls'] = { log: { surface: 'paper', lines: 'ruled', face: 'display', slant: 'italic', tilt_deg: -0.5, paper: '#D6CDB9', ink: '#2B2620' } };
    const theme = buildTheme('sample', engine, u).theme!;
    const v = themeVariables(theme);
    expect(v['--log-paper']).toBe('#D6CDB9');
    expect(v['--log-ink']).toBe('#2B2620');
    expect(v['--log-mark']).toBe('var(--color-negative)');
    expect(v['--log-face']).toBe('var(--font-display)');
    expect(v['--log-slant']).toBe('italic');
    expect(v['--log-tilt']).toBe('-0.5deg');
    expect(themeAttributes(theme)['data-log-surface']).toBe('paper');
    expect(themeAttributes(theme)['data-log-lines']).toBe('ruled');
  });

  it('takes a watch dial for the clock and keeps the thresholds beside it', () => {
    const u = universe();
    u['controls'] = { clock: { face: 'dial' } };
    const { theme } = buildTheme('sample', engine, u);
    expect(theme?.controls.clock.face).toBe('dial');
    expect(theme?.controls.clock.thresholds_min).toEqual({ low: 60, critical: 30 });
  });

  it('frames a clue plainly by default and as the universe says', () => {
    const plain = buildTheme('sample', engine, universe()).theme!;
    expect(themeAttributes(plain)['data-clue-frame']).toBe('plain');
    expect(themeVariables(plain)['--clue-edge']).toBe('var(--color-border)');

    const u = universe();
    u['controls'] = { clue: { frame: 'print', fastener: 'pin', edge: '#D6CDB9', fastener_color: '#C9A24A', tilt_deg: 3 } };
    const theme = buildTheme('sample', engine, u).theme!;
    expect(themeAttributes(theme)['data-clue-frame']).toBe('print');
    expect(themeAttributes(theme)['data-clue-fastener']).toBe('pin');
    expect(themeVariables(theme)['--clue-edge']).toBe('#D6CDB9');
    expect(themeVariables(theme)['--clue-fastener']).toBe('#C9A24A');
    expect(themeVariables(theme)['--clue-tilt']).toBe('3deg');
  });

  it('refuses a log look the contract does not know', () => {
    const u = universe();
    u['controls'] = { log: { surface: 'parchment' } };
    const { theme, warnings } = buildTheme('sample', engine, u);
    expect(theme?.controls.log.surface).toBe('panel');
    expect(warnings.some((w) => w.includes('controls.log.surface'))).toBe(true);
  });

  it('maps every role, face, size and control to a custom property', () => {
    const u = universe();
    u['controls'] = { button: { danger: 'filled' }, clock: { low: 'health.low' } };
    const theme = buildTheme('sample', engine, u).theme!;
    const v = themeVariables(theme);
    expect(v['--color-surface-raised']).toBe('#293036');
    expect(v['--color-text-muted']).toBe('#948D80');
    expect(v['--color-health-low']).toBe('#D8B36A');
    expect(v['--color-mental-critical']).toBe('#DB78A8');
    expect(v['--color-check-fumble']).toBe('#F2A79C');
    expect(v['--color-clue-glimpsed']).toBe('#6E7F8C');
    expect(v['--color-scheme']).toBe('dark');
    expect(v['--font-display']).toBe("'Libre Caslon Text', Georgia, serif");
    expect(v['--text-md']).toBe('1rem');
    expect(v['--text-xxl']).toBe('2.5rem');
    expect(v['--line-height']).toBe('1.5');
    expect(v['--weight-display']).toBe('400');
    expect(v['--numeric']).toBe('tabular-nums');
    expect(v['--radius-md']).toBe('2px');
    expect(v['--space-7']).toBe('3rem');
    expect(v['--motion-slow']).toBe('320ms');
    expect(v['--bar-height']).toBe('0.5rem');
    expect(v['--button-height-big']).toBe('3rem');
    expect(v['--hotspot-diameter']).toBe('2.75rem');
    expect(v['--map-node-border']).toBe('2px');
    expect(v['--focus-ring-color']).toBe('var(--color-primary)');
    expect(v['--clock-low-color']).toBe('var(--color-health-low)');
    expect(themeAttributes(theme)).toEqual({
      'data-theme': 'sample',
      'data-danger': 'filled',
      'data-bar-style': 'continuous',
      'data-hotspot-shape': 'ring',
      'data-hotspot-glimpsed': 'dashed',
      'data-hotspot-mark': 'glyph',
      'data-placeholder-frame': 'dashed',
      'data-placeholder-name': 'true',
      'data-portrait-frame': 'none',
      'data-location-frame': 'none',
      'data-log-surface': 'panel',
      'data-log-lines': 'none',
      'data-clue-frame': 'plain',
      'data-clue-fastener': 'none',
    });
    expect(roleVar('surface_raised')).toBe('var(--color-surface-raised)');
  });
});

describe('contrast', () => {
  it('computes WCAG ratios and blends', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
    expect(blend('#000000', '#ffffff', 0.5)).toBe('#808080');
  });

  it('lists the pairs of a theme under the ratios of 09', () => {
    const u = universe();
    (u['color'] as Record<string, Record<string, unknown>>)['base']!['text_muted'] = '#5c5c5c';
    const theme = buildTheme('sample', engine, u).theme!;
    const failing = contrastFailures(theme).map((p) => p.what);
    expect(failing).toContain('text_muted on surface');
    expect(failing).not.toContain('text on surface');
  });
});
