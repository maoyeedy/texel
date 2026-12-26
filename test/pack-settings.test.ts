import { expect, test } from "bun:test";
import { applyOptionsDefaults, resetOptions } from "../src/client/ui/packOptions.ts";

// What 3596e96 wrote to localStorage["t-packer-pack-options"].
const STORED = {
  textureName: "hero",
  textureFormat: "jpg",
  removeFileExtension: true,
  prependFolderName: false,
  base64Export: false,
  tinify: false,
  tinifyKey: "",
  scale: 2,
  filter: "grayscale",
  exporter: "Unity3D",
  fileName: "hero-pack",
  savePath: "",
  width: 1024,
  height: 0,
  fixedSize: false,
  powerOfTwo: true,
  padding: 2,
  extrude: 1,
  allowRotation: false,
  allowTrim: true,
  trimMode: "crop",
  alphaThreshold: "8",
  detectIdentical: false,
  packer: "OptimalPacker",
  packerMethod: "Automatic",
};

test("settings stored before the redesign load unchanged", () => {
  expect(applyOptionsDefaults({ ...STORED })).toEqual({ ...STORED, pixelsPerUnit: 100, filterMode: "Bilinear", unityRemoveFileExtension: true, unityPrependFolderName: false });
});

test.each([
  { name: "a first visit", stored: null, format: "Unity" },
  { name: "a saved choice", stored: { exporter: "JSON (hash)" }, format: "JSON (hash)" },
])("the data format of $name is $format", ({ stored, format }) => {
  expect(applyOptionsDefaults(stored).exporter).toBe(format);
});

test("Reset picks Unity", () => {
  expect(resetOptions(applyOptionsDefaults({ exporter: "XML" })).exporter).toBe("Unity");
});
