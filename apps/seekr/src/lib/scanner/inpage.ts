/**
 * Code that runs inside the scanned page. It is kept as a plain string so the
 * bundler can't rewrite it with helpers that don't exist in the page.
 * Returns everything the server needs to build findings for one page.
 */
export const COLLECT_SCRIPT = String.raw`
(() => {
  const MAX_ELEMENTS = 4000;

  function cssPath(el) {
    if (!(el instanceof Element)) return "";
    if (el.id && document.querySelectorAll("#" + CSS.escape(el.id)).length === 1) {
      return "#" + CSS.escape(el.id);
    }
    const parts = [];
    let node = el;
    while (node && node.nodeType === 1 && parts.length < 5) {
      let part = node.tagName.toLowerCase();
      if (node.id && document.querySelectorAll("#" + CSS.escape(node.id)).length === 1) {
        parts.unshift("#" + CSS.escape(node.id));
        break;
      }
      const parent = node.parentElement;
      if (parent) {
        const same = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
        if (same.length > 1) part += ":nth-of-type(" + (same.indexOf(node) + 1) + ")";
      }
      parts.unshift(part);
      node = parent;
      if (node === document.body) { parts.unshift("body"); break; }
    }
    return parts.join(" > ");
  }

  function snippet(el) {
    const html = el.outerHTML || "";
    return html.length > 240 ? html.slice(0, 240) + "…" : html;
  }

  function label(el) {
    const text = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
    return (text || el.getAttribute("aria-label") || el.getAttribute("title") ||
      (el.querySelector("img[alt]") && el.querySelector("img[alt]").getAttribute("alt")) || "").slice(0, 80);
  }

  function visible(el) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    const s = getComputedStyle(el);
    return s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0";
  }

  const out = {
    title: document.title || "",
    lang: document.documentElement.getAttribute("lang") || "",
    meta: {},
    h1: [],
    links: [],
    deadLinks: [],
    clickCandidates: [],
    brokenImages: [],
    allMeta: {},
    jsonLdTypes: [],
    images: [],
    fragmentLinks: [],
    anchorIds: [],
    text: "",
    styles: { elements: 0, colors: {}, backgrounds: {}, fonts: {}, fontSizes: {}, spacing: {} },
  };

  // Meta and SEO
  const metaSel = {
    description: 'meta[name="description"]',
    viewport: 'meta[name="viewport"]',
    robots: 'meta[name="robots"]',
    ogTitle: 'meta[property="og:title"]',
    ogDescription: 'meta[property="og:description"]',
    ogImage: 'meta[property="og:image"]',
  };
  for (const key in metaSel) {
    const m = document.querySelector(metaSel[key]);
    out.meta[key] = m ? (m.getAttribute("content") || "") : null;
  }
  const canonical = document.querySelector('link[rel="canonical"]');
  out.meta.canonical = canonical ? canonical.getAttribute("href") : null;
  out.h1 = Array.from(document.querySelectorAll("h1")).map((h) => ({
    text: (h.innerText || h.textContent || "").trim().slice(0, 120),
    selector: cssPath(h),
  }));

  // Anchor targets
  const ids = new Set();
  document.querySelectorAll("[id]").forEach((el) => ids.add(el.id));
  document.querySelectorAll("a[name]").forEach((el) => ids.add(el.getAttribute("name")));
  out.anchorIds = Array.from(ids).slice(0, 3000);

  // Links
  const pageNoHash = location.href.split("#")[0];
  document.querySelectorAll("a").forEach((a) => {
    const raw = a.getAttribute("href");
    const sel = cssPath(a);
    const text = label(a);
    const isVisible = visible(a);
    if (raw === null) {
      if (isVisible && !a.hasAttribute("onclick")) {
        out.clickCandidates.push({ selector: sel, text, kind: "link-no-href", snippet: snippet(a) });
      }
      return;
    }
    const trimmed = raw.trim();
    if (trimmed === "" || trimmed === "#" || /^javascript:\s*(void\(0\)|void 0|;)?\s*;?$/i.test(trimmed)) {
      if (isVisible) out.clickCandidates.push({ selector: sel, text, kind: "link-empty-href", href: trimmed, snippet: snippet(a) });
      return;
    }
    if (/^javascript:/i.test(trimmed)) return;
    let abs;
    try { abs = new URL(trimmed, location.href); } catch (e) {
      out.deadLinks.push({ selector: sel, text, href: trimmed, reason: "invalid", snippet: snippet(a) });
      return;
    }
    if (!/^https?:$/.test(abs.protocol)) return; // mailto:, tel:, etc.
    if (abs.hash && abs.hash.length > 1) {
      const target = decodeURIComponent(abs.hash.slice(1));
      if (abs.href.split("#")[0] === pageNoHash) {
        if (!ids.has(target) && target !== "top") {
          out.deadLinks.push({ selector: sel, text, href: trimmed, reason: "missing-anchor", target, snippet: snippet(a) });
        }
        return;
      }
      out.fragmentLinks.push({ url: abs.href, selector: sel, text });
    }
    out.links.push({ url: abs.href, selector: sel, text });
  });

  // Buttons that don't submit a form and have no inline handler
  document.querySelectorAll('button, [role="button"]').forEach((b) => {
    if (b.disabled || b.getAttribute("aria-disabled") === "true" || !visible(b)) return;
    if (b.tagName === "A") return;
    const type = (b.getAttribute("type") || "submit").toLowerCase();
    if (b.tagName === "BUTTON" && b.form && type !== "button") return; // submits a form
    if (b.hasAttribute("onclick")) return;
    if (b.closest("a[href]")) return;
    // Attributes set by UI libraries (menus, tooltips, tabs) mean a script controls the element.
    if (["data-state", "aria-haspopup", "aria-controls", "aria-expanded", "aria-pressed"].some((a) => b.hasAttribute(a))) return;
    if (b.closest("pre, code")) return;
    out.clickCandidates.push({ selector: cssPath(b), text: label(b), kind: "button", snippet: snippet(b) });
  });
  out.clickCandidates = out.clickCandidates.slice(0, 25);

  // Every <meta> by name or property (lower case, first wins), for the shared SEO and OG checks
  document.querySelectorAll("meta[name], meta[property]").forEach((m) => {
    const key = (m.getAttribute("property") || m.getAttribute("name") || "").toLowerCase().trim();
    if (key && !(key in out.allMeta)) out.allMeta[key] = m.getAttribute("content") || "";
  });
  // schema.org types from JSON-LD
  const types = new Set();
  const addTypes = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(addTypes);
    const t = node["@type"];
    (Array.isArray(t) ? t : [t]).forEach((x) => { if (typeof x === "string") types.add(x); });
    if (node["@graph"]) addTypes(node["@graph"]);
  };
  document.querySelectorAll('script[type="application/ld+json"]').forEach((sc) => {
    try { addTypes(JSON.parse(sc.textContent || "")); } catch (e) {}
  });
  out.jsonLdTypes = Array.from(types).slice(0, 50);
  // Images with their alt text, for the alt text review
  document.querySelectorAll("img").forEach((img) => {
    if (out.images.length < 300) out.images.push({ src: img.currentSrc || img.src || "", alt: img.getAttribute("alt"), selector: cssPath(img) });
  });

  // Images that failed to load
  document.querySelectorAll("img").forEach((img) => {
    if (img.complete && img.naturalWidth === 0 && (img.currentSrc || img.src)) {
      out.brokenImages.push({ selector: cssPath(img), url: img.currentSrc || img.src, snippet: snippet(img) });
    }
  });

  // Computed styles
  function bump(map, key, el) {
    if (!key) return;
    if (!map[key]) map[key] = { count: 0, selector: cssPath(el) };
    map[key].count++;
  }
  const all = Array.from(document.body ? document.body.querySelectorAll("*") : []);
  let n = 0;
  for (const el of all) {
    if (n >= MAX_ELEMENTS) break;
    if (["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "SVG", "PATH", "BR", "META", "LINK"].includes(el.tagName.toUpperCase())) continue;
    if (!visible(el)) continue;
    n++;
    const s = getComputedStyle(el);
    const hasText = Array.from(el.childNodes).some((c) => c.nodeType === 3 && c.textContent.trim());
    if (hasText) {
      bump(out.styles.colors, s.color, el);
      bump(out.styles.fonts, (s.fontFamily.split(",")[0] || "").replace(/["']/g, "").trim(), el);
      bump(out.styles.fontSizes, s.fontSize, el);
    }
    if (s.backgroundColor && s.backgroundColor !== "rgba(0, 0, 0, 0)" && s.backgroundColor !== "transparent") {
      bump(out.styles.backgrounds, s.backgroundColor, el);
    }
    for (const prop of ["marginTop", "marginBottom", "marginLeft", "marginRight", "paddingTop", "paddingBottom", "paddingLeft", "paddingRight", "rowGap", "columnGap"]) {
      const v = s[prop];
      if (v && v !== "0px" && v !== "normal" && v !== "auto" && /px$/.test(v)) {
        const px = Math.round(parseFloat(v));
        if (px > 0) bump(out.styles.spacing, px + "px", el);
      }
    }
  }
  out.styles.elements = n;

  // Text for spell checking: visible text plus alt, title and aria labels
  const extra = [];
  document.querySelectorAll("img[alt], [title], [aria-label], input[placeholder]").forEach((el) => {
    ["alt", "title", "aria-label", "placeholder"].forEach((attr) => {
      const v = el.getAttribute(attr);
      if (v) extra.push(v);
    });
  });
  out.text = ((document.body ? document.body.innerText : "") + "\n" + extra.join("\n")).slice(0, 60000);

  return out;
})()
`

