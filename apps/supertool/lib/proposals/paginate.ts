/**
 * Moves content that is too long for one 816 x 1155 page onto continuation pages. Kept as source
 * text (like Seekr's in-page scripts) because the PDF runs it inside headless Chromium, and the
 * preview must break pages in exactly the same places. Ported from the original Supertool.
 */
export const PAGINATE_SOURCE = `(function () {
  const PAGE_H = 1155;
  const FOOTER_RESERVE = 70;                 // 55px footer + breathing room
  const LIMIT = PAGE_H - FOOTER_RESERVE;     // content must end above this line
  const MAX_CONTINUATIONS = 12;

  const isFooter = el => el.classList && el.classList.contains('rpt-footer');
  // fixed layouts: cover/divider are centered, the screenshot page stretches one image to the page height
const skipPage = page => ['rpt-cover', 'rpt-divider', 'rpt-screenshot-page'].some(c => page.classList.contains(c));

  function hasOwnText(el) {
    for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) return true;
    return false;
  }

  // Classes that must always move as a whole (never split between their children):
  //   rpt-keep         - opt-in marker
  //   rpt-hipaa-callout / rpt-callout - boxed narrative callouts. Splitting them left the
  //                       label alone in a mini box on one page and the body starting a fresh
  //                       box on the next; keeping them whole moves the box to the next page.
  const KEEP_CLASSES = ['rpt-keep', 'rpt-hipaa-callout', 'rpt-callout'];

  // can this element be split between its children? (children are block-level and flow top-to-bottom, incl. grid rows)
  function canDescend(el) {
    if (KEEP_CLASSES.some(c => el.classList.contains(c)) || !el.children.length || hasOwnText(el)) return false;
    if (el.parentElement && getComputedStyle(el.parentElement).display === 'grid') return false;   // a grid item (card) is never split
    const cs = getComputedStyle(el);
    const d = cs.display;
    const vertical =
      d === 'block' || d === 'table' || d === 'table-row-group' || d === 'flow-root' ||
      (d === 'flex' && cs.flexDirection.startsWith('column')) ||
      d === 'grid';                          // grid items are moved in order, whole rows at a time
    if (!vertical) return false;
    for (const k of el.children) {
      const kd = getComputedStyle(k).display;
      if (kd === 'inline' || kd === 'inline-block' || kd === 'inline-flex' || kd === 'none') return false;
    }
    return true;
  }

  function paginatePage(page) {
    const savedH = page.style.height;
    page.style.height = 'auto';              // measure the real content height, not the clipped one
    try {
      const rect0 = page.getBoundingClientRect();
      const scale = page.offsetWidth ? rect0.width / page.offsetWidth : 1;   // preview may be zoomed
      let base = page;                       // the page currently being measured (changes as we move on to continuation pages)
      const rel = el => (el.getBoundingClientRect().bottom - base.getBoundingClientRect().top) / scale;
      const relTop = el => (el.getBoundingClientRect().top - base.getBoundingClientRect().top) / scale;

      // Returns a shell clone holding everything that doesn't fit, 'ALL' when the whole container should move, or null.
      function split(container, isPage) {
        const kids = [...container.children].filter(k => !isFooter(k));
        const idx = kids.findIndex(k => rel(k) > LIMIT);
        if (idx < 0) return null;
        const kid = kids[idx];
        let moved;
        let sub = null;
        if (relTop(kid) < LIMIT - 24 && canDescend(kid)) sub = split(kid, false);
        if (sub && sub !== 'ALL') moved = [sub, ...kids.slice(idx + 1)];
        else moved = kids.slice(idx);
        if (moved.length === kids.length && moved[0] === kids[0]) return isPage ? null : 'ALL';
        const shell = container.cloneNode(false);
        shell.removeAttribute('id');
        moved.forEach(n => shell.appendChild(n));
        return shell;
      }

      let cur = page;
      for (let i = 0; i < MAX_CONTINUATIONS; i++) {
        const shell = split(cur, true);
        if (!shell || shell === 'ALL') break;
        const footer = [...page.children].find(isFooter);
        if (footer) shell.appendChild(footer.cloneNode(true));
        shell.classList.add('rpt-continued');
        // repeat the section title (small label above the headline) at the top of every continuation page
        const label = [...page.children].find(k => k.classList && k.classList.contains('rpt-page-label'));
        if (label) {
          const lab = label.cloneNode(true);
          lab.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
          [lab, ...lab.querySelectorAll('*')].forEach(e => {      // static copy: only the original stays editable
            e.removeAttribute('contenteditable');
            e.classList.remove('rpt-editable');
            [...e.attributes].filter(a => a.name.startsWith('data-edit')).forEach(a => e.removeAttribute(a.name));
          });
          shell.insertBefore(lab, shell.firstChild);
        }
        cur.parentNode.insertBefore(shell, cur.nextSibling);
        cur = shell;
        base = shell;
        cur.style.height = 'auto';
      }
      // restore fixed heights on all pages created from this one
      let p = page;
      while (p) {
        p.style.height = p === page ? savedH : '';
        p = p.nextElementSibling && p.nextElementSibling.classList.contains('rpt-continued') ? p.nextElementSibling : null;
      }
    } catch (e) {
      page.style.height = savedH;
      console.error('paginate failed', e);
    }
  }

  function rptPaginate(root) {
    if (!root) return 0;
    const pages = [...root.children].filter(p => p.classList && p.classList.contains('rpt-page') && !skipPage(p));
    pages.forEach(paginatePage);
    return root.querySelectorAll('.rpt-continued').length;
  }

  return rptPaginate;
})()`

let paginate: ((root: Element) => number) | null = null

/** Browser only: splits long pages inside root. */
export function paginatePages(root: Element): number {
  paginate ??= new Function(`return ${PAGINATE_SOURCE}`)() as (root: Element) => number
  return paginate(root)
}
