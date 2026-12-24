<script module lang="ts">
  // Defined at build time (vite.config.ts defines PLATFORM as "web").
  declare const PLATFORM: string;
</script>

<script lang="ts">
  import { onDestroy, onMount } from "svelte";

  import LocalImagesLoader from "../utils/LocalImagesLoader.ts";
  import ZipLoader from "../utils/ZipLoader.ts";
  import { findNameClashes, mergeImages } from "../utils/mergeImages.ts";

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import ImagesTree from "./ImagesTree.svelte";

  import { smartSortImages } from "../utils/common.ts";

  import type { IImageItem, IImagesMap, IImagesTreeItem } from "./types.ts";

  /** Payload of the IMAGE_ITEM_SELECTED event. */
  interface IImageItemSelectedEvent {
    isFolder: boolean;
    path: string;
    ctrlKey: boolean;
    shiftKey: boolean;
  }

  // The images map is mutated in place: the selection flags live on the image
  // objects themselves, which the packer and renderer read by identity.
  // `version` is bumped after every mutation to trigger a re-render,
  // mirroring the setState calls of the React original.
  let images: IImagesMap = {};
  let version = $state(0);

  let imagesTreeEl: HTMLDivElement;
  // The drop help element sits inside an {#if} block, so its bind:this
  // binding can update; $state is required (DOM elements are not proxied).
  let dropHelpEl = $state<HTMLDivElement | undefined>(undefined);
  let addImagesInput: HTMLInputElement;
  let addZipInput: HTMLInputElement;

  function rerender(): void {
    version++;
  }

  let tree = $derived.by(() => {
    void version;
    return getImagesTree();
  });

  let isEmpty = $derived.by(() => {
    void version;
    return Object.keys(images).length === 0;
  });

  let imageCount = $derived.by(() => {
    void version;
    return Object.keys(images).length;
  });

  const handleKeys = (e: KeyboardEvent): void => {
    if (e) {
      const key = e.keyCode || e.which;
      if (key === 65 && e.ctrlKey) selectAllImages();
    }
  };

  window.addEventListener("keydown", handleKeys, false);
  Observer.on(GLOBAL_EVENT.IMAGE_ITEM_SELECTED, handleImageItemSelected);
  Observer.on(GLOBAL_EVENT.IMAGE_CLEAR_SELECTION, handleImageClearSelection);

  onDestroy(() => {
    window.removeEventListener("keydown", handleKeys, false);
    Observer.off(GLOBAL_EVENT.IMAGE_ITEM_SELECTED, handleImageItemSelected);
    Observer.off(GLOBAL_EVENT.IMAGE_CLEAR_SELECTION, handleImageClearSelection);
  });

  onMount(() => {
    const dropZone = imagesTreeEl;

    if (dropZone) {
      dropZone.ondrop = onFilesDrop;

      dropZone.ondragover = () => {
        const help = dropHelpEl;
        if (help) help.className = "empty-state dragover";
        return false;
      };

      dropZone.ondragleave = () => {
        const help = dropHelpEl;
        if (help) help.className = "empty-state";
        return false;
      };
    }

    return () => {
      if (dropZone) {
        dropZone.ondrop = null;
        dropZone.ondragover = null;
        dropZone.ondragleave = null;
      }
    };
  });

  function setImages(newImages: IImagesMap): void {
    images = newImages;
    rerender();
    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, images);
  }

  function onFilesDrop(e: DragEvent): boolean {
    e.preventDefault();

    const dataTransfer = e.dataTransfer;
    if (dataTransfer && dataTransfer.files.length) {
      const loader = new LocalImagesLoader();
      loader.load(dataTransfer.files, null, (data) => loadImagesComplete(data));
    }

    return false;
  }

  function addImages(e: Event): void {
    const input = e.target as HTMLInputElement;
    const files = input.files;

    if (files && files.length) {
      Observer.emit(GLOBAL_EVENT.SHOW_SHADER);

      const loader = new LocalImagesLoader();
      loader.load(files, null, (data) => loadImagesComplete(data));
    }
  }

  function addZip(e: Event): void {
    const input = e.target as HTMLInputElement;
    const files = input.files;
    const file = files ? files[0] : undefined;

    if (file) {
      Observer.emit(GLOBAL_EVENT.SHOW_SHADER);

      const loader = new ZipLoader();
      loader.load(file, null, (data) => loadImagesComplete(data));
    }
  }

  function loadImagesComplete(data: Record<string, IImageItem> = {}): void {
    Observer.emit(GLOBAL_EVENT.HIDE_SHADER);

    if (PLATFORM === "web") {
      addImagesInput.value = "";
      addZipInput.value = "";
    }

    if (!Object.keys(data).length) return;

    const clashes = findNameClashes(images, data);
    if (!clashes.length) {
      addLoadedImages(data, false);
      return;
    }

    const buttons = {
      keep: { caption: "KEEP BOTH", callback: () => addLoadedImages(data, true) },
      replace: { caption: "REPLACE", callback: () => addLoadedImages(data, false) },
    };
    Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, `Already in the list with different content: ${clashes.join(", ")}`, buttons);
  }

  function addLoadedImages(data: Record<string, IImageItem>, keepBoth: boolean): void {
    images = sortImages(mergeImages(images, data, keepBoth));

    rerender();
    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, images);
  }

  function sortImages(source: IImagesMap): IImagesMap {
    const names = Object.keys(source);
    names.sort(smartSortImages);

    const sorted: IImagesMap = {};

    for (const name of names) {
      sorted[name] = source[name];
    }

    return sorted;
  }

  function clear(): void {
    const keys = Object.keys(images);
    if (keys.length) {
      const buttons = {
        yes: { caption: "YES", callback: doClear },
        no: { caption: "NO" },
      };

      Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, "Really clear all images?", buttons);
    }
  }

  function doClear(): void {
    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, {});
    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_SELECTED_CHANGED, []);
    images = {};
    rerender();
  }

  function selectAllImages(): void {
    for (const key in images) {
      images[key].selected = true;
    }

    rerender();
    emitSelectedChanges();
  }

  function removeImagesSelect(): void {
    for (const key in images) {
      images[key].selected = false;
    }
  }

  function getCurrentImage(): IImageItem | null {
    for (const key in images) {
      if (images[key].current) return images[key];
    }

    return null;
  }

  function getImageIx(image: IImageItem): number {
    let ix = 0;

    for (const key in images) {
      if (images[key] === image) return ix;
      ix++;
    }

    return -1;
  }

  function bulkSelectImages(to: IImageItem): void {
    const current = getCurrentImage();
    if (!current) {
      to.selected = true;
      return;
    }

    const fromIx = getImageIx(current);
    const toIx = getImageIx(to);

    let ix = 0;
    for (const key in images) {
      if (fromIx < toIx && ix >= fromIx && ix <= toIx) images[key].selected = true;
      if (fromIx > toIx && ix <= fromIx && ix >= toIx) images[key].selected = true;
      ix++;
    }
  }

  function selectImagesFolder(path: string, selected: boolean): void {
    let first = false;
    for (const key in images) {
      if (key.substr(0, path.length + 1) === path + "/") {
        if (!first) {
          first = true;
          clearCurrentImage();
          images[key].current = true;
        }
        images[key].selected = selected;
      }
    }
  }

  function clearCurrentImage(): void {
    for (const key in images) {
      images[key].current = false;
    }
  }

  function getFirstImageInFolder(path: string): IImageItem | null {
    for (const key in images) {
      if (key.substr(0, path.length + 1) === path + "/") return images[key];
    }

    return null;
  }

  function getLastImageInFolder(path: string): IImageItem | null {
    let ret: IImageItem | null = null;
    for (const key in images) {
      if (key.substr(0, path.length + 1) === path + "/") ret = images[key];
    }

    return ret;
  }

  function handleImageItemSelected(e: IImageItemSelectedEvent): void {
    const path = e.path;

    if (e.isFolder) {
      if (e.ctrlKey) {
        selectImagesFolder(path, true);
      } else if (e.shiftKey) {
        let to = getLastImageInFolder(path);
        if (to) bulkSelectImages(to);

        to = getFirstImageInFolder(path);
        if (to) {
          bulkSelectImages(to);
          clearCurrentImage();
          to.current = true;
        }
      } else {
        removeImagesSelect();
        selectImagesFolder(path, true);
      }
    } else {
      const image = images[path];
      if (image) {
        if (e.ctrlKey) {
          image.selected = !image.selected;
        } else if (e.shiftKey) {
          bulkSelectImages(image);
        } else {
          removeImagesSelect();
          image.selected = true;
        }

        clearCurrentImage();
        image.current = true;
      }
    }

    rerender();

    emitSelectedChanges();
  }

  function handleImageClearSelection(): void {
    removeImagesSelect();
    clearCurrentImage();
    rerender();
    emitSelectedChanges();
  }

  function emitSelectedChanges(): void {
    const selected: string[] = [];

    for (const key in images) {
      if (images[key].selected) selected.push(key);
    }

    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_SELECTED_CHANGED, selected);
  }

  function createImagesFolder(name: string = "", path: string = ""): IImagesTreeItem {
    return {
      isFolder: true,
      selected: false,
      name: name,
      path: path,
      items: [],
    };
  }

  function getImageSubFolder(root: IImagesTreeItem, parts: string[]): IImagesTreeItem {
    parts = parts.slice();

    let folder: IImagesTreeItem | null = null;

    while (parts.length) {
      const name = parts.shift()!;

      folder = null;

      for (const item of root.items!) {
        if (item.isFolder && item.name === name) {
          folder = item;
          break;
        }
      }

      if (!folder) {
        const p: string[] = [];
        if (root.path) p.unshift(root.path);
        p.push(name);

        folder = createImagesFolder(name, p.join("/"));
        root.items!.push(folder);
      }

      root = folder;
    }

    return folder || root;
  }

  function getImagesTree(): IImagesTreeItem {
    const res = createImagesFolder();

    const keys = Object.keys(images);

    for (const key of keys) {
      const parts = key.split("/");
      const name = parts.pop()!;
      const folder = getImageSubFolder(res, parts);

      folder.items!.push({
        img: images[key],
        path: key,
        name: name,
      });

      if (images[key].selected) folder.selected = true;
    }

    return res;
  }

  function deleteSelectedImages(): void {
    let deletedCount = 0;

    const keys = Object.keys(images);
    for (const key of keys) {
      if (images[key].selected) {
        deletedCount++;
        delete images[key];
      }
    }

    if (deletedCount > 0) {
      images = sortImages(images);

      rerender();
      Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, images);
    }
  }
