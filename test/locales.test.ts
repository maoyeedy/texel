// Consistency checks for the localization files.
import { test, expect } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import languages from "../src/client/resources/static/localization/languages.json";
import pkg from "../package.json";

const dir = join(import.meta.dir, "..", "src/client/resources/static/localization");

function parse(file: string): [string, string][] {
  const entries: [string, string][] = [];
  for (const line of readFileSync(join(dir, file), "utf8").split(/\r?\n/)) {
    if (!line.trim()) continue;
    const i = line.indexOf(";");
    expect(i > 0).toBeTruthy();
    entries.push([line.slice(0, i), line.slice(i + 1)]);
  }
  return entries;
}

const count = (s: string, re: RegExp): number => (s.match(re) || []).length;
const en = new Map(parse("en.csv"));
const csvLangs = readdirSync(dir)
  .filter((f) => f.endsWith(".csv"))
  .map((f) => f.replace(/\.csv$/, ""))
  .sort();

test("languages.json, localization files and package.json agree", () => {
  const fromJson = languages.map((l) => l.lang).sort();
  expect(csvLangs).toEqual(fromJson);
  expect([...pkg.localizations].sort()).toEqual(fromJson);
  expect(languages[0].lang).toBe("en");
});

for (const lang of csvLangs) {
  test(`locale ${lang}: same keys and placeholders as en`, () => {
    const entries = parse(`${lang}.csv`);
    const map = new Map(entries);

    expect([...map.keys()].sort()).toEqual([...en.keys()].sort());

    const dups = entries.map((e) => e[0]).filter((k, i, a) => a.indexOf(k) !== i);
    expect([...new Set(dups)].filter((k) => k !== "SCALE")).toEqual([]);

    for (const [key, value] of map) {
      expect(value.trim().length > 0 || en.get(key)!.trim().length === 0).toBeTruthy();
      expect(count(value, /%s/g)).toBe(count(en.get(key)!, /%s/g));
    }
  });
}
