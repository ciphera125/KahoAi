// Runs in <head> before the page paints: light only if this browser chose it, otherwise dark.
// The same rule as src/theme.js (theme.test.js checks they agree). A separate file because the
// Content-Security-Policy allows no inline script.
(function () {
  var theme = "dark";
  try { if (localStorage.getItem("kaho.theme") === "light") theme = "light"; } catch { /* private window */ }
  document.documentElement.dataset.theme = theme;
})();
