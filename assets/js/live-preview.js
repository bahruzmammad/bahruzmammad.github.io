(function (window, document) {
  "use strict";

  const TRIGGER_SELECTOR = "[data-live-preview]";
  const SLOW_LOAD_MS = 8000;
  const IFRAME_SANDBOX =
    "allow-scripts allow-same-origin allow-popups allow-forms";

  let elements = null;
  let initialized = false;

  const state = {
    isOpen: false,
    embedStarted: false,
    embedVisible: false,
    embedLoading: false,
    embedLoaded: false,
    lastFocus: null,
    slowTimer: null,
    liveUrl: "",
    title: "",
  };

  function getElements() {
    if (elements) return elements;

    const root = document.getElementById("live-preview");
    if (!root) return null;

    elements = {
      root: root,
      dialog: root.querySelector(".live-preview-dialog"),
      backdrop: root.querySelector(".live-preview-backdrop"),
      title: root.querySelector("#live-preview-title"),
      stage: root.querySelector("#live-preview-stage"),
      shot: root.querySelector("#live-preview-shot"),
      previewImg: root.querySelector("#live-preview-preview"),
      iframe: root.querySelector("#live-preview-frame"),
      external: root.querySelector("#live-preview-external"),
      embedToggle: root.querySelector("#live-preview-embed"),
      loading: root.querySelector("#live-preview-loading"),
      status: root.querySelector("#live-preview-status"),
      close: root.querySelector("#live-preview-close"),
    };

    if (
      !elements.dialog ||
      !elements.backdrop ||
      !elements.title ||
      !elements.stage ||
      !elements.shot ||
      !elements.previewImg ||
      !elements.iframe ||
      !elements.external ||
      !elements.embedToggle ||
      !elements.loading ||
      !elements.status ||
      !elements.close
    ) {
      elements = null;
    }

    return elements;
  }

  function isHttpUrl(value) {
    try {
      const parsed = new URL(String(value), window.location.href);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch (error) {
      return false;
    }
  }

  function clearSlowTimer() {
    if (state.slowTimer !== null) {
      window.clearTimeout(state.slowTimer);
      state.slowTimer = null;
    }
  }

  function syncEmbedUi() {
    const els = getElements();
    if (!els) return;

    const showEmbed = state.embedStarted && state.embedVisible;

    els.stage.classList.toggle("is-embed", showEmbed);
    els.stage.classList.toggle("is-loading", showEmbed && state.embedLoading);
    els.stage.classList.toggle("is-loaded", state.embedLoaded);

    let label = "Load embedded preview";
    if (state.embedStarted) {
      label = state.embedVisible
        ? "Show screenshot"
        : "Show embedded preview";
    }

    els.embedToggle.textContent = label;
    els.embedToggle.setAttribute("aria-pressed", String(showEmbed));
  }

  function showPreviewFallback() {
    const els = getElements();
    if (!els) return;

    els.previewImg.onload = null;
    els.previewImg.onerror = null;
    els.previewImg.removeAttribute("src");
    els.previewImg.alt = "";
    els.shot.classList.add("is-fallback");
  }

  function setPreviewImage(url, title) {
    const els = getElements();
    if (!els) return;

    els.previewImg.onload = null;
    els.previewImg.onerror = null;
    els.shot.classList.remove("is-fallback");

    const cleanUrl = url === null || url === undefined ? "" : String(url).trim();

    if (!cleanUrl) {
      els.previewImg.removeAttribute("src");
      els.previewImg.alt = "";
      els.shot.classList.add("is-fallback");
      return;
    }

    els.previewImg.alt = title + " preview";
    els.previewImg.onload = function () {
      if (!state.isOpen) return;
      if (els.previewImg.naturalWidth > 0) {
        els.shot.classList.remove("is-fallback");
      } else {
        showPreviewFallback();
      }
    };
    els.previewImg.onerror = function () {
      showPreviewFallback();
    };
    els.previewImg.setAttribute("src", cleanUrl);

    if (
      els.previewImg.complete &&
      els.previewImg.naturalWidth === 0 &&
      els.previewImg.getAttribute("src")
    ) {
      window.setTimeout(function () {
        if (
          state.isOpen &&
          els.previewImg.complete &&
          els.previewImg.naturalWidth === 0
        ) {
          showPreviewFallback();
        }
      }, 0);
    }
  }

  function markLoaded() {
    if (!state.isOpen || !state.embedLoading) return;
    const els = getElements();
    if (!els) return;

    state.embedLoading = false;
    state.embedLoaded = true;
    clearSlowTimer();
    els.loading.classList.remove("is-slow");
    els.status.textContent = "Preview ready";
    syncEmbedUi();
  }

  function markSlow() {
    if (!state.isOpen || !state.embedLoading) return;
    const els = getElements();
    if (!els) return;

    els.loading.classList.add("is-slow");
    els.status.textContent =
      "Still loading\u2026 This site may block embedded previews. Use \u201cOpen in new tab\u201d to view it.";
  }

  function startEmbed() {
    if (!state.isOpen || !state.liveUrl) return;
    const els = getElements();
    if (!els) return;

    state.embedStarted = true;
    state.embedVisible = true;
    state.embedLoading = true;
    state.embedLoaded = false;

    els.loading.classList.remove("is-slow");
    els.status.textContent = "Loading embedded preview\u2026";
    clearSlowTimer();
    state.slowTimer = window.setTimeout(markSlow, SLOW_LOAD_MS);

    els.iframe.setAttribute("loading", "lazy");
    els.iframe.setAttribute("sandbox", IFRAME_SANDBOX);
    els.iframe.setAttribute("src", state.liveUrl);
    syncEmbedUi();
  }

  function toggleEmbed() {
    if (!state.isOpen) return;
    const els = getElements();
    if (!els) return;

    if (!state.embedStarted) {
      startEmbed();
      return;
    }

    state.embedVisible = !state.embedVisible;

    if (state.embedVisible && state.embedLoading) {
      clearSlowTimer();
      state.slowTimer = window.setTimeout(markSlow, SLOW_LOAD_MS);
    } else {
      clearSlowTimer();
    }

    syncEmbedUi();
  }

  function open(url, title, trigger, previewImage) {
    const els = getElements();
    if (!els || !isHttpUrl(url)) return false;

    const cleanUrl = String(url).trim();
    const cleanTitle =
      String(title || "Project preview").trim() || "Project preview";

    if (state.isOpen) {
      close(false);
    }

    state.isOpen = true;
    state.embedStarted = false;
    state.embedVisible = false;
    state.embedLoading = false;
    state.embedLoaded = false;
    state.lastFocus = trigger || document.activeElement;
    state.liveUrl = cleanUrl;
    state.title = cleanTitle;

    clearSlowTimer();

    els.title.textContent = cleanTitle;
    els.iframe.title = cleanTitle + " live preview";
    els.external.href = cleanUrl;
    els.external.setAttribute(
      "aria-label",
      "Open " + cleanTitle + " live demo in a new tab",
    );
    els.status.textContent = "Loading preview\u2026";
    els.loading.classList.remove("is-slow");
    els.iframe.removeAttribute("src");
    els.stage.classList.remove("is-embed", "is-loading", "is-loaded");

    setPreviewImage(previewImage, cleanTitle);
    syncEmbedUi();

    els.root.hidden = false;
    document.body.classList.add("live-preview-open");

    window.requestAnimationFrame(function () {
      if (state.isOpen) els.root.classList.add("is-open");
    });

    window.setTimeout(function () {
      if (state.isOpen) els.close.focus();
    }, 0);

    return true;
  }

  function close(restoreFocus) {
    const els = getElements();
    if (!els || !state.isOpen) return;

    const shouldRestoreFocus = restoreFocus !== false;
    const lastFocus = state.lastFocus;

    state.isOpen = false;
    state.embedStarted = false;
    state.embedVisible = false;
    state.embedLoading = false;
    state.embedLoaded = false;
    state.liveUrl = "";
    state.title = "";
    state.lastFocus = null;
    clearSlowTimer();

    els.root.classList.remove("is-open");
    els.root.hidden = true;
    els.stage.classList.remove("is-embed", "is-loading", "is-loaded");
    els.loading.classList.remove("is-slow");
    els.iframe.removeAttribute("src");
    els.previewImg.onload = null;
    els.previewImg.onerror = null;
    els.previewImg.removeAttribute("src");
    els.previewImg.alt = "";
    els.shot.classList.remove("is-fallback");
    document.body.classList.remove("live-preview-open");

    if (
      shouldRestoreFocus &&
      lastFocus &&
      typeof lastFocus.focus === "function"
    ) {
      try {
        lastFocus.focus({ preventScroll: true });
      } catch (error) {
        lastFocus.focus();
      }
    }
  }

  function handleTriggerClick(event) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const trigger =
      event.target && event.target.closest
        ? event.target.closest(TRIGGER_SELECTOR)
        : null;

    if (!trigger) return;

    const url =
      trigger.getAttribute("data-demo-url") || trigger.getAttribute("href");
    if (!url) return;

    const previewImage =
      trigger.getAttribute("data-preview-image") ||
      trigger.getAttribute("data-demo-image") ||
      "";

    const opened = open(
      url,
      trigger.getAttribute("data-demo-title"),
      trigger,
      previewImage,
    );
    if (opened) {
      event.preventDefault();
    }
  }

  function handleKeydown(event) {
    if (!state.isOpen) return;

    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }

    if (event.key !== "Tab") return;

    const els = getElements();
    if (!els) return;

    const focusable = Array.prototype.slice
      .call(
        els.dialog.querySelectorAll(
          'a[href], button:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])',
        ),
      )
      .filter(function (el) {
        return (
          el.getClientRects().length > 0 &&
          window.getComputedStyle(el).visibility !== "hidden"
        );
      });

    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey) {
      if (active === first || active === els.dialog || !els.dialog.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (
      active === last ||
      active === els.dialog ||
      !els.dialog.contains(active)
    ) {
      event.preventDefault();
      first.focus();
    }
  }

  function init() {
    if (initialized) return;
    const els = getElements();
    if (!els) return;

    initialized = true;

    document.addEventListener("click", handleTriggerClick);
    document.addEventListener("keydown", handleKeydown);

    els.close.addEventListener("click", function () {
      close();
    });

    els.backdrop.addEventListener("click", function () {
      close();
    });

    els.embedToggle.addEventListener("click", toggleEmbed);

    els.iframe.addEventListener("load", function () {
      if (!state.isOpen) return;
      markLoaded();
    });

    els.iframe.addEventListener("error", function () {
      if (!state.isOpen) return;
      markSlow();
    });
  }

  window.LivePreview = {
    open: open,
    close: close,
    init: init,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
