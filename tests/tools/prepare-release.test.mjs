import { releaseManifest } from "../../tools/prepare-release.mjs";

test("release manifest urls", () => {
  const m = releaseManifest({ id: "touch-gm", version: "0.0.0" }, { version: "0.1.0", repo: "me/touch-gm", tag: "v0.1.0" });
  expect(m.url).toBe("https://github.com/me/touch-gm");
  expect(m.download).toBe("https://github.com/me/touch-gm/releases/download/v0.1.0/module.zip");
  expect(m.manifest).toBe("https://github.com/me/touch-gm/releases/latest/download/module.json");
  expect(m.version).toBe("0.1.0");
  expect(m.id).toBe("touch-gm");
});

test("does not mutate input", () => {
  const input = { id: "touch-gm", version: "0.0.0" };
  releaseManifest(input, { version: "0.1.0", repo: "me/touch-gm", tag: "v0.1.0" });
  expect(input.version).toBe("0.0.0");
});

test("rejects a malformed repo or version", () => {
  expect(() => releaseManifest({}, { version: "0.1.0", repo: "not-a-repo", tag: "v0.1.0" })).toThrow();
  expect(() => releaseManifest({}, { version: "", repo: "me/touch-gm", tag: "v" })).toThrow();
});
