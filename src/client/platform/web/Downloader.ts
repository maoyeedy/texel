import type { IExportFile } from "../../types.ts";

class Downloader {
  static run(files: IExportFile[], fileName: string, _savePath?: string): void {
    const ext = fileName.split(".").pop();
    if (ext !== "zip") fileName = fileName + ".zip";

    // JSZip and FileSaver are loaded on demand; saving is already
    // asynchronous, so the fire-and-forget contract is unchanged.
    void Promise.all([import("jszip"), import("file-saver")]).then(([jszip, fileSaver]) => {
      const zip = new jszip.default();

      // A ZIP keeps the clock time, and JSZip writes a date's UTC one. Unity misses a changed .meta of equal size and time.
      const now = new Date();
      const date = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);

      for (const file of files) {
        zip.file(file.name, file.content, { base64: !!file.base64, date });
      }

      void zip.generateAsync({ type: "blob" }).then((content) => {
        fileSaver.default.saveAs(content, fileName);
      });
    });
  }
}

export default Downloader;
