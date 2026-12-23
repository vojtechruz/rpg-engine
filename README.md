# rpg-engine (working title)

A web game in the spirit of pen-and-paper RPGs: a "better gamebook" with a small
party, investigation, skill checks, turn-based combat and a narrator voice. The
core is a reusable framework into which universes (rule and content sets) and
scenarios are plugged.

## Documents

- [docs/spec.md](docs/spec.md): specification and scope
- [docs/content-model.md](docs/content-model.md): how content is written, validated and loaded
- [docs/engine.md](docs/engine.md): the game core: state, actions, checks, time, acts
- [docs/wireframes/](docs/wireframes/README.md): low-fidelity UI wireframes
- [docs/design-bible/](docs/design-bible/README.md): visual, UX and audio rules: an engine layer (layout, behaviour, input, accessibility, asset types) and one skin per universe (`universes/<id>/`), built on the design-bible-framework submodule

## Repository layout

```
apps/game                 Angular application: menu with party pick and saves, settings, narrator, location, map, combat, party screens
packages/core             game engine as a pure TS library: state, actions, checks, time, acts, combat
tools/narrator-tts        CLI that generates the narrator's audio files per narration line (ElevenLabs, Google, Azure, Piper)
tools/sfx                 script that generates the sound effects of a fight from a list of prompts (ElevenLabs)
tools/scenario-gen        CLI that writes a scenario from a brief with Claude and repairs it against the content loader
packages/content-schema   Zod schemas, loader, reference validation, lint, JSON Schema export
content/                  two universes (lovecraft, drift) with a campaign each (YAML) plus generated manifest.json
schemas/                  generated JSON Schema, the contract for AI content generation
docs/                     specification, content model, wireframes, design bible
```

Planned: AI generation of images under `tools/`.

The app serves `content/` as static files: a `prestart`/`prebuild` script
copies it into `apps/game/public/content` (ignored by git), the browser fetches
`manifest.json` and assembles and validates the content with the same code the
CLI uses. Regenerate the manifest after adding content files:

```powershell
npm run content:manifest
```

The same hooks build the universe skins: `apps/game/scripts/build-themes.ts`
turns each `docs/design-bible/universes/<id>/tokens.yaml` into
`apps/game/public/themes/<id>.json` (checked against the theme contract,
merged over the engine defaults) and bundles the universe's `@fontsource`
fonts; the app applies the skin of the loaded universe as CSS variables and
falls back to the grey wireframe for a universe without one.

## Getting started

```powershell
npm install
```

```powershell
npm test
```

```powershell
npm run content:validate
```

```powershell
npm start
```

The dev server runs at http://localhost:4200.

## Play online

The game is live at https://rpg-engine.vojtech-ruz.workers.dev and redeploys
on every push to `main`. Saves and settings stay in the player's browser.

## Deploy

The game is a static site. `wrangler.jsonc` at the root describes an
assets-only Cloudflare Worker serving `apps/game/dist/game/browser`;
`npm run build:web` produces it (and fingerprints its pictures and sounds so
browsers keep them, see docs/engine.md "Loading and cache") and `npm run deploy` pushes it by hand (needs
`npx wrangler login` once).

Automatic deploys use Workers Builds (already connected): in the Cloudflare
dashboard, **Workers & Pages → Create → Import a repository**, pick
`vojtechruz/rpg-engine`, leave the root directory empty, set the build command
to `npm run build:web` and keep the default deploy command
(`npx wrangler deploy`). Every push to `main` then goes live. Preview builds
for other branches are switched off; they can be turned on under
**Settings → Build → Branch control**. Node is pinned by `.nvmrc`.

## Stack

- TypeScript, Angular (UI), game core as a pure TS library with no UI dependency
- Angular CLI (esbuild + Vite), Vitest
- Zod for content schemas and validation, `yaml` for parsing
- Campaigns: a graph of scenarios; the ending of one picks the next and the party carries its skills, items, traumas and story flags over, with a rest between scenarios when the campaign says so. The example campaign has three scenarios; the third (the Order's archive) was written by the scenario generator
- Character creation: the menu picks archetypes, the next screen names them, moves attribute and skill points within the universe's rules (`settings.creation`) and picks an equipment kit; the core validates the sheet
- Content: `lovecraft` (investigative horror, the main example) and `drift` (hard sci-fi on a derelict station, a stub that proves the core is world-agnostic: no sanity, other attributes, skills and resources). The menu picks the campaign; the choice is remembered in the browser
- Inventory with optional encumbrance: item weights against a capacity from an attribute, an overload penalty on checks, give and drop on the party screen
- Interface in Czech and English: a typed dictionary (`apps/game/src/app/i18n/`), the interface language follows the content language unless the player pins it in the settings
- No backend for now, saves live in the browser (IndexedDB: autosave after every action, three manual slots, JSON export/import); settings in localStorage
- Scenario generator: `npm run scenario:generate -- --universe <id> --campaign <id> --id <id> --brief "..."` asks Claude for the files, validates them with the loader and sends the issues back until the scenario loads; the key comes from `ANTHROPIC_API_KEY` or `ant auth login` (see `docs/scenario-gen.md`)
- Narrator: audio files shipped with the content play first (one per language; every shipped scenario carries Czech and English recordings made with Piper), otherwise the browser's speech synthesis reads the line in the content language; subtitles always. `npm run narrator:generate` produces the files (see `docs/narrator-tts.md`)
- AI-generated content, images and narration (text-to-speech) as separate tools

## Language

Code, documentation and commit messages are in English. Game content is
localizable; the first content is in Czech. The interface ships in Czech and
English (see `docs/spec.md` 7.6).
