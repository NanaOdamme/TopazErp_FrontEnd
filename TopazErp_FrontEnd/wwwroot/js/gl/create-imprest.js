/**
 * General Ledger - Create / Edit Imprest Disbursement (Vue 3)
 * Dual-mode page: /GeneralLedger/CreateImprest (new) and ?id= (edit).
 * Listing lives on /GeneralLedger/Imprests.
 */
const app = Vue.createApp({
    data() {
        const todayStr = new Date().toISOString().split('T')[0];
        return {
            isLoading: false,
            isShimmerLoading: true,
            isFetching: false,
            isEditing: false,

            emptyGuid: '00000000-0000-0000-0000-000000000000',
            proposedJournalHeaderId: '',
            proposedJournalDetailIdList: [],

            // Server-loaded lookups
            accountsList: [],
            bankGlAccountsList: [],
            imprestCategoryList: [],
            employeeList: [],
            currencyList: [],
            costCenterList: [],
            costCenterHierarchyList: [],
            defaultGlSetup: null,
            currentSystemNumber: null,
            generatedImprestNo: '',
            currentUser: '',

            // Validation errors for custom <w-select> controls
            fieldErrors: {
                employeeId: '',
                imprestCategoryId: '',
                currencyId: '',
                creditAccountId: '',
                debitAccountId: '',
            },

            // Account lookup modal state (... buttons)
            accountLookup: {
                open: false,
                target: 'debit', // 'credit' | 'debit'
                query: '',
            },

            // Snapshot for revert in edit mode
            loadedSnapshot: null,

            // Form state matching ImprestDisbursement DTO
            entryForm: {
                id: null,
                employeeId: '',
                employeeIdentifier: '',
                employeeName: '',
                imprestCategoryId: '',
                imprestCategoryName: '',
                amount: null,
                balance: 0,
                disbursementDate: todayStr,
                expectedRetirementDate: todayStr,
                creditAccountId: '',
                creditAccountName: '',
                paymentMethod: 'Cash',
                chequeNo: '',
                imprestNo: '',
                debitAccountId: '',
                debitAccountName: '',
                referenceNo: '',
                description: '',
                ouId: '',
                ouName: '',
                currencyId: '',
                currencyName: 'Ghana Cedi',
                currencyCode: 'GHS',
                buyRate: 1.0000,
                sellRate: 1.0000,
                postedToGL: false,
            },
        };
    },

    computed: {
        isReadOnly() {
            return Boolean(this.isEditing && this.entryForm.postedToGL);
        },

        currencyCode() {
            return this.entryForm.currencyCode || 'GHS';
        },

        currencySymbol() {
            const code = this.currencyCode;
            if (code === 'USD') return '$';
            if (code === 'EUR') return '€';
            if (code === 'GBP') return '£';
            return 'GH¢ ';
        },

        bankGlDropdownOptions() {
            if (!this.bankGlAccountsList.length) return this.accountsList;
            const bankIds = new Set(this.bankGlAccountsList.map(a => String(a.id).toLowerCase()));
            const others = this.accountsList.filter(a => !bankIds.has(String(a.id).toLowerCase()));
            return [...this.bankGlAccountsList, ...others];
        },

        filteredLookupAccounts() {
            const baseList = this.accountLookup.target === 'credit'
                ? this.bankGlDropdownOptions
                : this.accountsList;

            const q = (this.accountLookup.query || '').trim().toLowerCase();
            if (!q) return baseList.slice(0, 100);

            return baseList.filter(acc => {
                const text = `${acc.accountNo || ''} ${acc.accountName || ''} ${acc.accountControlName || ''} ${acc.accountHeadName || ''}`.toLowerCase();
                return text.includes(q);
            }).slice(0, 100);
        },

        proposedJournalEntries() {
            const amount = parseFloat(this.entryForm.amount || 0);
            const lines = [];
            const ouId = (this.entryForm.ouId && this.entryForm.ouId !== this.emptyGuid) ? this.entryForm.ouId : this.emptyGuid;
            const ouName = this.entryForm.ouName || '—';
            const referenceNumber = (this.entryForm.referenceNo || this.entryForm.imprestNo || '').trim();
            const chequeNo = this.entryForm.paymentMethod === 'Cheque' ? (this.entryForm.chequeNo || '').trim() : '';
            const narration = this.entryForm.description
                || (this.entryForm.employeeName ? `Imprest disbursement to ${this.entryForm.employeeName}` : 'Imprest disbursement');

            if (this.entryForm.debitAccountId || amount > 0) {
                const debitAcc = this.findById(this.accountsList, this.entryForm.debitAccountId);
                lines.push({
                    accountId: this.entryForm.debitAccountId || this.emptyGuid,
                    accountDisplay: this.formatAccountDisplay(debitAcc) || this.entryForm.debitAccountName || '—',
                    description: narration,
                    ouId,
                    ouName,
                    referenceNumber,
                    chequeNo,
                    debitAmount: amount > 0 ? amount : 0,
                    creditAmount: 0,
                });
            }

            if (this.entryForm.creditAccountId || amount > 0) {
                const creditAcc = this.findById(this.bankGlDropdownOptions, this.entryForm.creditAccountId);
                lines.push({
                    accountId: this.entryForm.creditAccountId || this.emptyGuid,
                    accountDisplay: this.formatAccountDisplay(creditAcc) || this.entryForm.creditAccountName || '—',
                    description: `${narration}${chequeNo ? ` · Cheque #${chequeNo}` : ''}`,
                    ouId,
                    ouName,
                    referenceNumber,
                    chequeNo,
                    debitAmount: 0,
                    creditAmount: amount > 0 ? amount : 0,
                });
            }

            return lines;
        },

        proposedJournalTotals() {
            let debit = 0;
            let credit = 0;
            this.proposedJournalEntries.forEach(row => {
                debit += parseFloat(row.debitAmount || 0);
                credit += parseFloat(row.creditAmount || 0);
            });
            debit = Math.round((debit + Number.EPSILON) * 100) / 100;
            credit = Math.round((credit + Number.EPSILON) * 100) / 100;
            const hasBothAccounts = Boolean(this.entryForm.debitAccountId && this.entryForm.creditAccountId);
            const isBalanced = hasBothAccounts && Math.abs(debit - credit) < 0.009 && debit > 0;
            return { debit, credit, isBalanced };
        },
    },

    methods: {
        goToListing() {
            window.location.href = '/GeneralLedger/Imprests';
        },

        uuid() {
            return ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c =>
                (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)
            );
        },

        findById(list, id) {
            if (!id || !Array.isArray(list)) return null;
            const target = String(id).toLowerCase();
            return list.find(item => String(item.id).toLowerCase() === target) || null;
        },

        formatAccountDisplay(acc) {
            if (!acc) return '';
            if (acc.accountIdentifier) return acc.accountIdentifier;
            if (acc.accountNo && acc.accountName) return `${acc.accountNo} - ${acc.accountName}`;
            return acc.accountName || acc.name || '';
        },

        formatNumber(num) {
            const val = Number(num || 0);
            if (isNaN(val)) return '0.00';
            return val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        },

        fmtNum(val) {
            const num = parseFloat(val || 0);
            return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        },

        buildCostCenterHierarchy(arr) {
            if (!Array.isArray(arr) || !arr.length) return [];
            const map = new Map();
            arr.forEach(item => {
                if (item && item.id) map.set(String(item.id).toLowerCase(), item);
            });

            return arr.map(item => {
                const parts = [];
                const visited = new Set();
                let current = item;
                while (current && !visited.has(String(current.id).toLowerCase())) {
                    visited.add(String(current.id).toLowerCase());
                    if (current.name) parts.unshift(current.name);
                    const parentKey = current.parentId ? String(current.parentId).toLowerCase() : '';
                    current = (parentKey && parentKey !== this.emptyGuid) ? map.get(parentKey) : null;
                }
                return {
                    id: item.id,
                    parentId: item.parentId,
                    rawName: item.name,
                    name: parts.join(' / ') || item.name || '',
                };
            });
        },

        applySystemNumberPattern(sn) {
            if (!sn) return '';
            const prefix = sn.prefix != null ? sn.prefix : '';
            const suffix = sn.suffix != null ? sn.suffix : '';
            const lastNo = sn.lastNo != null ? sn.lastNo : 0;
            const padding = sn.padding != null ? parseInt(sn.padding, 10) : 0;

            const pattern = (sn.formatPattern && sn.formatPattern.trim())
                ? sn.formatPattern.trim()
                : '{prefix}{number}{suffix}';

            const numStr = padding > 0
                ? String(lastNo).padStart(padding, '0')
                : String(lastNo);

            return pattern
                .replace(/\{PREFIX\}/gi, prefix)
                .replace(/\{NO\}/gi, numStr)
                .replace(/\{number\}/gi, numStr)
                .replace(/\{SUFFIX\}/gi, suffix);
        },

        generateImprestNumber() {
            if (this.isEditing) return;
            if (this.currentSystemNumber) {
                const generated = this.applySystemNumberPattern(this.currentSystemNumber);
                this.generatedImprestNo = generated;
                this.entryForm.imprestNo = generated;
            }
        },

        onDisbursementDateChange() {
            if (this.entryForm.disbursementDate && this.entryForm.expectedRetirementDate) {
                if (this.entryForm.expectedRetirementDate < this.entryForm.disbursementDate) {
                    this.entryForm.expectedRetirementDate = this.entryForm.disbursementDate;
                }
            }
            this.syncRetirementValidity();
        },

        syncRetirementValidity() {
            const el = document.getElementById('expectedRetirementDate');
            if (!el) return;
            if (this.entryForm.disbursementDate && this.entryForm.expectedRetirementDate &&
                this.entryForm.expectedRetirementDate < this.entryForm.disbursementDate) {
                el.setCustomValidity('Expected retirement date must be on or after the disbursement date.');
            } else {
                el.setCustomValidity('');
            }
            this.syncFieldAria(el);
        },

        onEmployeeChange() {
            this.fieldErrors.employeeId = '';
            const emp = this.findById(this.employeeList, this.entryForm.employeeId);
            if (emp) {
                this.entryForm.employeeIdentifier = emp.employeeIdentifier || '';
                this.entryForm.employeeName = emp.fullName || emp.displayName || '';
            } else {
                this.entryForm.employeeIdentifier = '';
                this.entryForm.employeeName = '';
            }
        },

        onCategoryChange() {
            this.fieldErrors.imprestCategoryId = '';
            const cat = this.findById(this.imprestCategoryList, this.entryForm.imprestCategoryId);
            this.entryForm.imprestCategoryName = cat ? (cat.name || '') : '';
        },

        onPaymentMethodChange() {
            if (this.entryForm.paymentMethod !== 'Cheque') {
                this.entryForm.chequeNo = '';
            }
        },

        onAmountInput() {
            const amt = Number(this.entryForm.amount);
            if (!this.isEditing) {
                this.entryForm.balance = !isNaN(amt) && amt > 0 ? amt : 0;
            } else if (this.loadedSnapshot) {
                const prevAmount = Number(this.loadedSnapshot.amount) || 0;
                const prevBalance = Number(this.loadedSnapshot.balance) || 0;
                const retiredOrRefunded = Math.max(0, prevAmount - prevBalance);
                this.entryForm.balance = Math.max(0, (!isNaN(amt) ? amt : 0) - retiredOrRefunded);
            }
        },

        onCurrencyChange() {
            this.fieldErrors.currencyId = '';
            const curr = this.findById(this.currencyList, this.entryForm.currencyId);
            if (curr) {
                this.entryForm.currencyName = curr.currencyName || curr.name || '';
                this.entryForm.currencyCode = curr.currencyCode || curr.code || 'GHS';
                const buy = Number(curr.buyRate || curr.rate || 1.0000);
                const sell = Number(curr.sellRate || curr.rate || buy || 1.0000);
                this.entryForm.buyRate = buy > 0 ? buy : 1.0000;
                this.entryForm.sellRate = sell > 0 ? sell : 1.0000;
            }
        },

        onRateInput() {
            const rate = Number(this.entryForm.buyRate);
            this.entryForm.sellRate = !isNaN(rate) && rate > 0 ? rate : 1.0000;
        },

        onCreditAccountChange() {
            this.fieldErrors.creditAccountId = '';
            const acc = this.findById(this.bankGlDropdownOptions, this.entryForm.creditAccountId);
            this.entryForm.creditAccountName = acc ? this.formatAccountDisplay(acc) : '';
        },

        onDebitAccountChange() {
            this.fieldErrors.debitAccountId = '';
            const acc = this.findById(this.accountsList, this.entryForm.debitAccountId);
            this.entryForm.debitAccountName = acc ? this.formatAccountDisplay(acc) : '';
        },

        onOuChange() {
            const ou = this.findById(this.costCenterHierarchyList, this.entryForm.ouId);
            this.entryForm.ouName = ou ? (ou.name || '') : '';
        },

        openAccountLookup(target) {
            if (this.isReadOnly) return;
            this.accountLookup.target = target === 'credit' ? 'credit' : 'debit';
            this.accountLookup.query = '';
            this.accountLookup.open = true;
            this.$nextTick(() => {
                if (this.$refs.lookupSearchInput) {
                    this.$refs.lookupSearchInput.focus();
                }
            });
        },

        closeAccountLookup() {
            this.accountLookup.open = false;
            this.accountLookup.query = '';
        },

        selectLookupAccount(acc) {
            if (!acc) return;
            if (this.accountLookup.target === 'credit') {
                this.entryForm.creditAccountId = acc.id;
                this.onCreditAccountChange();
            } else {
                this.entryForm.debitAccountId = acc.id;
                this.onDebitAccountChange();
            }
            this.closeAccountLookup();
        },

        newImprest() {
            this.isEditing = false;
            this.loadedSnapshot = null;
            this.proposedJournalHeaderId = '';
            this.proposedJournalDetailIdList = [];
            const todayStr = new Date().toISOString().split('T')[0];

            this.clearValidationState();

            this.entryForm = {
                id: null,
                employeeId: '',
                employeeIdentifier: '',
                employeeName: '',
                imprestCategoryId: '',
                imprestCategoryName: '',
                amount: null,
                balance: 0,
                disbursementDate: todayStr,
                expectedRetirementDate: todayStr,
                creditAccountId: '',
                creditAccountName: '',
                paymentMethod: 'Cash',
                chequeNo: '',
                imprestNo: '',
                debitAccountId: '',
                debitAccountName: '',
                referenceNo: '',
                description: '',
                ouId: '',
                ouName: '',
                currencyId: '',
                currencyName: 'Ghana Cedi',
                currencyCode: 'GHS',
                buyRate: 1.0000,
                sellRate: 1.0000,
                postedToGL: false,
            };

            if (this.currencyList.length > 0) {
                const defaultCurr = this.currencyList.find(c =>
                    c.isDefault ||
                    (c.currencyCode && c.currencyCode.toUpperCase() === 'GHS') ||
                    (c.currencyName && c.currencyName.toLowerCase().includes('cedi'))
                ) || this.currencyList[0];

                if (defaultCurr) {
                    this.entryForm.currencyId = defaultCurr.id;
                    this.onCurrencyChange();
                }
            }

            if (this.defaultGlSetup?.imprestCategoryId && this.defaultGlSetup.imprestCategoryId !== this.emptyGuid) {
                const cat = this.findById(this.imprestCategoryList, this.defaultGlSetup.imprestCategoryId);
                if (cat) {
                    this.entryForm.imprestCategoryId = cat.id;
                    this.onCategoryChange();
                }
            }

            if (this.defaultGlSetup?.imprestGlAccountId && this.defaultGlSetup.imprestGlAccountId !== this.emptyGuid) {
                const acc = this.findById(this.accountsList, this.defaultGlSetup.imprestGlAccountId);
                if (acc) {
                    this.entryForm.debitAccountId = acc.id;
                    this.onDebitAccountChange();
                }
            }

            this.generateImprestNumber();

            if (window.history.pushState) {
                window.history.pushState({}, '', '/GeneralLedger/CreateImprest');
            }
        },

        hydrateDropdownsFromEntry() {
            if (this.entryForm.employeeId) {
                const emp = this.findById(this.employeeList, this.entryForm.employeeId);
                if (emp) {
                    this.entryForm.employeeId = emp.id;
                    this.entryForm.employeeIdentifier = emp.employeeIdentifier || this.entryForm.employeeIdentifier;
                    this.entryForm.employeeName = emp.fullName || this.entryForm.employeeName;
                } else if (this.entryForm.employeeName) {
                    this.employeeList.unshift({
                        id: this.entryForm.employeeId,
                        employeeIdentifier: this.entryForm.employeeIdentifier || '',
                        fullName: this.entryForm.employeeName,
                        displayName: this.entryForm.employeeIdentifier
                            ? `${this.entryForm.employeeName} - ${this.entryForm.employeeIdentifier}`
                            : this.entryForm.employeeName,
                    });
                }
            }

            if (this.entryForm.imprestCategoryId) {
                const cat = this.findById(this.imprestCategoryList, this.entryForm.imprestCategoryId);
                if (cat) {
                    this.entryForm.imprestCategoryId = cat.id;
                    this.entryForm.imprestCategoryName = cat.name;
                } else if (this.entryForm.imprestCategoryName) {
                    this.imprestCategoryList.unshift({
                        id: this.entryForm.imprestCategoryId,
                        name: this.entryForm.imprestCategoryName,
                    });
                }
            }

            if (this.entryForm.currencyId) {
                const curr = this.findById(this.currencyList, this.entryForm.currencyId);
                if (curr) {
                    this.entryForm.currencyId = curr.id;
                    this.entryForm.currencyName = curr.currencyName || this.entryForm.currencyName;
                    this.entryForm.currencyCode = curr.currencyCode || this.entryForm.currencyCode;
                }
            }

            if (this.entryForm.creditAccountId) {
                const acc = this.findById(this.bankGlDropdownOptions, this.entryForm.creditAccountId);
                if (acc) {
                    this.entryForm.creditAccountId = acc.id;
                    this.entryForm.creditAccountName = this.formatAccountDisplay(acc);
                } else if (this.entryForm.creditAccountName) {
                    this.bankGlAccountsList.unshift({
                        id: this.entryForm.creditAccountId,
                        accountNo: '',
                        accountName: this.entryForm.creditAccountName,
                        accountIdentifier: this.entryForm.creditAccountName,
                    });
                }
            }

            if (this.entryForm.debitAccountId) {
                const acc = this.findById(this.accountsList, this.entryForm.debitAccountId);
                if (acc) {
                    this.entryForm.debitAccountId = acc.id;
                    this.entryForm.debitAccountName = this.formatAccountDisplay(acc);
                } else if (this.entryForm.debitAccountName) {
                    this.accountsList.unshift({
                        id: this.entryForm.debitAccountId,
                        accountNo: '',
                        accountName: this.entryForm.debitAccountName,
                        accountIdentifier: this.entryForm.debitAccountName,
                    });
                }
            }

            if (this.entryForm.ouId) {
                const ou = this.findById(this.costCenterHierarchyList, this.entryForm.ouId);
                if (ou) {
                    this.entryForm.ouId = ou.id;
                    this.entryForm.ouName = ou.name;
                } else if (this.entryForm.ouName) {
                    this.costCenterHierarchyList.unshift({
                        id: this.entryForm.ouId,
                        name: this.entryForm.ouName,
                    });
                }
            }
        },

        applyImprestRecord(record, fallbackId = null) {
            if (!record) return;
            this.isEditing = true;
            const validId = (record.id && record.id !== this.emptyGuid) ? record.id : fallbackId;

            const fmtDate = (d, fallback) => d ? String(d).split('T')[0] : fallback;
            const todayStr = new Date().toISOString().split('T')[0];

            const amountVal = Number(record.amount ?? record.Amount ?? 0);
            const balanceVal = record.balance != null ? Number(record.balance) : amountVal;

            this.entryForm = {
                id: validId,
                employeeId: (record.employeeId && record.employeeId !== this.emptyGuid) ? record.employeeId : '',
                employeeIdentifier: record.employeeIdentifier || '',
                employeeName: record.employeeName || '',
                imprestCategoryId: (record.imprestCategoryId && record.imprestCategoryId !== this.emptyGuid) ? record.imprestCategoryId : '',
                imprestCategoryName: record.imprestCategoryName || '',
                amount: amountVal > 0 ? amountVal : null,
                balance: balanceVal,
                disbursementDate: fmtDate(record.disbursementDate, todayStr),
                expectedRetirementDate: fmtDate(record.expectedRetirementDate, todayStr),
                creditAccountId: (record.creditAccountId && record.creditAccountId !== this.emptyGuid) ? record.creditAccountId : '',
                creditAccountName: record.creditAccountName || '',
                paymentMethod: record.paymentMethod || 'Cash',
                chequeNo: record.chequeNo || '',
                imprestNo: record.imprestNo || '',
                debitAccountId: (record.debitAccountId && record.debitAccountId !== this.emptyGuid) ? record.debitAccountId : '',
                debitAccountName: record.debitAccountName || '',
                referenceNo: record.referenceNo || '',
                description: record.description || '',
                ouId: (record.ouId && record.ouId !== this.emptyGuid) ? record.ouId : '',
                ouName: record.ouName || '',
                currencyId: (record.currencyId && record.currencyId !== this.emptyGuid) ? record.currencyId : '',
                currencyName: record.currencyName || 'Ghana Cedi',
                currencyCode: record.currencyCode || 'GHS',
                buyRate: Number(record.buyRate) > 0 ? Number(record.buyRate) : 1.0000,
                sellRate: Number(record.sellRate) > 0 ? Number(record.sellRate) : 1.0000,
                postedToGL: Boolean(record.postedToGL),
            };

            const pj = record.proposedJournalEntries || record.ProposedJournalEntries || record.proposedJournalEntry || record.ProposedJournalEntry;
            const journalHeader = record.proposedJournalHeader || record.ProposedJournalHeader;
            const journalDetails = record.proposedJournalDetails || record.ProposedJournalDetails;

            if (record.proposedJournalHeaderId && record.proposedJournalHeaderId !== this.emptyGuid) {
                this.proposedJournalHeaderId = record.proposedJournalHeaderId;
            } else if (journalHeader?.id && journalHeader.id !== this.emptyGuid) {
                this.proposedJournalHeaderId = journalHeader.id;
            } else if (pj?.id && pj.id !== this.emptyGuid) {
                this.proposedJournalHeaderId = pj.id;
            } else {
                this.proposedJournalHeaderId = '';
            }

            if (Array.isArray(record.proposedJournalDetailIdList) && record.proposedJournalDetailIdList.length) {
                this.proposedJournalDetailIdList = record.proposedJournalDetailIdList;
            } else if (Array.isArray(journalDetails) && journalDetails.length) {
                this.proposedJournalDetailIdList = journalDetails.map(d => d.id || d.Id).filter(Boolean);
            } else if (Array.isArray(pj?.detailIds) && pj.detailIds.length) {
                this.proposedJournalDetailIdList = pj.detailIds;
            } else {
                this.proposedJournalDetailIdList = [];
            }

            this.loadedSnapshot = JSON.parse(JSON.stringify(this.entryForm));
            this.hydrateDropdownsFromEntry();
            this.clearValidationState();

            if (window.history.pushState && validId) {
                window.history.pushState({}, '', `/GeneralLedger/CreateImprest?id=${encodeURIComponent(validId)}`);
            }
        },

        async loadImprestById(id) {
            if (!id || id === this.emptyGuid) return;
            this.isFetching = true;
            try {
                let record = null;
                try {
                    const resp = await axios.get(`/GeneralLedger/GetImprestDetails?id=${encodeURIComponent(id)}`);
                    const raw = resp.data?.result || resp.data;
                    if (raw && (raw.imprestNo || raw.employeeId || raw.id)) {
                        record = raw;
                    }
                } catch (_) {
                    // fall back to list endpoints
                }

                if (!record) {
                    const end = new Date().toISOString().split('T')[0];
                    const startDate = new Date();
                    startDate.setFullYear(startDate.getFullYear() - 2);
                    const start = startDate.toISOString().split('T')[0];

                    const listResp = await axios.get(`/GeneralLedger/GetImprestDisbursements?startDate=${start}&endDate=${end}`);
                    const rawList = listResp.data?.result || [];
                    record = rawList.find(x => String(x.id).toLowerCase() === String(id).toLowerCase()) || null;
                }

                if (record) {
                    this.applyImprestRecord(record, id);
                } else {
                    this.toast('warning', 'Imprest record could not be found.');
                    this.newImprest();
                }
            } catch (err) {
                console.error('Failed to load imprest details:', err);
                this.toast('error', 'Unable to load imprest details.');
            } finally {
                this.isFetching = false;
            }
        },

        clearValidationState() {
            Object.keys(this.fieldErrors).forEach(k => {
                this.fieldErrors[k] = '';
            });
            const form = this.$refs.imprestForm;
            if (form) {
                form.querySelectorAll('input, select, textarea').forEach(el => {
                    el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
                    el.setAttribute('aria-invalid', 'false');
                    if (el.setCustomValidity) el.setCustomValidity('');
                    this.linkError(el, false);
                });
            }
            const announcer = document.getElementById('form-error-announcer');
            if (announcer) announcer.textContent = '';
        },

        linkError(el, shown) {
            const errorId = el?.dataset?.error;
            if (!errorId) return;
            const ids = (el.getAttribute('aria-describedby') || '')
                .split(/\s+/)
                .filter(id => id && id !== errorId);
            if (shown) ids.push(errorId);
            if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
            else el.removeAttribute('aria-describedby');
        },

        syncFieldAria(el) {
            if (!el || !el.checkValidity) return;
            const supportsUserInvalid = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('selector(:user-invalid)');
            const isValid = el.validity.valid;
            const isInvalid = supportsUserInvalid
                ? (el.matches(':user-invalid') || (!isValid && el.classList.contains('user-invalid-fallback')))
                : !isValid;

            if (isValid) {
                el.classList.remove('user-invalid-fallback');
            } else if (!supportsUserInvalid) {
                el.classList.add('user-invalid-fallback');
            }

            el.setAttribute('aria-invalid', isInvalid ? 'true' : 'false');
            this.linkError(el, isInvalid);
        },

        validateForm() {
            this.syncRetirementValidity();

            let firstInvalidEl = null;
            let firstMessage = '';

            // 1. Validate custom <w-select> controls
            const selectChecks = [
                { key: 'employeeId', id: 'employeeId', msg: 'Please select an employee.' },
                { key: 'imprestCategoryId', id: 'imprestCategoryId', msg: 'Please select an imprest category.' },
                { key: 'currencyId', id: 'currencyId', msg: 'Please select a currency.' },
                { key: 'creditAccountId', id: 'creditAccountId', msg: 'Please select a Bank G/L account.' },
                { key: 'debitAccountId', id: 'debitAccountId', msg: 'Please select a Debit G/L account.' },
            ];

            selectChecks.forEach(check => {
                if (!this.entryForm[check.key]) {
                    this.fieldErrors[check.key] = check.msg;
                    if (!firstInvalidEl) {
                        firstInvalidEl = document.getElementById(check.id);
                        firstMessage = check.msg;
                    }
                } else {
                    this.fieldErrors[check.key] = '';
                }
            });

            // 2. Validate native form controls
            const form = this.$refs.imprestForm;
            if (form) {
                const controls = [...form.querySelectorAll('input, select, textarea')];
                for (const el of controls) {
                    if (el.disabled || el.type === 'hidden') continue;
                    if (!el.checkValidity()) {
                        el.classList.add('user-invalid-fallback');
                        el.setAttribute('aria-invalid', 'true');
                        this.linkError(el, true);
                        if (!firstInvalidEl) {
                            firstInvalidEl = el;
                            firstMessage = el.validationMessage || 'Please review the highlighted fields.';
                        }
                    } else {
                        el.classList.remove('user-invalid-fallback');
                        el.setAttribute('aria-invalid', 'false');
                        this.linkError(el, false);
                    }
                }
            }

            if (firstInvalidEl) {
                firstInvalidEl.focus();
                const announcer = document.getElementById('form-error-announcer');
                if (announcer) announcer.textContent = firstMessage;
                this.toast('warning', firstMessage || 'Please fill in all required fields.');
                return false;
            }

            return true;
        },

        buildPayload() {
            const emp = this.findById(this.employeeList, this.entryForm.employeeId);
            const cat = this.findById(this.imprestCategoryList, this.entryForm.imprestCategoryId);
            const creditAcc = this.findById(this.bankGlDropdownOptions, this.entryForm.creditAccountId);
            const debitAcc = this.findById(this.accountsList, this.entryForm.debitAccountId);
            const ou = this.findById(this.costCenterHierarchyList, this.entryForm.ouId);
            const curr = this.findById(this.currencyList, this.entryForm.currencyId);

            const amount = Number(this.entryForm.amount) || 0;
            const balance = this.isEditing ? Number(this.entryForm.balance ?? amount) : amount;
            const buyRate = Number(this.entryForm.buyRate) || 1;
            const sellRate = Number(this.entryForm.sellRate) || buyRate;

            const proposedJournalEntriesObj = {
                id: (this.proposedJournalHeaderId && this.proposedJournalHeaderId !== this.emptyGuid) ? this.proposedJournalHeaderId : this.uuid(),
                detailIds: this.proposedJournalDetailIdList || [],
                isBalanced: Boolean(this.proposedJournalTotals.isBalanced),
                totalDebit: parseFloat(this.proposedJournalTotals.debit || 0),
                totalCredit: parseFloat(this.proposedJournalTotals.credit || 0),
                lines: this.proposedJournalEntries.map(l => ({
                    accountId: (l.accountId && l.accountId !== this.emptyGuid) ? l.accountId : this.emptyGuid,
                    accountDisplay: l.accountDisplay || '',
                    description: l.description || '',
                    debitAmount: parseFloat(l.debitAmount || 0),
                    creditAmount: parseFloat(l.creditAmount || 0),
                    ouId: (l.ouId && l.ouId !== this.emptyGuid) ? l.ouId : this.emptyGuid,
                    ouName: l.ouName && l.ouName !== '—' ? l.ouName : '',
                    referenceNumber: l.referenceNumber || '',
                    chequeNo: l.chequeNo || '',
                })),
            };

            const payload = {
                employeeId: this.entryForm.employeeId,
                employeeIdentifier: emp?.employeeIdentifier || this.entryForm.employeeIdentifier || '',
                employeeName: emp?.fullName || this.entryForm.employeeName || '',
                imprestCategoryId: this.entryForm.imprestCategoryId,
                imprestCategoryName: cat?.name || this.entryForm.imprestCategoryName || '',
                amount,
                balance,
                disbursementDate: this.entryForm.disbursementDate,
                expectedRetirementDate: this.entryForm.expectedRetirementDate,
                creditAccountId: this.entryForm.creditAccountId,
                creditAccountName: this.formatAccountDisplay(creditAcc) || this.entryForm.creditAccountName || '',
                paymentMethod: this.entryForm.paymentMethod || 'Cash',
                chequeNo: this.entryForm.paymentMethod === 'Cheque' ? (this.entryForm.chequeNo || '') : '',
                imprestNo: (this.entryForm.imprestNo || '').trim(),
                debitAccountId: this.entryForm.debitAccountId,
                debitAccountName: this.formatAccountDisplay(debitAcc) || this.entryForm.debitAccountName || '',
                referenceNo: (this.entryForm.referenceNo || '').trim(),
                description: (this.entryForm.description || '').trim(),
                ouId: (this.entryForm.ouId && this.entryForm.ouId !== this.emptyGuid) ? this.entryForm.ouId : this.emptyGuid,
                ouName: ou?.name || this.entryForm.ouName || '',
                currencyId: this.entryForm.currencyId,
                currencyName: curr?.currencyName || this.entryForm.currencyName || '',
                currencyCode: curr?.currencyCode || this.entryForm.currencyCode || 'GHS',
                buyRate,
                sellRate,
                postedToGL: Boolean(this.entryForm.postedToGL),
                proposedJournalEntries: proposedJournalEntriesObj,
            };

            if (this.isEditing && this.entryForm.id && this.entryForm.id !== this.emptyGuid) {
                payload.id = this.entryForm.id;
            }

            return payload;
        },

        extractApiError(data, fallbackMsg) {
            if (!data) return fallbackMsg;
            if (typeof data.error === 'string' && data.error.trim()) return data.error;
            if (data.error?.message) return data.error.message;
            if (typeof data.message === 'string' && data.message.trim()) return data.message;
            return fallbackMsg;
        },

        async saveImprest() {
            if (this.isLoading || this.isReadOnly) return;
            if (!this.validateForm()) return;

            this.isLoading = true;
            try {
                const payload = this.buildPayload();
                const endpoint = this.isEditing && this.entryForm.id
                    ? `/GeneralLedger/UpdateImprest?id=${this.entryForm.id}`
                    : '/GeneralLedger/CreateImprest';

                const resp = await axios.post(endpoint, payload);
                const data = resp.data;

                if (data && data.success === false) {
                    const errMsg = this.extractApiError(data, `Unable to ${this.isEditing ? 'update' : 'create'} imprest.`);
                    this.toast('error', errMsg);
                    return;
                }

                if (!this.isEditing && this.currentSystemNumber && this.entryForm.imprestNo === this.generatedImprestNo) {
                    try {
                        const updatedSn = {
                            ...this.currentSystemNumber,
                            lastNo: (parseInt(this.currentSystemNumber.lastNo, 10) || 0) + 1,
                        };
                        await axios.post('/SharedResource/UpdateSystemNumber', updatedSn);
                    } catch (snErr) {
                        console.warn('Unable to increment imprest system number:', snErr);
                    }
                }

                this.toast('success', `Imprest ${this.isEditing ? 'updated' : 'created'} successfully.`);
                setTimeout(() => {
                    this.goToListing();
                }, 1100);
            } catch (err) {
                console.error('Error saving imprest:', err);
                const errMsg = this.extractApiError(err?.response?.data, `Unable to ${this.isEditing ? 'update' : 'create'} imprest.`);
                this.toast('error', errMsg);
            } finally {
                this.isLoading = false;
            }
        },

        async deleteImprest() {
            if (!this.isEditing || !this.entryForm.id || this.entryForm.postedToGL || this.isLoading) return;

            const confirm = await Swal.fire({
                title: 'Delete Imprest?',
                html: `Are you sure you want to delete Imprest <strong>#${this.entryForm.imprestNo || this.entryForm.id}</strong>?`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc2626',
                cancelButtonColor: '#64748b',
                confirmButtonText: 'Yes, delete',
                cancelButtonText: 'Cancel',
            });
            if (!confirm.isConfirmed) return;

            this.isLoading = true;
            try {
                const resp = await axios.delete(`/GeneralLedger/DeleteImprest?id=${encodeURIComponent(this.entryForm.id)}`);
                if (resp.data && resp.data.success === false) {
                    this.toast('error', this.extractApiError(resp.data, 'Unable to delete imprest.'));
                    return;
                }
                this.toast('success', 'Imprest deleted successfully.');
                this.goToListing();
            } catch (err) {
                console.error('Error deleting imprest:', err);
                this.toast('error', 'Unable to delete imprest.');
            } finally {
                this.isLoading = false;
            }
        },

        async postImprest() {
            if (!this.isEditing || !this.entryForm.id || this.entryForm.postedToGL || this.isLoading) return;

            const confirm = await Swal.fire({
                title: 'Post Imprest Disbursement?',
                html: `Are you sure you want to post Imprest <strong>#${this.entryForm.imprestNo || this.entryForm.id}</strong> to the general ledger?<br><span class="text-xs text-slate-500">Posted records cannot be edited or deleted.</span>`,
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#059669',
                cancelButtonColor: '#64748b',
                confirmButtonText: 'Yes, Post',
                cancelButtonText: 'Cancel',
            });
            if (!confirm.isConfirmed) return;

            this.isLoading = true;
            try {
                const resp = await axios.post('/GeneralLedger/PostImprest', { ids: [this.entryForm.id] });
                const data = resp.data;
                if (data && (data.success === false || data.isSuccessful === false)) {
                    this.toast('error', this.extractApiError(data, 'Unable to post imprest disbursement.'));
                    return;
                }

                this.entryForm.postedToGL = true;
                if (this.loadedSnapshot) {
                    this.loadedSnapshot.postedToGL = true;
                }
                this.toast('success', 'Imprest disbursement posted to GL successfully.');
            } catch (err) {
                console.error('Error posting imprest:', err);
                const errMsg = this.extractApiError(err?.response?.data, 'Unable to post imprest disbursement.');
                this.toast('error', errMsg);
            } finally {
                this.isLoading = false;
            }
        },

        revertForm() {
            if (this.isEditing && this.entryForm.id) {
                if (this.loadedSnapshot) {
                    this.applyImprestRecord(this.loadedSnapshot, this.entryForm.id);
                } else {
                    this.loadImprestById(this.entryForm.id);
                }
            } else {
                this.newImprest();
            }
        },

        async initEntryData() {
            try {
                const resp = await axios.get('/GeneralLedger/InitImprestEntry');
                const data = resp.data || {};

                if (data.currentUser) {
                    this.currentUser = data.currentUser;
                }

                if (data.imprestSystemNumber) {
                    this.currentSystemNumber = data.imprestSystemNumber;
                } else if (Array.isArray(data.systemNumbers)) {
                    this.currentSystemNumber = data.systemNumbers.find(s =>
                        s.key && s.key.toLowerCase().includes('imprest')
                    ) || null;
                }

                if (Array.isArray(data.accounts)) {
                    this.accountsList = data.accounts.map(a => ({
                        id: a.id,
                        accountNo: a.accountNo ?? a.accountNumber ?? '',
                        accountName: a.accountName || a.name || '',
                        accountIdentifier: a.accountIdentifier || `${a.accountNo ?? a.accountNumber ?? ''} - ${a.accountName || a.name || ''}`,
                        accountControlName: a.accountControlName || '',
                        accountHeadName: a.accountHeadName || a.category || '',
                        currencyId: a.currencyId || '',
                    })).sort((a, b) => String(a.accountNo ?? '').localeCompare(String(b.accountNo ?? '')));
                }

                if (Array.isArray(data.bankGlAccounts) && data.bankGlAccounts.length) {
                    this.bankGlAccountsList = data.bankGlAccounts.map(a => ({
                        id: a.id,
                        accountNo: a.accountNo ?? a.accountNumber ?? '',
                        accountName: a.accountName || a.name || '',
                        accountIdentifier: a.accountIdentifier || `${a.accountNo ?? a.accountNumber ?? ''} - ${a.accountName || a.name || ''}`,
                        accountControlName: a.accountControlName || '',
                        accountHeadName: a.accountHeadName || '',
                        currencyId: a.currencyId || '',
                    })).sort((a, b) => String(a.accountNo ?? '').localeCompare(String(b.accountNo ?? '')));
                } else {
                    this.bankGlAccountsList = this.accountsList.filter(a =>
                        (a.accountName && (a.accountName.toLowerCase().includes('bank') || a.accountName.toLowerCase().includes('cash'))) ||
                        String(a.accountNo).startsWith('10') ||
                        String(a.accountNo).startsWith('11') ||
                        String(a.accountNo).startsWith('12')
                    );
                }

                if (Array.isArray(data.imprestCategories)) {
                    this.imprestCategoryList = data.imprestCategories;
                }

                if (Array.isArray(data.employees)) {
                    this.employeeList = data.employees.map(e => {
                        const fullName = [e.lastName, e.firstName, e.otherName].filter(Boolean).join(' ').trim()
                            || e.employeeName
                            || e.name
                            || 'Unnamed Employee';
                        const displayName = e.employeeIdentifier
                            ? `${fullName} - ${e.employeeIdentifier}`
                            : fullName;
                        return {
                            ...e,
                            fullName,
                            displayName,
                        };
                    });
                }

                if (Array.isArray(data.currencies)) {
                    this.currencyList = data.currencies.map(c => ({
                        ...c,
                        displayName: c.currencyCode ? `${c.currencyName || c.name} (${c.currencyCode})` : (c.currencyName || c.name),
                    }));
                }

                if (Array.isArray(data.costCenters)) {
                    this.costCenterList = data.costCenters;
                    this.costCenterHierarchyList = this.buildCostCenterHierarchy(data.costCenters);
                }

                if (data.defaultGlNumbers) {
                    this.defaultGlSetup = Array.isArray(data.defaultGlNumbers)
                        ? data.defaultGlNumbers[0]
                        : data.defaultGlNumbers;
                }
            } catch (err) {
                console.error('Error initialising imprest entry:', err);
                this.toast('error', 'Unable to load imprest reference data.');
            }
        },

        bindFormInteractionListeners() {
            const form = this.$refs.imprestForm;
            if (!form || form.dataset.validationBound === 'true') return;
            form.dataset.validationBound = 'true';

            form.addEventListener('blur', (e) => {
                if (e.target.matches?.('input, select, textarea')) {
                    this.syncFieldAria(e.target);
                }
            }, true);

            form.addEventListener('input', (e) => {
                if (e.target.matches?.('input, select, textarea') && e.target.hasAttribute('aria-invalid')) {
                    this.syncFieldAria(e.target);
                }
            });

            form.addEventListener('change', (e) => {
                if (e.target.matches?.('input, select, textarea')) {
                    this.syncFieldAria(e.target);
                }
            }, true);
        },

        handleEscapeKey(e) {
            if (e.key === 'Escape' && this.accountLookup.open) {
                e.preventDefault();
                this.closeAccountLookup();
            }
        },

        toast(type, message) {
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: type === 'error' ? 'error' : (type === 'warning' ? 'warning' : 'success'),
                    title: message,
                    showConfirmButton: false,
                    timer: 3500,
                    timerProgressBar: true,
                });
            } else {
                alert(message);
            }
        },
    },

    async mounted() {
        document.addEventListener('keydown', this.handleEscapeKey);

        const urlParams = new URLSearchParams(window.location.search);
        const queryId = urlParams.get('id');
        const container = document.getElementById('app');
        const datasetId = container?.dataset?.imprestId;
        const rawTargetId = queryId || datasetId;
        const targetId = (rawTargetId && rawTargetId !== this.emptyGuid && rawTargetId.trim() !== '')
            ? rawTargetId.trim()
            : null;

        if (targetId) {
            this.isEditing = true;
            this.entryForm.id = targetId;
        }

        this.isShimmerLoading = true;
        try {
            await this.initEntryData();

            if (targetId) {
                await this.loadImprestById(targetId);
            } else {
                this.newImprest();
            }
        } catch (err) {
            console.error('Initialization error on CreateImprest page:', err);
        } finally {
            this.isShimmerLoading = false;
            this.$nextTick(() => {
                this.bindFormInteractionListeners();
            });
        }
    },

    beforeUnmount() {
        document.removeEventListener('keydown', this.handleEscapeKey);
    },
});

if (typeof WSelectPlugin !== 'undefined') {
    app.use(WSelectPlugin);
}

app.mount('#app');
