// Download page logic: language (English / Spanish), screenshot tabs and the latest release.
(function () {
  "use strict";
  var SITE = window.SITE || {};
  var I18N = window.I18N || {};
  var ASSET_SUFFIX = "-macOS-Universal.zip";
  var lang = pickLanguage();
  var release = null;          // latest release info once loaded
  var state = "loading";       // loading | ready | soon | fallback

  function pickLanguage() {
    try {
      var saved = localStorage.getItem("lang");
      if (saved && I18N[saved]) return saved;
    } catch (e) { /* private mode */ }
    return (navigator.language || "en").toLowerCase().indexOf("es") === 0 ? "es" : "en";
  }

  function t(key, vars) {
    var text = (I18N[lang] && I18N[lang][key]) || (I18N.en && I18N.en[key]) || "";
    Object.keys(vars || {}).forEach(function (k) { text = text.split("{" + k + "}").join(vars[k]); });
    return text;
  }

  function applyLanguage() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.innerHTML = t(el.getAttribute("data-i18n"));   // texts are ours (i18n.js), some contain <b>/<br>
    });
    document.querySelectorAll("[data-app]").forEach(function (el) { el.textContent = SITE.appName || "GUARDIAN"; });
    document.querySelectorAll("[data-company]").forEach(function (el) { el.textContent = SITE.company || ""; });
    showShot(currentShot);
    renderDownload();
  }

  // -- screenshots --------------------------------------------------------------------
  var currentShot = "today";
  function showShot(name) {
    currentShot = name;
    var img = document.getElementById("shot");
    img.src = "img/" + name + "-" + lang + ".jpg";
    img.alt = t("shots." + name);
    document.querySelectorAll("[data-shot]").forEach(function (b) {
      b.setAttribute("aria-selected", b.getAttribute("data-shot") === name ? "true" : "false");
    });
  }
  document.querySelectorAll("[data-shot]").forEach(function (b) {
    b.addEventListener("click", function () { showShot(b.getAttribute("data-shot")); });
  });

  // -- latest release -----------------------------------------------------------------
  function size(bytes) { return (bytes / 1048576).toFixed(0) + " MB"; }

  function renderDownload() {
    var btn = document.getElementById("dl-btn");
    var label = document.getElementById("dl-label");
    var meta = document.getElementById("dl-meta");
    var links = document.getElementById("dl-links");
    var all = SITE.repo ? "https://github.com/" + SITE.repo + "/releases" : "#install";
    document.getElementById("dl-all").href = all;
    links.hidden = true;
    if (state === "ready") {
      btn.href = release.zip;
      btn.removeAttribute("aria-disabled");
      label.textContent = t("dl.button");
      meta.textContent = t("dl.meta", { version: release.version, size: release.size, date: release.date });
      document.getElementById("dl-notes").href = release.page;
      var sum = document.getElementById("dl-sum");
      sum.href = release.sums || release.page;
      sum.hidden = !release.sums;
      links.hidden = false;
    } else if (state === "fallback") {              // API unreachable: the Releases page still works
      btn.href = all + "/latest";
      btn.removeAttribute("aria-disabled");
      label.textContent = t("dl.button");
      meta.textContent = "";
    } else if (state === "soon") {
      btn.setAttribute("aria-disabled", "true");
      label.textContent = t("dl.soon");
      meta.textContent = t("dl.soonNote");
    } else {
      meta.textContent = t("dl.loading");
    }
  }

  function loadRelease() {
    if (!SITE.repo) { state = "soon"; renderDownload(); return; }
    fetch("https://api.github.com/repos/" + SITE.repo + "/releases/latest", { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) {
        if (r.status === 404) { state = "soon"; return null; }
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(function (data) {
        if (!data) return;
        var assets = data.assets || [];
        var zip = assets.filter(function (a) { return a.name.slice(-ASSET_SUFFIX.length) === ASSET_SUFFIX; })[0];
        var sums = assets.filter(function (a) { return a.name === "SHA256SUMS.txt"; })[0];
        if (!zip) { state = "fallback"; return; }
        release = {
          zip: zip.browser_download_url,
          sums: sums ? sums.browser_download_url : "",
          page: data.html_url,
          version: (data.tag_name || "").replace(/^v/, ""),
          size: size(zip.size),
          date: (data.published_at || "").slice(0, 10)
        };
        state = "ready";
      })
      .catch(function () { state = "fallback"; })
      .then(renderDownload);
  }

  document.getElementById("lang").addEventListener("click", function () {
    lang = lang === "en" ? "es" : "en";
    try { localStorage.setItem("lang", lang); } catch (e) { /* ignore */ }
    applyLanguage();
  });

  applyLanguage();
  loadRelease();
})();
