import { imgUrl } from "../base-path.ts"
import { esc, type Html } from "./edit.ts"
import type { CaseCampaign, CaseStudy, CaseType } from "./types.ts"

/** Case study pages. Ported from the original Supertool. */

export const CASE_TYPE_LABELS: Record<CaseType, string> = { website: "Website", ads: "Paid ads", organic: "Organic social" }

export function blankCampaign(variant: "before" | "after"): CaseCampaign {
  const before = variant === "before"
  return {
    variant,
    label: before ? "BEFORE" : "AFTER",
    period: "",
    stats: ["SPEND", "REACH", "LINK CLICKS", "CTR"].map((label) => ({ label, value: "" })),
    result: { label: before ? "LEADS RESULT" : "RESULTS", value: "", sublabel: "", cost: "", costLabel: "PER LEAD" },
  }
}

export function blankCase(type: CaseType): CaseStudy {
  return {
    type,
    name: "",
    meta: "",
    beforeImage: null,
    afterImage: null,
    beforeLabel: "BEFORE",
    afterLabel: "AFTER",
    metrics: type === "website" ? ["SEARCH CLICKS", "SEARCH IMPRESSIONS", "AI SITE HEALTH"].map((label) => ({ label, value: "", change: "", from: "" })) : [],
    testimonial: "",
    description: "",
    contentImage1: null,
    contentImage2: null,
    stats: type === "organic" ? ["TOTAL IMPRESSIONS", "POST REACH", "POSTS PUBLISHED"].map((label) => ({ label, value: "", sub: "", show: true })) : [],
    campaigns: type === "ads" ? [blankCampaign("before"), blankCampaign("after")] : [],
  }
}

/** A new case study with the parts of every category, so switching category while filling it in loses nothing. */
export function newCase(): CaseStudy {
  return { ...blankCase("website"), stats: blankCase("organic").stats, campaigns: blankCase("ads").campaigns }
}

/** Empties what was filled in for the categories that were not picked. */
export function onlyOwnParts(c: CaseStudy): CaseStudy {
  const { type, name, meta, testimonial } = c
  const own: Partial<CaseStudy> =
    type === "website"
      ? { beforeImage: c.beforeImage, afterImage: c.afterImage, beforeLabel: c.beforeLabel, afterLabel: c.afterLabel, metrics: c.metrics }
      : type === "organic"
        ? { description: c.description, contentImage1: c.contentImage1, contentImage2: c.contentImage2, stats: c.stats }
        : { campaigns: c.campaigns }
  return { ...blankCase(type), name, meta, testimonial, ...own }
}

interface CaseOptions {
  id: string
  /** true in a proposal (every text and image can be changed), false in the library preview. */
  edit: boolean
  cv: string
  footer: Html
  label: Html
}

function edtCase(id: string, path: string, value: unknown, placeholder?: string): Html {
  return `<span class="rpt-editable" contenteditable="true" data-edit-type="case" data-case-id="${esc(id)}" data-case-path="${esc(path)}" data-placeholder="${esc(placeholder || "Click to edit")}">${esc(value)}</span>`
}

