# rpg-engine (pracovní název)

Webová hra ve stylu pen-and-paper RPG: lepší gamebook s družinou, vyšetřováním,
skill checky a tahovým soubojem. Jádro je znovupoužitelný framework, do kterého
se zapojují univerza (sety pravidel a obsahu) a scénáře.

Zadání a analýza: [docs/zadani.md](docs/zadani.md)

## Technologie (plán)

- TypeScript, Angular (UI), herní jádro jako čistá TS knihovna bez závislosti na UI
- Angular CLI (esbuild + Vite), Vitest
- Zod pro schéma a validaci obsahových souborů
- Zatím bez backendu, uložení hry v prohlížeči
