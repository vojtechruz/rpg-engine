/** By a file's plain address, the hash of its content (`asset-map.json`, written by the build). */
let hashes: Readonly<Record<string, string>> = {};

/** Tells the app which files the build fingerprinted. Without it every address stays plain. */
export function setAssetMap(map: Readonly<Record<string, string>>): void {
  hashes = map;
}

/**
 * The address a picture or a sound is fetched from: the fingerprinted copy under `m/` when the
 * build made one (a browser keeps that for good), else the plain address (the dev server, a file
 * the build did not know). Every address of a media file goes through here.
 */
export function served(url: string): string {
  const hash = hashes[url];
  return hash === undefined ? url : `m/${hash}/${url.slice(url.lastIndexOf('/') + 1)}`;
}

/** Reads the build's map before the first screen; a build without one (the dev server) has none. */
export async function loadAssetMap(): Promise<void> {
  try {
    const res = await fetch('asset-map.json');
    if (res.ok && (res.headers.get('content-type') ?? '').includes('json')) setAssetMap((await res.json()) as Record<string, string>);
  } catch {
    // No map: plain addresses.
  }
}

/**
 * URL of an asset the content declares. Asset paths are relative to the folder they were
 * declared in under `content/`: the universe folder for portraits, enemies, items and icons,
 * the scenario folder for location images, maps and NPC portraits (content model).
 */
export function assetUrl(dir: string | undefined, path: string | undefined): string | undefined {
  if (dir === undefined || path === undefined) return undefined;
  return served(`content/${dir}/${path}`);
}
