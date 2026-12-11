"use strict";

(function () {
  /* ========================================================================
     1. Theme Toggle (Dark / Light with persistence)
     ======================================================================== */
  const html = document.documentElement;
  const themeToggle = document.getElementById("theme-toggle");

  function setTheme(theme) {
    html.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
      setTheme(next);
    });
  }

  /* ========================================================================
     2. Subtle Cursor-Tracked Card Spotlight (delegated for hydrated cards)
     ======================================================================== */
  function bindSpotlights() {
    document.querySelectorAll(".spotlight-card").forEach(function (card) {
      if (card.dataset.spotBound) return;
      card.dataset.spotBound = "1";
      card.addEventListener("pointermove", function (e) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", e.clientX - rect.left + "px");
        card.style.setProperty("--my", e.clientY - rect.top + "px");
      });
    });
  }
  bindSpotlights();

  /* ========================================================================
     3. Active Section Scroll Spy
     ======================================================================== */
  const navLinks = Array.from(document.querySelectorAll(".nav-link[data-section]"));
  const sections = navLinks
    .map(function (link) {
      return document.getElementById(link.dataset.section);
    })
    .filter(Boolean);

  if (sections.length) {
    function updateActiveNav() {
      if (window.scrollY < 140) {
        navLinks.forEach(function (link) {
          link.classList.remove("is-active");
        });
        return;
      }

      const scrollPos = window.scrollY + 180;
      let currentId = "";
      sections.forEach(function (sec) {
        if (sec.offsetTop <= scrollPos) {
          currentId = sec.id;
        }
      });

      navLinks.forEach(function (link) {
        link.classList.toggle("is-active", link.dataset.section === currentId);
      });
    }

    window.addEventListener("scroll", updateActiveNav, { passive: true });
    updateActiveNav();
  }

  /* ========================================================================
     4. Project Category Filter
     ======================================================================== */
  const filterBtns = Array.from(document.querySelectorAll(".filter-btn"));
  let activeFilter = "all";

  function applyProjectFilter() {
    document.querySelectorAll(".project-card").forEach(function (card) {
      const match = activeFilter === "all" || card.dataset.category === activeFilter;
      card.hidden = !match;
    });
  }

  filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      activeFilter = btn.dataset.filter;
      filterBtns.forEach(function (b) {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      applyProjectFilter();
    });
  });

  /* ========================================================================
     5. Copy Email Button
     ======================================================================== */
  const copyBtn = document.getElementById("copy-email");
  if (copyBtn) {
    const label = copyBtn.querySelector(".copy-label");
    let resetTimer = null;

    copyBtn.addEventListener("click", function () {
      const email = copyBtn.dataset.email || "rarescolteanu@gmail.com";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).catch(function () {});
      }
      if (label) {
        label.textContent = "Copied!";
        clearTimeout(resetTimer);
        resetTimer = setTimeout(function () {
          label.textContent = "Copy Email";
        }, 2000);
      }
    });
  }

  /* ========================================================================
     6. Dynamic CMS Hydration from ./data/profile.json
     ======================================================================== */
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  const FOCUS_ICONS = {
    indigo:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/><circle cx="12" cy="12" r="3"/></svg>',
    sky:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>',
    emerald:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/></svg>',
  };

  const PROJECT_SVGS = {
    wave:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12h2M6 8v8M10 5v14M14 9v6M18 7v10M22 12h-2"/></svg>',
    bolt:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
    code:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  };

  async function hydrateFromCMS() {
    try {
      const res = await fetch("./data/profile.json", { cache: "no-cache" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !data.identity) return;

      const id = data.identity;
      const c = data.contact || {};

      /* Hero & Portrait */
      const statusPill = document.querySelector(".status-pill");
      if (statusPill) {
        statusPill.innerHTML =
          '<span class="status-dot" aria-hidden="true"></span><span>' +
          escapeHtml(id.statusRole) +
          '</span><span class="pill-sep" aria-hidden="true">·</span><span class="pill-loc">' +
          escapeHtml(id.location) +
          "</span>";
      }

      const heroTitle = document.querySelector(".hero-title");
      if (heroTitle) {
        heroTitle.innerHTML =
          escapeHtml(id.name) +
          '<span class="hero-subtitle">' +
          escapeHtml(id.roleHeadline) +
          "</span>";
      }

      const heroLead = document.querySelector(".hero-lead");
      if (heroLead && id.heroLead) heroLead.textContent = id.heroLead;

      const brandName = document.querySelector(".brand-name");
      if (brandName && id.name) brandName.textContent = id.name;

      const metaValues = document.querySelectorAll(".portrait-meta .meta-value");
      if (metaValues.length >= 4) {
        metaValues[0].textContent = id.shortRole || "";
        metaValues[1].textContent = id.specialty || "";
        metaValues[2].textContent = id.company || "";
        metaValues[3].textContent = id.degreeShort || "";
      }

      /* Metrics Strip */
      const metricsStrip = document.querySelector(".metrics-strip");
      if (metricsStrip && Array.isArray(data.metrics) && data.metrics.length) {
        metricsStrip.innerHTML = data.metrics
          .map(
            (m) =>
              '<div class="metric-item"><div class="metric-value">' +
              escapeHtml(m.value) +
              '</div><div class="metric-label">' +
              escapeHtml(m.label) +
              "</div></div>"
          )
          .join("");
      }

      /* Focus Cards */
      const focusGrid = document.querySelector("#focus .bento-grid");
      if (focusGrid && Array.isArray(data.focus) && data.focus.length) {
        focusGrid.innerHTML = data.focus
          .map((f) => {
            const accent = ["indigo", "sky", "emerald"].includes(f.accent)
              ? f.accent
              : "sky";
            const tags = (f.tags || [])
              .map((t) => '<span class="tag">' + escapeHtml(t) + "</span>")
              .join("");
            return (
              '<article class="card spotlight-card"><div class="card-icon accent-' +
              accent +
              '">' +
              (FOCUS_ICONS[accent] || FOCUS_ICONS.sky) +
              '</div><h3 class="card-title">' +
              escapeHtml(f.title) +
              '</h3><p class="card-text">' +
              escapeHtml(f.text) +
              '</p><div class="tag-row">' +
              tags +
              "</div></article>"
            );
          })
          .join("");
      }

      /* Experience & Education */
      const timeline = document.querySelector("#experience .timeline");
      if (timeline && Array.isArray(data.experience)) {
        const expHtml = data.experience
          .map((exp) => {
            const bullets = (exp.bullets || [])
              .map((b) => "<li>" + escapeHtml(b) + "</li>")
              .join("");
            const tags = (exp.tags || [])
              .map((t) => '<span class="tag">' + escapeHtml(t) + "</span>")
              .join("");
            return (
              '<article class="timeline-card spotlight-card"><div class="timeline-head"><div><div class="timeline-role-row"><h3 class="timeline-role">' +
              escapeHtml(exp.role) +
              '</h3><span class="company-badge">' +
              escapeHtml(exp.company) +
              '</span></div><p class="timeline-sub">' +
              escapeHtml(exp.subtitle) +
              '</p></div><span class="timeline-date">' +
              escapeHtml(exp.period) +
              '</span></div><ul class="impact-list">' +
              bullets +
              '</ul><div class="tag-row">' +
              tags +
              "</div></article>"
            );
          })
          .join("");

        let eduHtml = "";
        if (data.education) {
          const ed = data.education;
          const thesisPart = ed.thesisName
            ? ' · Bachelor’s Thesis: <a href="' +
              escapeHtml(ed.thesisUrl || "#") +
              '" target="_blank" rel="noopener noreferrer" class="inline-link">' +
              escapeHtml(ed.thesisName) +
              "</a> (" +
              escapeHtml(ed.thesisDesc || "") +
              ")"
            : "";
          eduHtml =
            '<article class="timeline-card timeline-card--compact spotlight-card"><div class="timeline-head"><div><div class="timeline-role-row"><h3 class="timeline-role">' +
            escapeHtml(ed.degree) +
            '</h3><span class="company-badge company-badge--muted">' +
            escapeHtml(ed.school) +
            '</span></div><p class="timeline-sub">Graduated 2026' +
            thesisPart +
            '</p></div><span class="timeline-date">' +
            escapeHtml(ed.period) +
            '</span></div><p class="card-text">' +
            escapeHtml(ed.summary) +
            "</p></article>";
        }
        timeline.innerHTML = expHtml + eduHtml;
      }

      /* Projects */
      const projectsGrid = document.querySelector(".projects-grid");
      if (projectsGrid && Array.isArray(data.projects)) {
        projectsGrid.innerHTML = data.projects
          .map((p) => {
            const logoHtml = p.logo
              ? '<div class="project-logo-holder"><img src="' +
                escapeHtml(p.logo) +
                '" alt="' +
                escapeHtml(p.title) +
                ' logo" width="28" height="28" loading="lazy" /></div>'
              : '<div class="project-logo-holder project-logo-holder--svg">' +
                (PROJECT_SVGS[p.iconType] || PROJECT_SVGS.code) +
                "</div>";
            const badgeHtml = p.badge
              ? '<span class="project-badge">' + escapeHtml(p.badge) + "</span>"
              : "";
            const tags = (p.tags || [])
              .map((t) => '<span class="tag">' + escapeHtml(t) + "</span>")
              .join("");
            return (
              '<article class="project-card spotlight-card" data-category="' +
              escapeHtml(p.category || "automation") +
              '"><div class="project-top"><div class="project-identity">' +
              logoHtml +
              '<div><div class="project-title-row"><h3 class="project-title">' +
              escapeHtml(p.title) +
              "</h3>" +
              badgeHtml +
              '</div><p class="project-tagline">' +
              escapeHtml(p.tagline) +
              '</p></div></div><a href="' +
              escapeHtml(p.url) +
              '" target="_blank" rel="noopener noreferrer" class="project-ext" aria-label="Open ' +
              escapeHtml(p.title) +
              ' on GitHub"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></a></div><p class="card-text">' +
              escapeHtml(p.description) +
              '</p><div class="tag-row">' +
              tags +
              "</div></article>"
            );
          })
          .join("");
        applyProjectFilter();
      }

      /* Stack */
      const stackGrid = document.querySelector("#stack .bento-grid");
      if (stackGrid && Array.isArray(data.stack)) {
        stackGrid.innerHTML = data.stack
          .map((group) => {
            const tags = (group.items || [])
              .map((t) => '<span class="tag tag--lg">' + escapeHtml(t) + "</span>")
              .join("");
            return (
              '<div class="card stack-card"><h3 class="stack-heading">' +
              escapeHtml(group.heading) +
              '</h3><div class="tag-row">' +
              tags +
              "</div></div>"
            );
          })
          .join("");
      }

      /* Contact & Email */
      if (id.contactDesc) {
        const contactDesc = document.querySelector(".contact-desc");
        if (contactDesc) contactDesc.textContent = id.contactDesc;
      }
      if (c.email) {
        const emailBtn = document.querySelector('#contact a[href^="mailto:"]');
        if (emailBtn) {
          emailBtn.href = "mailto:" + c.email;
          const span = emailBtn.querySelector("span");
          if (span) span.textContent = c.email;
        }
        if (copyBtn) copyBtn.dataset.email = c.email;
      }
      if (c.discord) {
        const muted = document.querySelector(".contact-muted");
        if (muted) muted.textContent = "Discord: " + c.discord;
      }

      bindSpotlights();
    } catch {
      /* Static HTML fallback stays seamlessly intact */
    }
  }

  hydrateFromCMS();

  /* ========================================================================
     7. Command Palette (⌘K / Ctrl+K)
     ======================================================================== */
  const backdrop = document.getElementById("cmd-backdrop");
  const cmdInput = document.getElementById("cmd-input");
  const cmdList = document.getElementById("cmd-list");
  const cmdOpen = document.getElementById("cmd-open");

  const actions = [
    { label: "Jump to Focus", hint: "Section", run: () => scrollToSection("focus") },
    { label: "Jump to Experience", hint: "Section", run: () => scrollToSection("experience") },
    { label: "Jump to Projects", hint: "Section", run: () => scrollToSection("projects") },
    { label: "Jump to Tech Stack", hint: "Section", run: () => scrollToSection("stack") },
    { label: "Jump to Contact", hint: "Section", run: () => scrollToSection("contact") },
    {
      label: "Copy email",
      hint: "Action",
      run: () => {
        if (copyBtn) copyBtn.click();
      },
    },
    {
      label: "Toggle Dark / Light Theme",
      hint: "Theme",
      run: () => {
        const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
        setTheme(next);
      },
    },
    {
      label: "Open GitHub (@t0ry003)",
      hint: "External",
      run: () => window.open("https://github.com/t0ry003", "_blank", "noopener"),
    },
    {
      label: "Open LinkedIn",
      hint: "External",
      run: () => window.open("https://www.linkedin.com/in/rares-olteanu", "_blank", "noopener"),
    },
    {
      label: "Open Resume PDF",
      hint: "PDF",
      run: () => window.open("./assets/cv/RaresOlteanu_Resume.pdf", "_blank", "noopener"),
    },
    {
      label: "Open Linktree",
      hint: "Page",
      run: () => {
        window.location.href = "./linktree/index.html";
      },
    },
    {
      label: "Owner Admin Dashboard",
      hint: "CMS",
      run: () => {
        window.location.href = "./admin/index.html";
      },
    },
  ];

  let filtered = actions.slice();
  let selectedIndex = 0;

  function scrollToSection(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  }

  function renderCmdList() {
    if (!cmdList) return;
    cmdList.innerHTML = "";

    if (!filtered.length) {
      const empty = document.createElement("li");
      empty.className = "cmd-empty";
      empty.textContent = "No matching commands.";
      cmdList.appendChild(empty);
      return;
    }

    filtered.forEach(function (item, idx) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cmd-item" + (idx === selectedIndex ? " is-selected" : "");
      btn.setAttribute("role", "option");
      btn.innerHTML =
        "<span>" +
        item.label +
        '</span><span class="cmd-item-hint">' +
        item.hint +
        "</span>";
      btn.addEventListener("click", function () {
        closeCmd();
        item.run();
      });
      li.appendChild(btn);
      cmdList.appendChild(li);
    });
  }

  function openCmd() {
    if (!backdrop || !cmdInput) return;
    backdrop.hidden = false;
    cmdInput.value = "";
    filtered = actions.slice();
    selectedIndex = 0;
    renderCmdList();
    setTimeout(function () {
      cmdInput.focus();
    }, 10);
  }

  function closeCmd() {
    if (!backdrop) return;
    backdrop.hidden = true;
  }

  if (cmdOpen) {
    cmdOpen.addEventListener("click", openCmd);
  }

  if (backdrop) {
    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) closeCmd();
    });
  }

  if (cmdInput) {
    cmdInput.addEventListener("input", function () {
      const q = cmdInput.value.trim().toLowerCase();
      filtered = actions.filter(function (a) {
        return a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q);
      });
      selectedIndex = 0;
      renderCmdList();
    });
  }

  document.addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (backdrop && backdrop.hidden) openCmd();
      else closeCmd();
      return;
    }

    if (!backdrop || backdrop.hidden) return;

    if (e.key === "Escape") {
      e.preventDefault();
      closeCmd();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filtered.length) {
        selectedIndex = (selectedIndex + 1) % filtered.length;
        renderCmdList();
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filtered.length) {
        selectedIndex = (selectedIndex - 1 + filtered.length) % filtered.length;
        renderCmdList();
      }
    } else if (e.key === "Enter" && filtered[selectedIndex]) {
      e.preventDefault();
      const action = filtered[selectedIndex];
      closeCmd();
      action.run();
    }
  });
})();
