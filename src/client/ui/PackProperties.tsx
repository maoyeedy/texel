import React from "react";

import Storage from "../utils/Storage.ts";

import exporters from "../exporters/index.ts";
import { getExporterByType } from "../exporters/index.ts";
import packers from "../packers/index.ts";
import { getPackerByType } from "../packers/index.ts";
import filters from "../filters/index.ts";
import { getFilterByType } from "../filters/index.ts";

import { Observer, GLOBAL_EVENT } from "../Observer.ts";

import { FileSystem } from "../platform/index.ts";

import type { IPackOptions } from "../types.ts";

// Defined at build time (scripts/build.ts defines PLATFORM as "web").
declare const PLATFORM: string;

const STORAGE_OPTIONS_KEY = "pack-options";
const STORAGE_CUSTOM_EXPORTER_KEY = "custom-exporter";

/**
 * Pack options as edited in the properties form.
 * exporter/packer/filter hold type names here; getPackOptions() resolves
 * exporter and packer to their definitions before emitting changes.
 */
interface IPackOptionsForm {
  textureName?: string;
  textureFormat?: string;
  removeFileExtension?: boolean;
  prependFolderName?: boolean;
  base64Export?: boolean;
  tinify?: boolean;
  tinifyKey?: string;
  scale?: number;
  filter?: string;
  exporter?: string;
  fileName?: string;
  savePath?: string;
  width?: number;
  height?: number;
  fixedSize?: boolean;
  powerOfTwo?: boolean;
  padding?: number;
  extrude?: number;
  allowRotation?: boolean;
  allowTrim?: boolean;
  trimMode?: string;
  alphaThreshold?: number | string;
  detectIdentical?: boolean;
  packer?: string;
  packerMethod?: string;
}

/** Form options after applyOptionsDefaults has filled in every field. */
type IPackOptionsFull = Required<IPackOptionsForm>;

interface IPackPropertiesState {
  packer: string;
}

class PackProperties extends React.Component<Record<string, never>, IPackPropertiesState> {
  static i: PackProperties | null = null;

  private packOptions: IPackOptionsFull;

  private textureNameRef = React.createRef<HTMLInputElement>();
  private textureFormatRef = React.createRef<HTMLSelectElement>();
  private removeFileExtensionRef = React.createRef<HTMLInputElement>();
  private prependFolderNameRef = React.createRef<HTMLInputElement>();
  private base64ExportRef = React.createRef<HTMLInputElement>();
  private tinifyRef = React.createRef<HTMLInputElement>();
  private tinifyKeyRef = React.createRef<HTMLInputElement>();
  private scaleRef = React.createRef<HTMLInputElement>();
  private filterRef = React.createRef<HTMLSelectElement>();
  private exporterRef = React.createRef<HTMLSelectElement>();
  private editCustomFormatRef = React.createRef<HTMLDivElement>();
  private fileNameRef = React.createRef<HTMLInputElement>();
  private savePathRef = React.createRef<HTMLInputElement>();
  private widthRef = React.createRef<HTMLInputElement>();
  private heightRef = React.createRef<HTMLInputElement>();
  private fixedSizeRef = React.createRef<HTMLInputElement>();
  private powerOfTwoRef = React.createRef<HTMLInputElement>();
  private paddingRef = React.createRef<HTMLInputElement>();
  private extrudeRef = React.createRef<HTMLInputElement>();
  private allowRotationRef = React.createRef<HTMLInputElement>();
  private allowTrimRef = React.createRef<HTMLInputElement>();
  private trimModeRef = React.createRef<HTMLSelectElement>();
  private alphaThresholdRef = React.createRef<HTMLInputElement>();
  private detectIdenticalRef = React.createRef<HTMLInputElement>();
  private packerRef = React.createRef<HTMLSelectElement>();
  private packerMethodRef = React.createRef<PackerMethods>();

