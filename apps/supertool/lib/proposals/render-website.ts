import { imgUrl } from "../base-path.ts"
import { edt, edtListItem, edtJson, edtPart, edtTitled, esc, parseRows, type Html } from "./edit.ts"
import { caseStudyPages } from "./render-case.ts"
import { themeStyle } from "./theme.ts"
import type { ProposalData, RenderContext } from "./types.ts"

/** Pages of the new website proposal, as HTML. Ported from the original Supertool. */
export function renderWebsiteProposal(data: ProposalData, ctx: RenderContext): Html[] {
  const val = (key: string, fallback: string): string => f[key] || (ctx.defaults[key] = fallback)

  const f = data.fields;
  const secs = data.sections;
  const partner = ctx.partner;

  const partnerName = partner?.name || f.preparedBy || 'Your Agency';
  const partnerLogo = partner?.logoImageId ? imgUrl(partner.logoImageId) : null;
  const bizName = f.businessName || 'Business Name';

  const cv = themeStyle(partner);
  const footer = `<div class="rpt-footer"><span>PREPARED FOR ${esc(bizName.toUpperCase())}</span><span>CONFIDENTIAL</span></div>`;

  const pages: Html[] = [];

  // ============ COVER PAGE ============
  pages.push(`<div class="rpt-page rpt-cover" style="${cv}background:radial-gradient(ellipse at bottom right, color-mix(in srgb, var(--rpt-accent) 13%, transparent) 0%, var(--rpt-dark) 60%)">
    <div class="rpt-cover-center">
      ${partnerLogo ? `<img src="${partnerLogo}" class="rpt-cover-logo" alt="Logo" />` : ''}
      ${data.clientLogoUrl ? `<img src="${imgUrl(data.clientLogoUrl)}" style="display:block;max-width:200px;height:auto;margin-bottom:20px" alt="Client Logo" />` : ''}
      <div class="rpt-cover-label" style="color:var(--rpt-on-dark)">${edt('coverLabel', f.coverLabel || 'NEW WEBSITE PROPOSAL')}</div>
      <h1 class="rpt-cover-title">${edt('businessName', bizName)}</h1>
    </div>
    <div class="rpt-cover-bottom">
      <span style="color:var(--rpt-on-dark);opacity:0.7">${edt('proposalDate', f.proposalDate)}</span>
      <span style="color:var(--rpt-accent)">${esc(partnerName)}</span>
    </div>
  </div>`);

  // ============ INTRODUCTION PAGE ============
  const introDefault = f.industry
    ? `Every day, potential customers search online for ${f.industry.toLowerCase()} services in their area. Without a professional website, ${bizName} is invisible to these searchers. This proposal outlines how a custom-built website will establish your online presence, attract new customers, and grow your business.`
    : `A professional website is essential for any modern business. This proposal outlines how a custom-built website will establish your online presence and grow your business.`;

  let introContent = `
    <div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">${edt('introLabel', f.introLabel || 'INTRODUCTION')}</div>
        <h2 class="rpt-page-title">${edt('introHeading', f.introHeading || 'Why Your Business Needs a Website')}</h2>
        ${edtTitled('introParagraphs', val('introParagraphs', introDefault))}`;

  if (f.profileUrl) {
    introContent += `
        <div style="margin-top:24px;padding:16px 20px;background:color-mix(in srgb, var(--rpt-accent) 8%, transparent);border-left:3px solid var(--rpt-accent);border-radius:0 8px 8px 0;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--rpt-accent);margin-bottom:6px;">Current Online Presence</div>
          <a href="${esc(f.profileUrl)}" style="color:var(--rpt-accent);font-size:13px;word-break:break-all;" target="_blank">${esc(f.profileUrl)}</a>
        </div>`;
  }

  // "Why your business needs a website" content is now combined into the Business Impact page

  introContent += `
      ${footer}
    </div>`;
  pages.push(introContent);

  // ============ WHAT YOUR WEBSITE WILL INCLUDE ============
  if (secs.websiteContents) {
    const contentsDefault = val('contentsItems', defaultContents(f.industry, bizName));
    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">${edt('contentsLabel', f.contentsLabel || 'WEBSITE FEATURES')}</div>
        <h2 class="rpt-page-title">${edt('contentsHeading', f.contentsHeading || 'What Your Website Will Include')}</h2>
        ${edtTitled('contentsItems', contentsDefault)}
      ${footer}
    </div>`);
  }

  // ============ WHAT YOUR WEBSITE WILL LOOK LIKE ============
  if (data.showMockups) {
    const beforeItems = val('mockupBefore', 'No website or custom domain\nNo brand identity or logo\nNo Google visibility for local search\nCompetitors dominate search results').split('\n').filter(Boolean);
    const afterItems = val('mockupAfter', 'Custom website on your own domain\nFull portfolio with project case studies\nLocal SEO, schema markup, Google visibility\nClear calls-to-action and booking funnel').split('\n').filter(Boolean);
    pages.push(`<div class="rpt-page rpt-content rpt-mockup-page" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">${edt('mockupLabel', f.mockupLabel || 'WEBSITE DEVELOPMENT')}</div>
      <h2 class="rpt-page-title">${edt('mockupTitle', f.mockupTitle || 'What your website will look like with us.')}</h2>
      <div class="rpt-narrative" style="margin-top:15px;padding:0">${edt('mockupIntro', f.mockupIntro || 'A mobile-first build - modern, fast, and built to convert. Homepage mockup below.', 'textarea')}</div>
      <div class="rpt-mockup-img-wrap">
        ${data.mockupUrl
          ? `<img src="${imgUrl(data.mockupUrl)}" class="rpt-mockup-img" alt="Mockup" />`
          : `<div class="rpt-mockup-placeholder"><span>Upload a mockup image in the panel above</span></div>`}
      </div>
      <div class="rpt-comparison">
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

    // Full-bleed screenshot page
    if (data.mockupUrl2) {
      pages.push(`<div class="rpt-page rpt-screenshot-page" style="${cv}">
        <div class="rpt-page-label" style="color:var(--rpt-accent)">${edt('mockupLabel2', f.mockupLabel2 || 'WEBSITE DEVELOPMENT')}</div>
        <div class="rpt-screenshot-wrapper">
          <img src="${imgUrl(data.mockupUrl2)}" class="rpt-screenshot-img" alt="Website design" />
        </div>
        ${footer}
      </div>`);
    }
  } else {
    // Mockups OFF: show before/after bullets without mockup images
    const beforeItems = val('mockupBefore', 'No website or custom domain\nNo brand identity or logo\nNo Google visibility for local search\nCompetitors dominate search results').split('\n').filter(Boolean);
    const afterItems = val('mockupAfter', 'Custom website on your own domain\nFull portfolio with project case studies\nLocal SEO, schema markup, Google visibility\nClear calls-to-action and booking funnel').split('\n').filter(Boolean);
    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">${edt('mockupLabel', f.mockupLabel || 'WEBSITE DEVELOPMENT')}</div>
      <h2 class="rpt-page-title">${edt('mockupTitle', f.mockupTitle || 'How a Well-Designed Website Helps')}</h2>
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

  // ============ HOW IT WILL HELP YOUR BUSINESS (card format) ============
  if (secs.benefits) {
    const benefitsDefault = val('benefitsList', defaultBenefits(f.industry, bizName));
    // Parse benefits into cards (Title - Description format)
    const nwpBenefitCards: { title: string; desc: string }[] = [];
    const rawBenefits = benefitsDefault;
    rawBenefits.split('\n\n').filter(Boolean).forEach(p => {
      const dash = p.indexOf(' - ');
      if (dash > 0 && dash < 60) {
        nwpBenefitCards.push({ title: p.substring(0, dash), desc: p.substring(dash + 3) });
      } else {
        nwpBenefitCards.push({ title: '', desc: p });
      }
    });

    // Build narrative intro from the intro page's "why" content
    const whyDefault = (!f.profileUrl && f.industry) ? (f.whyWebsite || whyWebsite(f.industry, bizName)) : '';

    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">${edt('benefitsLabel', f.benefitsLabel || 'BUSINESS IMPACT')}</div>
        <h2 class="rpt-page-title">${edt('benefitsHeading', f.benefitsHeading || 'How It Will Help Your Business')}</h2>
        ${whyDefault ? `<div class="rpt-narrative" style="margin-top:15px;padding:0">${edt('whyWebsite', whyDefault, 'textarea')}</div>` : ''}
        ${nwpBenefitCards.length ? `<div class="rpt-card-grid" style="margin-top:25px">${nwpBenefitCards.map((c, i) => `
          <div class="rpt-card">
            <div class="rpt-card-label">${edtPart('benefitsList', i, 'title', c.title)}</div>
            <div class="rpt-card-desc">${edtPart('benefitsList', i, 'body', c.desc)}</div>
          </div>`).join('')}</div>` : ''}
      ${footer}
    </div>`);
  }

  // ============ PRICING & PACKAGES ============
  if (secs.pricing) {
    const pricingIntroDefault = f.pricingIntro || 'We offer flexible packages to match your needs and budget. Each package includes a fully responsive, mobile-friendly website with the features your business needs to succeed online.';
    const nwpPricingItems = parseRows(val('pricingItems', DEFAULT_PRICING));
    // Calculate total
    const nwpTotalVal = nwpPricingItems.reduce((sum, item) => {
      const num = parseFloat((item.price || '').replace(/[^0-9.]/g, ''));
      return sum + (isNaN(num) ? 0 : num);
    }, 0);
    const nwpHasNumeric = nwpPricingItems.some(item => !isNaN(parseFloat((item.price || '').replace(/[^0-9.]/g, ''))));
    const nwpTotalDisplay = nwpHasNumeric ? ('$' + nwpTotalVal.toLocaleString('en-US', {minimumFractionDigits: 0, maximumFractionDigits: 2})) : '';

    pages.push(`<div class="rpt-page rpt-content" style="${cv}">
      <div class="rpt-page-label" style="color:var(--rpt-accent)">${edt('investmentLabel', f.investmentLabel || 'INVESTMENT')}</div>
        <h2 class="rpt-page-title">${edt('pricingHeading', f.pricingHeading || 'Your Investment')}</h2>
        <div class="rpt-narrative" style="margin-top:10px"><p>${edt('pricingIntro', pricingIntroDefault, 'textarea')}</p></div>
        ${nwpPricingItems.length ? `<table class="rpt-pricing-table" style="margin-top:25px">
          <thead><tr>
            <th class="rpt-pricing-header-cell" style="text-align:left">${edt('pricingColItem', f.pricingColItem || 'Item')}</th>
            <th class="rpt-pricing-header-cell" style="text-align:right">${edt('pricingColPrice', f.pricingColPrice || 'Price')}</th>
          </tr></thead>
          <tbody>
            ${nwpPricingItems.map((item, i) => `<tr class="rpt-pricing-row">
              <td class="rpt-pricing-cell">${edtJson('pricingItems', i, 'service', item.service)}</td>
              <td class="rpt-pricing-cell rpt-pricing-price">${edtJson('pricingItems', i, 'price', item.price)}</td>
            </tr>`).join('')}
            ${nwpTotalDisplay ? `<tr class="rpt-pricing-total-row">
              <td class="rpt-pricing-total-cell">${edt('pricingTotalLabel', f.pricingTotalLabel || 'Total')}</td>
              <td class="rpt-pricing-total-cell rpt-pricing-total-price">${nwpTotalDisplay}</td>
            </tr>` : ''}
          </tbody>
        </table>` : ''}
        ${f.pricingNotes ? `<p class="rpt-pricing-notes">${edt('pricingNotes', f.pricingNotes, 'textarea')}</p>` : ''}
      ${footer}
    </div>`);
  }

  // ============ NEXT STEPS ============
  const nextDefault = val('nextSteps', `Ready to get started? Here's what happens next:\n\n1. We'll schedule a quick discovery call to understand your goals\n2. Our team will create a custom design mockup for your review\n3. Once approved, we'll build and launch your new website\n\nContact us today to take the first step toward growing your business online.`);
  pages.push(`<div class="rpt-page rpt-content" style="${cv}">
    <div class="rpt-page-label" style="color:var(--rpt-accent)">${edt('nextStepsLabel', f.nextStepsLabel || 'NEXT STEPS')}</div>
      <h2 class="rpt-page-title">${edt('nextStepsHeading', f.nextStepsHeading || 'Next Steps')}</h2>
      ${edtTitled('nextSteps', nextDefault)}
      <div style="margin-top:40px;text-align:center;">
        <div style="font-size:20px;font-weight:700;color:var(--rpt-accent);">${esc(partnerName)}</div>
        ${f.contactEmail ? `<div style="margin-top:8px;font-size:13px;color:var(--rpt-muted)">${esc(f.contactEmail)}</div>` : ''}
      </div>
    ${footer}
  </div>`);


  // ============ ORGANIC CASE STUDY ============
  if (secs.organicCaseStudy) {
    const orgF = data.fields;
    const orgTitle = orgF.orgCsTitle || 'Case Study';
    const orgSubtitle = orgF.orgCsSubtitle || '';
    const orgDesc = orgF.orgCsDescription || '';
    const img1 = data.orgCsImage1;
    const img2 = data.orgCsImage2;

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
      ${orgDesc ? `<div class="rpt-narrative" style="margin-top:0;margin-bottom:20px;padding:0">${edt('orgCsDescription', orgDesc, 'textarea')}</div>` : ''}
      ${(img1 || img2) ? `<div style="font-size:10px;letter-spacing:1.5px;color:var(--rpt-text-muted);text-transform:uppercase;font-weight:600;margin-bottom:10px">CONTENT SAMPLES</div>
      <div style="display:flex;gap:12px;margin-bottom:25px">
        ${img1 ? `<div style="flex:1;border-radius:8px;overflow:hidden"><img src="${imgUrl(img1)}" style="width:100%;display:block;border-radius:8px" alt="Content sample 1" /></div>` : ''}
        ${img2 ? `<div style="flex:1;border-radius:8px;overflow:hidden"><img src="${imgUrl(img2)}" style="width:100%;display:block;border-radius:8px" alt="Content sample 2" /></div>` : ''}
      </div>` : ''}
      ${statCount > 0 ? `<div style="display:flex;gap:20px;margin-top:15px">${statCols}</div>` : ''}
      ${footer}
    </div>`);
  }

  for (const caseId of data.selectedCases) {
    const cs = f.caseStudies?.[caseId]
    if (cs) pages.push(...caseStudyPages(cs, { id: caseId, edit: true, cv, footer, label: esc('CASE STUDY') }))
  }

  return pages
}

// ---- Industry-specific default content ----
function whyWebsite(industry: string, biz: string): string {
  const reasons: Record<string, string> = {
    'Restaurant / Food Service': `97% of consumers search online before visiting a restaurant. Without a website, ${biz} is missing out on customers who want to see your menu, hours, and location before choosing where to eat. A website also lets you take online reservations and delivery orders directly, without paying third-party commission fees.`,
    'Salon / Barbershop': `Over 80% of salon clients start their search online. A professional website for ${biz} would showcase your services, portfolio, and allow 24/7 online booking. This means new clients can find you and book appointments even when you're busy with other clients.`,
    'General Contractor': `Homeowners increasingly vet contractors online before making a call. A website for ${biz} would display your portfolio of completed projects, customer testimonials, and licensing information, giving potential clients the confidence to choose you over competitors.`,
    'Plumber': `When a pipe bursts at midnight, the first thing people do is search for a plumber online. Without a website, ${biz} is invisible during these critical moments. A professional website ensures you appear in local searches and makes it easy for emergency customers to call you immediately.`,
    'Dental / Medical Practice': `9 out of 10 patients research healthcare providers online before booking. A website for ${biz} would highlight your services, accepted insurance, patient testimonials, and allow online appointment scheduling, making it easier for new patients to choose your practice.`,
    'Law Firm': `The majority of people seeking legal help begin their search online. A professional website for ${biz} establishes credibility, showcases your areas of expertise, and provides potential clients with the information they need to reach out with confidence.`,
    'Real Estate Agent': `Over 95% of home buyers use the internet during their home search. A website for ${biz} would feature your listings, neighborhood expertise, client testimonials, and make it easy for buyers and sellers to connect with you directly.`,
    'Fitness / Gym': `Most people research fitness options online before committing. A website for ${biz} would showcase your facilities, class schedules, membership options, and trainer profiles, helping potential members make the decision to join.`,
  };
  return reasons[industry] || `In today's digital world, customers expect every business to have a website. Without one, ${biz} may be losing potential customers to competitors who do have an online presence. A professional website establishes credibility, makes you discoverable in search results, and gives customers the information they need to choose you.`;
}

function defaultContents(industry: string, biz: string) {
  return `Homepage - A visually striking landing page that introduces ${biz || 'your business'} and immediately communicates your value proposition to visitors.

About Page - Tell your story, showcase your team, and build trust with potential customers through your experience and credentials.

Services / Menu Page - A detailed breakdown of what you offer, with descriptions and pricing to help customers make informed decisions.

Contact Page - Multiple ways to reach you including a contact form, phone number, email, and an embedded map showing your location.

Mobile-Responsive Design - Your website will look and function perfectly on phones, tablets, and desktops, ensuring no customer is turned away by a poor mobile experience.

SEO Optimization - Built with search engine best practices so your business appears in local search results when potential customers are looking for ${industry ? industry.toLowerCase() + ' services' : 'services like yours'}.

Fast Loading Speed - Optimized for performance so visitors don't leave due to slow page loads, which is critical for both user experience and search rankings.`;
}

function defaultBenefits(industry: string, biz: string) {
  return `24/7 Visibility - Your website works around the clock, showcasing ${biz || 'your business'} to potential customers even when you're closed or busy serving existing clients.

Credibility & Trust - A professional website signals to customers that you are established, legitimate, and invested in your business. First impressions matter, and your website is often the first thing people see.

Lead Generation - Every visitor to your website is a potential customer. With clear calls-to-action, contact forms, and click-to-call buttons, your website turns browsers into buyers.

Cost-Effective Marketing - Unlike print ads or billboards, a website provides ongoing marketing 24/7 at a fraction of the cost. Plus, it can be updated instantly with new offers, seasonal specials, or service changes.

Competitive Advantage - Many of your competitors already have websites. Having a professional online presence ensures you're not losing business simply because customers couldn't find you.

Customer Convenience - Modern customers expect to find information online before making decisions. Your website gives them menus, pricing, hours, and answers to common questions instantly.`;
}

export const DEFAULT_PRICING = JSON.stringify([
    { service: 'Website Design', price: '$2,000' },
    { service: 'Website Development', price: '$3,500' },
    { service: 'Content & Copywriting', price: '$1,000' },
    { service: 'SEO Setup & Optimization', price: '$500' },
    { service: 'Hosting & Launch', price: '$500' }
  ])

