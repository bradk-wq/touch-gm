import { readFileSync, existsSync } from "node:fs";

const m = JSON.parse(readFileSync("module.json", "utf8"));

test("manifest identity and compatibility", () => {
  expect(m.id).toBe("touch-gm");
  expect(m.compatibility).toMatchObject({ minimum: "14", verified: "14.370" });
});

test("every referenced file exists", () => {
  for (const p of [...m.esmodules, ...m.styles, ...m.languages.map(l => l.path)]) expect(existsSync(p)).toBe(true);
});

test("no libWrapper dependency yet", () => {
  expect(JSON.stringify(m.relationships ?? {})).not.toContain("lib-wrapper");
});
