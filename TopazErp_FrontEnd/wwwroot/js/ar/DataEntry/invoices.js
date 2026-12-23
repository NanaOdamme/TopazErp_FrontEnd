(() => {
    'use strict';

    const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';

    const ENDPOINTS = {
        invoices: '/Ar/GetInvoices',
        customers: '/SharedResource/GetCustomers',
        currencies: '/SharedResource/GetCurrencies',
        organizationalUnits: '/SharedResource/GetCostCenters/',
        accounts: '/Ap/InitJournalEntry',
        taxLevies: '/SharedResource/GetTaxLevies'
    };

    const roundMoney = (value) => Math.round((Number.isFinite(Number(value)) ? Number(value) : 0) * 100) / 100;
    const toNumber = (value, fallback = 0) => {
        if (value === '' || value === null || value === undefined) return fallback;
        const number = Number(value);
        return Number.isFinite(number) ? number : fallback;
    };
    const asBoolean = (value) => value === true || value === 1 || value === '1' || String(value).toLowerCase() === 'true';
    const isoDate = (date) => {
        if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date)) return date.slice(0, 10);
        const d = date instanceof Date ? date : new Date(date);
        if (Number.isNaN(d.getTime())) return '';
        const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
        return local.toISOString().slice(0, 10);
    };
    const addDays = (dateString, days) => {
        const d = new Date(`${dateString}T12:00:00`);
        d.setDate(d.getDate() + days);
        return isoDate(d);
    };
    const asList = (result) => (Array.isArray(result) ? result : (result && Array.isArray(result.items) ? result.items : []));

    // Normalizes .NET PascalCase -> camelCase once, so Id/InvoiceNumber still works
    const toCamel = s => s.charAt(0).toLowerCase() + s.slice(1);
    const normalizeKeys = obj => {
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
        if (obj.id || obj.Id) { /* has id already */ }
        const out = {};
        for (const [k, v] of Object.entries(obj)) out[toCamel(k)] = v;
        return out;
    };

    // FIX #1: recursive PascalCase normalizer for NESTED objects (details,
    // invoiceTaxLevies, ...).
    const deepNormalize = (value, depth = 0) => {
        if (!value || typeof value !== 'object' || depth > 6) return value;
        if (Array.isArray(value)) return value.map(v => deepNormalize(v, depth + 1));
        const out = {};
        for (const [k, v] of Object.entries(value)) out[toCamel(k)] = deepNormalize(v, depth + 1);
        return out;
    };

    // Generic unwrapper - handles all your endpoint shapes
    const unwrapList = (raw, preferredKey) => {
        if (!raw) return [];
        if (Array.isArray(raw)) return raw;
        // ABP wrapper: { result: [...] } or { result: { items: [...] } }
        if (raw.result !== undefined) return unwrapList(raw.result, preferredKey);
        if (raw.data !== undefined && !Array.isArray(raw) && typeof raw.data === 'object' && !Array.isArray(raw.data)) {
            // avoid infinite if raw.data is array already handled
        }
        if (preferredKey && Array.isArray(raw[preferredKey])) return raw[preferredKey];
        if (Array.isArray(raw.items)) return raw.items;
        if (Array.isArray(raw.result)) return raw.result;
        // InitJournalEntry: { accounts: [...] }
        if (Array.isArray(raw.accounts)) return raw.accounts;
        // fallback: first array property in object
        if (typeof raw === 'object') {
            const firstArr = Object.values(raw).find(v => Array.isArray(v));
            if (firstArr) return firstArr;
        }
        return asList(raw);
    };

    // FIX #2: helpers used to recognise a persisted tax line, whatever shape the API returns.
    const isBlankGuid = (value) => {
        const s = String(value ?? '').trim();
        return !s || s === EMPTY_GUID || /^0{8}-0{4}-0{4}-0{4}-0{12}$/.test(s);
    };
    // "NHIL", "NHIL 2.5%", "nhil (2.5)" -> "nhil"  |  "GETFund" -> "getfund"
    const taxNameKey = (value) => String(value ?? '').toLowerCase().replace(/[^a-z]/g, '');
    // FIX #7: the API deserializes detail ids as System.Guid, so anything that is not a
    // real GUID ("det-...", "tax-...", "d1", "") makes the whole POST fail.
    const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const isGuid = (value) => typeof value === 'string' && GUID_PATTERN.test(value.trim());

    // ---- invoice number formatting (shared by the wand + the save fallback) ----
    const INVOICE_NUMBER_PREFIX = 'INV';
    const INVOICE_NUMBER_PAD = 3;
    // "INV-2026-014" -> { prefix: 'INV-2026-', sequence: 14 }
    const parseInvoiceNumber = (value) => {
        const match = String(value ?? '').trim().match(/^(.*?)(\d+)$/);
        if (!match) return null;
        return { prefix: match[1], sequence: Number(match[2]), digits: match[2].length };
    };

    const today = isoDate(new Date());

    /**
     * A credit limit of 0 (or blank/null) means "no limit". Only a positive
     * number is enforced, so existing customers with 0 keep working.
     */
    const hasCreditLimit = (value) => {
        if (value === null || value === undefined || value === '') return false;
        const n = Number(value);
        return Number.isFinite(n) && n > 0;
    };

    const normalizeLimit = (value) => (hasCreditLimit(value) ? roundMoney(value) : 0);

    const app = Vue.createApp({
        mixins: [ArInvoicePrint],
        data() {
            return {
                emptyGuid: EMPTY_GUID,
                theme: '#0EA5E9',
                theme1: '#545454',

                // 'list' = invoice table view, 'form' = invoice editor (hide/show, no scrolling)
                viewMode: 'list',

                tenantId: null,
                accounts: [],
                customers: [],
                currencies: [],
                organizationalUnits: [],
                taxCatalog: [],
                taxLevyList: [],
                // Every invoice the API returned, INCLUDING cancelled ones - only used
                // to work out the next invoice number.
                rawInvoiceList: [],
                invoiceList: [],
                detailsList: [],
                isLoading: false,
                invoiceId: '',
                invoiceNumber: '',
                batchNumber: '',
                customerId: '',
                customerName: '',
                accountNumber: '',
                address: '',
                invoiceDate: today,
                projectedPayDate: addDays(today, 30),
                purchaseOrderNumber: '',
                voucherNumber: '',
                referenceNumber: '',
                description: '',
                currencyId: '',
                currencyName: '',
                currencyCode: '',
                minorName: '',
                buyRate: 1,
                sellRate: 1,
                isMultiCurrency: false,
                isVatWithheld: false,
                ouId: '',
                ouName: '',
                accountId: EMPTY_GUID,
                accountName: '',
                vatRate: 15,
                vatAmount: 0,
                isVatInclusive: false,
                computedTaxLevies: [],
                totalInvoiceAmount: 0,
                amount: 0,
                paidAmount: 0,
                invoiceBalance: 0,
                withHeldAmount: 0,
                status: 'Draft',
                isApproved: false,
                isPosted: false,
                isCanceled: false,
                isEditing: false,
                formMessage: '',
                formMessageType: 'info',
                isOu: false,
                vatGl: '',
                nhilGl: '',
                getflGl: '',
                cstGl: '',
                defaultGlSetup: null,
                creditAccountId: EMPTY_GUID,
                taxRowIdMap: {},
                isShimmerLoading: false,

                // ---- credit limit -------------------------------------------
                // Captured when the customer is picked. Drives the warning and
                // the hard block in saveInvoice().
                creditLimitInfo: null,
                // True once we have warned about this customer, so editing a row
                // does not fire a toast on every keystroke.
                creditLimitWarned: false

            };
        },
        computed: {
            detailColumns() {
                return [
                    { key: 'id', label: 'ID', type: 'text', hidden: true, editable: false },
                    { key: 'invoiceId', label: 'Invoice ID', type: 'text', hidden: true, editable: false },
                    { key: 'taxId', label: 'Tax ID', type: 'text', hidden: true, editable: false },
                    { key: 'isTax', label: 'Tax row', type: 'boolean', hidden: true, editable: false },
                    { key: 'referenceNo', label: 'Ref No.', type: 'text', searchable: true, width: 150 },
                    { key: 'description', label: 'Description', type: 'text', required: true, searchable: true, width: 220 },
                    { key: 'creditAccountId', label: 'Credit G/L Account', type: 'select', options: this.accounts, display: 'accountIdentifier', value: 'id', width: 220, defaultValue: this.creditAccountId },
                    { key: 'quantity', label: 'Quantity', type: 'number', required: true, defaultValue: 1, min: 0, decimals: 2, width: 110 },
                    { key: 'unitPrice', label: 'Unit Price', type: 'number', required: true, defaultValue: 0, min: 0, decimals: 2, width: 130 },
                    { key: 'discountAsPercentage', label: 'Disc. as %?', type: 'boolean', defaultValue: false, width: 120 },
                    { key: 'discount', label: 'Discount', type: 'number', defaultValue: 0, min: 0, decimals: 2, width: 120 },
                    { key: 'amount', label: 'Disc. Amt.', type: 'number', decimals: 2, editable: false, width: 125 },
                    { key: 'subTotal', label: 'Sub Total', type: 'number', decimals: 2, editable: false, width: 130 }
                ];
            },
            invoiceColumns() {
                return [
                    { key: 'id', label: 'ID', type: 'text', hidden: true, editable: false },
                    { key: 'invoiceNumber', label: 'Invoice #', type: 'text', width: 150, required: true, searchable: true },
                    { key: 'batchNumber', label: 'Batch #', type: 'text', width: 125, searchable: true },
                    { key: 'customerId', label: 'Customer', type: 'select', options: this.customers, value: 'id', display: 'name', width: 280, required: true, searchable: true },
                    { key: 'invoiceDate', label: 'Invoice Date', type: 'date', width: 130, searchable: true },
                    { key: 'projectedPayDate', label: 'Projected Pay Date', type: 'date', width: 160, searchable: true },
                    { key: 'currencyId', label: 'Currency', type: 'select', options: this.currencies, value: 'id', display: 'currencyName', width: 180, searchable: true },
                    { key: 'buyRate', label: 'Buy Rate', type: 'number', width: 110, decimals: 4 },
                    { key: 'totalInvoiceAmount', label: 'Invoice Total', type: 'number', width: 145, decimals: 2, agg: 'sum' },
                    { key: 'balance', label: 'Balance', type: 'number', width: 130, decimals: 2 },
                    { key: 'isApproved', label: 'Approved', type: 'boolean', width: 105 },
                    { key: 'isPosted', label: 'Posted', type: 'boolean', width: 100, disabled: true },
                ];
            },
            invoiceDetailChild() {
                return { key: 'details', title: 'Invoice Details', columns: this.detailColumns };
            },
            // true once the wand has put a number in the field
            hasGeneratedInvoiceNumber() {
                return !!String(this.invoiceNumber || '').trim();
            }
        },
        watch: {
            vatRate() { this.recalculateInvoice(); },
            isVatInclusive(value) {
                // FIX #3: never wipe the applied flags while an existing invoice is being
                // edited - the saved flags are re-derived in loadInvoice().
                if (value && !this.isEditing) this.taxLevyList = this.taxLevyList.map((tax) => ({ ...tax, isApplied: false }));
                this.recalculateInvoice();
            },
            invoiceDate(value) {
                // The number embeds the year, so a generated number is re-suggested when
                // the invoice date moves to another year. Manual/edit-mode values and
                // batch numbers are never touched.
                if (this.isEditing || !value) return;
                const parsed = parseInvoiceNumber(this.invoiceNumber);
                if (!parsed || !String(this.invoiceNumber).startsWith(`${INVOICE_NUMBER_PREFIX}-`)) return;
                const year = String(value).slice(0, 4);
                if (parsed.prefix !== `${INVOICE_NUMBER_PREFIX}-${year}-`) {
                    this.invoiceNumber = this.peekInvoiceNumber();
                }
            }
        },
        methods: {
            uuid() {
                return ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c =>
                    (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)
                );
            },
            getTaxGlByName(name) {
                if (!name) return '';
                const n = String(name).trim().toLowerCase();
                if (n === 'vat') return this.vatGl || this.defaultGlSetup?.vatPaidAccountId || '';
                if (n === 'nhil') return this.nhilGl || this.defaultGlSetup?.nhilPaidAccountId || '';
                if (n === 'getfl') return this.getflGl || this.defaultGlSetup?.getflPaidAccountId || '';
                if (n === 'cst') return this.cstGl || this.defaultGlSetup?.cstPaidAccountId || this.defaultGlSetup?.vatPaidAccountId || '';
                return '';
            },
            applyTaxGlMapping() {
                if (!this.taxCatalog.length) return;
                let changed = false;
                this.taxCatalog = this.taxCatalog.map(tax => {
                    const gl = this.getTaxGlByName(tax.name);
                    if (gl && tax.accountId !== gl) { changed = true; return { ...tax, accountId: gl }; }
                    return tax;
                });
                if (changed) {
                    const appliedIds = new Set(this.taxLevyList.filter(t => t.isApplied).map(t => String(t.id)));
                    this.taxLevyList = this.taxCatalog.map(tax => ({
                        ...tax,
                        isApplied: appliedIds.has(String(tax.id))
                    }));
                    // if any levy is currently applied, recalc to fix creditAccountId on tax rows
                    if (appliedIds.size) this.recalculateInvoice();
                }
            },
            async getDefaultGlSetup() {
                try {
                    const response = await axios.get('/Ap/GetDefaultGlSetup');
                    // ABP wraps the payload in { result: ... }; fall back to the raw body.
                    const d = (response.data && response.data.result) || response.data || {};
                    this.defaultGlSetup = d;
                    this.vatGl = d.vatReceivedAccountId || '';
                    this.nhilGl = d.nhilReceivedAccountId || '';
                    this.getflGl = d.getflReceivedAccountId || '';
                    this.cstGl = d.cstReceivedAccountId || d.vatReceivedAccountId || '';

                    // liability default (don't overwrite if user already picked)
                    if (!this.accountId || this.accountId === EMPTY_GUID) {
                        this.accountId = d.accountsReceivableAccountId || EMPTY_GUID;
                    }
                    this.creditAccountId = d.accountsReceivableAccountId || EMPTY_GUID;

                    this.applyTaxGlMapping();
                    return d;
                } catch (err) {
                    console.log(err);
                    this.toastHandler('error', 'Unable to get default GL numbers.');
                    return null;
                }
            },
            getBusinessProfile() {
                axios.get('/SharedResource/GetBusinessProfile').then(response => {
                    if (response.data) {
                        // FIX #3b: don't let a late profile response overwrite the values of
                        // the invoice the user already opened for editing.
                        if (!this.isEditing) this.isVatInclusive = response.data.isTaxLeviesInclusive;
                        this.isOu = response.data.enforceOu;
                    }
                }).catch(err => {
                    console.log(err);
                });
            },

            // ================================================================
            // VIEW SWITCHING (hide/show instead of scrolling)
            // ================================================================
            showForm() {
                this.viewMode = 'form';
            },

            showList() {
                this.viewMode = 'list';
            },

            backToList() {
                // Discard the current editor contents, then show the list.
                this.createNewInvoice();
                this.showList();
            },

            setMessage(message, type = 'info') {
                this.formMessage = message;
                this.formMessageType = type;
            },
            toastHandler(type, message = 'An unexpected error occurred.') {
                if (typeof Swal === 'undefined') {
                    console.log(message);
                    return;
                }
                Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: type === 'error' ? 'error' : type === 'warning' ? 'warning' : 'success',
                    title: message,
                    showConfirmButton: false,
                    timer: 4000,
                    timerProgressBar: true
                });
            },
            formatMoney(value) {
                return new Intl.NumberFormat('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(toNumber(value));
            },

            // ---------- API loading - FIXED ----------
            async fetchList(url, label, preferredKey = null) {
                try {
                    const response = await axios.get(url);
                    // Handle: raw array, {result: [...]}, {accounts:[...]}, {items:[...]}
                    const list = unwrapList(response.data, preferredKey);
                    // FIX #1: deep-normalize so nested details / invoiceTaxLevies
                    // rows also come back as camelCase.
                    return list.map(item => deepNormalize((item && item.Id && !item.id) ? normalizeKeys(item) : item));
                } catch (error) {
                    this.toastHandler('error', `Failed to load ${label}.`);
                    return [];
                }
            },
            async getArInvoices() {
                const invoiceList = await this.fetchList(ENDPOINTS.invoices, 'AR invoices');
                // Keep the untouched payload: cancelled invoices still own their number.
                this.rawInvoiceList = invoiceList;
                this.invoiceList = invoiceList.filter(i => !i.isCanceled);
                return this.invoiceList;
            },
            async loadLookups() {
                const [rawAccounts, rawCustomers, rawCurrencies, rawUnits, rawTaxes] = await Promise.all([
                    this.fetchList(ENDPOINTS.accounts, 'accounts', 'accounts'),
                    this.fetchList(ENDPOINTS.customers, 'customers'),
                    this.fetchList(ENDPOINTS.currencies, 'currencies'),
                    this.fetchList(ENDPOINTS.organizationalUnits, 'organizational units'),
                    this.fetchList(ENDPOINTS.taxLevies, 'tax levies')
                ]);

                // Accounts
                this.accounts = rawAccounts.map(a => ({
                    ...a,
                    accountIdentifier: a.accountIdentifier || `${a.accountNo ?? ''} - ${a.accountName ?? a.name ?? ''}`.trim().replace(/^ - /, ''),
                    name: a.accountName || a.name,
                    accountName: a.accountName || a.name
                }));

                this.customers = rawCustomers.map(s => ({
                    ...s,
                    name: (s.name || '').trim()
                }));

                // Currencies
                this.currencies = rawCurrencies.map(c => ({
                    ...c,
                    currencyName: c.currencyName,
                    currencyCode: c.currencyCode,
                    buyRate: toNumber(c.buyRate, 1),
                    sellRate: toNumber(c.sellRate, 1)
                }));

                const defaultCurrency = this.currencies.find(c => c.isDefault);
                this.currencyId = defaultCurrency.id;

                // ---- OU HIERARCHY: Parent / Child ----
                // e.g. ACAD -> ACAD / CES, ACAD / CES / Lab
                const byId = new Map(rawUnits.map(u => [String(u.id), u]));

                const getPath = (unit, visited = new Set()) => {
                    const names = [];
                    let cur = unit;
                    let depth = 0;
                    while (cur && depth < 20) { // 20 = circular protection
                        names.unshift(cur.name);
                        const pid = cur.parentId ? String(cur.parentId) : '';
                        if (!pid || pid === EMPTY_GUID || !byId.has(pid) || visited.has(pid)) break;
                        visited.add(pid);
                        cur = byId.get(pid);
                        depth++;
                    }
                    return names.join(' / ');
                };

                this.organizationalUnits = rawUnits
                    .map(u => {
                        const path = getPath(u);
                        return {
                            ...u,
                            originalName: u.name,
                            name: path,
                            displayName: path,
                            hierarchy: path
                        };
                    })
                    .sort((a, b) => a.name.localeCompare(b.name));

                this.taxCatalog = rawTaxes.map((tax) => ({
                    ...tax,
                    type: String(tax.type || '').toLowerCase() === 'vat' || String(tax.name || '').toLowerCase() === 'vat' ? 'vat' : 'others',
                    rate: toNumber(tax.rate, 1),
                    accountId: this.getTaxGlByName(tax.name) || tax.accountId || '', // <-- key fix
                    isActive: tax.isActive !== false
                }));

                this.taxLevyList = this.freshTaxLevies();
                if (!this.isEditing) this.applyNewInvoiceDefaults();
            },
            freshTaxLevies() {
                return this.taxCatalog.map((tax) => ({ ...tax, isApplied: false }));
            },
            applyNewInvoiceDefaults() {
                const currency = this.currencies.find(c => c.isDefault) || this.currencies[0];
                if (currency) {
                    this.currencyId = currency.id;
                    this.currencyName = currency.currencyName;
                    this.currencyCode = currency.currencyCode;
                    this.minorName = currency.minorName;
                    this.buyRate = toNumber(currency.buyRate, 1);
                    this.sellRate = toNumber(currency.sellRate, 1);
                }

                this.ouId = EMPTY_GUID;
                this.ouName = '';
                this.accountId = EMPTY_GUID;
                this.accountName = '';
            },

            onCustomerChange() {
                const customer = this.customers.find((item) => item.id === this.customerId);
                this.customerName = customer ? customer.name : '';
                this.accountNumber = customer ? customer.accountNumber || '' : '';

                // Reset the warning latch whenever the customer changes.
                this.creditLimitWarned = false;
                this.creditLimitInfo = customer ? this.buildCreditLimitInfo(customer) : null;

                if (this.creditLimitInfo) {
                    this.$nextTick(() => this.notifyIfOverLimit());
                }
            },

            // ================================================================
            // CREDIT LIMIT
            // ================================================================
            /**
             * Builds the snapshot the UI and saveInvoice() work from:
             *   limit        - the customer's credit limit (0 = unlimited)
             *   newInvoice   - this invoice's total, derived AFTER any existing
             *                  invoice value is excluded from `used`
             *   used         - what the customer already owes WITHOUT this invoice
             *   exposure     - used + newInvoice  (the number compared to limit)
             * An edited invoice is counted once: its previous amount is subtracted
             * from `used` before the new total is compared.
             */
            buildCreditLimitInfo(customer) {
                const limit = normalizeLimit(customer && customer.creditLimit);
                if (!limit) return null;

                const excludedId = this.isEditing ? String(this.invoiceId || '') : '';

                const used = (Array.isArray(this.invoiceList) ? this.invoiceList : [])
                    // Only invoices belonging to the selected customer.
                    .filter((inv) => inv && String(inv.customerId) === String(customer.id))
                    // Exclude the invoice currently being edited.
                    .filter((inv) => String(inv.id) !== excludedId)
                    // Cancelled invoices do not consume the limit.
                    .filter((inv) => !asBoolean(inv.isCanceled))
                    .reduce((sum, inv) => sum + toNumber(inv.balance), 0);

                const newInvoice = roundMoney(this.totalInvoiceAmount);
                const exposure = roundMoney(used + newInvoice);

                return {
                    customerId: customer.id,
                    name: customer.name || '',
                    limit,
                    used: roundMoney(used),
                    newInvoice,
                    exposure,
                    remaining: roundMoney(limit - exposure),
                    isOver: roundMoney(exposure - limit) > 0
                };
            },

            refreshCreditLimitInfo() {
                if (!this.creditLimitInfo) return null;

                const customer = this.customers.find((item) => String(item.id) === String(this.creditLimitInfo.customerId));
                if (!customer) return this.creditLimitInfo;

                this.creditLimitInfo = this.buildCreditLimitInfo(customer);
                return this.creditLimitInfo;
            },

            /** Toast ONCE per customer selection, not on every recalculation. */
            notifyIfOverLimit() {
                const info = this.creditLimitInfo;
                if (!info || !info.isOver || this.creditLimitWarned) return false;

                this.creditLimitWarned = true;

                const over = roundMoney(info.exposure - info.limit);
                this.toastHandler(
                    'warning',
                    `Credit limit exceeded. ${info.name || 'This customer'} has a credit limit of ` +
                    `${this.formatMoney(info.limit)}. This invoice takes the total to ` +
                    `${this.formatMoney(info.exposure)} — over by ${this.formatMoney(over)}. ` +
                    `The invoice cannot be saved until it fits the limit.`
                );

                this.setMessage(
                    `Credit limit exceeded by ${this.formatMoney(over)}.`, 'error');

                return true;
            },
            onCurrencyChange() {
                const currency = this.currencies.find((item) => item.id === this.currencyId);
                if (!currency) return;
                this.currencyName = currency.currencyName;
                this.currencyCode = currency.currencyCode;
                this.minorName = currency.minorName;
                this.sellRate = parseFloat(currency.buyRate).toFixed(4);
                this.buyRate = toNumber(currency.buyRate, 1);

                this.isMultiCurrency = currency.isDefault !== true;
            },
            onOuChange() {
                const unit = this.organizationalUnits.find((item) => item.id === this.ouId);
                this.ouName = unit ? unit.name : '';
            },
            onAccountChange() {
                const account = this.accounts.find((item) => item.id === this.accountId);
                this.accountName = account ? account.accountIdentifier : '';
            },

            // -------------------- INVOICE NUMBER (wand) --------------------
            // Every number already in use, cancelled invoices included. `rawInvoiceList`
            // holds the untouched payload from /Ar/GetInvoices; `invoiceList` is merged in
            // so locally-added rows (the optimistic splice in saveInvoice) are covered too,
            // even before the refetch lands.
            usedInvoiceNumbers() {
                const used = new Set();
                const add = (list) => {
                    (Array.isArray(list) ? list : []).forEach((invoice) => {
                        if (!invoice) return;
                        if (this.invoiceId && String(invoice.id || '') === String(this.invoiceId)) return;
                        const number = String(invoice.invoiceNumber ?? '').trim();
                        if (number) used.add(number.toLowerCase());
                    });
                };
                add(this.rawInvoiceList);
                add(this.invoiceList);
                return used;
            },
            // Peek: "INV-<year>-###" that does not collide with ANY invoice already issued,
            // cancelled ones included.
            peekInvoiceNumber() {
                const year = String(this.invoiceDate || today).slice(0, 4);
                const prefix = `${INVOICE_NUMBER_PREFIX}-${year}-`;
                const taken = this.usedInvoiceNumbers();

                const highest = Array.from(taken).reduce((max, number) => {
                    if (!number.startsWith(prefix.toLowerCase())) return max;
                    const rest = number.slice(prefix.length);
                    return /^\d+$/.test(rest) ? Math.max(max, Number(rest)) : max;
                }, 0);

                const format = (n) => `${prefix}${String(n).padStart(INVOICE_NUMBER_PAD, '0')}`;
                let next = highest + 1;
                let candidate = format(next);
                // safety net: keep stepping while the candidate is already on file.
                while (taken.has(candidate.toLowerCase()) && next < highest + 1000) {
                    next += 1;
                    candidate = format(next);
                }
                return candidate;
            },
            // Kept for the save fallback below.
            nextInvoiceNumber() {
                return this.peekInvoiceNumber();
            },
            // Magic-wand click: writes the suggested number into the field.
            generateInvoiceNumber() {
                if (this.isEditing) {
                    this.toastHandler('warning', 'Invoice numbers cannot be regenerated on a saved invoice.');
                    return;
                }
                const previous = this.invoiceNumber;
                this.invoiceNumber = this.peekInvoiceNumber();
                this.setMessage(
                    `Invoice number ${this.invoiceNumber} generated${previous && previous !== this.invoiceNumber ? ` (was ${previous})` : ''}.`,
                    'info'
                );
            },
            clearInvoiceNumber() {
                if (this.isEditing) return;
                this.invoiceNumber = '';
                this.setMessage('Invoice number cleared - one will be assigned on save.', 'info');
            },

            lineSubtotal(detail) {
                const quantity = Math.max(0, toNumber(detail.quantity, 0));
                const unitPrice = Math.max(0, toNumber(detail.unitPrice, 0));
                const gross = quantity * unitPrice;
                const discount = Math.max(0, toNumber(detail.discount, 0));
                const discountAmount = asBoolean(detail.discountAsPercentage)
                    ? gross * Math.min(discount, 100) / 100
                    : Math.min(discount, gross);
                return { gross: roundMoney(gross), discountAmount: roundMoney(discountAmount), subtotal: roundMoney(gross - discountAmount) };
            },
            // Reference number of the FIRST line row currently in the details table.
            // Every tax levy row copies this, so the levies always carry the same
            // "Ref No." as the line they were calculated from.
            firstDetailReference() {
                const rows = Array.isArray(this.detailsList) ? this.detailsList : [];
                for (const row of rows) {
                    if (!row || this.isLegacyTaxRow(row)) continue;
                    const ref = String(row.referenceNo ?? '').trim();
                    if (ref) return ref;
                }
                return '';
            },
            // Tax rows / new lines: first row's reference -> invoice reference -> invoice number.
            resolveInvoiceReference(fallbackRows) {
                const rows = Array.isArray(fallbackRows) ? fallbackRows : [];
                for (const row of rows) {
                    if (!row || this.isLegacyTaxRow(row)) continue;
                    const ref = String(row.referenceNo ?? '').trim();
                    if (ref) return ref;
                }
                return this.firstDetailReference() || this.referenceNumber || this.invoiceNumber || '';
            },
            normalizeDetail(detail) {
                const row = { ...detail };
                const calculated = this.lineSubtotal(row);
                const account = this.accounts.find((item) => String(item.id) === String(row.creditAccountId));
                return {
                    ...row,
                    // FIX #7: never keep a non-GUID id on a detail row - the API validates
                    // System.Guid and rejects the entire invoice otherwise.
                    id: isGuid(row.id) ? row.id.trim() : this.uuid(),
                    // NOTE: no invoice id belongs on the row - the child rows are owned
                    // by the aggregate.
                    referenceNo: String(row.referenceNo ?? '').trim() || this.firstDetailReference() || this.referenceNumber || this.invoiceNumber || '',
                    description: String(row.description || '').trim(),
                    creditAccountId: row.creditAccountId || '',
                    creditAccountName: account ? account.accountIdentifier : (row.creditAccountName || ''),
                    quantity: Math.max(0, toNumber(row.quantity, 1)),
                    unitPrice: Math.max(0, toNumber(row.unitPrice, 0)),
                    discountAsPercentage: asBoolean(row.discountAsPercentage),
                    discount: Math.max(0, toNumber(row.discount, 0)),
                    amount: calculated.discountAmount,
                    subTotal: calculated.subtotal,
                    isTax: false,
                    taxId: ''
                };
            },

            // ================= TAX-ROW DETECTION =================
            // A row is a tax row if ANY of these is true.
            isTaxRow(detail) {
                if (!detail) return false;
                if (asBoolean(detail.isTax)) return true;
                if (String(detail.lineType || '').toLowerCase() === 'tax') return true;
                if (!isBlankGuid(detail.taxId)) return true;
                if (/^tax-/.test(String(detail.id || ''))) return true; // legacy client-side ids
                return false;
            },
            findTaxByName(name) {
                const key = taxNameKey(name);
                if (!key) return null;
                return this.taxCatalog.find(t => taxNameKey(t.name) === key) || null;
            },
            isLegacyTaxRow(detail) {
                if (this.isTaxRow(detail)) return true;
                return !!this.findTaxByName(detail && detail.description);
            },
            splitTaxRows(details, extraNameKeys) {
                const extra = extraNameKeys instanceof Set ? extraNameKeys : new Set();
                const lines = [];
                const taxRows = [];
                (Array.isArray(details) ? details : []).forEach((detail) => {
                    const key = taxNameKey(detail && detail.description);
                    if (this.isLegacyTaxRow(detail) || (key && extra.has(key))) taxRows.push(detail);
                    else lines.push(detail);
                });
                return { lines, taxRows };
            },
            // Keep only ONE row per taxId, so a duplicated payload can never be saved again.
            dedupeTaxRows(details) {
                const seen = new Set();
                return (Array.isArray(details) ? details : []).filter((detail) => {
                    if (!this.isTaxRow(detail) && !this.isLegacyTaxRow(detail)) return true;
                    const key = !isBlankGuid(detail.taxId)
                        ? `id:${String(detail.taxId)}`
                        : `name:${taxNameKey(detail.description)}`;
                    if (seen.has(key)) return false;
                    seen.add(key);
                    return true;
                });
            },
            // FIX #7b: one STABLE GUID per levy row (not "tax-<guid>").
            resolveTaxRowId(tax) {
                const key = String(tax?.id ?? tax?.name ?? '');
                const saved = this.taxRowIdMap[key];
                if (isGuid(saved)) return saved;
                if (!this.taxRowIdMap[key]) {
                    this.taxRowIdMap = { ...this.taxRowIdMap, [key]: this.uuid() };
                }
                return this.taxRowIdMap[key];
            },
            toggleTaxLevy(taxId) {
                if (this.isVatInclusive) return;
                const selected = this.taxLevyList.find((tax) => String(tax.id) === String(taxId));
                if (!selected || selected.isActive === false) return;
                const nextState = !selected.isApplied;
                this.taxLevyList = this.taxLevyList.map((tax) => String(tax.id) === String(taxId)
                    ? { ...tax, isApplied: nextState }
                    : tax);
                this.recalculateInvoice();
            },

            recalculateInvoice() {
                const sourceRows = Array.isArray(this.detailsList) ? this.detailsList : [];
                // FIX #4: use the hardened detector here too, and de-duplicate first.
                const cleanRows = this.dedupeTaxRows(sourceRows);
                const lineRows = cleanRows
                    .filter((detail) => !this.isLegacyTaxRow(detail))
                    .map((detail) => this.normalizeDetail(detail));
                const baseAmount = roundMoney(lineRows.reduce((sum, detail) => sum + toNumber(detail.subTotal), 0));
                const taxRows = [];
                const taxSummary = [];

                const taxReference = this.resolveInvoiceReference(lineRows);

                if (!this.isVatInclusive) {
                    const appliedTaxes = this.taxLevyList.filter((tax) => tax.isApplied && tax.isActive !== false);
                    const seenTaxIds = new Set();
                    appliedTaxes.forEach((tax) => {
                        const taxKey = String(tax.id ?? tax.name);
                        if (seenTaxIds.has(taxKey)) return;
                        seenTaxIds.add(taxKey);

                        const rate = tax.type === 'vat' ? Math.max(0, toNumber(this.vatRate, tax.rate)) : Math.max(0, toNumber(tax.rate));
                        const taxAmount = roundMoney(baseAmount * rate / 100);
                        const account = this.accounts.find((item) => String(item.id) === String(tax.accountId));
                        const row = {
                            id: this.resolveTaxRowId(tax),
                            taxId: tax.id,
                            isTax: true,
                            lineType: 'tax',
                            referenceNo: taxReference,
                            description: tax.name,
                            creditAccountId: tax.accountId || '',
                            creditAccountName: account ? account.accountIdentifier : '',
                            quantity: 1,
                            unitPrice: taxAmount,
                            discountAsPercentage: false,
                            discount: 0,
                            amount: 0,
                            subTotal: taxAmount
                        };
                        taxRows.push(row);
                        taxSummary.push({ id: tax.id, name: tax.name, rate, isApplied: true, amount: taxAmount });
                    });
                }

                this.detailsList = lineRows.concat(taxRows);
                this.computedTaxLevies = taxSummary;
                const vat = taxSummary.find((tax) => tax.name.toLowerCase() === 'vat');
                this.vatAmount = vat ? vat.amount : 0;
                this.totalInvoiceAmount = roundMoney(baseAmount + taxRows.reduce((sum, row) => sum + toNumber(row.subTotal), 0));
                this.amount = this.totalInvoiceAmount;
                const paid = Math.max(0, toNumber(this.paidAmount));
                this.invoiceBalance = roundMoney(Math.max(0, this.totalInvoiceAmount - paid));

                // Keep the limit snapshot in step with the new total.
                this.refreshCreditLimitInfo();
                this.notifyIfOverLimit();

                return this.totalInvoiceAmount;
            },
            computeTotalTaxAmount() {
                return this.recalculateInvoice();
            },
            onCreateDetail(event) {
                if (!event || !event.row) return;
                Object.assign(event.row, this.normalizeDetail(event.row));
                this.recalculateInvoice();
            },
            onUpdateDetail(event) {
                if (!event || !event.row) return;
                if (!this.isLegacyTaxRow(event.row)) Object.assign(event.row, this.normalizeDetail(event.row));
                this.recalculateInvoice();
            },
            onDeleteDetail(event) {
                const deleted = Array.isArray(event && event.rows) ? event.rows : [];
                const deletedTaxIds = new Set(deleted.filter((row) => this.isLegacyTaxRow(row)).map((row) => String(row.taxId || '')));
                if (deletedTaxIds.size) {
                    this.taxLevyList = this.taxLevyList.map((tax) => deletedTaxIds.has(String(tax.id)) ? { ...tax, isApplied: false } : tax);
                }
                this.recalculateInvoice();
            },
            createNewInvoice() {
                this.isEditing = false;
                this.invoiceId = ''; this.invoiceNumber = ''; this.batchNumber = '';
                this.customerId = ''; this.customerName = ''; this.accountNumber = ''; this.address = '';
                this.invoiceDate = isoDate(new Date());
                this.projectedPayDate = addDays(this.invoiceDate, 30);
                this.purchaseOrderNumber = ''; this.voucherNumber = ''; this.referenceNumber = ''; this.description = '';
                this.isMultiCurrency = false; this.isVatWithheld = false;
                this.applyNewInvoiceDefaults();
                this.vatRate = 15; this.vatAmount = 0; this.isVatInclusive = false;
                this.setMessage('Creating a new invoice.', 'info');
                this.taxRowIdMap = {};
                this.taxLevyList = this.freshTaxLevies(); this.computedTaxLevies = []; this.detailsList = [];
                this.totalInvoiceAmount = 0; this.amount = 0; this.paidAmount = 0; this.invoiceBalance = 0; this.withHeldAmount = 0;
                this.creditLimitInfo = null; this.creditLimitWarned = false;
                if (this.$refs.invoices && this.$refs.invoices.clearSelection) this.$refs.invoices.clearSelection();
                this.showForm();
            },
            getSelectedInvoice() {
                const grid = this.$refs.invoices;
                if (!grid || typeof grid.selectedRows !== 'function') return null;
                return grid.selectedRows()[0] || null;
            },
            setCurrentInvoice() {
                const grid = this.$refs.invoices;
                if (!grid || typeof grid.selectedRows !== 'function') {
                    this.setMessage('The invoices grid is not ready.', 'error'); return;
                }
                const selectedRows = grid.selectedRows();
                if (selectedRows.length !== 1) {
                    this.toastHandler('warning', 'Select one invoice to edit.'); return;
                }
                this.loadInvoice(selectedRows[0]);
                this.showForm();
            },
            loadInvoice(invoice) {
                if (!invoice) return;
                this.isEditing = true;
                this.invoiceId = invoice.id || ''; this.invoiceNumber = invoice.invoiceNumber || ''; this.batchNumber = invoice.batchNumber || '';
                this.customerId = invoice.customerId || ''; this.customerName = invoice.customerName || '';
                this.accountNumber = invoice.accountNumber || ''; this.address = invoice.address || '';
                this.invoiceDate = isoDate(invoice.invoiceDate) || today;
                this.projectedPayDate = isoDate(invoice.projectedPayDate) || this.invoiceDate;
                this.purchaseOrderNumber = invoice.purchaseOrderNumber || ''; this.voucherNumber = invoice.voucherNumber || '';
                this.referenceNumber = invoice.referenceNumber || ''; this.description = invoice.description || '';
                this.currencyId = invoice.currencyId || (this.currencies[0] ? this.currencies[0].id : '');
                const currency = this.currencies.find((item) => item.id === this.currencyId);
                this.currencyName = invoice.currencyName || (currency && (currency.currencyName || currency.name)) || '';
                this.currencyCode = invoice.currencyCode || (currency && (currency.currencyCode || currency.code)) || '';
                this.minorName = invoice.minorName || (currency && currency.minorName) || '';
                this.buyRate = toNumber(invoice.buyRate, currency ? currency.buyRate : 1);
                this.sellRate = toNumber(invoice.sellRate, currency ? currency.sellRate : 1);
                this.isMultiCurrency = asBoolean(invoice.isMultiCurrency);
                // entity names: VatWithHeld / WithheldAmount (not isVatWithheld / withHeldAmount)
                this.isVatWithheld = asBoolean(invoice.vatWithHeld ?? invoice.isVatWithheld);
                this.ouId = invoice.ouId || ''; this.ouName = invoice.ouName || '';
                this.accountId = invoice.accountId || EMPTY_GUID;
                this.accountName = invoice.accountName || '';
                this.vatRate = toNumber(invoice.vatRate, 15);
                this.isVatInclusive = asBoolean(invoice.isVatInclusive);
                this.paidAmount = toNumber(invoice.paidAmount);
                this.withHeldAmount = toNumber(invoice.withheldAmount ?? invoice.withHeldAmount);
                this.status = invoice.status || 'Pending';
                this.isApproved = asBoolean(invoice.isApproved);
                this.isPosted = asBoolean(invoice.isPosted);
                this.isCanceled = asBoolean(invoice.isCanceled);
                this.onCustomerChange();
                if (invoice.customerName) this.customerName = invoice.customerName;
                if (invoice.accountNumber) this.accountNumber = invoice.accountNumber;

                // ---------------- tax synchronisation (rewritten) ----------------
                this.taxLevyList = this.freshTaxLevies();
                this.taxRowIdMap = {};

                const savedTaxes = Array.isArray(invoice.invoiceTaxLevies) ? invoice.invoiceTaxLevies : [];
                const sourceDetails = Array.isArray(invoice.details) ? invoice.details : [];

                // 1) strip EVERY persisted tax line out of the details collection.
                const savedLevyNameKeys = new Set(savedTaxes.map((tax) => taxNameKey(tax.name)).filter(Boolean));
                const { lines, taxRows } = this.splitTaxRows(sourceDetails, savedLevyNameKeys);

                // FIX #7b: remember the id the DB already assigned to each levy row so the
                // regenerated row keeps it.
                taxRows.forEach((row) => {
                    if (!isGuid(row.id)) return;
                    const catalogTax = !isBlankGuid(row.taxId) ? this.taxCatalog.find(t => String(t.id) === String(row.taxId)) : this.findTaxByName(row.description);
                    if (catalogTax && !this.taxRowIdMap[String(catalogTax.id)]) {
                        this.taxRowIdMap = { ...this.taxRowIdMap, [String(catalogTax.id)]: String(row.id).trim() };
                    }
                });

                // 2) work out which levies were applied
                const appliedTaxIds = new Set();
                const markApplied = (value) => {
                    if (value === null || value === undefined || value === '') return;
                    const raw = String(value).toLowerCase();
                    const byId = this.taxCatalog.find(t => String(t.id).toLowerCase() === raw);
                    if (byId) { appliedTaxIds.add(String(byId.id)); return; }
                    const byName = this.findTaxByName(value);
                    if (byName) appliedTaxIds.add(String(byName.id));
                };

                taxRows.forEach((row) => {
                    if (!isBlankGuid(row.taxId)) markApplied(row.taxId);
                    if (!appliedTaxIds.size || !row.taxId) markApplied(row.description);
                });
                savedTaxes.forEach((tax) => {
                    markApplied(tax.taxId);
                    markApplied(tax.id);
                    markApplied(tax.name);
                    if (tax.isApplied === true) markApplied(tax.id ?? tax.name);
                });

                this.taxLevyList = this.taxLevyList.map((tax) => ({
                    ...tax,
                    isApplied: !this.isVatInclusive && appliedTaxIds.has(String(tax.id))
                }));

                // 3) keep only the real line items; tax rows are regenerated (once) below
                this.detailsList = lines.map((detail) => ({ ...detail, isTax: false, taxId: '', lineType: 'line' }));

                this.creditLimitWarned = false;
                this.recalculateInvoice();
                this.setMessage(`Editing ${this.invoiceNumber || 'selected invoice'}.`, 'info');
            },

            buildDetailPayload(referenceFallback) {
                return this.dedupeTaxRows(this.detailsList).map((detail) => {
                    const quantity = Math.max(0, toNumber(detail.quantity, 1));
                    return {
                        id: isGuid(detail.id) ? String(detail.id).trim() : this.uuid(),
                        referenceNo: String(detail.referenceNo ?? '').trim() || referenceFallback,
                        description: String(detail.description || '').trim(),
                        quantity: Math.round(quantity), // Quantity is an int on the entity
                        amount: roundMoney(toNumber(detail.amount)),
                        unitPrice: roundMoney(toNumber(detail.unitPrice)),
                        subTotal: roundMoney(toNumber(detail.subTotal)),
                        discountAsPercentage: asBoolean(detail.discountAsPercentage),
                        discount: roundMoney(toNumber(detail.discount)),
                        creditAccountId: isGuid(detail.creditAccountId) ? String(detail.creditAccountId).trim() : EMPTY_GUID,
                        creditAccountName: detail.creditAccountName || ''
                    };
                });
            },
            // InvoiceTaxLevies = { Id, Name, Amount, Rate, IsApplied }
            buildTaxLevyPayload() {
                const seen = new Set();
                return this.computedTaxLevies.filter((tax) => {
                    const key = String(tax.id ?? tax.name ?? '');
                    if (seen.has(key)) return false;
                    seen.add(key);
                    return true;
                }).map((tax) => ({
                    id: isGuid(tax.id) ? String(tax.id).trim() : this.uuid(),
                    name: tax.name,
                    amount: roundMoney(toNumber(tax.amount)),
                    rate: toNumber(tax.rate),
                    isApplied: true
                }));
            },
            // Applied VAT levy, if any (feeds the invoice-level vatId / vatName fields).
            appliedVatLevy() {
                const applied = this.taxLevyList.filter(t => t.isApplied && t.isActive !== false);
                return applied.find(t => t.type === 'vat') || applied.find(t => taxNameKey(t.name) === 'vat') || null;
            },
            saveInvoice() {
                this.isLoading = true;
                this.setMessage('', 'info');
                if (!this.customerId) { this.setMessage('Choose a customer before saving.', 'error'); this.showForm(); this.isLoading = false; return; }
                if (!this.currencyId) { this.setMessage('Choose a currency before saving.', 'error'); this.showForm(); this.isLoading = false; return; }
                const lineRows = this.detailsList.filter((detail) => !this.isLegacyTaxRow(detail));
                if (!lineRows.length) { this.setMessage('Add at least one invoice detail row before saving.', 'error'); this.showForm(); this.isLoading = false; return; }
                let hasZeroQuantity = lineRows.some(detail => !detail.quantity && detail.quantity !== null);
                if (hasZeroQuantity) {
                    this.toastHandler('warning', 'One or more items have quantity 0. Please correct before saving.');
                    this.isLoading = false;
                    return;
                }

                let hasZeroUnitPrice = lineRows.some(detail => !detail.unitPrice && detail.unitPrice !== null);
                if (hasZeroUnitPrice) {
                    this.toastHandler('warning', 'One or more items have unit price 0. Please correct before saving.');
                    this.isLoading = false;
                    return;
                }

                let noDescription = lineRows.some(detail => !detail.description || detail.description.trim() === '');
                if (noDescription) {
                    this.toastHandler('warning', 'One or more items have no description. Please correct before saving.');
                    this.isLoading = false;
                    return;
                }
                this.recalculateInvoice();

                // ---- credit limit guard (hard block) -------------------------
                const credit = this.refreshCreditLimitInfo();
                if (credit && credit.isOver) {
                    const over = roundMoney(credit.exposure - credit.limit);
                    this.setMessage(
                        `Credit limit exceeded by ${this.formatMoney(over)} — invoice not saved.`, 'error');
                    this.creditLimitWarned = false;   // allow the toast again
                    this.notifyIfOverLimit();

                    Swal.fire({
                        icon: 'error',
                        title: 'Credit limit exceeded',
                        html:
                            `<p style="text-align:left">${credit.name || 'This customer'} has a credit limit of ` +
                            `<strong>${this.formatMoney(credit.limit)}</strong>.</p>` +
                            `<p style="text-align:left;margin-top:8px">Already owing: ` +
                            `<strong>${this.formatMoney(credit.used)}</strong><br/>` +
                            `This invoice: <strong>${this.formatMoney(credit.newInvoice)}</strong><br/>` +
                            `Total would be: <strong>${this.formatMoney(credit.exposure)}</strong></p>` +
                            `<p style="text-align:left;margin-top:8px">Reduce the invoice by ` +
                            `<strong>${this.formatMoney(over)}</strong> before saving.</p>`,
                        confirmButtonText: 'Understood',
                        confirmButtonColor: '#dc2626'
                    });

                    this.isLoading = false;
                    return;
                }

                const customer = this.customers.find((item) => item.id === this.customerId);
                const currency = this.currencies.find((item) => item.id === this.currencyId);
                const ou = this.organizationalUnits.find((item) => item.id === this.ouId);
                const account = this.accounts.find((item) => item.id === this.accountId);
                // The wand sets this.invoiceNumber; if the user never used it we still fall
                // back to the same generator, so nothing is silently invented elsewhere.
                /*  if (!this.invoiceNumber) this.invoiceNumber = this.peekInvoiceNumber();
                const invoiceNumber = this.invoiceNumber;
                const batchNumber = this.batchNumber || `BATCH-${invoiceNumber.split('-').pop()}`;*/
                const invoiceReference = this.peekInvoiceNumber();
                // FIX #5 + #7: de-duplicated detail set, every id forced to a real GUID.
                this.detailsList = this.dedupeTaxRows(this.detailsList).map((detail) => {
                    const isTax = this.isLegacyTaxRow(detail);
                    return {
                        ...detail,
                        id: isGuid(detail.id) ? detail.id.trim() : this.uuid(),
                        referenceNo: detail.referenceNo || invoiceReference,
                        isTax,
                        lineType: isTax ? 'tax' : 'line'
                    };
                });
                const vatLevy = this.appliedVatLevy();
                const invoice = {
                    invoiceNumber: this.invoiceNumber, batchNumber: this.batchNumber,
                    status: 0,
                    customerId: this.customerId, customerName: customer ? customer.name : this.customerName,
                    accountNumber: customer ? customer.accountNumber || '' : this.accountNumber,
                    address: customer ? customer.address || '' : this.address,
                    invoiceDate: this.invoiceDate, projectedPayDate: this.projectedPayDate,
                    purchaseOrderNumber: this.purchaseOrderNumber, voucherNumber: this.voucherNumber,
                    referenceNo: invoiceReference, description: this.description,
                    currencyId: this.currencyId, currencyName: currency ? (currency.currencyName || currency.name) : this.currencyName,
                    currencyCode: currency ? (currency.currencyCode || currency.code) : this.currencyCode,
                    minorName: currency ? currency.minorName : this.minorName,
                    buyRate: toNumber(this.buyRate, 1), sellRate: toNumber(this.sellRate, 1),
                    amount: this.totalInvoiceAmount, totalInvoiceAmount: this.totalInvoiceAmount,
                    paidAmount: Math.max(0, toNumber(this.paidAmount)), balance: this.invoiceBalance,
                    vatId: vatLevy && isGuid(vatLevy.id) ? String(vatLevy.id).trim() : EMPTY_GUID,
                    vatName: vatLevy ? vatLevy.name : '',
                    vatRate: toNumber(this.vatRate, 0),
                    vatIsApplied: !!vatLevy && !this.isVatInclusive,
                    vatAmount: roundMoney(this.vatAmount),
                    vatWithHeld: this.isVatWithheld,
                    withheldAmount: Math.max(0, toNumber(this.withHeldAmount)),
                    accountingPeriod: this.invoiceDate ? this.invoiceDate.slice(0, 7) : '',
                    ouId: isGuid(this.ouId) ? String(this.ouId).trim() : EMPTY_GUID,
                    ouName: ou ? ou.name : this.ouName,
                    isPosted: this.isPosted, isApproved: this.isApproved, isCanceled: this.isCanceled,
                    accountId: isGuid(this.accountId) ? String(this.accountId).trim() : EMPTY_GUID,
                    accountName: account ? account.accountIdentifier : this.accountName,
                    isMultiCurrency: this.isMultiCurrency, isVatInclusive: this.isVatInclusive,
                    invoiceTaxLevies: this.buildTaxLevyPayload(),
                    details: this.buildDetailPayload(invoiceReference)
                };
                const index = this.invoiceList.findIndex((item) => String(item.id) === String(invoice.id));
                if (index >= 0) this.invoiceList.splice(index, 1, invoice); else this.invoiceList.unshift(invoice);
                if (this.isEditing === true) {
                    invoice.id = this.invoiceId;
                    axios.post('/Ar/UpdateInvoice', invoice)
                        .then(async response => {
                            this.toastHandler('', 'Invoice updated.');
                            this.isLoading = false;
                            await this.getArInvoices();
                            this.createNewInvoice();
                            this.showList();
                            await this.offerToPrint(invoice, 'Invoice updated');
                        })
                        .catch(async err => {
                            this.toastHandler('error', 'Unable to update invoice.');
                            this.isLoading = false;
                            await this.getArInvoices();
                        });

                } else {
                    axios.post('/Ar/CreateInvoice', invoice)
                        .then(async response => {
                            if (response.data.result.code === 200) {
                                this.toastHandler('', 'Invoice saved.');
                                this.isLoading = false;
                                await this.getArInvoices();
                                this.createNewInvoice();
                                this.showList();
                                await this.offerToPrint(invoice);
                            } else {
                                this.toastHandler('error', response.data.result.message);
                                this.isLoading = false;
                                await this.getArInvoices();
                            }
                        })
                        .catch(err => {
                            this.isLoading = false;
                            this.toastHandler('error', 'Unable to save invoice.');
                        });
                }
            },

            async cancelSelectedInvoices() {
                const grid = this.$refs.invoices;
                const selected = grid && typeof grid.selectedRows === 'function'
                    ? grid.selectedRows()
                    : [];

                if (!selected.length) {
                    this.toastHandler('warning', 'Select one or more invoices to cancel.');
                    return;
                }

                // Validate invoice balances before allowing cancellation.
                const invalidInvoices = selected.filter(invoice => {
                    const balance = Number(invoice.balance ?? 0);
                    const total = Number(invoice.totalInvoiceAmount ?? 0);

                    // Compare monetary values to two decimal places.
                    return !Number.isFinite(balance) ||
                        !Number.isFinite(total) ||
                        Math.round(balance * 100) !== Math.round(total * 100);
                });

                if (invalidInvoices.length > 0) {
                    const invoiceNumbers = invalidInvoices
                        .map(invoice => {
                            const number = invoice.invoiceNumber || invoice.id || 'Unknown invoice';
                            const balance = this.formatMoney(invoice.balance);
                            const total = this.formatMoney(invoice.totalInvoiceAmount);

                            return `<li style="margin-bottom:8px;text-align:left;">
            <strong>${number}</strong>

        Total: ${total} | Balance: ${balance}
    </li>`;
                        })
                        .join('');

                    await Swal.fire({
                        icon: 'error',
                        title: 'Cancellation Not Allowed',
                        html: `
    <p style="margin-bottom:12px;">
        The following invoices cannot be canceled.
</p>
    <ul style="padding-left:20px;max-height:250px;overflow-y:auto;">
        ${invoiceNumbers}
    </ul>
    <p style="margin-top:12px;">
        Resolve the outstanding payments or invoice discrepancies first.
    </p>
        `,
                        confirmButtonText: 'Understood',
                        confirmButtonColor: '#dc2626'
                    });

                    return;
                }

                // Ask for confirmation before calling the backend.
                const result = await Swal.fire({
                    icon: 'warning',
                    title: 'Confirm Cancellation',
                    text: `Are you sure you want to cancel ${selected.length} selected invoice${selected.length === 1 ? '' : 's'}?`,
                    showCancelButton: true,
                    confirmButtonText: 'Yes, cancel',
                    cancelButtonText: 'No, go back',
                    confirmButtonColor: '#dc2626',
                    cancelButtonColor: '#64748b',
                    reverseButtons: true
                });

                if (!result.isConfirmed) return;

                try {
                    const invoiceIds = selected.map(invoice => invoice.id);

                    const res = await axios.post('/Ar/CancelInvoices', invoiceIds);

                    if (res.data && res.data.success === false) {
                        this.toastHandler(
                            'error',
                            res.data.message || 'Unable to cancel selected invoices.'
                        );
                        return;
                    }

                    if (grid.clearSelection) {
                        grid.clearSelection();
                    }

                    this.toastHandler('success', 'Canceled successfully.');

                    await this.getArInvoices();
                } catch (error) {
                    console.error('Invoice cancellation failed:', error);

                    this.toastHandler(
                        'error',
                        error.response?.data?.message || 'Failed to cancel invoice(s).'
                    );
                }
            },
            async approveInvoices() {
                const grid = this.$refs.invoices;
                const selected = grid && typeof grid.selectedRows === 'function'
                    ? grid.selectedRows()
                    : [];

                if (!selected.length) {
                    this.toastHandler('warning', 'Select one or more invoices to approve.');
                    return;
                }

                // Skip invoices that have already been approved.
                const invoicesToApprove = selected.filter(invoice =>
                    invoice.isAproved !== true
                );

                const skippedCount = selected.length - invoicesToApprove.length;

                if (!invoicesToApprove.length) {
                    this.toastHandler('info', 'All selected invoices have already been approved.');
                    return;
                }

                try {
                    const invoiceIds = invoicesToApprove.map(invoice => invoice.id);

                    const res = await axios.post(
                        '/Ar/ApproveInvoices',
                        invoiceIds
                    );

                    if (res.data && res.data.success === false) {
                        this.toastHandler(
                            'error',
                            res.data.message || 'Unable to approve selected invoices.'
                        );
                        return;
                    }

                    if (grid.clearSelection) {
                        grid.clearSelection();
                    }

                    const message = skippedCount > 0
                        ? `Approved ${invoicesToApprove.length} invoice(s). Skipped ${skippedCount} already-approved invoice(s).`
                        : 'Approved successfully.';

                    this.toastHandler('success', message);

                    await this.getArInvoices();
                } catch (error) {
                    console.error('Invoice approval failed:', error);

                    this.toastHandler(
                        'error',
                        error.response?.data?.message || 'Failed to approve invoice(s).'
                    );
                }
            },
            async postSelectedInvoices() {
                const grid = this.$refs.invoices;
                const selected = grid && typeof grid.selectedRows === 'function'
                    ? grid.selectedRows()
                    : [];

                if (!selected.length) {
                    this.toastHandler('warning', 'Select one or more invoices to post.');
                    return;
                }

                // Skip invoices that have already been posted.
                const invoicesToPost = selected.filter(invoice =>
                    invoice.isPosted !== true
                );

                const skippedCount = selected.length - invoicesToPost.length;

                if (!invoicesToPost.length) {
                    this.toastHandler('info', 'All selected invoices have already been posted.');
                    return;
                }

                // Confirm before posting.
                const result = await Swal.fire({
                    icon: 'warning',
                    title: 'Confirm Posting',
                    text: `Are you sure you want to post ${invoicesToPost.length} invoice${invoicesToPost.length === 1 ? '' : 's'}?${skippedCount > 0 ? ` ${skippedCount} already-posted invoice(s) will be skipped.` : ''}`,
                    showCancelButton: true,
                    confirmButtonText: 'Yes, post',
                    cancelButtonText: 'No, go back',
                    confirmButtonColor: '#4f46e5',
                    cancelButtonColor: '#64748b',
                    reverseButtons: true
                });

                if (!result.isConfirmed) return;

                try {
                    const invoiceIds = invoicesToPost.map(invoice => invoice.id);

                    const res = await axios.post(
                        '/Ar/PostInvoices',
                        invoiceIds
                    );

                    if (res.data && res.data.success === false) {
                        this.toastHandler(
                            'error',
                            res.data.message || 'Unable to post selected invoices.'
                        );
                        return;
                    }

                    if (grid.clearSelection) {
                        grid.clearSelection();
                    }

                    this.toastHandler(
                        'success',
                        skippedCount > 0
                            ? `Posted ${invoicesToPost.length} invoice(s). Skipped ${skippedCount} already-posted invoice(s).`
                            : 'Posted successfully.'
                    );

                    await this.getArInvoices();
                } catch (error) {
                    console.error('Invoice posting failed:', error);

                    this.toastHandler(
                        'error',
                        error.response?.data?.message || 'Failed to post invoice(s).'
                    );
                }
            },
        },
        async mounted() {
            this.isShimmerLoading = true;
            await this.loadLookups();
            this.getDefaultGlSetup();
            this.getBusinessProfile();
            await this.getArInvoices();
            this.recalculateInvoice();
            this.isShimmerLoading = false;
        }
    });

    app.use(DataGridPlugin);
    app.use(WSelectPlugin);
    app.component('PdfViewer', PdfViewer);
    app.mount('#app');
})();
