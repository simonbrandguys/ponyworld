// Google Tag Manager på hemsidan. Inget hämtas från Google Tag Manager förrän besökaren har sagt ja i rutan.
// Svaret sparas i webbläsaren och går att ändra med knappen i sidfoten. Spelet under /play/ har inte taggen.
(function () {
  var ID = 'GTM-TS5WT8LW', KEY = 'ponyria.stats', box = document.getElementById('ask'), loaded = false;
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function load() {
    if (loaded) return; loaded = true;
    window.dataLayer = window.dataLayer || [];
    function gtag() { dataLayer.push(arguments); }
    // Bara statistik. Lagring och uppgifter för reklam är avstängt, som integritetstexten lovar.
    gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
    dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtm.js?id=' + ID;
    document.head.appendChild(s);
  }
  // Tar bort Googles statistikkakor när någon ångrar sitt ja.
  function clear() {
    document.cookie.split(/;\s*/).forEach(function (c) {
      var n = c.split('=')[0]; if (!/^_g(a|id|at)/.test(n)) return;
      ['', '; domain=' + location.hostname, '; domain=.' + location.hostname].forEach(function (d) { document.cookie = n + '=; Max-Age=0; path=/' + d; });
    });
  }
  document.getElementById('ask-yes').onclick = function () { set('yes'); box.hidden = true; load(); };
  document.getElementById('ask-no').onclick = function () { set('no'); box.hidden = true; clear(); if (loaded) location.reload(); };
  document.getElementById('ask-open').onclick = function () { box.hidden = false; document.getElementById('ask-no').focus(); };
  var v = get();
  if (v === 'yes') load(); else if (v !== 'no') box.hidden = false;
})();
