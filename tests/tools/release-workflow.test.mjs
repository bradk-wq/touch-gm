import { readFileSync } from "node:fs";

const yml = readFileSync(".github/workflows/release.yml", "utf8");

test("the release workflow's two triggers for one version run one after the other, not in a race", () => {
  expect(yml).toMatch(/on:\s*\n\s*push:\s*\n\s*tags:/);
  expect(yml).toMatch(/release:\s*\n\s*types:\s*\[published\]/);
  expect(yml).toMatch(/concurrency:\s*\n\s*group:\s*release-\$\{\{ github\.event\.release\.tag_name \|\| github\.ref_name \}\}\s*\n\s*cancel-in-progress:\s*false/);
});
