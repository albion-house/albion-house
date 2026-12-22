// Albion House shell keyboard navigation. Independent games keep their own keys.
document.addEventListener("keydown", function (event) {
  if (event.key !== "Escape" || event.defaultPrevented || event.repeat ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      event.isComposing || document.fullscreenElement || document.webkitFullscreenElement) return;
  if (document.activeElement?.closest("input, textarea, select, [contenteditable], video")) return;
  const home = document.querySelector('a.back-home[href="/"]');
  if (!home) return;
  event.preventDefault();
  home.click();
});
