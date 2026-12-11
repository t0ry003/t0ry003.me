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
     2. Subtle Cursor-Tracked Card Spotlight
     ======================================================================== */
  const spotlightCards = document.querySelectorAll(".spotlight-card");
  spotlightCards.forEach(function (card) {
    card.addEventListener("pointermove", function (e) {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", e.clientX - rect.left + "px");
      card.style.setProperty("--my", e.clientY - rect.top + "px");
    });
  });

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
  const projectCards = Array.from(document.querySelectorAll(".project-card"));

  filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const filter = btn.dataset.filter;

      filterBtns.forEach(function (b) {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });

      projectCards.forEach(function (card) {
        const match = filter === "all" || card.dataset.category === filter;
        card.hidden = !match;
      });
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
     6. Command Palette (⌘K / Ctrl+K)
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
      label: "Copy email (rarescolteanu@gmail.com)",
      hint: "Action",
      run: () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText("rarescolteanu@gmail.com").catch(function () {});
        }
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