  constructor(props: Record<string, never>) {
    super(props);

    PackProperties.i = this;

    this.onPackerChange = this.onPackerChange.bind(this);
    this.onPropChanged = this.onPropChanged.bind(this);
    this.onExporterChanged = this.onExporterChanged.bind(this);
    this.onExporterPropChanged = this.onExporterPropChanged.bind(this);
    this.forceUpdate = this.forceUpdate.bind(this);
    this.selectSavePath = this.selectSavePath.bind(this);

    this.packOptions = this.loadOptions();
    this.loadCustomExporter();

    this.state = { packer: this.packOptions.packer };
  }

  setOptions(data: IPackOptionsForm | null): void {
    this.packOptions = this.applyOptionsDefaults(data);
    this.saveOptions();
    this.refreshPackOptions();
    this.emitChanges();
  }

  loadCustomExporter(): void {
    const data = Storage.load(STORAGE_CUSTOM_EXPORTER_KEY);
    if (data) {
      const exporter = getExporterByType("custom")!;
      exporter.allowTrim = data.allowTrim;
      exporter.allowRotation = data.allowRotation;
      exporter.fileExt = data.fileExt;
      exporter.content = data.content;
    }
  }

  loadOptions(): IPackOptionsFull {
    return this.applyOptionsDefaults(Storage.load(STORAGE_OPTIONS_KEY));
  }

  applyOptionsDefaults(data: IPackOptionsForm | null): IPackOptionsFull {
    if (!data) data = {};

    data.textureName = data.textureName || "texture";
    data.textureFormat = data.textureFormat || "png";
    data.removeFileExtension = data.removeFileExtension === undefined ? false : data.removeFileExtension;
    data.prependFolderName = data.prependFolderName === undefined ? true : data.prependFolderName;
    data.scale = data.scale || 1;
    data.filter = getFilterByType(data.filter!) ? data.filter : filters[0].type;
    data.exporter = getExporterByType(data.exporter!) ? data.exporter : exporters[0].type;
    data.base64Export = data.base64Export === undefined ? false : data.base64Export;
    data.tinify = data.tinify === undefined ? false : data.tinify;
    data.tinifyKey = data.tinifyKey === undefined ? "" : data.tinifyKey;
    data.fileName = data.fileName || "pack-result";
    data.savePath = data.savePath || "";
    data.width = data.width === undefined ? 2048 : data.width;
    data.height = data.height === undefined ? 2048 : data.height;
    data.fixedSize = data.fixedSize === undefined ? false : data.fixedSize;
    data.powerOfTwo = data.powerOfTwo === undefined ? false : data.powerOfTwo;
    data.padding = data.padding === undefined ? 0 : data.padding;
    data.extrude = data.extrude === undefined ? 0 : data.extrude;
    data.allowRotation = data.allowRotation === undefined ? true : data.allowRotation;
    data.allowTrim = data.allowTrim === undefined ? true : data.allowTrim;
    data.trimMode = data.trimMode === undefined ? "trim" : data.trimMode;
    data.alphaThreshold = data.alphaThreshold || 0;
    data.detectIdentical = data.detectIdentical === undefined ? true : data.detectIdentical;
    data.packer = getPackerByType(data.packer!) ? data.packer : packers[0].type;

    let methodValid = false;
    const packer = getPackerByType(data.packer!)!;
    const packerMethods = Object.keys(packer.methods);
    for (const method of packerMethods) {
      if (method == data.packerMethod) {
        methodValid = true;
        break;
      }
    }

    if (!methodValid) data.packerMethod = packerMethods[0];

    return data as IPackOptionsFull;
  }

  saveOptions(force: boolean = false): void {
    if (PLATFORM === "web" || force) {
      Storage.save(STORAGE_OPTIONS_KEY, this.packOptions);
    }
  }

  componentDidMount(): void {
    this.updateEditCustomTemplateButton();
    this.emitChanges();
  }

