/**
 * General Ledger - Imprest Retirement Entry / Edit (Vue 3)
 * Dual-mode page:
 *   /GeneralLedger/RetireImprest?imprestId=<guid> (new retirement for a disbursement)
 *   /GeneralLedger/RetireImprest?id=<guid>        (edit / view existing retirement)
 * Listing lives on /GeneralLedger/Imprests?tab=retirements.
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
            costCenterList: [],
            costCenterHierarchyList: [],
            existingRetirementsList: [],
            defaultGlSetup: null,
            currentUser: '',

            selectedExistingRetirementId: '',
            loadedSnapshot: null,

            // Validation errors for custom <w-select> controls
            fieldErrors: {
                currencyId: '',
            },

            // Form state matching ImprestRetirement DTO
            entryForm: {
                id: null,
                imprestId: '',
                imprestNo: '',
                employeeId: '',
                employeeName: '',
                retirementDate: todayStr,
                amountRetired: 0,
                currencyId: '',
                currencyCode: 'GHS',
                currencyName: 'Ghana Cedi',
                rate: 1.0000,
                retiredBy: '',
                postedToGL: false,
                details: [],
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

        imprestRetirementsForSelected() {
            const targetId = this.entryForm.imprestId || this.imprestDetails?.id;
            if (!targetId) return [];
            const normalized = String(targetId).toLowerCase();
            return this.existingRetirementsList.filter(r =>
                String(r.imprestId || '').toLowerCase() === normalized
            );
        },

        totalSplitAmount() {
            if (!Array.isArray(this.entryForm.details)) return 0;
            const total = this.entryForm.details.reduce((sum, line) => sum + (Number(line.amount) || 0), 0);
            return Math.round((total + Number.EPSILON) * 100) / 100;
        },

        availableToRetire() {
            const outstanding = this.imprestOutstanding;
            if (this.isEditing && this.loadedSnapshot && !this.loadedSnapshot.postedToGL) {
                const sameImprest = String(this.loadedSnapshot.imprestId || '').toLowerCase() === String(this.entryForm.imprestId || '').toLowerCase();
                if (sameImprest) {
                    const combined = Math.round((outstanding + (Number(this.loadedSnapshot.amountRetired) || 0) + Number.EPSILON) * 100) / 100;
                    const disbursed = Number(this.imprestDetails?.amount || 0);
                    return disbursed > 0 ? Math.min(disbursed, combined) : combined;
                }
            }
            return outstanding;
        },

        remainingBalance() {
            return Math.round((this.availableToRetire - this.totalSplitAmount + Number.EPSILON) * 100) / 100;
        },

        exceedsOutstanding() {
            if (!this.imprestDetails) return false;
            if (this.availableToRetire <= 0) return false;
            return this.totalSplitAmount - this.availableToRetire > 0.009;
        },

        proposedJournalEntries() {
            const lines = [];
            (this.entryForm.details || []).forEach(line => {
                const amt = parseFloat(line.amount || 0);
                const ouInfo = this.findById(this.costCenterHierarchyList, line.ouId);
                const ouName = ouInfo ? ouInfo.name : (line.ouName || '—');
                const desc = line.description || (this.entryForm.imprestNo ? `Imprest retirement (${this.entryForm.imprestNo})` : 'Imprest retirement');

                if (line.debitAccountId || amt > 0) {
                    const debitAcc = this.findById(this.accountsList, line.debitAccountId);
                    lines.push({
                        accountId: line.debitAccountId || this.emptyGuid,
                        accountDisplay: this.formatAccountDisplay(debitAcc) || line.debitAccountName || '—',
                        description: desc,
                        ouId: (line.ouId && line.ouId !== this.emptyGuid) ? line.ouId : this.emptyGuid,
                        ouName,
                        referenceNumber: line.receiptNo || this.entryForm.imprestNo || '',
                        chequeNo: '',
                        debitAmount: amt > 0 ? amt : 0,
                        creditAmount: 0,
                    });
                }

                if (line.creditAccountId || amt > 0) {
                    const creditAcc = this.findById(this.accountsList, line.creditAccountId);
                    lines.push({
                        accountId: line.creditAccountId || this.emptyGuid,
                        accountDisplay: this.formatAccountDisplay(creditAcc) || line.creditAccountName || '—',
                        description: `${desc}${line.receiptNo ? ` · Receipt #${line.receiptNo}` : ''}`,
                        ouId: (line.ouId && line.ouId !== this.emptyGuid) ? line.ouId : this.emptyGuid,
                        ouName,
                        referenceNumber: line.receiptNo || this.entryForm.imprestNo || '',
                        chequeNo: '',
                        debitAmount: 0,
                        creditAmount: amt > 0 ? amt : 0,
                    });
                }
            });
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
            const hasValidLines = this.entryForm.details.length > 0 &&
                this.entryForm.details.every(d => d.debitAccountId && d.creditAccountId && Number(d.amount) > 0);
            const isBalanced = hasValidLines && Math.abs(debit - credit) < 0.009 && debit > 0;
            return { debit, credit, isBalanced };
        },
    },

    methods: {
        goToListing() {
            window.location.href = '/GeneralLedger/Imprests?tab=retirements';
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

        createEmptyDetailLine(custom = {}) {
            const defaultCreditId = (this.imprestDetails?.debitAccountId && this.imprestDetails.debitAccountId !== this.emptyGuid)
                ? this.imprestDetails.debitAccountId
                : (this.defaultGlSetup?.imprestGlAccountId && this.defaultGlSetup.imprestGlAccountId !== this.emptyGuid
                    ? this.defaultGlSetup.imprestGlAccountId
                    : '');
            const defaultOuId = (this.imprestDetails?.ouId && this.imprestDetails.ouId !== this.emptyGuid)
                ? this.imprestDetails.ouId
                : '';

            return {
                uid: 'ret_line_' + Math.random().toString(36).slice(2, 9),
                id: null,
                receiptDate: this.entryForm.retirementDate || new Date().toISOString().split('T')[0],
                receiptNo: '',
                description: '',
                amount: null,
                debitAccountId: '',
                debitAccountName: '',
                creditAccountId: defaultCreditId,
                creditAccountName: '',
                ouId: defaultOuId,
                ouName: '',
                ...custom,
            };
        },

        addDetailLine() {
            const line = this.createEmptyDetailLine();
            if (line.creditAccountId) this.onLineCreditAccountChange(line);
            if (line.ouId) this.onLineOuChange(line);
            this.entryForm.details.push(line);
        },

        duplicateDetailLine(idx) {
            const target = this.entryForm.details[idx];
            if (!target) return;
            const clone = {
                ...JSON.parse(JSON.stringify(target)),
                uid: 'ret_line_' + Math.random().toString(36).slice(2, 9),
                id: null,
            };
            this.entryForm.details.splice(idx + 1, 0, clone);
        },

        removeDetailLine(idx) {
            if (this.entryForm.details.length <= 1) {
                this.toast('warning', 'At least one retirement detail line is required.');
                return;
            }
            this.entryForm.details.splice(idx, 1);
        },

        onLineDebitAccountChange(line) {
            const acc = this.findById(this.accountsList, line.debitAccountId);
            line.debitAccountName = acc ? this.formatAccountDisplay(acc) : '';
        },

        onLineCreditAccountChange(line) {
            const acc = this.findById(this.accountsList, line.creditAccountId);
            line.creditAccountName = acc ? this.formatAccountDisplay(acc) : '';
        },

        onLineOuChange(line) {
            const ou = this.findById(this.costCenterHierarchyList, line.ouId);
            line.ouName = ou ? ou.name : '';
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
            this.entryForm.retiredBy = imprest.employeeName || this.currentUser || '';

            if (imprest.currencyId && imprest.currencyId !== this.emptyGuid) {
                this.entryForm.currencyId = imprest.currencyId;
                this.onCurrencyChange();
                if (Number(imprest.buyRate) > 0) {
                    this.entryForm.rate = Number(imprest.buyRate);
                }
            }

            (this.entryForm.details || []).forEach(line => {
                if (!line.creditAccountId && imprest.debitAccountId && imprest.debitAccountId !== this.emptyGuid) {
                    line.creditAccountId = imprest.debitAccountId;
                    this.onLineCreditAccountChange(line);
                }
                if (!line.ouId && imprest.ouId && imprest.ouId !== this.emptyGuid) {
                    line.ouId = imprest.ouId;
                    this.onLineOuChange(line);
                }
            });
        },

        async onSelectExistingRetirement() {
            if (!this.selectedExistingRetirementId) {
                this.newRetirement();
                return;
            }
            await this.loadRetirementById(this.selectedExistingRetirementId);
        },

        newRetirement() {
            const targetImprest = this.imprestDetails;
            const preservedImpId = targetImprest?.id || this.entryForm.imprestId || '';

            this.isEditing = false;
            this.selectedExistingRetirementId = '';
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
                retirementDate: todayStr,
                amountRetired: 0,
                currencyId: '',
                currencyCode: 'GHS',
                currencyName: 'Ghana Cedi',
                rate: 1.0000,
                retiredBy: targetImprest?.employeeName || this.currentUser || '',
                postedToGL: false,
                details: [],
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

            this.addDetailLine();

            if (window.history.pushState) {
                const targetUrl = preservedImpId
                    ? `/GeneralLedger/RetireImprest?imprestId=${encodeURIComponent(preservedImpId)}`
                    : '/GeneralLedger/RetireImprest';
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

            (this.entryForm.details || []).forEach(line => {
                if (line.debitAccountId) {
                    const acc = this.findById(this.accountsList, line.debitAccountId);
                    if (acc) {
                        line.debitAccountId = acc.id;
                        line.debitAccountName = this.formatAccountDisplay(acc);
                    }
                }
                if (line.creditAccountId) {
                    const acc = this.findById(this.accountsList, line.creditAccountId);
                    if (acc) {
                        line.creditAccountId = acc.id;
                        line.creditAccountName = this.formatAccountDisplay(acc);
                    }
                }
                if (line.ouId) {
                    const ou = this.findById(this.costCenterHierarchyList, line.ouId);
                    if (ou) {
                        line.ouId = ou.id;
                        line.ouName = ou.name;
                    }
                }
            });
        },

        buildDetailsFromJournalLines(pj, record, retDate) {
            const rawLines = Array.isArray(pj?.lines) ? pj.lines : (Array.isArray(pj?.Lines) ? pj.Lines : []);
            if (!rawLines.length) return [];

            const normalizeGuid = (val) => (val && val !== this.emptyGuid) ? val : '';
            const norm = rawLines.map(l => ({
                accountId: normalizeGuid(l.accountId ?? l.AccountId),
                accountDisplay: l.accountDisplay ?? l.AccountDisplay ?? '',
                description: (l.description ?? l.Description ?? '').trim(),
                debitAmount: Number(l.debitAmount ?? l.DebitAmount ?? 0),
                creditAmount: Number(l.creditAmount ?? l.CreditAmount ?? 0),
                ouId: normalizeGuid(l.ouId ?? l.OuId),
                ouName: l.ouName ?? l.OuName ?? '',
                referenceNumber: (l.referenceNumber ?? l.ReferenceNumber ?? '').trim(),
            }));

            const debitLines = norm.filter(l => l.debitAmount > 0);
            const creditLines = norm.filter(l => l.creditAmount > 0);
            const defaultCreditId = normalizeGuid(this.imprestDetails?.debitAccountId) || normalizeGuid(this.defaultGlSetup?.imprestGlAccountId);
            const impNo = (record.imprestNo || this.imprestDetails?.imprestNo || '').trim();

            if (!debitLines.length) return [];

            return debitLines.map((dLine, idx) => {
                const cLine = creditLines[idx] || creditLines[0] || null;
                let receiptNo = dLine.referenceNumber || cLine?.referenceNumber || '';
                if (receiptNo && impNo && receiptNo === impNo) {
                    receiptNo = '';
                }
                if (!receiptNo && cLine?.description) {
                    const match = cLine.description.match(/Receipt\s*#\s*([^·]+)/i);
                    if (match && match[1]) receiptNo = match[1].trim();
                }

                let desc = dLine.description;
                if (!desc && cLine?.description) {
                    desc = cLine.description.replace(/\s*·\s*Receipt\s*#.*$/i, '').trim();
                }
                if (desc && impNo && desc === `Imprest retirement (${impNo})`) {
                    desc = '';
                }

                return {
                    uid: 'ret_line_' + Math.random().toString(36).slice(2, 9),
                    id: null,
                    receiptDate: retDate,
                    receiptNo,
                    description: desc,
                    amount: dLine.debitAmount || cLine?.creditAmount || null,
                    debitAccountId: dLine.accountId,
                    debitAccountName: dLine.accountDisplay,
                    creditAccountId: cLine?.accountId || defaultCreditId,
                    creditAccountName: cLine?.accountDisplay || '',
                    ouId: dLine.ouId || cLine?.ouId || '',
                    ouName: dLine.ouName || cLine?.ouName || '',
                };
            });
        },

        async applyRetirementRecord(record, fallbackId = null) {
            if (!record) return;
            this.isEditing = true;
            const validId = (record.id && record.id !== this.emptyGuid) ? record.id : fallbackId;
            this.selectedExistingRetirementId = validId || '';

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
            const retDate = record.retirementDate ? String(record.retirementDate).split('T')[0] : todayStr;

            const targetImprestId = (record.imprestId && record.imprestId !== this.emptyGuid) ? record.imprestId : '';
            if (targetImprestId && (!this.imprestDetails || String(this.imprestDetails.id).toLowerCase() !== String(targetImprestId).toLowerCase())) {
                await this.fetchImprestDetails(targetImprestId);
            }
            if (targetImprestId && !this.imprestDetails) {
                this.imprestDetails = {
                    id: targetImprestId,
                    imprestNo: record.imprestNo || '',
                    employeeId: record.employeeId || '',
                    employeeName: record.employeeName || record.retiredBy || 'Employee',
                    amount: Number(record.amountRetired || 0),
                    balance: 0,
                    currencyId: record.currencyId || '',
                    currencyCode: record.currencyCode || 'GHS',
                    currencyName: record.currencyName || '',
                    buyRate: Number(record.rate) > 0 ? Number(record.rate) : 1,
                };
            }

            const listFallback = validId ? this.findById(this.existingRetirementsList, validId) : null;
            const rawDetails = (Array.isArray(record.details) && record.details.length)
                ? record.details
                : ((Array.isArray(record.Details) && record.Details.length)
                    ? record.Details
                    : ((Array.isArray(listFallback?.details) && listFallback.details.length) ? listFallback.details : []));

            let mappedDetails = [];
            if (rawDetails.length) {
                mappedDetails = rawDetails.map(d => ({
                    uid: 'ret_line_' + Math.random().toString(36).slice(2, 9),
                    id: (d.id && d.id !== this.emptyGuid) ? d.id : null,
                    receiptDate: d.receiptDate ? String(d.receiptDate).split('T')[0] : retDate,
                    receiptNo: d.receiptNo || '',
                    description: d.description || '',
                    amount: Number(d.amount || 0) || null,
                    debitAccountId: (d.debitAccountId && d.debitAccountId !== this.emptyGuid) ? d.debitAccountId : '',
                    debitAccountName: d.debitAccountName || '',
                    creditAccountId: (d.creditAccountId && d.creditAccountId !== this.emptyGuid) ? d.creditAccountId : '',
                    creditAccountName: d.creditAccountName || '',
                    ouId: (d.ouId && d.ouId !== this.emptyGuid) ? d.ouId : '',
                    ouName: d.ouName || '',
                }));
            } else {
                const journalReconstructed = this.buildDetailsFromJournalLines(pj, record, retDate);
                if (journalReconstructed.length) {
                    mappedDetails = journalReconstructed;
                } else {
                    const fallbackLine = this.createEmptyDetailLine({ receiptDate: retDate });
                    if (Number(record.amountRetired) > 0) {
                        fallbackLine.amount = Number(record.amountRetired);
                    }
                    mappedDetails = [fallbackLine];
                }
            }

            this.entryForm = {
                id: validId,
                imprestId: targetImprestId,
                imprestNo: record.imprestNo || this.imprestDetails?.imprestNo || '',
                employeeId: (record.employeeId && record.employeeId !== this.emptyGuid) ? record.employeeId : (this.imprestDetails?.employeeId || ''),
                employeeName: record.employeeName || this.imprestDetails?.employeeName || '',
                retirementDate: retDate,
                amountRetired: Number(record.amountRetired || 0),
                currencyId: (record.currencyId && record.currencyId !== this.emptyGuid) ? record.currencyId : (this.imprestDetails?.currencyId || ''),
                currencyCode: record.currencyCode || this.imprestDetails?.currencyCode || 'GHS',
                currencyName: record.currencyName || this.imprestDetails?.currencyName || 'Ghana Cedi',
                rate: Number(record.rate) > 0 ? Number(record.rate) : 1.0000,
                retiredBy: record.retiredBy || this.imprestDetails?.employeeName || '',
                postedToGL: Boolean(record.postedToGL),
                details: mappedDetails,
            };

            this.hydrateDropdowns();
            this.loadedSnapshot = JSON.parse(JSON.stringify(this.entryForm));
            this.clearValidationState();

            if (window.history.pushState && validId) {
                window.history.pushState({}, '', `/GeneralLedger/RetireImprest?id=${encodeURIComponent(validId)}`);
            }
        },

        async loadRetirementById(id) {
            if (!id || id === this.emptyGuid) return;
            this.isFetching = true;
            try {
                let record = null;
                try {
                    const resp = await axios.get(`/GeneralLedger/GetImprestRetirementDetails?id=${encodeURIComponent(id)}`);
                    const raw = resp.data?.result || resp.data;
                    if (raw && (raw.imprestId || raw.id)) {
                        record = raw;
                    }
                } catch (_) {}

                if (!record) {
                    record = this.findById(this.existingRetirementsList, id);
                }

                if (record) {
                    await this.applyRetirementRecord(record, id);
                } else {
                    this.toast('warning', 'Imprest retirement record could not be found.');
                }
            } catch (err) {
                console.error('Error loading imprest retirement:', err);
                this.toast('error', 'Unable to load imprest retirement details.');
            } finally {
                this.isFetching = false;
            }
        },

        clearValidationState() {
            Object.keys(this.fieldErrors).forEach(k => {
                this.fieldErrors[k] = '';
            });
            const form = this.$refs.retirementForm;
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
                this.toast('warning', 'Imprest details are required before saving a retirement.');
                return false;
            }

            let firstInvalidEl = null;
            let firstMessage = '';

            if (!this.entryForm.currencyId) {
                this.fieldErrors.currencyId = 'Please select a currency.';
                firstInvalidEl = document.getElementById('currencyId');
                firstMessage = this.fieldErrors.currencyId;
            } else {
                this.fieldErrors.currencyId = '';
            }

            const form = this.$refs.retirementForm;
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

            if (!this.entryForm.details.length) {
                this.toast('warning', 'Please add at least one retirement detail line.');
                return false;
            }

            for (let i = 0; i < this.entryForm.details.length; i++) {
                const line = this.entryForm.details[i];
                const rowNum = i + 1;
                if (!line.receiptDate) {
                    this.toast('warning', `Row #${rowNum}: Receipt date is required.`);
                    return false;
                }
                if (!line.description || !line.description.trim()) {
                    this.toast('warning', `Row #${rowNum}: Description is required.`);
                    return false;
                }
                if (isNaN(Number(line.amount)) || Number(line.amount) <= 0) {
                    this.toast('warning', `Row #${rowNum}: Split amount must be greater than zero.`);
                    return false;
                }
                if (!line.debitAccountId) {
                    this.toast('warning', `Row #${rowNum}: Please select a Debit G/L account.`);
                    return false;
                }
                if (!line.creditAccountId) {
                    this.toast('warning', `Row #${rowNum}: Please select a Credit G/L account.`);
                    return false;
                }
            }

            if (this.exceedsOutstanding) {
                this.toast('warning', `Total retired (${this.formatNumber(this.totalSplitAmount)}) exceeds available balance (${this.formatNumber(this.availableToRetire)}).`);
                return false;
            }

            return true;
        },

        buildPayload() {
            const validRetirementId = (this.isEditing && this.entryForm.id && this.entryForm.id !== this.emptyGuid)
                ? this.entryForm.id
                : null;

            const details = (this.entryForm.details || []).map(line => ({
                id: (line.id && line.id !== this.emptyGuid) ? line.id : this.emptyGuid,
                imprestRetirementId: validRetirementId || this.emptyGuid,
                receiptDate: line.receiptDate || this.entryForm.retirementDate,
                receiptNo: (line.receiptNo || '').trim(),
                description: (line.description || '').trim(),
                amount: Number(line.amount) || 0,
                debitAccountId: line.debitAccountId,
                creditAccountId: line.creditAccountId,
                ouId: (line.ouId && line.ouId !== this.emptyGuid) ? line.ouId : this.emptyGuid,
            }));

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

            return {
                id: validRetirementId || this.emptyGuid,
                imprestId: this.entryForm.imprestId,
                imprestNo: (this.entryForm.imprestNo || this.imprestDetails?.imprestNo || '').trim(),
                retirementDate: this.entryForm.retirementDate,
                amountRetired: this.totalSplitAmount,
                currencyId: this.entryForm.currencyId,
                rate: Number(this.entryForm.rate) || 1,
                retiredBy: (this.entryForm.retiredBy || '').trim(),
                postedToGL: Boolean(this.entryForm.postedToGL),
                details,
                proposedJournalEntries: proposedJournalEntriesObj,
            };
        },

        extractApiError(data, fallbackMsg) {
            if (!data) return fallbackMsg;
            if (typeof data.error === 'string' && data.error.trim()) return data.error;
            if (data.error?.message) return data.error.message;
            if (typeof data.message === 'string' && data.message.trim()) return data.message;
            return fallbackMsg;
        },

        async saveRetirement() {
            if (this.isLoading || this.isReadOnly) return;
            if (!this.validateForm()) return;

            this.isLoading = true;
            try {
                const payload = this.buildPayload();
                const endpoint = this.isEditing && this.entryForm.id
                    ? `/GeneralLedger/UpdateImprestRetirement?id=${encodeURIComponent(this.entryForm.id)}`
                    : '/GeneralLedger/CreateImprestRetirement';

                const resp = await axios.post(endpoint, payload);
                const data = resp.data;

                if (data && data.success === false) {
                    const errMsg = this.extractApiError(data, `Unable to ${this.isEditing ? 'update' : 'save'} imprest retirement.`);
                    this.toast('error', errMsg);
                    return;
                }

                this.toast('success', `Imprest retirement ${this.isEditing ? 'updated' : 'saved'} successfully.`);
                setTimeout(() => {
                    this.goToListing();
                }, 1100);
            } catch (err) {
                console.error('Error saving imprest retirement:', err);
                const errMsg = this.extractApiError(err?.response?.data, `Unable to ${this.isEditing ? 'update' : 'save'} imprest retirement.`);
                this.toast('error', errMsg);
            } finally {
                this.isLoading = false;
            }
        },

        async postRetirement() {
            if (!this.isEditing || !this.entryForm.id || this.entryForm.postedToGL || this.isLoading) return;

            const confirm = await Swal.fire({
                title: 'Post Imprest Retirement?',
                text: 'Posted imprest retirements will affect the general ledger permanently.',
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
                const resp = await axios.post('/GeneralLedger/PostImprestRetirement', { ids: [this.entryForm.id] });
                const data = resp.data;
                if (data && (data.success === false || data.isSuccessful === false)) {
                    this.toast('error', this.extractApiError(data, 'Unable to post imprest retirement.'));
                    return;
                }

                this.entryForm.postedToGL = true;
                if (this.loadedSnapshot) this.loadedSnapshot.postedToGL = true;
                this.toast('success', 'Imprest retirement posted to GL successfully.');
            } catch (err) {
                console.error('Error posting imprest retirement:', err);
                this.toast('error', this.extractApiError(err?.response?.data, 'Unable to post imprest retirement.'));
            } finally {
                this.isLoading = false;
            }
        },

        async deleteRetirement() {
            if (!this.isEditing || !this.entryForm.id || this.entryForm.postedToGL || this.isLoading) return;

            const confirm = await Swal.fire({
                title: 'Delete Imprest Retirement?',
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
                const resp = await axios.delete(`/GeneralLedger/DeleteImprestRetirement?id=${encodeURIComponent(this.entryForm.id)}`);
                if (resp.data && resp.data.success === false) {
                    this.toast('error', this.extractApiError(resp.data, 'Unable to delete imprest retirement.'));
                    return;
                }
                this.toast('success', 'Imprest retirement deleted successfully.');
                this.goToListing();
            } catch (err) {
                console.error('Error deleting imprest retirement:', err);
                this.toast('error', 'Unable to delete imprest retirement.');
            } finally {
                this.isLoading = false;
            }
        },

        revertForm() {
            if (this.isEditing && this.entryForm.id) {
                if (this.loadedSnapshot) {
                    this.applyRetirementRecord(this.loadedSnapshot, this.entryForm.id);
                } else {
                    this.loadRetirementById(this.entryForm.id);
                }
            } else {
                this.newRetirement();
            }
        },

        async initEntryData(imprestId = null) {
            try {
                const end = new Date().toISOString().split('T')[0];
                const startDate = new Date();
                startDate.setFullYear(startDate.getFullYear() - 2);
                const start = startDate.toISOString().split('T')[0];

                const initUrl = imprestId
                    ? `/GeneralLedger/InitImprestRetirement?imprestId=${encodeURIComponent(imprestId)}`
                    : '/GeneralLedger/InitImprestRetirement';

                const [initResp, retResp] = await Promise.all([
                    axios.get(initUrl),
                    axios.get(`/GeneralLedger/GetImprestRetirements?startDate=${start}&endDate=${end}`).catch(() => ({ data: { result: [] } })),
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

                if (Array.isArray(data.costCenters)) {
                    this.costCenterList = data.costCenters;
                    this.costCenterHierarchyList = this.buildCostCenterHierarchy(data.costCenters);
                }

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
            } catch (err) {
                console.error('Error initialising imprest retirement page:', err);
                this.toast('error', 'Unable to load imprest retirement reference data.');
            }
        },

        bindFormInteractionListeners() {
            const form = this.$refs.retirementForm;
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

        const rawRetirementId = urlParams.get('id') || container?.dataset?.retirementId;
        const targetRetirementId = (rawRetirementId && rawRetirementId !== this.emptyGuid && rawRetirementId.trim() !== '')
            ? rawRetirementId.trim()
            : null;

        const rawImprestId = urlParams.get('imprestId') || container?.dataset?.imprestId;
        const targetImprestId = (rawImprestId && rawImprestId !== this.emptyGuid && rawImprestId.trim() !== '')
            ? rawImprestId.trim()
            : null;

        this.isShimmerLoading = true;
        try {
            await this.initEntryData(targetImprestId);

            if (targetRetirementId) {
                await this.loadRetirementById(targetRetirementId);
            } else if (targetImprestId) {
                if (!this.imprestDetails) {
                    await this.fetchImprestDetails(targetImprestId);
                }
                this.newRetirement();
            }
        } catch (err) {
            console.error('Initialization error on RetireImprest page:', err);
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
