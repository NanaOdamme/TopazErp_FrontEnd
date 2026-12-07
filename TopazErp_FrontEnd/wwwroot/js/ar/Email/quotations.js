// ============================================================================
//  AR — QUOTATION EMAIL DISPATCHER
//  /js/ar/Email/quotation-emails.js
//
//  Mirrors the working AR invoice emailer (email-invoices.js) but drives the
//  quotation report template /ReportTemplates/Ar/quotation-by-id.html.
//
//  Endpoints (all on the AR MVC controller):
//    GET  /Ar/GetQuotationsForEmail
//    GET  /Ar/GetQuotationDetails?id=      <- per-GUID data loader
//    GET  /Ar/GetReportHeader?title=       <- AR, NOT /Ap  ⚠️
//    POST /Ar/SendQuotationEmail
//    POST /Ar/TestQuotationEmailSmtp
// ============================================================================
(() => {
    'use strict';

    const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';
    const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    const ENDPOINTS = {
        quotations: '/Ar/GetQuotations',            // viewer dropdown
        details: '/Ar/GetQuotationDetails',         // single quotation (viewer + emailer)
        header: '/Ap/GetReportHeader',             
        forEmail: '/Ar/GetQuotationsForEmail',
        send: '/Ar/SendQuotationEmail',
        testSmtp: '/Ar/TestQuotationEmailSmtp',
    };

    const MONTHS = { jan:'01', feb:'02', mar:'03', apr:'04', may:'05', jun:'06',
        jul:'07', aug:'08', sep:'09', oct:'10', nov:'11', dec:'12' };
    const pad = v => String(v).padStart(2, '0');

    const pickGuid = (...candidates) => {
        for (const candidate of candidates) {
            const s = typeof candidate === 'string' ? candidate.trim() : '';
            if (GUID_RE.test(s) && s.toLowerCase() !== EMPTY_GUID) return s;
        }
        return '';
    };

    const isoDate = value => {
        if (value == null || value === '') return '';
        if (typeof value === 'string') {
            const raw = value.trim();
            if (!raw) return '';
            if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
            const mon = /^(\d{1,2})[/-]([A-Za-z]{3})[/-](\d{4})$/.exec(raw);
            if (mon && MONTHS[mon[2].toLowerCase()]) return `${mon[3]}-${MONTHS[mon[2].toLowerCase()]}-${pad(mon[1])}`;
            const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(raw);
            if (dmy) return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`;
            const ymd = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(raw);
            if (ymd) return `${ymd[1]}-${pad(ymd[2])}-${pad(ymd[3])}`;
            const net = /\/Date\((-?\d+)(?:[+-]\d+)?\)\//.exec(raw);
            if (net) value = Number(net[1]);
        }
        const date = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    };

    const toNumber = value => {
        if (typeof value === 'number') return Number.isFinite(value) ? value : null;
        if (typeof value !== 'string' || !value.trim()) return null;
        let text = value.trim().replace(/,/g, '');
        const negative = /^\(.*\)$/.test(text);
        if (negative) text = text.slice(1, -1).trim();
        if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
        const n = Number(text);
        return Number.isFinite(n) ? (negative ? -Math.abs(n) : n) : null;
    };

    const formatAmount = value => {
        const n = toNumber(value);
        if (n === null) return value == null ? '' : String(value);
        const text = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        return n < 0 ? `(${text})` : text;
    };

    const formatQuantity = value => {
        const n = toNumber(value);
        return n === null ? (value == null ? '' : String(value))
            : n.toLocaleString('en-US', { maximumFractionDigits: 6 });
    };

    // Tolerates both camelCase and PascalCase payloads.
    const get = (obj, name) => obj?.[name] ?? obj?.[name[0].toUpperCase() + name.slice(1)];
    const value = (obj, name) => get(obj, name) ?? '';
    const firstObject = obj => Array.isArray(obj) ? (obj[0] || {}) : (obj || {});

    const TRANSPARENT_PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

    const toLogoDataUri = logo => {
        if (!logo || typeof logo !== 'string') return TRANSPARENT_PIXEL;
        const trimmed = logo.trim();
        if (!trimmed) return TRANSPARENT_PIXEL;
        if (trimmed.startsWith('data:')) return trimmed;
        return `data:image/jpeg;base64,${trimmed}`;
    };

    // Unwraps { result: {...} } / { items: [...] } / { data: ... } envelopes.
    const unwrap = raw => {
        let current = raw;
        for (let i = 0; i < 8 && current && !Array.isArray(current) && typeof current === 'object'; i++) {
            if (current.success === false || current.Success === false) {
                const err = current.error ?? current.Error;
                throw new Error(err?.message || err?.Message || current.message || 'The report request failed.');
            }
            const code = current.code ?? current.Code;
            if (typeof code === 'number' && code !== 200) {
                throw new Error(current.message || current.Message || 'The report request failed.');
            }
            if (current.result !== undefined || current.Result !== undefined) { current = current.result ?? current.Result; continue; }
            if (current.items !== undefined || current.Items !== undefined) { current = current.items ?? current.Items; continue; }
            if ((current.data !== undefined || current.Data !== undefined)
                && !get(current, 'quotationNumber') && !get(current, 'details')) {
                current = current.data ?? current.Data; continue;
            }
            break;
        }
        return current;
    };
    const asList = raw => { const v = unwrap(raw); return Array.isArray(v) ? v : []; };

    const headerFields = header => ({
        companyLogo: toLogoDataUri(value(header, 'companyLogo')),
        companyName: value(header, 'companyName'),
        primaryPhoneNo: value(header, 'primaryPhoneNo'),
        address: value(header, 'address'),
        email: value(header, 'email'),
    });

    const app = Vue.createApp({
        data() {
            return {
                emptyGuid: EMPTY_GUID,
                isLoading: false,
                isEmailLoading: true,
                activeTab: 'viewer', // 'viewer' | 'email'
                viewerColor: '#0EA5E9',
                quotationList: [],
                quotationId: '',
                quotationNumber: '',
                reportPath: '',
                reportData: [],
                reportHeader: {},
                showReport: false,

                reportPathConfig: {
                    quotationReportPath: '/ReportTemplates/Ar/quotation-by-id.html',
                },

                hasCompanyProfileSmtp: false,
                groupByCustomer: true,
                rawEmailQuotations: [],
                smtp: {
                    primaryEmailAddress: '',
                    emailPassword: '',
                    mailHostName: '',
                    portNumber: 587,
                    isSSLEnabled: true,
                    senderName: '',
                },
            };
        },

        computed: {
            reportTitle() { return 'QUOTATION'; },

            customerRecipients() {
                if (!this.rawEmailQuotations.length) return [];

                if (!this.groupByCustomer) {
                    return this.rawEmailQuotations
                        .map(q => {
                            const guid = pickGuid(get(q, 'id'), get(q, 'quotationId'));
                            return {
                                guid,
                                label: get(q, 'customerName')
                                    ? `${value(q, 'quotationNumber')} — ${value(q, 'customerName')}`
                                    : value(q, 'quotationNumber'),
                                emails: get(q, 'customerEmail') || '',
                                fileName: `Quotation_${value(q, 'quotationNumber')}`,
                                _src: q,
                            };
                        })
                        .filter(r => {
                            if (r.guid) return true;
                            console.warn('[AR quotations] Skipping quotation with unusable GUID:', r._src);
                            return false;
                        })
                        .map(({ _src, ...rest }) => rest);
                }

                const byCustomer = new Map();

                this.rawEmailQuotations.forEach(q => {
                    const customerGuid = pickGuid(get(q, 'customerId'));
                    if (!customerGuid) {
                        console.warn('[AR quotations] Quotation has no usable customerId; cannot group.', q);
                        return;
                    }

                    const key = customerGuid.toLowerCase();
                    if (!byCustomer.has(key)) {
                        byCustomer.set(key, {
                            guid: customerGuid,
                            label: get(q, 'customerName') || 'Customer',
                            emails: get(q, 'customerEmail') || '',
                            documents: [],
                        });
                    }

                    const docGuid = pickGuid(get(q, 'id'), get(q, 'quotationId'));
                    if (!docGuid) {
                        console.warn('[AR quotations] Skipping document with unusable GUID:', q);
                        return;
                    }

                    byCustomer.get(key).documents.push({
                        id: docGuid,
                        label: value(q, 'quotationNumber'),
                        fileName: `Quotation_${value(q, 'quotationNumber')}`,
                    });
                });

                return Array.from(byCustomer.values())
                    .filter(g => g.documents.length > 0)
                    .filter(g => {
                        if (g.emails) return true;
                        console.warn('[AR quotations] Customer has no email address:', g.label);
                        return false;
                    })
                    .map(g => ({
                        ...g,
                        subject: g.documents.length > 1
                            ? `Quotations Dispatch (${g.documents.map(d => d.label).join(', ')}) - {{companyName}}`
                            : `Quotation {{quotationNumber}} - {{companyName}}`,
                    }));
            },
        },

        methods: {
            async getReportHeader(title = 'QUOTATION') {
                try {
                    const response = await axios.get(`${ENDPOINTS.header}?title=${encodeURIComponent(title)}`);
                    const header = firstObject(unwrap(response.data));
                    this.reportHeader = header;
                    return header;
                } catch (error) {
                    console.warn('[AR quotations] GetReportHeader failed; continuing without it.', error);
                    return this.reportHeader || {};
                }
            },

            // Shape the quotation payload into [headerRow, ...detailRows]
            // — the convention both PdfViewer and PdfEmailSender expect.
            async buildReportArray(raw) {
                const data = firstObject(unwrap(raw));

                const details = get(data, 'details');
                if (!get(data, 'quotationNumber') && !Array.isArray(details)) return null;

                let header = firstObject(get(data, 'reportHeader'));
                if (!get(header, 'companyName') && !get(header, 'companyLogo')) {
                    header = await this.getReportHeader();
                }

                const customer = firstObject(get(data, 'customerInfo'));
                const rows = (Array.isArray(details) ? details : []).map((r, i) => ({
                    index: Number(get(r, 'index')) > 0 ? get(r, 'index') : i + 1,
                    rowNumber: i + 1,
                    rowClass: 'data-row',
                    description: value(r, 'description'),
                    referenceNumber: value(r, 'referenceNumber'),
                    quantity: formatQuantity(get(r, 'quantity')),
                    unitPrice: formatAmount(get(r, 'unitPrice')),
                    amountBeforeDiscount: formatAmount(get(r, 'amountBeforeDiscount')),
                    amount: formatAmount(get(r, 'amount')),
                    subTotal: formatAmount(get(r, 'subTotal')),
                }));

                const headerRow = {
                    ...headerFields(header),
                    reportTitle: this.reportTitle,
                    CurrentDate: isoDate(new Date()),

                    quotationNumber: value(data, 'quotationNumber'),
                    quotationDate: isoDate(get(data, 'quotationDate')),
                    referenceNumber: value(data, 'referenceNumber'),
                    currencyName: value(data, 'currencyName'),
                    totalAmount: formatAmount(get(data, 'totalAmount')),
                    totalBeforeDiscount: formatAmount(get(data, 'totalBeforeDiscount')),
                    totalDiscount: formatAmount(get(data, 'totalDiscount')),
                    vatAmount: formatAmount(get(data, 'vatAmount')),
                    amountInWords: value(data, 'amountInWords'),
                    notes: value(data, 'notes'),

                    // `customer` fallback keeps {{customerName}} in the email body
                    // resolvable even when CustomerInfo is absent from the payload.
                    customerName: value(customer, 'customerName') || value(data, 'customerName'),
                    customerAddress: value(customer, 'customerAddress'),
                    accountNumber: value(customer, 'accountNumber') || '—',
                    vatNumber: value(customer, 'vatNumber') || '—',
                    contactPerson: value(customer, 'contactPerson'),
                    customerPhoneNo: value(customer, 'customerPhoneNo'),
                    customerEmail: get(customer, 'customerEmail') ?? value(customer, 'email'),
                };

                // smtpCredentials is deliberately never copied into report data.
                return [headerRow, ...rows];
            },

            async getQuotations() {
                try {
                    const response = await axios.get(ENDPOINTS.quotations);
                    const rows = asList(response.data);

                    this.quotationList = rows.map(item => ({
                        id: get(item, 'id') ?? get(item, 'quotationId') ?? '',
                        quotationNumber: value(item, 'quotationNumber'),
                    }));

                    if (this.quotationList.length && !this.quotationId) {
                        this.quotationId = this.quotationList[0].id;
                        this.quotationNumber = this.quotationList[0].quotationNumber;
                    }
                } catch (error) {
                    console.error('[AR quotations] GetQuotations error:', error);
                    this.quotationList = [];
                    this.toastHandler('error', 'Unable to load quotations.');
                }
            },

            async loadQuotationsForEmail() {
                this.isEmailLoading = true;
                try {
                    const response = await axios.get(ENDPOINTS.forEmail);
                    const payload = firstObject(unwrap(response.data));

                    this.hasCompanyProfileSmtp = Boolean(get(payload, 'hasCompanyProfileSmtp'));

                    const profile = get(payload, 'smtpProfile');
                    if (profile) {
                        this.smtp = {
                            primaryEmailAddress: value(profile, 'primaryEmailAddress'),
                            emailPassword: '',
                            mailHostName: value(profile, 'mailHostName'),
                            portNumber: get(profile, 'portNumber') ?? 587,
                            isSSLEnabled: get(profile, 'isSSLEnabled') ?? true,
                            senderName: value(profile, 'senderName'),
                        };
                    }

                    // Backend returns the list as "quotations" (not "invoices").
                    const quotations = get(payload, 'quotations') ?? get(payload, 'invoices') ?? [];
                    this.rawEmailQuotations = Array.isArray(quotations) ? quotations : [];

                    if (!this.rawEmailQuotations.length) {
                        console.warn('[AR quotations] GetQuotationsForEmail returned no quotations. Payload:', payload);
                        this.toastHandler('warning', 'No quotations are available for email dispatch.');
                    }
                } catch (error) {
                    console.error('[AR quotations] GetQuotationsForEmail error:', error);
                    this.toastHandler('error', 'Unable to load quotation email list.');
                } finally {
                    this.isEmailLoading = false;
                }
            },

            async getReportData() {
                if (this.isLoading) return;

                if (!this.quotationId || this.quotationId === this.emptyGuid) {
                    this.showReport = false;
                    this.toastHandler('warning', 'Please select a quotation.');
                    return;
                }

                this.isLoading = true;
                this.showReport = false;
                this.reportData = [];

                try {
                    const url = `${ENDPOINTS.details}?id=${encodeURIComponent(this.quotationId)}`;
                    const response = await axios.get(url);
                    const reportData = await this.buildReportArray(response.data);

                    if (!reportData) {
                        this.toastHandler('warning', 'No quotation details were returned.');
                        return;
                    }

                    this.quotationNumber = reportData[0].quotationNumber;
                    this.reportPath = this.reportPathConfig.quotationReportPath;
                    this.reportData = reportData;
                    this.showReport = true;
                } catch (error) {
                    console.error('[AR quotations] Report error:', error);
                    this.reportData = [];
                    this.showReport = false;
                    this.toastHandler(
                        'error',
                        error.response?.data?.error?.message || error.response?.data?.message
                        || error.message || 'Unable to get quotation report.'
                    );
                } finally {
                    this.isLoading = false;
                }
            },

            // Called by <pdf-email-sender> for each quotation GUID (grouped & single).
            async loadQuotationDataForGuid(quotationGuid) {
                const url = `${ENDPOINTS.details}?id=${encodeURIComponent(quotationGuid)}`;
                const response = await axios.get(url);
                const reportData = await this.buildReportArray(response.data);

                if (!reportData) {
                    throw new Error(`No quotation details found for GUID ${quotationGuid}.`);
                }
                return reportData;
            },

            onEmailSent(ev) {
                this.toastHandler('success', `Sent ${ev.fileName} to ${ev.emails.join(', ')}`);
            },
            onEmailError(ev) {
                this.toastHandler('error', `Failed (${ev.guid}): ${ev.error}`);
            },
            onBatchComplete(summary) {
                this.toastHandler(
                    summary.failed ? 'warning' : 'success',
                    `Quotation dispatch complete: ${summary.sent} sent, ${summary.failed} failed.`
                );
            },

            toastHandler(type, message = 'An unexpected error occurred.') {
                if (typeof Swal === 'undefined') { console.log(message); return; }
                Swal.fire({
                    toast: true, position: 'top-end',
                    icon: type === 'error' ? 'error' : type === 'warning' ? 'warning' : 'success',
                    title: message, showConfirmButton: false, timer: 4000, timerProgressBar: true,
                });
            },
        },

        async mounted() {
            await Promise.all([this.getQuotations(), this.loadQuotationsForEmail()]);
            if (this.quotationId) await this.getReportData();
        },
    });

    app.use(WSelectPlugin);
    app.component('PdfViewer', PdfViewer);
    app.component('PdfEmailSender', PdfEmailSender);
    app.mount('#app');
})();
