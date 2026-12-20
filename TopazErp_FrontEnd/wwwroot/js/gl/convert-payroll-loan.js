/**
 * General Ledger - Convert Imprest to Payroll Loan (Vue 3)
 * Dual-mode page:
 *   /GeneralLedger/ConvertImprestToPayrollLoan?imprestId=<guid> (new conversion for a disbursement)
 *   /GeneralLedger/ConvertImprestToPayrollLoan?id=<guid>        (edit / view existing loan conversion)
 * Listing lives on /GeneralLedger/Imprests?tab=payroll-loans.
 */
const app = Vue.createApp({
    data() {
        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];
        const nextMonthFirst = new Date(today.getFullYear(), today.getMonth() + 1, 1);
        const nextMonthStr = `${nextMonthFirst.getFullYear()}-${String(nextMonthFirst.getMonth() + 1).padStart(2, '0')}-01`;

        return {
            isLoading: false,
            isShimmerLoading: true,
            isFetching: false,
            isEditing: false,
            breakdownExpanded: false,

            emptyGuid: '00000000-0000-0000-0000-000000000000',
            proposedJournalHeaderId: '',
            proposedJournalDetailIdList: [],

            // Foundational imprest details fetched from GetImprestDetails
            imprestDetails: null,

            // Server-loaded lookups
            accountsList: [],
            loanAssetAccounts: [],
            imprestAssetAccounts: [],
            loanTypeList: [],
            existingRetirementsList: [],
            existingWriteOffsList: [],
            existingRefundsList: [],
            existingLoansList: [],
            defaultGlSetup: null,
            currentUser: '',

            selectedExistingLoanId: '',
            loadedSnapshot: null,

            // Validation errors for custom <w-select> controls
            fieldErrors: {
                loanTypeId: '',
                debitAccountId: '',
                creditAccountId: '',
            },

            // Form state matching ImprestPayrollLoan DTO & screenshot
            entryForm: {
                id: null,
                imprestId: '',
                imprestNo: '',
                imprestCategoryName: '',
                employeeId: '',
                employeeName: '',
                loanDate: todayStr,
                loanTypeId: '',
                loanTypeName: '',
                deductionStartDate: nextMonthStr,
                durationMonths: 1,
                deductThisMonth: false,
                loanAmount: null,
                currencyId: '',
                currencyCode: 'GHS',
                currencyName: 'Ghana Cedi',
                rate: 1.0000,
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

        selectedLoanType() {
            return this.findById(this.loanTypeList, this.entryForm.loanTypeId);
        },

        loanAssetDropdownOptions() {
            if (!this.loanAssetAccounts.length) return this.accountsList;
            const loanIds = new Set(this.loanAssetAccounts.map(a => String(a.id).toLowerCase()));
            const others = this.accountsList.filter(a => !loanIds.has(String(a.id).toLowerCase()));
            return [...this.loanAssetAccounts, ...others];
        },

        imprestAssetDropdownOptions() {
            if (!this.imprestAssetAccounts.length) return this.accountsList;
            const assetIds = new Set(this.imprestAssetAccounts.map(a => String(a.id).toLowerCase()));
            const others = this.accountsList.filter(a => !assetIds.has(String(a.id).toLowerCase()));
            return [...this.imprestAssetAccounts, ...others];
        },

        imprestLoansForSelected() {
            const targetId = this.entryForm.imprestId || this.imprestDetails?.id;
            if (!targetId) return [];
            const normalized = String(targetId).toLowerCase();
            return this.existingLoansList.filter(l =>
                String(l.imprestId || '').toLowerCase() === normalized
            );
        },

        targetImprestIdNormalized() {
            const targetId = this.imprestDetails?.id || this.entryForm.imprestId || '';
            return String(targetId).toLowerCase();
        },

        matchedRetirements() {
            if (!this.targetImprestIdNormalized) return [];
            return this.existingRetirementsList.filter(r =>
                String(r.imprestId || '').toLowerCase() === this.targetImprestIdNormalized
            );
        },

        matchedWriteOffs() {
            if (!this.targetImprestIdNormalized) return [];
            return this.existingWriteOffsList.filter(w =>
                String(w.imprestId || '').toLowerCase() === this.targetImprestIdNormalized
            );
        },

        matchedRefunds() {
            if (!this.targetImprestIdNormalized) return [];
            return this.existingRefundsList.filter(r =>
                String(r.imprestId || '').toLowerCase() === this.targetImprestIdNormalized
            );
        },

        breakdownTotals() {
            const round2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
            const imprestAmount = round2(this.imprestDetails?.amount || 0);
            const retirement = round2(this.matchedRetirements.reduce((s, r) => s + (Number(r.amountRetired) || 0), 0));
            const writeOff = round2(this.matchedWriteOffs.reduce((s, w) => s + (Number(w.amount) || 0), 0));
            const refund = round2(this.matchedRefunds.reduce((s, r) => s + (Number(r.amount) || 0), 0));
            const balance = round2(
                this.imprestDetails?.balance != null
                    ? Number(this.imprestDetails.balance)
                    : Math.max(0, imprestAmount - retirement - writeOff - refund)
            );
            return { imprestAmount, retirement, writeOff, refund, balance };
        },

        settlementActivities() {
            const items = [];
            this.matchedRetirements.forEach(r => {
                items.push({
                    type: 'Retirement',
                    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
                    date: r.retirementDate,
                    reference: r.retiredBy || r.imprestNo || 'Retirement',
                    postedToGL: Boolean(r.postedToGL),
                    amount: Number(r.amountRetired || 0),
                });
            });
            this.matchedWriteOffs.forEach(w => {
                items.push({
                    type: 'Write-Off',
                    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
                    date: w.writeOffDate,
                    reference: w.writtenOffBy || w.notes || 'Write-Off',
                    postedToGL: Boolean(w.postedToGL),
                    amount: Number(w.amount || 0),
                });
            });
            this.matchedRefunds.forEach(r => {
                items.push({
                    type: 'Refund',
                    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300',
                    date: r.refundDate,
                    reference: r.receiptNo || r.refundType || 'Refund',
                    postedToGL: Boolean(r.postedToGL),
                    amount: Number(r.amount || 0),
                });
            });
            return items.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
        },

        availableToConvert() {
            const outstanding = this.imprestOutstanding;
            if (this.isEditing && this.loadedSnapshot && !this.loadedSnapshot.postedToGL) {
                const sameImprest = String(this.loadedSnapshot.imprestId || '').toLowerCase() === String(this.entryForm.imprestId || '').toLowerCase();
                if (sameImprest) {
                    return Math.round((outstanding + (Number(this.loadedSnapshot.loanAmount) || 0) + Number.EPSILON) * 100) / 100;
                }
            }
            return outstanding;
        },

        exceedsOutstanding() {
            if (!this.imprestDetails) return false;
            if (this.availableToConvert <= 0) return false;
            return (Number(this.entryForm.loanAmount) || 0) - this.availableToConvert > 0.009;
        },

        monthlyDeduction() {
            const amt = Number(this.entryForm.loanAmount) || 0;
            const months = parseInt(this.entryForm.durationMonths, 10) || 0;
            if (!(amt > 0) || !(months > 0)) return 0;
            return Math.round(((amt / months) + Number.EPSILON) * 100) / 100;
        },

        repaymentSchedulePreview() {
            const amt = Number(this.entryForm.loanAmount) || 0;
            const months = parseInt(this.entryForm.durationMonths, 10) || 0;
            if (!(amt > 0) || !(months > 0) || !this.entryForm.deductionStartDate) return [];

            const start = new Date(`${this.entryForm.deductionStartDate}T00:00:00`);
            if (isNaN(start.getTime())) return [];

            const rows = [];
            let remaining = Math.round((amt + Number.EPSILON) * 100) / 100;
            const baseDeduction = Math.floor(((amt / months) + Number.EPSILON) * 100) / 100;
            const cappedMonths = Math.min(months, 120);

            for (let i = 0; i < cappedMonths; i++) {
                const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
                const isLast = i === cappedMonths - 1;
                const deduction = isLast
                    ? Math.round((remaining + Number.EPSILON) * 100) / 100
                    : baseDeduction;
                remaining = Math.max(0, Math.round((remaining - deduction + Number.EPSILON) * 100) / 100);

                rows.push({
                    installmentNo: i + 1,
                    periodLabel: d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
                    deduction,
                    remaining,
                });
            }
            return rows;
        },

        proposedJournalEntries() {
            const amt = parseFloat(this.entryForm.loanAmount || 0);
            if (!(amt > 0) && !this.entryForm.debitAccountId && !this.entryForm.creditAccountId) {
                return [];
            }

            const lines = [];
            const ouId = (this.imprestDetails?.ouId && this.imprestDetails.ouId !== this.emptyGuid)
                ? this.imprestDetails.ouId
                : this.emptyGuid;
            const ouName = this.imprestDetails?.ouName || '—';
            const impNo = this.entryForm.imprestNo || this.imprestDetails?.imprestNo || '';
            const loanLabel = this.entryForm.loanTypeName ? `${this.entryForm.loanTypeName} — ` : '';
            const baseDesc = this.entryForm.notes?.trim()
                ? `${loanLabel}Imprest to Payroll Loan${impNo ? ` (${impNo})` : ''} · ${this.entryForm.notes.trim()}`
                : `${loanLabel}Convert Imprest${impNo ? ` (${impNo})` : ''} to Payroll Loan`;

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
            window.location.href = '/GeneralLedger/Imprests?tab=payroll-loans';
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
            if (this.isReadOnly || this.availableToConvert <= 0) return;
            this.entryForm.loanAmount = this.availableToConvert;
        },

        onLoanTypeChange() {
            this.fieldErrors.loanTypeId = '';
            const lt = this.findById(this.loanTypeList, this.entryForm.loanTypeId);
            this.entryForm.loanTypeName = lt ? (lt.name || '') : '';
        },

        onDeductThisMonthChange() {
            if (this.isReadOnly) return;
            const today = new Date();
            if (this.entryForm.deductThisMonth) {
                const thisMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
                this.entryForm.deductionStartDate = thisMonthStr;
            } else {
                const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
                this.entryForm.deductionStartDate = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}-01`;
            }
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
            this.entryForm.imprestCategoryName = imprest.imprestCategoryName || '';
            this.entryForm.employeeId = (imprest.employeeId && imprest.employeeId !== this.emptyGuid) ? imprest.employeeId : '';
            this.entryForm.employeeName = imprest.employeeName || imprest.employeeIdentifier || '';
            this.entryForm.currencyId = (imprest.currencyId && imprest.currencyId !== this.emptyGuid) ? imprest.currencyId : '';
            this.entryForm.currencyCode = imprest.currencyCode || 'GHS';
            this.entryForm.currencyName = imprest.currencyName || 'Ghana Cedi';
            this.entryForm.rate = Number(imprest.buyRate) > 0 ? Number(imprest.buyRate) : 1.0000;

            const outstanding = imprest.balance != null ? Number(imprest.balance) : Number(imprest.amount || 0);
            if (!this.isEditing && outstanding > 0) {
                this.entryForm.loanAmount = Math.round((outstanding + Number.EPSILON) * 100) / 100;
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

            if (!this.entryForm.debitAccountId && this.loanAssetAccounts.length === 1) {
                this.entryForm.debitAccountId = this.loanAssetAccounts[0].id;
                this.onDebitAccountChange();
            }
        },

        async onSelectExistingLoan() {
            if (!this.selectedExistingLoanId) {
                this.newPayrollLoan();
                return;
            }
            await this.loadLoanById(this.selectedExistingLoanId);
        },

        newPayrollLoan() {
            const targetImprest = this.imprestDetails;
            const preservedImpId = targetImprest?.id || this.entryForm.imprestId || '';

            this.isEditing = false;
            this.selectedExistingLoanId = '';
            this.loadedSnapshot = null;
            this.proposedJournalHeaderId = '';
            this.proposedJournalDetailIdList = [];
            this.clearValidationState();

            const today = new Date();
            const todayStr = today.toISOString().split('T')[0];
            const nextMonthFirst = new Date(today.getFullYear(), today.getMonth() + 1, 1);
            const nextMonthStr = `${nextMonthFirst.getFullYear()}-${String(nextMonthFirst.getMonth() + 1).padStart(2, '0')}-01`;

            this.entryForm = {
                id: null,
                imprestId: preservedImpId,
                imprestNo: targetImprest?.imprestNo || '',
                imprestCategoryName: targetImprest?.imprestCategoryName || '',
                employeeId: targetImprest?.employeeId || '',
                employeeName: targetImprest?.employeeName || '',
                loanDate: todayStr,
                loanTypeId: '',
                loanTypeName: '',
                deductionStartDate: nextMonthStr,
                durationMonths: 1,
                deductThisMonth: false,
                loanAmount: null,
                currencyId: '',
                currencyCode: 'GHS',
                currencyName: 'Ghana Cedi',
                rate: 1.0000,
                debitAccountId: '',
                debitAccountName: '',
                creditAccountId: '',
                creditAccountName: '',
                notes: '',
                postedToGL: false,
            };

            if (this.loanTypeList.length === 1) {
                this.entryForm.loanTypeId = this.loanTypeList[0].id;
                this.onLoanTypeChange();
            }

            if (targetImprest) {
                this.applyImprestDefaultsToForm(targetImprest);
            }

            if (window.history.pushState) {
                const targetUrl = preservedImpId
                    ? `/GeneralLedger/ConvertImprestToPayrollLoan?imprestId=${encodeURIComponent(preservedImpId)}`
                    : '/GeneralLedger/ConvertImprestToPayrollLoan';
                window.history.pushState({}, '', targetUrl);
            }
        },

        hydrateDropdowns() {
            if (this.entryForm.loanTypeId) {
                const lt = this.findById(this.loanTypeList, this.entryForm.loanTypeId);
                if (lt) {
                    this.entryForm.loanTypeId = lt.id;
                    this.entryForm.loanTypeName = lt.name || this.entryForm.loanTypeName;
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

        async applyLoanRecord(record, fallbackId = null) {
            if (!record) return;
            this.isEditing = true;
            const validId = (record.id && record.id !== this.emptyGuid) ? record.id : fallbackId;
            this.selectedExistingLoanId = validId || '';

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
            const loanDate = record.loanDate ? String(record.loanDate).split('T')[0] : todayStr;
            const deductionStartDate = record.deductionStartDate ? String(record.deductionStartDate).split('T')[0] : todayStr;

            const targetImprestId = (record.imprestId && record.imprestId !== this.emptyGuid) ? record.imprestId : '';
            if (targetImprestId && (!this.imprestDetails || String(this.imprestDetails.id).toLowerCase() !== String(targetImprestId).toLowerCase())) {
                await this.fetchImprestDetails(targetImprestId);
            }

            this.entryForm = {
                id: validId,
                imprestId: targetImprestId,
                imprestNo: record.imprestNo || this.imprestDetails?.imprestNo || '',
                imprestCategoryName: record.imprestCategoryName || this.imprestDetails?.imprestCategoryName || '',
                employeeId: (record.employeeId && record.employeeId !== this.emptyGuid) ? record.employeeId : (this.imprestDetails?.employeeId || ''),
                employeeName: record.employeeName || this.imprestDetails?.employeeName || '',
                loanDate,
                loanTypeId: (record.loanTypeId && record.loanTypeId !== this.emptyGuid) ? record.loanTypeId : '',
                loanTypeName: record.loanTypeName || '',
                deductionStartDate,
                durationMonths: parseInt(record.durationMonths, 10) > 0 ? parseInt(record.durationMonths, 10) : 1,
                deductThisMonth: Boolean(record.deductThisMonth),
                loanAmount: Number(record.loanAmount || record.balanceAmount || 0) || null,
                currencyId: (record.currencyId && record.currencyId !== this.emptyGuid) ? record.currencyId : (this.imprestDetails?.currencyId || ''),
                currencyCode: record.currencyCode || this.imprestDetails?.currencyCode || 'GHS',
                currencyName: record.currencyName || this.imprestDetails?.currencyName || 'Ghana Cedi',
                rate: Number(record.rate) > 0 ? Number(record.rate) : 1.0000,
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
                window.history.pushState({}, '', `/GeneralLedger/ConvertImprestToPayrollLoan?id=${encodeURIComponent(validId)}`);
            }
        },

        async loadLoanById(id) {
            if (!id || id === this.emptyGuid) return;
            this.isFetching = true;
            try {
                let record = null;
                try {
                    const resp = await axios.get(`/GeneralLedger/GetImprestPayrollLoanDetails?id=${encodeURIComponent(id)}`);
                    const raw = resp.data?.result || resp.data;
                    if (raw && (raw.imprestId || raw.id)) {
                        record = raw;
                    }
                } catch (_) {}

                if (!record) {
                    record = this.findById(this.existingLoansList, id);
                }

                if (record) {
                    await this.applyLoanRecord(record, id);
                } else {
                    this.toast('warning', 'Payroll loan conversion record could not be found.');
                }
            } catch (err) {
                console.error('Error loading payroll loan conversion:', err);
                this.toast('error', 'Unable to load payroll loan conversion details.');
            } finally {
                this.isFetching = false;
            }
        },

        clearValidationState() {
            Object.keys(this.fieldErrors).forEach(k => {
                this.fieldErrors[k] = '';
            });
            const form = this.$refs.payrollLoanForm;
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
                this.toast('warning', 'Imprest details are required before converting to a payroll loan.');
                return false;
            }

            let firstInvalidEl = null;
            let firstMessage = '';

            const selectChecks = [
                { key: 'loanTypeId', id: 'loanTypeId', msg: 'Please select a Type of Loan.' },
                { key: 'debitAccountId', id: 'debitAccountId', msg: 'Please select a Staff Loan G/L (Debit) account.' },
                { key: 'creditAccountId', id: 'creditAccountId', msg: 'Please select an Imprest G/L (Credit) account.' },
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

            const form = this.$refs.payrollLoanForm;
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
                this.toast('warning', 'Staff Loan G/L and Imprest G/L cannot be the same account.');
                return false;
            }

            if (this.exceedsOutstanding) {
                this.toast('warning', `Loan amount (${this.formatNumber(this.entryForm.loanAmount)}) exceeds available imprest balance (${this.formatNumber(this.availableToConvert)}).`);
                return false;
            }

            return true;
        },

        buildPayload() {
            const lt = this.findById(this.loanTypeList, this.entryForm.loanTypeId);
            const debitAcc = this.findById(this.accountsList, this.entryForm.debitAccountId);
            const creditAcc = this.findById(this.accountsList, this.entryForm.creditAccountId);

            const validLoanId = (this.isEditing && this.entryForm.id && this.entryForm.id !== this.emptyGuid)
                ? this.entryForm.id
                : null;

            const proposedJournalEntriesObj = {
                id: (this.proposedJournalHeaderId && this.proposedJournalHeaderId !== this.emptyGuid)
                    ? this.proposedJournalHeaderId
                    : this.uuid(),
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
                imprestId: this.entryForm.imprestId,
                employeeId: this.entryForm.employeeId || this.imprestDetails?.employeeId || this.emptyGuid,
                employeeName: this.entryForm.employeeName || this.imprestDetails?.employeeName || '',
                imprestNo: this.entryForm.imprestNo || this.imprestDetails?.imprestNo || '',
                imprestCategoryName: this.imprestDetails?.imprestCategoryName || this.entryForm.imprestCategoryName || '',
                loanDate: this.entryForm.loanDate,
                loanTypeId: this.entryForm.loanTypeId,
                loanTypeName: lt?.name || this.entryForm.loanTypeName || '',
                deductionStartDate: this.entryForm.deductionStartDate,
                durationMonths: parseInt(this.entryForm.durationMonths, 10) || 1,
                deductThisMonth: Boolean(this.entryForm.deductThisMonth),
                imprestAmount: this.breakdownTotals.imprestAmount,
                retirementAmount: this.breakdownTotals.retirement,
                writeOffAmount: this.breakdownTotals.writeOff,
                refundAmount: this.breakdownTotals.refund,
                balanceAmount: this.breakdownTotals.balance,
                loanAmount: Number(this.entryForm.loanAmount) || 0,
                monthlyDeduction: this.monthlyDeduction,
                currencyId: this.entryForm.currencyId || this.imprestDetails?.currencyId || this.emptyGuid,
                currencyCode: this.entryForm.currencyCode || this.imprestDetails?.currencyCode || 'GHS',
                currencyName: this.entryForm.currencyName || this.imprestDetails?.currencyName || 'Ghana Cedi',
                rate: Number(this.entryForm.rate) || 1,
                debitAccountId: this.entryForm.debitAccountId,
                debitAccountName: this.formatAccountDisplay(debitAcc) || this.entryForm.debitAccountName || '',
                creditAccountId: this.entryForm.creditAccountId,
                creditAccountName: this.formatAccountDisplay(creditAcc) || this.entryForm.creditAccountName || '',
                notes: (this.entryForm.notes || '').trim(),
                postedToGL: Boolean(this.entryForm.postedToGL),
                proposedJournalEntries: proposedJournalEntriesObj,
            };

            if (validLoanId) {
                payload.id = validLoanId;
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

        async savePayrollLoan() {
            if (this.isLoading || this.isReadOnly) return;
            if (!this.validateForm()) return;

            this.isLoading = true;
            try {
                const payload = this.buildPayload();
                const endpoint = this.isEditing && this.entryForm.id
                    ? `/GeneralLedger/UpdateImprestPayrollLoan?id=${encodeURIComponent(this.entryForm.id)}`
                    : '/GeneralLedger/CreateImprestPayrollLoan';

                const resp = await axios.post(endpoint, payload);
                const data = resp.data;

                if (data && data.success === false) {
                    const errMsg = this.extractApiError(data, `Unable to ${this.isEditing ? 'update' : 'convert imprest to'} payroll loan.`);
                    this.toast('error', errMsg);
                    return;
                }

                this.toast('success', `Imprest payroll loan conversion ${this.isEditing ? 'updated' : 'saved'} successfully.`);
                setTimeout(() => {
                    this.goToListing();
                }, 1100);
            } catch (err) {
                console.error('Error saving payroll loan conversion:', err);
                const errMsg = this.extractApiError(err?.response?.data, `Unable to ${this.isEditing ? 'update' : 'convert imprest to'} payroll loan.`);
                this.toast('error', errMsg);
            } finally {
                this.isLoading = false;
            }
        },

        async postPayrollLoan() {
            if (!this.isEditing || !this.entryForm.id || this.entryForm.postedToGL || this.isLoading) return;

            const confirm = await Swal.fire({
                title: 'Post Imprest Payroll Loan?',
                text: 'Posting will transfer this imprest balance to payroll loans in the general ledger permanently.',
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
                const resp = await axios.post('/GeneralLedger/PostImprestPayrollLoan', { ids: [this.entryForm.id] });
                const data = resp.data;
                if (data && (data.success === false || data.isSuccessful === false)) {
                    this.toast('error', this.extractApiError(data, 'Unable to post payroll loan conversion.'));
                    return;
                }

                this.entryForm.postedToGL = true;
                if (this.loadedSnapshot) this.loadedSnapshot.postedToGL = true;
                this.toast('success', 'Imprest payroll loan posted to GL successfully.');
            } catch (err) {
                console.error('Error posting payroll loan conversion:', err);
                this.toast('error', this.extractApiError(err?.response?.data, 'Unable to post payroll loan conversion.'));
            } finally {
                this.isLoading = false;
            }
        },

        async deletePayrollLoan() {
            if (!this.isEditing || !this.entryForm.id || this.entryForm.postedToGL || this.isLoading) return;

            const confirm = await Swal.fire({
                title: 'Delete Payroll Loan Conversion?',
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
                const resp = await axios.delete(`/GeneralLedger/DeleteImprestPayrollLoan?id=${encodeURIComponent(this.entryForm.id)}`);
                if (resp.data && resp.data.success === false) {
                    this.toast('error', this.extractApiError(resp.data, 'Unable to delete payroll loan conversion.'));
                    return;
                }
                this.toast('success', 'Payroll loan conversion deleted successfully.');
                this.goToListing();
            } catch (err) {
                console.error('Error deleting payroll loan conversion:', err);
                this.toast('error', 'Unable to delete payroll loan conversion.');
            } finally {
                this.isLoading = false;
            }
        },

        revertForm() {
            if (this.isEditing && this.entryForm.id) {
                if (this.loadedSnapshot) {
                    this.applyLoanRecord(this.loadedSnapshot, this.entryForm.id);
                } else {
                    this.loadLoanById(this.entryForm.id);
                }
            } else {
                this.newPayrollLoan();
            }
        },

        async initEntryData(imprestId = null) {
            try {
                const end = new Date().toISOString().split('T')[0];
                const startDate = new Date();
                startDate.setFullYear(startDate.getFullYear() - 5);
                const start = startDate.toISOString().split('T')[0];

                const initUrl = imprestId
                    ? `/GeneralLedger/InitImprestPayrollLoan?imprestId=${encodeURIComponent(imprestId)}`
                    : '/GeneralLedger/InitImprestPayrollLoan';

                const [initResp, retResp, woResp, refResp, loanResp] = await Promise.all([
                    axios.get(initUrl),
                    axios.get(`/GeneralLedger/GetImprestRetirements?startDate=${start}&endDate=${end}`).catch(() => ({ data: { result: [] } })),
                    axios.get(`/GeneralLedger/GetImprestWriteOffs?startDate=${start}&endDate=${end}`).catch(() => ({ data: { result: [] } })),
                    axios.get(`/GeneralLedger/GetImprestRefunds?startDate=${start}&endDate=${end}`).catch(() => ({ data: { result: [] } })),
                    axios.get(`/GeneralLedger/GetImprestPayrollLoans?startDate=${start}&endDate=${end}`).catch(() => ({ data: { result: [] } })),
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

                    this.loanAssetAccounts = this.accountsList.filter(a =>
                        (a.accountName && (a.accountName.toLowerCase().includes('loan') || a.accountName.toLowerCase().includes('staff') || a.accountName.toLowerCase().includes('advance'))) ||
                        String(a.accountNo).startsWith('1')
                    );

                    this.imprestAssetAccounts = this.accountsList.filter(a =>
                        (a.accountName && a.accountName.toLowerCase().includes('imprest')) ||
                        String(a.accountNo).startsWith('1')
                    );
                }

                const rawLoanTypes = Array.isArray(data.loanTypes)
                    ? data.loanTypes
                    : (Array.isArray(data.loanTypes?.data) ? data.loanTypes.data : []);
                this.loanTypeList = rawLoanTypes.map(lt => ({
                    ...lt,
                    displayName: lt.chargeInterest ? `${lt.name} (Interest Bearing)` : lt.name,
                }));

                if (data.defaultGlNumbers) {
                    this.defaultGlSetup = Array.isArray(data.defaultGlNumbers)
                        ? data.defaultGlNumbers[0]
                        : data.defaultGlNumbers;
                }

                const retList = retResp?.data?.result || [];
                if (Array.isArray(retList)) {
                    this.existingRetirementsList = retList.map(r => ({
                        ...r,
                        retirementDate: r.retirementDate ? String(r.retirementDate).split('T')[0] : '',
                    }));
                }

                const woList = woResp?.data?.result || [];
                if (Array.isArray(woList)) {
                    this.existingWriteOffsList = woList.map(w => ({
                        ...w,
                        writeOffDate: w.writeOffDate ? String(w.writeOffDate).split('T')[0] : '',
                    }));
                }

                const refList = refResp?.data?.result || [];
                if (Array.isArray(refList)) {
                    this.existingRefundsList = refList.map(r => ({
                        ...r,
                        refundDate: r.refundDate ? String(r.refundDate).split('T')[0] : '',
                    }));
                }

                const loanList = loanResp?.data?.result || [];
                if (Array.isArray(loanList)) {
                    this.existingLoansList = loanList.map(l => ({
                        ...l,
                        loanDate: l.loanDate ? String(l.loanDate).split('T')[0] : '',
                        deductionStartDate: l.deductionStartDate ? String(l.deductionStartDate).split('T')[0] : '',
                    }));
                }
            } catch (err) {
                console.error('Error initialising payroll loan conversion page:', err);
                this.toast('error', 'Unable to load payroll loan reference data.');
            }
        },

        bindFormInteractionListeners() {
            const form = this.$refs.payrollLoanForm;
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

        const rawLoanId = urlParams.get('id') || container?.dataset?.loanId;
        const targetLoanId = (rawLoanId && rawLoanId !== this.emptyGuid && rawLoanId.trim() !== '')
            ? rawLoanId.trim()
            : null;

        const rawImprestId = urlParams.get('imprestId') || container?.dataset?.imprestId;
        const targetImprestId = (rawImprestId && rawImprestId !== this.emptyGuid && rawImprestId.trim() !== '')
            ? rawImprestId.trim()
            : null;

        this.isShimmerLoading = true;
        try {
            await this.initEntryData(targetImprestId);

            if (targetLoanId) {
                await this.loadLoanById(targetLoanId);
            } else if (targetImprestId) {
                if (!this.imprestDetails) {
                    await this.fetchImprestDetails(targetImprestId);
                }
                this.newPayrollLoan();
            }
        } catch (err) {
            console.error('Initialization error on ConvertImprestToPayrollLoan page:', err);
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
