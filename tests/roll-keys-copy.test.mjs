import { readFileSync } from "node:fs";

// dnd5e 6.1.1 (module/settings.mjs, module/dice/damage-roll.mjs): Shift = skipDialogNormal,
// Alt = skipDialogAdvantage, Ctrl = skipDialogDisadvantage; on damage rolls those mean
// default (no dialog), critical, and normal respectively.
const en = JSON.parse(readFileSync("lang/en.json", "utf8")).TOUCHGM;
const docs = ["README.md", "docs/package-listing.md"].map(p => [p, readFileSync(p, "utf8")]);

test("the bar's Alt and Ctrl tooltips say what they do on damage rolls too", () => {
  expect(en.Bar.alt).toMatch(/advantage/);
  expect(en.Bar.alt).toMatch(/damage[^.;]*critical/i);
  expect(en.Bar.ctrl).toMatch(/disadvantage/);
  expect(en.Bar.ctrl).toMatch(/damage[^.;]*normal/i);
});

test.each(docs)("%s describes Alt and Ctrl on damage rolls", (_, text) => {
  expect(text).toMatch(/damage[^\n]*critical/i);
});

test("the sheet button has its own message for a token that has no actor", () => {
  expect(en.Panels.NoActor).toMatch(/isn't linked to an actor|no actor/i);
});