  updatePackOptions(): void {
    const data: IPackOptionsForm = {};

    data.textureName = this.textureNameRef.current!.value;
    data.textureFormat = this.textureFormatRef.current!.value;
    data.removeFileExtension = this.removeFileExtensionRef.current!.checked;
    data.prependFolderName = this.prependFolderNameRef.current!.checked;
    data.base64Export = this.base64ExportRef.current!.checked;
    data.tinify = this.tinifyRef.current!.checked;
    data.tinifyKey = this.tinifyKeyRef.current!.value;
    data.scale = Number(this.scaleRef.current!.value);
    data.filter = this.filterRef.current!.value;
    data.exporter = this.exporterRef.current!.value;
    data.fileName = this.fileNameRef.current!.value;
    data.savePath = this.savePathRef.current!.value;
    data.width = Number(this.widthRef.current!.value) || 0;
    data.height = Number(this.heightRef.current!.value) || 0;
    data.fixedSize = this.fixedSizeRef.current!.checked;
    data.powerOfTwo = this.powerOfTwoRef.current!.checked;
    data.padding = Number(this.paddingRef.current!.value) || 0;
    data.extrude = Number(this.extrudeRef.current!.value) || 0;
    data.allowRotation = this.allowRotationRef.current!.checked;
    data.allowTrim = this.allowTrimRef.current!.checked;
    data.trimMode = this.trimModeRef.current!.value;
    data.alphaThreshold = this.alphaThresholdRef.current!.value;
    data.detectIdentical = this.detectIdenticalRef.current!.checked;
    data.packer = this.packerRef.current!.value;
    data.packerMethod = this.packerMethodRef.current!.selectRef.current!.value;

    this.packOptions = this.applyOptionsDefaults(data);
  }

  refreshPackOptions(): void {
    this.textureNameRef.current!.value = this.packOptions.textureName;
    this.textureFormatRef.current!.value = this.packOptions.textureFormat;
    this.removeFileExtensionRef.current!.checked = this.packOptions.removeFileExtension;
    this.prependFolderNameRef.current!.checked = this.packOptions.prependFolderName;
    this.base64ExportRef.current!.checked = this.packOptions.base64Export;
    this.tinifyRef.current!.checked = this.packOptions.tinify;
    this.tinifyKeyRef.current!.value = this.packOptions.tinifyKey;
    this.scaleRef.current!.value = String(Number(this.packOptions.scale));
    this.filterRef.current!.value = this.packOptions.filter;
    this.exporterRef.current!.value = this.packOptions.exporter;
    this.fileNameRef.current!.value = this.packOptions.fileName;
    this.savePathRef.current!.value = this.packOptions.savePath;
    this.widthRef.current!.value = String(Number(this.packOptions.width) || 0);
    this.heightRef.current!.value = String(Number(this.packOptions.height) || 0);
    this.fixedSizeRef.current!.checked = this.packOptions.fixedSize;
    this.powerOfTwoRef.current!.checked = this.packOptions.powerOfTwo;
    this.paddingRef.current!.value = String(Number(this.packOptions.padding) || 0);
    this.extrudeRef.current!.value = String(Number(this.packOptions.extrude) || 0);
    this.allowRotationRef.current!.checked = this.packOptions.allowRotation;
    this.allowTrimRef.current!.checked = this.packOptions.allowTrim;
    this.trimModeRef.current!.value = this.packOptions.trimMode;
    this.alphaThresholdRef.current!.value = String(this.packOptions.alphaThreshold || 0);
    this.detectIdenticalRef.current!.checked = this.packOptions.detectIdentical;
    this.packerRef.current!.value = this.packOptions.packer;
    this.packerMethodRef.current!.selectRef.current!.value = this.packOptions.packerMethod;
  }

  getPackOptions(): IPackOptions {
    const data = Object.assign({}, this.packOptions) as unknown as IPackOptions;
    data.exporter = getExporterByType(this.packOptions.exporter)!;
    data.packer = getPackerByType(this.packOptions.packer)!;
    return data;
  }

  emitChanges(): void {
    Observer.emit(GLOBAL_EVENT.PACK_OPTIONS_CHANGED, this.getPackOptions());
  }

  onPackerChange(e: React.ChangeEvent<HTMLSelectElement>): void {
    this.setState({ packer: e.target.value });
    this.onPropChanged();
  }

  onPropChanged(): void {
    this.updatePackOptions();
    this.saveOptions();

    this.emitChanges();
  }

