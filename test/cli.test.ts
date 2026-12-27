import { afterAll, beforeAll, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pkg from "../package.json";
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

test.each([
  { args: [], noted: false },
  { args: ["--rotate"], noted: true },
])("a format without rotation says so only when rotation was asked for: $args", ({ args, noted }) => {
  const child = Bun.spawnSync([process.execPath, cli, "../art", "note", ...args], { cwd: join(root, "work"), timeout: 10_000 });
  expect(child.stdout.toString().includes("does not support rotation")).toBe(noted);
});

function run(...args: string[]): { exitCode: number | null; stderr: string } {
  const child = Bun.spawnSync([process.execPath, cli, ...args], { cwd: join(root, "work"), timeout: 10_000 });
  return { exitCode: child.exitCode, stderr: child.stderr.toString() };
}

test('a second export into the same "../" folder replaces the files', () => {
  expect(run("../art", "../out/sheets")).toEqual({ exitCode: 0, stderr: "" });
  const data = join(root, "out/sheets/texture.png.meta");
  const first = readFileSync(data, "utf8");
  writeFileSync(join(root, "out/sheets/texture.png"), "stale");
  expect(run("../art", "../out/sheets")).toEqual({ exitCode: 0, stderr: "" });
  expect(readFileSync(data, "utf8")).toBe(first);
  expect(readFileSync(join(root, "out/sheets/texture.png"), "utf8")).not.toBe("stale");
});

test("without -x the command writes a .png and its .meta, as -x Unity does", () => {
  expect(run("../art", "default")).toEqual({ exitCode: 0, stderr: "" });
  expect(run("../art", "named", "-x", "Unity")).toEqual({ exitCode: 0, stderr: "" });
  const files = (dir: string) =>
    readdirSync(join(root, "work", dir))
      .sort()
      .map((name) => [name, readFileSync(join(root, "work", dir, name), "base64")]);
  expect(readdirSync(join(root, "work/default")).sort()).toEqual(["texture.png", "texture.png.meta"]);
  expect(files("default")).toEqual(files("named"));
});

// Rotation and file extensions in names stay as this format had them.
test("-x JSON (hash) writes a .png and a .json with its own defaults", () => {
  expect(run("../art", "json", "-x", "JSON (hash)")).toEqual({ exitCode: 0, stderr: "" });
  expect(readdirSync(join(root, "work/json")).sort()).toEqual(["texture.json", "texture.png"]);
  const { frames } = JSON.parse(readFileSync(join(root, "work/json/texture.json"), "utf8")) as { frames: unknown };
  expect(frames).toEqual({
    "a.png": { frame: { x: 0, y: 0, w: 8, h: 8 }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: 8, h: 8 }, sourceSize: { w: 8, h: 8 }, pivot: { x: 0.5, y: 0.5 } },
  });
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

test.each([
  ["-h", "Usage: texel"],
  ["--help", "Usage: texel"],
  ["-v", pkg.version],
  ["--version", pkg.version],
])("%s prints to stdout and exits 0", (flag, expected) => {
  const child = Bun.spawnSync([process.execPath, cli, flag], { timeout: 10_000 });
  expect(child.exitCode).toBe(0);
  expect(child.stdout.toString()).toStartWith(expected);
});

test("-h with a number, the sheet height in 2.0.0, fails and names --height", () => {
  const { exitCode, stderr } = run("../art", "old-height", "-h", "512");
  expect(exitCode).toBe(1);
  expect(stderr).toContain("--height 512");
  expect(existsSync(join(root, "work/old-height"))).toBe(false);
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
  const { exitCode, stderr } = run("../two", "nothing", "-x", "XML", "-w", "32", "--height", "32");
  expect(exitCode).toBe(1);
  expect(stderr).toContain("XML cannot hold");
  expect(readdirSync(join(root, "work/nothing")).sort()).toEqual([]);
});
