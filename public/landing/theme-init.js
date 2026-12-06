(function () {
  try {
    var saved = localStorage.getItem('studyflow_landing_theme');
    var dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (dark) document.documentElement.classList.add('dark');
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    if (dark) {
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', '#070D19');
    }
  } catch (e) {
    /* storage blocked: fall back to the light theme */
  }
})();