  onExporterChanged(): void {
    const exporter = getExporterByType(this.exporterRef.current!.value)!;
    const allowTrimInput = this.allowTrimRef.current!;
    const allowRotationInput = this.allowRotationRef.current!;

    const doRefresh = allowTrimInput.checked !== exporter.allowTrim || allowRotationInput.checked !== exporter.allowRotation;

    allowTrimInput.checked = exporter.allowTrim;
    allowRotationInput.checked = exporter.allowRotation;

    this.updateEditCustomTemplateButton();

    this.onExporterPropChanged();
    if (doRefresh) this.onPropChanged();
  }

  updateEditCustomTemplateButton(): void {
    const exporter = getExporterByType(this.exporterRef.current!.value)!;
    this.editCustomFormatRef.current!.style.visibility = exporter.type === "custom" ? "visible" : "hidden";
  }

  onExporterPropChanged(): void {
    this.updatePackOptions();
    this.saveOptions();

    Observer.emit(GLOBAL_EVENT.PACK_EXPORTER_CHANGED, this.getPackOptions());
  }

  // Note: shadows React.Component.forceUpdate, kept from the original code.
  forceUpdate(e?: any): void {
    if (e) {
      const key = e.keyCode || e.which;
      if (key === 13) this.onPropChanged();
    }
  }

  startExport(): void {
    Observer.emit(GLOBAL_EVENT.START_EXPORT);
  }

  editCustomExporter(): void {
    Observer.emit(GLOBAL_EVENT.SHOW_EDIT_CUSTOM_EXPORTER);
  }

  selectSavePath(): void {
    const dir = FileSystem.selectFolder();
    if (dir) {
      this.savePathRef.current!.value = dir;
      this.onExporterPropChanged();
    }
  }

