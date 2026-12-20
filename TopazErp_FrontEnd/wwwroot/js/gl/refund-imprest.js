/**
 * General Ledger - Imprest Refund Entry / Edit (Vue 3)
 * Dual-mode page:
 *   /GeneralLedger/RefundImprest?imprestId=<guid> (new refund for a disbursement)
 *   /GeneralLedger/RefundImprest?id=<guid>        (edit / view existing refund)
 * Listing lives on /GeneralLedger/Imprests?tab=refunds.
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

            // Foundational imprest details fetched from GetImprestDetails
            imprestDetails: null,

            // Server-loaded lookups
            accountsList: [],
            bankGlAccountsList: [],
            imprestAssetAccounts: [],
            currencyList: [],
            employeeList: [],
            existingRefundsList: [],
            defaultGlSetup: null,
            currentUser: '',

            selectedExistingRefundId: '',
            loadedSnapshot: null,

            // Validation errors for custom <w-select> controls
            fieldErrors: {
                currencyId: '',
                authorizedBy: '',
                creditAccountId: '',
                debitAccountId: '',
            },

            // Form state matching ImprestRefund DTO
            entryForm: {
                id: null,
                imprestId: '',
                imprestNo: '',
                employeeId: '',
                employeeName: '',
                refundDate: todayStr,
                amount: null,
                currencyId: '',
                currencyCode: 'GHS',
                currencyName: 'Ghana Cedi',
                rate: 1.0000,
                authorizedBy: '',
                authorizedByName: '',
                refundType: 'Company Refund Employee',
                receiptDate: todayStr,
                receiptNo: '',
                refundReceivedBy: '',
                debitAccountId: '',
                debitAccountName: '',
                creditAccountId: '',
                creditAccountName: '',
                notes: '',
                postedToGL: false,
            },
        };
    },

    computed: {
        isReadOnly() {
            return Boolean(this.isEditing && this.entryForm.postedToGL);
        },

        imprestCurrencyCode() {
            return this.imprestDetails?.currencyCode || this.entryForm.currencyCode || 'GHS';
        },

        imprestOutstanding() {
            if (!this.imprestDetails) return 0;
            return this.imprestDetails.balance != null
                ? Number(this.imprestDetails.balance)
                : Number(this.imprestDetails.amount || 0);
        },

        currencyCode() {
            return this.entryForm.currencyCode || this.imprestCurrencyCode || 'GHS';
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

        imprestAssetDropdownOptions() {
            if (!this.imprestAssetAccounts.length) return this.accountsList;
            const assetIds = new Set(this.imprestAssetAccounts.map(a => String(a.id).toLowerCase()));
            const others = this.accountsList.filter(a => !assetIds.has(String(a.id).toLowerCase()));
            return [...this.imprestAssetAccounts, ...others];
        },

        creditAccountDropdownOptions() {
            return this.entryForm.refundType === 'Company Refund Employee'
                ? this.bankGlDropdownOptions
                : this.imprestAssetDropdownOptions;
        },

        debitAccountDropdownOptions() {
            return this.entryForm.refundType === 'Company Refund Employee'
                ? this.imprestAssetDropdownOptions
                : this.bankGlDropdownOptions;
        },

        imprestRefundsForSelected() {
            const targetId = this.entryForm.imprestId || this.imprestDetails?.id;
            if (!targetId) return [];
            const normalized = String(targetId).toLowerCase();
            return this.existingRefundsList.filter(r =>
                String(r.imprestId || '').toLowerCase() === normalized
            );
        },

        availableToRefund() {
            const outstanding = this.imprestOutstanding;
            if (this.isEditing && this.loadedSnapshot && !this.loadedSnapshot.postedToGL) {
                const sameImprest = String(this.loadedSnapshot.imprestId || '').toLowerCase() === String(this.entryForm.imprestId || '').toLowerCase();
                if (sameImprest && this.loadedSnapshot.refundType === 'Employee Refund Company') {
                    return Math.round((outstanding + (Number(this.loadedSnapshot.amount) || 0) + Number.EPSILON) * 100) / 100;
                }
            }
            return outstanding;
        },

        remainingBalance() {
            const amt = Number(this.entryForm.amount) || 0;
            const next = this.entryForm.refundType === 'Employee Refund Company'
                ? this.availableToRefund - amt
                : this.imprestOutstanding + amt;
            return Math.round((next + Number.EPSILON) * 100) / 100;
        },

        exceedsOutstanding() {
            if (!this.imprestDetails) return false;
            if (this.entryForm.refundType !== 'Employee Refund Company') return false;
            if (this.availableToRefund <= 0) return false;
            return (Number(this.entryForm.amount) || 0) - this.availableToRefund > 0.009;
        },

        proposedJournalEntries() {
            const amt = parseFloat(this.entryForm.amount || 0);
            if (!(amt > 0) && !this.entryForm.debitAccountId && !this.entryForm.creditAccountId) {
                return [];
            }

            const lines = [];
            const ouId = (this.imprestDetails?.ouId && this.imprestDetails.ouId !== this.emptyGuid)
                ? this.imprestDetails.ouId
                : this.emptyGuid;
            const ouName = this.imprestDetails?.ouName || '—';
            const impNo = this.entryForm.imprestNo || this.imprestDetails?.imprestNo || '';
            const typeLabel = this.entryForm.refundType || 'Imprest refund';
            const baseDesc = this.entryForm.notes?.trim()
                ? `${typeLabel}${impNo ? ` (${impNo})` : ''} — ${this.entryForm.notes.trim()}`
                : `${typeLabel}${impNo ? ` (${impNo})` : ''}`;

            if (this.entryForm.debitAccountId || amt > 0) {
                const debitAcc = this.findById(this.accountsList, this.entryForm.debitAccountId);
                lines.push({
                    accountId: this.entryForm.debitAccountId || this.emptyGuid,
                    accountDisplay: this.formatAccountDisplay(debitAcc) || this.entryForm.debitAccountName || '—',
                    description: baseDesc,
                    ouId,
                    ouName,
                    referenceNumber: this.entryForm.receiptNo || impNo,
                    chequeNo: '',
                    debitAmount: amt > 0 ? amt : 0,
                    creditAmount: 0,
                });
            }

            if (this.entryForm.creditAccountId || amt > 0) {
                const creditAcc = this.findById(this.accountsList, this.entryForm.creditAccountId);
                lines.push({
                    accountId: this.entryForm.creditAccountId || this.emptyGuid,
                    accountDisplay: this.formatAccountDisplay(creditAcc) || this.entryForm.creditAccountName || '—',
                    description: baseDesc,
                    ouId,
                    ouName,
                    referenceNumber: this.entryForm.receiptNo || impNo,
                    chequeNo: '',
                    debitAmount: 0,
                    creditAmount: amt > 0 ? amt : 0,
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
            const hasAccounts = Boolean(this.entryForm.debitAccountId && this.entryForm.creditAccountId);
            const isBalanced = hasAccounts && Math.abs(debit - credit) < 0.009 && debit > 0;
            return { debit, credit, isBalanced };
        },
    },

    methods: {
        goToListing() {
            window.location.href = '/GeneralLedger/Imprests?tab=refunds';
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

        formatDisplayDate(val) {
            if (!val) return '—';
            const datePart = String(val).split('T')[0];
            const parsed = new Date(`${datePart}T00:00:00`);
            if (isNaN(parsed.getTime())) return datePart;
            return parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        },

        useFullOutstandingBalance() {
            if (this.isReadOnly || this.availableToRefund <= 0) return;
            this.entryForm.amount = this.availableToRefund;
        },

        onCurrencyChange() {
            this.fieldErrors.currencyId = '';
            const curr = this.findById(this.currencyList, this.entryForm.currencyId);
            if (curr) {
                this.entryForm.currencyName = curr.currencyName || curr.name || '';
                this.entryForm.currencyCode = curr.currencyCode || curr.code || 'GHS';
                const rateVal = Number(curr.buyRate || curr.rate || curr.sellRate || 1.0000);
                this.entryForm.rate = rateVal > 0 ? rateVal : 1.0000;
            }
        },

        onAuthorizedByChange() {
            this.fieldErrors.authorizedBy = '';
            const emp = this.findById(this.employeeList, this.entryForm.authorizedBy);
            this.entryForm.authorizedByName = emp ? (emp.fullName || emp.displayName || '') : '';
        },

        onCreditAccountChange() {
            this.fieldErrors.creditAccountId = '';
            const acc = this.findById(this.accountsList, this.entryForm.creditAccountId);
            this.entryForm.creditAccountName = acc ? this.formatAccountDisplay(acc) : '';
        },

        onDebitAccountChange() {
            this.fieldErrors.debitAccountId = '';
            const acc = this.findById(this.accountsList, this.entryForm.debitAccountId);
            this.entryForm.debitAccountName = acc ? this.formatAccountDisplay(acc) : '';
        },

        applyPostingDefaultsForRefundType() {
            const imprest = this.imprestDetails;
            const bankAccId = (imprest?.creditAccountId && imprest.creditAccountId !== this.emptyGuid)
                ? imprest.creditAccountId
                : '';
            const imprestAccId = (imprest?.debitAccountId && imprest.debitAccountId !== this.emptyGuid)
                ? imprest.debitAccountId
                : (this.defaultGlSetup?.imprestGlAccountId && this.defaultGlSetup.imprestGlAccountId !== this.emptyGuid
                    ? this.defaultGlSetup.imprestGlAccountId
                    : '');

            if (this.entryForm.refundType === 'Company Refund Employee') {
                this.entryForm.creditAccountId = bankAccId;
                this.entryForm.debitAccountId = imprestAccId;
                if (!this.isEditing || !this.entryForm.refundReceivedBy) {
                    this.entryForm.refundReceivedBy = imprest?.employeeName || this.currentUser || '';
                }
            } else {
                this.entryForm.debitAccountId = bankAccId;
                this.entryForm.creditAccountId = imprestAccId;
                if (!this.isEditing || !this.entryForm.refundReceivedBy) {
                    this.entryForm.refundReceivedBy = this.currentUser || 'Administrator';
                }
            }

            this.onCreditAccountChange();
            this.onDebitAccountChange();
        },

        onRefundTypeChange() {
            if (this.isReadOnly) return;

            if (this.entryForm.refundType === 'Company Refund Employee') {
                this.entryForm.refundReceivedBy = this.imprestDetails?.employeeName || this.currentUser || '';
            } else {
                this.entryForm.refundReceivedBy = this.currentUser || 'Administrator';
                if (!this.entryForm.amount && this.availableToRefund > 0) {
                    this.entryForm.amount = this.availableToRefund;
                }
            }

            this.applyPostingDefaultsForRefundType();
        },

        async fetchImprestDetails(imprestId) {
            if (!imprestId || imprestId === this.emptyGuid) return null;
            try {
                const resp = await axios.get(`/GeneralLedger/GetImprestDetails?id=${encodeURIComponent(imprestId)}`);
                const details = resp.data?.result || null;
                if (details) {
                    this.imprestDetails = details;
                    return details;
                }
            } catch (err) {
                console.error('Error calling GetImprestDetails:', err);
                this.toast('error', 'Unable to retrieve imprest details.');
            }
            return null;
        },

        applyImprestDefaultsToForm(imprest) {
            if (!imprest) return;
            this.entryForm.imprestId = imprest.id || this.entryForm.imprestId;
            this.entryForm.imprestNo = imprest.imprestNo || '';
            this.entryForm.employeeId = (imprest.employeeId && imprest.employeeId !== this.emptyGuid) ? imprest.employeeId : '';
            this.entryForm.employeeName = imprest.employeeName || imprest.employeeIdentifier || '';

            const outstanding = imprest.balance != null ? Number(imprest.balance) : Number(imprest.amount || 0);
            if (!this.isEditing && outstanding > 0 && this.entryForm.refundType === 'Employee Refund Company') {
                this.entryForm.amount = Math.round((outstanding + Number.EPSILON) * 100) / 100;
            }

            if (imprest.currencyId && imprest.currencyId !== this.emptyGuid) {
                this.entryForm.currencyId = imprest.currencyId;
                this.onCurrencyChange();
                if (Number(imprest.buyRate) > 0) {
                    this.entryForm.rate = Number(imprest.buyRate);
                }
            }

            this.applyPostingDefaultsForRefundType();
        },

        async onSelectExistingRefund() {
            if (!this.selectedExistingRefundId) {
                this.newRefund();
                return;
            }
            await this.loadRefundById(this.selectedExistingRefundId);
        },

        newRefund() {
            const targetImprest = this.imprestDetails;
            const preservedImpId = targetImprest?.id || this.entryForm.imprestId || '';

            this.isEditing = false;
            this.selectedExistingRefundId = '';
            this.loadedSnapshot = null;
            this.proposedJournalHeaderId = '';
            this.proposedJournalDetailIdList = [];
            this.clearValidationState();

            const todayStr = new Date().toISOString().split('T')[0];

            this.entryForm = {
                id: null,
                imprestId: preservedImpId,
                imprestNo: targetImprest?.imprestNo || '',
                employeeId: targetImprest?.employeeId || '',
                employeeName: targetImprest?.employeeName || '',
                refundDate: todayStr,
                amount: null,
                currencyId: '',
                currencyCode: 'GHS',
                currencyName: 'Ghana Cedi',
                rate: 1.0000,
                authorizedBy: '',
                authorizedByName: '',
                refundType: 'Company Refund Employee',
                receiptDate: todayStr,
                receiptNo: '',
                refundReceivedBy: targetImprest?.employeeName || this.currentUser || '',
                debitAccountId: '',
                debitAccountName: '',
                creditAccountId: '',
                creditAccountName: '',
                notes: '',
                postedToGL: false,
            };

            if (this.currencyList.length > 0) {
                const defCurr = this.currencyList.find(c =>
                    c.isDefault ||
                    (c.currencyCode && c.currencyCode.toUpperCase() === 'GHS') ||
                    (c.currencyName && c.currencyName.toLowerCase().includes('cedi'))
                ) || this.currencyList[0];

                if (defCurr) {
                    this.entryForm.currencyId = defCurr.id;
                    this.onCurrencyChange();
                }
            }

            if (targetImprest) {
                this.applyImprestDefaultsToForm(targetImprest);
            }

            if (window.history.pushState) {
                const targetUrl = preservedImpId
                    ? `/GeneralLedger/RefundImprest?imprestId=${encodeURIComponent(preservedImpId)}`
                    : '/GeneralLedger/RefundImprest';
                window.history.pushState({}, '', targetUrl);
            }
        },

        hydrateDropdowns() {
            if (this.entryForm.currencyId) {
                const curr = this.findById(this.currencyList, this.entryForm.currencyId);
                if (curr) {
                    this.entryForm.currencyId = curr.id;
                    this.entryForm.currencyCode = curr.currencyCode || this.entryForm.currencyCode;
                    this.entryForm.currencyName = curr.currencyName || this.entryForm.currencyName;
                }
            }

            if (this.entryForm.authorizedBy) {
                const emp = this.findById(this.employeeList, this.entryForm.authorizedBy);
                if (emp) {
                    this.entryForm.authorizedBy = emp.id;
                    this.entryForm.authorizedByName = emp.fullName || emp.displayName || '';
                }
            }

            if (this.entryForm.creditAccountId) {
                const creditAcc = this.findById(this.accountsList, this.entryForm.creditAccountId);
                if (creditAcc) {
                    this.entryForm.creditAccountId = creditAcc.id;
                    this.entryForm.creditAccountName = this.formatAccountDisplay(creditAcc);
                }
            }

            if (this.entryForm.debitAccountId) {
                const debitAcc = this.findById(this.accountsList, this.entryForm.debitAccountId);
                if (debitAcc) {
                    this.entryForm.debitAccountId = debitAcc.id;
                    this.entryForm.debitAccountName = this.formatAccountDisplay(debitAcc);
                }
            }
        },

        async applyRefundRecord(record, fallbackId = null) {
            if (!record) return;
            this.isEditing = true;
            const validId = (record.id && record.id !== this.emptyGuid) ? record.id : fallbackId;
            this.selectedExistingRefundId = validId || '';

            const pj = record.proposedJournalEntries || record.ProposedJournalEntries || record.proposedJournalEntry;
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

            const todayStr = new Date().toISOString().split('T')[0];
            const refDate = record.refundDate ? String(record.refundDate).split('T')[0] : todayStr;
            const rctDate = record.receiptDate ? String(record.receiptDate).split('T')[0] : refDate;

            const targetImprestId = (record.imprestId && record.imprestId !== this.emptyGuid) ? record.imprestId : '';
            if (targetImprestId && (!this.imprestDetails || String(this.imprestDetails.id).toLowerCase() !== String(targetImprestId).toLowerCase())) {
                await this.fetchImprestDetails(targetImprestId);
            }

            this.entryForm = {
                id: validId,
                imprestId: targetImprestId,
                imprestNo: record.imprestNo || this.imprestDetails?.imprestNo || '',
                employeeId: (record.employeeId && record.employeeId !== this.emptyGuid) ? record.employeeId : (this.imprestDetails?.employeeId || ''),
                employeeName: record.employeeName || this.imprestDetails?.employeeName || '',
                refundDate: refDate,
                amount: Number(record.amount || 0) || null,
                currencyId: (record.currencyId && record.currencyId !== this.emptyGuid) ? record.currencyId : '',
                currencyCode: record.currencyCode || this.imprestDetails?.currencyCode || 'GHS',
                currencyName: record.currencyName || this.imprestDetails?.currencyName || 'Ghana Cedi',
                rate: Number(record.rate) > 0 ? Number(record.rate) : 1.0000,
                authorizedBy: (record.authorizedBy && record.authorizedBy !== this.emptyGuid) ? record.authorizedBy : '',
                authorizedByName: record.authorizedByName || '',
                refundType: record.refundType || 'Company Refund Employee',
                receiptDate: rctDate,
                receiptNo: record.receiptNo || '',
                refundReceivedBy: record.refundReceivedBy || this.currentUser || 'Administrator',
                debitAccountId: (record.debitAccountId && record.debitAccountId !== this.emptyGuid) ? record.debitAccountId : '',
                debitAccountName: record.debitAccountName || '',
                creditAccountId: (record.creditAccountId && record.creditAccountId !== this.emptyGuid) ? record.creditAccountId : '',
                creditAccountName: record.creditAccountName || '',
                notes: record.notes || '',
                postedToGL: Boolean(record.postedToGL),
            };

            this.loadedSnapshot = JSON.parse(JSON.stringify(this.entryForm));
            this.hydrateDropdowns();
            this.clearValidationState();

            if (window.history.pushState && validId) {
                window.history.pushState({}, '', `/GeneralLedger/RefundImprest?id=${encodeURIComponent(validId)}`);
            }
        },

        async loadRefundById(id) {
            if (!id || id === this.emptyGuid) return;
            this.isFetching = true;
            try {
                let record = null;
                try {
                    const resp = await axios.get(`/GeneralLedger/GetImprestRefundDetails?id=${encodeURIComponent(id)}`);
                    const raw = resp.data?.result || resp.data;
                    if (raw && (raw.imprestId || raw.id)) {
                        record = raw;
                    }
                } catch (_) {}

                if (!record) {
                    record = this.findById(this.existingRefundsList, id);
                }

                if (record) {
                    await this.applyRefundRecord(record, id);
                } else {
                    this.toast('warning', 'Imprest refund record could not be found.');
                }
            } catch (err) {
                console.error('Error loading imprest refund:', err);
                this.toast('error', 'Unable to load imprest refund details.');
            } finally {
                this.isFetching = false;
            }
        },

        clearValidationState() {
            Object.keys(this.fieldErrors).forEach(k => {
                this.fieldErrors[k] = '';
            });
            const form = this.$refs.refundForm;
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
            if (!this.entryForm.imprestId) {
                this.toast('warning', 'Imprest details are required before saving a refund.');
                return false;
            }

            let firstInvalidEl = null;
            let firstMessage = '';

            const selectChecks = [
                { key: 'currencyId', id: 'currencyId', msg: 'Please select a currency.' },
                { key: 'authorizedBy', id: 'authorizedBy', msg: 'Please select who authorized this refund.' },
                { key: 'creditAccountId', id: 'creditAccountId', msg: 'Please select a Credit G/L account.' },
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

            const form = this.$refs.refundForm;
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

            if (String(this.entryForm.debitAccountId).toLowerCase() === String(this.entryForm.creditAccountId).toLowerCase()) {
                this.toast('warning', 'Credit G/L and Debit G/L cannot be the same account.');
                return false;
            }

            if (this.exceedsOutstanding) {
                this.toast('warning', `Refund amount (${this.formatNumber(this.entryForm.amount)}) exceeds available balance (${this.formatNumber(this.availableToRefund)}).`);
                return false;
            }

            return true;
        },

        buildPayload() {
            const validRefundId = (this.isEditing && this.entryForm.id && this.entryForm.id !== this.emptyGuid)
                ? this.entryForm.id
                : null;

            return {
                id: validRefundId || this.emptyGuid,
                imprestId: this.entryForm.imprestId,
                employeeId: (this.entryForm.employeeId && this.entryForm.employeeId !== this.emptyGuid)
                    ? this.entryForm.employeeId
                    : (this.imprestDetails?.employeeId || this.emptyGuid),
                refundDate: this.entryForm.refundDate,
                amount: Number(this.entryForm.amount) || 0,
                currencyId: this.entryForm.currencyId,
                rate: Number(this.entryForm.rate) || 1,
                authorizedBy: (this.entryForm.authorizedBy && this.entryForm.authorizedBy !== this.emptyGuid)
                    ? this.entryForm.authorizedBy
                    : null,
                refundType: this.entryForm.refundType || 'Company Refund Employee',
                receiptDate: this.entryForm.receiptDate || this.entryForm.refundDate,
                receiptNo: (this.entryForm.receiptNo || '').trim(),
                refundReceivedBy: (this.entryForm.refundReceivedBy || '').trim(),
                debitAccountId: this.entryForm.debitAccountId,
                creditAccountId: this.entryForm.creditAccountId,
                notes: (this.entryForm.notes || '').trim(),
                postedToGL: Boolean(this.entryForm.postedToGL),
            };
        },

        extractApiError(data, fallbackMsg) {
            if (!data) return fallbackMsg;
            if (typeof data.error === 'string' && data.error.trim()) return data.error;
            if (data.error?.message) return data.error.message;
            if (typeof data.message === 'string' && data.message.trim()) return data.message;
            return fallbackMsg;
        },

        async saveRefund() {
            if (this.isLoading || this.isReadOnly) return;
            if (!this.validateForm()) return;

            this.isLoading = true;
            try {
                const payload = this.buildPayload();
                const endpoint = this.isEditing && this.entryForm.id
                    ? `/GeneralLedger/UpdateImprestRefund?id=${encodeURIComponent(this.entryForm.id)}`
                    : '/GeneralLedger/CreateImprestRefund';

                const resp = await axios.post(endpoint, payload);
                const data = resp.data;

                if (data && data.success === false) {
                    const errMsg = this.extractApiError(data, `Unable to ${this.isEditing ? 'update' : 'save'} imprest refund.`);
                    this.toast('error', errMsg);
                    return;
                }

                this.toast('success', `Imprest refund ${this.isEditing ? 'updated' : 'saved'} successfully.`);
                setTimeout(() => {
                    this.goToListing();
                }, 1100);
            } catch (err) {
                console.error('Error saving imprest refund:', err);
                const errMsg = this.extractApiError(err?.response?.data, `Unable to ${this.isEditing ? 'update' : 'save'} imprest refund.`);
                this.toast('error', errMsg);
            } finally {
                this.isLoading = false;
            }
        },

        async postRefund() {
            if (!this.isEditing || !this.entryForm.id || this.entryForm.postedToGL || this.isLoading) return;

            const confirm = await Swal.fire({
                title: 'Post Imprest Refund?',
                text: 'Posted imprest refunds will affect the general ledger permanently.',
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
                const resp = await axios.post('/GeneralLedger/PostImprestRefund', { ids: [this.entryForm.id] });
                const data = resp.data;
                if (data && (data.success === false || data.isSuccessful === false)) {
                    this.toast('error', this.extractApiError(data, 'Unable to post imprest refund.'));
                    return;
                }

                this.entryForm.postedToGL = true;
                if (this.loadedSnapshot) this.loadedSnapshot.postedToGL = true;
                this.toast('success', 'Imprest refund posted to GL successfully.');
            } catch (err) {
                console.error('Error posting imprest refund:', err);
                this.toast('error', this.extractApiError(err?.response?.data, 'Unable to post imprest refund.'));
            } finally {
                this.isLoading = false;
            }
        },

        async deleteRefund() {
            if (!this.isEditing || !this.entryForm.id || this.entryForm.postedToGL || this.isLoading) return;

            const confirm = await Swal.fire({
                title: 'Delete Imprest Refund?',
                text: 'This action cannot be undone.',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc2626',
                cancelButtonColor: '#64748b',
                confirmButtonText: 'Yes, Delete',
                cancelButtonText: 'Cancel',
            });
            if (!confirm.isConfirmed) return;

            this.isLoading = true;
            try {
                const resp = await axios.delete(`/GeneralLedger/DeleteImprestRefund?id=${encodeURIComponent(this.entryForm.id)}`);
                if (resp.data && resp.data.success === false) {
                    this.toast('error', this.extractApiError(resp.data, 'Unable to delete imprest refund.'));
                    return;
                }
                this.toast('success', 'Imprest refund deleted successfully.');
                this.goToListing();
            } catch (err) {
                console.error('Error deleting imprest refund:', err);
                this.toast('error', 'Unable to delete imprest refund.');
            } finally {
                this.isLoading = false;
            }
        },

        revertForm() {
            if (this.isEditing && this.entryForm.id) {
                if (this.loadedSnapshot) {
                    this.applyRefundRecord(this.loadedSnapshot, this.entryForm.id);
                } else {
                    this.loadRefundById(this.entryForm.id);
                }
            } else {
                this.newRefund();
            }
        },

        async initEntryData(imprestId = null) {
            try {
                const end = new Date().toISOString().split('T')[0];
                const startDate = new Date();
                startDate.setFullYear(startDate.getFullYear() - 2);
                const start = startDate.toISOString().split('T')[0];

                const initUrl = imprestId
                    ? `/GeneralLedger/InitImprestRefund?imprestId=${encodeURIComponent(imprestId)}`
                    : '/GeneralLedger/InitImprestRefund';

                const [initResp, refResp] = await Promise.all([
                    axios.get(initUrl),
                    axios.get(`/GeneralLedger/GetImprestRefunds?startDate=${start}&endDate=${end}`).catch(() => ({ data: { result: [] } })),
                ]);

                const data = initResp.data || {};
                if (data.currentUser) {
                    this.currentUser = data.currentUser;
                }

                if (data.imprest) {
                    this.imprestDetails = data.imprest;
                }

                if (Array.isArray(data.accounts)) {
                    this.accountsList = data.accounts.map(a => ({
                        id: a.id,
                        accountNo: a.accountNo ?? a.accountNumber ?? '',
                        accountName: a.accountName || a.name || '',
                        accountIdentifier: a.accountIdentifier || `${a.accountNo ?? a.accountNumber ?? ''} - ${a.accountName || a.name || ''}`,
                        accountControlName: a.accountControlName || '',
                        accountHeadName: a.accountHeadName || a.category || '',
                    })).sort((a, b) => String(a.accountNo ?? '').localeCompare(String(b.accountNo ?? '')));

                    this.imprestAssetAccounts = this.accountsList.filter(a =>
                        (a.accountName && a.accountName.toLowerCase().includes('imprest')) ||
                        String(a.accountNo).startsWith('1')
                    );
                }

                if (Array.isArray(data.bankGlAccounts) && data.bankGlAccounts.length) {
                    this.bankGlAccountsList = data.bankGlAccounts.map(a => ({
                        id: a.id,
                        accountNo: a.accountNo ?? a.accountNumber ?? '',
                        accountName: a.accountName || a.name || '',
                        accountIdentifier: a.accountIdentifier || `${a.accountNo ?? a.accountNumber ?? ''} - ${a.accountName || a.name || ''}`,
                        accountControlName: a.accountControlName || '',
                        accountHeadName: a.accountHeadName || '',
                    })).sort((a, b) => String(a.accountNo ?? '').localeCompare(String(b.accountNo ?? '')));
                } else {
                    this.bankGlAccountsList = this.accountsList.filter(a =>
                        (a.accountName && (a.accountName.toLowerCase().includes('bank') || a.accountName.toLowerCase().includes('cash'))) ||
                        String(a.accountNo).startsWith('10') ||
                        String(a.accountNo).startsWith('11') ||
                        String(a.accountNo).startsWith('12')
                    );
                }

                if (Array.isArray(data.currencies)) {
                    this.currencyList = data.currencies.map(c => ({
                        ...c,
                        displayName: c.currencyCode ? `${c.currencyName || c.name} (${c.currencyCode})` : (c.currencyName || c.name),
                    }));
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

                if (data.defaultGlNumbers) {
                    this.defaultGlSetup = Array.isArray(data.defaultGlNumbers)
                        ? data.defaultGlNumbers[0]
                        : data.defaultGlNumbers;
                }

                const refList = refResp?.data?.result || [];
                if (Array.isArray(refList)) {
                    this.existingRefundsList = refList.map(r => ({
                        ...r,
                        refundDate: r.refundDate ? String(r.refundDate).split('T')[0] : '',
                        receiptDate: r.receiptDate ? String(r.receiptDate).split('T')[0] : '',
                    }));
                }
            } catch (err) {
                console.error('Error initialising imprest refund page:', err);
                this.toast('error', 'Unable to load imprest refund reference data.');
            }
        },

        bindFormInteractionListeners() {
            const form = this.$refs.refundForm;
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
        const urlParams = new URLSearchParams(window.location.search);
        const container = document.getElementById('app');

        const rawRefundId = urlParams.get('id') || container?.dataset?.refundId;
        const targetRefundId = (rawRefundId && rawRefundId !== this.emptyGuid && rawRefundId.trim() !== '')
            ? rawRefundId.trim()
            : null;

        const rawImprestId = urlParams.get('imprestId') || container?.dataset?.imprestId;
        const targetImprestId = (rawImprestId && rawImprestId !== this.emptyGuid && rawImprestId.trim() !== '')
            ? rawImprestId.trim()
            : null;

        this.isShimmerLoading = true;
        try {
            await this.initEntryData(targetImprestId);

            if (targetRefundId) {
                await this.loadRefundById(targetRefundId);
            } else if (targetImprestId) {
                if (!this.imprestDetails) {
                    await this.fetchImprestDetails(targetImprestId);
                }
                this.newRefund();
            }
        } catch (err) {
            console.error('Initialization error on RefundImprest page:', err);
        } finally {
            this.isShimmerLoading = false;
            this.$nextTick(() => {
                this.bindFormInteractionListeners();
            });
        }
    },
});

if (typeof WSelectPlugin !== 'undefined') {
    app.use(WSelectPlugin);
}

app.mount('#app');
