/**
 * General Ledger - Imprest Write-Off Entry / Edit (Vue 3)
 * Dual-mode page:
 *   /GeneralLedger/WriteOffImprest?imprestId=<guid> (new write-off for a disbursement)
 *   /GeneralLedger/WriteOffImprest?id=<guid>        (edit / view existing write-off)
 * Listing lives on /GeneralLedger/Imprests?tab=writeoffs.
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
            expenseAccountsList: [],
            imprestAssetAccounts: [],
            currencyList: [],
            employeeList: [],
            existingWriteOffsList: [],
            defaultGlSetup: null,
            currentUser: '',

            selectedExistingWriteOffId: '',
            loadedSnapshot: null,

            // Validation errors for custom <w-select> controls
            fieldErrors: {
                currencyId: '',
                authorizedBy: '',
                debitAccountId: '',
                creditAccountId: '',
            },

            // Form state matching ImprestWriteOff DTO
            entryForm: {
                id: null,
                imprestId: '',
                imprestNo: '',
                employeeId: '',
                employeeName: '',
                writeOffDate: todayStr,
                amount: null,
                currencyId: '',
                currencyCode: 'GHS',
                currencyName: 'Ghana Cedi',
                rate: 1.0000,
                authorizedBy: '',
                authorizedByName: '',
                writtenOffBy: '',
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

        debitAccountDropdownOptions() {
            if (!this.expenseAccountsList.length) return this.accountsList;
            const expIds = new Set(this.expenseAccountsList.map(a => String(a.id).toLowerCase()));
            const others = this.accountsList.filter(a => !expIds.has(String(a.id).toLowerCase()));
            return [...this.expenseAccountsList, ...others];
        },

        creditAccountDropdownOptions() {
            if (!this.imprestAssetAccounts.length) return this.accountsList;
            const assetIds = new Set(this.imprestAssetAccounts.map(a => String(a.id).toLowerCase()));
            const others = this.accountsList.filter(a => !assetIds.has(String(a.id).toLowerCase()));
            return [...this.imprestAssetAccounts, ...others];
        },

        imprestWriteOffsForSelected() {
            const targetId = this.entryForm.imprestId || this.imprestDetails?.id;
            if (!targetId) return [];
            const normalized = String(targetId).toLowerCase();
            return this.existingWriteOffsList.filter(w =>
                String(w.imprestId || '').toLowerCase() === normalized
            );
        },

        availableToWriteOff() {
            const outstanding = this.imprestOutstanding;
            if (this.isEditing && this.loadedSnapshot && !this.loadedSnapshot.postedToGL) {
                const sameImprest = String(this.loadedSnapshot.imprestId || '').toLowerCase() === String(this.entryForm.imprestId || '').toLowerCase();
                if (sameImprest) {
                    return Math.round((outstanding + (Number(this.loadedSnapshot.amount) || 0) + Number.EPSILON) * 100) / 100;
                }
            }
            return outstanding;
        },

        remainingBalance() {
            const amt = Number(this.entryForm.amount) || 0;
            return Math.round((this.availableToWriteOff - amt + Number.EPSILON) * 100) / 100;
        },

        exceedsOutstanding() {
            if (!this.imprestDetails) return false;
            if (this.availableToWriteOff <= 0) return false;
            return (Number(this.entryForm.amount) || 0) - this.availableToWriteOff > 0.009;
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
            const baseDesc = this.entryForm.notes?.trim()
                ? `${impNo ? `Imprest write-off (${impNo}) — ` : ''}${this.entryForm.notes.trim()}`
                : (impNo ? `Imprest write-off (${impNo})` : 'Imprest write-off');

            if (this.entryForm.debitAccountId || amt > 0) {
                const debitAcc = this.findById(this.accountsList, this.entryForm.debitAccountId);
                lines.push({
                    accountId: this.entryForm.debitAccountId || this.emptyGuid,
                    accountDisplay: this.formatAccountDisplay(debitAcc) || this.entryForm.debitAccountName || '—',
                    description: baseDesc,
                    ouId,
                    ouName,
                    referenceNumber: impNo,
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
                    referenceNumber: impNo,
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
            window.location.href = '/GeneralLedger/Imprests?tab=writeoffs';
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
            if (this.isReadOnly || this.availableToWriteOff <= 0) return;
            this.entryForm.amount = this.availableToWriteOff;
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

        onDebitAccountChange() {
            this.fieldErrors.debitAccountId = '';
            const acc = this.findById(this.accountsList, this.entryForm.debitAccountId);
            this.entryForm.debitAccountName = acc ? this.formatAccountDisplay(acc) : '';
        },

        onCreditAccountChange() {
            this.fieldErrors.creditAccountId = '';
            const acc = this.findById(this.accountsList, this.entryForm.creditAccountId);
            this.entryForm.creditAccountName = acc ? this.formatAccountDisplay(acc) : '';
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
            if (!this.isEditing && outstanding > 0) {
                this.entryForm.amount = Math.round((outstanding + Number.EPSILON) * 100) / 100;
            }

            if (imprest.currencyId && imprest.currencyId !== this.emptyGuid) {
                this.entryForm.currencyId = imprest.currencyId;
                this.onCurrencyChange();
                if (Number(imprest.buyRate) > 0) {
                    this.entryForm.rate = Number(imprest.buyRate);
                }
            }

            const defaultCreditId = (imprest.debitAccountId && imprest.debitAccountId !== this.emptyGuid)
                ? imprest.debitAccountId
                : (this.defaultGlSetup?.imprestGlAccountId && this.defaultGlSetup.imprestGlAccountId !== this.emptyGuid
                    ? this.defaultGlSetup.imprestGlAccountId
                    : '');
            if (defaultCreditId) {
                this.entryForm.creditAccountId = defaultCreditId;
                this.onCreditAccountChange();
            }
        },

        async onSelectExistingWriteOff() {
            if (!this.selectedExistingWriteOffId) {
                this.newWriteOff();
                return;
            }
            await this.loadWriteOffById(this.selectedExistingWriteOffId);
        },

        newWriteOff() {
            const targetImprest = this.imprestDetails;
            const preservedImpId = targetImprest?.id || this.entryForm.imprestId || '';

            this.isEditing = false;
            this.selectedExistingWriteOffId = '';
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
                writeOffDate: todayStr,
                amount: null,
                currencyId: '',
                currencyCode: 'GHS',
                currencyName: 'Ghana Cedi',
                rate: 1.0000,
                authorizedBy: '',
                authorizedByName: '',
                writtenOffBy: this.currentUser || 'Administrator',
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
                    ? `/GeneralLedger/WriteOffImprest?imprestId=${encodeURIComponent(preservedImpId)}`
                    : '/GeneralLedger/WriteOffImprest';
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

            if (this.entryForm.debitAccountId) {
                const debitAcc = this.findById(this.accountsList, this.entryForm.debitAccountId);
                if (debitAcc) {
                    this.entryForm.debitAccountId = debitAcc.id;
                    this.entryForm.debitAccountName = this.formatAccountDisplay(debitAcc);
                }
            }

            if (this.entryForm.creditAccountId) {
                const creditAcc = this.findById(this.accountsList, this.entryForm.creditAccountId);
                if (creditAcc) {
                    this.entryForm.creditAccountId = creditAcc.id;
                    this.entryForm.creditAccountName = this.formatAccountDisplay(creditAcc);
                }
            }
        },

        async applyWriteOffRecord(record, fallbackId = null) {
            if (!record) return;
            this.isEditing = true;
            const validId = (record.id && record.id !== this.emptyGuid) ? record.id : fallbackId;
            this.selectedExistingWriteOffId = validId || '';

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
            const woDate = record.writeOffDate ? String(record.writeOffDate).split('T')[0] : todayStr;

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
                writeOffDate: woDate,
                amount: Number(record.amount || 0) || null,
                currencyId: (record.currencyId && record.currencyId !== this.emptyGuid) ? record.currencyId : '',
                currencyCode: record.currencyCode || this.imprestDetails?.currencyCode || 'GHS',
                currencyName: record.currencyName || this.imprestDetails?.currencyName || 'Ghana Cedi',
                rate: Number(record.rate) > 0 ? Number(record.rate) : 1.0000,
                authorizedBy: (record.authorizedBy && record.authorizedBy !== this.emptyGuid) ? record.authorizedBy : '',
                authorizedByName: record.authorizedByName || '',
                writtenOffBy: record.writtenOffBy || this.currentUser || 'Administrator',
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
                window.history.pushState({}, '', `/GeneralLedger/WriteOffImprest?id=${encodeURIComponent(validId)}`);
            }
        },

        async loadWriteOffById(id) {
            if (!id || id === this.emptyGuid) return;
            this.isFetching = true;
            try {
                let record = null;
                try {
                    const resp = await axios.get(`/GeneralLedger/GetImprestWriteOffDetails?id=${encodeURIComponent(id)}`);
                    const raw = resp.data?.result || resp.data;
                    if (raw && (raw.imprestId || raw.id)) {
                        record = raw;
                    }
                } catch (_) {}

                if (!record) {
                    record = this.findById(this.existingWriteOffsList, id);
                }

                if (record) {
                    await this.applyWriteOffRecord(record, id);
                } else {
                    this.toast('warning', 'Imprest write-off record could not be found.');
                }
            } catch (err) {
                console.error('Error loading imprest write-off:', err);
                this.toast('error', 'Unable to load imprest write-off details.');
            } finally {
                this.isFetching = false;
            }
        },

        clearValidationState() {
            Object.keys(this.fieldErrors).forEach(k => {
                this.fieldErrors[k] = '';
            });
            const form = this.$refs.writeOffForm;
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
                this.toast('warning', 'Imprest details are required before saving a write-off.');
                return false;
            }

            let firstInvalidEl = null;
            let firstMessage = '';

            const selectChecks = [
                { key: 'currencyId', id: 'currencyId', msg: 'Please select a currency.' },
                { key: 'authorizedBy', id: 'authorizedBy', msg: 'Please select who authorized this write-off.' },
                { key: 'debitAccountId', id: 'debitAccountId', msg: 'Please select a Debit G/L account.' },
                { key: 'creditAccountId', id: 'creditAccountId', msg: 'Please select a Credit G/L account.' },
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

            const form = this.$refs.writeOffForm;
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
                this.toast('warning', 'Debit G/L and Credit G/L cannot be the same account.');
                return false;
            }

            if (this.exceedsOutstanding) {
                this.toast('warning', `Write-off amount (${this.formatNumber(this.entryForm.amount)}) exceeds available balance (${this.formatNumber(this.availableToWriteOff)}).`);
                return false;
            }

            return true;
        },

        buildPayload() {
            const validWriteOffId = (this.isEditing && this.entryForm.id && this.entryForm.id !== this.emptyGuid)
                ? this.entryForm.id
                : null;

            return {
                id: validWriteOffId || this.emptyGuid,
                imprestId: this.entryForm.imprestId,
                employeeId: (this.entryForm.employeeId && this.entryForm.employeeId !== this.emptyGuid)
                    ? this.entryForm.employeeId
                    : (this.imprestDetails?.employeeId || this.emptyGuid),
                writeOffDate: this.entryForm.writeOffDate,
                amount: Number(this.entryForm.amount) || 0,
                currencyId: this.entryForm.currencyId,
                rate: Number(this.entryForm.rate) || 1,
                authorizedBy: (this.entryForm.authorizedBy && this.entryForm.authorizedBy !== this.emptyGuid)
                    ? this.entryForm.authorizedBy
                    : null,
                writtenOffBy: (this.entryForm.writtenOffBy || this.currentUser || '').trim(),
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

        async saveWriteOff() {
            if (this.isLoading || this.isReadOnly) return;
            if (!this.validateForm()) return;

            this.isLoading = true;
            try {
                const payload = this.buildPayload();
                const endpoint = this.isEditing && this.entryForm.id
                    ? `/GeneralLedger/UpdateImprestWriteOff?id=${encodeURIComponent(this.entryForm.id)}`
                    : '/GeneralLedger/CreateImprestWriteOff';

                const resp = await axios.post(endpoint, payload);
                const data = resp.data;

                if (data && data.success === false) {
                    const errMsg = this.extractApiError(data, `Unable to ${this.isEditing ? 'update' : 'save'} imprest write-off.`);
                    this.toast('error', errMsg);
                    return;
                }

                this.toast('success', `Imprest write-off ${this.isEditing ? 'updated' : 'saved'} successfully.`);
                setTimeout(() => {
                    this.goToListing();
                }, 1100);
            } catch (err) {
                console.error('Error saving imprest write-off:', err);
                const errMsg = this.extractApiError(err?.response?.data, `Unable to ${this.isEditing ? 'update' : 'save'} imprest write-off.`);
                this.toast('error', errMsg);
            } finally {
                this.isLoading = false;
            }
        },

        async postWriteOff() {
            if (!this.isEditing || !this.entryForm.id || this.entryForm.postedToGL || this.isLoading) return;

            const confirm = await Swal.fire({
                title: 'Post Imprest Write-Off?',
                text: 'Posted imprest write-offs will affect the general ledger permanently.',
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
                const resp = await axios.post('/GeneralLedger/PostImprestWriteOff', { ids: [this.entryForm.id] });
                const data = resp.data;
                if (data && (data.success === false || data.isSuccessful === false)) {
                    this.toast('error', this.extractApiError(data, 'Unable to post imprest write-off.'));
                    return;
                }

                this.entryForm.postedToGL = true;
                if (this.loadedSnapshot) this.loadedSnapshot.postedToGL = true;
                this.toast('success', 'Imprest write-off posted to GL successfully.');
            } catch (err) {
                console.error('Error posting imprest write-off:', err);
                this.toast('error', this.extractApiError(err?.response?.data, 'Unable to post imprest write-off.'));
            } finally {
                this.isLoading = false;
            }
        },

        async deleteWriteOff() {
            if (!this.isEditing || !this.entryForm.id || this.entryForm.postedToGL || this.isLoading) return;

            const confirm = await Swal.fire({
                title: 'Delete Imprest Write-Off?',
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
                const resp = await axios.delete(`/GeneralLedger/DeleteImprestWriteOff?id=${encodeURIComponent(this.entryForm.id)}`);
                if (resp.data && resp.data.success === false) {
                    this.toast('error', this.extractApiError(resp.data, 'Unable to delete imprest write-off.'));
                    return;
                }
                this.toast('success', 'Imprest write-off deleted successfully.');
                this.goToListing();
            } catch (err) {
                console.error('Error deleting imprest write-off:', err);
                this.toast('error', 'Unable to delete imprest write-off.');
            } finally {
                this.isLoading = false;
            }
        },

        revertForm() {
            if (this.isEditing && this.entryForm.id) {
                if (this.loadedSnapshot) {
                    this.applyWriteOffRecord(this.loadedSnapshot, this.entryForm.id);
                } else {
                    this.loadWriteOffById(this.entryForm.id);
                }
            } else {
                this.newWriteOff();
            }
        },

        async initEntryData(imprestId = null) {
            try {
                const end = new Date().toISOString().split('T')[0];
                const startDate = new Date();
                startDate.setFullYear(startDate.getFullYear() - 2);
                const start = startDate.toISOString().split('T')[0];

                const initUrl = imprestId
                    ? `/GeneralLedger/InitImprestWriteOff?imprestId=${encodeURIComponent(imprestId)}`
                    : '/GeneralLedger/InitImprestWriteOff';

                const [initResp, woResp] = await Promise.all([
                    axios.get(initUrl),
                    axios.get(`/GeneralLedger/GetImprestWriteOffs?startDate=${start}&endDate=${end}`).catch(() => ({ data: { result: [] } })),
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

                    this.expenseAccountsList = this.accountsList.filter(a =>
                        String(a.accountNo).startsWith('5') ||
                        (a.accountHeadName && a.accountHeadName.toLowerCase().includes('expense'))
                    );

                    this.imprestAssetAccounts = this.accountsList.filter(a =>
                        (a.accountName && a.accountName.toLowerCase().includes('imprest')) ||
                        String(a.accountNo).startsWith('1')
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

                const woList = woResp?.data?.result || [];
                if (Array.isArray(woList)) {
                    this.existingWriteOffsList = woList.map(w => ({
                        ...w,
                        writeOffDate: w.writeOffDate ? String(w.writeOffDate).split('T')[0] : '',
                    }));
                }
            } catch (err) {
                console.error('Error initialising imprest write-off page:', err);
                this.toast('error', 'Unable to load imprest write-off reference data.');
            }
        },

        bindFormInteractionListeners() {
            const form = this.$refs.writeOffForm;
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

        const rawWriteOffId = urlParams.get('id') || container?.dataset?.writeoffId;
        const targetWriteOffId = (rawWriteOffId && rawWriteOffId !== this.emptyGuid && rawWriteOffId.trim() !== '')
            ? rawWriteOffId.trim()
            : null;

        const rawImprestId = urlParams.get('imprestId') || container?.dataset?.imprestId;
        const targetImprestId = (rawImprestId && rawImprestId !== this.emptyGuid && rawImprestId.trim() !== '')
            ? rawImprestId.trim()
            : null;

        this.isShimmerLoading = true;
        try {
            await this.initEntryData(targetImprestId);

            if (targetWriteOffId) {
                await this.loadWriteOffById(targetWriteOffId);
            } else if (targetImprestId) {
                if (!this.imprestDetails) {
                    await this.fetchImprestDetails(targetImprestId);
                }
                this.newWriteOff();
            }
        } catch (err) {
            console.error('Initialization error on WriteOffImprest page:', err);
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
