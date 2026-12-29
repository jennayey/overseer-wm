import { imgUrl } from "../base-path.ts"
import { edt, edtCell, esc, type Html } from "./edit.ts"
import { themeStyle } from "./theme.ts"
import type { ProposalData, RenderContext } from "./types.ts"

/** Pages of the paid ads proposal, as HTML. Ported from the original Supertool. */
export function renderAdsProposal(data: ProposalData, ctx: RenderContext): Html[] {

  const f = data.fields;
  const secs = data.sections;
  const partner = ctx.partner;
  const partnerLogo = partner?.logoImageId ? imgUrl(partner.logoImageId) : null;
  const cv = themeStyle(partner);
  const footer = `<div class="rpt-footer"><span>PREPARED FOR ${esc((f.preparedFor || f.clientName || '').toUpperCase())}</span><span>CONFIDENTIAL</span></div>`;

  const pages: Html[] = [];

  // ============ P1: COVER ============
  pages.push(`<div class="rpt-page rpt-cover" style="${cv}background:radial-gradient(ellipse at bottom right, color-mix(in srgb, var(--rpt-accent) 13%, transparent) 0%, var(--rpt-dark) 60%)">
    <div class="rpt-cover-center">
      ${partnerLogo ? `<img src="${partnerLogo}" class="rpt-cover-logo" alt="Logo" />` : ''}
      <div class="rpt-pa-cover-bar"></div>
      <div class="rpt-cover-label" style="color:var(--rpt-on-dark)">${edt('coverLabel', f.coverLabel)}</div>
      <h1 class="rpt-cover-title">${edt('clientName', f.clientName)}</h1>
      <div class="rpt-cover-subtitle" style="margin-top:14px;font-size:17px;color:var(--rpt-on-dark);opacity:0.9;max-width:640px">${edt('coverSubtitle', f.coverSubtitle)}</div>
    </div>
    <div class="rpt-cover-bottom">
      <div class="rpt-pa-cover-meta-row">
        <div>
          <span class="rpt-cover-meta-label">Prepared For</span>
          <span class="rpt-cover-meta-value">${edt('preparedFor', f.preparedFor)}</span>
        </div>
        <div>
          <span class="rpt-cover-meta-label">Channel</span>
          <span class="rpt-cover-meta-value">${edt('channel', f.channel)}</span>
        </div>
        <div>
          <span class="rpt-cover-meta-label">Date</span>
          <span class="rpt-cover-meta-value">${edt('proposalDate', f.proposalDate)}</span>
        </div>
      </div>
    </div>
  </div>`);

  // ============ P2: STRATEGY AT A GLANCE ============
  if (secs.strategyGlance) {
    pages.push(`<div class="rpt-page" style="${cv}">
      <div class="rpt-content">
        <div class="rpt-page-label">${edt('p2Eyebrow', f.p2Eyebrow)}</div>
        <h2 class="rpt-page-title">${edt('p2Title', f.p2Title, 'textarea')}</h2>
        <div class="rpt-page-subtitle" style="max-width:640px">${edt('p2Intro', f.p2Intro)}</div>

        <div class="rpt-pa-stat-grid-4">
          ${[1,2,3,4].map(i => `
          <div class="rpt-stat-card">
            <div class="rpt-stat-label">${edt(`stat${i}Label`, f[`stat${i}Label`])}</div>
            <div class="rpt-stat-value" style="white-space:nowrap">${edt(`stat${i}Value`, f[`stat${i}Value`])}</div>
            ${f[`stat${i}Unit`] ? `<div class="rpt-pa-unit-inline" style="margin-left:0;line-height:1.1">${edt(`stat${i}Unit`, f[`stat${i}Unit`])}</div>` : ''}
            <div class="rpt-stat-desc">${edt(`stat${i}Desc`, f[`stat${i}Desc`])}</div>
          </div>`).join('')}
        </div>

        <h3 style="font-size:22px;font-weight:600;color:var(--rpt-text);margin-top:36px;letter-spacing:-0.5px">${edt('whyHeading', f.whyHeading)}</h3>
        <div class="rpt-service-rows rpt-pa-tight">
          ${[1,2,3].map(i => `
          <div class="rpt-service-row">
            <div class="rpt-service-label">${edt(`why${i}Label`, f[`why${i}Label`], 'textarea')}</div>
            <div class="rpt-service-content">
              <strong>${edt(`why${i}Title`, f[`why${i}Title`])}</strong>
              <p>${edt(`why${i}Desc`, f[`why${i}Desc`])}</p>
            </div>
          </div>`).join('')}
        </div>
      </div>
      ${footer}
    </div>`);
  }

  // ============ P3: 01 THE STRATEGY ============
  if (secs.strategy) {
    pages.push(`<div class="rpt-page" style="${cv}">
      <div class="rpt-content">
        <div class="rpt-page-label">${edt('p3Eyebrow', f.p3Eyebrow)}</div>
        <h2 class="rpt-page-title">${edt('p3Title', f.p3Title, 'textarea')}</h2>

        <div class="rpt-callout" style="margin-top:26px">
          <div class="rpt-callout-label">${edt('objectiveLabel', f.objectiveLabel)}</div>
          <div class="rpt-callout-title" style="text-transform:none;letter-spacing:-0.2px;color:var(--rpt-text);font-size:17px">${edt('objectiveTitle', f.objectiveTitle)}</div>
          <div class="rpt-callout-text" style="margin-top:6px">${edt('objectiveDesc', f.objectiveDesc)}</div>
        </div>

        <div class="rpt-service-rows" style="margin-top:24px">
          <div class="rpt-service-row">
            <div class="rpt-service-label">${edt('targetLabel', f.targetLabel)}</div>
            <div class="rpt-service-content">
              <strong>${edt('targetTitle', f.targetTitle)}</strong>
              <p>${edt('targetDesc', f.targetDesc)}</p>
            </div>
          </div>
        </div>

        <h3 style="font-size:20px;font-weight:600;color:var(--rpt-text);margin-top:22px;letter-spacing:-0.4px">${edt('creativeHeading', f.creativeHeading)}</h3>
        <div class="rpt-pa-creative-grid">
          <div class="rpt-pa-creative-card">
            <div class="rpt-pa-creative-label">${edt('creative1Label', f.creative1Label)}</div>
            <div class="rpt-pa-creative-quote">${edt('creative1Quote', f.creative1Quote)}</div>
          </div>
          <div class="rpt-pa-creative-card">
            <div class="rpt-pa-creative-label">${edt('creative2Label', f.creative2Label)}</div>
            <div class="rpt-pa-creative-quote">${edt('creative2Quote', f.creative2Quote)}</div>
          </div>
        </div>

        <div class="rpt-service-rows" style="margin-top:16px">
          <div class="rpt-service-row">
            <div class="rpt-service-label">${edt('formatsLabel', f.formatsLabel)}</div>
            <div class="rpt-service-content">
              <strong>${edt('formatsTitle', f.formatsTitle)}</strong>
              <p>${edt('formatsDesc', f.formatsDesc)}</p>
            </div>
          </div>
          <div class="rpt-service-row">
            <div class="rpt-service-label">${edt('offerLabel', f.offerLabel)}</div>
            <div class="rpt-service-content">
              <strong>${edt('offerTitle', f.offerTitle)}</strong>
              <p>${edt('offerDesc', f.offerDesc)}</p>
            </div>
          </div>
        </div>
      </div>
      ${footer}
    </div>`);
  }

  // ============ P4: 02 FUNNEL & BENCHMARKS ============
  if (secs.funnel) {
    const arrow = `<div class="rpt-pa-funnel-arrow"><svg viewBox="0 0 24 24" fill="none"><path d="M5 12h14m0 0l-6-6m6 6l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`;
    const stepCard = (n: number) => `
      <div class="rpt-pa-funnel-step">
        <div class="rpt-pa-funnel-step-num">${edt(`step${n}Num`, f[`step${n}Num`])}</div>
        <div class="rpt-pa-funnel-step-title">${edt(`step${n}Title`, f[`step${n}Title`])}</div>
        <div class="rpt-pa-funnel-step-desc">${edt(`step${n}Desc`, f[`step${n}Desc`])}</div>
      </div>`;

    const benchRows = String(f.benchmarkRows || '').split('\n').filter(Boolean);

    pages.push(`<div class="rpt-page" style="${cv}">
      <div class="rpt-content">
        <div class="rpt-page-label">${edt('p4Eyebrow', f.p4Eyebrow)}</div>
        <h2 class="rpt-page-title">${edt('p4Title', f.p4Title, 'textarea')}</h2>

        <div class="rpt-pa-funnel-row">
          ${stepCard(1)}${arrow}${stepCard(2)}${arrow}${stepCard(3)}${arrow}${stepCard(4)}
        </div>

        <div class="rpt-callout" style="margin-top:26px">
          <div class="rpt-callout-label">${edt('speedLabel', f.speedLabel)}</div>
          <div class="rpt-callout-title" style="text-transform:none;letter-spacing:-0.2px;color:var(--rpt-text);font-size:17px">${edt('speedTitle', f.speedTitle)}</div>
          <div class="rpt-callout-text" style="margin-top:6px">${edt('speedDesc', f.speedDesc)}</div>
        </div>

        <div class="rpt-keep" style="margin-top:24px">
        <h3 style="font-size:20px;font-weight:600;color:var(--rpt-text);letter-spacing:-0.4px">${edt('benchHeading', f.benchHeading)}</h3>
        <table class="rpt-table" style="margin-top:12px">
          <thead>
            <tr><th>Metric</th><th>Benchmark</th><th>What it means for you</th></tr>
          </thead>
          <tbody>
            ${benchRows.map((row, ri) => {
              const cols = row.split('|').map(c => c.trim());
              return `<tr>
                <td>${edtCell('benchmarkRows', ri, 0, cols[0] || '')}</td>
                <td><span class="rpt-pa-perf">${edtCell('benchmarkRows', ri, 1, cols[1] || '')}</span></td>
                <td>${edtCell('benchmarkRows', ri, 2, cols[2] || '')}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
        </div>
      </div>
      ${footer}
    </div>`);
  }

  // ============ P5: 03 BUDGET & TRACK RECORD ============
  if (secs.budget) {
    const usRows = String(f.usPerfRows || '').split('\n').filter(Boolean);
    const phRows = String(f.phPerfRows || '').split('\n').filter(Boolean);
    pages.push(`<div class="rpt-page" style="${cv}">
      <div class="rpt-content">
        <div class="rpt-page-label">${edt('p5Eyebrow', f.p5Eyebrow)}</div>
        <h2 class="rpt-page-title">${edt('p5Title', f.p5Title, 'textarea')}</h2>

        <div class="rpt-pa-stat-grid-2">
          <div class="rpt-stat-card">
            <div class="rpt-stat-label">${edt('monthlyLabel', f.monthlyLabel)}</div>
            <div class="rpt-stat-value">${edt('monthlyValue', f.monthlyValue)}</div>
          </div>
          <div class="rpt-stat-card">
            <div class="rpt-stat-label">${edt('dailyLabel', f.dailyLabel)}</div>
            <div class="rpt-stat-value">${edt('dailyValue', f.dailyValue)}</div>
          </div>
        </div>

        <div class="rpt-service-rows" style="margin-top:26px">
          <div class="rpt-service-row">
            <div class="rpt-service-label">${edt('buysLabel', f.buysLabel)}</div>
            <div class="rpt-service-content">
              <strong>${edt('buysTitle', f.buysTitle)}</strong>
              <p>${edt('buysDesc', f.buysDesc)}</p>
            </div>
          </div>
          <div class="rpt-service-row">
            <div class="rpt-service-label">${edt('lowerLabel', f.lowerLabel)}</div>
            <div class="rpt-service-content">
              <strong>${edt('lowerTitle', f.lowerTitle)}</strong>
              <p>${edt('lowerDesc', f.lowerDesc)}</p>
            </div>
          </div>
        </div>

        <div class="rpt-keep">
        <div class="rpt-pa-table-eyebrow">${edt('usPerfEyebrow', f.usPerfEyebrow)}</div>
        <table class="rpt-table">
          <thead>
            <tr><th>Industry</th><th>Industry average</th><th>Our performance</th></tr>
          </thead>
          <tbody>
            ${usRows.map((row, ri) => {
              const cols = row.split('|').map(c => c.trim());
              return `<tr>
                <td>${edtCell('usPerfRows', ri, 0, cols[0] || '')}</td>
                <td>${edtCell('usPerfRows', ri, 1, cols[1] || '')}</td>
                <td><span class="rpt-pa-perf">${edtCell('usPerfRows', ri, 2, cols[2] || '')}</span></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
        </div>

        <div class="rpt-keep">
        <div class="rpt-pa-table-eyebrow">${edt('phPerfEyebrow', f.phPerfEyebrow)}</div>
        <table class="rpt-table">
          <thead>
            <tr><th>Industry</th><th>Industry average</th><th>Our performance</th></tr>
          </thead>
          <tbody>
            ${phRows.map((row, ri) => {
              const cols = row.split('|').map(c => c.trim());
              return `<tr>
                <td>${edtCell('phPerfRows', ri, 0, cols[0] || '')}</td>
                <td>${edtCell('phPerfRows', ri, 1, cols[1] || '')}</td>
                <td><span class="rpt-pa-perf">${edtCell('phPerfRows', ri, 2, cols[2] || '')}</span></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
        </div>
      </div>
      ${footer}
    </div>`);
  }

  // ============ P6: 04 PROOF FROM ADS MANAGER ============
  if (secs.proof) {
    const shot = (i: number) => {
      const src = data.screenshots?.[`shot${i}`];
      const box = src
        ? `<div class="rpt-pa-shot-imgbox"><img src="${imgUrl(src)}" alt=""></div>`
        : `<div class="rpt-pa-shot-imgbox rpt-empty" style="min-height:110px">Upload a screenshot in the form panel</div>`;
      return `<div class="rpt-pa-shot-row">
        <div class="rpt-pa-shot-head">
          <div class="rpt-pa-shot-label">${edt(`shot${i}Label`, f[`shot${i}Label`])}</div>
          <div class="rpt-pa-shot-price">${edt(`shot${i}Price`, f[`shot${i}Price`])}</div>
        </div>
        ${box}
      </div>`;
    };
    pages.push(`<div class="rpt-page" style="${cv}">
      <div class="rpt-content">
        <div class="rpt-page-label">${edt('p6Eyebrow', f.p6Eyebrow)}</div>
        ${[1,2,3,4,5].map(shot).join('')}
      </div>
      ${footer}
    </div>`);
  }

  return pages
}
