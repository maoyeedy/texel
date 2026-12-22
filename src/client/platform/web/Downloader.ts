import type { IExportFile } from "../../types.ts";

class Downloader {
  static run(files: IExportFile[], fileName: string, _savePath?: string): void {
    const ext = fileName.split(".").pop();
    if (ext !== "zip") fileName = fileName + ".zip";

    // JSZip and FileSaver are loaded on demand; saving is already
    // asynchronous, so the fire-and-forget contract is unchanged.
    void Promise.all([import("jszip"), import("file-saver")]).then(([jszip, fileSaver]) => {
      const zip = new jszip.default();

      for (const file of files) {
        zip.file(file.name, file.content, { base64: !!file.base64 });
      }

      void zip.generateAsync({ type: "blob" }).then((content) => {
        fileSaver.default.saveAs(content, fileName);
      });
    });
  }
}

export default Downloader;