  render(): React.ReactElement {
    const exporter = getExporterByType(this.packOptions.exporter)!;
    const allowRotation = this.packOptions.allowRotation && exporter.allowRotation;
    const exporterRotationDisabled = !exporter.allowRotation;
    const allowTrim = this.packOptions.allowTrim && exporter.allowTrim;
    const exporterTrimDisabled = !exporter.allowTrim;

    return (
      <div className="props-list back-white">
        <div className="pack-properties-containter">
          <table>
            <tbody>
              <tr title="Texture name for export">
                <td>Texture name:</td>
                <td>
                  <input ref={this.textureNameRef} type="text" className="border-color-gray" defaultValue={this.packOptions.textureName} onBlur={this.onExporterPropChanged} />
                </td>
                <td></td>
              </tr>
              <tr title="Texture format for export">
                <td>Texture format:</td>
                <td>
                  <select ref={this.textureFormatRef} className="border-color-gray" defaultValue={this.packOptions.textureFormat} onChange={this.onExporterChanged}>
                    <option value="png">png</option>
                    <option value="jpg">jpg</option>
                  </select>
                </td>
                <td></td>
              </tr>
              <tr title="Remove file ext in sprites name">
                <td>Remove file ext:</td>
                <td>
                  <input ref={this.removeFileExtensionRef} className="border-color-gray" type="checkbox" defaultChecked={this.packOptions.removeFileExtension} onChange={this.onExporterPropChanged} />
                </td>
                <td></td>
              </tr>
              <tr title="Prepend folder name to file name">
                <td>Prepend folder name:</td>
                <td>
                  <input ref={this.prependFolderNameRef} className="border-color-gray" type="checkbox" defaultChecked={this.packOptions.prependFolderName} onChange={this.onExporterPropChanged} />
                </td>
                <td></td>
              </tr>
              <tr title="Export to base64 format (if possible)">
                <td>Export to base64</td>
                <td>
                  <input ref={this.base64ExportRef} className="border-color-gray" type="checkbox" defaultChecked={this.packOptions.base64Export} onChange={this.onExporterPropChanged} />
                </td>
                <td></td>
              </tr>
              <tr title="Tinify using https://tinypng.com" style={{ display: PLATFORM === "electron" ? "" : "none" }}>
                <td>Tinify</td>
                <td>
                  <input ref={this.tinifyRef} className="border-color-gray" type="checkbox" defaultChecked={this.packOptions.tinify} onChange={this.onExporterPropChanged} />
                </td>
                <td></td>
              </tr>
              <tr title="TinyPNG key https://tinypng.com/developers " style={{ display: PLATFORM === "electron" ? "" : "none" }}>
                <td>TinyPNG key</td>
                <td>
                  <input ref={this.tinifyKeyRef} type="text" className="border-color-gray" defaultValue={this.packOptions.tinifyKey} onBlur={this.onExporterPropChanged} />
                </td>
                <td></td>
              </tr>
              <tr title="Base texture scale">
                <td>Scale:</td>
                <td>
                  <input ref={this.scaleRef} type="number" min="0" className="border-color-gray" defaultValue={this.packOptions.scale} onBlur={this.onPropChanged} />
                </td>
                <td></td>
              </tr>
              <tr title="Filter for result texture">
                <td>Filter:</td>
                <td>
                  <select ref={this.filterRef} className="border-color-gray" onChange={this.onExporterChanged} defaultValue={this.packOptions.filter}>
                    {filters.map((node) => {
                      return (
                        <option key={"filter-" + node.type} defaultValue={node.type}>
                          {node.type}
                        </option>
                      );
                    })}
                  </select>
                </td>
                <td></td>
              </tr>
              <tr title="Export format">
                <td>Format:</td>
                <td>
                  <select ref={this.exporterRef} className="border-color-gray" onChange={this.onExporterChanged} defaultValue={this.packOptions.exporter}>
                    {exporters.map((node) => {
                      return (
                        <option key={"exporter-" + node.type} defaultValue={node.type}>
                          {node.type}
                        </option>
                      );
                    })}
                  </select>
                </td>
                <td>
                  <div className="edit-btn back-800" ref={this.editCustomFormatRef} onClick={this.editCustomExporter}></div>
                </td>
              </tr>
              <tr title="Result file name" style={{ display: PLATFORM === "web" ? "" : "none" }}>
                <td>File name:</td>
                <td>
                  <input ref={this.fileNameRef} className="border-color-gray" type="text" defaultValue={this.packOptions.fileName} onBlur={this.onExporterPropChanged} />
                </td>
                <td></td>
              </tr>
              <tr title="Path to save pack results" style={{ display: PLATFORM === "electron" ? "" : "none" }}>
                <td>Save path</td>
                <td>
                  <input ref={this.savePathRef} className="border-color-gray" type="text" defaultValue={this.packOptions.savePath} onBlur={this.onExporterPropChanged} />
                </td>
                <td>
                  <div className="folder-btn back-800" onClick={this.selectSavePath}></div>
                </td>
              </tr>
              <tr>
                <td colSpan={3} className="center-align">
                  <div className="btn back-800 border-color-gray color-white" onClick={this.startExport}>
                    Export
                  </div>
                </td>
              </tr>

              <tr title="Max texture width">
                <td>Width:</td>
                <td>
                  <input ref={this.widthRef} type="number" min="0" className="border-color-gray" defaultValue={this.packOptions.width} onBlur={this.onPropChanged} onKeyDown={this.forceUpdate} />
                </td>
                <td></td>
              </tr>
              <tr title="Max texture height">
                <td>Height:</td>
                <td>
                  <input ref={this.heightRef} type="number" min="0" className="border-color-gray" defaultValue={this.packOptions.height} onBlur={this.onPropChanged} onKeyDown={this.forceUpdate} />
                </td>
                <td></td>
              </tr>
              <tr title="Fixed texture size">
                <td>Fixed size:</td>
                <td>
                  <input ref={this.fixedSizeRef} type="checkbox" className="border-color-gray" onChange={this.onPropChanged} defaultChecked={this.packOptions.fixedSize} />
                </td>
                <td></td>
              </tr>
              <tr title="Power of two texture size ">
                <td>Power of two:</td>
                <td>
                  <input ref={this.powerOfTwoRef} type="checkbox" className="border-color-gray" onChange={this.onPropChanged} defaultChecked={this.packOptions.powerOfTwo} />
                </td>
                <td></td>
              </tr>
              <tr title="Sprites padding">
                <td>Padding:</td>
                <td>
                  <input ref={this.paddingRef} type="number" className="border-color-gray" defaultValue={this.packOptions.padding} min="0" onInput={this.onPropChanged} onKeyDown={this.forceUpdate} />
                </td>
                <td></td>
              </tr>
              <tr title="Sprites border pixels extrude size">
                <td>Extrude:</td>
                <td>
                  <input ref={this.extrudeRef} type="number" className="border-color-gray" defaultValue={this.packOptions.extrude} min="0" onInput={this.onPropChanged} onKeyDown={this.forceUpdate} />
                </td>
                <td></td>
              </tr>
              <tr title="Allow sprites rotation">
                <td>Allow rotation:</td>
                <td>
                  <input ref={this.allowRotationRef} type="checkbox" className="border-color-gray" onChange={this.onPropChanged} defaultChecked={allowRotation} disabled={exporterRotationDisabled} />
                </td>
                <td></td>
              </tr>
              <tr title="Allow sprites trim">
                <td>Allow trim:</td>
                <td>
                  <input ref={this.allowTrimRef} type="checkbox" className="border-color-gray" onChange={this.onPropChanged} defaultChecked={allowTrim} disabled={exporterTrimDisabled} />
                </td>
                <td></td>
              </tr>
              <tr title="Trim mode variants">
                <td>Trim mode:</td>
                <td>
                  <select
                    ref={this.trimModeRef}
                    className="border-color-gray"
                    onChange={this.onPropChanged}
                    defaultValue={this.packOptions.trimMode}
                    disabled={exporterTrimDisabled || !this.packOptions.allowTrim}
                  >
                    <option value="trim">trim</option>
                    <option value="crop">crop</option>
                  </select>
                </td>
                <td></td>
              </tr>
              <tr title="Alpha threshold value">
                <td>Alpha threshold:</td>
                <td>
                  <input
                    ref={this.alphaThresholdRef}
                    type="number"
                    className="border-color-gray"
                    defaultValue={this.packOptions.alphaThreshold}
                    min="0"
                    max="255"
                    onBlur={this.onPropChanged}
                    onKeyDown={this.forceUpdate}
                  />
                </td>
                <td></td>
              </tr>
              <tr title="Detect identical sprites">
                <td>Detect identical:</td>
                <td>
                  <input ref={this.detectIdenticalRef} type="checkbox" className="border-color-gray" onChange={this.onPropChanged} defaultChecked={this.packOptions.detectIdentical} />
                </td>
                <td></td>
              </tr>
              <tr title="Packer">
                <td>Packer:</td>
                <td>
                  <select ref={this.packerRef} className="border-color-gray" onChange={this.onPackerChange} defaultValue={this.packOptions.packer}>
                    {packers.map((node) => {
                      return (
                        <option key={"packer-" + node.type} defaultValue={node.type}>
                          {node.type}
                        </option>
                      );
                    })}
                  </select>
                </td>
                <td></td>
              </tr>
              <tr title="Packer method">
                <td>Method:</td>
                <td>
                  <PackerMethods ref={this.packerMethodRef} packer={this.state.packer} defaultMethod={this.packOptions.packerMethod} handler={this.onPropChanged} />
                </td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  }
}

interface IPackerMethodsProps {
  packer: string;
  defaultMethod: string;
  handler: () => void;
}

class PackerMethods extends React.Component<IPackerMethodsProps> {
  // Exposes the root select element (the original read it via findDOMNode).
  public selectRef = React.createRef<HTMLSelectElement>();

  render(): React.ReactElement {
    const packer = getPackerByType(this.props.packer);

    if (!packer) {
      throw new Error("Unknown packer " + this.props.packer);
    }

    const items: React.ReactElement[] = [];

    const methods = Object.keys(packer.methods);
    for (const item of methods) {
      items.push(
        <option value={item} key={"packer-method-" + item}>
          {item}
        </option>,
      );
    }

    return (
      <select ref={this.selectRef} onChange={this.props.handler} className="border-color-gray" defaultValue={this.props.defaultMethod}>
        {items}
      </select>
    );
  }
}

export default PackProperties;
