// Applies the saved theme before the first paint. The source of truth is IndexedDB;
// this small copy only avoids a flash of the wrong theme.
(function () {
  var theme = 'system';
  try {
    theme = localStorage.getItem('turnario-theme') || 'system';
  } catch (error) {
    // Storage can be blocked. Following the system is a safe default.
  }
  var dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
