<script lang="ts">
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import appInfo from "../../../package.json";

  function showSplitter(): void {
    Observer.emit(GLOBAL_EVENT.SHOW_SHEET_SPLITTER);
  }
</script>

<div class="main-header back-900 color-white">
  <div class="main-header-app-name">
    <img src="static/images/logo.png" />{appInfo.displayName} {appInfo.version}</div><div class="main-header-controls">
    <div class="btn back-700 border-color-gray color-white" onclick={showSplitter}>Split sheet</div></div>
</div>
