<script module lang="ts">
  // Defined at build time (vite define sets PLATFORM to "web").
  // Declared in a module script so it stays a top-level ambient declaration.
  declare const PLATFORM: string;
</script>

<script lang="ts">
  import { onMount } from "svelte";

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

  // DOM refs (React createRef -> bind:this). Assigned at mount, read in handlers.
  let textureNameRef: HTMLInputElement;
  let textureFormatRef: HTMLSelectElement;
  let removeFileExtensionRef: HTMLInputElement;
  let prependFolderNameRef: HTMLInputElement;
  let base64ExportRef: HTMLInputElement;
  let tinifyRef: HTMLInputElement;
  let tinifyKeyRef: HTMLInputElement;
  let scaleRef: HTMLInputElement;
  let filterRef: HTMLSelectElement;
  let exporterRef: HTMLSelectElement;
  let editCustomFormatRef: HTMLDivElement;
  let fileNameRef: HTMLInputElement;
  let savePathRef: HTMLInputElement;
  let widthRef: HTMLInputElement;
  let heightRef: HTMLInputElement;
  let fixedSizeRef: HTMLInputElement;
  let powerOfTwoRef: HTMLInputElement;
  let paddingRef: HTMLInputElement;
  let extrudeRef: HTMLInputElement;
  let allowRotationRef: HTMLInputElement;
  let allowTrimRef: HTMLInputElement;
  let trimModeRef: HTMLSelectElement;
  let alphaThresholdRef: HTMLInputElement;
  let detectIdenticalRef: HTMLInputElement;
  let packerRef: HTMLSelectElement;
  let methodSelect: HTMLSelectElement;

  // Constructor equivalents: load persisted options, then the custom exporter
  // definition (which mutates the shared "custom" exporter entry).
  // Deliberately not $state: the original mutates packOptions without
  // re-rendering (React only re-renders on packer setState and parent renders).
  // svelte-ignore non_reactive_update
  let packOptions: IPackOptionsFull = loadOptions();
  loadCustomExporter();

  // Mount-time snapshot. packOptions is only ever replaced, never mutated in
  // place, so this reference keeps the first-render values forever. React
  // applies defaultValue/defaultChecked only when an element is created; these
  // constants keep the template expressions at the mount values so the compiled
  // attribute effects re-run as exact no-ops.
  const initialOptions = packOptions;
  const initialExporter = getExporterByType(initialOptions.exporter)!;
  const initialAllowRotation = initialOptions.allowRotation && initialExporter.allowRotation;
  const initialAllowTrim = initialOptions.allowTrim && initialExporter.allowTrim;

  // React state.packer: the only setState in the original component.
  let packer = $state(packOptions.packer);

  // React re-renders PackProperties when the packer select changes (setState)
  // and whenever MainLayout re-renders, which the pack cycle drives through
  // SHOW_SHADER/HIDE_SHADER (subscribed in onMount below). These render-time
  // values re-evaluate at exactly those moments and always read the current
  // packOptions, exactly like React's render().
  let renderTick = $state(0);
  let view = $derived.by(() => computeView(packer, renderTick));

  function loadCustomExporter(): void {
    const data = Storage.load(STORAGE_CUSTOM_EXPORTER_KEY);
    if (data) {
      const exporter = getExporterByType("custom")!;
      exporter.allowTrim = data.allowTrim;
      exporter.allowRotation = data.allowRotation;
      exporter.fileExt = data.fileExt;
      exporter.content = data.content;
    }
  }

  function loadOptions(): IPackOptionsFull {
    return applyOptionsDefaults(Storage.load(STORAGE_OPTIONS_KEY));
  }

  function applyOptionsDefaults(data: IPackOptionsForm | null): IPackOptionsFull {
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
    const packerDef = getPackerByType(data.packer!)!;
    const packerMethods = Object.keys(packerDef.methods);
    for (const method of packerMethods) {
      if (method == data.packerMethod) {
        methodValid = true;
        break;
      }
    }

    if (!methodValid) data.packerMethod = packerMethods[0];

    return data as IPackOptionsFull;
  }

  function saveOptions(force: boolean = false): void {
    if (PLATFORM === "web" || force) {
      Storage.save(STORAGE_OPTIONS_KEY, packOptions);
    }
  }

  function updatePackOptions(): void {
    const data: IPackOptionsForm = {};

    data.textureName = textureNameRef.value;
    data.textureFormat = textureFormatRef.value;
    data.removeFileExtension = removeFileExtensionRef.checked;
    data.prependFolderName = prependFolderNameRef.checked;
    data.base64Export = base64ExportRef.checked;
    data.tinify = tinifyRef.checked;
    data.tinifyKey = tinifyKeyRef.value;
    data.scale = Number(scaleRef.value);
    data.filter = filterRef.value;
    data.exporter = exporterRef.value;
    data.fileName = fileNameRef.value;
    data.savePath = savePathRef.value;
    data.width = Number(widthRef.value) || 0;
    data.height = Number(heightRef.value) || 0;
    data.fixedSize = fixedSizeRef.checked;
    data.powerOfTwo = powerOfTwoRef.checked;
    data.padding = Number(paddingRef.value) || 0;
    data.extrude = Number(extrudeRef.value) || 0;
    data.allowRotation = allowRotationRef.checked;
    data.allowTrim = allowTrimRef.checked;
    data.trimMode = trimModeRef.value;
    data.alphaThreshold = alphaThresholdRef.value;
    data.detectIdentical = detectIdenticalRef.checked;
    data.packer = packerRef.value;
    data.packerMethod = methodSelect.value;

    packOptions = applyOptionsDefaults(data);
  }

  function refreshPackOptions(): void {
    textureNameRef.value = packOptions.textureName;
    textureFormatRef.value = packOptions.textureFormat;
    removeFileExtensionRef.checked = packOptions.removeFileExtension;
    prependFolderNameRef.checked = packOptions.prependFolderName;
    base64ExportRef.checked = packOptions.base64Export;
    tinifyRef.checked = packOptions.tinify;
    tinifyKeyRef.value = packOptions.tinifyKey;
    scaleRef.value = String(Number(packOptions.scale));
    filterRef.value = packOptions.filter;
    exporterRef.value = packOptions.exporter;
    fileNameRef.value = packOptions.fileName;
    savePathRef.value = packOptions.savePath;
    widthRef.value = String(Number(packOptions.width) || 0);
    heightRef.value = String(Number(packOptions.height) || 0);
    fixedSizeRef.checked = packOptions.fixedSize;
    powerOfTwoRef.checked = packOptions.powerOfTwo;
    paddingRef.value = String(Number(packOptions.padding) || 0);
    extrudeRef.value = String(Number(packOptions.extrude) || 0);
    allowRotationRef.checked = packOptions.allowRotation;
    allowTrimRef.checked = packOptions.allowTrim;
    trimModeRef.value = packOptions.trimMode;
    alphaThresholdRef.value = String(packOptions.alphaThreshold || 0);
    detectIdenticalRef.checked = packOptions.detectIdentical;
    packerRef.value = packOptions.packer;
    methodSelect.value = packOptions.packerMethod;
  }

  function getPackOptions(): IPackOptions {
    const data = Object.assign({}, packOptions) as unknown as IPackOptions;
    data.exporter = getExporterByType(packOptions.exporter)!;
    data.packer = getPackerByType(packOptions.packer)!;
    return data;
  }

  function emitChanges(): void {
    Observer.emit(GLOBAL_EVENT.PACK_OPTIONS_CHANGED, getPackOptions());
  }

  function onPackerChange(e: Event): void {
    packer = (e.target as HTMLSelectElement).value;
    onPropChanged();
  }

  function onPropChanged(): void {
    updatePackOptions();
    saveOptions();

    emitChanges();
  }

  function onExporterChanged(): void {
    const exporter = getExporterByType(exporterRef.value)!;
    const allowTrimInput = allowTrimRef;
    const allowRotationInput = allowRotationRef;

    const doRefresh = allowTrimInput.checked !== exporter.allowTrim || allowRotationInput.checked !== exporter.allowRotation;

    allowTrimInput.checked = exporter.allowTrim;
    allowRotationInput.checked = exporter.allowRotation;

    updateEditCustomTemplateButton();

    onExporterPropChanged();
    if (doRefresh) onPropChanged();
  }

  function updateEditCustomTemplateButton(): void {
    const exporter = getExporterByType(exporterRef.value)!;
    editCustomFormatRef.style.visibility = exporter.type === "custom" ? "visible" : "hidden";
  }

  function onExporterPropChanged(): void {
    updatePackOptions();
    saveOptions();

    Observer.emit(GLOBAL_EVENT.PACK_EXPORTER_CHANGED, getPackOptions());
  }

  // Enter-key commit. The original shadows React.Component.forceUpdate with
  // this handler (keyCode 13); it is an ordinary keydown handler here.
  function handleEnterKey(e: KeyboardEvent): void {
    const key = e.keyCode || e.which;
    if (key === 13) onPropChanged();
  }

  function startExport(): void {
    Observer.emit(GLOBAL_EVENT.START_EXPORT);
  }

  function editCustomExporter(): void {
    Observer.emit(GLOBAL_EVENT.SHOW_EDIT_CUSTOM_EXPORTER);
  }

  function selectSavePath(): void {
    const dir = FileSystem.selectFolder();
    if (dir) {
      savePathRef.value = dir;
      onExporterPropChanged();
    }
  }

  // PackerMethods.render equivalent: method names of the given packer.
  function getMethods(packerType: string): string[] {
    const packerDef = getPackerByType(packerType);
    if (!packerDef) {
      throw new Error("Unknown packer " + packerType);
    }
    return Object.keys(packerDef.methods);
  }

  // Render-time values; see the renderTick comment above. The parameters make
  // the derived re-evaluate exactly when React would re-render.
  function computeView(_packer: string, _renderTick: number): { exporterRotationDisabled: boolean; exporterTrimDisabled: boolean; trimModeDisabled: boolean } {
    const exporter = getExporterByType(packOptions.exporter)!;
    return {
      exporterRotationDisabled: !exporter.allowRotation,
      exporterTrimDisabled: !exporter.allowTrim,
      trimModeDisabled: !exporter.allowTrim || !packOptions.allowTrim,
    };
  }

  onMount(() => {
    // React re-renders PackProperties whenever MainLayout re-renders; the pack
    // cycle drives that through SHOW_SHADER/HIDE_SHADER. Bump the render tick on
    // those events so the render-time values update at the same points.
    const bumpRenderTick = (): void => {
      renderTick++;
    };
    Observer.on(GLOBAL_EVENT.SHOW_SHADER, bumpRenderTick);
    Observer.on(GLOBAL_EVENT.HIDE_SHADER, bumpRenderTick);

    // React applies defaultValue on the method select once at mount
    // (PackerMethods postMountWrapper -> updateOptions with setDefaultSelected)
    // and leaves later option changes to the browser fallback. Mirror that with
    // a one-time imperative set; no value attribute is rendered on the select.
    const initialMethod = initialOptions.packerMethod;
    const options = methodSelect.options;
    for (let i = 0; i < options.length; i++) {
      const option = options[i];
      if (option.value === initialMethod) {
        option.selected = true;
        option.defaultSelected = true;
        break;
      }
    }

    // componentDidMount equivalents, in the original order.
    updateEditCustomTemplateButton();
    emitChanges();

    return () => {
      Observer.off(GLOBAL_EVENT.SHOW_SHADER, bumpRenderTick);
      Observer.off(GLOBAL_EVENT.HIDE_SHADER, bumpRenderTick);
    };
  });

  // Imperative API of the original class component (no current callers).
  export function setOptions(data: IPackOptionsForm | null): void {
    packOptions = applyOptionsDefaults(data);
    saveOptions();
    refreshPackOptions();
    emitChanges();
  }