</script>

<div class="images-list">
  <div class="panel-header">
    <span class="panel-title">Images</span>
    <span class="count-badge">{imageCount}</span>
  </div>

  <div class="toolbar">
    <div class="btn file-upload" title="Add images">
      Add Images
      <input
        type="file"
        bind:this={addImagesInput}
        multiple
        accept="image/png,image/jpg,image/jpeg,image/gif"
        onchange={addImages}
      />
    </div>

    <div class="btn file-upload" title="Add zipped images">
      Add ZIP
      <input
        type="file"
        bind:this={addZipInput}
        accept=".zip,application/octet-stream,application/zip,application/x-zip,application/x-zip-compressed"
        onchange={addZip}
      />
    </div>

    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div class="btn" onclick={deleteSelectedImages} title="Delete selected images">Delete</div>
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div class="btn" onclick={clear} title="Clear all images">Clear</div>
  </div>

  <div bind:this={imagesTreeEl} class="tree-container">
    <ImagesTree data={tree} />
    {#if isEmpty}
      <div bind:this={dropHelpEl} class="empty-state">
        <div class="empty-state-title">Drag and drop images here</div>
        <div class="empty-state-sub">or click Add Images</div>
      </div>
    {/if}
  </div>
</div>

<!-- svelte-ignore css_unused_selector (.empty-state.dragover is toggled
     imperatively by the drop handlers via dropHelpEl.className) -->
<style>
  .images-list {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    background: var(--pane-bg);
    border: var(--border-hairline) solid var(--window-border);
  }

  .panel-header {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-2);
    border-bottom: var(--border-hairline) solid var(--window-border);
  }

  .panel-title {
    font-size: var(--font-size-body);
    font-weight: var(--font-weight-semibold);
    color: var(--text-default);
  }

  .count-badge {
    font-size: var(--font-size-small);
    line-height: var(--line-height-mini);
    color: var(--text-muted);
    background: var(--pane-bg-alt);
    border-radius: var(--radius-small);
    padding: 0 var(--space-1);
  }

  .toolbar {
    display: flex;
    gap: var(--space-1);
    padding: var(--space-1) var(--space-2);
    border-bottom: var(--border-hairline) solid var(--window-border);
  }

  .btn {
    display: inline-flex;
    align-items: center;
    height: var(--button-height-mini);
    padding: var(--field-row-gap) var(--space-2);
    background: var(--button-bg);
    border: var(--border-hairline) solid var(--button-border);
    border-radius: var(--radius-small);
    color: var(--button-text);
    font-size: var(--font-size-small);
    cursor: pointer;
    user-select: none;
  }

  .btn:hover {
    background: var(--button-hover);
  }

  /* Hidden file input stretched over the button, same pattern as before:
     clicking anywhere on the button opens the file picker. */
  .file-upload {
    position: relative;
  }

  .file-upload input[type="file"] {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }

  .tree-container {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: var(--space-1);
  }

  .empty-state {
    color: var(--text-muted);
    text-align: center;
    padding: var(--space-6);
    border: var(--border-hairline) dashed var(--window-border);
    margin: var(--space-4);
    border-radius: var(--radius-small);
  }

  .empty-state.dragover {
    border-color: var(--input-focus-border);
    background: var(--row-hover);
  }

  .empty-state-title {
    font-size: var(--font-size-body);
  }

  .empty-state-sub {
    font-size: var(--font-size-small);
    margin-top: var(--space-1);
  }
</style>
