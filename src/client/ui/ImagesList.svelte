<script module lang="ts">
  // Defined at build time (vite.config.ts defines PLATFORM as "web").
  declare const PLATFORM: string;
</script>

<script lang="ts">
  import { onDestroy, onMount } from "svelte";

  import LocalImagesLoader from "../utils/LocalImagesLoader.ts";
  import ZipLoader from "../utils/ZipLoader.ts";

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
        if (help) help.className = "image-drop-help selected";
        return false;
      };

      dropZone.ondragleave = () => {
        const help = dropHelpEl;
        if (help) help.className = "image-drop-help";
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

    const names = Object.keys(data);

    if (names.length) {
      for (const name of names) {
        images[name] = data[name];
      }

      images = sortImages(images);

      rerender();
      Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, images);
    }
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

<div class="images-list border-color-gray back-white">
  <div class="images-controllers border-color-gray">
    <span>
      <div class="btn back-800 border-color-gray color-white file-upload" title="Add images">
        Add images
        <input type="file" bind:this={addImagesInput} multiple accept="image/png,image/jpg,image/jpeg,image/gif" onchange={addImages} />
      </div>

      <div class="btn back-800 border-color-gray color-white file-upload" title="Add zipped images">
        Add ZIP
        <input type="file" bind:this={addZipInput} accept=".zip,application/octet-stream,application/zip,application/x-zip,application/x-zip-compressed" onchange={addZip} />
      </div>
    </span>

    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div class="btn back-800 border-color-gray color-white" onclick={deleteSelectedImages} title="Delete selected images">Delete</div>
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div class="btn back-800 border-color-gray color-white" onclick={clear} title="Clear all images">Clear</div>

    <hr />
  </div>

  <div bind:this={imagesTreeEl} class="images-tree">
    <ImagesTree data={tree} />
    {#if isEmpty}
      <div bind:this={dropHelpEl} class="image-drop-help">or drag'n'drop images here</div>
    {/if}
  </div>
</div>