export function caseStudyPages(cs: CaseStudy, o: CaseOptions): Html[] {
  const id = o.id, edit = !!o.edit;
  const T = (path: string, val: unknown, ph?: string): Html => (edit ? edtCase(id, path, val, ph) : esc(val || ''));
  const open = `<div class="rpt-page rpt-content rpt-case-study" style="${o.cv || ''}">`;
  const head = `
    <div class="rpt-page-label" style="color:var(--rpt-accent)">${o.label}</div>
    <h2 class="rpt-case-name">${T('name', cs.name, 'Client name')}</h2>
    <p class="rpt-case-meta">${T('meta', cs.meta, 'INDUSTRY · LOCATION · DATE')}</p>`;

  // ---- Paid ads: before/after campaign cards, two per page ----
  if (cs.type === 'ads') {
    const camps = cs.campaigns || [];
    const cardHtml = (camp: CaseCampaign, i: number) => {
      const st = camp.stats || [];
      const r = camp.result || {};
      const p = `campaigns.${i}`;
      return `<div class="rpt-campaign-card${camp.variant === 'after' ? ' rpt-campaign-card--after' : ''}">
        <div class="rpt-campaign-header">
          <div class="rpt-campaign-label">${T(`${p}.label`, camp.label, 'BEFORE · CAMPAIGN')}</div>
          <div class="rpt-campaign-period">${T(`${p}.period`, camp.period, 'MONTH YEAR - CAMPAIGNS')}</div>
        </div>
        <div class="rpt-campaign-stats">
          ${st.map((s, j) => `<div class="rpt-campaign-stat">
            <div class="rpt-campaign-stat-label">${T(`${p}.stats.${j}.label`, s.label, 'LABEL')}</div>
            <div class="rpt-campaign-stat-value">${T(`${p}.stats.${j}.value`, s.value, '0')}</div>
          </div>`).join('')}
        </div>
        <div class="rpt-campaign-result">
          <div class="rpt-campaign-result-label">${T(`${p}.result.label`, r.label, 'RESULT')}</div>
          <div class="rpt-campaign-result-row">
            <div class="rpt-campaign-result-left">
              <div class="rpt-campaign-result-big">${T(`${p}.result.value`, r.value, '0')}</div>
              <div class="rpt-campaign-result-sublabel">${T(`${p}.result.sublabel`, r.sublabel, 'WHAT WAS COUNTED')}</div>
            </div>
            <div class="rpt-campaign-result-right">
              <div class="rpt-campaign-result-cost">${T(`${p}.result.cost`, r.cost, '$0.00')}</div>
              <div class="rpt-campaign-result-costlabel">${T(`${p}.result.costLabel`, r.costLabel, 'PER LEAD')}</div>
            </div>
          </div>
        </div>
      </div>`;
    };
    const pages: Html[] = [];
    for (let i = 0; i < Math.max(camps.length, 1); i += 2) {
      pages.push(`${open}${head}
        ${camps.slice(i, i + 2).map((c, k) => cardHtml(c, i + k)).join('')}
        ${o.footer}
      </div>`);
    }
    return pages;
  }


  // ---- Organic: content samples + social stats ----
  if (cs.type === 'organic') {
    const orgImg = (key: 'contentImage1' | 'contentImage2', label: string) => {
      const file = cs[key];
      if (file) {
        return '<div class="rpt-case-img-wrap rpt-organic-img">' +
          '<img src="' + imgUrl(file) + '" alt="" style="width:100%;border-radius:8px" />' +
          (edit ? '<button type="button" class="rpt-img-replace" data-case-id="' + esc(id) + '" data-pick-image="' + key + '">Replace</button>' : '') +
          '</div>';
      }
      if (edit) {
        return '<div class="rpt-case-img-wrap rpt-organic-img">' +
          '<div class="rpt-img-empty-hint" style="min-height:200px;display:flex;align-items:center;justify-content:center;background:#f5f5f5;border-radius:8px">' + label + '</div>' +
          '<button type="button" class="rpt-img-replace" data-case-id="' + esc(id) + '" data-pick-image="' + key + '">Add image</button>' +
          '</div>';
      }
      return '';
    };
    const visibleStats = (cs.stats || []).filter((s) => s.show !== false);
    const statsHtml = visibleStats.map((s) => {
      const origIdx = (cs.stats || []).indexOf(s);
      return '<div class="rpt-organic-stat">' +
        '<div class="rpt-organic-stat-label">' + T('stats.' + origIdx + '.label', s.label, 'METRIC') + '</div>' +
        '<div class="rpt-organic-stat-value">' + T('stats.' + origIdx + '.value', s.value, '0') + '</div>' +
        (s.sub ? '<div class="rpt-organic-stat-sub">' + T('stats.' + origIdx + '.sub', s.sub, '') + '</div>' : '') +
        '</div>';
    }).join('');
    const images = [orgImg('contentImage1', 'Content Sample 1'), orgImg('contentImage2', 'Content Sample 2')].filter(Boolean).join('');
    return [open + head +
      (cs.description ? '<p class="rpt-case-description">' + T('description', cs.description, 'Description') + '</p>' : '') +
      (images ? '<div class="rpt-organic-images">' + images + '</div>' : '') +
      (statsHtml ? '<div class="rpt-organic-stats">' + statsHtml + '</div>' : '') +
      o.footer +
      '</div>'];
  }

  // ---- Website: before/after screenshots + headline metrics ----
  const imgBlock = (key: 'before' | 'after') => {
    const file = cs[`${key}Image`];
    const lbl = cs[`${key}Label`] || key.toUpperCase();
    return `<div class="rpt-case-img-wrap">
      <div class="rpt-case-img-label">${T(key + 'Label', lbl, key.toUpperCase())}</div>
      <div class="rpt-case-img-box${file ? '' : ' is-empty'}">
        ${file ? `<img src="${imgUrl(file)}" alt="" />` : (edit ? '<div class="rpt-img-empty-hint">No image yet</div>' : '')}
        ${edit ? `<button type="button" class="rpt-img-replace" data-case-id="${esc(id)}" data-pick-image="${key}Image">${file ? 'Replace image' : 'Add image'}</button>` : ''}
      </div>
    </div>`;
  };
  const metrics = (cs.metrics || []).map((m, i) => `<div class="rpt-case-metric">
      <div class="rpt-case-metric-label">${T(`metrics.${i}.label`, m.label, 'METRIC')}</div>
      <div class="rpt-case-metric-row">
        <span class="rpt-case-metric-value">${T(`metrics.${i}.value`, m.value, '0')}</span>
        ${m.change ? `<span class="rpt-case-metric-change">&uarr;${T(`metrics.${i}.change`, m.change, '0%')}</span>` : ''}
      </div>
      ${m.from ? `<div class="rpt-case-metric-from">${T(`metrics.${i}.from`, m.from, 'From 0')}</div>` : ''}
    </div>`).join('');
  return [`${open}${head}
    <div class="rpt-case-images">${imgBlock('before')}${imgBlock('after')}</div>
    ${metrics ? `<div class="rpt-case-metrics">${metrics}</div>` : ''}
    ${cs.testimonial ? `<div class="rpt-case-testimonial">${T('testimonial', cs.testimonial, 'Testimonial')}</div>` : ''}
    ${o.footer}
  </div>`];
}
