/** Styles of the proposal pages, used by both the live preview and the PDF so they match. */
export const REPORT_CSS = `
.rpt-preview-wrapper{--rpt-accent:#e2115a;--rpt-tint:#fffff0;--rpt-dark:#000000;--rpt-text:#161616;--rpt-text-muted:#9ca3af;--rpt-on-dark:#ffffff;--rpt-page:#ffffff;--rpt-surface:#f4f4f4;--rpt-border:#dde0e5;--rpt-good:#16a34a;--rpt-warn:#d39000;--rpt-poor:#ff3131}
.rpt-preview-wrapper{display:flex;flex-direction:column;align-items:center;gap:40px;padding:40px 0;background:#e5e7eb}
.rpt-page{width:816px;min-height:1155px;background:var(--rpt-page);border-radius:5px;box-shadow:0 2px 12px rgba(0,0,0,0.15);position:relative;overflow:hidden;font-family:'Inter', sans-serif;color:var(--rpt-text);font-size:15px;line-height:1.4}
.rpt-cover{background:var(--rpt-dark);color:var(--rpt-on-dark);display:flex;flex-direction:column;justify-content:space-between;padding:52.5px 60px 60px 52.5px;height:1155px}
.rpt-cover-logo{display:block;height:auto;width:auto;max-width:200px;object-fit:contain;object-position:left center;align-self:flex-start;margin-bottom:30px}
.rpt-cover-center{flex:1;display:flex;flex-direction:column;justify-content:center;gap:20px}
.rpt-cover-label{color:var(--rpt-on-dark);font-family:'Inter', sans-serif;font-size:12.4px;font-weight:500;letter-spacing:1px;text-transform:uppercase}
.rpt-cover-title{font-family:'Mont', 'Inter', sans-serif;font-size:67.5px;font-weight:400;line-height:67.5px;letter-spacing:-2.4px;color:var(--rpt-on-dark);max-width:812.5px}
.rpt-cover-subtitle{font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:color-mix(in srgb, var(--rpt-on-dark) 65%, transparent);line-height:1.4;margin-top:10px}
.rpt-cover-bottom{display:flex;gap:60px;border-top:1.3px solid color-mix(in srgb, var(--rpt-on-dark) 15%, transparent);padding-top:30px}
.rpt-cover-meta{display:flex;flex-direction:column;gap:10px}
.rpt-cover-meta-label{font-family:'Inter', sans-serif;font-size:12.4px;font-weight:500;text-transform:uppercase;letter-spacing:1px;color:color-mix(in srgb, var(--rpt-on-dark) 50%, transparent)}
.rpt-cover-meta-value{font-family:'Inter', sans-serif;font-size:20px;font-weight:400;color:var(--rpt-on-dark)}
.rpt-cover-arrow{border:2.5px solid var(--rpt-on-dark);margin-left:auto;width:60px;height:60px;border-radius:50%;display:flex;align-items:center;justify-content:center}
.rpt-cover-arrow svg{width:40px;height:40px;fill:none}
.rpt-divider{height:1155px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:100px 52.5px 60px 52.5px;background:radial-gradient(ellipse at center, var(--rpt-accent) 0%, var(--rpt-dark) 100%);color:var(--rpt-on-dark)}
.rpt-section-label{font-family:'Inter', sans-serif;font-size:15px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:var(--rpt-on-dark);margin-bottom:20px}
.rpt-divider-title{font-family:'Mont', 'Inter', sans-serif;font-size:67.5px;font-weight:400;line-height:67.5px;letter-spacing:-2.4px;margin-bottom:25px}
.rpt-divider-subtitle{font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:color-mix(in srgb, var(--rpt-on-dark) 75%, transparent);max-width:525px;line-height:1.4}
.rpt-content{padding:52.5px 60px 60px 52.5px;display:flex;flex-direction:column}
.rpt-page-label{font-family:'Inter', sans-serif;font-size:15px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:var(--rpt-accent)}
.rpt-page-title{font-family:'Inter', sans-serif;font-size:52.5px;font-weight:400;color:var(--rpt-text);line-height:52.5px;letter-spacing:-1.8px;margin-top:20px}
.rpt-page-subtitle{font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:var(--rpt-text);line-height:1.4;margin-top:20px}
.rpt-narrative{font-family:'Inter', sans-serif;font-size:15px;font-weight:400;line-height:1.5;color:var(--rpt-text);border:1.3px dashed transparent;padding:5px 7.5px;border-radius:5px;transition:border-color 0.2s;min-height:25px}
.rpt-narrative:hover{border-color:var(--rpt-border)}
.rpt-narrative:focus{border-color:var(--rpt-accent);outline:none}
.rpt-narrative p{margin-bottom:15px}
.rpt-narrative p:last-child{margin-bottom:0}
.rpt-stat-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:60px}
.rpt-stat-card{background:var(--rpt-surface);border-radius:15px;padding:20px;display:flex;flex-direction:column;gap:3.7px}
.rpt-stat-label{font-family:'Inter', sans-serif;font-size:12.4px;font-weight:500;text-transform:uppercase;letter-spacing:1px;color:var(--rpt-text)}
.rpt-stat-value{font-family:'Inter', sans-serif;font-size:43.3px;font-weight:600;color:var(--rpt-accent);line-height:53.8px;letter-spacing:-2.8px}
.rpt-stat-unit{font-family:'Inter', sans-serif;font-size:25px;font-weight:400;color:var(--rpt-text-muted);margin-left:2.5px}
.rpt-stat-desc{font-family:'Inter', sans-serif;font-size:12.4px;font-weight:500;letter-spacing:0.9px;color:var(--rpt-text);line-height:1.4}
.rpt-stat-grid-centered{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.rpt-stat-card-centered{background:var(--rpt-surface);border-radius:15px;padding:20px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:3.7px}
.rpt-stat-card-centered .rpt-stat-label{font-size:12.4px}
.rpt-stat-card-centered .rpt-stat-value{font-size:43.3px;font-weight:600;color:var(--rpt-text);line-height:53.8px;letter-spacing:-2.8px}
.rpt-card-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.rpt-card{background:var(--rpt-surface);border-radius:15px;padding:20px;display:flex;flex-direction:column;gap:3.7px;position:relative}
.rpt-card-icon-wrapper{position:absolute;top:20px;right:20px;width:40px;height:40px;display:flex;align-items:center;justify-content:center}
.rpt-card-icon-wrapper svg{width:35px;height:35px}
.rpt-card-icon-svg{width:35px;height:35px}
.rpt-card-label{font-family:'Inter', sans-serif;font-size:12.4px;font-weight:500;text-transform:uppercase;letter-spacing:1px;color:var(--rpt-text)}
.rpt-card-title{font-family:'Inter', sans-serif;font-size:15px;font-weight:600;color:var(--rpt-text)}
.rpt-card-value{font-family:'Inter', sans-serif;font-size:43.3px;font-weight:600;color:var(--rpt-accent);line-height:53.8px;letter-spacing:-2.8px}
.rpt-card-desc{font-family:'Inter', sans-serif;font-size:15px;font-weight:400;letter-spacing:0;color:var(--rpt-text);line-height:1.5}
.rpt-metric-row{display:flex;gap:20px}
.rpt-metric-card{flex:1;background:var(--rpt-surface);border-radius:15px;padding:20px;text-align:center}
.rpt-metric-value{font-family:'Inter', sans-serif;font-size:43.3px;font-weight:600;color:var(--rpt-accent);line-height:53.8px;letter-spacing:-2.8px;margin-bottom:3.7px}
.rpt-metric-label{font-family:'Inter', sans-serif;font-size:12.4px;font-weight:500;color:var(--rpt-text);text-transform:uppercase;letter-spacing:1px}
.rpt-speed-section{display:flex;align-items:flex-start;gap:0;padding:20px 0;border-top:1.3px solid var(--rpt-border)}
.rpt-speed-label{flex:0 0 105px;font-family:'Inter', sans-serif;font-size:10px;font-weight:500;text-transform:uppercase;letter-spacing:0.8px;color:var(--rpt-text);padding-top:5px}
.rpt-speed-metrics{flex:1;display:flex;flex-direction:column;gap:20px}
.rpt-speed-metric-row{display:flex;flex-direction:column;gap:2.5px}
.rpt-speed-metric-name{font-family:'Inter', sans-serif;font-size:10px;font-weight:500;text-transform:uppercase;letter-spacing:0.8px;color:var(--rpt-text-muted)}
.rpt-speed-metric-value{font-family:'Inter', sans-serif;font-size:27.2px;font-weight:400;letter-spacing:-0.6px;color:inherit;line-height:1.2}
.rpt-speed-badge{display:inline-block;font-family:'Inter', sans-serif;font-size:12px;font-weight:400;letter-spacing:0.4px;margin-left:10px}
.rpt-speed-badge.poor{color:var(--rpt-poor)}
.rpt-speed-badge.needs-work{color:var(--rpt-warn)}
.rpt-speed-badge.good{color:var(--rpt-good)}
.rpt-speed-donut{flex:0 0 200px;display:flex;align-items:center;justify-content:center}
.rpt-donut-svg{width:162.5px;height:162.5px}
.rpt-donut-bg{fill:none;stroke:var(--rpt-border);stroke-width:6}
.rpt-donut-fg{fill:none;stroke-width:6;stroke-linecap:round;transform:rotate(-90deg);transform-origin:center}
.rpt-donut-score{font-family:'Inter', sans-serif;font-size:35px;font-weight:400;letter-spacing:-1.3px;fill:var(--rpt-text)}
.rpt-donut-max{font-family:'Inter', sans-serif;font-size:10px;font-weight:400;fill:var(--rpt-text-muted)}
.rpt-score-row{display:flex;gap:20px}
.rpt-score-card{flex:1;background:var(--rpt-surface);border-radius:15px;padding:20px;display:flex;align-items:center;gap:25px}
.rpt-score-circle{width:90px;height:90px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:'Inter', sans-serif;font-size:30px;font-weight:600;color:var(--rpt-on-dark);flex-shrink:0}
.rpt-score-circle.score-good{background:var(--rpt-good)}
.rpt-score-circle.score-avg{background:var(--rpt-warn)}
.rpt-score-circle.score-poor{background:var(--rpt-poor)}
.rpt-score-info{display:flex;flex-direction:column;gap:2.5px}
.rpt-score-type{font-family:'Inter', sans-serif;font-size:15px;font-weight:600;color:var(--rpt-text)}
.rpt-score-sublabel{font-family:'Inter', sans-serif;font-size:12.4px;font-weight:500;letter-spacing:0.9px;color:var(--rpt-text)}
.rpt-score-desc{font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:var(--rpt-text);line-height:1.4;margin-top:5px}
.rpt-slow-grid{display:grid;grid-template-columns:1fr 1fr;gap:25px 40px;margin-top:10px}
.rpt-slow-item-value{font-family:'Inter', sans-serif;font-size:27.2px;font-weight:400;letter-spacing:-0.9px;color:var(--rpt-text);line-height:1.2;margin-bottom:5px}
.rpt-slow-item-desc{font-family:'Inter', sans-serif;font-size:9.8px;font-weight:400;letter-spacing:0px;color:var(--rpt-text);line-height:1.4}
.rpt-table{width:100%;border-collapse:collapse;font-family:'Inter', sans-serif;font-size:15px}
.rpt-table thead{background:var(--rpt-dark);color:var(--rpt-on-dark)}
.rpt-table th{padding:15px;text-align:left;font-family:'Inter', sans-serif;font-weight:600;font-size:15px;text-transform:none;letter-spacing:normal}
.rpt-table td{padding:15px;border-bottom:1.3px solid color-mix(in srgb, var(--rpt-text) 32%, var(--rpt-page));color:var(--rpt-text);font-size:15px;line-height:1.4;letter-spacing:0.01em;background:var(--rpt-tint)}
.rpt-table tbody tr:last-child td{border-bottom:none}
.rpt-table .rpt-status-pass{color:var(--rpt-good);font-weight:600}
.rpt-table .rpt-status-fail{color:var(--rpt-poor);font-weight:600}
.rpt-table .rpt-status-warn{color:var(--rpt-warn);font-weight:600}
.rpt-pricing-table{width:100%;border-collapse:collapse;font-family:'Inter', sans-serif}
.rpt-pricing-header-cell{background:var(--rpt-text);color:var(--rpt-on-dark);font-size:13.5px;font-weight:600;letter-spacing:0.8px;text-transform:uppercase;padding:13px 16px}
.rpt-pricing-row{background:var(--rpt-tint)}
.rpt-pricing-row:nth-child(even){background:color-mix(in srgb, var(--rpt-tint) 97%, var(--rpt-text))}
.rpt-pricing-cell{padding:12px 16px;font-size:15px;color:var(--rpt-text);border-bottom:1px solid var(--rpt-border)}
.rpt-pricing-price{text-align:right;font-weight:600}
.rpt-pricing-total-row{background:var(--rpt-text)}
.rpt-pricing-total-cell{padding:13px 16px;font-size:15px;font-weight:700;color:var(--rpt-on-dark);border-top:2px solid var(--rpt-text)}
.rpt-pricing-total-price{text-align:right}
.rpt-pricing-notes{margin-top:14px;font-size:12px;color:var(--rpt-text-muted);font-style:italic}
.rpt-callout{background:var(--rpt-tint);border-left:6.3px solid var(--rpt-accent);border-radius:0;padding:15px 20px}
.rpt-callout-label{font-family:'Inter', sans-serif;font-size:15px;font-weight:600;text-transform:uppercase;letter-spacing:1.2px;color:var(--rpt-accent);margin-bottom:10px}
.rpt-callout-title{font-family:'Inter', sans-serif;font-size:15px;font-weight:600;color:var(--rpt-accent);text-transform:uppercase;margin-bottom:15px}
.rpt-callout-text{font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:var(--rpt-text);line-height:1.4}
.rpt-findings-grid{display:grid;grid-template-columns:1fr 1fr;gap:30px 25px}
.rpt-finding{padding:0;background:none;border-radius:0;border:none}
.rpt-finding-title{font-family:'Inter', sans-serif;font-size:15px;font-weight:600;text-transform:none;letter-spacing:normal;color:var(--rpt-text);margin-bottom:10px}
.rpt-finding-desc{font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:var(--rpt-text);line-height:1.4}
.rpt-detailed-findings{display:flex;flex-direction:column;gap:30px;margin-top:20px}
.rpt-detailed-finding{padding:0}
.rpt-detailed-finding-title{font-family:'Inter', sans-serif;font-size:15px;font-weight:600;color:var(--rpt-text);margin-bottom:7.5px}
.rpt-detailed-finding-desc{font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:var(--rpt-text);line-height:1.4}
.rpt-timeline{display:flex;flex-direction:column;gap:0;margin-top:60px}
.rpt-timeline-row{display:flex;align-items:flex-start;min-height:90px;padding:20px 0;border-bottom:1.3px solid var(--rpt-border);gap:30px}
.rpt-timeline-row:last-child{border-bottom:none}
.rpt-timeline-label{flex:0 0 100px;font-family:'Inter', sans-serif;font-size:15px;font-weight:600;text-transform:uppercase;color:var(--rpt-accent);padding-top:2.5px}
.rpt-timeline-content{flex:1;font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:var(--rpt-text);line-height:1.4}
.rpt-timeline-content strong{display:block;font-family:'Inter', sans-serif;font-size:15px;font-weight:600;color:var(--rpt-text);margin-bottom:2.5px}
.rpt-service-rows{display:flex;flex-direction:column;gap:0;margin-top:60px}
.rpt-service-row{display:flex;align-items:flex-start;min-height:100px;padding:22.5px 0;border-bottom:1.3px solid var(--rpt-border);gap:30px}
.rpt-service-row:last-child{border-bottom:none}
.rpt-service-label{flex:0 0 187.5px;font-family:'Inter', sans-serif;font-size:15px;font-weight:600;text-transform:uppercase;letter-spacing:1.2px;color:var(--rpt-accent);padding-top:5px}
.rpt-service-content{flex:1;font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:var(--rpt-text);line-height:1.4}
.rpt-service-content strong{display:block;font-family:'Inter', sans-serif;font-size:15px;font-weight:600;color:var(--rpt-text);margin-bottom:5px}
.rpt-service-content p{margin:0}
.rpt-mockup-page{padding:52.5px 60px 40px 52.5px;display:flex;flex-direction:column}
.rpt-screenshot-page{padding:40px 60px 40px 52.5px;display:flex;flex-direction:column}
.rpt-mockup-img-wrap{width:100%;aspect-ratio:16 / 9;border-radius:12px;overflow:hidden;border:1.3px solid var(--rpt-border);margin-top:18px;margin-bottom:4px;flex-shrink:0}
.rpt-mockup-img{width:100%;height:100%;object-fit:cover;object-position:top;display:block}
.rpt-mockup-placeholder{width:100%;height:100%;background:var(--rpt-surface);display:flex;align-items:center;justify-content:center}
.rpt-mockup-placeholder span{font-family:'Inter', sans-serif;font-size:13px;color:var(--rpt-text-muted);text-align:center;padding:20px}
.rpt-comparison{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:30px}
.rpt-comparison-col h4{font-family:'Inter', sans-serif;font-size:15px;font-weight:600;text-transform:uppercase;letter-spacing:1.2px;margin-bottom:15px}
.rpt-comparison-heading{font-family:'Inter', sans-serif;font-size:15px;font-weight:600;text-transform:uppercase;letter-spacing:1.2px;margin-bottom:15px}
.rpt-comparison-before{color:var(--rpt-text)}
.rpt-comparison-with{color:var(--rpt-accent)}
.rpt-comparison-col ul{list-style:none;padding:0;display:flex;flex-direction:column;gap:10px}
.rpt-comparison-col li{font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:var(--rpt-text);padding-left:20px;position:relative}
.rpt-comparison-col li::before{content:'';position:absolute;left:0;top:7.5px;width:7.5px;height:7.5px;border-radius:50%;background:var(--rpt-accent)}
.rpt-case-study{padding:52.5px 60px 60px 52.5px;display:flex;flex-direction:column;gap:25px}
.rpt-case-header{display:flex;flex-direction:column;gap:5px}
.rpt-case-name{font-family:'Inter', sans-serif;font-size:52.5px;font-weight:400;color:var(--rpt-text);line-height:52.5px;letter-spacing:-1.8px}
.rpt-case-meta{font-family:'Inter', sans-serif;font-size:15px;font-weight:500;text-transform:uppercase;letter-spacing:1.2px;color:var(--rpt-text)}
.rpt-case-images{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.rpt-case-img-wrap{display:flex;flex-direction:column}
.rpt-case-img-wrap img{width:100%;border-radius:15px;border:1.3px solid var(--rpt-border)}
.rpt-case-img-label{font-family:'Inter', sans-serif;font-size:15px;font-weight:500;text-transform:uppercase;letter-spacing:1px;color:var(--rpt-text);margin-bottom:10px}
.rpt-case-img-box{position:relative;border-radius:15px}
.rpt-case-img-box img{display:block}
.rpt-case-img-box.is-empty{min-height:240px;border:1.3px dashed var(--rpt-border);display:flex;align-items:center;justify-content:center}
.rpt-img-empty-hint{font-family:'Inter', sans-serif;font-size:13px;color:var(--rpt-text-muted)}
.rpt-img-replace{display:none;position:absolute;top:10px;right:10px;padding:6px 12px;border:none;border-radius:8px;background:var(--rpt-text);color:var(--rpt-on-dark);font-family:'Inter', sans-serif;font-size:12px;font-weight:600;cursor:pointer}
.rpt-case-img-box:hover .rpt-img-replace,.rpt-case-img-box.is-empty .rpt-img-replace{display:block}
.rpt-case-img-box.is-empty .rpt-img-replace{position:static}
.rpt-case-metrics{display:flex;gap:30px;margin-top:20px}
.rpt-case-metric{flex:1}
.rpt-case-metric-label{font-family:'Inter', sans-serif;font-size:15px;font-weight:500;text-transform:uppercase;letter-spacing:1px;color:var(--rpt-text);margin-bottom:10px}
.rpt-case-metric-value{font-family:'Inter', sans-serif;font-size:43.3px;font-weight:600;color:var(--rpt-text);line-height:53.8px;letter-spacing:-2.8px}
.rpt-case-metric-row{display:flex;align-items:baseline;gap:10px}
.rpt-case-metric-change{font-family:'Inter', sans-serif;font-size:20px;font-weight:600;color:var(--rpt-accent)}
.rpt-case-metric-change:has(.rpt-editable:empty){display:none}
.rpt-case-metric-from{font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:var(--rpt-text);margin-top:5px}
.rpt-case-testimonial{background:var(--rpt-tint);border-left:6.3px solid var(--rpt-accent);border-radius:0;padding:20px 30px;font-style:italic;font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:var(--rpt-text);line-height:1.5}
.rpt-feature-grid{display:grid;grid-template-columns:1fr 1fr;gap:40px}
.rpt-feature-card{background:none;border-radius:0;padding:0}
.rpt-feature-card h4{font-family:'Inter', sans-serif;font-size:15px;font-weight:500;text-transform:uppercase;letter-spacing:1.2px;color:var(--rpt-text);margin-bottom:10px}
.rpt-feature-card p{font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:var(--rpt-text);line-height:1.4}
.rpt-hipaa-callout{background:var(--rpt-tint);border-left:6.3px solid var(--rpt-accent);border-radius:0;padding:20px 30px}
.rpt-hipaa-label{font-family:'Inter', sans-serif;font-size:15px;font-weight:600;text-transform:uppercase;letter-spacing:1.2px;color:var(--rpt-accent);margin-bottom:15px}
.rpt-hipaa-bold{font-family:'Inter', sans-serif;font-size:15px;font-weight:600;color:var(--rpt-text);line-height:1.4;margin-bottom:15px}
.rpt-hipaa-text{font-family:'Inter', sans-serif;font-size:15px;font-weight:400;color:var(--rpt-text);line-height:1.4;margin-bottom:10px}
.rpt-hipaa-text:last-child{margin-bottom:0}
.rpt-footer{position:absolute;bottom:0;left:0;right:0;height:55px;display:flex;align-items:center;justify-content:space-between;padding:0 52.5px 0 52.5px;font-family:'Inter', sans-serif;font-size:10px;font-weight:500;text-transform:uppercase;letter-spacing:0.8px;color:var(--rpt-text-muted)}
.rpt-campaign-card{background:var(--rpt-surface);border:none;border-radius:15px;padding:20px;margin-bottom:20px}
.rpt-campaign-card--after{background:var(--rpt-tint)}
.rpt-campaign-header{margin-bottom:20px}
.rpt-campaign-label{font-family:'Inter', sans-serif;font-size:15px;font-weight:500;text-transform:uppercase;letter-spacing:1.2px;color:var(--rpt-accent);margin-bottom:5px}
.rpt-campaign-period{font-family:'Inter', sans-serif;font-size:15px;font-weight:600;color:var(--rpt-text);text-transform:uppercase}
.rpt-campaign-stats{display:flex;gap:30px;padding-bottom:20px;border-bottom:1.3px dashed var(--rpt-border);margin-bottom:20px}
.rpt-campaign-stat{flex:1}
.rpt-campaign-stat-label{font-family:'Inter', sans-serif;font-size:12.4px;font-weight:500;text-transform:uppercase;letter-spacing:1px;color:var(--rpt-text-muted);margin-bottom:5px}
.rpt-campaign-stat-value{font-family:'Inter', sans-serif;font-size:43.3px;font-weight:600;color:var(--rpt-text);line-height:53.8px;letter-spacing:-2.8px}
.rpt-campaign-result{margin-top:0}
.rpt-campaign-result-label{font-family:'Inter', sans-serif;font-size:15px;font-weight:500;text-transform:uppercase;letter-spacing:1.2px;color:var(--rpt-accent);margin-bottom:10px}
.rpt-campaign-result-row{display:flex;align-items:flex-end;justify-content:space-between}
.rpt-campaign-result-big{font-family:'Inter', sans-serif;font-size:52.5px;font-weight:400;color:var(--rpt-text);line-height:52.5px;letter-spacing:-1.8px}
.rpt-campaign-result-left{text-align:left}
.rpt-campaign-result-right{text-align:right}
.rpt-campaign-result-sublabel{font-family:'Inter', sans-serif;font-size:15px;font-weight:500;text-transform:uppercase;letter-spacing:1px;color:var(--rpt-text);margin-top:8px}
.rpt-campaign-result-cost{font-family:'Inter', sans-serif;font-size:52.5px;font-weight:400;color:var(--rpt-text);line-height:52.5px;letter-spacing:-1.8px}
.rpt-campaign-result-costlabel{font-family:'Inter', sans-serif;font-size:15px;font-weight:500;text-transform:uppercase;letter-spacing:1px;color:var(--rpt-text);margin-top:8px}
.rpt-screenshot-page{padding:52.5px 60px 60px 52.5px}
.rpt-screenshot-wrapper{flex:1;display:flex;align-items:flex-start;overflow:hidden;margin-top:14px;border-radius:12px}
.rpt-screenshot-img{width:100%;height:100%;border-radius:12px;border:1.3px solid var(--rpt-border);object-fit:contain;object-position:top;display:block}
.rpt-editable{cursor:text;border-radius:3px;transition:background 0.15s, outline 0.15s;outline:2px solid transparent;outline-offset:2px}
.rpt-editable:hover{background:color-mix(in srgb, var(--rpt-accent) 6%, transparent);outline:2px dashed color-mix(in srgb, var(--rpt-accent) 25%, transparent)}
.rpt-editable:focus{background:color-mix(in srgb, var(--rpt-accent) 8%, transparent);outline:2px solid var(--rpt-accent);outline-offset:2px}
.rpt-editable:focus-visible{outline:2px solid var(--rpt-accent);outline-offset:2px}
.rpt-editable{display:inline;min-width:20px}
.rpt-editable[data-placeholder]:empty::before{content:attr(data-placeholder);color:var(--rpt-text-muted);opacity:0.7}
p.rpt-editable{display:block}
@media print{.rpt-editable{outline:none !important;background:none !important;cursor:default !important}}
.cs-prev-inner .rpt-page{box-shadow:none;border-radius:0;box-sizing:border-box}
.rpt-preview-wrapper,.rpt-preview-wrapper *,.rpt-preview-wrapper *::before,.rpt-preview-wrapper *::after{box-sizing:border-box}
.rpt-continued > .rpt-page-label{margin-bottom:8px}
.rpt-screenshot-page{height:1155px;padding:52.5px 60px 0 52.5px;display:flex;flex-direction:column;overflow:hidden}
.rpt-screenshot-page .rpt-footer{display:none}
.rpt-screenshot-wrapper{flex:0 1 auto;min-height:0;display:block;overflow:hidden;margin-top:36px;border:1.3px solid var(--rpt-border);border-bottom:0;border-radius:12px 12px 0 0}
.rpt-screenshot-img{display:block;width:100%;height:auto;border:0;border-radius:0;object-fit:initial}
.nwp-preview-panel{min-width:0}
.rpt-pa-stat-grid-4{display:grid;grid-template-columns:repeat(4, 1fr);gap:15px;margin-top:30px}
.rpt-pa-stat-grid-4 .rpt-stat-card{padding:16px 18px;gap:4px}
.rpt-pa-stat-grid-4 .rpt-stat-value{font-size:30px;line-height:36px;letter-spacing:-1.2px}
.rpt-pa-stat-grid-4 .rpt-pa-unit-inline{font-size:15px}
.rpt-pa-stat-grid-2{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:30px}
.rpt-pa-stat-grid-2 .rpt-stat-card{padding:22px 24px;gap:6px}
.rpt-pa-stat-grid-2 .rpt-stat-value{font-size:40px;line-height:46px;letter-spacing:-1.8px;white-space:nowrap}
.rpt-pa-value-accent{color:var(--rpt-accent)}
.rpt-pa-value-tail{font-family:'Inter', sans-serif;font-size:20px;font-weight:500;color:var(--rpt-text);margin-left:2px}
.rpt-pa-unit-inline{font-family:'Inter', sans-serif;font-size:18px;font-weight:500;color:var(--rpt-text);margin-left:4px}
.rpt-pa-funnel-row{display:grid;grid-template-columns:1fr 24px 1fr 24px 1fr 24px 1fr;gap:8px;align-items:center;margin-top:30px}
.rpt-pa-funnel-step{background:var(--rpt-surface);border-radius:15px;padding:18px 16px;display:flex;flex-direction:column;gap:6px;min-height:130px}
.rpt-pa-funnel-step-num{font-family:'Inter', sans-serif;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1px;color:var(--rpt-accent)}
.rpt-pa-funnel-step-title{font-family:'Inter', sans-serif;font-size:16px;font-weight:600;color:var(--rpt-text);line-height:1.25}
.rpt-pa-funnel-step-desc{font-family:'Inter', sans-serif;font-size:12.5px;font-weight:400;color:var(--rpt-text);line-height:1.4;margin-top:2px}
.rpt-pa-funnel-arrow{display:flex;align-items:center;justify-content:center;color:var(--rpt-accent)}
.rpt-pa-funnel-arrow svg{width:24px;height:24px}
.rpt-table .rpt-pa-perf{color:var(--rpt-accent);font-weight:600}
.rpt-pa-table-eyebrow{font-family:'Inter', sans-serif;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1.1px;color:var(--rpt-accent);margin-top:22px;margin-bottom:10px}
.rpt-pa-shot-row{margin-top:22px}
.rpt-pa-shot-row:first-child{margin-top:26px}
.rpt-pa-shot-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:8px}
.rpt-pa-shot-label{font-family:'Inter', sans-serif;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:1.1px;color:var(--rpt-text)}
.rpt-pa-shot-price{font-family:'Inter', sans-serif;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:1.1px;color:var(--rpt-accent)}
.rpt-pa-shot-imgbox{width:100%;min-height:80px;background:var(--rpt-surface);border:1px solid var(--rpt-border);border-radius:6px;display:flex;align-items:center;justify-content:center;color:var(--rpt-text-muted);font-size:12px;overflow:hidden}
.rpt-pa-shot-imgbox img{display:block;width:100%;height:auto}
.rpt-pa-cover-bar{width:60px;height:4px;background:linear-gradient(90deg, var(--rpt-accent), #ffb15a);margin-bottom:24px}
.rpt-service-rows.rpt-pa-tight{margin-top:18px}
.rpt-pa-creative-grid{display:grid;grid-template-columns:1fr 1fr;gap:15px;margin-top:12px}
.rpt-pa-creative-card{background:var(--rpt-surface);border-radius:10px;padding:16px 18px}
.rpt-pa-creative-label{font-family:'Inter', sans-serif;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1.1px;color:var(--rpt-accent);margin-bottom:8px}
.rpt-pa-creative-quote{font-family:'Inter', sans-serif;font-size:14.5px;font-weight:500;color:var(--rpt-text);line-height:1.45;font-style:normal}
.rpt-pa-cover-meta-row{display:grid;grid-template-columns:1fr 1fr 1fr;gap:24px;color:var(--rpt-on-dark)}
.rpt-pa-cover-meta-row .rpt-cover-meta-label{display:block}
.rpt-pa-cover-meta-row .rpt-cover-meta-value{display:block;margin-top:4px}
.rpt-case-description{font-size:13px;color:#555;line-height:1.6;margin:8px 0 16px}
.rpt-organic-images{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:16px 0}
.rpt-organic-images img{border-radius:8px;width:100%}
.rpt-organic-stats{display:grid;grid-template-columns:repeat(auto-fit, minmax(160px, 1fr));gap:20px;margin-top:20px;padding:20px 0;border-top:1px solid #e5e7eb}
.rpt-organic-stat-label{font-size:10px;letter-spacing:0.05em;color:#888;text-transform:uppercase;margin-bottom:4px}
.rpt-organic-stat-value{font-size:24px;font-weight:700;color:var(--rpt-accent, #c8a255)}
.rpt-organic-stat-sub{font-size:11px;color:#999;margin-top:2px}
`
