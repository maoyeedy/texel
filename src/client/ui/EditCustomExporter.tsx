import React from "react";
import Storage from "../utils/Storage.ts";
import { Observer, GLOBAL_EVENT } from "../Observer.ts";
import I18 from "../utils/I18.ts";
import { getExporterByType } from "../exporters/index.ts";
import mustache from "mustache";
import appInfoJson from "../../../package.json";

const STORAGE_CUSTOM_EXPORTER_KEY = "custom-exporter";

/** App metadata consumed by this component (read from the root package.json). */
interface IAppInfo {
  homepage: string;
}

const appInfo = appInfoJson as unknown as IAppInfo;

class EditCustomExporter extends React.Component {
  private contentRef = React.createRef<HTMLTextAreaElement>();
  private allowTrimRef = React.createRef<HTMLInputElement>();
  private allowRotationRef = React.createRef<HTMLInputElement>();
  private fileExtRef = React.createRef<HTMLInputElement>();

  constructor(props: Record<string, never>) {
    super(props);

    this.save = this.save.bind(this);
  }

  close(): void {
    Observer.emit(GLOBAL_EVENT.HIDE_EDIT_CUSTOM_EXPORTER);
  }

  save(): void {
    const exporter = getExporterByType("custom")!;

    const content = this.contentRef.current!.value;
    const allowTrim = this.allowTrimRef.current!.checked;
    const allowRotation = this.allowRotationRef.current!.checked;
    const fileExt = this.fileExtRef.current!.value;

    try {
      mustache.parse(content);

      exporter.content = content;
      exporter.allowTrim = allowTrim;
      exporter.allowRotation = allowRotation;
      exporter.fileExt = fileExt;

      Storage.save(STORAGE_CUSTOM_EXPORTER_KEY, exporter);

      Observer.emit(GLOBAL_EVENT.HIDE_EDIT_CUSTOM_EXPORTER);
    } catch (e) {
      Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, I18.f("EXPORTER_ERROR", (e as Error).message));
    }
  }

  render(): React.ReactElement {
    const exporter = getExporterByType("custom")!;

    return (
      <div className="edit-custom-exporter-shader">
        <div className="edit-custom-exporter-content">
          <div>
            <a href={appInfo.homepage} className="color-800" target="_blank">
              {I18.f("DOCUMENTATION")}
            </a>
          </div>

          <div>
            <textarea ref={this.contentRef} className="edit-custom-exporter-data" defaultValue={exporter.content}></textarea>
          </div>

          <div>
            <b>{I18.f("ALLOW_TRIM")}</b>
            <input ref={this.allowTrimRef} className="border-color-gray" type="checkbox" defaultChecked={exporter.allowTrim} />

            <b>{I18.f("ALLOW_ROTATION")}</b>
            <input ref={this.allowRotationRef} className="border-color-gray" type="checkbox" defaultChecked={exporter.allowRotation} />

            <b>{I18.f("FILE_EXT")}</b>
            <input ref={this.fileExtRef} className="border-color-gray" type="text" defaultValue={exporter.fileExt} />
          </div>

          <div className="edit-custom-exporter-controls">
            <div className="btn back-800 border-color-gray color-white" onClick={this.save}>
              {I18.f("SAVE")}
            </div>
            &nbsp;&nbsp;&nbsp;
            <div className="btn back-black border-color-gray color-white" onClick={this.close}>
              {I18.f("CANCEL")}
            </div>
          </div>
        </div>
      </div>
    );
  }
}

export default EditCustomExporter;
