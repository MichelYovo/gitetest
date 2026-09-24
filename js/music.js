(function () {
  /**
   * Lecteur Spotify Demon Slayer OST.
   * L’iframe Spotify ne doit JAMAIS être retirée du DOM :
   * sinon la musique s’arrête. Les pages se changent autour du dock.
   */
  var GLOBAL = "__kimetsuMusic";
  if (window[GLOBAL]) return;

  var KEY = "kimetsu-spotify";

  var SOURCES = [
    {
      id: "playlist/4rR1IddNHDnfjaCylj5Ilz",
      name: "Demon Slayer OST"
    },
    {
      id: "playlist/4BxtbNzaiIYVNEy5ZsUJ3n",
      name: "OST complet (chrono)"
    },
    {
      id: "album/68D5Shvkhdf3aA6wIfFfAD",
      name: "Swordsmith Village"
    }
  ];

  var saved = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(KEY)) || {};
  } catch (e) {
    saved = {};
  }

  var index = Math.min(Math.max(Number(saved.track) || 0, 0), SOURCES.length - 1);
  var open = saved.open !== false; /* panneau ouvert par défaut la 1re fois après play */

  var dock = document.createElement("div");
  dock.className = "music-dock";
  dock.id = "music-dock";
  dock.innerHTML =
    '<div class="music-panel music-panel--spotify" id="music-panel" hidden>' +
      '<div class="music-panel__head">' +
        '<p class="music-panel__title">Spotify · Demon Slayer</p>' +
        '<button type="button" id="music-close" aria-label="Réduire">' +
          '<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12"/></svg>' +
        "</button>" +
      "</div>" +
      '<p class="music-track" id="music-name"></p>' +
      '<p class="music-hint">Lancez Play dans Spotify. Changez de page : la musique continue. Arrêtez-la seulement avec Pause dans Spotify.</p>' +
      '<div class="music-embed" id="music-embed"></div>' +
      '<div class="music-actions">' +
        '<button type="button" id="music-prev">Playlist −</button>' +
        '<button type="button" id="music-next">Playlist +</button>' +
      "</div>" +
      '<a class="music-spotify-link" href="https://open.spotify.com/search/Demon%20Slayer%20OST" target="_blank" rel="noopener noreferrer">Plus d’OST sur Spotify</a>' +
    "</div>" +
    '<button type="button" class="music-toggle" id="music-toggle" aria-pressed="false" aria-label="Ouvrir le lecteur Spotify">' +
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>' +
    "</button>";

  if (document.body) document.body.appendChild(dock);

  var panel = dock.querySelector("#music-panel");
  var toggle = dock.querySelector("#music-toggle");
  var nameEl = dock.querySelector("#music-name");
  var embedEl = dock.querySelector("#music-embed");
  var iframeReady = false;

  function persist() {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({
        track: index,
        open: !panel.hasAttribute("hidden"),
        started: iframeReady
      }));
    } catch (e) { /* ignore */ }
  }

  function embedSrc() {
    return "https://open.spotify.com/embed/" + SOURCES[index].id +
      "?utm_source=generator&theme=0";
  }

  /**
   * Crée l’iframe une seule fois.
   * force=true seulement si l’utilisateur change de playlist.
   */
  function ensureIframe(force) {
    nameEl.textContent = SOURCES[index].name;
    var wanted = embedSrc();
    var iframe = embedEl.querySelector("iframe");

    if (!force && iframe && iframe.getAttribute("data-src") === wanted) {
      paintToggle();
      return;
    }

    /* Recréer = coupe la lecture → seulement pour changer de playlist */
    embedEl.innerHTML =
      '<iframe data-src="' + wanted + '" src="' + wanted + '" ' +
        'title="Spotify — ' + SOURCES[index].name.replace(/"/g, "") + '" ' +
        'allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" ' +
        'loading="eager" frameborder="0" allowfullscreen></iframe>';
    iframeReady = true;
    paintToggle();
    persist();
  }

  function paintToggle() {
    var shown = !panel.hasAttribute("hidden");
    toggle.classList.toggle("is-playing", shown || iframeReady);
    toggle.setAttribute("aria-pressed", shown ? "true" : "false");
    toggle.setAttribute(
      "aria-label",
      shown ? "Réduire le lecteur Spotify" : "Ouvrir le lecteur Spotify"
    );
  }

  function setOpen(show) {
    if (show) {
      panel.removeAttribute("hidden");
      ensureIframe(false);
    } else {
      panel.setAttribute("hidden", "");
      /* On ne détruit PAS l’iframe → la musique Spotify continue */
    }
    paintToggle();
    persist();
  }

  toggle.addEventListener("click", function () {
    if (panel.hasAttribute("hidden")) setOpen(true);
    else setOpen(false);
  });

  dock.querySelector("#music-close").addEventListener("click", function () {
    setOpen(false);
  });

  dock.querySelector("#music-prev").addEventListener("click", function () {
    index = (index - 1 + SOURCES.length) % SOURCES.length;
    ensureIframe(true);
  });

  dock.querySelector("#music-next").addEventListener("click", function () {
    index = (index + 1) % SOURCES.length;
    ensureIframe(true);
  });

  /* ========== Navigation : le dock (et l’iframe) restent en place ========== */
  function isInternalNav(a, event) {
    if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return false;
    if (event.defaultPrevented || event.button !== 0) return false;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    var url;
    try {
      url = new URL(a.href, location.href);
    } catch (e) {
      return false;
    }
    if (url.origin !== location.origin) return false;
    if (url.pathname === location.pathname && url.search === location.search) return false;
    return true;
  }

  function swapPage(doc, href, fromPop) {
    Array.from(document.body.children).forEach(function (el) {
      if (el.id !== "music-dock") el.remove();
    });

    Array.from(doc.body.children).forEach(function (el) {
      if (el.id === "music-dock") return;
      var src = el.getAttribute && el.getAttribute("src");
      if (el.tagName === "SCRIPT" && src && src.indexOf("music.js") !== -1) return;
      document.body.insertBefore(document.importNode(el, true), dock);
    });

    document.title = doc.title;
    if (!fromPop) history.pushState({ music: 1 }, "", href);

    var hash = new URL(href, location.href).hash;
    if (hash && document.querySelector(hash)) document.querySelector(hash).scrollIntoView();
    else window.scrollTo(0, 0);

    persist();
  }

  async function show(href, fromPop) {
    persist();
    try {
      var res = await fetch(href, { credentials: "same-origin" });
      if (!res.ok) throw new Error("fetch");
      var doc = new DOMParser().parseFromString(await res.text(), "text/html");
      swapPage(doc, href, fromPop);
    } catch (err) {
      /* Sans serveur local, Spotify s’arrêtera au rechargement complet */
      persist();
      location.href = href;
    }
  }

  document.addEventListener("click", function (event) {
    var link = event.target.closest && event.target.closest("a[href]");
    if (!isInternalNav(link, event)) return;
    event.preventDefault();
    event.stopPropagation();
    show(link.href, false);
  }, true);

  window.addEventListener("popstate", function () {
    show(location.href, true);
  });

  history.replaceState({ music: 1 }, "", location.href);

  /* Précharge l’iframe dès le départ pour qu’elle soit prête */
  ensureIframe(false);
  if (saved.open || saved.started) setOpen(true);
  else paintToggle();

  window[GLOBAL] = { dock: dock, persist: persist };
})();
