// What saving into a folder does with each file, and how the page says it. No browser in here.

/** One sheet of an export. `kept`: its data file took over the import settings of a sliced Unity sheet. */
export interface ISheetFiles {
  image: string;
  data: string;
  kept: boolean;
}

export interface IPlannedFile {
  name: string;
  /** "ask": there is a file of this name, and it is no earlier sheet. */
  action: "new" | "replace" | "ask";
}

/** `found` names the export's files that are in the folder already. */
export function planFiles(sheets: ISheetFiles[], found: ReadonlySet<string>, unity: boolean): IPlannedFile[] {
  return sheets.flatMap(({ image, data, kept }) => {
    const earlier = found.has(image) && found.has(data) && (!unity || kept);
    return [image, data].map((name): IPlannedFile => ({ name, action: !found.has(name) ? "new" : earlier ? "replace" : "ask" }));
  });
}

function list(names: string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
}

/** "Label: names.", or nothing without names. */
function line(label: string, files: IPlannedFile[]): string[] {
  return files.length ? [`${label}: ${list(files.map((file) => file.name))}.`] : [];
}

export function questionText(folder: string, names: string[]): string {
  const what = names.length > 1 ? "These files are not from an earlier export" : "This file is not from an earlier export";
  return `${what}, but the folder "${folder}" has them under the same names: ${list(names)}.\nReplacing them can't be undone.`;
}

/** Title of the report of a finished save. */
export const SAVED_TITLE = "Export Saved";

export function savedText(folder: string, plan: IPlannedFile[], sheets: ISheetFiles[], unity: boolean): string {
  const lines = [
    `Saved to the folder "${folder}".`,
    ...line(
      "New",
      plan.filter((file) => file.action === "new"),
    ),
    ...line(
      "Replaced",
      plan.filter((file) => file.action !== "new"),
    ),
  ];
  if (unity) {
    const kept = sheets.filter((sheet) => sheet.kept).map((sheet) => sheet.image);
    const fresh = sheets.filter((sheet) => !sheet.kept).map((sheet) => sheet.image);
    if (kept.length) lines.push(`Import settings made in Unity were kept: ${list(kept)}.`);
    if (fresh.length) lines.push(`Import settings come from this page: ${list(fresh)}.`);
  }
  return lines.join("\n");
}

/** `written`: the files that were finished before `failed`. */
export function failedText(folder: string, plan: IPlannedFile[], written: string[], failed: { name: string; reason: string }): string {
  const rest = plan.filter((file) => !written.includes(file.name));
  const cause = `Can't write ${failed.name}: ${failed.reason}`;
  const lines = written.length
    ? [
        `The export to the folder "${folder}" is incomplete.`,
        `Already new: ${list(written)}.`,
        ...line(
          "Still the old one",
          rest.filter((file) => file.action !== "new"),
        ),
        ...line(
          "Missing",
          rest.filter((file) => file.action === "new"),
        ),
        cause,
        "If another program uses the file, close it there. Then save again.",
      ]
    : [`Nothing was changed in the folder "${folder}".`, cause, "If another program uses the file, close it there and save again. Or use Export ZIP."];
  return lines.join("\n");
}
