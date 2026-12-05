/* Microsoft Clarity: heatmaps and session recordings (see /privacy.html#cookies).
   Loaded as a file because the CSP blocks inline scripts. Masking is set to Strict in Clarity,
   so nothing typed into forms is recorded. Not loaded on local previews, or for visitors whose
   browser sends Global Privacy Control or Do Not Track. */
(function (c, l, a, r, i, t, y) {
  var host = location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host === "") return;
  if (navigator.globalPrivacyControl === true || navigator.doNotTrack === "1" || window.doNotTrack === "1") return;
  c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
  t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i;
  y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
})(window, document, "clarity", "script", "zo6owit2vs");
