/**
 * URL of an asset the content declares. Asset paths are relative to the folder they were
 * declared in under `content/`: the universe folder for portraits, enemies, items and icons,
 * the scenario folder for location images, maps and NPC portraits (content model).
 */
export function assetUrl(dir: string | undefined, path: string | undefined): string | undefined {
  if (dir === undefined || path === undefined) return undefined;
  return `content/${dir}/${path}`;
}
