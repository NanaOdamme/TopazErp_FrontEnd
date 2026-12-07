(() => {
    'use strict';

    const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';
    const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    const ENDPOINTS = {
        receipts: '/Ar/GetPaymentReceipts',   // same route the payments page uses
        forEmail: '/Ar/GetPaymentsForEmail',
        header: '/Ap/GetReportHeader',        // AR — not /Ap
        send: '/Ar/SendPaymentEmail',
        testSmtp: '/Ar/TestPaymentEmailSmtp',
        payments: '/Ar/GetPayments',                 // for the dropdown on the emailer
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

    // Handles "10-Nov-2026" (your API's format) as well as ISO / dd-MM-yyyy.
    const isoDate = value => {
        if (value == null || value === '') return '';

        if (typeof value === 'string') {
            const raw = value.trim();
            if (!raw) return '';

            if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);

            const ms = /\/Date\((-?\d+)(?:[+-]\d+)?\)\//.exec(raw);
            if (ms) value = Number(ms[1]);
            else {
                const dMonY = /^(\d{1,2})[- ]([A-Za-z]{3,})[- ](\d{4})$/.exec(raw);
                if (dMonY) {
                    const month = MONTHS[dMonY[2].slice(0, 3).toLowerCase()];
                    if (month) return `${dMonY[3]}-${month}-${pad(dMonY[1])}`;
                }

                const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/.exec(raw);
                if (dmy) return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`;

                const ymd = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/.exec(raw);
                if (ymd) return `${ymd[1]}-${pad(ymd[2])}-${pad(ymd[3])}`;
            }
        }

        const date = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(date.getTime())) return '';

        const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
        return local.toISOString().slice(0, 10);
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

    // Case-tolerant accessor: works with PascalCase (ArPaymentReceipt) and camelCase.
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

    // ---- amount in words (fallback when the API sends null) ----------------
    const numberToWords = (n) => {
        const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
            'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
            'Seventeen', 'Eighteen', 'Nineteen'];
        const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
        const two = x => x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : '');
        const three = x => {
            const h = Math.floor(x / 100), r = x % 100;
            return (h ? ones[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? two(r) : '');
        };

        n = Math.floor(Math.abs(Number(n) || 0));
        if (n === 0) return 'Zero';

        const parts = [];
        if (Math.floor(n / 1e9)) parts.push(three(Math.floor(n / 1e9)) + ' Billion');
        if (Math.floor(n / 1e6) % 1000) parts.push(three(Math.floor(n / 1e6) % 1000) + ' Million');
        if (Math.floor(n / 1e3) % 1000) parts.push(three(Math.floor(n / 1e3) % 1000) + ' Thousand');
        if (n % 1000) parts.push(three(n % 1000));

        return parts.join(' ').trim();
    };

    const amountInWords = (amount, currencyName, currencyCode) => {
        const names = { 'GH\u20b5': 'Ghana Cedis', 'GHS': 'Ghana Cedis', '$': 'Dollars', '\u00a3': 'Pounds', '\u20ac': 'Euros' };
        const unit = currencyName || names[currencyCode] || '';
        return `${numberToWords(amount)}${unit ? ' ' + unit : ''} Only`;
    };

    // Unwraps {result: ...} / {items: [...]} / {data: ...} and throws a readable
    // error on { code, success:false, message } envelopes (instead of letting a
    // blank receipt or a deserialization error surface).
    const unwrap = raw => {
        let current = raw;
        for (let i = 0; i < 8 && current && !Array.isArray(current) && typeof current === 'object'; i++) {
            if (current.success === false || current.Success === false) {
                const err = current.error ?? current.Error;
                throw new Error(err?.message || err?.Message || current.message || 'The request failed.');
            }
            const code = current.code ?? current.Code;
            if (typeof code === 'number' && code !== 200) {
                throw new Error(current.message || current.Message || 'The request failed.');
            }
            if (current.result !== undefined || current.Result !== undefined) { current = current.result ?? current.Result; continue; }
            if (current.items !== undefined || current.Items !== undefined) { current = current.items ?? current.Items; continue; }
            // A receipt payload has receiptNo — never unwrap past it via `data`.
            if ((current.data !== undefined || current.Data !== undefined) && !get(current, 'receiptNo')) {
                current = current.data ?? current.Data; continue;
            }
            break;
        }
        return current;
    };

    const app = Vue.createApp({
        data() {
            return {
                emptyGuid: EMPTY_GUID,
                isLoading: false,
                isEmailLoading: true,
                activeTab: 'viewer', // 'viewer' | 'email'
                viewerColor: '#0EA5E9',

                paymentList: [],
                paymentId: '',
                receiptNo: '',
                batchNumber: '',

                reportPath: '',
                reportData: {},
                reportHeader: {},
                showReport: false,

                reportPathConfig: {
                    receiptReportPath: '/ReportTemplates/Ar/ar-payment-receipt.html',
                },

                hasCompanyProfileSmtp: false,
                groupByCustomer: true,
                rawEmailPayments: [],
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
            reportTitle() { return 'PAYMENT RECEIPT'; },

            customerRecipients() {
                if (!this.rawEmailPayments.length) return [];

                if (!this.groupByCustomer) {
                    return this.rawEmailPayments
                        .map(p => {
                            const guid = pickGuid(get(p, 'id'), get(p, 'paymentId'));
                            return {
                                guid,
                                label: get(p, 'customerName')
                                    ? `${value(p, 'batchNumber')} — ${value(p, 'customerName')}`
                                    : value(p, 'batchNumber'),
                                emails: get(p, 'customerEmail') || '',
                                fileName: `Payment_${value(p, 'batchNumber')}`,
                                _src: p,
                            };
                        })
                        .filter(r => {
                            if (r.guid) return true;
                            console.warn('[AR payments] Skipping payment with unusable GUID:', r._src);
                            return false;
                        })
                        .map(({ _src, ...rest }) => rest);
                }

                const byCustomer = new Map();

                this.rawEmailPayments.forEach(p => {
                    const customerGuid = pickGuid(get(p, 'customerId'));
                    if (!customerGuid) {
                        console.warn('[AR payments] Payment has no usable customerId; cannot group.', p);
                        return;
                    }

                    const key = customerGuid.toLowerCase();
                    if (!byCustomer.has(key)) {
                        byCustomer.set(key, {
                            guid: customerGuid,
                            label: get(p, 'customerName') || 'Customer',
                            emails: get(p, 'customerEmail') || '',
                            documents: [],
                        });
                    }

                    const docGuid = pickGuid(get(p, 'id'), get(p, 'paymentId'));
                    if (!docGuid) {
                        console.warn('[AR payments] Skipping document with unusable GUID:', p);
                        return;
                    }

                    byCustomer.get(key).documents.push({
                        id: docGuid,
                        label: value(p, 'batchNumber'),
                        fileName: `Payment_${value(p, 'batchNumber')}`,
                    });
                });

                return Array.from(byCustomer.values())
                    .filter(g => g.documents.length > 0)
                    .filter(g => {
                        if (g.emails) return true;
                        console.warn('[AR payments] Customer has no email address:', g.label);
                        return false;
                    })
                    .map(g => ({
                        ...g,
                        subject: g.documents.length > 1
                            ? `Payment Receipts (${g.documents.map(d => d.label).join(', ')}) - {{companyName}}`
                            : `Payment - {{batchNumber}} from {{companyName}}`,
                    }));
            },
        },

        methods: {
            async getReportHeader(title = 'PAYMENT RECEIPT') {
                try {
                    const response = await axios.get(`${ENDPOINTS.header}?title=${encodeURIComponent(title)}`);
                    const header = firstObject(unwrap(response.data));
                    this.reportHeader = header;
                    return header;
                } catch (error) {
                    console.warn('[AR payments] GetReportHeader failed; continuing without it.', error);
                    return this.reportHeader || {};
                }
            },

            // ------------------------------------------------------------------
            // The emailer may hand us either a PAYMENT id (single mode / a
            // document) or a CUSTOMER id (grouped mode). GetPaymentReceipts only
            // understands payment ids — passing a customer id is what produced
            //   { result: { code: 400, success: false, ... } }
            // and the downstream List<ArPaymentReceipt> deserialization error.
            // Resolve to a real payment id first, using the list we already have.
            // ------------------------------------------------------------------
            resolvePaymentGuid(guid) {
                const candidate = pickGuid(guid);
                if (!candidate) return '';

                const byPayment = this.rawEmailPayments.find(
                    p => String(get(p, 'id') ?? get(p, 'paymentId') ?? '').toLowerCase() === candidate.toLowerCase()
                );
                if (byPayment) return candidate;

                const byCustomer = this.rawEmailPayments.find(
                    p => String(get(p, 'customerId') ?? '').toLowerCase() === candidate.toLowerCase()
                );
                if (byCustomer) {
                    const paymentGuid = pickGuid(get(byCustomer, 'id'), get(byCustomer, 'paymentId'));
                    if (paymentGuid) {
                        console.warn(
                            '[AR payments] GUID looks like a customer id; using that customer\'s first payment:',
                            paymentGuid
                        );
                        return paymentGuid;
                    }
                }

                return candidate;   // let the API decide
            },

            // ArPaymentReceipt is FLAT. The API may return {result:{...}},
            // {result:[{...}]}, [{...}] or {...} — all normalise to one object.
            async buildReceiptData(raw) {
                const data = firstObject(unwrap(raw));
                if (!get(data, 'receiptNo') && !get(data, 'customerName')) return null;

                const header = firstObject(data.reportHeader ?? this.reportHeader);
                const needsBranding = !get(header, 'companyName') && !get(header, 'companyLogo');
                const branding = needsBranding ? await this.getReportHeader() : header;

                const amount = get(data, 'paidAmount') ?? get(data, 'amount');
                const currencyCode = value(data, 'currencyCode');
                const paymentDate = isoDate(get(data, 'paymentDate'));

                // Keys mirror toReceiptData() on the payments page so the same
                // ar-payment-receipt.html template renders unchanged.
                return {
                    // company branding
                    companyLogo: toLogoDataUri(value(branding, 'companyLogo')),
                    companyName: value(branding, 'companyName'),
                    primaryPhoneNo: value(branding, 'primaryPhoneNo'),
                    address: value(branding, 'address'),
                    email: value(branding, 'email'),
                    reportTitle: this.reportTitle,

                    // receipt
                    receiptNo: value(data, 'receiptNo') || '—',
                    CurrentDate: paymentDate,
                    paymentDate,
                    customerName: value(data, 'customerName'),
                    invoiceNo: value(data, 'invoiceNo'),
                    amountInWords: value(data, 'amountInWords')
                        || amountInWords(amount, value(data, 'currencyName'), currencyCode),
                    modeOfPayment: value(data, 'modeOfPayment'),
                    chequeNo: value(data, 'chequeNo') || '—',
                    bankName: value(data, 'bankName') || '—',
                    bankBranch: value(data, 'bankBranch') || '—',
                    currencyName: value(data, 'currencyName'),
                    currencyCode,
                    paidAmount: formatAmount(amount),

                    // used by {{customerName}} / {{...}} substitution in the email
                    customerEmail: get(data, 'customerEmail') ?? value(data, 'email'),
                };
            },

            async fetchReceipt(guid) {
                const paymentGuid = this.resolvePaymentGuid(guid);
                if (!paymentGuid) {
                    throw new Error('No valid payment GUID was supplied for this receipt.');
                }

                const response = await axios.get(
                    `${ENDPOINTS.receipts}?id=${encodeURIComponent(paymentGuid)}`
                );

                const receipt = await this.buildReceiptData(response.data);

                if (!receipt) {
                    throw new Error(`No payment receipt found for GUID ${paymentGuid}.`);
                }
                return receipt;
            },
            getPayments() {
                axios.get('/Ar/GetPayments/')
                    .then(response => {
                        this.paymentList = response.data.result
                            .filter(payment => payment.isCanceled === false)
                            .map(payment => ({
                                ...payment,
                                paymentId: payment.id,
                                displayText: `${payment.batchNumber}-${payment.customerName}`
                            }));

                        if (this.paymentList.length > 0) {
                            this.paymentId = this.paymentList[0].id;
                        }
                    })
                    .catch(err => {
                        console.error('Error loading payments:', err);
                        this.toastHandler('error', 'Unable to get payments.');
                    });
            },
          
            async loadPaymentsForEmail() {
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

                    // Backend returns this list as "payments" (not "invoices").
                    const payments = get(payload, 'payments') ?? get(payload, 'invoices') ?? [];
                    this.rawEmailPayments = Array.isArray(payments) ? payments : [];
                    
                    if (!this.rawEmailPayments.length) {
                        console.warn('[AR payments] GetPaymentsForEmail returned no payments. Payload:', payload);
                        this.toastHandler('warning', 'No payments are available for email dispatch.');
                    }
                } catch (error) {
                    console.error('[AR payments] GetPaymentsForEmail error:', error);
                    this.toastHandler('error', 'Unable to load payment email list.');
                } finally {
                    this.isEmailLoading = false;
                }
            },

            async getReportData() {
                if (this.isLoading) return;

                if (!this.paymentId || this.paymentId === this.emptyGuid) {
                    this.showReport = false;
                    this.toastHandler('warning', 'Please select a payment.');
                    return;
                }

                this.isLoading = true;
                this.showReport = false;
                this.reportData = {};

                try {
                    const receipt = await this.fetchReceipt(this.paymentId);

                    this.receiptNo = receipt.receiptNo;
                    this.reportPath = this.reportPathConfig.receiptReportPath;
                    this.reportData = receipt;
                    this.showReport = true;
                } catch (error) {
                    console.error('[AR payments] Report error:', error);
                    this.reportData = {};
                    this.showReport = false;
                    this.toastHandler(
                        'error',
                        error.response?.data?.error?.message || error.response?.data?.message
                        || error.message || 'Unable to get payment receipt.'
                    );
                } finally {
                    this.isLoading = false;
                }
            },

            // Called by <pdf-email-sender> for each payment GUID (grouped & single).
            // Resolves customer ids → payment ids, then reuses fetchReceipt().
            async loadPaymentDataForGuid(paymentGuid) {
                return await this.fetchReceipt(paymentGuid);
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
                    `Receipt dispatch complete: ${summary.sent} sent, ${summary.failed} failed.`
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
            await this.loadPaymentsForEmail();
            await this.getPayments();
            if (this.paymentId) await this.getReportData();
        },
    });

    app.use(WSelectPlugin);
    app.component('PdfViewer', PdfViewer);
    app.component('PdfEmailSender', PdfEmailSender);
    app.mount('#app');
})();
