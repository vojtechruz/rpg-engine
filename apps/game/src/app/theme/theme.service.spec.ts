import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Universe } from '@rpg-engine/content-schema';
import { ContentService } from '../content/content.service';
import { ThemeService } from './theme.service';
import type { Theme } from './theme-tokens';

const SAMPLE: Theme = {
  id: 'sample',
  modes: ['dark'],
  color: {
    base: { background: '#0A0E13', surface: '#121820', surface_raised: '#1B232D', text: '#D9E1E8', text_muted: '#8794A1', primary: '#7FC7DC', secondary: '#4F6273', accent: '#E07A2F', border: '#2C3744' },
    semantic: {
      positive: '#6FCBA8', negative: '#F0825E', neutral: '#8794A1', info: '#7FC7DC', success: '#6FCBA8', warning: '#F0C45A', error: '#F0825E',
      health: { full: '#6FCBA8', low: '#F0C45A', critical: '#F0604A' },
      check: { critical: '#BFEFFF', success: '#6FCBA8', partial: '#F0C45A', failure: '#F0825E', fumble: '#C94A3C' },
      clue: { glimpsed: '#4F6273', available: '#7FC7DC', resolved: '#5A7A72' },
    },
  },
  typography: {
    display: "'IBM Plex Sans Condensed', sans-serif", body: "'IBM Plex Sans', sans-serif", mono: "'IBM Plex Mono', monospace",
    scale: { xs: 12, sm: 14, md: 16, lg: 20, xl: 28, xxl: 40 }, line_height: 1.4, min_body: 14, weights: { body: 400, strong: 600, display: 600 },
    display_transform: 'uppercase', display_tracking_em: 0.06, sources: ['@fontsource/ibm-plex-sans'],
  },
  radius: { sm: 0, md: 2, lg: 4 },
  elevation: { levels: 3, raised_top_edge: '#4F6273' },
  spacing: { unit: 4, scale: [4, 8, 12, 16, 24, 32, 48], panel_padding: 12, screen_padding: 16, column_gap: 16 },
  motion: { durations_ms: { fast: 120, normal: 200, slow: 320 }, easing: 'ease-out' },
  controls: {
    hotspot: { shape: 'ring', diameter: 44, stroke: 2, glimpsed: 'dashed', mark: 'glyph' },
    map_node: { width: 180, border: 2 },
    resource_bar: { style: 'segmented', height: 8, segment_px: 8, gap_px: 2 },
    clock: { thresholds_min: { low: 45, critical: 15 }, low: 'health.low', critical: 'health.critical', face: 'text' },
    button: { height: 36, big: 48, small: 26, danger: 'filled' },
    focus_ring: { width: 2, offset: 2, color: 'primary' },
    placeholder: { frame: 'dashed', show_file_name: true },
    portrait_frame: 'none',
    location_frame: 'none',
    clue: { frame: 'plain', fastener: 'none', edge: 'border', fastener_color: 'primary', tilt_deg: 0 },
    log: { surface: 'panel', lines: 'none', face: 'mono', slant: 'upright', tilt_deg: 0, paper: 'surface', ink: 'text', ink_muted: 'text_muted', mark: 'negative' },
  },
  fonts: ['themes/fonts/ibm-plex-sans/400.css', 'themes/fonts/ibm-plex-sans/600.css'],
};

describe('ThemeService', () => {
  let http: HttpTestingController;
  let root: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    root = TestBed.inject(DOCUMENT).documentElement;
  });

  afterEach(() => {
    TestBed.inject(ThemeService).apply(undefined);
    for (const link of Array.from(TestBed.inject(DOCUMENT).head.querySelectorAll('link[data-theme-font]'))) link.remove();
  });

  it('fetches the theme of the loaded universe and sets its variables, attributes and fonts on the root', async () => {
    const service = TestBed.inject(ThemeService);
    TestBed.inject(ContentService).universe.set({ id: 'sample' } as Universe);
    TestBed.tick();
    http.expectOne('themes/sample.json').flush(SAMPLE);
    await Promise.resolve();
    await Promise.resolve();

    expect(service.theme()?.id).toBe('sample');
    expect(root.style.getPropertyValue('--color-primary')).toBe('#7FC7DC');
    expect(root.style.getPropertyValue('--color-health-critical')).toBe('#F0604A');
    expect(root.style.getPropertyValue('--color-mental-low')).toBe('');
    expect(root.style.getPropertyValue('--font-body')).toBe("'IBM Plex Sans', sans-serif");
    expect(root.style.getPropertyValue('--text-md')).toBe('1rem');
    expect(root.style.getPropertyValue('--display-transform')).toBe('uppercase');
    expect(root.style.getPropertyValue('--display-tracking')).toBe('0.06em');
    expect(root.style.getPropertyValue('--surface-raised-edge')).toBe('#4F6273');
    expect(root.style.getPropertyValue('--bar-height')).toBe('0.5rem');
    expect(root.style.getPropertyValue('--clock-low-color')).toBe('var(--color-health-low)');
    expect(root.getAttribute('data-theme')).toBe('sample');
    expect(root.getAttribute('data-danger')).toBe('filled');
    expect(root.getAttribute('data-bar-style')).toBe('segmented');
    expect(service.clockThresholds()).toEqual({ low: 45, critical: 15 });
    const links = Array.from(TestBed.inject(DOCUMENT).head.querySelectorAll('link[data-theme-font]')).map((l) => l.getAttribute('href'));
    expect(links).toEqual(SAMPLE.fonts);
  });

  it('clears the theme for a universe without one, so the wireframe fallback shows', async () => {
    const service = TestBed.inject(ThemeService);
    service.apply(SAMPLE);
    expect(root.style.getPropertyValue('--color-surface')).toBe('#121820');

    TestBed.inject(ContentService).universe.set({ id: 'bare' } as Universe);
    TestBed.tick();
    http.expectOne('themes/bare.json').flush('not found', { status: 404, statusText: 'Not Found' });
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(service.theme()).toBeUndefined();
    expect(root.style.getPropertyValue('--color-surface')).toBe('');
    expect(root.getAttribute('data-theme')).toBeNull();
    expect(service.clockThresholds()).toEqual({ low: 60, critical: 30 });
  });

  it('shows the fallback while a neutral screen is on the page and restores the skin after it', async () => {
    const service = TestBed.inject(ThemeService);
    const content = TestBed.inject(ContentService);
    content.universe.set({ id: 'sample' } as Universe);
    TestBed.tick();
    http.expectOne('themes/sample.json').flush(SAMPLE);
    await Promise.resolve();
    await Promise.resolve();
    expect(root.getAttribute('data-theme')).toBe('sample');
    service.neutral.set(true);
    TestBed.tick();
    await Promise.resolve();
    expect(service.theme()).toBeUndefined();
    expect(root.getAttribute('data-theme')).toBeNull();
    expect(root.style.getPropertyValue('--color-surface')).toBe('');
    service.neutral.set(false);
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    expect(root.getAttribute('data-theme')).toBe('sample');
  });

  it('does not apply a theme that arrives after the universe changed again', async () => {
    const service = TestBed.inject(ThemeService);
    const content = TestBed.inject(ContentService);
    content.universe.set({ id: 'sample' } as Universe);
    TestBed.tick();
    const request = http.expectOne('themes/sample.json');
    content.universe.set(undefined);
    TestBed.tick();
    request.flush(SAMPLE);
    await Promise.resolve();
    await Promise.resolve();
    expect(service.theme()).toBeUndefined();
    expect(root.getAttribute('data-theme')).toBeNull();
  });
});
