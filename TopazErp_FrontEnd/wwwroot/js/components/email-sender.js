/* ============================================================================
   PdfEmailSender — Vue 3 component (global build, no build step needed)
   ----------------------------------------------------------------------------
   Generates personalized PDF files from an HTML template (matching PdfViewer.js
   template syntax, pagination, fixed headers/footers, and SVG->Canvas->PDF
   rendering) and dispatches each GUID's PDF to its list of email addresses via
   your backend SMTP endpoint (e.g. ASP.NET Core PdfEmailController).

   USAGE IN YOUR CSHTML / VUE APP
   ------------------------------
   1. Include the scripts (after Vue 3):
        <script src="vue.global.prod.js"></script>
        <script src="PdfEmailSender.js"></script>

   2. Register it:
        app.component('PdfEmailSender', PdfEmailSender);

   3. Use it in your Razor / HTML view:
        <pdf-email-sender
          src="/reports/receipt.html"
          :primary-email-address="smtp.primaryEmailAddress"
          :email-password="smtp.emailPassword"
          :mail-host-name="smtp.mailHostName"
          :port-number="smtp.portNumber"
          :is-s-s-l-enabled="smtp.isSSLEnabled"
          :sender-name="smtp.senderName"
          :recipients="recipients"
          :data-map="dataByGuid"
          send-url="/api/pdf-email/send"
          color="blue"
          title="Customer Statements"
        ></pdf-email-sender>

   SMTP FIELDS
   -----------
     primaryEmailAddress (String)   Sender / SMTP login email address
     emailPassword       (String)   SMTP password / app password
     mailHostName        (String)   SMTP server host (e.g. smtp.office365.com)
     portNumber          (Number)   SMTP port (587, 465, 25, ...)
     isSSLEnabled        (Boolean)  Enable SSL/TLS
     senderName          (String)   Display name shown in the From header
     smtpConfig          (Object)   Optional object containing the above 6 keys

   RECIPIENTS PROP
   ---------------
   Array of GUID entries (or a Dictionary { [guid]: emails | entry }):
     [
       {
         guid: '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
         label: 'Acme Corp',                 // optional display label
         emails: ['billing@acme.com', 'cfo@acme.com'],
         data: { CustomerName: 'Acme Corp', rows: [...] } // optional per-GUID data
       }
     ]

   PERSONALIZED DATA RESOLUTION PER GUID (in priority order)
   ---------------------------------------------------------
     1. recipient.data (inline on the recipient item)
     2. dataMap[guid]  (case-insensitive GUID lookup supported)
     3. dataLoader(guid, recipient) async function returning data
     4. dataUrl string with {{guid}} placeholder (fetched as JSON)
     5. Shared `data` prop (merged with { guid, Guid: guid })

   TEMPLATE FEATURES (100% compatible with PdfViewer.js)
   ----------------------------------------------------
   - Plain .html template with inline <style> or <link rel="stylesheet">
   - {{Placeholder}}, {{@loopField}} inside [data-repeat="key"],
     {{PageNumber}} and {{PageBreakCount}}
   - <section> / .pdf-page manual pages, automatic page overflow & table splitting
     with repeated <thead>, fixed <header> / <footer> / .pdf-header / .pdf-footer
     / .pdf-repeat (unless .pdf-flow), .pdf-break, .pdf-keep

   EVENTS: sending-start, item-progress, item-sent, item-error,
           sending-complete, preview-opened, smtp-change, recipients-change, error

   EXPOSED METHODS (via ref):
     sendAll(), sendOne(guid), retryFailed(), cancelSending(),
     generatePdfForGuid(guid), previewGuid(guid)
   ============================================================================ */
