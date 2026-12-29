import { imgUrl } from "../base-path.ts"
import { edt, edtCell, edtListItem, edtParagraphs, esc, type Html } from "./edit.ts"
import { caseStudyPages } from "./render-case.ts"
import { themeStyle } from "./theme.ts"
import type { ProposalData, RenderContext } from "./types.ts"

/** Pages of the audit proposal, as HTML. Ported from the original Supertool so saved proposals look the same. */
export function renderAuditProposal(data: ProposalData, ctx: RenderContext): Html[] {
  const val = (key: string, fallback: string): string => f[key] || (ctx.defaults[key] = fallback)
  const f = data.fields;
  const secs = data.sections;
  const partner = ctx.partner;

  const partnerName = partner?.name || f.preparedBy || 'Your Agency';
  const partnerLogo = partner?.logoImageId ? imgUrl(partner.logoImageId) : null;
  const clientName = f.clientName || 'Client Name';

  const cv = themeStyle(partner); // brand overrides only; defaults come from styles.css
  const footer = `<div class="rpt-footer"><span>PREPARED FOR ${esc(clientName.toUpperCase())}</span><span>CONFIDENTIAL</span></div>`;

  // Helper: SVG donut chart for PageSpeed scores
  function donutSvg(score: number, color: string) {
    const r = 38, circ = 2 * Math.PI * r;
    const offset = circ - (score / 100) * circ;
    return `<svg class="rpt-donut-svg" viewBox="0 0 100 100">
      <circle class="rpt-donut-bg" cx="50" cy="50" r="${r}"/>
      <circle class="rpt-donut-fg" cx="50" cy="50" r="${r}" style="stroke:${color}" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"/>
      <text class="rpt-donut-score" x="50" y="44" text-anchor="middle" dominant-baseline="middle">${score}</text>
      <text class="rpt-donut-max" x="50" y="67" text-anchor="middle">/100</text>
    </svg>`;
  }

  function scoreColor(s: number) { return s >= 90 ? 'var(--rpt-good)' : s >= 50 ? 'var(--rpt-warn)' : 'var(--rpt-poor)'; }

  const pages: Html[] = [];

  // ============ P1: COVER ============
  pages.push(`<div class="rpt-page rpt-cover" style="${cv}background:radial-gradient(ellipse at bottom right, color-mix(in srgb, var(--rpt-accent) 13%, transparent) 0%, var(--rpt-dark) 60%)">
    <div class="rpt-cover-center">
      ${partnerLogo ? `<img src="${partnerLogo}" class="rpt-cover-logo" alt="Logo" />` : ''}
      <div class="rpt-cover-label" style="color:var(--rpt-on-dark)">${edt('coverLabel', f.coverLabel || 'DIGITAL GROWTH & ACQUISITION PROPOSAL')}</div>
      <h1 class="rpt-cover-title">${edt('clientName', clientName)}</h1>
    </div>
    <div class="rpt-cover-bottom">
      <div class="rpt-cover-meta">
        <div><span class="rpt-cover-meta-label">Prepared For</span></div>
        <div><span class="rpt-cover-meta-value">${edt('clientName', clientName)}</span></div>
      </div>
      ${(f.clientLocation && f.clientLocation.trim()) ? `<div class="rpt-cover-meta">
        <div><span class="rpt-cover-meta-label">Location</span></div>
        <div><span class="rpt-cover-meta-value">${edt('clientLocation', f.clientLocation)}</span></div>
      </div>` : ''}
      ${data.hideDate ? '' : `<div class="rpt-cover-meta">
        <div><span class="rpt-cover-meta-label">Date</span></div>
        <div><span class="rpt-cover-meta-value">${edt('proposalDate', f.proposalDate)}</span></div>
      </div>`}
      <div class="rpt-cover-arrow">
        <svg viewBox="0 0 24 24" fill="none"><path d="M5 12h14m0 0l-6-6m6 6l-6 6" style="stroke:var(--rpt-on-dark)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </div>
    </div>
  </div>`);

  // ============ P2: AUDIT SUMMARY ============
  const ps = ctx.site?.pagespeed_data;
  const mobileScore = ps?.mobile?.scores?.performance;
  const desktopScore = ps?.desktop?.scores?.performance;
  const checklist = ctx.site?.checklist_data;


  // Derive audit summary cards matching PDF categories
  // The old Supertool read these from fields that were never filled in, so this page always said
  // "zero structured data" and "zero ads". They come from the audit itself here.
  const audit = ctx.site?.audit_data;
  const schemaTypes = Object.keys(audit?.schemaAgg ?? {});
  const platformName = (audit?.platform ?? []).join(', ') || f.sitePlatform || '';

  const auditStats: { label: string; value: string; unit: string; desc: string }[] = [];

  // 1. WEBSITE: mobile PageSpeed score
  if (mobileScore != null) {
    const scoreDesc = mobileScore >= 90 ? 'Strong mobile performance.' : mobileScore >= 50 ? 'Mobile performance needs improvement.' : 'Failing mobile. Slow load times cost conversions.';
    auditStats.push({ label: 'WEBSITE', value: String(mobileScore), unit: ' /100', desc: scoreDesc });
  }

  // 2. BOOKING: online booking presence from checklist
  const booking = checklist?.codeChecks?.onlineBooking;
  const hasForm = checklist?.codeChecks?.contactForm?.pass;
  if (booking) {
    auditStats.push(booking.pass
      ? { label: 'BOOKING', value: 'Online', unit: '', desc: 'Online scheduling available. Patients can book directly.' }
      : hasForm
        ? { label: 'BOOKING', value: 'Form only', unit: '', desc: 'A contact form, but no online scheduling. After-hours visitors cannot book on the spot.' }
        : { label: 'BOOKING', value: 'Phone only', unit: '', desc: 'No online scheduling and no contact form found. Prospects outside business hours are lost.' });
  }

  // 3. SCHEMA AND SEO: structured data status
  if (audit) {
    const seoScore = ps?.mobile?.scores?.seo;
    auditStats.push(schemaTypes.length
      ? { label: 'SCHEMA AND SEO', value: String(seoScore ?? schemaTypes.length), unit: seoScore != null ? ' %' : ' types', desc: `Structured data found: ${schemaTypes.join(', ')}.` }
      : { label: 'SCHEMA AND SEO', value: '0', unit: '', desc: 'Zero structured data. Missing from rich results, knowledge panels, and AI citations.' });
  }

  // 4. PAID ADS: active ads status
  const hasGoogleAds = Object.keys(audit?.tracking?.ads ?? {}).length > 0;
  const hasMetaPixel = Object.keys(audit?.tracking?.metaPixel ?? {}).length > 0;
  const adCount = (hasGoogleAds ? 1 : 0) + (hasMetaPixel ? 1 : 0);
  const adsDesc = adCount > 0 ? `${[hasGoogleAds && 'Google Ads', hasMetaPixel && 'Meta Pixel'].filter(Boolean).join(' and ')} tag${adCount > 1 ? 's' : ''} found on the site.` : 'No Google Ads or Meta tags found on the site, so there is no sign of paid campaigns being measured.';
  if (audit) auditStats.push({ label: 'PAID ADS', value: adCount > 0 ? String(adCount) + (adCount > 1 ? ' ad tags' : ' ad tag') : '0 ad tags', unit: '', desc: adsDesc });

  // 5. SOCIALS: social media presence
  const socialLinks = checklist?.codeChecks?.socialLinks;
  const socialPlatformList = Array.isArray(socialLinks?.platforms) ? socialLinks.platforms : (socialLinks?.detail ? [...new Set((socialLinks.detail.match(/facebook|instagram|twitter|linkedin|youtube|tiktok/gi) || []).map(x => x.toLowerCase()))] : []);
  const socialCount = socialPlatformList.length;
  const socialUnverified = socialCount === 0 && socialLinks?.pass === null;
  const socialVal = socialUnverified ? 'Unverified' : socialCount > 2 ? 'Active' : socialCount > 0 ? 'Sparse' : 'None';
  const socialDesc = socialUnverified ? 'Could not verify social links because the site blocked the scan.' : socialCount > 2 ? `${socialCount} social platforms linked from the website.` : socialCount > 0 ? `Only ${socialCount} social platform${socialCount > 1 ? 's' : ''} found. Missing key channels for patient engagement.` : 'No social profile links found on any scanned page.';
  if (socialLinks) auditStats.push({ label: 'SOCIALS', value: socialVal, unit: '', desc: socialDesc });

  if (auditStats.length) {
    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">AUDIT SUMMARY</div>
      <h2 class="rpt-page-title">${edt('auditSummaryTitle', f.auditSummaryTitle || 'Your digital presence at a glance.')}</h2>
      <p class="rpt-page-subtitle">${edt('auditSummarySubtitle', f.auditSummarySubtitle || 'Five gaps in the digital surface are quietly costing consultations. Every one is fixable.')}</p>
      <div class="rpt-stat-grid" style="margin-top:25px">
        ${auditStats.map(s => `<div class="rpt-stat-card">
          <div class="rpt-stat-label">${esc(s.label)}</div>
          <div class="rpt-stat-value" style="color:${/^[0-9]/.test(String(s.value)) ? 'var(--rpt-text)' : 'var(--rpt-accent)'}">${esc(String(s.value))}<span class="rpt-stat-unit">${esc(s.unit)}</span></div>
          <div class="rpt-stat-desc">${esc(s.desc)}</div>
        </div>`).join('')}
      </div>
      ${footer}
    </div>`);
  }

  // ============ P3: PAGESPEED DETAIL ============
  if (ps && (mobileScore != null || desktopScore != null)) {
    // Map long metric keys to short keys used in the template
    function mapMetrics(m?: Record<string, string | number | null>) {
      if (!m) return null;
      return {
        lcp: m.largestContentfulPaint ?? m.lcp,
        fcp: m.firstContentfulPaint ?? m.fcp,
        tbt: m.totalBlockingTime ?? m.tbt,
        cls: m.cumulativeLayoutShift ?? m.cls,
        si: m.speedIndex ?? m.si,
        inp: m.interactionToNextPaint ?? m.inp,
        tti: m.timeToInteractive ?? m.tti,
        unusedJs: m.unusedJavascript ?? m.unusedJs,
        unusedCss: m.unusedCss,
        modernImages: m.modernImages,
        fontDisplay: m.fontDisplay,
      };
    }
    const mobileMetrics = mapMetrics(ps?.mobile?.metrics);
    const desktopMetrics = mapMetrics(ps?.desktop?.metrics);

    // Build subtitle from site data
    const auditDate = data.hideDate ? '' : String(f.proposalDate || '');
    const platform = platformName;
    const subtitleParts = [auditDate ? `Audited ${auditDate}` : '', platform].filter(Boolean);

    function metricBadge(name: string, value: unknown) {
      const v = parseFloat(String(value).replace(/,/g, ''));
      if (isNaN(v)) return { cls: '', text: '' };
      if (name === 'lcp') return v <= 2.5 ? { cls: 'good', text: 'good' } : v <= 4 ? { cls: 'needs-work', text: 'needs work' } : { cls: 'poor', text: 'poor' };
      if (name === 'inp') return v <= 200 ? { cls: 'good', text: 'good' } : v <= 500 ? { cls: 'needs-work', text: 'needs work' } : { cls: 'poor', text: 'poor' };
      if (name === 'cls') return v <= 0.1 ? { cls: 'good', text: 'good' } : v <= 0.25 ? { cls: 'needs-work', text: 'needs work' } : { cls: 'poor', text: 'poor' };
      if (name === 'fcp') return v <= 1.8 ? { cls: 'good', text: 'good' } : v <= 3.0 ? { cls: 'needs-work', text: 'needs work' } : { cls: 'poor', text: 'poor' };
      if (name === 'tbt') return v <= 200 ? { cls: 'good', text: 'good' } : v <= 600 ? { cls: 'needs-work', text: 'needs work' } : { cls: 'poor', text: 'poor' };
      if (name === 'si') return v <= 3.4 ? { cls: 'good', text: 'good' } : v <= 5.8 ? { cls: 'needs-work', text: 'needs work' } : { cls: 'poor', text: 'poor' };
      return { cls: '', text: '' };
    }

    function speedSection(label: string, score: number | null | undefined, metrics: ReturnType<typeof mapMetrics>, metricDefs: { key: 'lcp' | 'inp' | 'cls' | 'tbt' | 'fcp' | 'si'; abbr: string; name: string }[], prefix: string) {
      if (score == null) return '';
      const metricItems = [];
      // PageSpeed's displayValue is a string like "7.7 s" or "200 ms". The earlier code
      // did `String(val) + unit`, which doubled the suffix ("7.7ss" / "200msms") and also
      // baked doubled forms into inline-edited overrides. This helper strips any trailing
      // unit occurrences (with optional whitespace) so we can re-append the unit exactly
      // once. It only rewrites values that look like "number + unit(s)"; custom text
      // overrides (e.g. "very fast") pass through untouched.
      const normalize = (raw: unknown, unit: string) => {
        if (!unit) return String(raw).trim();
        const s = String(raw);
        const numOnly = /^\s*(-?\d*\.?\d+)(?:\s*(?:ms|s))+\s*$/i;
        const m = s.match(numOnly);
        if (m) return m[1] + unit;
        // No numeric shape: leave whatever the user typed alone.
        return s;
      };
      for (const def of metricDefs) {
        const val = metrics?.[def.key];
        if (val != null) {
          const b = metricBadge(def.key, val);
          const unit = ['lcp','fcp','si'].includes(def.key) ? 's' : ['inp','tbt'].includes(def.key) ? 'ms' : '';
          const override = f[prefix + 'MetricVal_' + def.key];
          const shownVal = (override != null && override !== '')
            ? normalize(override, unit)
            : normalize(val, unit);
          metricItems.push({ abbr: def.abbr, name: def.name, value: shownVal, badge: b, key: def.key });
        }
      }
      return `<div class="rpt-speed-section">
        <div class="rpt-speed-label">${esc(label)}</div>
        <div class="rpt-speed-metrics">
          ${metricItems.map(m => `<div class="rpt-speed-metric-row">
            <div class="rpt-speed-metric-name"><span class="rpt-editable" contenteditable="true" data-edit-field="${prefix}MetricLabel_${m.key}" data-edit-type="text">${esc(m.abbr)} · ${esc(m.name)}</span></div>
            <div><span class="rpt-speed-metric-value rpt-editable" contenteditable="true" data-edit-field="${prefix}MetricVal_${m.key}" data-edit-type="text" style="color:${m.badge.cls === 'poor' ? 'var(--rpt-poor)' : m.badge.cls === 'needs-work' ? 'var(--rpt-warn)' : m.badge.cls === 'good' ? 'var(--rpt-good)' : 'inherit'}">${esc(m.value)}</span><span class="rpt-speed-badge ${m.badge.cls}">${m.badge.text}</span></div>
          </div>`).join('')}
        </div>
        <div class="rpt-speed-donut">
          ${donutSvg(score, scoreColor(score))}
        </div>
      </div>`;
    }

    const mobileMetricDefs: Parameters<typeof speedSection>[3] = [
      { key: 'lcp', abbr: 'LCP', name: 'LARGEST CONTENTFUL PAINT' },
      { key: 'inp', abbr: 'INP', name: 'INTERACTION TO NEXT PAINT' },
      { key: 'cls', abbr: 'CLS', name: 'CUMULATIVE LAYOUT SHIFT' },
    ];
    const desktopMetricDefs: Parameters<typeof speedSection>[3] = [
      { key: 'tbt', abbr: 'TBT', name: 'TOTAL BLOCKING TIME' },
      { key: 'fcp', abbr: 'FCP', name: 'FIRST CONTENTFUL PAINT' },
      { key: 'si', abbr: 'SI', name: 'SPEED INDEX' },
    ];

    // "Why the site is slow" items from audit diagnostics
    const slowItems = [];
    if (mobileMetrics?.unusedJs) slowItems.push({ value: mobileMetrics.unusedJs, desc: 'unused JavaScript loaded on homepage' });
    if (mobileMetrics?.unusedCss) slowItems.push({ value: mobileMetrics.unusedCss, desc: 'unused CSS shipped to the browser' });
    if (mobileMetrics?.modernImages) slowItems.push({ value: mobileMetrics.modernImages, desc: 'savings from modern image formats (WebP/AVIF)' });
    if (mobileMetrics?.fontDisplay) slowItems.push({ value: mobileMetrics.fontDisplay, desc: 'font-display savings' });
    // Fallback to raw metrics if no diagnostics
    if (!slowItems.length) {
      if (mobileMetrics?.fcp) slowItems.push({ value: mobileMetrics.fcp, desc: 'First Contentful Paint (FCP): time until the first text or image is painted' });
      if (mobileMetrics?.lcp) slowItems.push({ value: mobileMetrics.lcp, desc: 'Largest Contentful Paint (LCP): time until the largest element is rendered' });
      if (mobileMetrics?.cls) slowItems.push({ value: mobileMetrics.cls, desc: 'Cumulative Layout Shift (CLS): measures visual stability of the page' });
      if (mobileMetrics?.inp) slowItems.push({ value: mobileMetrics.inp, desc: 'Interaction to Next Paint (INP): responsiveness to user input' });
    }

    // Use site URL as title (matching PDF), with fallback
    const siteUrlDisplay = f.siteUrl ? f.siteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '') : 'Website Performance';

    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">AUDIT - WEBSITE</div>
      <h2 class="rpt-page-title">${edt('pagespeedTitle', f.pagespeedTitle || f.clientName || siteUrlDisplay)}</h2>
      ${subtitleParts.length ? `<p class="rpt-page-subtitle">${edt('pagespeedSubtitle', f.pagespeedSubtitle || subtitleParts.join(' · '))}</p>` : ''}
      ${speedSection('MOBILE', mobileScore, mobileMetrics, mobileMetricDefs, 'mobile')}
      ${speedSection('DESKTOP', desktopScore, desktopMetrics, desktopMetricDefs, 'desktop')}
      ${slowItems.length ? `<div class="rpt-callout" style="margin-top:30px">
        <div class="rpt-callout-title">${edt('slowTitle', f.slowTitle || 'Why the site is slow.')}</div>
        <div class="rpt-slow-grid">
          ${slowItems.map((s, si) => {
            const edits = f._slowItemEdits?.[si] || {};
            const dVal = edits.value != null ? edits.value : String(s.value);
            const dDesc = edits.desc != null ? edits.desc : s.desc;
            return `<div class="rpt-slow-item">
            <div class="rpt-slow-item-value"><span class="rpt-editable" contenteditable="true" data-edit-field="slowItems" data-edit-type="slow-value" data-edit-index="${si}">${esc(dVal)}</span></div>
            <div class="rpt-slow-item-desc"><span class="rpt-editable" contenteditable="true" data-edit-field="slowItems" data-edit-type="slow-desc" data-edit-index="${si}">${esc(dDesc)}</span></div>
          </div>`;
          }).join('')}
        </div>
      </div>` : ''}
      ${footer}
    </div>`);
  }

  // ============ P4: WEBSITE FINDINGS ============
  const findings = f.webFindings || [];
  if (findings.length) {
    const auditDate = data.hideDate ? '' : String(f.proposalDate || '');
    const platform = platformName;
    const findingsSubParts = [auditDate ? `Audited ${auditDate}` : '', platform].filter(Boolean);

    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">AUDIT - WEBSITE</div>
      <h2 class="rpt-page-title">${edt('webFindingsTitle', f.webFindingsTitle || 'The site works. It doesn\'t convert.')}</h2>
      ${findingsSubParts.length ? `<p class="rpt-page-subtitle">${esc(findingsSubParts.join(' · '))}</p>` : ''}
      <div class="rpt-findings-grid" style="margin-top:20px">
        ${findings.map((fi: { title: string; description: string }, idx: number) => `<div class="rpt-finding">
          <div class="rpt-finding-title"><span class="rpt-editable" contenteditable="true" data-edit-field="webFindings" data-edit-type="finding-title" data-edit-index="${idx}">${esc(fi.title)}</span></div>
          <div class="rpt-finding-desc"><span class="rpt-editable" contenteditable="true" data-edit-field="webFindings" data-edit-type="finding-desc" data-edit-index="${idx}">${esc(fi.description)}</span></div>
        </div>`).join('')}
      </div>
      ${footer}
    </div>`);
  }

  // ============ P5: WEBSITE SEO AUDIT ============
  const seoFindings = String(f.seoFindings || '').split('\n\n').filter(Boolean);
  const seoTableRows = String(f.seoTableRows || '').split('\n').filter(Boolean).map(line => {
    const parts = line.split('|').map(s => s.trim());
    return { area: parts[0] || '', status: parts[1] || '' };
  });

  if (seoFindings.length || seoTableRows.length) {
    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">AUDIT - WEBSITE SEO</div>
      <h2 class="rpt-page-title">${edt('seoTitle', f.seoTitle || 'Invisible to search results.')}</h2>
      ${seoFindings.length ? `<div class="rpt-detailed-findings" style="margin-top:20px">
        ${seoFindings.map((block, bIdx) => {
          const lines = block.split('\n');
          const title = lines[0] || '';
          const desc = lines.slice(1).join(' ') || '';
          return `<div class="rpt-detailed-finding">
            <div class="rpt-detailed-finding-title"><span class="rpt-editable" contenteditable="true" data-edit-field="seoFindings" data-edit-type="paragraph-title" data-edit-index="${bIdx}">${esc(title)}</span></div>
            <div class="rpt-detailed-finding-desc"><span class="rpt-editable" contenteditable="true" data-edit-field="seoFindings" data-edit-type="paragraph-desc" data-edit-index="${bIdx}">${esc(desc)}</span></div>
          </div>`;
        }).join('')}
      </div>` : ''}
      ${seoTableRows.length ? `<table class="rpt-table" style="margin-top:25px">
        <thead style="background:var(--rpt-dark)"><tr><th style="color:var(--rpt-on-dark)">Area</th><th style="color:var(--rpt-on-dark)">Status</th></tr></thead>
        <tbody>${seoTableRows.map((row, rIdx) => {
          const statusLower = row.status.toLowerCase();
          const statusClass = statusLower.includes('pass') || statusLower.includes('good') || statusLower.includes('yes') ? 'rpt-status-pass' : statusLower.includes('fail') || statusLower.includes('missing') || statusLower.includes('no') ? 'rpt-status-fail' : 'rpt-status-warn';
          return `<tr><td>${edtCell('seoTableRows', rIdx, 0, row.area)}</td><td class="${statusClass}">${edtCell('seoTableRows', rIdx, 1, row.status)}</td></tr>`;
        }).join('')}</tbody>
      </table>` : ''}
      ${footer}
    </div>`);
  }

  // ============ P6: SOCIAL & PAID AUDIT ============
  const socialStats = String(f.socialAuditStats || '').split('\n').filter(Boolean).map(line => {
    const parts = line.split('|').map(s => s.trim());
    return { label: parts[0] || '', value: parts[1] || '' };
  });
  const socialTableRows = String(f.socialAuditTable || '').split('\n').filter(Boolean).map(line => {
    const parts = line.split('|').map(s => s.trim());
    return { area: parts[0] || '', observation: parts[1] || '' };
  });

  if (socialStats.length || socialTableRows.length) {
    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">AUDIT - SOCIAL &amp; PAID ADVERTISING</div>
      <h2 class="rpt-page-title">${edt('socialAuditTitle', f.socialAuditTitle || 'No proactive channel.')}</h2>
      ${socialStats.length ? `<div class="rpt-stat-grid-centered" style="margin-top:20px">
        ${socialStats.map(s => `<div class="rpt-stat-card-centered">
          <div class="rpt-stat-label">${esc(s.label)}</div>
          <div class="rpt-stat-value">${esc(s.value)}</div>
        </div>`).join('')}
      </div>` : ''}
      ${socialTableRows.length ? `<table class="rpt-table" style="margin-top:25px">
        <thead style="background:var(--rpt-dark)"><tr><th style="color:var(--rpt-on-dark)">Area</th><th style="color:var(--rpt-on-dark)">Observation</th></tr></thead>
        <tbody>${socialTableRows.map((row, rIdx) => `<tr><td>${edtCell('socialAuditTable', rIdx, 0, row.area)}</td><td>${edtCell('socialAuditTable', rIdx, 1, row.observation)}</td></tr>`).join('')}</tbody>
      </table>` : ''}
      ${footer}
    </div>`);
  }

  // ============ SOCIAL MEDIA SECTION ============
  if (secs.socialMedia) {
    pages.push(`<div class="rpt-page rpt-divider" style="${cv}background:radial-gradient(ellipse at top left, var(--rpt-accent) 0%, var(--rpt-dark) 100%)">
      <h2 class="rpt-divider-title">Social Media<br>Management</h2>
      <p class="rpt-divider-subtitle">${edt('smDividerSubtitle', f.smDividerSubtitle || 'Amplifying culture. Patients choose providers they feel connected to.')}</p>
    </div>`);

    const smCards = String(f.smCards || '').split('\n').filter(Boolean).map(line => {
      const parts = line.split('|').map(s => s.trim());
      return { title: parts[0] || '', desc: parts[1] || '' };
    });

    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">SOCIAL MEDIA MANAGEMENT</div>
      <h2 class="rpt-page-title">${edt('smTitle', f.smTitle || 'The real team, on a real cadence.')}</h2>
      ${f.smNarrative ? `<div class="rpt-narrative" style="margin-top:10px">
        ${edtParagraphs('smNarrative', f.smNarrative)}
      </div>` : ''}
      ${smCards.length ? `<div class="rpt-card-grid" style="margin-top:25px">${smCards.map((c, i) => `
        <div class="rpt-card">
          <div class="rpt-card-label">${edtCell('smCards', i, 0, c.title)}</div>
          <div class="rpt-card-desc">${edtCell('smCards', i, 1, c.desc)}</div>
        </div>`).join('')}</div>` : ''}
      ${footer}
    </div>`);
  }

  // ============ WEBSITE IMPROVEMENT SECTION ============
  if (secs.website) {
    pages.push(`<div class="rpt-page rpt-divider" style="${cv}background:radial-gradient(ellipse at top left, var(--rpt-accent) 0%, var(--rpt-dark) 100%)">
      <h2 class="rpt-divider-title">Website<br>Improvement</h2>
      <p class="rpt-divider-subtitle">${edt('webDividerSubtitle', f.webDividerSubtitle || 'Your digital front door. The site must reflect the quality of care provided in the office.')}</p>
    </div>`);

    // Mockup page – always shown; placeholder when no image uploaded
    {
      if (data.showMockups) {
        const beforeItems = val('mockupBefore', 'Outdated design\nPoor mobile experience\nSlow load times\nNo clear calls to action').split('\n').filter(Boolean);
        const afterItems  = val('mockupAfter', 'Modern, professional design\nMobile-first responsive layout\nOptimized for speed\nClear CTAs and booking integration').split('\n').filter(Boolean);
        pages.push(`<div class="rpt-page rpt-content rpt-mockup-page" style="${cv}">
          <div class="rpt-page-label" style="color:var(--rpt-accent)">WEBSITE IMPROVEMENT</div>
          <h2 class="rpt-page-title">${edt('mockupTitle', f.mockupTitle || 'What your website might look with us')}</h2>
          <div class="rpt-mockup-img-wrap">
            ${data.mockupUrl
              ? `<img src="${imgUrl(data.mockupUrl)}" class="rpt-mockup-img" alt="Mockup" />`
              : `<div class="rpt-mockup-placeholder"><span>Upload a mockup image in the Website Improvement panel</span></div>`}
          </div>
          <div class="rpt-comparison">
            <div class="rpt-comparison-col">
              <h4 class="rpt-comparison-before">${edt('mockupBeforeLabel', f.mockupBeforeLabel || 'BEFORE')}</h4>
              <ul>${beforeItems.map((item, i) => `<li>${edtListItem('mockupBefore', i, item)}</li>`).join('')}</ul>
            </div>
            <div class="rpt-comparison-col">
              <h4 class="rpt-comparison-with">${edt('mockupAfterLabel', f.mockupAfterLabel || `WITH ${partnerName.toUpperCase()}`)}</h4>
              <ul>${afterItems.map((item, i) => `<li>${edtListItem('mockupAfter', i, item)}</li>`).join('')}</ul>
            </div>
          </div>
          ${footer}
        </div>`);

        // Full-bleed screenshot page - contained, top-anchored
        if (data.mockupUrl2) {
          pages.push(`<div class="rpt-page rpt-screenshot-page" style="${cv}">
            <div class="rpt-page-label" style="color:var(--rpt-accent)">WEBSITE IMPROVEMENT</div>
            <div class="rpt-screenshot-wrapper">
              <img src="${imgUrl(data.mockupUrl2)}" class="rpt-screenshot-img" alt="Website design" />
            </div>
            ${footer}
          </div>`);
        }
      } else {
        // Mockups OFF: combine How It Helps + before/after bullets on one page
        const beforeItems = val('mockupBefore', 'Outdated design\nPoor mobile experience\nSlow load times\nNo clear calls to action').split('\n').filter(Boolean);
        const afterItems  = val('mockupAfter', 'Modern, professional design\nMobile-first responsive layout\nOptimized for speed\nClear CTAs and booking integration').split('\n').filter(Boolean);
        pages.push(`<div class="rpt-page rpt-content" style="${cv}">
          <div class="rpt-page-label" style="color:var(--rpt-accent)">WEBSITE IMPROVEMENT</div>
          <h2 class="rpt-page-title">${edt('mockupTitle', f.mockupTitle || 'How a Well-Designed Website Helps')}</h2>
          ${f.webHowItHelps ? `<div class="rpt-narrative" style="margin-top:20px">${edtParagraphs('webHowItHelps', f.webHowItHelps)}</div>` : ''}
          <div class="rpt-comparison" style="margin-top:25px">
            <div class="rpt-comparison-col">
              <h4 class="rpt-comparison-before">${edt('mockupBeforeLabel', f.mockupBeforeLabel || 'BEFORE')}</h4>
              <ul>${beforeItems.map((item, i) => `<li>${edtListItem('mockupBefore', i, item)}</li>`).join('')}</ul>
            </div>
            <div class="rpt-comparison-col">
              <h4 class="rpt-comparison-with">${edt('mockupAfterLabel', f.mockupAfterLabel || 'WITH ' + partnerName.toUpperCase())}</h4>
              <ul>${afterItems.map((item, i) => `<li>${edtListItem('mockupAfter', i, item)}</li>`).join('')}</ul>
            </div>
          </div>
          ${footer}
        </div>`);
      }
    }

    // How It Helps page (only when mockups are ON; merged into combined page when OFF)
    if (data.showMockups && f.webHowItHelps) {
      pages.push(`<div class="rpt-page rpt-content" style="${cv}">
        <div class="rpt-page-label" style="color:var(--rpt-accent)">WEBSITE IMPROVEMENT</div>
        <h2 class="rpt-page-title">How It Helps</h2>
        <div class="rpt-narrative" style="margin-top:25px">${edtParagraphs('webHowItHelps', f.webHowItHelps)}</div>
        ${footer}
      </div>`);
    }
  }

  // ============ SEO SECTION ============
  if (secs.seo) {
    pages.push(`<div class="rpt-page rpt-divider" style="${cv}background:radial-gradient(ellipse at top left, var(--rpt-accent) 0%, var(--rpt-dark) 100%)">
      <h2 class="rpt-divider-title">SEO<br>Optimization</h2>
      <p class="rpt-divider-subtitle">${edt('seoDividerSubtitle', f.seoDividerSubtitle || 'Local and organic dominance, showing up when patients are actively searching.')}</p>
    </div>`);

    const seoServices = String(f.seoServices || '').split('\n').filter(Boolean).map(line => {
      const parts = line.split('|').map(s => s.trim());
      return { label: parts[0] || '', title: parts[1] || '', desc: parts[2] || parts[1] || '' };
    });

    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">SEO OPTIMIZATION</div>
      <h2 class="rpt-page-title">${edt('seoTimelineTitle', f.seoTimelineTitle || 'Show up right when they\'re searching.')}</h2>
      ${seoServices.length ? `<div class="rpt-service-rows">
        ${seoServices.map((row, i) => `<div class="rpt-service-row">
          <div class="rpt-service-label" style="color:var(--rpt-accent)">${edtCell('seoServices', i, 0, row.label)}</div>
          <div class="rpt-service-content"><strong>${edtCell('seoServices', i, 1, row.title)}</strong><p>${edtCell('seoServices', i, 2, row.desc)}</p></div>
        </div>`).join('')}
      </div>` : ''}
      ${f.seoHowItHelps ? `<div class="rpt-narrative" style="margin-top:25px">${edtParagraphs('seoHowItHelps', f.seoHowItHelps)}</div>` : ''}
      ${footer}
    </div>`);
  }

  // ============ PAID ADS SECTION ============
  if (secs.paidAds) {
    pages.push(`<div class="rpt-page rpt-divider" style="${cv}background:radial-gradient(ellipse at top left, var(--rpt-accent) 0%, var(--rpt-dark) 100%)">
      <h2 class="rpt-divider-title">Paid<br>Advertising</h2>
      <p class="rpt-divider-subtitle">${edt('adsDividerSubtitle', f.adsDividerSubtitle || 'Capturing passive and active patients, high-intent search plus warm-market social.')}</p>
    </div>`);

    const adsServices = String(f.adsServices || '').split('\n').filter(Boolean).map(line => {
      const parts = line.split('|').map(s => s.trim());
      return { label: parts[0] || '', title: parts[1] || '', desc: parts[2] || parts[1] || '' };
    });

    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">PAID ADVERTISING</div>
      <h2 class="rpt-page-title">${edt('adsTitle', f.adsTitle || 'Capture care today. Build awareness for tomorrow.')}</h2>
      ${adsServices.length ? `<div class="rpt-service-rows">
        ${adsServices.map((row, i) => `<div class="rpt-service-row">
          <div class="rpt-service-label" style="color:var(--rpt-accent)">${edtCell('adsServices', i, 0, row.label)}</div>
          <div class="rpt-service-content"><strong>${edtCell('adsServices', i, 1, row.title)}</strong><p>${edtCell('adsServices', i, 2, row.desc)}</p></div>
        </div>`).join('')}
      </div>` : ''}
      ${f.adsHowItHelps ? `<div class="rpt-narrative" style="margin-top:25px">${edtParagraphs('adsHowItHelps', f.adsHowItHelps)}</div>` : ''}
      ${footer}
    </div>`);
  }

  // ============ CRM SECTION ============
  if (secs.crm) {
    const crmFeatures = String(f.crmFeatures || '').split('\n').filter(Boolean).map(line => {
      const parts = line.split('|').map(s => s.trim());
      return { title: parts[0] || '', desc: parts[1] || '' };
    });
    if (crmFeatures.length || f.crmNarrative) {
      pages.push(`<div class="rpt-page rpt-divider" style="${cv}background:radial-gradient(ellipse at top left, var(--rpt-accent) 0%, var(--rpt-dark) 100%)">
        <h2 class="rpt-divider-title">CRM &amp;<br>Automation</h2>
        <p class="rpt-divider-subtitle">${edt('crmDividerSubtitle', f.crmDividerSubtitle || "GoHighLevel as your practice's central CRM, connecting lead capture, booking, follow-up, and retention in one platform.")}</p>
      </div>`);

      pages.push(`<div class="rpt-page rpt-content" style="${cv}">
        <div class="rpt-page-label" style="color:var(--rpt-accent)">CRM &amp; AUTOMATION</div>
        <h2 class="rpt-page-title">${edt('crmTitle', f.crmTitle || 'Why do you need a CRM?')}</h2>
        ${f.crmNarrative ? `<div class="rpt-narrative" style="margin-top:10px">
          ${edtParagraphs('crmNarrative', f.crmNarrative)}
        </div>` : ''}
        ${crmFeatures.length ? `<div class="rpt-feature-grid" style="margin-top:25px">${crmFeatures.map((c, i) => `
          <div class="rpt-feature-card"><h4>${edtCell('crmFeatures', i, 0, c.title)}</h4><p>${edtCell('crmFeatures', i, 1, c.desc)}</p></div>`).join('')}</div>` : ''}
        ${f.crmCallout ? `<div class="rpt-hipaa-callout" style="margin-top:30px">
          <div class="rpt-hipaa-label" style="color:var(--rpt-accent)">${edt('crmCalloutLabel', f.crmCalloutLabel || 'HIPAA COMPLIANCE')} &middot; OUR GUARANTEE</div>
          ${String(f.crmCallout).split('\n\n').filter(Boolean).map((p, i) => i === 0 ? `<div class="rpt-hipaa-bold">${edt('crmCallout', p, 'textarea')}</div>` : `<p class="rpt-hipaa-text rpt-editable" contenteditable="true" data-edit-field="crmCallout" data-edit-type="paragraph" data-edit-index="${i}">${esc(p)}</p>`).join('')}
        </div>` : ''}
        ${footer}
      </div>`);
    }
  }


  // ============ ORGANIC CASE STUDY ============
  if (secs.organicCaseStudy) {
    const orgF = f;
    const orgTitle = orgF.orgCsTitle || 'Case Study';
    const orgSubtitle = orgF.orgCsSubtitle || '';
    const orgDesc = orgF.orgCsDescription || '';
    const img1 = data.orgCsImage1;
    const img2 = data.orgCsImage2;

    // Build stat columns (only shown ones)
    let statCols = '';
    let statCount = 0;
    for (let n = 1; n <= 3; n++) {
      if (orgF['orgCsStat'+n+'Show'] === false) continue;
      statCount++;
      const label = orgF['orgCsStat'+n+'Label'] || ['TOTAL IMPRESSIONS','POST REACH','POSTS PUBLISHED'][n-1];
      const value = orgF['orgCsStat'+n+'Value'];
      if (!value) continue;
      const sub = orgF['orgCsStat'+n+'Sub'] || '';
      statCols += `
        <div style="flex:1;text-align:left">
          <div style="font-size:10px;letter-spacing:1.5px;color:var(--rpt-text-muted);text-transform:uppercase;font-weight:600;margin-bottom:6px">${edt('orgCsStat'+n+'Label', label)}</div>
          <div style="font-size:36px;font-weight:700;line-height:1.1;margin-bottom:4px">${edt('orgCsStat'+n+'Value', value)}</div>
          <div style="font-size:12px;color:var(--rpt-text-muted)">${edt('orgCsStat'+n+'Sub', sub)}</div>
        </div>`;
    }

    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">CASE STUDIES - ORGANIC MARKETING</div>
      <h2 class="rpt-page-title" style="font-size:32px;margin-bottom:4px">${edt('orgCsTitle', orgTitle)}</h2>
      ${orgSubtitle ? `<div style="font-size:11px;letter-spacing:1.5px;color:var(--rpt-text-muted);text-transform:uppercase;font-weight:600;margin-bottom:12px">${edt('orgCsSubtitle', orgSubtitle)}</div>` : ''}
      ${orgDesc ? `<div class="rpt-narrative" style="margin-top:0;margin-bottom:20px;padding:0">${edt('orgCsDescription', orgDesc)}</div>` : ''}
      ${(img1 || img2) ? `<div style="font-size:10px;letter-spacing:1.5px;color:var(--rpt-text-muted);text-transform:uppercase;font-weight:600;margin-bottom:10px">CONTENT SAMPLES</div>
      <div style="display:flex;gap:12px;margin-bottom:25px">
        ${img1 ? `<div style="flex:1;border-radius:8px;overflow:hidden"><img src="${imgUrl(img1)}" style="width:100%;display:block;border-radius:8px" alt="Content sample 1" /></div>` : ''}
        ${img2 ? `<div style="flex:1;border-radius:8px;overflow:hidden"><img src="${imgUrl(img2)}" style="width:100%;display:block;border-radius:8px" alt="Content sample 2" /></div>` : ''}
      </div>` : ''}
      ${statCount > 0 ? `<div style="display:flex;gap:20px;margin-top:15px">${statCols}</div>` : ''}
      ${footer}
    </div>`);
  }

  // ============ CASE STUDIES (after CRM & Automation) ============
  // Every text, title and image here is editable; edits are stored in this proposal's own copy.
  if (data.selectedCases.length) {
    pages.push(`<div class="rpt-page rpt-divider" style="${cv}background:radial-gradient(ellipse at top left, var(--rpt-accent) 0%, var(--rpt-dark) 100%)">
      <h2 class="rpt-divider-title" style="white-space:pre-line">${edt('caseDividerTitle', f.caseDividerTitle || 'Before\n& After')}</h2>
      <p class="rpt-divider-subtitle">${edt('caseDividerSubtitle', f.caseDividerSubtitle || "How we've done this same work for other practices, and the results that followed.")}</p>
    </div>`);

    for (const caseId of data.selectedCases) {
      const cs = f.caseStudies?.[caseId];
      if (!cs) continue;
      caseStudyPages(cs, {
        id: caseId, edit: true, cv, footer,
        label: edt('caseSectionLabel', f.caseSectionLabel || 'CASE STUDIES'),
      }).forEach(html => pages.push(html));
    }
  }

  // ============ PRICING PAGE ============
  const investItems = String(f.investmentItems || '').split('\n').filter(Boolean).map(line => {
    const parts = line.split('|').map(s => s.trim());
    return { service: parts[0] || '', price: parts[1] || '' };
  });

  if (investItems.length || f.investmentIntro) {
    // Calculate total (numeric values only)
    const totalVal = investItems.reduce((sum, item) => {
      const num = parseFloat((item.price || '').replace(/[^0-9.]/g, ''));
      return sum + (isNaN(num) ? 0 : num);
    }, 0);
    const hasNumericPrices = investItems.some(item => !isNaN(parseFloat((item.price || '').replace(/[^0-9.]/g, ''))));
    const totalDisplay = hasNumericPrices ? ('$' + totalVal.toLocaleString('en-US', {minimumFractionDigits: 0, maximumFractionDigits: 2})) : '';

    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">PRICING</div>
      <h2 class="rpt-page-title">Your Investment</h2>
      ${f.investmentIntro ? `<div class="rpt-narrative" style="margin-top:10px"><p>${edt('investmentIntro', f.investmentIntro, 'textarea')}</p></div>` : ''}
      ${investItems.length ? `<table class="rpt-pricing-table" style="margin-top:25px">
        <thead><tr>
          <th class="rpt-pricing-header-cell" style="text-align:left">Item</th>
          <th class="rpt-pricing-header-cell" style="text-align:right">Price</th>
        </tr></thead>
        <tbody>
          ${investItems.map((item, i) => `<tr class="rpt-pricing-row">
            <td class="rpt-pricing-cell">${edtCell('investmentItems', i, 0, item.service)}</td>
            <td class="rpt-pricing-cell rpt-pricing-price">${edtCell('investmentItems', i, 1, item.price)}</td>
          </tr>`).join('')}
          ${totalDisplay ? `<tr class="rpt-pricing-total-row">
            <td class="rpt-pricing-total-cell">Total</td>
            <td class="rpt-pricing-total-cell rpt-pricing-total-price">${totalDisplay}</td>
          </tr>` : ''}
        </tbody>
      </table>` : ''}
      ${f.pricingNotes ? `<p class="rpt-pricing-notes">${edt('pricingNotes', f.pricingNotes, 'textarea')}</p>` : ''}
      ${footer}
    </div>`);
  }

  // ============ NEXT STEPS / CTA ============
  const steps = String(f.nextSteps || '').split('\n').filter(Boolean);
  if (steps.length) {
    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">NEXT STEPS</div>
      <h2 class="rpt-page-title">Ready to Grow?</h2>
      <div style="margin-top:30px;display:flex;flex-direction:column;gap:20px">
        ${steps.map((step, i) => `<div style="display:flex;gap:20px;align-items:flex-start">
          <div style="flex:0 0 55px;height:55px;border-radius:50%;background:var(--rpt-accent);color:var(--rpt-on-dark);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:22.5px">${i + 1}</div>
          <div style="flex:1;padding-top:12.5px;font-size:18.8px;color:var(--rpt-text)">${edtListItem('nextSteps', i, step.replace(/^\d+\.\s*/, ''))}</div>
        </div>`).join('')}
      </div>
      <div style="margin-top:60px;text-align:center">
        <p style="font-size:22.5px;font-weight:700;color:var(--rpt-accent)">${edt('ctaHeadline', f.ctaHeadline || 'Let\'s build something great together.')}</p>
        <p style="font-size:17.5px;color:var(--rpt-text-muted);margin-top:10px">${esc(partnerName)}</p>
      </div>
      ${footer}
    </div>`);
  }

  return pages
}
