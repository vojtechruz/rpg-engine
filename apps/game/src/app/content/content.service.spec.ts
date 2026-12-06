import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ContentService } from './content.service';

const MANIFEST = {
  universes: [
    { id: 'alpha', dir: 'universes/alpha', files: ['universe.yaml'] },
    { id: 'beta', dir: 'universes/beta', files: ['universe.yaml'] },
  ],
  campaigns: [
    { id: 'one', dir: 'campaigns/one', file: 'campaigns/one/campaign.yaml', scenarios: [{ id: 's1', dir: 'campaigns/one/scenarios/s1', files: ['scenario.yaml'] }] },
    { id: 'two', dir: 'campaigns/two', file: 'campaigns/two/campaign.yaml', scenarios: [{ id: 's2', dir: 'campaigns/two/scenarios/s2', files: ['scenario.yaml'] }] },
    { id: 'three', dir: 'campaigns/three', file: 'campaigns/three/campaign.yaml', scenarios: [{ id: 's3', dir: 'campaigns/three/scenarios/s3', files: ['scenario.yaml'] }] },
  ],
};

const ALPHA = `
id: alpha
name: { cs: "Alfa", en: "Alpha" }
description: { cs: "První svět.", en: "The first world." }
defaultLanguage: cs
languages: [cs, en]
settings: { primaryResource: health }
scenes:
  title:
    - { id: dusk, image: images/scenes/scene-title-dusk.webp, alt: { cs: "Soumrak", en: "Dusk" } }
  settings:
    - { id: desk, image: images/scenes/scene-settings-desk.webp, alt: "Desk" }
`;

const campaign = (id: string, universe: string) => `
id: ${id}
name: ${id}
summary: about ${id}
universe: ${universe}
start: s-${id}
nodes:
  - scenario: s-${id}
`;

// The world picker reads every universe.yaml before a universe is loaded; a broken one is
// still listed by id, and the campaigns are grouped per universe.
describe('ContentService: listing universes', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists the universes with their scenes and groups the campaigns per universe', async () => {
    const service = TestBed.inject(ContentService);
    const listed = service.listUniverses();
    http.expectOne('content/manifest.json').flush(MANIFEST);
    await Promise.resolve();
    await Promise.resolve();
    http.expectOne('content/universes/alpha/universe.yaml').flush(ALPHA);
    http.expectOne('content/universes/beta/universe.yaml').flush('id: [broken');
    http.expectOne('content/campaigns/one/campaign.yaml').flush(campaign('one', 'alpha'));
    http.expectOne('content/campaigns/two/campaign.yaml').flush(campaign('two', 'beta'));
    http.expectOne('content/campaigns/three/campaign.yaml').flush(campaign('three', 'alpha'));

    const universes = await listed;
    expect(universes.map((u) => u.id)).toEqual(['alpha', 'beta']);
    expect(universes[0]).toMatchObject({ dir: 'universes/alpha', name: { cs: 'Alfa', en: 'Alpha' }, description: { cs: 'První svět.', en: 'The first world.' } });
    expect(universes[0]?.scenes?.title.map((s) => s.id)).toEqual(['dusk']);
    expect(universes[0]?.scenes?.settings.map((s) => s.id)).toEqual(['desk']);
    expect(universes[1]).toEqual({ id: 'beta', dir: 'universes/beta', name: 'beta' });
    expect(service.campaignsOf('alpha').map((c) => c.id)).toEqual(['one', 'three']);
    expect(service.campaignsOf('beta').map((c) => c.id)).toEqual(['two']);
    expect(service.campaignsOf('gamma')).toEqual([]);
  });

  it('refuses to load a universe that has no campaign', async () => {
    const service = TestBed.inject(ContentService);
    const loaded = service.loadUniverse('gamma');
    http.expectOne('content/manifest.json').flush(MANIFEST);
    await Promise.resolve();
    await Promise.resolve();
    http.expectOne('content/universes/alpha/universe.yaml').flush(ALPHA);
    http.expectOne('content/universes/beta/universe.yaml').flush(ALPHA.replace('id: alpha', 'id: beta'));
    http.expectOne('content/campaigns/one/campaign.yaml').flush(campaign('one', 'alpha'));
    http.expectOne('content/campaigns/two/campaign.yaml').flush(campaign('two', 'beta'));
    http.expectOne('content/campaigns/three/campaign.yaml').flush(campaign('three', 'alpha'));
    expect(await loaded).toBe(false);
    expect(service.universe()).toBeUndefined();
  });
});
