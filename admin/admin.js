"use strict";

(function () {
  const REPO_OWNER = "t0ry003";
  const REPO_NAME = "t0ry003.me";
  const BRANCH = "main";
  const PATH_PROFILE = "data/profile.json";
  const PATH_PLAYLISTS = "linktree/spotify/playlists.json";
  const PATH_RESUME = "assets/cv/RaresOlteanu_Resume.pdf";
  const TOKEN_KEY = "t0ry003_cms_token_v1";

  /* DOM */
  const html = document.documentElement;
  const authView = document.getElementById("auth-view");
  const studioView = document.getElementById("studio-view");
  const loginForm = document.getElementById("login-form");
  const tokenInput = document.getElementById("token-input");
  const rememberCheck = document.getElementById("remember-token");
  const loginError = document.getElementById("login-error");
  const loginBtn = document.getElementById("login-btn");

  const userPill = document.getElementById("user-pill");
  const userHandle = document.getElementById("user-handle");
  const deploysLink = document.getElementById("deploys-link");
  const logoutBtn = document.getElementById("logout-btn");

  const dirtyDot = document.getElementById("dirty-dot");
  const publishStatus = document.getElementById("publish-status");
  const publishBtn = document.getElementById("publish-btn");
  const reloadBtn = document.getElementById("reload-btn");
  const commitMsgInput = document.getElementById("commit-msg");
  const toastEl = document.getElementById("toast");

  /* State */
  let token = "";
  let profileData = null;
  let playlistsData = [];
  let dirtyProfile = false;
  let dirtyPlaylists = false;
  let stagedPdfFile = null;
  let stagedPdfBase64 = null;

  /* Theme Toggle */
  document.getElementById("theme-toggle")?.addEventListener("click", function () {
    const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
  });

  /* Toast */
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    requestAnimationFrame(() => toastEl.classList.add("is-visible"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("is-visible");
      setTimeout(() => {
        toastEl.hidden = true;
      }, 220);
    }, 2600);
  }

  /* Unicode-safe Base64 encode/decode for GitHub Contents API */
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const bin = atob(b64.replace(/\s/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function arrayBufferToBase64(buf) {
    const bytes = new Uint8Array(buf);
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  /* GitHub API helpers */
  async function ghFetch(url, options) {
    const res = await fetch(url, {
      ...options,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: "Bearer " + token,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(options && options.headers ? options.headers : {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "GitHub API error (" + res.status + ")");
    }
    return data;
  }

  async function getFileMeta(path) {
    return ghFetch(
      "https://api.github.com/repos/" +
        REPO_OWNER +
        "/" +
        REPO_NAME +
        "/contents/" +
        path +
        "?ref=" +
        BRANCH
    );
  }

  async function putFileBase64(path, base64Content, message) {
    let sha = undefined;
    try {
      const existing = await getFileMeta(path);
      sha = existing.sha;
    } catch {}

    return ghFetch(
      "https://api.github.com/repos/" +
        REPO_OWNER +
        "/" +
        REPO_NAME +
        "/contents/" +
        path,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          content: base64Content,
          branch: BRANCH,
          ...(sha ? { sha } : {}),
        }),
      }
    );
  }

  /* Dirty State Indicator */
  function markDirty(which) {
    if (which === "profile") dirtyProfile = true;
    if (which === "playlists") dirtyPlaylists = true;
    updatePublishBar();
  }

  function updatePublishBar() {
    const dirty = dirtyProfile || dirtyPlaylists;
    dirtyDot.classList.toggle("is-dirty", dirty);
    publishBtn.disabled = !dirty;

    const changed = [];
    if (dirtyProfile) changed.push("profile.json");
    if (dirtyPlaylists) changed.push("playlists.json");

    if (dirty) {
      publishStatus.textContent = "Unsaved edits: " + changed.join(", ");
    } else {
      publishStatus.textContent = "All synced with GitHub";
    }
  }

  /* Nested path getter/setter */
  function getByPath(obj, path) {
    return path.split(".").reduce((acc, k) => (acc ? acc[k] : ""), obj);
  }

  function setByPath(obj, path, value) {
    const keys = path.split(".");
    let ref = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!ref[keys[i]]) ref[keys[i]] = {};
      ref = ref[keys[i]];
    }
    ref[keys[keys.length - 1]] = value;
  }

  /* Auth Flow */
  async function authenticate(candidateToken, remember) {
    token = candidateToken.trim();
    const user = await ghFetch("https://api.github.com/user");
    const repo = await ghFetch(
      "https://api.github.com/repos/" + REPO_OWNER + "/" + REPO_NAME
    );

    if (!repo.permissions || !repo.permissions.push) {
      token = "";
      throw new Error(
        "Token does not have Contents write access to " +
          REPO_OWNER +
          "/" +
          REPO_NAME
      );
    }

    if (remember) {
      localStorage.setItem(TOKEN_KEY, token);
      sessionStorage.removeItem(TOKEN_KEY);
    } else {
      sessionStorage.setItem(TOKEN_KEY, token);
      localStorage.removeItem(TOKEN_KEY);
    }

    userHandle.textContent = "@" + user.login;
    userPill.hidden = false;
    deploysLink.hidden = false;
    logoutBtn.hidden = false;
    authView.hidden = true;
    studioView.hidden = false;

    await loadAllContent();
  }

  loginForm?.addEventListener("submit", async function (e) {
    e.preventDefault();
    loginError.hidden = true;
    loginBtn.disabled = true;
    loginBtn.textContent = "Verifying…";

    try {
      await authenticate(tokenInput.value, rememberCheck.checked);
      showToast("Signed in to Studio");
    } catch (err) {
      loginError.textContent = err.message || "Authentication failed.";
      loginError.hidden = false;
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = "Unlock Studio";
    }
  });

  logoutBtn?.addEventListener("click", function () {
    token = "";
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    studioView.hidden = true;
    authView.hidden = false;
    userPill.hidden = true;
    deploysLink.hidden = true;
    logoutBtn.hidden = true;
    tokenInput.value = "";
    showToast("Signed out");
  });

  /* Tabs */
  document.querySelectorAll(".tab-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const target = btn.dataset.tab;
      document.querySelectorAll(".tab-btn").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      document.querySelectorAll(".panel").forEach((p) => {
        p.hidden = p.id !== "panel-" + target;
      });
    });
  });

  /* Load All CMS Data */
  async function loadAllContent() {
    publishStatus.textContent = "Loading from GitHub…";
    try {
      const [profMeta, plMeta] = await Promise.all([
        getFileMeta(PATH_PROFILE),
        getFileMeta(PATH_PLAYLISTS),
      ]);

      profileData = JSON.parse(base64ToUtf8(profMeta.content));
      playlistsData = JSON.parse(base64ToUtf8(plMeta.content));
      dirtyProfile = false;
      dirtyPlaylists = false;

      renderProfileForm();
      renderMetricsEditor();
      renderFocusEditor();
      renderExperienceEditor();
      renderProjectsEditor();
      renderSpotifyEditor();
      loadCurrentPdfInfo();
      updatePublishBar();
    } catch (err) {
      showToast("Failed to load data: " + err.message);
    }
  }

  async function loadCurrentPdfInfo() {
    const metaEl = document.getElementById("current-pdf-meta");
    if (!metaEl) return;
    try {
      const meta = await getFileMeta(PATH_RESUME);
      const kb = (meta.size / 1024).toFixed(1);
      metaEl.textContent = kb + " KB · Stored in " + PATH_RESUME;
    } catch {
      metaEl.textContent = "Not found in repository yet.";
    }
  }

  /* Bind Simple Profile Fields */
  function renderProfileForm() {
    document.querySelectorAll("[data-bind]").forEach(function (el) {
      el.value = getByPath(profileData, el.dataset.bind) || "";
      if (!el.dataset.boundListener) {
        el.dataset.boundListener = "1";
        const handler = function () {
          const val = el.type === "number" ? Number(el.value) : el.value;
          setByPath(profileData, el.dataset.bind, val);
          markDirty("profile");
        };
        el.addEventListener("input", handler);
        el.addEventListener("change", handler);
      }
    });
  }

  /* Metrics Editor */
  function renderMetricsEditor() {
    const wrap = document.getElementById("metrics-editor");
    wrap.innerHTML = "";
    (profileData.metrics || []).forEach((m, idx) => {
      const box = document.createElement("div");
      box.className = "item-box";
      box.innerHTML =
        '<div class="form-grid form-grid-2"><div class="field"><label>Metric #' +
        (idx + 1) +
        ' Value</label><input type="text" class="m-val" /></div><div class="field"><label>Description</label><input type="text" class="m-lbl" /></div></div>';
      const valIn = box.querySelector(".m-val");
      const lblIn = box.querySelector(".m-lbl");
      valIn.value = m.value || "";
      lblIn.value = m.label || "";
      valIn.addEventListener("input", () => {
        m.value = valIn.value;
        markDirty("profile");
      });
      lblIn.addEventListener("input", () => {
        m.label = lblIn.value;
        markDirty("profile");
      });
      wrap.appendChild(box);
    });
  }

  /* Focus Editor */
  function renderFocusEditor() {
    const wrap = document.getElementById("focus-editor");
    wrap.innerHTML = "";
    (profileData.focus || []).forEach((f, idx) => {
      const box = document.createElement("div");
      box.className = "item-box";
      box.innerHTML =
        '<div class="form-grid form-grid-2"><div class="field"><label>Pillar #' +
        (idx + 1) +
        ' Title</label><input type="text" class="f-title" /></div><div class="field"><label>Tags (comma separated)</label><input type="text" class="f-tags" /></div></div><div class="field mt-16"><label>Description</label><textarea rows="2" class="f-text"></textarea></div>';
      const tIn = box.querySelector(".f-title");
      const tagsIn = box.querySelector(".f-tags");
      const txtIn = box.querySelector(".f-text");
      tIn.value = f.title || "";
      tagsIn.value = (f.tags || []).join(", ");
      txtIn.value = f.text || "";

      tIn.addEventListener("input", () => {
        f.title = tIn.value;
        markDirty("profile");
      });
      tagsIn.addEventListener("input", () => {
        f.tags = tagsIn.value
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        markDirty("profile");
      });
      txtIn.addEventListener("input", () => {
        f.text = txtIn.value;
        markDirty("profile");
      });
      wrap.appendChild(box);
    });
  }

  /* Experience Editor */
  function renderExperienceEditor() {
    const wrap = document.getElementById("experience-editor");
    wrap.innerHTML = "";
    (profileData.experience || []).forEach((exp, idx) => {
      const box = document.createElement("div");
      box.className = "item-box";
      box.innerHTML =
        '<div class="item-box-head"><span class="item-box-title">' +
        (exp.role || "Role #" + (idx + 1)) +
        '</span><div class="item-box-actions"><button type="button" class="btn btn-danger btn-sm rm-exp">Delete</button></div></div><div class="form-grid form-grid-2"><div class="field"><label>Role Title</label><input type="text" class="e-role" /></div><div class="field"><label>Company</label><input type="text" class="e-co" /></div><div class="field"><label>Subtitle / Team</label><input type="text" class="e-sub" /></div><div class="field"><label>Period</label><input type="text" class="e-per" /></div></div><div class="field mt-16"><label>Impact Bullets (one per line)</label><textarea rows="4" class="e-bul"></textarea></div><div class="field mt-16"><label>Tags (comma separated)</label><input type="text" class="e-tags" /></div>';

      const roleIn = box.querySelector(".e-role");
      const coIn = box.querySelector(".e-co");
      const subIn = box.querySelector(".e-sub");
      const perIn = box.querySelector(".e-per");
      const bulIn = box.querySelector(".e-bul");
      const tagsIn = box.querySelector(".e-tags");

      roleIn.value = exp.role || "";
      coIn.value = exp.company || "";
      subIn.value = exp.subtitle || "";
      perIn.value = exp.period || "";
      bulIn.value = (exp.bullets || []).join("\n");
      tagsIn.value = (exp.tags || []).join(", ");

      roleIn.addEventListener("input", () => {
        exp.role = roleIn.value;
        box.querySelector(".item-box-title").textContent = exp.role || "Role";
        markDirty("profile");
      });
      coIn.addEventListener("input", () => {
        exp.company = coIn.value;
        markDirty("profile");
      });
      subIn.addEventListener("input", () => {
        exp.subtitle = subIn.value;
        markDirty("profile");
      });
      perIn.addEventListener("input", () => {
        exp.period = perIn.value;
        markDirty("profile");
      });
      bulIn.addEventListener("input", () => {
        exp.bullets = bulIn.value
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
        markDirty("profile");
      });
      tagsIn.addEventListener("input", () => {
        exp.tags = tagsIn.value
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        markDirty("profile");
      });

      box.querySelector(".rm-exp").addEventListener("click", () => {
        profileData.experience.splice(idx, 1);
        markDirty("profile");
        renderExperienceEditor();
      });

      wrap.appendChild(box);
    });
  }

  document.getElementById("add-exp-btn")?.addEventListener("click", () => {
    if (!profileData.experience) profileData.experience = [];
    profileData.experience.push({
      role: "New Role",
      company: "Company",
      subtitle: "Location",
      period: "2026 — Present",
      bullets: ["Key engineering achievement."],
      tags: ["Python"],
    });
    markDirty("profile");
    renderExperienceEditor();
  });

  /* Projects Editor */
  function renderProjectsEditor() {
    const wrap = document.getElementById("projects-editor");
    wrap.innerHTML = "";
    (profileData.projects || []).forEach((p, idx) => {
      const box = document.createElement("div");
      box.className = "item-box";
      box.innerHTML =
        '<div class="item-box-head"><span class="item-box-title">' +
        (p.title || "Untitled Project") +
        '</span><div class="item-box-actions"><button type="button" class="btn btn-secondary btn-sm mv-up">↑</button><button type="button" class="btn btn-secondary btn-sm mv-dn">↓</button><button type="button" class="btn btn-danger btn-sm rm-p">Delete</button></div></div><div class="form-grid form-grid-2"><div class="field"><label>Title</label><input type="text" class="p-title" /></div><div class="field"><label>Badge</label><input type="text" class="p-badge" /></div><div class="field"><label>Category</label><select class="p-cat"><option value="automation">Automation &amp; CLI</option><option value="fullstack">Full-Stack &amp; IoT</option><option value="embedded">Embedded</option></select></div><div class="field"><label>GitHub URL</label><input type="url" class="p-url" /></div><div class="field"><label>Tagline</label><input type="text" class="p-tagline" /></div><div class="field"><label>Logo Image URL (optional)</label><input type="url" class="p-logo" /></div></div><div class="field mt-16"><label>Description</label><textarea rows="2" class="p-desc"></textarea></div><div class="field mt-16"><label>Stack Tags (comma separated)</label><input type="text" class="p-tags" /></div>';

      const bind = (sel, key, transform) => {
        const el = box.querySelector(sel);
        el.value = Array.isArray(p[key]) ? p[key].join(", ") : p[key] || "";
        el.addEventListener("input", () => {
          p[key] = transform ? transform(el.value) : el.value;
          if (key === "title")
            box.querySelector(".item-box-title").textContent = p.title || "Untitled";
          markDirty("profile");
        });
      };

      bind(".p-title", "title");
      bind(".p-badge", "badge");
      bind(".p-cat", "category");
      bind(".p-url", "url");
      bind(".p-tagline", "tagline");
      bind(".p-logo", "logo");
      bind(".p-desc", "description");
      bind(".p-tags", "tags", (v) =>
        v
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      );

      box.querySelector(".mv-up").addEventListener("click", () => {
        if (idx === 0) return;
        const tmp = profileData.projects[idx - 1];
        profileData.projects[idx - 1] = p;
        profileData.projects[idx] = tmp;
        markDirty("profile");
        renderProjectsEditor();
      });

      box.querySelector(".mv-dn").addEventListener("click", () => {
        if (idx === profileData.projects.length - 1) return;
        const tmp = profileData.projects[idx + 1];
        profileData.projects[idx + 1] = p;
        profileData.projects[idx] = tmp;
        markDirty("profile");
        renderProjectsEditor();
      });

      box.querySelector(".rm-p").addEventListener("click", () => {
        profileData.projects.splice(idx, 1);
        markDirty("profile");
        renderProjectsEditor();
      });

      wrap.appendChild(box);
    });
  }

  document.getElementById("add-project-btn")?.addEventListener("click", () => {
    if (!profileData.projects) profileData.projects = [];
    profileData.projects.unshift({
      title: "New Project",
      badge: "New",
      tagline: "Short one-line summary",
      description: "What it does and why it matters.",
      category: "automation",
      url: "https://github.com/t0ry003/",
      logo: "",
      iconType: "code",
      tags: ["Python"],
    });
    markDirty("profile");
    renderProjectsEditor();
  });

  /* Spotify Playlists Editor */
  async function renderSpotifyEditor() {
    const wrap = document.getElementById("spotify-editor");
    wrap.innerHTML = "";

    for (let idx = 0; idx < playlistsData.length; idx++) {
      const item = playlistsData[idx];
      const row = document.createElement("div");
      row.className = "pl-admin-row";

      const img = document.createElement("img");
      img.className = "pl-admin-thumb";
      img.alt = "";

      const info = document.createElement("div");
      info.className = "pl-admin-info";
      const titleEl = document.createElement("div");
      titleEl.className = "pl-admin-title";
      titleEl.textContent = item._title || "Loading title…";
      const urlEl = document.createElement("div");
      urlEl.className = "pl-admin-url";
      urlEl.textContent = item.url;
      info.append(titleEl, urlEl);

      const tagIn = document.createElement("input");
      tagIn.className = "pl-admin-tag";
      tagIn.value = item.tag || "";
      tagIn.placeholder = "Genre / Tag";
      tagIn.addEventListener("input", () => {
        item.tag = tagIn.value;
        markDirty("playlists");
      });

      const actions = document.createElement("div");
      actions.className = "item-box-actions";

      const upBtn = document.createElement("button");
      upBtn.type = "button";
      upBtn.className = "btn btn-secondary btn-sm";
      upBtn.textContent = "↑";
      upBtn.addEventListener("click", () => {
        if (idx === 0) return;
        const tmp = playlistsData[idx - 1];
        playlistsData[idx - 1] = item;
        playlistsData[idx] = tmp;
        markDirty("playlists");
        renderSpotifyEditor();
      });

      const dnBtn = document.createElement("button");
      dnBtn.type = "button";
      dnBtn.className = "btn btn-secondary btn-sm";
      dnBtn.textContent = "↓";
      dnBtn.addEventListener("click", () => {
        if (idx === playlistsData.length - 1) return;
        const tmp = playlistsData[idx + 1];
        playlistsData[idx + 1] = item;
        playlistsData[idx] = tmp;
        markDirty("playlists");
        renderSpotifyEditor();
      });

      const rmBtn = document.createElement("button");
      rmBtn.type = "button";
      rmBtn.className = "btn btn-danger btn-sm";
      rmBtn.textContent = "Remove";
      rmBtn.addEventListener("click", () => {
        playlistsData.splice(idx, 1);
        markDirty("playlists");
        renderSpotifyEditor();
      });

      actions.append(upBtn, dnBtn, rmBtn);
      row.append(img, info, tagIn, actions);
      wrap.appendChild(row);

      if (!item._title) {
        fetch("https://open.spotify.com/oembed?url=" + encodeURIComponent(item.url))
          .then((r) => (r.ok ? r.json() : null))
          .then((meta) => {
            if (!meta) return;
            item._title = meta.title || "Spotify Playlist";
            item._thumb = meta.thumbnail_url || "";
            titleEl.textContent = item._title;
            if (item._thumb) img.src = item._thumb;
          })
          .catch(() => {
            titleEl.textContent = "Spotify Playlist";
          });
      } else if (item._thumb) {
        img.src = item._thumb;
      }
    }
  }

  document.getElementById("admin-add-playlist")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const urlEl = document.getElementById("admin-pl-url");
    const tagEl = document.getElementById("admin-pl-tag");
    const raw = urlEl.value.trim();
    const m =
      raw.match(/^spotify:playlist:([a-zA-Z0-9]{10,40})$/) ||
      raw.match(/open\.spotify\.com\/(?:embed\/)?playlist\/([a-zA-Z0-9]{10,40})/);

    if (!m) {
      showToast("Enter a valid Spotify playlist URL or URI");
      return;
    }

    const cleanUrl = "https://open.spotify.com/playlist/" + m[1];
    if (playlistsData.some((p) => p.url.includes(m[1]))) {
      showToast("Playlist is already in the list");
      return;
    }

    playlistsData.unshift({
      url: cleanUrl,
      tag: tagEl.value.trim() || "Curated",
    });
    urlEl.value = "";
    tagEl.value = "";
    markDirty("playlists");
    renderSpotifyEditor();
    showToast("Playlist added — click Publish to push live");
  });

  /* Resume PDF Drag & Drop Upload */
  const dropzone = document.getElementById("pdf-dropzone");
  const pdfInput = document.getElementById("pdf-file-input");
  const stagedPdfBox = document.getElementById("staged-pdf");
  const stagedPdfName = document.getElementById("staged-pdf-name");
  const stagedPdfSize = document.getElementById("staged-pdf-size");
  const uploadPdfBtn = document.getElementById("upload-pdf-btn");

  function handlePdfSelection(file) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      showToast("Please select a .pdf file");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      showToast("PDF must be under 20 MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = function () {
      stagedPdfFile = file;
      stagedPdfBase64 = arrayBufferToBase64(reader.result);
      stagedPdfName.textContent = file.name;
      stagedPdfSize.textContent =
        (file.size / 1024).toFixed(1) + " KB · Ready to upload as " + PATH_RESUME;
      stagedPdfBox.hidden = false;
    };
    reader.readAsArrayBuffer(file);
  }

  dropzone?.addEventListener("click", () => pdfInput?.click());
  dropzone?.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("is-dragover");
  });
  dropzone?.addEventListener("dragleave", () => {
    dropzone.classList.remove("is-dragover");
  });
  dropzone?.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("is-dragover");
    handlePdfSelection(e.dataTransfer.files[0]);
  });
  pdfInput?.addEventListener("change", () => handlePdfSelection(pdfInput.files[0]));

  document.getElementById("clear-pdf-btn")?.addEventListener("click", () => {
    stagedPdfFile = null;
    stagedPdfBase64 = null;
    stagedPdfBox.hidden = true;
    if (pdfInput) pdfInput.value = "";
  });

  uploadPdfBtn?.addEventListener("click", async () => {
    if (!stagedPdfBase64) return;
    uploadPdfBtn.disabled = true;
    uploadPdfBtn.textContent = "Uploading…";

    try {
      await putFileBase64(
        PATH_RESUME,
        stagedPdfBase64,
        "Update Resume PDF via Studio CMS"
      );
      stagedPdfFile = null;
      stagedPdfBase64 = null;
      stagedPdfBox.hidden = true;
      if (pdfInput) pdfInput.value = "";
      await loadCurrentPdfInfo();
      showToast("Resume PDF published! Live in ~30s.");
    } catch (err) {
      showToast("Upload failed: " + err.message);
    } finally {
      uploadPdfBtn.disabled = false;
      uploadPdfBtn.textContent = "Upload & Publish PDF";
    }
  });

  /* Publish JSON Edits to GitHub */
  publishBtn?.addEventListener("click", async function () {
    publishBtn.disabled = true;
    publishBtn.textContent = "Publishing…";
    const msg = commitMsgInput.value.trim() || "Update portfolio via Studio CMS";

    try {
      if (dirtyProfile) {
        const jsonStr = JSON.stringify(profileData, null, 2) + "\n";
        await putFileBase64(PATH_PROFILE, utf8ToBase64(jsonStr), msg);
        dirtyProfile = false;
      }

      if (dirtyPlaylists) {
        const cleanPlaylists = playlistsData.map((p) => ({
          url: p.url,
          tag: p.tag || "Curated",
        }));
        const jsonStr = JSON.stringify(cleanPlaylists, null, 2) + "\n";
        await putFileBase64(PATH_PLAYLISTS, utf8ToBase64(jsonStr), msg);
        dirtyPlaylists = false;
      }

      updatePublishBar();
      showToast("Published to GitHub! Deploying in ~30s.");
    } catch (err) {
      showToast("Publish error: " + err.message);
    } finally {
      publishBtn.textContent = "Publish to GitHub";
      updatePublishBar();
    }
  });

  reloadBtn?.addEventListener("click", () => loadAllContent());

  /* Auto-login if token exists */
  const savedToken =
    localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
  if (savedToken) {
    authenticate(savedToken, Boolean(localStorage.getItem(TOKEN_KEY))).catch(() => {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    });
  }
})();
