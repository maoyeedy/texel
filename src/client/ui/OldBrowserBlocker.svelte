<script lang="ts">
  let ok = $state(true);

  // check local storage
  if (!window.localStorage) ok = false;

  // check file reader
  if (!window.FileReader) ok = false;

  // check canvas
  const canvas = document.createElement("canvas");
  if (!canvas.getContext) ok = false;

  // check ajax
  if (!window.XMLHttpRequest) ok = false;

  const browsers = [
    { name: "Chrome", title: "Google Chrome", href: "https://www.google.ru/chrome/browser/", image: "chrome" },
    { name: "Firefox", title: "Firefox", href: "https://www.mozilla.org/firefox/", image: "firefox" },
    { name: "Opera", title: "Opera", href: "https://www.opera.com/download", image: "opera" },
    { name: "Edge", title: "Microsoft Edge", href: "https://www.microsoft.com/windows/microsoft-edge", image: "edge" },
  ];
</script>

{#if !ok}
  <div class="k-scrim">
    <div class="k-dialog">
      <div class="k-panebar"><h2 class="k-title">Browser Not Supported</h2></div>
      <div class="k-dialog-body">
        <p>Your browser is too old for this application. Please use a modern browser.</p>
        <div class="k-actions">
          {#each browsers as browser (browser.name)}
            <a href={browser.href} target="_blank" title={browser.title}><img src="static/images/browser/{browser.image}.png" alt={browser.name} width="32" height="32" /></a>
          {/each}
        </div>
      </div>
    </div>
  </div>
{/if}
