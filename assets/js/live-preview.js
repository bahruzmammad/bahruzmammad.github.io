(function (window, document) {
  "use strict";

  const TRIGGER_SELECTOR = "[data-live-preview]";
  const SLOW_LOAD_MS = 8000;
  const IFRAME_SANDBOX =
    "allow-scripts allow-same-origin allow-popups allow-forms";

  let elements = null;

  const state = {
    isOpen: false,
    loaded: false,
    lastFocus: null,
    slowTimer: null,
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
      stage: root.querySelector(".live-preview-stage"),
      iframe: root.querySelector("#live-preview-frame"),
      external: root.querySelector("#live-preview-external"),
      loading: root.querySelector("#live-preview-loading"),
      status: root.querySelector("#live-preview-status"),
      close: root.querySelector("#live-preview-close"),
    };

    if (
      !elements.dialog ||
      !elements.backdrop ||
      !elements.title ||
      !elements.stage ||
      !elements.iframe ||
      !elements.external ||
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

  function markLoaded() {
    if (!state.isOpen || state.loaded) return;
    const els = getElements();
    if (!els) return;

    state.loaded = true;
    clearSlowTimer();
    els.loading.classList.remove("is-slow");
    els.stage.classList.add("is-loaded");
    els.status.textContent = "Preview ready";
  }

  function markSlow() {
    if (!state.isOpen || state.loaded) return;
    const els = getElements();
    if (!els) return;

    els.loading.classList.add("is-slow");
    els.status.textContent =
      "Still loading\u2026 This site may block embedded previews. Use \u201cOpen in new tab\u201d to view it.";
  }

  function open(url, title, trigger) {
    const els = getElements();
    if (!els || !isHttpUrl(url)) return false;

    const cleanUrl = String(url).trim();
    const cleanTitle = String(title || "Project preview").trim() || "Project preview";

    if (state.isOpen) {
      close(false);
    }

    state.isOpen = true;
    state.loaded = false;
    state.lastFocus = trigger || document.activeElement;

    els.title.textContent = cleanTitle;
    els.iframe.title = cleanTitle + " live preview";
    els.external.href = cleanUrl;
    els.external.setAttribute(
      "aria-label",
      "Open " + cleanTitle + " live demo in a new tab",
    );
    els.status.textContent = "Loading preview\u2026";
    els.loading.classList.remove("is-slow");
    els.stage.classList.remove("is-loaded");

    els.root.hidden = false;
    els.iframe.setAttribute("loading", "lazy");
    els.iframe.setAttribute("sandbox", IFRAME_SANDBOX);
    els.iframe.setAttribute("src", cleanUrl);

    document.body.classList.add("live-preview-open");

    window.requestAnimationFrame(function () {
      if (state.isOpen) els.root.classList.add("is-open");
    });

    clearSlowTimer();
    state.slowTimer = window.setTimeout(markSlow, SLOW_LOAD_MS);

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
    state.loaded = false;
    state.lastFocus = null;
    clearSlowTimer();

    els.root.classList.remove("is-open");
    els.root.hidden = true;
    els.stage.classList.remove("is-loaded");
    els.loading.classList.remove("is-slow");
    els.iframe.removeAttribute("src");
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

    const opened = open(url, trigger.getAttribute("data-demo-title"), trigger);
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

    const focusable = [els.close, els.external];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey) {
      if (document.activeElement === first || document.activeElement === els.dialog) {
        event.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function init() {
    const els = getElements();
    if (!els) return;

    document.addEventListener("click", handleTriggerClick);
    document.addEventListener("keydown", handleKeydown);

    els.close.addEventListener("click", function () {
      close();
    });

    els.backdrop.addEventListener("click", function () {
      close();
    });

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
