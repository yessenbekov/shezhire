/* Runs before first paint: applies saved theme and language so the page never flashes the wrong look. */
(function () {
  try {
    var root = document.documentElement;
    var pref = localStorage.getItem('sh.pref') || 'system';
    var theme = pref === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : pref;
    root.dataset.theme = theme;
    var lang = localStorage.getItem('sh.lang');
    if (!lang) lang = /^ru/i.test(navigator.language || '') ? 'ru' : 'kk';
    root.lang = lang;
    var old = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < old.length; i++) old[i].remove();
    var m = document.createElement('meta');
    m.name = 'theme-color';
    m.content = theme === 'dark' ? '#0B1113' : '#F2F5F3';
    document.head.appendChild(m);
  } catch (e) {}
})();