</script>

<div class="props-list back-white">
  <div class="pack-properties-containter">
    <table>
      <tbody>
        <tr title="Texture name for export">
          <td>Texture name:</td>
          <td>
            <input bind:this={textureNameRef} type="text" class="border-color-gray" defaultValue={initialOptions.textureName} onblur={onExporterPropChanged} />
          </td>
          <td></td>
        </tr>
        <tr title="Texture format for export">
          <td>Texture format:</td>
          <td>
            <select bind:this={textureFormatRef} class="border-color-gray" defaultValue={initialOptions.textureFormat} onchange={onExporterChanged}>
              <option value="png">png</option>
              <option value="jpg">jpg</option>
            </select>
          </td>
          <td></td>
        </tr>
        <tr title="Remove file ext in sprites name">
          <td>Remove file ext:</td>
          <td>
            <input bind:this={removeFileExtensionRef} class="border-color-gray" type="checkbox" defaultChecked={initialOptions.removeFileExtension} onchange={onExporterPropChanged} />
          </td>
          <td></td>
        </tr>
        <tr title="Prepend folder name to file name">
          <td>Prepend folder name:</td>
          <td>
            <input bind:this={prependFolderNameRef} class="border-color-gray" type="checkbox" defaultChecked={initialOptions.prependFolderName} onchange={onExporterPropChanged} />
          </td>
          <td></td>
        </tr>
        <tr title="Export to base64 format (if possible)">
          <td>Export to base64</td>
          <td>
            <input bind:this={base64ExportRef} class="border-color-gray" type="checkbox" defaultChecked={initialOptions.base64Export} onchange={onExporterPropChanged} />
          </td>
          <td></td>
        </tr>
        <tr title="Tinify using https://tinypng.com" style:display={PLATFORM === "electron" ? "" : "none"}>
          <td>Tinify</td>
          <td>
            <input bind:this={tinifyRef} class="border-color-gray" type="checkbox" defaultChecked={initialOptions.tinify} onchange={onExporterPropChanged} />
          </td>
          <td></td>
        </tr>
        <tr title="TinyPNG key https://tinypng.com/developers " style:display={PLATFORM === "electron" ? "" : "none"}>
          <td>TinyPNG key</td>
          <td>
            <input bind:this={tinifyKeyRef} type="text" class="border-color-gray" defaultValue={initialOptions.tinifyKey} onblur={onExporterPropChanged} />
          </td>
          <td></td>
        </tr>
        <tr title="Base texture scale">
          <td>Scale:</td>
          <td>
            <input bind:this={scaleRef} type="number" min="0" class="border-color-gray" defaultValue={String(initialOptions.scale)} onblur={onPropChanged} />
          </td>
          <td></td>
        </tr>
        <tr title="Filter for result texture">
          <td>Filter:</td>
          <td>
            <select bind:this={filterRef} class="border-color-gray" onchange={onExporterChanged} defaultValue={initialOptions.filter}>
              {#each filters as node (node.type)}
                <option>{node.type}</option>
              {/each}
            </select>
          </td>
          <td></td>
        </tr>
        <tr title="Export format">
          <td>Format:</td>
          <td>
            <select bind:this={exporterRef} class="border-color-gray" onchange={onExporterChanged} defaultValue={initialOptions.exporter}>
              {#each exporters as node (node.type)}
                <option>{node.type}</option>
              {/each}
            </select>
          </td>
          <td>
            <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
            <div bind:this={editCustomFormatRef} class="edit-btn back-800" onclick={editCustomExporter}></div>
          </td>
        </tr>
        <tr title="Result file name" style:display={PLATFORM === "web" ? "" : "none"}>
          <td>File name:</td>
          <td>
            <input bind:this={fileNameRef} class="border-color-gray" type="text" defaultValue={initialOptions.fileName} onblur={onExporterPropChanged} />
          </td>
          <td></td>
        </tr>
        <tr title="Path to save pack results" style:display={PLATFORM === "electron" ? "" : "none"}>
          <td>Save path</td>
          <td>
            <input bind:this={savePathRef} class="border-color-gray" type="text" defaultValue={initialOptions.savePath} onblur={onExporterPropChanged} />
          </td>
          <td>
            <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
            <div class="folder-btn back-800" onclick={selectSavePath}></div>
          </td>
        </tr>
        <tr>
          <td colspan={3} class="center-align">
            <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
            <div class="btn back-800 border-color-gray color-white" onclick={startExport}>Export</div>
          </td>
        </tr>
        <tr title="Max texture width">
          <td>Width:</td>
          <td>
            <input bind:this={widthRef} type="number" min="0" class="border-color-gray" defaultValue={String(initialOptions.width)} onblur={onPropChanged} onkeydown={handleEnterKey} />
          </td>
          <td></td>
        </tr>
        <tr title="Max texture height">
          <td>Height:</td>
          <td>
            <input bind:this={heightRef} type="number" min="0" class="border-color-gray" defaultValue={String(initialOptions.height)} onblur={onPropChanged} onkeydown={handleEnterKey} />
          </td>
          <td></td>
        </tr>
        <tr title="Fixed texture size">
          <td>Fixed size:</td>
          <td>
            <input bind:this={fixedSizeRef} type="checkbox" class="border-color-gray" onchange={onPropChanged} defaultChecked={initialOptions.fixedSize} />
          </td>
          <td></td>
        </tr>
        <tr title="Power of two texture size ">
          <td>Power of two:</td>
          <td>
            <input bind:this={powerOfTwoRef} type="checkbox" class="border-color-gray" onchange={onPropChanged} defaultChecked={initialOptions.powerOfTwo} />
          </td>
          <td></td>
        </tr>
        <tr title="Sprites padding">
          <td>Padding:</td>
          <td>
            <input bind:this={paddingRef} type="number" class="border-color-gray" defaultValue={String(initialOptions.padding)} min="0" oninput={onPropChanged} onkeydown={handleEnterKey} />
          </td>
          <td></td>
        </tr>
        <tr title="Sprites border pixels extrude size">
          <td>Extrude:</td>
          <td>
            <input bind:this={extrudeRef} type="number" class="border-color-gray" defaultValue={String(initialOptions.extrude)} min="0" oninput={onPropChanged} onkeydown={handleEnterKey} />
          </td>
          <td></td>
        </tr>
        <tr title="Allow sprites rotation">
          <td>Allow rotation:</td>
          <td>
            <input bind:this={allowRotationRef} type="checkbox" class="border-color-gray" onchange={onPropChanged} defaultChecked={initialAllowRotation} disabled={view.exporterRotationDisabled} />
          </td>
          <td></td>
        </tr>
        <tr title="Allow sprites trim">
          <td>Allow trim:</td>
          <td>
            <input bind:this={allowTrimRef} type="checkbox" class="border-color-gray" onchange={onPropChanged} defaultChecked={initialAllowTrim} disabled={view.exporterTrimDisabled} />
          </td>
          <td></td>
        </tr>
        <tr title="Trim mode variants">
          <td>Trim mode:</td>
          <td>
            <select bind:this={trimModeRef} class="border-color-gray" onchange={onPropChanged} defaultValue={initialOptions.trimMode} disabled={view.trimModeDisabled}>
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
              bind:this={alphaThresholdRef}
              type="number"
              class="border-color-gray"
              defaultValue={String(initialOptions.alphaThreshold)}
              min="0"
              max="255"
              onblur={onPropChanged}
              onkeydown={handleEnterKey}
            />
          </td>
          <td></td>
        </tr>
        <tr title="Detect identical sprites">
          <td>Detect identical:</td>
          <td>
            <input bind:this={detectIdenticalRef} type="checkbox" class="border-color-gray" onchange={onPropChanged} defaultChecked={initialOptions.detectIdentical} />
          </td>
          <td></td>
        </tr>
        <tr title="Packer">
          <td>Packer:</td>
          <td>
            <select bind:this={packerRef} class="border-color-gray" onchange={onPackerChange} defaultValue={initialOptions.packer}>
              {#each packers as node (node.type)}
                <option>{node.type}</option>
              {/each}
            </select>
          </td>
          <td></td>
        </tr>
        <tr title="Packer method">
          <td>Method:</td>
          <td>
            <select bind:this={methodSelect} onchange={onPropChanged} class="border-color-gray">
              {#each getMethods(packer) as item (item)}
                <option value={item}>{item}</option>
              {/each}
            </select>
          </td>
          <td></td>
        </tr>
      </tbody>
    </table>
  </div>
</div>
