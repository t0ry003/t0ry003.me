"use strict";

/* ==========================================================================
   Shared Motion & Direct Profile Share Controller
   - Tasteful IntersectionObserver scroll-reveal (never hides above-the-fold)
   - Subtle top scroll progress bar
   - Smooth page-to-page navigation transitions (View Transitions + fallback)
   - Direct Profile Share (Native OS Share Sheet + Obsidian Desktop Popover)
   ========================================================================== */
(function () {
  const prefersReduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------------
     1. Dynamic Scroll-Reveal (Subtle, one-shot, staggered in grids)
     ------------------------------------------------------------------------ */
  const REVEAL_SELECTOR = [
    ".section-header",
    ".metrics-strip",
    "#focus .card",
    ".timeline-card",
    ".project-card",
    ".stack-card",
    ".contact-card",
    ".lt-group",
    ".calendar-card",
    ".stoic-quote",
    ".control-card",
  ].join(", ");

  let observer = null;

  function setupScrollReveals() {
    if (prefersReduced || !("IntersectionObserver" in window)) return;
    document.documentElement.classList.add("js-motion");

    if (!observer) {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-revealed");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -32px 0px" }
      );
    }

    const nodes = document.querySelectorAll(REVEAL_SELECTOR);
    const vh = window.innerHeight || 800;

    nodes.forEach((el) => {
      if (el.dataset.srInit === "1") return;
      el.dataset.srInit = "1";

      const rect = el.getBoundingClientRect();
      // Never hide elements already inside the initial viewport
      if (rect.top < vh * 0.94) {
        el.classList.add("scroll-reveal", "is-revealed");
        return;
      }

      // Compute subtle sibling stagger inside grids/lists (cap at 180ms)
      const parent = el.parentElement;
      let delayMs = 0;
      if (parent && parent.children.length > 1) {
        const idx = Array.prototype.indexOf.call(parent.children, el);
        delayMs = Math.min(180, Math.max(0, idx) * 55);
      }
      el.style.setProperty("--sr-delay", delayMs + "ms");
      el.classList.add("scroll-reveal");
      observer.observe(el);
    });
  }

  /* ------------------------------------------------------------------------
     2. Subtle Reading Progress Hairline
     ------------------------------------------------------------------------ */
  function initScrollProgress() {
    if (prefersReduced) return;
    const bar = document.createElement("div");
    bar.className = "scroll-progress-bar";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);

    let ticking = false;
    function update() {
      ticking = false;
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      if (docH < window.innerHeight * 0.35) {
        bar.classList.remove("is-active");
        return;
      }
      const ratio = Math.max(0, Math.min(1, window.scrollY / docH));
      bar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
      bar.classList.toggle("is-active", window.scrollY > 18);
    }

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }

  /* ------------------------------------------------------------------------
     3. Smooth Page-to-Page Transition Fallback (when @view-transition absent)
     ------------------------------------------------------------------------ */
  function initPageTransitions() {
    window.addEventListener("pageshow", () => {
      document.body.classList.remove("is-page-leaving");
    });

    if (prefersReduced) return;
    // Modern Chrome/Safari/Edge handle @view-transition natively with zero JS delay
    const supportsNativeVT =
      typeof CSS !== "undefined" &&
      CSS.supports &&
      CSS.supports("view-transition-name: root") &&
      "onpagereveal" in window;
    if (supportsNativeVT) return;

    document.addEventListener("click", (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const link = e.target.closest("a[href]");
      if (!link) return;
      if (link.target === "_blank" || link.hasAttribute("download")) return;
      const rawHref = link.getAttribute("href") || "";
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:") ||
        rawHref.endsWith(".pdf")
      ) {
        return;
      }
      let dest;
      try {
        dest = new URL(link.href, window.location.href);
      } catch {
        return;
      }
      if (dest.origin !== window.location.origin) return;
      if (dest.pathname === window.location.pathname && dest.search === window.location.search) {
        return;
      }

      e.preventDefault();
      document.body.classList.add("is-page-leaving");
      setTimeout(() => {
        window.location.href = dest.href;
      }, 135);
    });
  }

  /* ------------------------------------------------------------------------
     4. Direct Profile Share (Native Web Share API + Sleek Desktop Popover)
     ------------------------------------------------------------------------ */
  let activeSharePop = null;
  let toastEl = null;
  let toastTimer = null;

  function showShareToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "share-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    requestAnimationFrame(() => toastEl.classList.add("is-visible"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 2200);
  }

  function getCanonicalShareUrl(explicitUrl) {
    if (explicitUrl) return explicitUrl;
    const canon = document.querySelector('link[rel="canonical"]');
    if (
      canon &&
      canon.href &&
      (window.location.protocol === "file:" || window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost")
    ) {
      return canon.href;
    }
    return window.location.href;
  }

  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      return true;
    } catch {
      return false;
    } finally {
      ta.remove();
    }
  }

  function closeSharePopover() {
    if (!activeSharePop) return;
    activeSharePop.el.remove();
    if (activeSharePop.anchor) {
      activeSharePop.anchor.setAttribute("aria-expanded", "false");
    }
    activeSharePop = null;
  }

  function openSharePopover(anchor, opts) {
    const title = (opts && opts.title) || document.title || "Rareș Cristian";
    const text =
      (opts && opts.text) ||
      "Check out Rareș Cristian — CAD Software Engineer & AI Harness Engineer.";
    const url = getCanonicalShareUrl(opts && opts.url);

    // Toggle if already open for the same button
    if (activeSharePop && activeSharePop.anchor === anchor) {
      closeSharePopover();
      return;
    }
    closeSharePopover();

    // On mobile touch devices with Web Share API, launch native OS share sheet directly
    const isTouchMobile =
      window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (isTouchMobile && navigator.share) {
      navigator.share({ title, text, url }).catch(() => {});
      return;
    }

    const pop = document.createElement("div");
    pop.className = "share-popover";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "Share profile");

    const encUrl = encodeURIComponent(url);
    const encText = encodeURIComponent(text);
    const encTitle = encodeURIComponent(title);
    const shortUrl = url.replace(/^https?:\/\//, "").replace(/\/$/, "");

    const nativeBtnHtml = navigator.share
      ? '<div class="share-pop-sep"></div>' +
        '<button type="button" class="share-pop-item" data-share-action="native">' +
        '  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" x2="12" y1="2" y2="15"/></svg>' +
        "  <span>System Share Sheet…</span>" +
        "</button>"
      : "";

    pop.innerHTML =
      '<div class="share-pop-head">' +
      '  <div class="share-pop-title">Share Profile</div>' +
      '  <span class="share-pop-url">' + shortUrl + "</span>" +
      "</div>" +
      '<div class="share-pop-list">' +
      '  <button type="button" class="share-pop-item share-pop-item--primary" data-share-action="copy">' +
      '    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>' +
      "    <span>Copy Profile Link</span>" +
      "  </button>" +
      '  <div class="share-pop-sep"></div>' +
      '  <a class="share-pop-item" href="https://www.linkedin.com/sharing/share-offsite/?url=' + encUrl + '" target="_blank" rel="noopener noreferrer">' +
      '    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z"/></svg>' +
      "    <span>Share on LinkedIn</span>" +
      "  </a>" +
      '  <a class="share-pop-item" href="https://x.com/intent/tweet?text=' + encText + "&url=" + encUrl + '" target="_blank" rel="noopener noreferrer">' +
      '    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>' +
      "    <span>Share on X</span>" +
      "  </a>" +
      '  <a class="share-pop-item" href="https://wa.me/?text=' + encodeURIComponent(text + " " + url) + '" target="_blank" rel="noopener noreferrer">' +
      '    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>' +
      "    <span>Share via WhatsApp</span>" +
      "  </a>" +
      '  <a class="share-pop-item" href="mailto:?subject=' + encTitle + "&body=" + encodeURIComponent(text + "\n\n" + url) + '">' +
      '    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>' +
      "    <span>Share via Email</span>" +
      "  </a>" +
      nativeBtnHtml +
      "</div>";

    pop.querySelector('[data-share-action="copy"]').addEventListener("click", async function () {
      const ok = await copyToClipboard(url);
      if (ok) {
        this.classList.add("is-copied");
        this.querySelector("span").textContent = "Copied!";
        showShareToast("Profile link copied");
        setTimeout(closeSharePopover, 650);
      }
    });

    const nativeBtn = pop.querySelector('[data-share-action="native"]');
    if (nativeBtn) {
      nativeBtn.addEventListener("click", () => {
        closeSharePopover();
        navigator.share({ title, text, url }).catch(() => {});
      });
    }

    pop.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => setTimeout(closeSharePopover, 120));
    });

    document.body.appendChild(pop);

    // Position smartly relative to anchor (or centered top-right if triggered from ⌘K)
    const pw = pop.offsetWidth || 268;
    const ph = pop.offsetHeight || 260;
    let top = 72;
    let left = Math.max(12, window.innerWidth - pw - 20);
    if (anchor && anchor.getBoundingClientRect) {
      const r = anchor.getBoundingClientRect();
      top = r.bottom + 8;
      if (top + ph > window.innerHeight - 12 && r.top - ph - 8 > 12) {
        top = r.top - ph - 8;
      }
      left = r.right - pw;
      if (left < 12) left = Math.min(r.left, window.innerWidth - pw - 12);
      if (left + pw > window.innerWidth - 12) left = window.innerWidth - pw - 12;
      anchor.setAttribute("aria-expanded", "true");
    }
    pop.style.top = Math.round(top) + "px";
    pop.style.left = Math.round(Math.max(12, left)) + "px";

    activeSharePop = { el: pop, anchor };
  }

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-share-trigger]");
    if (trigger) {
      e.preventDefault();
      e.stopPropagation();
      openSharePopover(trigger, {
        title: trigger.dataset.shareTitle,
        text: trigger.dataset.shareText,
        url: trigger.dataset.shareUrl,
      });
      return;
    }
    if (activeSharePop && !activeSharePop.el.contains(e.target)) {
      closeSharePopover();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeSharePop) {
      closeSharePopover();
    }
  });

  window.addEventListener("resize", closeSharePopover);

  window.AppMotion = { refreshReveals: setupScrollReveals };
  window.AppShare = { open: openSharePopover, close: closeSharePopover };

  function boot() {
    setupScrollReveals();
    initScrollProgress();
    initPageTransitions();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
