import { expect, test } from "bun:test";
import { applyOptionsDefaults } from "../src/client/ui/packOptions.ts";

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