(function () {
    'use strict';

    /* Paper sizes in mm (portrait). */
    const PAPERS = {
        A3:     { label: 'A3',     w: 297,   h: 420 },
        A4:     { label: 'A4',     w: 210,   h: 297 },
        A5:     { label: 'A5',     w: 148,   h: 210 },
        Letter: { label: 'Letter', w: 215.9, h: 279.4 },
        Legal:  { label: 'Legal',  w: 215.9, h: 355.6 },
    };
    const MM = 96 / 25.4;
    const SAFE_H = 4;

    const HEAD_SEL = 'header:not(.pdf-flow), .pdf-header, .pdf-repeat';
    const FOOT_SEL = 'footer:not(.pdf-flow), .pdf-footer';
    const FIXED_SEL = HEAD_SEL + ', ' + FOOT_SEL;
    const PAGE_SEL = 'section, .pdf-page';
    const BREAK_SEL = '.pdf-break, .page-break';
    const KEEP_SEL = '.pdf-keep, tr, thead, tfoot, svg, picture, figure, video, canvas, p, h1, h2, h3, h4, h5, h6';
    const MEDIA_SEL = 'img, svg, canvas, video, table, hr, iframe, input, textarea, select';
    const SKIP_TAGS = /^(STYLE|SCRIPT|LINK|META|TITLE|BASE|TEMPLATE|NOSCRIPT)$/;
    const BREAK_VAL = /^(page|always|left|right|recto|verso)$/;
    const SPLIT_DISPLAY = /^(block|flow-root|table|table-row-group|list-item)$/;

    const ACCENTS = {
        blue: '#2563eb', indigo: '#4f46e5', violet: '#7c3aed', purple: '#9333ea',
        red: '#dc2626', orange: '#ea580c', amber: '#d97706', green: '#16a34a',
        teal: '#0d9488', slate: '#475569',
    };

    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const GUID_RE = /^[\(\{]?[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}[\)\}]?$/i;

    /* Page rules — uses .pdfm-* classes so PdfEmailSender can coexist with PdfViewer cleanly. */
    const PAGE_STYLES = `
  .pdfm-page{width:var(--pdfm-pw,794px) !important;height:var(--pdfm-ph,1123px) !important;min-height:0 !important;max-height:none !important;
    margin:0 !important;box-sizing:border-box !important;display:block !important;position:relative !important;overflow:hidden !important;
    background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:400;font-style:normal;
    line-height:normal;letter-spacing:normal;text-align:left;white-space:normal;
    box-shadow:0 4px 24px rgba(0,0,0,.28);transform-origin:top left;}
  .pdfm-page .pdfm-shell,.pdfm-page .pdfm-sheet{height:100% !important;min-height:0 !important;max-height:none !important;
    margin-top:0 !important;margin-bottom:0 !important;box-sizing:border-box !important;overflow:hidden !important;
    position:relative !important;float:none !important;}
  .pdfm-page .pdfm-sheet{display:flex !important;flex-direction:column !important;flex-wrap:nowrap !important;
    justify-content:flex-start !important;align-items:stretch !important;}
  .pdfm-page .pdfm-sheet > .pdfm-body{flex:1 1 0% !important;min-height:0 !important;overflow:hidden !important;
    display:block !important;margin:0 !important;padding:0 !important;border:0 !important;}
  .pdfm-page .pdfm-sheet > .pdfm-fixed{flex:0 0 auto !important;position:relative !important;
    top:auto !important;bottom:auto !important;left:auto !important;right:auto !important;
    max-width:100% !important;box-sizing:border-box !important;float:none !important;}`;

    const STYLES = `
  .pdfm{--pdfm-accent:#2563eb;--pdfm-bg:#f3f4f6;--pdfm-surface:#ffffff;--pdfm-surface-alt:#FAFAFC;--pdfm-table-header:#ffffff;
    --pdfm-text:#1f2937;--pdfm-muted:#6b7280;--pdfm-border:#d1d5db;--pdfm-danger:#dc2626;--pdfm-success:#16a34a;--pdfm-warn:#d97706;
    display:flex;flex-direction:column;border-radius:12px;overflow:hidden;border:1px solid var(--pdfm-border);
    background:var(--pdfm-bg);color:var(--pdfm-text);
    font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;font-size:13px;line-height:1.4;}
  .dark .pdfm{--pdfm-bg:#0f172a;--pdfm-surface:#1e293b;--pdfm-surface-alt:#172033;--pdfm-table-header:#334155;
    --pdfm-text:#e2e8f0;--pdfm-muted:#94a3b8;--pdfm-border:#334155;--pdfm-danger:#f87171;--pdfm-success:#4ade80;--pdfm-warn:#fbbf24;}
  .pdfm *,.pdfm *::before,.pdfm *::after{box-sizing:border-box;}

  .pdfm-toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--pdfm-surface);
    border-bottom:1px solid var(--pdfm-border);padding:10px 14px;}
  .pdfm-toolbar .grow{flex:1;}
  .pdfm-group{display:flex;align-items:center;gap:6px;min-width:0;}
  .pdfm-title{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:260px;}
  .pdfm-badge{font-size:11px;background:var(--pdfm-bg);border:1px solid var(--pdfm-border);border-radius:999px;
    padding:2px 9px;color:var(--pdfm-muted);white-space:nowrap;display:inline-flex;align-items:center;gap:5px;}
  .pdfm-dot{width:7px;height:7px;border-radius:50%;display:inline-block;}
  .pdfm-dot.ok{background:var(--pdfm-success);}
  .pdfm-dot.warn{background:var(--pdfm-warn);}

  .pdfm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--pdfm-surface);
    color:var(--pdfm-text);border:1px solid var(--pdfm-border);border-radius:8px;padding:6px 10px;font-size:12.5px;
    font-weight:500;cursor:pointer;line-height:1.1;transition:border-color .15s,color .15s,background .15s;}
  .pdfm-btn:hover:not(:disabled){border-color:var(--pdfm-accent);color:var(--pdfm-accent);}
  .pdfm-btn:disabled{opacity:.45;cursor:not-allowed;}
  .pdfm-btn-sm{padding:4px 8px;font-size:12px;border-radius:6px;}
  .pdfm-btn-icon{padding:5px 7px;}
  .pdfm-btn-active{border-color:var(--pdfm-accent) !important;color:var(--pdfm-accent) !important;}
  .pdfm-btn-accent{background:var(--pdfm-accent);border-color:var(--pdfm-accent);color:#fff;font-weight:600;}
  .pdfm-btn-accent:hover:not(:disabled){color:#fff;filter:brightness(1.1);}
  .pdfm-btn-danger{background:var(--pdfm-danger);border-color:var(--pdfm-danger);color:#fff;font-weight:600;}
  .pdfm-btn-danger:hover:not(:disabled){color:#fff;filter:brightness(1.1);}

  .pdfm-select,.pdfm-input,.pdfm-textarea{background:var(--pdfm-surface);color:var(--pdfm-text);
    border:1px solid var(--pdfm-border);border-radius:8px;padding:6px 9px;font-size:12.5px;font-family:inherit;outline:none;}
  .pdfm-select:focus,.pdfm-input:focus,.pdfm-textarea:focus{border-color:var(--pdfm-accent);}
  .pdfm-input.invalid{border-color:var(--pdfm-danger);}
  .pdfm-textarea{width:100%;min-height:68px;resize:vertical;}

  .pdfm-panel{background:var(--pdfm-surface);border-bottom:1px solid var(--pdfm-border);padding:14px;}
  .pdfm-panel-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;}
  .pdfm-panel-title{font-size:12.5px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--pdfm-muted);
    display:flex;align-items:center;gap:6px;}
  .pdfm-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;}
  .pdfm-field{display:flex;flex-direction:column;gap:4px;}
  .pdfm-field label{font-size:11.5px;font-weight:600;color:var(--pdfm-muted);}
  .pdfm-input-wrap{display:flex;align-items:center;gap:4px;}
  .pdfm-input-wrap .pdfm-input{flex:1;min-width:0;}
  .pdfm-switch{display:inline-flex;align-items:center;gap:8px;cursor:pointer;user-select:none;padding-top:4px;}
  .pdfm-divider{border:0;border-top:1px solid var(--pdfm-border);margin:12px 0;}
  .pdfm-alert{padding:8px 11px;border-radius:8px;font-size:12px;display:flex;align-items:center;gap:8px;margin-top:8px;}
  .pdfm-alert.error{background:rgba(220,38,38,.1);border:1px solid rgba(220,38,38,.35);color:var(--pdfm-danger);}
  .pdfm-alert.success{background:rgba(22,163,74,.1);border:1px solid rgba(22,163,74,.35);color:var(--pdfm-success);}
  .pdfm-alert.info{background:rgba(37,99,235,.08);border:1px solid rgba(37,99,235,.3);color:var(--pdfm-text);}

  .pdfm-smtp-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
    padding:9px 14px;background:var(--pdfm-surface-alt);border-bottom:1px solid var(--pdfm-border);font-size:12.5px;}
  .pdfm-smtp-bar.warn{background:rgba(217,119,6,.08);border-bottom-color:rgba(217,119,6,.3);color:var(--pdfm-text);}
  .pdfm-smtp-label{font-weight:600;color:var(--pdfm-muted);}
  .pdfm-smtp-value{font-weight:500;color:var(--pdfm-text);}
  .pdfm-smtp-meta,.pdfm-smtp-sep{color:var(--pdfm-muted);font-size:12px;}
  .pdfm-smtp-test{font-size:12px;}
  .pdfm-smtp-test.ok{color:var(--pdfm-success);}
  .pdfm-smtp-test.err{color:var(--pdfm-danger);}

  .pdfm-progress-wrap{background:var(--pdfm-surface);border-bottom:1px solid var(--pdfm-border);padding:8px 14px;}
  .pdfm-progress-meta{display:flex;justify-content:space-between;font-size:12px;color:var(--pdfm-muted);margin-bottom:5px;}
  .pdfm-progress-track{height:7px;background:var(--pdfm-bg);border-radius:999px;overflow:hidden;border:1px solid var(--pdfm-border);}
  .pdfm-progress-fill{height:100%;background:var(--pdfm-accent);transition:width .25s ease;}

  .pdfm-filterbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;
    background:var(--pdfm-table-header);border-bottom:1px solid var(--pdfm-border);}
  .pdfm-pills{display:flex;align-items:center;gap:4px;flex-wrap:wrap;}
  .pdfm-pill{background:var(--pdfm-surface);border:1px solid var(--pdfm-border);color:var(--pdfm-muted);
    border-radius:999px;padding:3px 10px;font-size:11.5px;cursor:pointer;}
  .pdfm-pill.active{border-color:var(--pdfm-accent);color:var(--pdfm-accent);font-weight:600;}

  .pdfm-table-wrap{overflow:auto;max-height:480px;background:var(--pdfm-surface);}
  .pdfm-table{width:100%;border-collapse:collapse;font-size:12.5px;}
  .pdfm-table th{position:sticky;top:0;z-index:2;background:var(--pdfm-table-header);color:var(--pdfm-muted);
    font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.03em;text-align:left;
    padding:9px 10px;border-bottom:1px solid var(--pdfm-border);}
  .pdfm-table td{padding:9px 10px;border-bottom:1px solid var(--pdfm-border);vertical-align:top;}
  .pdfm-table tr:hover td{background:var(--pdfm-surface-alt);}

  .pdfm-guid{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:12px;word-break:break-all;}
  .pdfm-label{font-weight:600;font-size:12.5px;margin-bottom:2px;}
  .pdfm-sub{font-size:11px;color:var(--pdfm-muted);}

  .pdfm-chips{display:flex;flex-wrap:wrap;align-items:center;gap:5px;}
  .pdfm-chip{display:inline-flex;align-items:center;gap:5px;background:var(--pdfm-bg);border:1px solid var(--pdfm-border);
    border-radius:999px;padding:2px 8px;font-size:11.5px;max-width:260px;}
  .pdfm-chip.invalid{border-color:var(--pdfm-danger);color:var(--pdfm-danger);}
  .pdfm-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .pdfm-chip button{border:0;background:none;color:var(--pdfm-muted);cursor:pointer;padding:0;line-height:1;font-size:13px;}
  .pdfm-chip button:hover{color:var(--pdfm-danger);}
  .pdfm-chip-input{border:1px dashed var(--pdfm-border);background:transparent;color:var(--pdfm-text);
    border-radius:999px;padding:2px 9px;font-size:11.5px;width:155px;outline:none;}
  .pdfm-chip-input:focus{border-color:var(--pdfm-accent);border-style:solid;}

  .pdfm-status{display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:999px;font-size:11.5px;font-weight:600;white-space:nowrap;}
  .pdfm-status.pending{background:var(--pdfm-bg);color:var(--pdfm-muted);border:1px solid var(--pdfm-border);}
  .pdfm-status.rendering,.pdfm-status.sending{background:rgba(37,99,235,.12);color:var(--pdfm-accent);border:1px solid rgba(37,99,235,.3);}
  .pdfm-status.sent{background:rgba(22,163,74,.12);color:var(--pdfm-success);border:1px solid rgba(22,163,74,.3);}
  .pdfm-status.failed{background:rgba(220,38,38,.12);color:var(--pdfm-danger);border:1px solid rgba(220,38,38,.3);}
  .pdfm-err-text{font-size:11px;color:var(--pdfm-danger);margin-top:3px;max-width:240px;word-break:break-word;}

  .pdfm-add-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 14px;
    background:var(--pdfm-surface-alt);border-top:1px solid var(--pdfm-border);}
  .pdfm-empty{padding:34px 16px;text-align:center;color:var(--pdfm-muted);}

  .pdfm-modal-backdrop{position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.68);
    display:flex;align-items:center;justify-content:center;padding:18px;}
  .pdfm-modal{width:min(1040px,96vw);height:min(90vh,860px);background:var(--pdfm-bg);color:var(--pdfm-text);
    border:1px solid var(--pdfm-border);border-radius:12px;display:flex;flex-direction:column;overflow:hidden;
    box-shadow:0 24px 60px rgba(0,0,0,.45);}
  .pdfm-modal-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;
    background:var(--pdfm-surface);border-bottom:1px solid var(--pdfm-border);}
  .pdfm-modal-meta{padding:8px 14px;background:var(--pdfm-surface-alt);border-bottom:1px solid var(--pdfm-border);
    font-size:12px;display:flex;flex-wrap:wrap;gap:14px;color:var(--pdfm-muted);}
  .pdfm-modal-meta strong{color:var(--pdfm-text);}
  .pdfm-pages{flex:1;min-height:0;overflow:auto;padding:22px 16px 40px;display:flex;flex-direction:column;align-items:center;gap:22px;}
  .pdfm-scaler{margin:0 auto;position:relative;flex:0 0 auto;}
  .pdfm-page-label{text-align:center;font-size:12px;color:var(--pdfm-muted);margin-top:8px;}
  .pdfm.bw .pdfm-page,.pdfm-modal.bw .pdfm-page{filter:grayscale(1);}
  .pdfm-spin{display:inline-block;animation:pdfm-spin 1s linear infinite;}
  @keyframes pdfm-spin{to{transform:rotate(360deg);}}
  ` + PAGE_STYLES;

    const utf8 = (str) => new TextEncoder().encode(str);

    const bytesToBase64 = (bytes) => {
        let bin = '';
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
            bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
        }
        return btoa(bin);
    };

    const downloadBlob = (blob, filename) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1000);
    };

    /* Build a real .pdf from JPEG-rasterized pages (identical structure to PdfViewer.js). */
    const buildPdf = (pages, wmm, hmm) => {
        const W = +(wmm * 72 / 25.4).toFixed(2), H = +(hmm * 72 / 25.4).toFixed(2);
        const chunks = [], offsets = [];
        let pos = 0;
        const push = (d) => { const b = typeof d === 'string' ? utf8(d) : d; chunks.push(b); pos += b.length; };
        const obj = (n, body) => { offsets[n] = pos; push(n + ' 0 obj\n'); body(); push('\nendobj\n'); };

        push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
        const kids = pages.map((_, i) => (3 + i * 3) + ' 0 R').join(' ');
        obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
        obj(2, () => push('<< /Type /Pages /Count ' + pages.length + ' /Kids [' + kids + '] >>'));
        pages.forEach((pg, i) => {
            const p = 3 + i * 3, c = p + 1, im = p + 2;
            const content = 'q ' + W + ' 0 0 ' + H + ' 0 0 cm /Im0 Do Q';
            obj(p, () => push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /XObject << /Im0 ' + im + ' 0 R >> >> /Contents ' + c + ' 0 R >>'));
            obj(c, () => push('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream'));
            obj(im, () => {
                push('<< /Type /XObject /Subtype /Image /Width ' + pg.w + ' /Height ' + pg.h +
                    ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + pg.jpeg.length + ' >>\nstream\n');
                push(pg.jpeg);
                push('\nendstream');
            });
        });
        const total = 3 + pages.length * 3;
        const xref = pos;
        let table = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
        for (let n = 1; n < total; n++) table += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
        push(table + 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');

        const bytes = new Uint8Array(pos);
        let offset = 0;
        for (let i = 0; i < chunks.length; i++) {
            bytes.set(chunks[i], offset);
            offset += chunks[i].length;
        }
        return {
            bytes,
            blob: new Blob([bytes], { type: 'application/pdf' }),
        };
    };

    const parseEmailList = (input) => {
        const raw = Array.isArray(input)
            ? input
            : (typeof input === 'string' ? input.split(/[,;\s]+/) : []);
        const seen = new Set();
        const out = [];
        raw.forEach((e) => {
            const clean = String(e || '').trim();
            if (!clean) return;
            const key = clean.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                out.push(clean);
            }
        });
        return out;
    };

    const sanitizeFileName = (name, fallback) => {
        const cleaned = String(name || fallback || 'document')
            .replace(/\.pdf$/i, '')
            .replace(/[\\/:*?"<>|]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim() || 'document';
        return cleaned + '.pdf';
    };

    const formatBytes = (n) => {
        if (!n) return '0 B';
        if (n < 1024) return n + ' B';
        if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
        return (n / 1048576).toFixed(2) + ' MB';
    };

    const isPlainObject = (v) => v != null && typeof v === 'object' && !Array.isArray(v);

    const lookupIgnoreCase = (obj, key) => {
        if (!isPlainObject(obj) || key == null) return undefined;
        if (Object.prototype.hasOwnProperty.call(obj, key)) return obj[key];
        const lower = String(key).toLowerCase();
        const hit = Object.keys(obj).find((k) => k.toLowerCase() === lower);
        return hit !== undefined ? obj[hit] : undefined;
    };

    /* Minimal inline SVG icons (zero font CDN dependency). */
    const svgIcon = (d, extra) =>
        '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"' +
        (extra ? ' ' + extra : '') + '>' + d + '</svg>';

    const ICONS = {
        mail: svgIcon('<path d="M0 4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v.217l7 4.2 7-4.2V4a1 1 0 0 0-1-1zm13 2.383-4.708 2.825L15 11.105zm-.034 6.876-5.64-3.471L8 9.583l-1.326-.795-5.64 3.47A1 1 0 0 0 2 13h12a1 1 0 0 0 .966-.741M1 11.105l4.708-2.897L1 5.383z"/>'),
        send: svgIcon('<path d="M15.854.146a.5.5 0 0 1 .11.54l-5.819 14.547a.75.75 0 0 1-1.329.124l-3.178-4.995L.643 7.184a.75.75 0 0 1 .124-1.33L15.314.037a.5.5 0 0 1 .54.11ZM6.636 10.07l2.761 4.338L14.13 2.576zm6.787-8.201L1.591 6.602l4.339 2.76z"/>'),
        eye: svgIcon('<path d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8M1.173 8a13 13 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5s3.879 1.168 5.168 2.457A13 13 0 0 1 14.828 8q-.086.13-.195.288c-.335.48-.83 1.12-1.465 1.755C11.879 11.332 10.119 12.5 8 12.5s-3.879-1.168-5.168-2.457A13 13 0 0 1 1.172 8z"/><path d="M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M4.5 8a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0"/>'),
        eyeOff: svgIcon('<path d="M13.359 11.238C15.06 9.72 16 8 16 8s-3-5.5-8-5.5a7 7 0 0 0-2.79.588l.77.771A6 6 0 0 1 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13 13 0 0 1 14.828 8q-.086.13-.195.288c-.335.48-.83 1.12-1.465 1.755q-.247.248-.517.486z"/><path d="M11.297 9.176a3.5 3.5 0 0 0-4.474-4.474l.823.823a2.5 2.5 0 0 1 2.829 2.829zm-2.943 1.299.822.822a3.5 3.5 0 0 1-4.474-4.474l.823.823a2.5 2.5 0 0 0 2.829 2.829"/><path d="M3.35 5.47q-.27.24-.518.487A13 13 0 0 0 1.172 8l.195.288c.335.48.83 1.12 1.465 1.755C4.121 11.332 5.881 12.5 8 12.5c.716 0 1.39-.133 2.02-.36l.77.772A7 7 0 0 1 8 13.5C3 13.5 0 8 0 8s.939-1.721 2.641-3.238l.708.709zm10.296 8.884-12-12 .708-.708 12 12z"/>'),
        download: svgIcon('<path d="M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5"/><path d="M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708z"/>'),
        gear: svgIcon('<path d="M8 4.754a3.246 3.246 0 1 0 0 6.492 3.246 3.246 0 0 0 0-6.492M5.754 8a2.246 2.246 0 1 1 4.492 0 2.246 2.246 0 0 1-4.492 0"/><path d="M9.796 1.343c-.527-1.79-3.065-1.79-3.592 0l-.094.319a.873.873 0 0 1-1.255.52l-.292-.16c-1.64-.892-3.433.902-2.54 2.541l.159.292a.873.873 0 0 1-.52 1.255l-.319.094c-1.79.527-1.79 3.065 0 3.592l.319.094a.873.873 0 0 1 .52 1.255l-.16.292c-.892 1.64.901 3.434 2.541 2.54l.292-.159a.873.873 0 0 1 1.255.52l.094.319c.527 1.79 3.065 1.79 3.592 0l.094-.319a.873.873 0 0 1 1.255-.52l.292.16c1.64.893 3.434-.902 2.54-2.541l-.159-.292a.873.873 0 0 1 .52-1.255l.319-.094c1.79-.527 1.79-3.065 0-3.592l-.319-.094a.873.873 0 0 1-.52-1.255l.16-.292c.893-1.64-.902-3.433-2.541-2.54l-.292.159a.873.873 0 0 1-1.255-.52zm-2.633.283c.246-.835 1.428-.835 1.674 0l.094.319a1.873 1.873 0 0 0 2.693 1.115l.291-.16c.764-.415 1.6.42 1.184 1.185l-.159.292a1.873 1.873 0 0 0 1.116 2.692l.318.094c.835.246.835 1.428 0 1.674l-.319.094a1.873 1.873 0 0 0-1.115 2.693l.16.291c.415.764-.42 1.6-1.185 1.184l-.291-.159a1.873 1.873 0 0 0-2.693 1.116l-.094.318c-.246.835-1.428.835-1.674 0l-.094-.319a1.873 1.873 0 0 0-2.692-1.115l-.292.16c-.764.415-1.6-.42-1.184-1.185l.159-.291A1.873 1.873 0 0 0 1.945 8.93l-.319-.094c-.835-.246-.835-1.428 0-1.674l.319-.094A1.873 1.873 0 0 0 3.06 4.377l-.16-.292c-.415-.764.42-1.6 1.185-1.184l.292.159a1.873 1.873 0 0 0 2.692-1.115z"/>'),
        retry: svgIcon('<path fill-rule="evenodd" d="M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2z"/><path d="M8 4.466V.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384L8.41 4.658A.25.25 0 0 1 8 4.466"/>'),
        spin: svgIcon('<path fill-rule="evenodd" d="M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2z"/>', 'class="pdfm-spin"'),
        close: svgIcon('<path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708"/>'),
        plus: svgIcon('<path d="M8 2a.5.5 0 0 1 .5.5v5h5a.5.5 0 0 1 0 1h-5v5a.5.5 0 0 1-1 0v-5h-5a.5.5 0 0 1 0-1h5v-5A.5.5 0 0 1 8 2"/>'),
        trash: svgIcon('<path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0z"/><path d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4zM2.5 3h11V2h-11z"/>'),
        chevL: svgIcon('<path fill-rule="evenodd" d="M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0"/>'),
        chevR: svgIcon('<path fill-rule="evenodd" d="M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708"/>'),
        zoomIn: svgIcon('<path fill-rule="evenodd" d="M6.5 12a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11M13 6.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0"/><path d="M10.344 11.742q.044.06.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1 1 0 0 0-.115-.1 6.5 6.5 0 0 1-1.398 1.4z"/><path fill-rule="evenodd" d="M6.5 3a.5.5 0 0 1 .5.5V6h2.5a.5.5 0 0 1 0 1H7v2.5a.5.5 0 0 1-1 0V7H3.5a.5.5 0 0 1 0-1H6V3.5a.5.5 0 0 1 .5-.5"/>'),
        zoomOut: svgIcon('<path fill-rule="evenodd" d="M6.5 12a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11M13 6.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0"/><path d="M10.344 11.742q.044.06.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1 1 0 0 0-.115-.1 6.5 6.5 0 0 1-1.398 1.4z"/><path fill-rule="evenodd" d="M3 6.5a.5.5 0 0 1 .5-.5h6a.5.5 0 0 1 0 1h-6a.5.5 0 0 1-.5-.5"/>'),
        palette: svgIcon('<path d="M8 5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3m4 3a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M5.5 7a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m.5 6a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3"/><path d="M16 8c0 3.15-1.866 2.585-3.567 2.07C11.42 9.763 10.465 9.473 10 10c-.603.683-.475 1.819-.351 2.92C9.826 14.495 9.996 16 8 16a8 8 0 1 1 8-8m-8 7c.611 0 .654-.171.655-.176.078-.146.124-.464.07-1.119-.014-.168-.037-.37-.061-.591-.052-.464-.112-1.005-.118-1.462-.01-.707.083-1.61.704-2.314.369-.417.845-.578 1.272-.618.404-.038.812.026 1.16.104.343.077.702.186 1.025.284l.028.008c.346.105.658.199.953.266.653.148.904.083.991.024C14.717 9.38 15 9.161 15 8a7 7 0 1 0-7 7"/>'),
    };

    const PdfEmailSender = {
        name: 'PdfEmailSender',

        props: {
            // SMTP Settings (exact requested parameter names)
            primaryEmailAddress: { type: String, default: '' },
            emailPassword:       { type: String, default: '' },
            mailHostName:        { type: String, default: '' },
            portNumber:          { type: [Number, String], default: null },
            isSSLEnabled:        { type: Boolean, default: null },
            senderName:          { type: String, default: '' },
            smtpConfig:          { type: Object, default: null },

            // List of GUIDs, each with their list of emails (+ optional per-GUID data)
            recipients:          { type: [Array, Object], default: () => [] },

            // HTML Template & Personalized Data (same conventions as PdfViewer.js)
            src:                 { type: String, default: '' },
            templateHtml:        { type: String, default: '' },
            data:                { type: [Object, Array], default: () => ({}) },
            dataMap:             { type: Object, default: () => ({}) },
            dataLoader:          { type: Function, default: null },
            dataUrl:             { type: String, default: '' },

            // Email Content Templates
            subject:             { type: String, default: 'Document ({{guid}})' },
            body:                { type: String, default: '<p>Hello,</p><p>Please find attached your generated PDF document for ID <strong>{{guid}}</strong>.</p>' },
            isBodyHtml:          { type: Boolean, default: true },
            fileName:            { type: String, default: 'document-{{guid}}' },

            // PDF Rendering Options (matching PdfViewer.js)
            color:               { type: String, default: 'blue' },
            title:               { type: String, default: 'PDF Email Dispatcher' },
            paper:               { type: String, default: 'A4' },
            orientation:         { type: String, default: 'portrait' },
            showGraphics:        { type: Boolean, default: true },
            pdfScale:            { type: Number, default: 2 },
            jpegQuality:         { type: Number, default: 0.92 },

            // Transport / API Configuration
            sendUrl:             { type: String, default: '/api/pdf-email/send' },
            testUrl:             { type: String, default: '' },
            payloadFormat:       { type: String, default: 'formdata' },     // 'formdata' | 'json'
            sendMode:            { type: String, default: 'per-recipient' }, // 'per-recipient' | 'batch'
            headers:             { type: Object, default: () => ({}) },
            sendHandler:         { type: Function, default: null },
            delayMs:             { type: Number, default: 250 },
            concurrency:         { type: Number, default: 1 },
            maxAttachmentMb:     { type: Number, default: 10 },

            // UI Options
            loading:             { type: Boolean, default: false },
            useServerSmtp:       { type: Boolean, default: false },
            profileSetupUrl:     { type: String, default: '' },
            showLayoutControls:  { type: Boolean, default: false },
            showGuid:            { type: Boolean, default: false },
            allowEditRecipients: { type: Boolean, default: true },
            allowAddRecipients:  { type: Boolean, default: false },
            smtpEditable:        { type: Boolean, default: true },
            showSmtpByDefault:   { type: Boolean, default: false },
        },

        emits: [
            'sending-start',
            'item-progress',
            'item-sent',
            'item-error',
            'sending-complete',
            'preview-opened',
            'smtp-change',
            'recipients-change',
            'error',
        ],

        data() {
            const initialSmtp = this.buildSmtpState();
            const incompleteSmtp = !this.useServerSmtp && (!initialSmtp.primaryEmailAddress || !initialSmtp.emailPassword || !initialSmtp.mailHostName);
            return {
                icons: ICONS,
                smtp: initialSmtp,
                messageConfig: {
                    subject: this.subject,
                    body: this.body,
                    isBodyHtml: this.isBodyHtml,
                    fileName: this.fileName,
                },
                showPassword: false,
                smtpOpen: this.showSmtpByDefault || incompleteSmtp,
                smtpError: '',
                smtpTestState: { testing: false, ok: null, message: '' },

                items: this.normalizeRecipients(this.recipients),
                newEmailDrafts: {},
                newRecipientGuid: '',
                newRecipientEmails: '',

                searchQuery: '',
                statusFilter: 'all', // 'all' | 'pending' | 'sent' | 'failed'

                paperSize: PAPERS[this.paper] ? this.paper : 'A4',
                landscape: this.orientation === 'landscape',
                graphicsColor: this.showGraphics,
                paperOptions: Object.keys(PAPERS).map((k) => ({ value: k, label: PAPERS[k].label })),

                sending: false,
                cancelling: false,
                progress: { current: 0, total: 0, currentGuid: '', phase: '' },
                bannerMessage: null,

                // Preview modal state
                preview: {
                    open: false,
                    loading: false,
                    error: '',
                    guid: '',
                    label: '',
                    emails: [],
                    subject: '',
                    fileName: '',
                    documents: [],
                    activeDocIndex: 0,
                    pages: [],
                    currentPage: 1,
                    viewMode: 'single',
                    zoom: 1,
                    zoomMode: 'fit',
                    containerW: 0,
                },

                templateCache: {},
                cssCache: {},
                guidDataCache: {},
                _abortController: null,
            };
        },

        computed: {
            accentColor() { return ACCENTS[this.color] || this.color || ACCENTS.blue; },
            paperMm() {
                const p = PAPERS[this.paperSize] || PAPERS.A4;
                return this.landscape ? { w: p.h, h: p.w } : { w: p.w, h: p.h };
            },
            pageW() { return Math.round(this.paperMm.w * MM); },
            pageH() { return Math.round(this.paperMm.h * MM); },
            rootStyle() {
                return { '--pdfm-accent': this.accentColor, '--pdfm-pw': this.pageW + 'px', '--pdfm-ph': this.pageH + 'px' };
            },
            smtpValid() {
                const port = Number(this.smtp.portNumber);
                if (this.useServerSmtp && !this.smtp.emailPassword) {
                    if (this.smtp.primaryEmailAddress && !EMAIL_RE.test(this.smtp.primaryEmailAddress.trim())) return false;
                    if (this.smtp.portNumber != null && this.smtp.portNumber !== '' && (!Number.isInteger(port) || port < 1 || port > 65535)) return false;
                    return true;
                }
                return EMAIL_RE.test((this.smtp.primaryEmailAddress || '').trim())
                    && Boolean(this.smtp.emailPassword)
                    && Boolean((this.smtp.mailHostName || '').trim())
                    && Number.isInteger(port) && port >= 1 && port <= 65535;
            },
            smtpConfigured() {
                return this.smtpValid;
            },
            smtpDisplayFrom() {
                const email = (this.smtp.primaryEmailAddress || '').trim();
                const name = (this.smtp.senderName || '').trim();
                if (name && email) return name + ' <' + email + '>';
                return email || name || 'Company Profile SMTP';
            },
            stats() {
                let selected = 0, sent = 0, failed = 0, pending = 0, totalEmails = 0;
                this.items.forEach((it) => {
                    if (it.selected) selected++;
                    if (it.status === 'sent') sent++;
                    else if (it.status === 'failed') failed++;
                    else if (it.status === 'pending') pending++;
                    totalEmails += it.emails.length;
                });
                return { total: this.items.length, selected, sent, failed, pending, totalEmails };
            },
            filteredItems() {
                const q = this.searchQuery.trim().toLowerCase();
                return this.items.filter((it) => {
                    if (this.statusFilter !== 'all' && it.status !== this.statusFilter) return false;
                    if (!q) return true;
                    return it.guid.toLowerCase().includes(q)
                        || (it.label && it.label.toLowerCase().includes(q))
                        || it.emails.some((e) => e.toLowerCase().includes(q));
                });
            },
            allFilteredSelected() {
                return this.filteredItems.length > 0 && this.filteredItems.every((it) => it.selected);
            },
            progressPercent() {
                if (!this.progress.total) return 0;
                return Math.min(100, Math.round((this.progress.current / this.progress.total) * 100));
            },
            previewEffectiveZoom() {
                if (this.preview.zoomMode !== 'fit') return this.preview.zoom;
                if (!this.preview.containerW) return this.preview.zoom;
                return Math.min(1.3, Math.max(0.3, (this.preview.containerW - 44) / this.pageW));
            },
            previewZoomLabel() {
                return Math.round(this.previewEffectiveZoom * 100) + '%';
            },
        },

        watch: {
            primaryEmailAddress() { this.syncSmtpFromProps(); },
            emailPassword() { this.syncSmtpFromProps(); },
            mailHostName() { this.syncSmtpFromProps(); },
            portNumber() { this.syncSmtpFromProps(); },
            isSSLEnabled() { this.syncSmtpFromProps(); },
            senderName() { this.syncSmtpFromProps(); },
            smtpConfig: { handler() { this.syncSmtpFromProps(); }, deep: true },
            useServerSmtp(v) {
                this.smtpError = '';
                if (v && !this.showSmtpByDefault) this.smtpOpen = false;
                else if (!v && !this.smtpValid) this.smtpOpen = true;
            },
            subject(v) { this.messageConfig.subject = v; },
            body(v) { this.messageConfig.body = v; },
            isBodyHtml(v) { this.messageConfig.isBodyHtml = v; },
            fileName(v) { this.messageConfig.fileName = v; },
            paper(v) { if (PAPERS[v]) this.paperSize = v; },
            orientation(v) { this.landscape = v === 'landscape'; },
            showGraphics(v) { this.graphicsColor = v; },
            recipients: {
                handler(val) {
                    const prevByGuid = {};
                    this.items.forEach((it) => { prevByGuid[it.guid.toLowerCase()] = it; });
                    this.items = this.normalizeRecipients(val, prevByGuid);
                },
                deep: true,
            },
            src() { this.templateCache = {}; },
            dataMap: { handler() { this.guidDataCache = {}; }, deep: true },
            data: { handler() { this.guidDataCache = {}; }, deep: true },
        },

        methods: {
            /* ---------------- SMTP & Recipients normalization ---------------- */

            buildSmtpState() {
                const cfg = isPlainObject(this.smtpConfig) ? this.smtpConfig : {};
                return {
                    primaryEmailAddress: this.primaryEmailAddress || cfg.primaryEmailAddress || '',
                    emailPassword: this.emailPassword || cfg.emailPassword || '',
                    mailHostName: this.mailHostName || cfg.mailHostName || '',
                    portNumber: this.portNumber != null && this.portNumber !== ''
                        ? Number(this.portNumber)
                        : (cfg.portNumber != null && cfg.portNumber !== '' ? Number(cfg.portNumber) : 587),
                    isSSLEnabled: this.isSSLEnabled !== null && this.isSSLEnabled !== undefined
                        ? Boolean(this.isSSLEnabled)
                        : (cfg.isSSLEnabled !== undefined ? Boolean(cfg.isSSLEnabled) : true),
                    senderName: this.senderName || cfg.senderName || '',
                };
            },

            syncSmtpFromProps() {
                this.smtp = this.buildSmtpState();
            },

            onSmtpInput() {
                this.smtpError = '';
                this.$emit('smtp-change', { ...this.smtp });
            },

            setPortPreset(port, ssl) {
                this.smtp.portNumber = port;
                this.smtp.isSSLEnabled = ssl;
                this.onSmtpInput();
            },

            normalizeRecipients(raw, prevByGuid) {
                const list = [];
                const pushEntry = (guidVal, entry) => {
                    const guid = String(guidVal || '').trim();
                    if (!guid) return;
                    const obj = isPlainObject(entry) ? entry : { emails: entry };
                    const emails = parseEmailList(obj.emails || obj.emailAddresses || obj.email || obj.to);
                    const prev = prevByGuid ? prevByGuid[guid.toLowerCase()] : null;
                    const docs = Array.isArray(obj.documents)
                        ? obj.documents
                            .filter((d) => d != null)
                            .map((d) => {
                                if (typeof d === 'string') return { id: d.trim(), label: d.trim(), fileName: '', data: null };
                                const docId = String(d.id || d.invoiceId || d.guid || d.Guid || '').trim();
                                return {
                                    id: docId,
                                    label: d.label || d.invoiceNumber || docId,
                                    fileName: d.fileName || '',
                                    data: d.data !== undefined ? d.data : null,
                                };
                            })
                            .filter((d) => d.id || d.data)
                        : null;
                    list.push({
                        guid,
                        label: obj.label != null ? String(obj.label) : (prev ? prev.label : ''),
                        emails,
                        data: obj.data !== undefined ? obj.data : null,
                        documents: docs,
                        fileName: obj.fileName || '',
                        subject: obj.subject || '',
                        body: obj.body || '',
                        selected: prev ? prev.selected : (obj.selected !== undefined ? Boolean(obj.selected) : true),
                        status: prev ? prev.status : 'pending',
                        error: prev ? prev.error : '',
                        pageCount: prev ? prev.pageCount : 0,
                        pdfSize: prev ? prev.pdfSize : 0,
                        sentAt: prev ? prev.sentAt : null,
                    });
                };

                if (Array.isArray(raw)) {
                    raw.forEach((r) => {
                        if (!r) return;
                        if (typeof r === 'string') pushEntry(r, {});
                        else pushEntry(r.guid || r.Guid || r.id || r.Id, r);
                    });
                } else if (isPlainObject(raw)) {
                    Object.keys(raw).forEach((k) => pushEntry(k, raw[k]));
                }
                return list;
            },

            isValidEmail(email) { return EMAIL_RE.test(String(email || '').trim()); },
            isValidGuid(guid) { return GUID_RE.test(String(guid || '').trim()); },
            hasInvalidEmails(item) { return item.emails.some((e) => !this.isValidEmail(e)); },
            hasPersonalizedData(item) {
                if (item.data != null) return true;
                if (item.documents && item.documents.length) return true;
                if (lookupIgnoreCase(this.dataMap, item.guid) !== undefined) return true;
                return Boolean(this.dataLoader || this.dataUrl);
            },

            toggleSelectAll() {
                const target = !this.allFilteredSelected;
                this.filteredItems.forEach((it) => { it.selected = target; });
            },

            addEmailToItem(item) {
                const raw = (this.newEmailDrafts[item.guid] || '').trim();
                if (!raw) return;
                const added = parseEmailList(raw);
                const existing = new Set(item.emails.map((e) => e.toLowerCase()));
                added.forEach((e) => {
                    if (!existing.has(e.toLowerCase())) {
                        item.emails.push(e);
                        existing.add(e.toLowerCase());
                    }
                });
                this.newEmailDrafts[item.guid] = '';
                this.$emit('recipients-change', this.items);
            },

            removeEmailFromItem(item, idx) {
                item.emails.splice(idx, 1);
                this.$emit('recipients-change', this.items);
            },

            addRecipientRow() {
                const guid = this.newRecipientGuid.trim();
                if (!guid) return;
                const exists = this.items.some((it) => it.guid.toLowerCase() === guid.toLowerCase());
                if (exists) {
                    this.bannerMessage = { type: 'error', text: 'GUID "' + guid + '" is already in the list.' };
                    return;
                }
                const emails = parseEmailList(this.newRecipientEmails);
                this.items.push({
                    guid,
                    label: '',
                    emails,
                    data: null,
                    documents: null,
                    fileName: '',
                    subject: '',
                    body: '',
                    selected: true,
                    status: 'pending',
                    error: '',
                    pageCount: 0,
                    pdfSize: 0,
                    sentAt: null,
                });
                this.newRecipientGuid = '';
                this.newRecipientEmails = '';
                this.bannerMessage = null;
                this.$emit('recipients-change', this.items);
            },

            removeRecipientRow(guid) {
                const idx = this.items.findIndex((it) => it.guid === guid);
                if (idx !== -1) {
                    this.items.splice(idx, 1);
                    this.$emit('recipients-change', this.items);
                }
            },

            formatBytes,

            fileCountLabel(item) {
                const count = (item && Array.isArray(item.documents) && item.documents.length) ? item.documents.length : 1;
                return count === 1 ? '1 file' : (count + ' files');
            },

            /* ---------------- Template Loading & Personalized Data ---------------- */

            async loadTemplate() {
                if (this.templateHtml && this.templateHtml.trim()) return this.templateHtml;
                if (!this.src) throw new Error('No HTML template `src` or `templateHtml` was provided.');
                if (!this.templateCache[this.src]) {
                    const res = await fetch(this.src);
                    if (!res.ok) throw new Error('Template not found: ' + this.src + ' (HTTP ' + res.status + ')');
                    this.templateCache[this.src] = await res.text();
                }
                return this.templateCache[this.src];
            },

            async resolveDataForItem(item, docOverride) {
                const baseObj = Array.isArray(this.data)
                    ? this.normalizeData(this.data)
                    : (isPlainObject(this.data) ? this.data : {});

                const targetKey = docOverride && docOverride.id ? docOverride.id : item.guid;
                const cacheKey = (docOverride ? 'doc:' : 'item:') + String(targetKey).toLowerCase();

                let perGuid = docOverride
                    ? (docOverride.data != null ? docOverride.data : lookupIgnoreCase(this.dataMap, targetKey))
                    : (item.data != null ? item.data : lookupIgnoreCase(this.dataMap, targetKey));

                if (perGuid === undefined || perGuid === null) {
                    if (Object.prototype.hasOwnProperty.call(this.guidDataCache, cacheKey)) {
                        perGuid = this.guidDataCache[cacheKey];
                    } else if (typeof this.dataLoader === 'function') {
                        perGuid = await this.dataLoader(targetKey, docOverride || item, item);
                        this.guidDataCache[cacheKey] = perGuid;
                    } else if (this.dataUrl) {
                        const url = this.dataUrl.replace(/\{\{\s*guid\s*\}\}/gi, encodeURIComponent(targetKey));
                        const res = await fetch(url, { headers: this.headers || {} });
                        if (!res.ok) throw new Error('Failed to load data for ID ' + targetKey + ' (HTTP ' + res.status + ')');
                        perGuid = await res.json();
                        this.guidDataCache[cacheKey] = perGuid;
                    }
                }

                if ((perGuid === undefined || perGuid === null) && docOverride && item.data != null) {
                    perGuid = item.data;
                }

                const extraIds = docOverride
                    ? { guid: item.guid, Guid: item.guid, documentId: targetKey, invoiceId: targetKey }
                    : { guid: item.guid, Guid: item.guid };

                if (Array.isArray(perGuid)) {
                    const norm = this.normalizeData(perGuid);
                    return { ...extraIds, ...baseObj, ...norm };
                }
                if (isPlainObject(perGuid)) {
                    return { ...extraIds, ...baseObj, ...perGuid };
                }
                return { ...extraIds, ...baseObj };
            },

            parseTemplate(raw) {
                const doc = new DOMParser().parseFromString(raw, 'text/html');
                const styles = [...doc.querySelectorAll('style')].map((s) => s.textContent).join('\n');
                const links = [...doc.querySelectorAll('link[rel~="stylesheet"][href]')].map((l) => l.getAttribute('href'));
                doc.querySelectorAll('style, script, link').forEach((n) => n.remove());
                const bodyHtml = doc.body ? doc.body.innerHTML : raw;
                return { styles, links, bodyHtml };
            },

            async loadLinkedCss(links) {
                if (!links || !links.length) return '';
                const base = new URL(this.src || document.baseURI, document.baseURI);
                const parts = await Promise.all(links.map(async (href) => {
                    let url;
                    try { url = new URL(href, base).href; } catch (e) { return ''; }
                    if (this.cssCache[url] == null) {
                        try {
                            const res = await fetch(url);
                            this.cssCache[url] = res.ok ? await res.text() : '';
                        } catch (e) { this.cssCache[url] = ''; }
                    }
                    return this.cssCache[url];
                }));
                return parts.join('\n');
            },

            preloadAssets(html) {
                const tasks = [];
                if (document.fonts && document.fonts.ready) tasks.push(document.fonts.ready);
                if (/<img\b/i.test(html)) {
                    const doc = new DOMParser().parseFromString(html, 'text/html');
                    doc.querySelectorAll('img[src]').forEach((img) => {
                        const src = img.getAttribute('src');
                        if (!src) return;
                        tasks.push(new Promise((resolve) => {
                            const i = new Image();
                            i.onload = i.onerror = resolve;
                            i.src = src;
                        }));
                    });
                }
                return Promise.race([
                    Promise.all(tasks).catch(() => {}),
                    new Promise((resolve) => setTimeout(resolve, 4000)),
                ]);
            },

            scopeCss(css, scope) {
                css = css.replace(/\/\*[\s\S]*?\*\//g, '');

                const readBlock = (text, braceIdx) => {
                    let depth = 0;
                    for (let j = braceIdx; j < text.length; j++) {
                        if (text[j] === '{') depth++;
                        else if (text[j] === '}') { depth--; if (depth === 0) return [text.slice(braceIdx + 1, j), j + 1]; }
                    }
                    return [text.slice(braceIdx + 1), text.length];
                };

                const process = (text) => {
                    let out = '', k = 0;
                    while (k < text.length) {
                        const brace = text.indexOf('{', k);
                        const semi = text.indexOf(';', k);
                        if (brace === -1) { out += text.slice(k); break; }
                        if (semi !== -1 && semi < brace) { out += text.slice(k, semi + 1); k = semi + 1; continue; }
                        const header = text.slice(k, brace).trim();
                        const [inner, next] = readBlock(text, brace);
                        if (header.startsWith('@')) {
                            if (/^@page\b/.test(header)) { /* dropped */ }
                            else if (/^@(media|supports|layer|container)/.test(header)) out += header + '{' + process(inner) + '}';
                            else out += header + '{' + inner + '}';
                        } else if (header) {
                            out += header.split(',').map((s) => {
                                s = s.trim();
                                if (s === 'html' || s === 'body' || s === ':root' || s === 'html body') return scope;
                                return scope + ' ' + s.replace(/^(html\s+body|html|body|:root)(?![\w-])/, '');
                            }).join(',') + '{' + inner + '}';
                        }
                        k = next;
                    }
                    return out;
                };

                return process(css);
            },

            injectTemplateStyles(css) {
                const key = this.src || 'inline';
                const id = 'pdfm-tpl-' + btoa(unescape(encodeURIComponent(key))).replace(/[^a-z0-9]/gi, '');
                let el = document.getElementById(id);
                if (!css || !css.trim()) {
                    if (el) el.textContent = '';
                    return '';
                }
                const scoped = this.scopeCss(css, '.pdfm-page');
                if (!el) {
                    el = document.createElement('style');
                    el.id = id;
                    document.head.appendChild(el);
                }
                if (el.textContent !== scoped) el.textContent = scoped;
                return scoped;
            },

            /* ---------------- Placeholders & Loops (matching PdfViewer.js) ---------------- */

            fill(html, data) {
                return String(html || '').replace(/\{\{\s*(@?\w+)\s*\}\}/g, (m, k) => {
                    if (k === 'PageNumber' || k === 'PageBreakCount') return m;
                    if (k.charAt(0) === '@') return m;
                    return data && data[k] != null ? data[k] : '';
                });
            },

            fillText(tpl, data, item) {
                const merged = { ...(isPlainObject(data) ? data : {}), guid: item.guid, Guid: item.guid, label: item.label || '' };
                return String(tpl || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => {
                    const v = lookupIgnoreCase(merged, k);
                    return v != null ? String(v) : '';
                });
            },

            fillLoop(html, item) {
                return String(html || '').replace(/\{\{\s*@(\w+)\s*\}\}/g, (_, k) => {
                    return item && item[k] != null ? item[k] : '';
                });
            },

            normalizeData(data) {
                if (Array.isArray(data)) {
                    const root = data[0] || {};
                    return { ...root, rows: data.slice(1) };
                }
                return data || {};
            },

            expandLoops(html, data) {
                if (!html || !html.includes('data-repeat')) return html;

                const doc = new DOMParser().parseFromString(html, 'text/html');
                const root = doc.body;
                if (!root) return html;

                root.querySelectorAll('[data-repeat]').forEach((el) => {
                    const key = el.getAttribute('data-repeat');
                    const items = data ? data[key] : null;
                    const parent = el.parentNode;
                    if (!parent) return;

                    if (Array.isArray(items)) {
                        const frag = doc.createDocumentFragment();
                        items.forEach((item) => {
                            const clone = el.cloneNode(true);
                            clone.removeAttribute('data-repeat');
                            clone.innerHTML = this.fillLoop(clone.innerHTML, item);
                            [...clone.attributes].forEach((a) => {
                                if (a.value.includes('{{')) a.value = this.fillLoop(a.value, item);
                            });
                            frag.appendChild(clone);
                        });
                        parent.insertBefore(frag, el);
                    }
                    parent.removeChild(el);
                });

                return root.innerHTML;
            },

            fillPageNumbers(html, page, total) {
                return html
                    .replace(/\{\{\s*PageNumber\s*\}\}/g, String(page))
                    .replace(/\{\{\s*PageBreakCount\s*\}\}/g, String(total));
            },

            /* ---------------- Pagination Engine (matching PdfViewer.js) ---------------- */

            hasContent(node) {
                if (node.nodeType === 3) return !!node.textContent.trim();
                if (node.nodeType !== 1) return false;
                return !!node.textContent.trim() || node.matches(MEDIA_SEL) || !!node.querySelector(MEDIA_SEL);
            },

            flowNodes(el) {
                return [...el.childNodes].filter((n) =>
                    (n.nodeType === 1 && !SKIP_TAGS.test(n.tagName)) || (n.nodeType === 3 && n.textContent.trim()));
            },

            paginate(html) {
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const root = doc.body;
                if (!root) return [html];

                const globalHead = [], globalFoot = [], chunks = [];
                let loose = null;
                this.flowNodes(root).forEach((n) => {
                    const isEl = n.nodeType === 1;
                    if (isEl && n.matches(HEAD_SEL)) { globalHead.push(n); return; }
                    if (isEl && n.matches(FOOT_SEL)) { globalFoot.push(n); return; }
                    if (isEl && n.matches(PAGE_SEL)) { loose = null; chunks.push(n); return; }
                    if (!loose) {
                        loose = doc.createElement('div');
                        loose.className = 'pdfm-auto';
                        chunks.push(loose);
                    }
                    loose.appendChild(n);
                });
                globalHead.forEach((n) => n.remove());
                globalFoot.forEach((n) => n.remove());

                const pages = [];
                chunks.forEach((c) => pages.push(...this.paginateChunk(c, globalHead, globalFoot, false)));

                if (!pages.length) {
                    const empty = doc.createElement('div');
                    empty.className = 'pdfm-auto';
                    pages.push(...this.paginateChunk(empty, globalHead, globalFoot, true));
                }
                return pages;
            },

            paginateChunk(chunk, globalHead, globalFoot, force) {
                const m = this.getMeasurer();

                const shells = [];
                let inner = chunk;
                while (true) {
                    const only = inner.children.length === 1 ? inner.firstElementChild : null;
                    if (!only || only.matches(FIXED_SEL) || only.tagName === 'TABLE' || !only.querySelector(FIXED_SEL)) break;
                    if ([...inner.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) break;
                    shells.push(inner);
                    inner = only;
                }

                const fixed = [...inner.querySelectorAll(FIXED_SEL)].filter((el) => {
                    const p = el.parentElement && el.parentElement.closest(FIXED_SEL);
                    return !(p && p !== inner && inner.contains(p));
                });
                fixed.forEach((el) => el.remove());
                const heads = globalHead.map((el) => el.cloneNode(true)).concat(fixed.filter((el) => el.matches(HEAD_SEL)));
                const foots = fixed.filter((el) => !el.matches(HEAD_SEL)).concat(globalFoot.map((el) => el.cloneNode(true)));
                heads.concat(foots).forEach((el) => el.classList.add('pdfm-fixed'));

                const nodes = this.flowNodes(inner);
                if (!force && !nodes.some((n) => this.hasContent(n))) return [];

                const pages = [];
                let page = null;
                let pendingBreak = false;

                const newPage = () => {
                    m.textContent = '';
                    let parent = m;
                    shells.forEach((s) => {
                        const c = s.cloneNode(false);
                        c.classList.add('pdfm-shell');
                        parent.appendChild(c);
                        parent = c;
                    });
                    const sheet = inner.cloneNode(false);
                    sheet.classList.add('pdfm-sheet');
                    parent.appendChild(sheet);
                    heads.forEach((h) => sheet.appendChild(h.cloneNode(true)));
                    const body = document.createElement('div');
                    body.className = 'pdfm-body';
                    sheet.appendChild(body);
                    foots.forEach((f) => sheet.appendChild(f.cloneNode(true)));
                    return { root: m.firstChild, body, placed: 0 };
                };

                const finish = () => { pages.push(page.root.outerHTML); page = newPage(); };
                const overflow = () => page.body.scrollHeight > page.body.clientHeight;

                const bump = (parent) => {
                    page.placed++;
                    for (let p = parent; p && p !== page.body; p = p.parentNode) p._pdfmN = (p._pdfmN || 0) + 1;
                };
                const prune = (parent) => {
                    let p = parent;
                    while (p && p !== page.body && !p._pdfmN) {
                        const up = p.parentNode;
                        up.removeChild(p);
                        p = up;
                    }
                };
                const open = (entry, parent) => {
                    const c = entry.el.cloneNode(false);
                    entry.repeats.forEach((r) => c.appendChild(r.cloneNode(true)));
                    parent.appendChild(c);
                    return c;
                };
                const nextPage = (parent, chain) => {
                    prune(parent);
                    finish();
                    let p = page.body;
                    chain.forEach((entry) => { p = open(entry, p); });
                    return p;
                };

                const canSplit = (node, cs) => {
                    if (!node.children.length || node.matches(KEEP_SEL)) return false;
                    if (!SPLIT_DISPLAY.test(cs.display)) return false;
                    if (/avoid/.test(cs.breakInside || '')) return false;
                    if (cs.position === 'absolute' || cs.position === 'fixed') return false;
                    return ![...node.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
                };

                const flow = (node, parent, chain) => {
                    const isEl = node.nodeType === 1;

                    if (pendingBreak) {
                        pendingBreak = false;
                        if (page.placed) parent = nextPage(parent, chain);
                    }
                    if (isEl && node.matches(BREAK_SEL)) {
                        return page.placed ? nextPage(parent, chain) : parent;
                    }

                    parent.appendChild(node);
                    const cs = isEl ? getComputedStyle(node) : null;

                    if (cs && BREAK_VAL.test(cs.breakBefore || '') && page.placed) {
                        parent.removeChild(node);
                        parent = nextPage(parent, chain);
                        parent.appendChild(node);
                    }
                    const breakAfter = !!cs && BREAK_VAL.test(cs.breakAfter || '');

                    if (!overflow()) {
                        bump(parent);
                    } else if (isEl && canSplit(node, cs)) {
                        parent.removeChild(node);
                        const repeatSrc = node.tagName === 'TABLE'
                            ? [...node.children].filter((k) => k.matches('colgroup, thead'))
                            : [];
                        const entry = { el: node, repeats: repeatSrc };
                        const kids = this.flowNodes(node).filter((k) => !repeatSrc.includes(k));
                        const sub = chain.concat(entry);
                        let shell = open(entry, parent);
                        if (!kids.length) bump(shell);
                        kids.forEach((k) => { shell = flow(k, shell, sub); });
                        parent = shell.parentNode;
                    } else {
                        parent.removeChild(node);
                        if (page.placed) parent = nextPage(parent, chain);
                        parent.appendChild(node);
                        bump(parent);
                    }

                    if (breakAfter) pendingBreak = true;
                    return parent;
                };

                page = newPage();
                let parent = page.body;
                nodes.forEach((n) => { parent = flow(n, parent, []); });
                if (page.placed || !pages.length) pages.push(page.root.outerHTML);
                m.textContent = '';
                return pages;
            },

            getMeasurer() {
                if (!this._measurer || !this._measurer.isConnected) {
                    const d = document.createElement('div');
                    d.className = 'pdfm-page';
                    d.setAttribute('aria-hidden', 'true');
                    const s = d.style;
                    [['position', 'absolute'], ['left', '-99999px'], ['top', '0'], ['box-shadow', 'none'], ['transform', 'none'],
                        ['visibility', 'hidden'], ['pointer-events', 'none'], ['filter', 'none']]
                        .forEach(([k, v]) => s.setProperty(k, v, 'important'));
                    document.body.appendChild(d);
                    this._measurer = d;
                }
                this._measurer.style.setProperty('width', this.pageW + 'px', 'important');
                this._measurer.style.setProperty('height', (this.pageH - SAFE_H) + 'px', 'important');
                return this._measurer;
            },

            /* ---------------- PDF Rasterization ---------------- */

            collectCss(extraScopedCss) {
                let css = 'th{text-align:center;}\n' + PAGE_STYLES + '\n';
                for (const sheet of document.styleSheets) {
                    try { for (const rule of sheet.cssRules) css += rule.cssText + '\n'; }
                    catch (e) { /* cross-origin stylesheet skipped */ }
                }
                if (extraScopedCss) css += '\n' + extraScopedCss + '\n';
                return css;
            },

            async toDataUrl(url, cache) {
                if (cache[url] === undefined) {
                    cache[url] = (async () => {
                        try {
                            const res = await fetch(url);
                            if (!res.ok) return '';
                            const blob = await res.blob();
                            return await new Promise((resolve) => {
                                const fr = new FileReader();
                                fr.onload = () => resolve(fr.result);
                                fr.onerror = () => resolve('');
                                fr.readAsDataURL(blob);
                            });
                        } catch (e) { return ''; }
                    })();
                }
                return cache[url];
            },

            async rasterizePage(pageHtml, css, cache, scale) {
                const W = this.pageW, H = this.pageH;

                const host = document.createElement('div');
                host.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
                host.setAttribute('style', '--pdfm-pw:' + W + 'px;--pdfm-ph:' + H + 'px;margin:0;padding:0;');
                const style = document.createElement('style');
                style.textContent = css;
                const page = document.createElement('div');
                page.className = 'pdfm-page';
                page.setAttribute('style', 'box-shadow:none;transform:none;');
                page.innerHTML = pageHtml;
                host.appendChild(style);
                host.appendChild(page);

                await Promise.all([...page.querySelectorAll('img')].map(async (img) => {
                    const src = img.currentSrc || img.src;
                    img.removeAttribute('srcset');
                    img.removeAttribute('loading');
                    if (!src || src.startsWith('data:')) return;
                    const data = await this.toDataUrl(src, cache);
                    if (data) img.setAttribute('src', data); else img.removeAttribute('src');
                }));

                const xhtml = new XMLSerializer().serializeToString(host);
                const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '">' +
                    '<foreignObject x="0" y="0" width="100%" height="100%">' + xhtml + '</foreignObject></svg>';

                const img = new Image();
                await new Promise((resolve, reject) => {
                    img.onload = resolve;
                    img.onerror = () => reject(new Error('Page could not be rasterized to SVG/Canvas.'));
                    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
                });

                const canvas = document.createElement('canvas');
                canvas.width = Math.round(W * scale);
                canvas.height = Math.round(H * scale);
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                if (!this.graphicsColor) ctx.filter = 'grayscale(1)';
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                const quality = Math.min(1, Math.max(0.3, Number(this.jpegQuality) || 0.92));
                const b64 = canvas.toDataURL('image/jpeg', quality).split(',')[1];
                const bin = atob(b64);
                const jpeg = new Uint8Array(bin.length);
                for (let k = 0; k < bin.length; k++) jpeg[k] = bin.charCodeAt(k);
                canvas.width = canvas.height = 0;
                return { jpeg, w: Math.round(W * scale), h: Math.round(H * scale) };
            },

            async renderPagesForItem(item, docOverride) {
                const raw = await this.loadTemplate();
                const resolvedData = await this.resolveDataForItem(item, docOverride);

                const filled = this.fill(raw, resolvedData);
                const { styles, links, bodyHtml } = this.parseTemplate(filled);
                const linked = await this.loadLinkedCss(links);
                const scopedCss = this.injectTemplateStyles(linked + '\n' + styles);

                const looped = this.expandLoops(bodyHtml, resolvedData);
                await this.preloadAssets(looped);

                const paged = this.paginate(looped);
                const pagesHtml = paged.map((h, i) => this.fillPageNumbers(h, i + 1, paged.length));
                return { pagesHtml, resolvedData, scopedCss };
            },

            async generatePdfForGuid(guidOrItem, docOverride) {
                const item = typeof guidOrItem === 'string'
                    ? this.items.find((it) => it.guid.toLowerCase() === guidOrItem.toLowerCase())
                    : guidOrItem;
                if (!item) throw new Error('GUID not found: ' + guidOrItem);

                const { pagesHtml, resolvedData, scopedCss } = await this.renderPagesForItem(item, docOverride);
                const css = this.collectCss(scopedCss);
                const imgCache = {};
                const baseScale = Math.min(3, Math.max(0.75, Number(this.pdfScale) || 2));
                const scale = pagesHtml.length > 60 ? Math.min(baseScale, 1.5) : baseScale;

                const rasterized = [];
                for (let i = 0; i < pagesHtml.length; i++) {
                    await new Promise((r) => setTimeout(r, 0));
                    rasterized.push(await this.rasterizePage(pagesHtml[i], css, imgCache, scale));
                }

                const { blob, bytes } = buildPdf(rasterized, this.paperMm.w, this.paperMm.h);
                const namePattern = (docOverride && docOverride.fileName) || item.fileName || this.messageConfig.fileName;
                const fallbackId = (docOverride && docOverride.id) || item.guid;
                const outFileName = sanitizeFileName(
                    this.fillText(namePattern, resolvedData, item),
                    'document-' + fallbackId
                );

                if (!docOverride) {
                    item.pageCount = pagesHtml.length;
                    item.pdfSize = bytes.length;
                }

                return {
                    invoiceId: docOverride ? docOverride.id : item.guid,
                    blob,
                    bytes,
                    base64: bytesToBase64(bytes),
                    fileName: outFileName,
                    pageCount: pagesHtml.length,
                    pagesHtml,
                    data: resolvedData,
                };
            },

            async generateAttachmentsForItem(item) {
                if (Array.isArray(item.documents) && item.documents.length > 0) {
                    const attachments = [];
                    let totalPages = 0;
                    let totalBytes = 0;
                    for (let i = 0; i < item.documents.length; i++) {
                        const pdf = await this.generatePdfForGuid(item, item.documents[i]);
                        attachments.push(pdf);
                        totalPages += pdf.pageCount;
                        totalBytes += pdf.bytes.length;
                    }
                    item.pageCount = totalPages;
                    item.pdfSize = totalBytes;
                    return {
                        isMulti: true,
                        attachments,
                        totalPages,
                        totalBytes,
                        primaryData: attachments[0].data,
                    };
                }
                const single = await this.generatePdfForGuid(item);
                return {
                    isMulti: false,
                    attachments: [single],
                    totalPages: single.pageCount,
                    totalBytes: single.bytes.length,
                    primaryData: single.data,
                    single,
                };
            },

            /* ---------------- Preview Modal & Local Download ---------------- */

            async previewGuid(guidOrItem, docIndex = 0) {
                const item = typeof guidOrItem === 'string'
                    ? this.items.find((it) => it.guid.toLowerCase() === guidOrItem.toLowerCase())
                    : guidOrItem;
                if (!item) return;

                const docs = Array.isArray(item.documents) && item.documents.length ? item.documents : [];
                const safeIdx = docs.length ? Math.max(0, Math.min(docs.length - 1, Number(docIndex) || 0)) : 0;
                const activeDoc = docs.length ? docs[safeIdx] : null;

                this.preview.open = true;
                this.preview.loading = true;
                this.preview.error = '';
                this.preview.guid = item.guid;
                this.preview.label = item.label || '';
                this.preview.emails = [...item.emails];
                this.preview.documents = docs;
                this.preview.activeDocIndex = safeIdx;
                this.preview.pages = [];
                this.preview.currentPage = 1;

                try {
                    const { pagesHtml, resolvedData } = await this.renderPagesForItem(item, activeDoc);
                    this.preview.pages = pagesHtml;
                    this.preview.subject = this.fillText(item.subject || this.messageConfig.subject, resolvedData, item);
                    const namePattern = (activeDoc && activeDoc.fileName) || item.fileName || this.messageConfig.fileName;
                    this.preview.fileName = sanitizeFileName(
                        this.fillText(namePattern, resolvedData, item),
                        'document-' + ((activeDoc && activeDoc.id) || item.guid)
                    );
                    if (!docs.length) item.pageCount = pagesHtml.length;
                    this.$emit('preview-opened', { guid: item.guid, pageCount: pagesHtml.length, documentId: activeDoc ? activeDoc.id : item.guid });
                } catch (e) {
                    this.preview.error = (e && e.message) || 'Failed to render PDF preview.';
                }
                this.preview.loading = false;
                this.$nextTick(() => this.updatePreviewWidth());
            },

            switchPreviewDoc(idx) {
                if (!this.preview.guid) return;
                this.previewGuid(this.preview.guid, Number(idx) || 0);
            },

            closePreview() {
                this.preview.open = false;
            },

            updatePreviewWidth() {
                const el = this.$refs.previewPagesEl;
                if (el && el.clientWidth) this.preview.containerW = el.clientWidth;
            },

            previewScalerStyle() {
                return {
                    width: (this.pageW * this.previewEffectiveZoom) + 'px',
                    height: (this.pageH * this.previewEffectiveZoom + 26) + 'px',
                };
            },

            previewZoomIn() {
                const z = this.previewEffectiveZoom;
                this.preview.zoomMode = 'preset';
                this.preview.zoom = Math.min(2, +(z + 0.1).toFixed(2));
            },
            previewZoomOut() {
                const z = this.previewEffectiveZoom;
                this.preview.zoomMode = 'preset';
                this.preview.zoom = Math.max(0.3, +(z - 0.1).toFixed(2));
            },
            setPreviewZoom(v) {
                if (v === 'fit') { this.preview.zoomMode = 'fit'; this.updatePreviewWidth(); }
                else { this.preview.zoomMode = 'preset'; this.preview.zoom = parseFloat(v); }
            },
            previewGoTo(i) {
                i = Math.max(0, Math.min(this.preview.pages.length - 1, i));
                this.preview.currentPage = i + 1;
                if (this.preview.viewMode === 'all') {
                    const scalers = this.$refs.previewPagesEl ? this.$refs.previewPagesEl.querySelectorAll('.pdfm-scaler') : [];
                    if (scalers[i]) scalers[i].scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            },

            async downloadForItem(guidOrItem, docIndex) {
                const item = typeof guidOrItem === 'string'
                    ? this.items.find((it) => it.guid.toLowerCase() === guidOrItem.toLowerCase())
                    : guidOrItem;
                if (!item) return;
                try {
                    const prevStatus = item.status;
                    if (prevStatus === 'pending') item.status = 'rendering';
                    if (Array.isArray(item.documents) && item.documents.length) {
                        if (typeof docIndex === 'number' && item.documents[docIndex]) {
                            const pdf = await this.generatePdfForGuid(item, item.documents[docIndex]);
                            downloadBlob(pdf.blob, pdf.fileName);
                        } else {
                            for (let i = 0; i < item.documents.length; i++) {
                                const pdf = await this.generatePdfForGuid(item, item.documents[i]);
                                downloadBlob(pdf.blob, pdf.fileName);
                            }
                        }
                    } else {
                        const pdf = await this.generatePdfForGuid(item);
                        downloadBlob(pdf.blob, pdf.fileName);
                    }
                    if (item.status === 'rendering') item.status = prevStatus;
                } catch (e) {
                    const msg = (e && e.message) || 'Failed to build PDF.';
                    this.bannerMessage = { type: 'error', text: msg };
                    this.$emit('error', msg);
                }
            },

            /* ---------------- SMTP Validation & Test Connection ---------------- */

            validateSmtp() {
                const port = Number(this.smtp.portNumber);
                if (this.useServerSmtp && !this.smtp.emailPassword) {
                    if (this.smtp.primaryEmailAddress && !EMAIL_RE.test(this.smtp.primaryEmailAddress.trim())) {
                        return 'Company Profile primary email address is invalid.';
                    }
                    if (this.smtp.portNumber != null && this.smtp.portNumber !== '' && (!Number.isInteger(port) || port < 1 || port > 65535)) {
                        return 'Company Profile SMTP port must be between 1 and 65535.';
                    }
                    return '';
                }
                if (!EMAIL_RE.test((this.smtp.primaryEmailAddress || '').trim())
                    || !this.smtp.emailPassword
                    || !(this.smtp.mailHostName || '').trim()
                    || !Number.isInteger(port) || port < 1 || port > 65535) {
                    return 'SMTP is not configured. Please set up SMTP credentials in your Company Profile before sending.';
                }
                return '';
            },

            async testSmtpConnection() {
                const err = this.validateSmtp();
                if (err) {
                    this.smtpTestState = { testing: false, ok: false, message: err };
                    return;
                }
                if (!this.testUrl) return;
                this.smtpTestState = { testing: true, ok: null, message: 'Testing SMTP connection…' };
                try {
                    const res = await fetch(this.testUrl, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', ...(this.headers || {}) },
                        body: JSON.stringify({
                            primaryEmailAddress: this.smtp.primaryEmailAddress.trim(),
                            emailPassword: this.smtp.emailPassword,
                            mailHostName: this.smtp.mailHostName.trim(),
                            portNumber: Number(this.smtp.portNumber),
                            isSSLEnabled: Boolean(this.smtp.isSSLEnabled),
                            senderName: (this.smtp.senderName || '').trim(),
                        }),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok || data.success === false) {
                        throw new Error(data.message || data.error || ('HTTP ' + res.status));
                    }
                    this.smtpTestState = { testing: false, ok: true, message: data.message || 'SMTP connection succeeded.' };
                } catch (e) {
                    this.smtpTestState = { testing: false, ok: false, message: (e && e.message) || 'SMTP test failed.' };
                }
            },

            /* ---------------- Dispatch / Send Pipeline ---------------- */

            buildSmtpPayload() {
                return {
                    primaryEmailAddress: (this.smtp.primaryEmailAddress || '').trim(),
                    emailPassword: this.smtp.emailPassword || '',
                    mailHostName: (this.smtp.mailHostName || '').trim(),
                    portNumber: Number(this.smtp.portNumber),
                    isSSLEnabled: Boolean(this.smtp.isSSLEnabled),
                    senderName: (this.smtp.senderName || '').trim(),
                };
            },

            async dispatchSinglePayload(payload, signal) {
                if (typeof this.sendHandler === 'function') {
                    return await this.sendHandler(payload, { signal });
                }

                const smtp = this.buildSmtpPayload();
                const headers = { ...(this.headers || {}) };

                if (this.payloadFormat === 'json') {
                    const bodyObj = {
                        ...smtp,
                        guid: payload.guid,
                        emails: payload.emails,
                        subject: payload.subject,
                        body: payload.body,
                        isBodyHtml: payload.isBodyHtml,
                    };
                    if (Array.isArray(payload.attachments) && payload.attachments.length) {
                        bodyObj.attachments = payload.attachments.map((att) => ({
                            invoiceId: att.invoiceId,
                            fileName: att.fileName,
                            pdfBase64: att.base64,
                        }));
                    } else {
                        bodyObj.fileName = payload.fileName;
                        bodyObj.pdfBase64 = payload.pdfBase64;
                    }
                    const res = await fetch(this.sendUrl, {
                        method: 'POST',
                        signal,
                        headers: { 'Content-Type': 'application/json', ...headers },
                        body: JSON.stringify(bodyObj),
                    });
                    const json = await res.json().catch(() => ({}));
                    if (!res.ok || json.success === false) {
                        throw new Error(json.message || json.error || ('HTTP ' + res.status));
                    }
                    return json;
                }

                // Default: multipart/form-data (efficient binary IFormFile upload in ASP.NET Core)
                const fd = new FormData();
                fd.append('primaryEmailAddress', smtp.primaryEmailAddress);
                fd.append('emailPassword', smtp.emailPassword);
                fd.append('mailHostName', smtp.mailHostName);
                fd.append('portNumber', String(smtp.portNumber));
                fd.append('isSSLEnabled', String(smtp.isSSLEnabled));
                fd.append('senderName', smtp.senderName);
                fd.append('guid', payload.guid);
                payload.emails.forEach((email) => fd.append('emails', email));
                fd.append('subject', payload.subject);
                fd.append('body', payload.body);
                fd.append('isBodyHtml', String(payload.isBodyHtml));

                if (Array.isArray(payload.attachments) && payload.attachments.length) {
                    payload.attachments.forEach((att, idx) => {
                        fd.append('attachments[' + idx + '].invoiceId', att.invoiceId || '');
                        fd.append('attachments[' + idx + '].fileName', att.fileName);
                        fd.append('attachments[' + idx + '].pdfFile', att.blob, att.fileName);
                    });
                } else {
                    fd.append('fileName', payload.fileName);
                    fd.append('pdfFile', payload.pdfBlob, payload.fileName);
                }

                const res = await fetch(this.sendUrl, {
                    method: 'POST',
                    signal,
                    headers,
                    body: fd,
                });
                const json = await res.json().catch(() => ({}));
                if (!res.ok || json.success === false) {
                    throw new Error(json.message || json.error || ('HTTP ' + res.status));
                }
                return json;
            },

            async dispatchBatchPayload(batchItems, signal) {
                const smtp = this.buildSmtpPayload();
                if (typeof this.sendHandler === 'function') {
                    return await this.sendHandler({ mode: 'batch', ...smtp, items: batchItems }, { signal });
                }
                const res = await fetch(this.sendUrl, {
                    method: 'POST',
                    signal,
                    headers: { 'Content-Type': 'application/json', ...(this.headers || {}) },
                    body: JSON.stringify({
                        ...smtp,
                        isBodyHtml: Boolean(this.messageConfig.isBodyHtml),
                        items: batchItems.map((p) => ({
                            guid: p.guid,
                            emails: p.emails,
                            subject: p.subject,
                            body: p.body,
                            fileName: p.fileName,
                            pdfBase64: p.pdfBase64,
                        })),
                    }),
                });
                const json = await res.json().catch(() => ({}));
                if (!res.ok || json.success === false) {
                    throw new Error(json.message || json.error || ('HTTP ' + res.status));
                }
                return json;
            },

            async processSingleItem(item, signal) {
                const validEmails = item.emails.filter((e) => this.isValidEmail(e));
                if (!validEmails.length) {
                    throw new Error('No valid email addresses for GUID ' + item.guid + '.');
                }
                if (this.hasInvalidEmails(item)) {
                    throw new Error('Contains invalid email address(es). Fix or remove them first.');
                }

                item.status = 'rendering';
                item.error = '';
                this.$emit('item-progress', { guid: item.guid, status: 'rendering', pageCount: 0, pdfSize: 0, error: '' });

                const rendered = await this.generateAttachmentsForItem(item);
                if (signal && signal.aborted) throw new DOMException('Aborted', 'AbortError');

                const maxBytes = (Number(this.maxAttachmentMb) || 10) * 1024 * 1024;
                if (rendered.totalBytes > maxBytes) {
                    throw new Error('Total PDF size (' + formatBytes(rendered.totalBytes) + ') exceeds maxAttachmentMb (' + this.maxAttachmentMb + ' MB).');
                }

                const renderedSubject = this.fillText(item.subject || this.messageConfig.subject, rendered.primaryData, item);
                const renderedBody = this.fillText(item.body || this.messageConfig.body, rendered.primaryData, item);

                item.status = 'sending';
                this.$emit('item-progress', {
                    guid: item.guid,
                    status: 'sending',
                    pageCount: rendered.totalPages,
                    pdfSize: rendered.totalBytes,
                    error: '',
                });

                const single = rendered.single || rendered.attachments[0];
                const payload = {
                    ...this.buildSmtpPayload(),
                    guid: item.guid,
                    emails: validEmails,
                    subject: renderedSubject,
                    body: renderedBody,
                    isBodyHtml: Boolean(this.messageConfig.isBodyHtml),
                    fileName: single.fileName,
                    pdfBlob: rendered.isMulti ? undefined : single.blob,
                    pdfBase64: (!rendered.isMulti && (this.payloadFormat === 'json' || typeof this.sendHandler === 'function')) ? single.base64 : undefined,
                    attachments: rendered.isMulti ? rendered.attachments : undefined,
                    pageCount: rendered.totalPages,
                };

                const response = await this.dispatchSinglePayload(payload, signal);
                item.status = 'sent';
                item.sentAt = new Date().toISOString();
                this.$emit('item-sent', {
                    guid: item.guid,
                    emails: validEmails,
                    fileName: rendered.isMulti ? (rendered.attachments.length === 1 ? '1 file' : (rendered.attachments.length + ' files')) : single.fileName,
                    pageCount: rendered.totalPages,
                    pdfSize: rendered.totalBytes,
                    response,
                });
                return { guid: item.guid, ok: true, response };
            },

            async runQueue(targetItems) {
                if (this.sending) return;
                const smtpErr = this.validateSmtp();
                if (smtpErr) {
                    this.smtpError = smtpErr;
                    this.bannerMessage = { type: 'error', text: smtpErr };
                    this.$emit('error', smtpErr);
                    return;
                }
                if (!targetItems.length) {
                    this.bannerMessage = { type: 'info', text: 'Select at least one recipient to send.' };
                    return;
                }

                this.smtpError = '';
                this.bannerMessage = null;
                this.sending = true;
                this.cancelling = false;
                this._abortController = new AbortController();
                const signal = this._abortController.signal;

                this.progress = { current: 0, total: targetItems.length, currentGuid: '', phase: 'Starting…' };
                this.$emit('sending-start', { total: targetItems.length, mode: this.sendMode });

                const results = [];
                let sentCount = 0;
                let failedCount = 0;

                try {
                    if (this.sendMode === 'batch') {
                        const batchPayloads = [];
                        for (let i = 0; i < targetItems.length; i++) {
                            if (signal.aborted) break;
                            const item = targetItems[i];
                            this.progress.currentGuid = item.guid;
                            this.progress.phase = 'Rendering PDF ' + (i + 1) + ' of ' + targetItems.length;
                            try {
                                const validEmails = item.emails.filter((e) => this.isValidEmail(e));
                                if (!validEmails.length) throw new Error('No valid email addresses.');
                                if (this.hasInvalidEmails(item)) throw new Error('Contains invalid email address(es).');
                                item.status = 'rendering';
                                item.error = '';
                                const pdf = await this.generatePdfForGuid(item);
                                batchPayloads.push({
                                    item,
                                    guid: item.guid,
                                    emails: validEmails,
                                    subject: this.fillText(item.subject || this.messageConfig.subject, pdf.data, item),
                                    body: this.fillText(item.body || this.messageConfig.body, pdf.data, item),
                                    fileName: pdf.fileName,
                                    pdfBase64: pdf.base64,
                                    pageCount: pdf.pageCount,
                                    pdfSize: pdf.bytes.length,
                                });
                            } catch (e) {
                                item.status = 'failed';
                                item.error = (e && e.message) || 'PDF generation failed.';
                                failedCount++;
                                results.push({ guid: item.guid, ok: false, error: item.error });
                                this.$emit('item-error', { guid: item.guid, emails: item.emails, error: item.error });
                            }
                            this.progress.current = i + 1;
                        }

                        if (!signal.aborted && batchPayloads.length) {
                            this.progress.phase = 'Sending batch (' + batchPayloads.length + ' items)…';
                            batchPayloads.forEach((p) => { p.item.status = 'sending'; });
                            try {
                                const res = await this.dispatchBatchPayload(batchPayloads, signal);
                                const perItemResults = Array.isArray(res && res.results) ? res.results : null;
                                batchPayloads.forEach((p) => {
                                    const r = perItemResults ? perItemResults.find((x) => String(x.guid).toLowerCase() === p.guid.toLowerCase()) : null;
                                    if (r && r.success === false) {
                                        p.item.status = 'failed';
                                        p.item.error = r.message || 'Server failed to send email.';
                                        failedCount++;
                                        results.push({ guid: p.guid, ok: false, error: p.item.error });
                                        this.$emit('item-error', { guid: p.guid, emails: p.emails, error: p.item.error });
                                    } else {
                                        p.item.status = 'sent';
                                        p.item.sentAt = new Date().toISOString();
                                        sentCount++;
                                        results.push({ guid: p.guid, ok: true });
                                        this.$emit('item-sent', {
                                            guid: p.guid,
                                            emails: p.emails,
                                            fileName: p.fileName,
                                            pageCount: p.pageCount,
                                            pdfSize: p.pdfSize,
                                            response: r || res,
                                        });
                                    }
                                });
                            } catch (e) {
                                const errText = (e && e.message) || 'Batch send failed.';
                                batchPayloads.forEach((p) => {
                                    p.item.status = 'failed';
                                    p.item.error = errText;
                                    failedCount++;
                                    results.push({ guid: p.guid, ok: false, error: errText });
                                    this.$emit('item-error', { guid: p.guid, emails: p.emails, error: errText });
                                });
                            }
                        }
                    } else {
                        const workers = Math.max(1, Math.min(3, Number(this.concurrency) || 1));
                        let cursor = 0;

                        const runWorker = async () => {
                            while (cursor < targetItems.length && !signal.aborted) {
                                const idx = cursor++;
                                const item = targetItems[idx];
                                this.progress.currentGuid = item.guid;
                                this.progress.phase = 'Processing ' + (item.label || ('recipient ' + (idx + 1)));
                                try {
                                    const r = await this.processSingleItem(item, signal);
                                    sentCount++;
                                    results.push(r);
                                } catch (e) {
                                    if (e && e.name === 'AbortError') {
                                        item.status = 'pending';
                                        break;
                                    }
                                    item.status = 'failed';
                                    item.error = (e && e.message) || 'Failed to send email.';
                                    failedCount++;
                                    results.push({ guid: item.guid, ok: false, error: item.error });
                                    this.$emit('item-error', { guid: item.guid, emails: item.emails, error: item.error });
                                }
                                this.progress.current++;
                                if (!signal.aborted && cursor < targetItems.length && this.delayMs > 0) {
                                    await new Promise((r) => setTimeout(r, Number(this.delayMs)));
                                }
                            }
                        };

                        await Promise.all(Array.from({ length: Math.min(workers, targetItems.length) }, runWorker));
                    }
                } finally {
                    const wasCancelled = signal.aborted;
                    this.sending = false;
                    this.cancelling = false;
                    this._abortController = null;
                    this.progress.phase = wasCancelled ? 'Cancelled' : 'Complete';

                    this.bannerMessage = wasCancelled
                        ? { type: 'info', text: 'Dispatch cancelled. Sent: ' + sentCount + ', Failed: ' + failedCount + '.' }
                        : {
                            type: failedCount ? 'error' : 'success',
                            text: 'Finished: ' + sentCount + ' sent' + (failedCount ? ', ' + failedCount + ' failed.' : ' successfully.'),
                        };

                    this.$emit('sending-complete', {
                        total: targetItems.length,
                        sent: sentCount,
                        failed: failedCount,
                        cancelled: wasCancelled,
                        results,
                    });
                }
            },

            sendAll() {
                const targets = this.items.filter((it) => it.selected && it.status !== 'sent');
                return this.runQueue(targets.length ? targets : this.items.filter((it) => it.selected));
            },

            sendOne(guidOrItem) {
                const item = typeof guidOrItem === 'string'
                    ? this.items.find((it) => it.guid.toLowerCase() === guidOrItem.toLowerCase())
                    : guidOrItem;
                if (!item) return Promise.resolve();
                return this.runQueue([item]);
            },

            retryFailed() {
                const failed = this.items.filter((it) => it.status === 'failed');
                return this.runQueue(failed);
            },

            cancelSending() {
                if (this._abortController && !this.cancelling) {
                    this.cancelling = true;
                    this._abortController.abort();
                }
            },

            resetStatuses() {
                if (this.sending) return;
                this.items.forEach((it) => {
                    it.status = 'pending';
                    it.error = '';
                    it.sentAt = null;
                });
                this.bannerMessage = null;
            },
        },

        mounted() {
            if (!document.getElementById('pdfm-styles')) {
                const s = document.createElement('style');
                s.id = 'pdfm-styles';
                s.textContent = STYLES;
                document.head.appendChild(s);
            }
            this._onResize = () => this.updatePreviewWidth();
            window.addEventListener('resize', this._onResize);
        },

        beforeUnmount() {
            window.removeEventListener('resize', this._onResize);
            if (this._abortController) this._abortController.abort();
            if (this._measurer) this._measurer.remove();
        },

        template:
            '<div class="pdfm" :class="{ bw: !graphicsColor }" :style="rootStyle">' +

            /* ---------------- Clean Top Toolbar ---------------- */
            '<div class="pdfm-toolbar">' +
            '<div class="pdfm-group">' +
            '<span style="color:var(--pdfm-accent);display:inline-flex;" v-html="icons.mail"></span>' +
            '<span class="pdfm-title">{{ title }}</span>' +
            '<span class="pdfm-badge">{{ stats.total }} recipient{{ stats.total === 1 ? "" : "s" }} &middot; {{ stats.totalEmails }} email{{ stats.totalEmails === 1 ? "" : "s" }}</span>' +
            '</div>' +
            '<div class="grow"></div>' +

            /* Optional Paper & Graphics controls (hidden by default for minimal UI) */
            '<div class="pdfm-group" v-if="showLayoutControls">' +
            '<select class="pdfm-select" v-model="paperSize" :disabled="sending" title="Paper size">' +
            '<option v-for="o in paperOptions" :key="o.value" :value="o.value">{{ o.label }}</option>' +
            '</select>' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm" :class="{ \'pdfm-btn-active\': !landscape }" :disabled="sending" @click="landscape = false" title="Portrait">Portrait</button>' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm" :class="{ \'pdfm-btn-active\': landscape }" :disabled="sending" @click="landscape = true" title="Landscape">Landscape</button>' +
            '<button type="button" class="pdfm-btn pdfm-btn-icon" :class="{ \'pdfm-btn-active\': !graphicsColor }" :disabled="sending" @click="graphicsColor = !graphicsColor" :title="graphicsColor ? \'Switch to black & white\' : \'Color graphics\'" v-html="icons.palette"></button>' +
            '</div>' +

            /* Action Buttons */
            '<button v-if="stats.failed > 0 && !sending" type="button" class="pdfm-btn" @click="retryFailed" title="Retry failed emails">' +
            '<span v-html="icons.retry"></span><span>Retry Failed ({{ stats.failed }})</span>' +
            '</button>' +
            '<button v-if="sending" type="button" class="pdfm-btn pdfm-btn-danger" :disabled="cancelling" @click="cancelSending">' +
            '<span v-html="icons.close"></span><span>{{ cancelling ? "Cancelling…" : "Cancel" }}</span>' +
            '</button>' +
            '<button v-else type="button" class="pdfm-btn pdfm-btn-accent" :disabled="loading || !stats.selected || !smtpConfigured" @click="sendAll" :title="smtpConfigured ? \'Send selected emails\' : \'Set up SMTP in Company Profile first\'">' +
            '<span v-html="icons.send"></span><span>Send ({{ stats.selected }})</span>' +
            '</button>' +
            '</div>' +

            /* ---------------- Read-Only SMTP Profile Status Strip ---------------- */
            '<div class="pdfm-smtp-bar" v-if="loading">' +
            '<div class="pdfm-group" style="gap:8px;"><span v-html="icons.spin"></span><span class="pdfm-smtp-meta">Loading SMTP profile and recipients…</span></div>' +
            '</div>' +
            '<div class="pdfm-smtp-bar" v-else-if="smtpConfigured">' +
            '<div class="pdfm-group" style="gap:8px;flex-wrap:wrap;">' +
            '<span class="pdfm-dot ok"></span>' +
            '<span class="pdfm-smtp-label">SMTP Profile:</span>' +
            '<span class="pdfm-smtp-value">{{ smtpDisplayFrom }}</span>' +
            '<span class="pdfm-smtp-sep" v-if="smtp.mailHostName">&middot;</span>' +
            '<span class="pdfm-smtp-meta" v-if="smtp.mailHostName">{{ smtp.mailHostName }}:{{ smtp.portNumber }}</span>' +
            '<span class="pdfm-smtp-sep" v-if="smtp.mailHostName">&middot;</span>' +
            '<span class="pdfm-smtp-meta">{{ smtp.isSSLEnabled ? "SSL/TLS" : "Standard" }}</span>' +
            '</div>' +
            '<div class="pdfm-group" style="gap:8px;">' +
            '<span v-if="smtpTestState.message" class="pdfm-smtp-test" :class="smtpTestState.ok === true ? \'ok\' : (smtpTestState.ok === false ? \'err\' : \'\')">{{ smtpTestState.message }}</span>' +
            '<button v-if="testUrl" type="button" class="pdfm-btn pdfm-btn-sm" :disabled="smtpTestState.testing || sending" @click="testSmtpConnection">' +
            '<span v-if="smtpTestState.testing" v-html="icons.spin"></span>' +
            '<span>{{ smtpTestState.testing ? "Testing…" : "Test SMTP" }}</span>' +
            '</button>' +
            '</div>' +
            '</div>' +
            '<div class="pdfm-smtp-bar warn" v-else>' +
            '<div class="pdfm-group" style="gap:8px;flex-wrap:wrap;">' +
            '<span class="pdfm-dot warn"></span>' +
            '<span><strong>SMTP is not configured.</strong> Please set up your email host, port, address, and password in your Company Profile before sending.</span>' +
            '</div>' +
            '<a v-if="profileSetupUrl" :href="profileSetupUrl" class="pdfm-btn pdfm-btn-sm">Configure Company Profile</a>' +
            '</div>' +

            /* ---------------- Progress & Banner ---------------- */
            '<div class="pdfm-progress-wrap" v-if="sending">' +
            '<div class="pdfm-progress-meta">' +
            '<span>{{ progress.phase }}</span>' +
            '<span>{{ progress.current }} / {{ progress.total }} ({{ progressPercent }}%)</span>' +
            '</div>' +
            '<div class="pdfm-progress-track"><div class="pdfm-progress-fill" :style="{ width: progressPercent + \'%\' }"></div></div>' +
            '</div>' +

            '<div v-if="bannerMessage" style="padding:0 14px 10px;background:var(--pdfm-surface);">' +
            '<div class="pdfm-alert" :class="bannerMessage.type" style="justify-content:space-between;">' +
            '<span>{{ bannerMessage.text }}</span>' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm" @click="bannerMessage = null" v-html="icons.close"></button>' +
            '</div>' +
            '</div>' +

            /* ---------------- Filter Bar ---------------- */
            '<div class="pdfm-filterbar">' +
            '<label class="pdfm-group" style="cursor:pointer;">' +
            '<input type="checkbox" :checked="allFilteredSelected" :disabled="sending || !filteredItems.length" @change="toggleSelectAll" />' +
            '<span style="font-weight:600;">Select All</span>' +
            '</label>' +
            '<input class="pdfm-input" style="min-width:200px;flex:1;max-width:320px;" type="search" v-model="searchQuery" placeholder="Search recipient or email…" />' +
            '<div class="pdfm-pills">' +
            '<button type="button" class="pdfm-pill" :class="{ active: statusFilter === \'all\' }" @click="statusFilter = \'all\'">All ({{ stats.total }})</button>' +
            '<button type="button" class="pdfm-pill" :class="{ active: statusFilter === \'pending\' }" @click="statusFilter = \'pending\'">Pending ({{ stats.pending }})</button>' +
            '<button type="button" class="pdfm-pill" :class="{ active: statusFilter === \'sent\' }" @click="statusFilter = \'sent\'">Sent ({{ stats.sent }})</button>' +
            '<button type="button" class="pdfm-pill" :class="{ active: statusFilter === \'failed\' }" @click="statusFilter = \'failed\'">Failed ({{ stats.failed }})</button>' +
            '</div>' +
            '</div>' +

            /* ---------------- Recipients Table (clean, no raw GUID clutter) ---------------- */
            '<div class="pdfm-table-wrap">' +
            '<table class="pdfm-table" v-if="filteredItems.length">' +
            '<thead>' +
            '<tr>' +
            '<th style="width:34px;"></th>' +
            '<th style="min-width:210px;">Recipient</th>' +
            '<th style="min-width:250px;">Email(s)</th>' +
            '<th style="min-width:140px;">Status</th>' +
            '<th style="width:120px;text-align:right;">Actions</th>' +
            '</tr>' +
            '</thead>' +
            '<tbody>' +
            '<tr v-for="(item, rowIdx) in filteredItems" :key="item.guid">' +
            '<td><input type="checkbox" v-model="item.selected" :disabled="sending" /></td>' +
            '<td>' +
            '<div class="pdfm-label">{{ item.label || ("Recipient " + (rowIdx + 1)) }}</div>' +
            '<div class="pdfm-guid" v-if="showGuid">{{ item.guid }}</div>' +
            '<div class="pdfm-sub"><span>{{ fileCountLabel(item) }}</span></div>' +
            '</td>' +
            '<td>' +
            '<div class="pdfm-chips">' +
            '<span v-for="(email, idx) in item.emails" :key="email + idx" class="pdfm-chip" :class="{ invalid: !isValidEmail(email) }" :title="isValidEmail(email) ? email : \'Invalid email format\'">' +
            '<span>{{ email }}</span>' +
            '<button v-if="allowEditRecipients && !sending" type="button" @click="removeEmailFromItem(item, idx)" title="Remove email">&times;</button>' +
            '</span>' +
            '<input v-if="allowEditRecipients && !sending" class="pdfm-chip-input" type="text" v-model="newEmailDrafts[item.guid]" ' +
            '@keydown.enter.prevent="addEmailToItem(item)" @blur="addEmailToItem(item)" placeholder="+ Add email" />' +
            '<span v-if="!item.emails.length && !allowEditRecipients" class="pdfm-sub">No email configured</span>' +
            '</div>' +
            '</td>' +
            '<td>' +
            '<span class="pdfm-status" :class="item.status">' +
            '<span v-if="item.status === \'rendering\' || item.status === \'sending\'" v-html="icons.spin"></span>' +
            '<span>{{ item.status === "rendering" ? "Preparing…" : (item.status === "sending" ? "Sending…" : item.status.charAt(0).toUpperCase() + item.status.slice(1)) }}</span>' +
            '</span>' +
            '<div class="pdfm-sub" v-if="item.pageCount || item.pdfSize">{{ item.pageCount }}p &middot; {{ formatBytes(item.pdfSize) }}</div>' +
            '<div class="pdfm-err-text" v-if="item.error">{{ item.error }}</div>' +
            '</td>' +
            '<td style="text-align:right;white-space:nowrap;">' +
            '<div class="pdfm-group" style="justify-content:flex-end;">' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm pdfm-btn-icon" :disabled="sending" @click="previewGuid(item)" title="Preview PDF" v-html="icons.eye"></button>' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm pdfm-btn-icon" :disabled="sending" @click="downloadForItem(item)" title="Download PDF" v-html="icons.download"></button>' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm pdfm-btn-icon" :disabled="sending || !smtpConfigured || !item.emails.length" @click="sendOne(item)" title="Send now" v-html="icons.send"></button>' +
            '<button v-if="allowAddRecipients" type="button" class="pdfm-btn pdfm-btn-sm pdfm-btn-icon" :disabled="sending" @click="removeRecipientRow(item.guid)" title="Remove row" v-html="icons.trash"></button>' +
            '</div>' +
            '</td>' +
            '</tr>' +
            '</tbody>' +
            '</table>' +
            '<div v-else class="pdfm-empty">{{ loading ? "Loading recipients…" : "No matching recipients found." }}</div>' +
            '</div>' +

            /* ---------------- Optional Add Recipient Row (hidden by default) ---------------- */
            '<div class="pdfm-add-row" v-if="allowAddRecipients">' +
            '<input class="pdfm-input" style="flex:1;min-width:220px;" type="text" v-model="newRecipientGuid" :disabled="sending" placeholder="Record ID" />' +
            '<input class="pdfm-input" style="flex:1.4;min-width:220px;" type="text" v-model="newRecipientEmails" :disabled="sending" @keydown.enter.prevent="addRecipientRow" placeholder="Emails (comma-separated)" />' +
            '<button type="button" class="pdfm-btn" :disabled="sending || !newRecipientGuid.trim()" @click="addRecipientRow">' +
            '<span v-html="icons.plus"></span><span>Add</span>' +
            '</button>' +
            '</div>' +

            /* ---------------- Personalized PDF Preview Modal ---------------- */
            '<div class="pdfm-modal-backdrop" v-if="preview.open" @click.self="closePreview">' +
            '<div class="pdfm-modal" :class="{ bw: !graphicsColor }" :style="rootStyle">' +
            '<div class="pdfm-modal-head">' +
            '<div class="pdfm-group">' +
            '<span class="pdfm-title">{{ preview.label || "Document Preview" }}</span>' +
            '<span class="pdfm-badge" v-if="preview.pages.length">{{ preview.pages.length }} page{{ preview.pages.length > 1 ? "s" : "" }}</span>' +
            '<select v-if="preview.documents.length > 1" class="pdfm-select" style="padding:4px 6px;" :value="preview.activeDocIndex" @change="switchPreviewDoc($event.target.value)" title="Switch file">' +
            '<option v-for="(d, di) in preview.documents" :key="d.id || di" :value="di">{{ d.label || ("File " + (di + 1)) }} ({{ di + 1 }}/{{ preview.documents.length }})</option>' +
            '</select>' +
            '</div>' +
            '<div class="grow"></div>' +

            '<div class="pdfm-group" v-if="preview.pages.length > 1">' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm pdfm-btn-icon" :disabled="preview.currentPage <= 1" @click="previewGoTo(preview.currentPage - 2)" v-html="icons.chevL"></button>' +
            '<span style="min-width:46px;text-align:center;font-size:12px;">{{ preview.currentPage }} / {{ preview.pages.length }}</span>' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm pdfm-btn-icon" :disabled="preview.currentPage >= preview.pages.length" @click="previewGoTo(preview.currentPage)" v-html="icons.chevR"></button>' +
            '</div>' +

            '<div class="pdfm-group">' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm" :class="{ \'pdfm-btn-active\': preview.viewMode === \'single\' }" @click="preview.viewMode = \'single\'">Single</button>' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm" :class="{ \'pdfm-btn-active\': preview.viewMode === \'all\' }" @click="preview.viewMode = \'all\'">All</button>' +
            '</div>' +

            '<div class="pdfm-group">' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm pdfm-btn-icon" @click="previewZoomOut" v-html="icons.zoomOut"></button>' +
            '<span style="min-width:42px;text-align:center;font-size:12px;">{{ previewZoomLabel }}</span>' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm pdfm-btn-icon" @click="previewZoomIn" v-html="icons.zoomIn"></button>' +
            '<select class="pdfm-select" style="padding:4px 6px;" :value="preview.zoomMode === \'fit\' ? \'fit\' : String(preview.zoom)" @change="setPreviewZoom($event.target.value)">' +
            '<option value="fit">Fit</option><option value="0.5">50%</option><option value="0.75">75%</option>' +
            '<option value="1">100%</option><option value="1.25">125%</option><option value="1.5">150%</option>' +
            '</select>' +
            '</div>' +

            '<button type="button" class="pdfm-btn pdfm-btn-sm" :disabled="!preview.pages.length" @click="downloadForItem(preview.guid, preview.documents.length ? preview.activeDocIndex : undefined)">' +
            '<span v-html="icons.download"></span><span>Download PDF</span>' +
            '</button>' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm pdfm-btn-accent" :disabled="sending || !smtpConfigured || !preview.emails.length" @click="sendOne(preview.guid); closePreview();">' +
            '<span v-html="icons.send"></span><span>Send</span>' +
            '</button>' +
            '<button type="button" class="pdfm-btn pdfm-btn-sm pdfm-btn-icon" @click="closePreview" v-html="icons.close"></button>' +
            '</div>' +

            '<div class="pdfm-modal-meta">' +
            '<span v-if="showGuid"><strong>ID:</strong> {{ preview.guid }}</span>' +
            '<span><strong>To:</strong> {{ preview.emails.join(", ") || "None" }}</span>' +
            '<span><strong>Subject:</strong> {{ preview.subject }}</span>' +
            '<span><strong>Attachment:</strong> {{ preview.fileName }}</span>' +
            '</div>' +

            '<div class="pdfm-pages" ref="previewPagesEl">' +
            '<div v-if="preview.loading" class="pdfm-badge" style="padding:12px 18px;font-size:13px;"><span v-html="icons.spin"></span> Rendering PDF pages…</div>' +
            '<div v-else-if="preview.error" class="pdfm-alert error">{{ preview.error }}</div>' +
            '<template v-else-if="preview.viewMode === \'all\'">' +
            '<div v-for="(p, i) in preview.pages" :key="i" class="pdfm-scaler" :style="previewScalerStyle()">' +
            '<div class="pdfm-page" :style="{ transform: \'scale(\' + previewEffectiveZoom + \')\' }" v-html="p"></div>' +
            '<div class="pdfm-page-label">Page {{ i + 1 }} of {{ preview.pages.length }}</div>' +
            '</div>' +
            '</template>' +
            '<div v-else class="pdfm-scaler" :style="previewScalerStyle()">' +
            '<div class="pdfm-page" :style="{ transform: \'scale(\' + previewEffectiveZoom + \')\' }" v-html="preview.pages[preview.currentPage - 1] || \'\'"></div>' +
            '<div class="pdfm-page-label">Page {{ preview.currentPage }} of {{ preview.pages.length }}</div>' +
            '</div>' +
            '</div>' +
            '</div>' +
            '</div>' +

            '</div>',
    };

    window.PdfEmailSender = PdfEmailSender;
})();
