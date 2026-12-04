# rpg-engine (working title)

A web game in the spirit of pen-and-paper RPGs: a "better gamebook" with a small
party, investigation, skill checks, turn-based combat and a narrator voice. The
core is a reusable framework into which universes (rule and content sets) and
scenarios are plugged.

## Documents

- [docs/spec.md](docs/spec.md): specification and scope
- [docs/content-model.md](docs/content-model.md): how content is written, validated and loaded
- [docs/wireframes/](docs/wireframes/README.md): low-fidelity UI wireframes

## Repository layout

```
packages/content-schema   Zod schemas, loader, reference validation, lint, JSON Schema export
content/                  example universe and campaign (YAML)
schemas/                  generated JSON Schema, the contract for AI content generation
docs/                     specification, content model, wireframes
```

Planned: `packages/core` (game engine as a pure TS library), `apps/game`
(Angular UI), `tools/` (AI generation of scenarios, images and narration).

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

## Stack

- TypeScript, Angular (UI), game core as a pure TS library with no UI dependency
- Angular CLI (esbuild + Vite), Vitest
- Zod for content schemas and validation, `yaml` for parsing
- No backend for now, saves live in the browser
- AI-generated content, images and narration (text-to-speech) as separate tools

## Language

Code, documentation and commit messages are in English. Game content is
localizable; the first content is in Czech.
