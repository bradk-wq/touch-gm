#!/usr/bin/env node
/**
 * Rewrite module.json for a GitHub release so Foundry can install and update the
 * module from a manifest URL. Usage: node tools/prepare-release.mjs <tag> <owner/repo>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** Pure: returns a new manifest with version and GitHub URLs set. */
export function releaseManifest(manifest, { version, repo, tag }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? "")) throw new Error(`Bad repository "${repo}" (expected owner/repo)`);
  if (!/^\d+(\.\d+)*([-+][\w.]+)?$/.test(version ?? "")) throw new Error(`Bad version "${version}"`);
  const base = `https://github.com/${repo}`;
  return {
    ...manifest,
    version,
    url: base,
    manifest: `${base}/releases/latest/download/module.json`,
    download: `${base}/releases/download/${tag}/module.zip`,
    bugs: `${base}/issues`,
    readme: `${base}#readme`,
    license: `${base}/blob/main/LICENSE`,
    changelog: `${base}/blob/main/CHANGELOG.md`
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [tag, repo] = process.argv.slice(2);
  if (!tag || !repo) {
    console.error("Usage: node tools/prepare-release.mjs <tag> <owner/repo>");
    process.exit(1);
  }
  const manifest = JSON.parse(readFileSync("module.json", "utf8"));
  const next = releaseManifest(manifest, { version: tag.replace(/^v/, ""), repo, tag });
  writeFileSync("module.json", `${JSON.stringify(next, null, 2)}\n`);
  console.log(`module.json → ${next.version} (${next.download})`);
}
