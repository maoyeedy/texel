import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pngBytes, sprite } from "./helpers.ts";

const cli = join(import.meta.dir, "../src/cli/index.ts");
let root: string;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "texel-cli-"));
  mkdirSync(join(root, "art"));
  mkdirSync(join(root, "work"));
  writeFileSync(join(root, "art/a.png"), pngBytes(sprite(8, 8)));
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

function run(...args: string[]): { exitCode: number | null; stderr: string } {
  const child = Bun.spawnSync([process.execPath, cli, ...args], { cwd: join(root, "work"), timeout: 10_000 });
  return { exitCode: child.exitCode, stderr: child.stderr.toString() };
}

test('a second export into the same "../" folder replaces the files', () => {
  expect(run("../art", "../out/sheets")).toEqual({ exitCode: 0, stderr: "" });
  const data = join(root, "out/sheets/texture.json");
  writeFileSync(data, "stale");
  expect(run("../art", "../out/sheets")).toEqual({ exitCode: 0, stderr: "" });
  expect(readFileSync(data, "utf8")).toContain('"a.png"');
});

test("an unknown packer method is refused with the valid ones", () => {
  const { exitCode, stderr } = run("../art", "out", "--packer-method", "BestShortSide");
  expect(exitCode).toBe(1);
  expect(stderr).toContain('"BestShortSide"');
  expect(stderr).toContain("BestShortSideFit, BestLongSideFit, BestAreaFit, BottomLeftRule, ContactPointRule");
});
