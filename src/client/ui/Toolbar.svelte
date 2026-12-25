<script lang="ts">
  import { onDestroy } from "svelte";
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import { atlasReadout } from "./summary.ts";
  import type { IPackedSheetData } from "./types.ts";
  import appInfo from "../../../package.json";
  import Icon from "./Icon.svelte";

  function showSplitter(): void {
    Observer.emit(GLOBAL_EVENT.SHOW_SHEET_SPLITTER);
  }

  let readout = $state("No sprites");
  let failed = $state(false);

  function onPackComplete(sheets: IPackedSheetData[]): void {
    readout = atlasReadout(sheets);
    failed = false;
  }

  function onPackFailed(): void {
    readout = "Does not fit";
    failed = true;
  }

  Observer.on(GLOBAL_EVENT.PACK_COMPLETE, onPackComplete);
  Observer.on(GLOBAL_EVENT.PACK_FAILED, onPackFailed);

  onDestroy(() => {
    Observer.off(GLOBAL_EVENT.PACK_COMPLETE, onPackComplete);
    Observer.off(GLOBAL_EVENT.PACK_FAILED, onPackFailed);
  });
</script>

<header class="k-appbar">
  <Icon name="squares-four" />
  <span class="k-title">{appInfo.displayName}</span>
  <span class="k-meta k-wide">{appInfo.version}</span>
  <span class="k-sep" aria-hidden="true"></span>
  <button type="button" class="k-btn is-ghost" title="Cut an existing sprite sheet into separate images" onclick={showSplitter}><Icon name="scissors" />Split Sheet...</button>
  <span class="k-spacer"></span>
  <span class={["k-readout", failed && "is-err"]} title="Size of the packed atlas and how much of it sprites use">{readout}</span>
  <a class="k-btn is-ghost is-icon" href={appInfo.url} target="_blank" rel="noopener noreferrer" title="GitHub repository" aria-label="GitHub repository">
    <span class="k-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <path
          d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.66 1.653.24 2.873.118 3.176.77.84 1.235 1.91 1.235 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
        />
      </svg>
    </span>
  </a>
</header>

<style>
  /* Room for the longest readout, so that a new one moves nothing. */
  .k-readout {
    width: 172px;
  }
</style>
