"use strict";

(function () {
  const STORAGE_VOTES_KEY = "t0ry003_spotify_votes_v1";
  const STORAGE_CUSTOM_KEY = "t0ry003_spotify_custom_v1";

  const FALLBACK_PLAYLISTS = [
    { url: "https://open.spotify.com/playlist/6lu36RT1G0Z4JrjSpARjjV", tag: "80s / 90s" },
    { url: "https://open.spotify.com/playlist/6aSQzP0lD9kyQZLvKARkdj", tag: "Rock" },
    { url: "https://open.spotify.com/playlist/13DI1DYVCvrQNETUEuM6gE", tag: "Rap" },
    { url: "https://open.spotify.com/playlist/6ZkNG1wTWWqC49KAQcx4El", tag: "Metal" },
    { url: "https://open.spotify.com/playlist/3b19Jckdecf3PZKBRvb99s", tag: "Groove Metal" },
  ];

  /* DOM Elements */
  const html = document.documentElement;
  const grid = document.getElementById("grid");
  const emptyState = document.getElementById("empty-state");
  const searchInput = document.getElementById("search-input");
  const sortSelect = document.getElementById("sort-select");
  const filterBtns = Array.from(document.querySelectorAll(".filter-btn"));

  const playerModal = document.getElementById("player-modal");
  const playerTitle = document.getElementById("player-modal-title");
  const playerOpenSpotify = document.getElementById("player-open-spotify");
  const playerFrameWrap = document.getElementById("player-frame-wrap");

  const addModal = document.getElementById("add-modal");
  const addForm = document.getElementById("add-form");
  const urlInput = document.getElementById("playlist-url-input");
  const tagInput = document.getElementById("playlist-tag-input");
  const addError = document.getElementById("add-error");
  const submitAddBtn = document.getElementById("submit-add-btn");
  const toastEl = document.getElementById("toast");

  /* State */
  let state = {
    playlists: [],
    votes: loadJSON(STORAGE_VOTES_KEY, {}), // { [id]: { likes: n, dislikes: n, userVote: 'like'|'dislike'|null } }
    custom: loadJSON(STORAGE_CUSTOM_KEY, []), // [{ id, url, tag }]
    filter: "all",
    query: "",
    sort: "default",
  };

  /* Helpers */
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }

  function extractPlaylistId(input) {
    if (!input) return null;
    const trimmed = input.trim();
    const uriMatch = trimmed.match(/^spotify:playlist:([a-zA-Z0-9]{10,40})$/);
    if (uriMatch) return uriMatch[1];
    const urlMatch = trimmed.match(/open\.spotify\.com\/(?:embed\/)?playlist\/([a-zA-Z0-9]{10,40})/);
    if (urlMatch) return urlMatch[1];
    return null;
  }

  function canonicalUrl(id) {
    return "https://open.spotify.com/playlist/" + id;
  }

  let toastTimer = null;
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    requestAnimationFrame(function () {
      toastEl.classList.add("is-visible");
    });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("is-visible");
      setTimeout(function () {
        toastEl.hidden = true;
      }, 220);
    }, 2000);
  }

  /* Theme Toggle (shared with main portfolio & Linktree) */
  const themeToggle = document.getElementById("theme-toggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
      html.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
    });
  }

  /* oEmbed Metadata Fetch */
  async function fetchMeta(url) {
    try {
      const res = await fetch(
        "https://open.spotify.com/oembed?url=" + encodeURIComponent(url)
      );
      if (!res.ok) throw new Error("oEmbed error");
      const data = await res.json();
      return {
        title: data.title || "Spotify Playlist",
        thumb: data.thumbnail_url || "",
      };
    } catch {
      return {
        title: "Spotify Playlist",
        thumb: "",
      };
    }
  }

  /* Voting Logic */
  function getVoteState(id) {
    if (!state.votes[id]) {
      state.votes[id] = { likes: 0, dislikes: 0, userVote: null };
    }
    return state.votes[id];
  }

  function toggleVote(id, kind) {
    const v = getVoteState(id);
    if (v.userVote === kind) {
      if (kind === "like") v.likes = Math.max(0, v.likes - 1);
      else v.dislikes = Math.max(0, v.dislikes - 1);
      v.userVote = null;
    } else {
      if (v.userVote === "like") v.likes = Math.max(0, v.likes - 1);
      if (v.userVote === "dislike") v.dislikes = Math.max(0, v.dislikes - 1);
      if (kind === "like") v.likes += 1;
      else v.dislikes += 1;
      v.userVote = kind;
    }
    saveJSON(STORAGE_VOTES_KEY, state.votes);
    renderGrid();
  }

  /* Embedded Player Modal */
  function openPlayer(playlist) {
    if (!playerModal || !playerFrameWrap) return;
    playerTitle.textContent = playlist.title || "Spotify Player";
    playerOpenSpotify.href = playlist.url;
    playerFrameWrap.innerHTML = "";

    const iframe = document.createElement("iframe");
    iframe.src =
      "https://open.spotify.com/embed/playlist/" +
      playlist.id +
      "?utm_source=generator&theme=0";
    iframe.loading = "lazy";
    iframe.allow =
      "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
    playerFrameWrap.appendChild(iframe);

    playerModal.hidden = false;
  }

  function closePlayer() {
    if (!playerModal || !playerFrameWrap) return;
    playerModal.hidden = true;
    playerFrameWrap.innerHTML = "";
  }

  /* Add Playlist Modal */
  function openAddModal() {
    if (!addModal) return;
    addError.hidden = true;
    addError.textContent = "";
    urlInput.value = "";
    tagInput.value = "";
    document.querySelectorAll(".preset-chip").forEach(function (c) {
      c.classList.remove("is-active");
    });
    addModal.hidden = false;
    setTimeout(function () {
      urlInput.focus();
    }, 20);
  }

  function closeAddModal() {
    if (!addModal) return;
    addModal.hidden = true;
  }

  function showAddError(msg) {
    addError.textContent = msg;
    addError.hidden = false;
  }

  /* Render Skeletons while fetching */
  function renderSkeletons(count) {
    grid.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const el = document.createElement("div");
      el.className = "skeleton-card";
      el.innerHTML =
        '<div class="skeleton-thumb"></div><div class="skeleton-body"><div class="skeleton-line"></div><div class="skeleton-line skeleton-line--short"></div></div>';
      grid.appendChild(el);
    }
  }

  function updateCounts() {
    const allCount = state.playlists.length;
    const likedCount = state.playlists.filter(
      (p) => getVoteState(p.id).userVote === "like"
    ).length;
    const dislikedCount = state.playlists.filter(
      (p) => getVoteState(p.id).userVote === "dislike"
    ).length;
    const customCount = state.playlists.filter((p) => p.isCustom).length;

    const set = (id, n) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(n);
    };
    set("count-all", allCount);
    set("count-liked", likedCount);
    set("count-custom", customCount);
    set("count-disliked", dislikedCount);
  }

  function getFilteredPlaylists() {
    let list = state.playlists.slice();

    if (state.filter === "liked") {
      list = list.filter((p) => getVoteState(p.id).userVote === "like");
    } else if (state.filter === "disliked") {
      list = list.filter((p) => getVoteState(p.id).userVote === "dislike");
    } else if (state.filter === "custom") {
      list = list.filter((p) => p.isCustom);
    }

    if (state.query) {
      const q = state.query.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.tag && p.tag.toLowerCase().includes(q))
      );
    }

    if (state.sort === "likes") {
      list.sort((a, b) => {
        const va = getVoteState(a.id);
        const vb = getVoteState(b.id);
        return vb.likes - vb.dislikes - (va.likes - va.dislikes);
      });
    } else if (state.sort === "alpha") {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }

    return list;
  }

  function createCard(pl) {
    const v = getVoteState(pl.id);
    const card = document.createElement("article");
    card.className = "pl-card";

    card.addEventListener("pointermove", function (e) {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", e.clientX - rect.left + "px");
      card.style.setProperty("--my", e.clientY - rect.top + "px");
    });

    /* Cover */
    const coverWrap = document.createElement("div");
    coverWrap.className = "pl-cover-wrap";
    coverWrap.addEventListener("click", () => openPlayer(pl));

    if (pl.thumb) {
      const img = document.createElement("img");
      img.className = "pl-cover";
      img.src = pl.thumb;
      img.alt = pl.title;
      img.loading = "lazy";
      coverWrap.appendChild(img);
    }

    const overlay = document.createElement("div");
    overlay.className = "pl-cover-overlay";

    const tagSpan = document.createElement("span");
    tagSpan.className = "pl-tag" + (pl.isCustom ? " pl-tag--custom" : "");
    tagSpan.textContent = pl.tag || (pl.isCustom ? "Added" : "Curated");

    const playFab = document.createElement("button");
    playFab.type = "button";
    playFab.className = "play-fab";
    playFab.setAttribute("aria-label", "Play " + pl.title);
    playFab.innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7-11-7z"/></svg>';

    overlay.append(tagSpan, playFab);
    coverWrap.appendChild(overlay);

    /* Body */
    const body = document.createElement("div");
    body.className = "pl-body";

    const titleRow = document.createElement("div");
    titleRow.className = "pl-title-row";

    const titleEl = document.createElement("h2");
    titleEl.className = "pl-title";
    titleEl.textContent = pl.title;
    titleEl.addEventListener("click", () => openPlayer(pl));
    titleRow.appendChild(titleEl);

    if (pl.isCustom) {
      const rmBtn = document.createElement("button");
      rmBtn.type = "button";
      rmBtn.className = "pl-remove-btn";
      rmBtn.title = "Remove custom playlist";
      rmBtn.setAttribute("aria-label", "Remove " + pl.title);
      rmBtn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
      rmBtn.addEventListener("click", function () {
        state.custom = state.custom.filter((c) => c.id !== pl.id);
        state.playlists = state.playlists.filter((p) => p.id !== pl.id);
        saveJSON(STORAGE_CUSTOM_KEY, state.custom);
        renderGrid();
        showToast("Removed playlist");
      });
      titleRow.appendChild(rmBtn);
    }

    /* Footer Actions */
    const actions = document.createElement("div");
    actions.className = "pl-actions";

    const voteGroup = document.createElement("div");
    voteGroup.className = "vote-group";

    const likeBtn = document.createElement("button");
    likeBtn.type = "button";
    likeBtn.className = "vote-btn" + (v.userVote === "like" ? " is-liked" : "");
    likeBtn.setAttribute("aria-pressed", v.userVote === "like" ? "true" : "false");
    likeBtn.setAttribute("aria-label", "Like " + pl.title);
    likeBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg><span>' +
      v.likes +
      "</span>";
    likeBtn.addEventListener("click", () => toggleVote(pl.id, "like"));

    const dislikeBtn = document.createElement("button");
    dislikeBtn.type = "button";
    dislikeBtn.className =
      "vote-btn" + (v.userVote === "dislike" ? " is-disliked" : "");
    dislikeBtn.setAttribute(
      "aria-pressed",
      v.userVote === "dislike" ? "true" : "false"
    );
    dislikeBtn.setAttribute("aria-label", "Dislike " + pl.title);
    dislikeBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 14V2M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/></svg><span>' +
      v.dislikes +
      "</span>";
    dislikeBtn.addEventListener("click", () => toggleVote(pl.id, "dislike"));

    voteGroup.append(likeBtn, dislikeBtn);

    const utilGroup = document.createElement("div");
    utilGroup.className = "util-group";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "card-icon-btn";
    copyBtn.title = "Copy playlist link";
    copyBtn.setAttribute("aria-label", "Copy link for " + pl.title);
    copyBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
    copyBtn.addEventListener("click", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(pl.url).catch(() => {});
      }
      showToast("Playlist link copied");
    });

    const openLink = document.createElement("a");
    openLink.className = "card-icon-btn";
    openLink.href = pl.url;
    openLink.target = "_blank";
    openLink.rel = "noopener noreferrer";
    openLink.title = "Open in Spotify";
    openLink.setAttribute("aria-label", "Open " + pl.title + " in Spotify");
    openLink.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>';

    utilGroup.append(copyBtn, openLink);
    actions.append(voteGroup, utilGroup);

    body.append(titleRow, actions);
    card.append(coverWrap, body);
    return card;
  }

  function renderGrid() {
    updateCounts();
    const list = getFilteredPlaylists();
    grid.innerHTML = "";

    if (!list.length) {
      emptyState.hidden = false;
      return;
    }

    emptyState.hidden = true;
    list.forEach((pl) => grid.appendChild(createCard(pl)));
  }

  /* Shuffle Play */
  function shufflePlay() {
    const pool = getFilteredPlaylists();
    const source = pool.length ? pool : state.playlists;
    if (!source.length) return;
    const pick = source[Math.floor(Math.random() * source.length)];
    openPlayer(pick);
  }

  /* Event Wiring */
  document.getElementById("shuffle-header-btn")?.addEventListener("click", shufflePlay);
  document.getElementById("shuffle-hero-btn")?.addEventListener("click", shufflePlay);
  document.getElementById("open-add-btn")?.addEventListener("click", openAddModal);
  document.getElementById("open-add-hero-btn")?.addEventListener("click", openAddModal);
  document.getElementById("close-player-btn")?.addEventListener("click", closePlayer);
  document.getElementById("close-add-btn")?.addEventListener("click", closeAddModal);

  playerModal?.addEventListener("click", (e) => {
    if (e.target === playerModal) closePlayer();
  });
  addModal?.addEventListener("click", (e) => {
    if (e.target === addModal) closeAddModal();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closePlayer();
      closeAddModal();
    } else if (
      e.key.toLowerCase() === "r" &&
      !e.metaKey &&
      !e.ctrlKey &&
      document.activeElement.tagName !== "INPUT" &&
      addModal.hidden
    ) {
      shufflePlay();
    }
  });

  filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.filter = btn.dataset.filter;
      filterBtns.forEach(function (b) {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      renderGrid();
    });
  });

  searchInput?.addEventListener("input", function () {
    state.query = searchInput.value.trim();
    renderGrid();
  });

  sortSelect?.addEventListener("change", function () {
    state.sort = sortSelect.value;
    renderGrid();
  });

  document.getElementById("reset-filters-btn")?.addEventListener("click", function () {
    state.filter = "all";
    state.query = "";
    if (searchInput) searchInput.value = "";
    filterBtns.forEach(function (b) {
      const active = b.dataset.filter === "all";
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    renderGrid();
  });

  /* Quick Add Form */
  document.querySelectorAll(".preset-chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      tagInput.value = chip.dataset.tag;
      document.querySelectorAll(".preset-chip").forEach((c) => {
        c.classList.toggle("is-active", c === chip);
      });
    });
  });

  document.getElementById("paste-clipboard-btn")?.addEventListener("click", async function () {
    try {
      const text = await navigator.clipboard.readText();
      if (text) urlInput.value = text.trim();
    } catch {
      showToast("Clipboard permission unavailable — paste with ⌘V");
    }
  });

  addForm?.addEventListener("submit", async function (e) {
    e.preventDefault();
    addError.hidden = true;

    const id = extractPlaylistId(urlInput.value);
    if (!id) {
      showAddError("Enter a valid Spotify playlist URL or spotify:playlist: URI.");
      return;
    }

    if (state.playlists.some((p) => p.id === id)) {
      showAddError("That playlist is already in the collection.");
      return;
    }

    const url = canonicalUrl(id);
    const tag = tagInput.value.trim() || "Added";
    submitAddBtn.disabled = true;

    const meta = await fetchMeta(url);
    const entry = {
      id,
      url,
      tag,
      title: meta.title,
      thumb: meta.thumb,
      isCustom: true,
    };

    state.custom.unshift({ id, url, tag });
    state.playlists.unshift(entry);
    saveJSON(STORAGE_CUSTOM_KEY, state.custom);

    submitAddBtn.disabled = false;
    closeAddModal();
    renderGrid();
    showToast("Added “" + meta.title + "”");
  });

  /* Copy playlists.json snippet (for quick GitHub repo updates) */
  document.getElementById("export-json-btn")?.addEventListener("click", function () {
    const clean = state.playlists.map((p) => ({
      url: p.url,
      tag: p.tag || "Curated",
    }));
    const text = JSON.stringify(clean, null, 2);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast("Copied playlists.json to clipboard");
  });

  /* Shareable List URL */
  document.getElementById("share-collection-btn")?.addEventListener("click", function () {
    const url = new URL(window.location.href);
    if (state.custom.length) {
      url.searchParams.set(
        "add",
        state.custom.map((c) => c.id).join(",")
      );
    } else {
      url.searchParams.delete("add");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url.toString()).catch(() => {});
    }
    showToast("Share link copied");
  });

  /* Bootstrap */
  async function init() {
    renderSkeletons(5);

    let baseList = FALLBACK_PLAYLISTS;
    try {
      const res = await fetch("./playlists.json?v=2");
      if (res.ok) {
        const parsed = await res.json();
        if (Array.isArray(parsed) && parsed.length) baseList = parsed;
      }
    } catch {}

    /* Merge URL ?add=id1,id2 shared playlists */
    const params = new URLSearchParams(window.location.search);
    const sharedIds = (params.get("add") || "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^[a-zA-Z0-9]{10,40}$/.test(s));

    const seen = new Set();
    const rawItems = [];

    /* Custom saved first */
    state.custom.forEach((c) => {
      const id = c.id || extractPlaylistId(c.url);
      if (id && !seen.has(id)) {
        seen.add(id);
        rawItems.push({ id, url: canonicalUrl(id), tag: c.tag || "Added", isCustom: true });
      }
    });

    /* Shared URL playlists */
    sharedIds.forEach((id) => {
      if (!seen.has(id)) {
        seen.add(id);
        rawItems.push({ id, url: canonicalUrl(id), tag: "Shared", isCustom: true });
      }
    });

    /* Base playlists from playlists.json */
    baseList.forEach((item) => {
      const id = extractPlaylistId(item.url);
      if (id && !seen.has(id)) {
        seen.add(id);
        rawItems.push({
          id,
          url: canonicalUrl(id),
          tag: item.tag || "Curated",
          isCustom: false,
        });
      }
    });

    const hydrated = await Promise.all(
      rawItems.map(async (item) => {
        const meta = await fetchMeta(item.url);
        return Object.assign({}, item, meta);
      })
    );

    state.playlists = hydrated;
    renderGrid();
  }

  init();
})();
