import { afterAll, beforeAll, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

test.each([
  ["--width", "40000"],
  ["--height", "-1"],
])("%s %s is refused and writes nothing", (option, value) => {
  const { exitCode, stderr } = run("../art", "refused", option, value, "--fixed-size");
  expect(exitCode).toBe(1);
  expect(stderr).toContain("0 to 16384");
  expect(existsSync(join(root, "work/refused"))).toBe(false);
});

test("every packer that --help lists is accepted", () => {
  const help = Bun.spawnSync([process.execPath, cli, "--help"], { timeout: 10_000 }).stdout.toString();
  const listed = /--packer <type>\s+Packer: (.*) \(default/.exec(help)![1].split(", ");
  expect(listed).toHaveLength(3);
  for (const packer of listed) expect(run("../art", "out", "--packer", packer)).toEqual({ exitCode: 0, stderr: "" });
});

test("a name that fails on the second sheet leaves no file of the first", () => {
  mkdirSync(join(root, "two"));
  // U+FFFE is legal in a file name and not in XML; the two sprites need a sheet each.
  writeFileSync(join(root, "two/a.png"), pngBytes(sprite(30, 30)));
  writeFileSync(join(root, "two/b\ufffe.png"), pngBytes(sprite(30, 30, {}, 1)));
  const { exitCode, stderr } = run("../two", "nothing", "-x", "XML", "-w", "32", "-h", "32");
  expect(exitCode).toBe(1);
  expect(stderr).toContain("XML cannot hold");
  expect(readdirSync(join(root, "work/nothing"))).toEqual([]);
});
