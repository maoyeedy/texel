import { expect, test } from "bun:test";
import { shownChoice, storedChoice } from "../src/client/ui/exporterChoices.ts";

test.each([true, false])("a choice of %s survives a visit to an exporter that cannot do it", (choice) => {
  const stored = storedChoice(shownChoice(choice, false), choice, false);
  expect(shownChoice(stored, true)).toBe(choice);
});

test.each([
  { supported: true, ticked: true },
  { supported: false, ticked: false },
])("a ticked choice shows as $ticked when the exporter support is $supported", ({ supported, ticked }) => {
  expect(shownChoice(true, supported)).toBe(ticked);
});