/**
 * Clicks each candidate element and reports whether anything happened:
 * navigation, a DOM change, a network request, or a new window.
 */
export const CLICK_TEST_SCRIPT = String.raw`
async (candidates) => {
  const results = [];
  const counters = { net: 0, open: 0, unload: 0 };
  const origFetch = window.fetch;
  window.fetch = function () { counters.net++; return origFetch.apply(this, arguments); };
  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function () { counters.net++; return origOpen.apply(this, arguments); };
  const origWinOpen = window.open;
  window.open = function () { counters.open++; return null; };
  const clip = navigator.clipboard;
  const origWrite = clip && clip.writeText;
  if (clip) { try { clip.writeText = function () { counters.net++; return Promise.resolve(); }; } catch (e) {} }
  window.addEventListener("beforeunload", (e) => { counters.unload++; });
  // Stop real navigation so one click can't leave the page we are testing.
  const blockNav = (e) => {
    const a = e.target && e.target.closest && e.target.closest("a[href]");
    if (a) { const h = a.getAttribute("href") || ""; if (h && h !== "#" && !/^javascript:/i.test(h)) { e.preventDefault(); counters.unload++; } }
  };
  document.addEventListener("click", blockNav, true);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  for (const c of candidates) {
    const el = document.querySelector(c.selector);
    if (!el) continue;
    let mutations = 0;
    const obs = new MutationObserver((list) => { mutations += list.length; });
    obs.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    const before = { ...counters, url: location.href };
    // Fire the full pointer sequence: many UI libraries open menus and tabs on pointerdown, not click.
    try {
      const r = el.getBoundingClientRect();
      const opts = { bubbles: true, cancelable: true, composed: true, view: window, button: 0, buttons: 1,
        clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: "mouse", isPrimary: true };
      el.dispatchEvent(new PointerEvent("pointerover", opts));
      el.dispatchEvent(new PointerEvent("pointerenter", { ...opts, bubbles: false }));
      el.dispatchEvent(new MouseEvent("mouseover", opts));
      el.dispatchEvent(new PointerEvent("pointerdown", opts));
      el.dispatchEvent(new MouseEvent("mousedown", opts));
      if (el.focus) el.focus();
      el.dispatchEvent(new PointerEvent("pointerup", { ...opts, buttons: 0 }));
      el.dispatchEvent(new MouseEvent("mouseup", { ...opts, buttons: 0 }));
      el.click();
    } catch (e) {}
    await wait(500);
    obs.disconnect();
    // Hash-only changes don't count: href="#" just jumps to the top of the page.
    const acted = mutations > 0 || counters.net > before.net || counters.open > before.open ||
      counters.unload > before.unload || location.href.split("#")[0] !== before.url.split("#")[0];
    results.push({ ...c, acted });
    // Close anything the click opened, as best we can.
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await wait(50);
  }
  document.removeEventListener("click", blockNav, true);
  window.fetch = origFetch;
  XMLHttpRequest.prototype.open = origOpen;
  window.open = origWinOpen;
  if (clip && origWrite) { try { clip.writeText = origWrite; } catch (e) {} }
  return results;
}
`
