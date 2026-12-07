/**
 * vat-withholding-payment-voucher.js
 * Supplier Payment Voucher page dedicated to paying VAT Withholding Tax
 * from Unpaid VAT Withholding (?sourceVoucherId=<id>).
 *
 * Behaviour:
 *  - Single transaction line strictly for VAT Withholding (DR VAT Withheld G/L).
 *  - User selects their preferred Bank G/L to form the credit leg (CR Bank G/L).
 *  - Saves as a regular Supplier Payment Voucher (/GeneralLedger/CreateVoucher or UpdateVoucher)
 *    alongside its proposed journal entry (/GeneralLedger/SaveJournal).
 */
const { createApp, ref, shallowRef, reactive, computed, watch, onMounted } = Vue;

createApp({
    setup() {
        const emptyGuid = '00000000-0000-0000-0000-000000000000';

        // ── UI / Lifecycle State ──────────────────────────────────────
        const isLoading        = ref(false);
        const isShimmerLoading = ref(true);
        const showSaveMenu     = ref(false);

        const sourceVoucherId  = ref(
            (typeof window.sourceVoucherId !== 'undefined' && window.sourceVoucherId && window.sourceVoucherId !== emptyGuid)
                ? window.sourceVoucherId : ''
        );
        const voucherId        = ref(
            (typeof window.voucherId !== 'undefined' && window.voucherId && window.voucherId !== emptyGuid)
                ? window.voucherId : ''
        );
        const isEditMode       = ref(Boolean(voucherId.value));
        const isPosted         = ref(false);

        // Source withholding voucher metadata
        const sourceBatchNumber        = ref('');
        const sourceSupplierName       = ref('');
        const sourceVatWithholdingRate = ref(0);

        // ── Header Fields (matches screenshot) ────────────────────────
        const supplierId       = ref('');
        const receiptDate      = ref(moment().format('YYYY-MM-DD'));
        const bankAccountId    = ref('');
        const bankBranch       = ref('');
        const batchOriginator  = ref(window.currentUserName || 'Administrator');
        const batchNo          = ref('');
        const currencyId       = ref('');
        const currencyRate     = ref(1);
        const isMultiCurrency  = ref(false);
        const modePayment      = ref('Cash');
        const chequeNo         = ref('');
        const graCertificateNo = ref('');

        // ── Single Transaction Line (VAT Withholding ONLY) ────────────
        const detailLine = reactive({
            id:          '',
            invoiceNo:   '0',
            referenceNo: '',
            accountId:   '',
            description: '',
            amount:      0,
            ouId:        '',
        });

        // ── Reference Lists ───────────────────────────────────────────
        const supplierList           = ref([]);
        const accountsList           = ref([]);
        const bankGlAccountsList     = ref([]);
        const bankAccountList        = ref([]);
        const currencyList           = ref([]);
        const costCenterHierachyList = ref([]);
        const costCenterList         = ref([]);
        const costCenterNameList     = ref([]);
        const defaultVatWhAccountId  = ref('');
        const companyName            = ref('');
        const proposedJournalHeaderId     = ref('');
        const proposedJournalDetailIdList = ref([]);

        // ── Preview Modal State ───────────────────────────────────────
        const showPreviewModal = ref(false);
        const previewReport    = shallowRef(null);
        const previewExporters = shallowRef(null);
        const isPreviewLoading = ref(false);
        const previewError     = ref('');

        // ── Validation Errors ─────────────────────────────────────────
        const errors = reactive({
            supplierId:    false,
            receiptDate:   false,
            bankAccountId: false,
            currencyId:    false,
            accountId:     false,
            amount:        false,
        });

        // ── Helpers ───────────────────────────────────────────────────
        function uuid() {
            return ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c =>
                (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)
            );
        }

        function roundNumber(n) {
            return Math.round((parseFloat(n || 0) + Number.EPSILON) * 100) / 100;
        }

        function fmtNum(n) {
            return new Intl.NumberFormat('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            }).format(n ?? 0);
        }

        function fmtDisplayDate(val) {
            if (!val) return '—';
            const m = moment(val);
            return m.isValid() ? m.format('DD - MMM - YYYY') : val;
        }

        function formatAccountDisplay(account) {
            if (!account) return '--';
            if (account.accountNo && account.accountName) {
                return `${account.accountNo} — ${account.accountName}`;
            }
            if (account.accountIdentifier) {
                return account.accountIdentifier.replace(' - ', ' — ');
            }
            return account.accountName || '--';
        }

        function toastHandler(type, message = 'An unexpected error occurred.') {
            if (typeof Swal === 'undefined') { console.log(`[${type}] ${message}`); return; }
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon: type === 'error' ? 'error' : type === 'warning' ? 'warning' : 'success',
                title: message,
                showConfirmButton: false,
                timer: 4000,
                timerProgressBar: true,
            });
        }

        function resolveBankAccount(idOrAccountId) {
            if (!idOrAccountId || idOrAccountId === emptyGuid) return null;
            const target = String(idOrAccountId).toLowerCase();
            let bank = bankAccountList.value.find(b => String(b.id).toLowerCase() === target);
            if (bank) return bank;
            bank = bankAccountList.value.find(b => String(b.accountId).toLowerCase() === target);
            return bank || null;
        }

        function findAccountById(id) {
            if (!id || id === emptyGuid) return null;
            const target = String(id).toLowerCase();
            return accountsList.value.find(a => String(a.id).toLowerCase() === target) || null;
        }

        // ── Cost Centre Hierarchy ─────────────────────────────────────
        function getHierachyName(id, visited = new Set()) {
            if (!id || visited.has(id)) return;
            visited.add(id);
            let parentId, returnName;
            for (const item of costCenterList.value) {
                if (String(item.id).toLowerCase() === String(id).toLowerCase()) {
                    parentId = item.parentId;
                    returnName = item.name;
                    break;
                }
            }
            if (parentId && parentId !== emptyGuid) getHierachyName(parentId, visited);
            if (returnName) costCenterNameList.value.push(returnName);
        }

        function parseCostCenterHierachy(dataArr) {
            costCenterList.value = dataArr || [];
            const result = [];
            for (const cc of costCenterList.value) {
                costCenterNameList.value = [];
                getHierachyName(cc.id, new Set());
                const name = [...new Set(costCenterNameList.value)].join().replace(/,/g, '/');
                result.push({
                    id: cc.id,
                    name: name || cc.name,
                    parentId: cc.parentId,
                    rawName: cc.name,
                    tenantId: cc.tenantId
                });
            }
            return result;
        }

        // ── Computed ──────────────────────────────────────────────────
        const detailAmount = computed(() => roundNumber(detailLine.amount));

        const selectedCurrency = computed(() =>
            currencyList.value.find(c => String(c.id).toLowerCase() === String(currencyId.value || '').toLowerCase()) || null
        );

        const currencyCode = computed(() => selectedCurrency.value?.currencyCode || 'GHS');
        const currencyName = computed(() => selectedCurrency.value?.currencyName || 'Ghana Cedi');

        const currencySymbol = computed(() => {
            const code = currencyCode.value;
            if (!code || code === 'GHS') return 'GH¢';
            if (code === 'USD') return '$';
            if (code === 'EUR') return '€';
            if (code === 'GBP') return '£';
            return code + ' ';
        });

        const formattedCurrencyRate = computed(() => {
            const r = parseFloat(currencyRate.value);
            return isFinite(r) ? r.toFixed(4) : '1.0000';
        });

        const bankGlList = computed(() => {
            if (bankGlAccountsList.value && bankGlAccountsList.value.length > 0) {
                if (bankAccountId.value && !bankGlAccountsList.value.some(b => String(b.id).toLowerCase() === String(bankAccountId.value).toLowerCase())) {
                    const acc = findAccountById(bankAccountId.value);
                    if (acc) return [acc, ...bankGlAccountsList.value];
                }
                return bankGlAccountsList.value;
            }
            if (bankAccountList.value && bankAccountList.value.length > 0) {
                return bankAccountList.value;
            }
            return accountsList.value;
        });

        /**
         * Two-leg Proposed Journal Entry:
         *   1. DR  VAT Withheld G/L     (detailLine.accountId)
         *   2. CR  Selected Bank G/L    (bankAccountId -> GL CoA Id)
         */
        const proposedJournalEntries = computed(() => {
            const lines = [];
            const amt = parseFloat(detailLine.amount || 0);
            const ouInfo = costCenterHierachyList.value.find(
                x => String(x.id).toLowerCase() === String(detailLine.ouId || '').toLowerCase()
            );
            const ouId = detailLine.ouId || emptyGuid;
            const ouName = ouInfo ? ouInfo.name : '--';
            const refNo = detailLine.referenceNo || batchNo.value || '';

            // 1. Debit Leg — VAT Withheld G/L
            if (detailLine.accountId || amt > 0) {
                const debitAcc = findAccountById(detailLine.accountId);
                lines.push({
                    accountId:       detailLine.accountId || emptyGuid,
                    accountDisplay:  formatAccountDisplay(debitAcc),
                    description:     detailLine.description || 'VAT withholding tax payment',
                    debitAmount:     amt,
                    creditAmount:    0,
                    ouId,
                    ouName,
                    referenceNumber: refNo,
                    chequeNo:        modePayment.value === 'Cheque' ? (chequeNo.value || '') : '',
                });
            }

            // 2. Credit Leg — User's preferred Bank G/L
            if (bankAccountId.value || amt > 0) {
                const matchedBank = resolveBankAccount(bankAccountId.value);
                const glBankId = matchedBank ? (matchedBank.accountId || matchedBank.id) : bankAccountId.value;
                const bankAccInfo = bankGlAccountsList.value.find(x => String(x.id).toLowerCase() === String(glBankId).toLowerCase())
                    || findAccountById(glBankId)
                    || findAccountById(bankAccountId.value)
                    || (matchedBank ? { accountNo: matchedBank.accountNo, accountName: matchedBank.accountName } : null);

                lines.push({
                    accountId:       glBankId || emptyGuid,
                    accountDisplay:  formatAccountDisplay(bankAccInfo),
                    description:     batchNo.value
                        ? `VAT withholding payment (#${batchNo.value})`
                        : 'VAT withholding payment from bank / cash',
                    debitAmount:     0,
                    creditAmount:    amt,
                    ouId,
                    ouName,
                    referenceNumber: refNo,
                    chequeNo:        modePayment.value === 'Cheque' ? (chequeNo.value || '') : '',
                });
            }

            return lines;
        });

        const proposedJournalTotals = computed(() => {
            let debit = 0;
            let credit = 0;
            proposedJournalEntries.value.forEach(r => {
                debit  += parseFloat(r.debitAmount  || 0);
                credit += parseFloat(r.creditAmount || 0);
            });
            debit  = roundNumber(debit);
            credit = roundNumber(credit);
            const hasBothAccounts = Boolean(detailLine.accountId) && Boolean(bankAccountId.value);
            const isBalanced = hasBothAccounts && debit > 0 && Math.abs(debit - credit) < 0.009;
            return { debit, credit, isBalanced };
        });

        // ── Reference API Calls ───────────────────────────────────────
        async function getAccounts() {
            try {
                const res = await axios.get('/GeneralLedger/GetAccountDetails?pageNo=1&pageSize=5000&isActive=true');
                const raw = res.data?.result?.data || res.data?.result || res.data?.data || (Array.isArray(res.data) ? res.data : []);
                raw.forEach(v => { v.accountIdentifier = `${v.accountNo} - ${v.accountName}`; });
                accountsList.value = raw;
            } catch (err) {
                console.error('Failed to get GL accounts:', err);
                toastHandler('error', 'Unable to retrieve GL accounts.');
            }
        }

        async function getBankGlAccounts() {
            try {
                const res = await axios.get('/GeneralLedger/GetBankGlAccounts');
                const raw = res.data?.result?.data || res.data?.result || res.data?.data || (Array.isArray(res.data) ? res.data : []);
                raw.forEach(v => { v.accountIdentifier = `${v.accountNo} - ${v.accountName}`; });
                bankGlAccountsList.value = raw;
            } catch (err) {
                console.error('Failed to get bank GL accounts:', err);
                toastHandler('error', 'Unable to retrieve Bank GL accounts.');
            }
        }

        async function getBankAccounts() {
            try {
                const res = await axios.get('/GeneralLedger/GetBankAccounts?pageNo=1&pageSize=2000');
                const raw = res.data?.result || [];
                bankAccountList.value = raw.map(b => ({
                    id:             b.id,
                    bankAccountId:  b.id,
                    accountId:      b.accountId,
                    accountNo:      b.accountNo,
                    accountName:    b.accountName,
                    bankId:         b.bankId,
                    bankName:       b.bankName,
                    bankBranchName: b.bankBranchName || b.bankName || '',
                    accountIdentifier: `${b.accountNo ? b.accountNo + ' - ' : ''}${b.bankName ? b.bankName + ' ' : ''}(${b.accountName || ''})`.trim() || b.accountName || b.accountNo,
                    currencyId:     b.currencyId
                }));
            } catch (err) {
                console.warn('Bank accounts load error (optional):', err);
            }
        }

        async function getCostCenters() {
            try {
                const res = await axios.get('/SharedResource/GetCostCenters?pageNo=1&pageSize=2000');
                costCenterHierachyList.value = parseCostCenterHierachy(res.data?.result || []);
            } catch {
                try {
                    const jRes = await axios.get('/GeneralLedger/InitJournalEntry');
                    costCenterHierachyList.value = parseCostCenterHierachy(jRes.data?.costCenters?.result || []);
                } catch {
                    toastHandler('error', 'Unable to retrieve cost centers.');
                }
            }
        }

        async function getCurrencies() {
            try {
                const res = await axios.get('/SharedResource/GetCurrencies?pageNo=1&pageSize=100');
                currencyList.value = res.data?.result || [];
            } catch (err) {
                console.error('Failed to get currencies:', err);
                toastHandler('error', 'Unable to retrieve currencies.');
            }
        }

        async function getSuppliers() {
            try {
                const res = await axios.get('/SharedResource/GetSuppliers?pageNo=1&pageSize=500');
                supplierList.value = res.data?.result || [];
            } catch (err) {
                console.error('Failed to get suppliers:', err);
                toastHandler('error', 'Unable to retrieve suppliers.');
            }
        }

        async function getDefaultGlSetup() {
            try {
                const res = await axios.get('/GeneralLedger/GetDefaultGlNumbersSetup');
                let d = res.data?.result || res.data?.Result || res.data;
                if (Array.isArray(d)) d = d[0];
                if (!d) return;
                // Try VAT withholding account first, then fall back to general withholding account
                if (d.vatWithholdingTaxAccountId && d.vatWithholdingTaxAccountId !== emptyGuid) {
                    defaultVatWhAccountId.value = d.vatWithholdingTaxAccountId;
                } else if (d.withholdingTaxAccountId && d.withholdingTaxAccountId !== emptyGuid) {
                    defaultVatWhAccountId.value = d.withholdingTaxAccountId;
                }
            } catch { /* optional */ }
        }

        function applySystemNumberPattern(sn) {
            const prefix  = sn.prefix  != null ? sn.prefix  : '';
            const suffix  = sn.suffix  != null ? sn.suffix  : '';
            const lastNo  = sn.lastNo  != null ? sn.lastNo  : 0;
            const padding = sn.padding != null ? parseInt(sn.padding, 10) : 0;
            const pattern = (sn.formatPattern && sn.formatPattern.trim())
                ? sn.formatPattern.trim() : '{prefix}{number}{suffix}';
            const paddedNo = padding > 0 ? String(lastNo).padStart(padding, '0') : String(lastNo);
            return pattern
                .replace(/\{PREFIX\}/gi, prefix)
                .replace(/\{NO\}/gi, paddedNo)
                .replace(/\{number\}/gi, paddedNo)
                .replace(/\{SUFFIX\}/gi, suffix);
        }

        async function getSystemNumbers() {
            try {
                const res = await axios.get('/SharedResource/GetSystemNumbers');
                const raw = res.data?.result || [];
                const voucherSys = raw.find(s => s.key && s.key.toLowerCase() === 'gl-voucher-batch-id');
                if (voucherSys && !batchNo.value) {
                    batchNo.value = applySystemNumberPattern(voucherSys);
                }
            } catch { /* optional */ }
        }

        async function loadCompanyProfile() {
            try {
                const res = await axios.get('/GeneralLedger/GetBusinessProfile');
                const prof = res.data?.result;
                companyName.value = prof?.companyName || prof?.businessName || '';
            } catch {
                companyName.value = '';
            }
        }

        // ── Pre-populate from Unpaid VAT Withholding Source Voucher ───
        async function loadSourceWithholdingVoucher(srcId) {
            try {
                const res = await axios.get(`/GeneralLedger/GetVoucherDetails?id=${encodeURIComponent(srcId)}`);
                const v = res.data?.result || res.data;
                if (!v) return;

                const wh = v.withholdingSettings || {};
                const whSummary = wh.summary || {};

                sourceBatchNumber.value        = v.batchNo || v.batchNumber || '';
                sourceSupplierName.value       = v.supplierName || v.recipient || '';

                // Resolve VAT withholding rate from taxFlags (key='vatWh') or fallback field
                const vatWhFlag = Array.isArray(wh.taxFlags)
                    ? wh.taxFlags.find(t => t.key === 'vatWh' && t.enabled)
                    : null;
                sourceVatWithholdingRate.value = parseFloat(
                    vatWhFlag?.rate != null ? vatWhFlag.rate : (v.withHoldingVatPercentage || 0)
                );

                // Currency from source voucher (keep default if missing)
                if (v.currencyId && v.currencyId !== emptyGuid) {
                    currencyId.value = v.currencyId;
                }
                if (v.currencyRate != null) {
                    currencyRate.value = v.currencyRate;
                }
                isMultiCurrency.value = Boolean(v.isMultiCurrency);

                // Supplier / Payee: prefer GRA authority supplier if present, otherwise source voucher supplier
                const graSupplier = supplierList.value.find(s => {
                    const n = (s.name || '').trim().toLowerCase();
                    return n === 'gra' || n.includes('ghana revenue') || n.startsWith('gra ') || n.includes('(gra)');
                });
                if (graSupplier) {
                    supplierId.value = graSupplier.id;
                } else if (v.supplierId && v.supplierId !== emptyGuid) {
                    supplierId.value = v.supplierId;
                }

                // Resolve single VAT Withholding transaction line details
                const rawDetails = Array.isArray(v.details) ? v.details : (Array.isArray(v.lines) ? v.lines : []);
                const firstDetail = rawDetails[0] || {};

                // Find VAT Withholding G/L account from withholdingSettings
                const pje = v.proposedJournalEntries || v.proposedJournalEntry || {};
                const jLines = Array.isArray(pje) ? pje : (pje.lines || []);

                // Prefer vatWithHoldingAccountId from withholdingSettings
                const vatWhAccIdCandidate = (wh.vatWithHoldingAccountId && wh.vatWithHoldingAccountId !== emptyGuid)
                    ? wh.vatWithHoldingAccountId
                    : ((v.vatWithHoldingAccountId && v.vatWithHoldingAccountId !== emptyGuid)
                        ? v.vatWithHoldingAccountId
                        : defaultVatWhAccountId.value);

                // Match the specific VAT Withholding credit line in proposed journal
                const vatWhJournalLine = jLines.find(l => {
                    const credit = parseFloat(l.creditAmount || 0);
                    if (credit <= 0) return false;
                    if (vatWhAccIdCandidate && String(l.accountId || '').toLowerCase() === String(vatWhAccIdCandidate).toLowerCase()) {
                        return true;
                    }
                    const desc = (l.description || '').toLowerCase();
                    return desc.includes('vat') && desc.includes('withhold');
                });

                const resolvedAccountId = vatWhJournalLine?.accountId
                    || vatWhAccIdCandidate
                    || '';

                // VAT withheld amount: summary.totalVatWithheld -> v.totalVatWithheld -> journal line
                const resolvedAmount = parseFloat(
                    whSummary.totalVatWithheld != null
                        ? whSummary.totalVatWithheld
                        : (v.totalVatWithheld != null
                            ? v.totalVatWithheld
                            : (vatWhJournalLine?.creditAmount || 0))
                );

                // Match Cost Center (OU)
                const rawOuId = vatWhJournalLine?.ouId || firstDetail.ouId || '';
                const matchedOu = costCenterHierachyList.value.find(
                    c => String(c.id).toLowerCase() === String(rawOuId || '').toLowerCase()
                );

                const ratePrefix = sourceVatWithholdingRate.value > 0 ? `${sourceVatWithholdingRate.value}% ` : '';
                const supplierSuffix = sourceSupplierName.value ? ` - ${sourceSupplierName.value}` : '';
                const defaultDesc = `${ratePrefix}VAT Withholding Tax${supplierSuffix}`.trim();

                detailLine.id          = uuid();
                detailLine.invoiceNo   = firstDetail.invoiceNo || '0';
                detailLine.referenceNo = sourceBatchNumber.value || firstDetail.referenceNo || '';
                detailLine.accountId   = resolvedAccountId ? (findAccountById(resolvedAccountId)?.id || resolvedAccountId) : '';
                detailLine.description = defaultDesc;
                detailLine.amount      = roundNumber(resolvedAmount);
                detailLine.ouId        = matchedOu ? matchedOu.id : '';
            } catch (err) {
                console.error('Failed to load source VAT withholding voucher:', err);
                toastHandler('error', 'Unable to load source VAT withholding voucher details.');
            }
        }

        // ── Load existing saved payment voucher for Edit mode (?id=) ──
        async function loadExistingVoucher(id) {
            try {
                const res = await axios.get(`/GeneralLedger/GetVoucherDetails?id=${encodeURIComponent(id)}`);
                const v = res.data?.result;
                if (!v) return;

                if (v.id && v.id !== emptyGuid) voucherId.value = v.id;
                if (v.supplierId && v.supplierId !== emptyGuid) supplierId.value = v.supplierId;

                if (v.bankAccountId && v.bankAccountId !== emptyGuid) {
                    const targetId = String(v.bankAccountId).toLowerCase();
                    let matchedGl = bankGlAccountsList.value.find(b => String(b.id).toLowerCase() === targetId);
                    if (!matchedGl) {
                        const bankRecord = resolveBankAccount(v.bankAccountId);
                        if (bankRecord?.accountId) {
                            matchedGl = bankGlAccountsList.value.find(b =>
                                String(b.id).toLowerCase() === String(bankRecord.accountId).toLowerCase()
                            );
                        }
                    }
                    bankAccountId.value = matchedGl ? matchedGl.id : v.bankAccountId;
                }

                currencyId.value      = v.currencyId || '';
                currencyRate.value    = v.currencyRate != null ? v.currencyRate : 1;
                isMultiCurrency.value = Boolean(v.isMultiCurrency);
                modePayment.value     = v.modePayment || v.modeOfPayment || 'Cash';
                receiptDate.value     = (v.paymentDate || v.voucherEntryDate)
                    ? moment(v.paymentDate || v.voucherEntryDate).format('YYYY-MM-DD')
                    : moment().format('YYYY-MM-DD');
                batchNo.value         = v.batchNo || '';
                chequeNo.value        = v.chequeNo || '';
                graCertificateNo.value = v.receiptNo || v.graCertificateNo || '';
                isPosted.value        = Boolean(v.isPosted);

                const lineItems = v.details || v.lines || [];
                const d = lineItems[0];
                if (d) {
                    detailLine.id          = d.id || uuid();
                    detailLine.invoiceNo   = d.invoiceNo || '0';
                    detailLine.referenceNo = d.referenceNo || '';
                    detailLine.accountId   = d.accountId ? (findAccountById(d.accountId)?.id || d.accountId) : '';
                    detailLine.description = d.description || '';
                    detailLine.amount      = roundNumber(d.localDebitAmount != null ? d.localDebitAmount : (d.amount || 0));
                    detailLine.ouId        = d.ouId && d.ouId !== emptyGuid
                        ? (costCenterHierachyList.value.find(c => String(c.id).toLowerCase() === String(d.ouId).toLowerCase())?.id || '')
                        : '';
                }

                const pj = v.proposedJournalEntries || v.proposedJournalEntry || res.data?.proposedJournalHeader;
                if (pj) {
                    proposedJournalHeaderId.value = pj.id || pj.headerId || '';
                    if (Array.isArray(pj.detailIds)) {
                        proposedJournalDetailIdList.value = pj.detailIds;
                    } else if (Array.isArray(res.data?.proposedJournalDetails)) {
                        proposedJournalDetailIdList.value = res.data.proposedJournalDetails.map(a => a.id);
                    }
                }
            } catch (err) {
                console.error('Failed to load voucher details:', err);
                toastHandler('error', 'Unable to load voucher details.');
            }
        }

        // ── Validation & Payloads ─────────────────────────────────────
        function validate() {
            const amt = parseFloat(detailLine.amount || 0);
            errors.supplierId    = !supplierId.value;
            errors.receiptDate   = !receiptDate.value;
            errors.bankAccountId = !bankAccountId.value;
            errors.currencyId    = !currencyId.value;
            errors.accountId     = !detailLine.accountId;
            errors.amount        = !(amt > 0);
            return !Object.values(errors).some(Boolean);
        }

        function buildVoucherPayload() {
            const supplierInfo   = supplierList.value.find(a => String(a.id).toLowerCase() === String(supplierId.value).toLowerCase());
            const bankRecord     = resolveBankAccount(bankAccountId.value);
            const payloadBankId  = bankRecord ? bankRecord.id : bankAccountId.value;
            const glBankId       = bankRecord ? (bankRecord.accountId || bankRecord.id) : bankAccountId.value;
            const bankAccInfo    = bankGlAccountsList.value.find(a => String(a.id).toLowerCase() === String(glBankId).toLowerCase())
                || findAccountById(glBankId)
                || findAccountById(bankAccountId.value);
            const currInfo       = selectedCurrency.value;
            const debitAccInfo   = findAccountById(detailLine.accountId);
            const ouInfo         = costCenterHierachyList.value.find(a => String(a.id).toLowerCase() === String(detailLine.ouId || '').toLowerCase());
            const amt            = roundNumber(detailLine.amount);

            const details = [{
                id:                 (detailLine.id && detailLine.id !== emptyGuid) ? detailLine.id : uuid(),
                withHold:           false,
                invoiceNo:          detailLine.invoiceNo || '',
                referenceNo:        detailLine.referenceNo || '',
                accountId:          detailLine.accountId,
                debitAccountName:   debitAccInfo ? debitAccInfo.accountIdentifier : '',
                description:        detailLine.description || '',
                localDebitAmount:   amt,
                foreignDebitAmount: isMultiCurrency.value && parseFloat(currencyRate.value) > 0
                    ? roundNumber(amt / parseFloat(currencyRate.value))
                    : 0,
                ouId:               detailLine.ouId || emptyGuid,
                ouName:             ouInfo ? ouInfo.name : '--',
                hasImprest:         false,
            }];

            const withholdingSettings = {
                hasWithHolding:            false,
                withHoldingRate:           0,
                taxType:                   '',
                withHoldingAccountId:      emptyGuid,
                withHoldingAccountName:    '',
                vatWithHoldingAccountId:   emptyGuid,
                vatWithHoldingAccountName: '',
                totalVatAmount:            0,
                baseAmount:                amt,
                taxFlags:                  [],
                summary: {
                    grossAmount:      amt,
                    totalWithheld:    0,
                    totalRetained:    0,
                    totalVatWithheld: 0,
                    netAmount:        amt,
                },
            };

            const proposedJournalEntriesObj = {
                id:          (proposedJournalHeaderId.value && proposedJournalHeaderId.value !== emptyGuid) ? proposedJournalHeaderId.value : uuid(),
                detailIds:   proposedJournalDetailIdList.value || [],
                isBalanced:  Boolean(proposedJournalTotals.value.isBalanced),
                totalDebit:  parseFloat(proposedJournalTotals.value.debit || 0),
                totalCredit: parseFloat(proposedJournalTotals.value.credit || 0),
                lines: proposedJournalEntries.value.map(l => ({
                    accountId:       l.accountId || emptyGuid,
                    accountDisplay:  l.accountDisplay || '',
                    description:     l.description || '',
                    debitAmount:     parseFloat(l.debitAmount || 0),
                    creditAmount:    parseFloat(l.creditAmount || 0),
                    ouId:            l.ouId || emptyGuid,
                    ouName:          l.ouName || '',
                    referenceNumber: l.referenceNumber || '',
                    chequeNo:        l.chequeNo || '',
                })),
            };

            return {
                id:                voucherId.value || emptyGuid,
                supplierId:        supplierId.value || emptyGuid,
                supplierName:      supplierInfo ? supplierInfo.name : '',
                employeeId:        emptyGuid,
                employeeName:      '',
                customerId:        emptyGuid,
                customerName:      '',
                voucherType:       'supplier-vat-wh-payment',
                sourceVoucherId:    sourceVoucherId.value,
                voucherEntryDate:  receiptDate.value,
                bankAccountId:     payloadBankId,
                bankAccountName:   bankRecord ? bankRecord.accountIdentifier : (bankAccInfo ? bankAccInfo.accountIdentifier : ''),
                bankGlAccountName: bankAccInfo ? bankAccInfo.accountName : (bankRecord?.accountName || ''),
                bankId:            bankRecord?.bankId || emptyGuid,
                bankName:          bankBranch.value || bankRecord?.bankName || '',
                currencyId:        currencyId.value || emptyGuid,
                currencyName:      currInfo ? currInfo.currencyName : '',
                currencyCode:      currInfo ? currInfo.currencyCode : '',
                currencyRate:      currencyRate.value != null ? parseFloat(currencyRate.value) : 1,
                isMultiCurrency:   Boolean(isMultiCurrency.value),
                modePayment:       modePayment.value,
                paymentDate:       receiptDate.value,
                batchNo:           batchNo.value,
                chequeNo:          modePayment.value === 'Cheque' ? chequeNo.value : '',
                receiptNo:         graCertificateNo.value || '',
                isPosted:          false,
                grossAmount:       amt,
                netAmount:         amt,
                details,
                withholdingSettings,
                retentions:        [],
                proposedJournalEntries: proposedJournalEntriesObj,
            };
        }

        function buildJournalDetailsPayload() {
            const currInfo     = selectedCurrency.value;
            const bankRecord   = resolveBankAccount(bankAccountId.value);
            const glBankId     = bankRecord ? (bankRecord.accountId || bankRecord.id) : bankAccountId.value;
            const bankAccInfo  = bankGlAccountsList.value.find(a => String(a.id).toLowerCase() === String(glBankId).toLowerCase())
                || findAccountById(glBankId)
                || findAccountById(bankAccountId.value)
                || (bankRecord ? { accountIdentifier: bankRecord.accountIdentifier } : null);
            const debitAccInfo = findAccountById(detailLine.accountId);

            const targetOuId = (detailLine.ouId && detailLine.ouId !== emptyGuid) ? detailLine.ouId : emptyGuid;
            const ouInfo     = costCenterHierachyList.value.find(x => String(x.id).toLowerCase() === String(targetOuId).toLowerCase());
            const ouName     = ouInfo ? ouInfo.name : '';
            const amt        = roundNumber(detailLine.amount);
            const chq        = modePayment.value === 'Cheque' ? (chequeNo.value || '--') : '--';
            const refNo      = detailLine.referenceNo || batchNo.value || '';

            const common = (accId, accInfo) => ({
                id:                    uuid(),
                accountId:             accId || emptyGuid,
                accountName:           accInfo ? accInfo.accountIdentifier : '',
                ouId:                  targetOuId,
                ouName,
                transactionDate:       receiptDate.value,
                transactionSource:     'gl',
                currencyId:            currencyId.value,
                currencyName:          currInfo ? currInfo.currencyName : '',
                currencyCode:          currInfo ? currInfo.currencyCode : '',
                buyRate:               currInfo ? (currInfo.buyRate ?? 1) : 1,
                sellRate:              currInfo ? (currInfo.sellRate ?? 1) : 1,
                pettyCashReceipientId: emptyGuid,
                chequeNo:              chq,
                referenceNumber:       refNo,
                invoiceNo:             detailLine.invoiceNo || '',
            });

            return [
                // DR: VAT Withheld G/L
                {
                    ...common(detailLine.accountId, debitAccInfo),
                    description:  `Voucher (#${batchNo.value}) Cheque No.: ${modePayment.value === 'Cheque' ? (chequeNo.value || 'N/A') : 'N/A'} - ${detailLine.description || ''}`.trim(),
                    debitAmount:  amt,
                    creditAmount: 0,
                },
                // CR: User-selected Bank G/L
                {
                    ...common(glBankId, bankAccInfo),
                    invoiceNo:    '',
                    referenceNumber: refNo,
                    description:  (modePayment.value === 'Cheque' && chequeNo.value)
                        ? `Voucher (#${batchNo.value}) Cheque No.: ${chequeNo.value} - VAT Withholding Payment`
                        : `Voucher (#${batchNo.value}) - VAT Withholding Payment`,
                    debitAmount:  0,
                    creditAmount: amt,
                }
            ];
        }

        async function saveJournal() {
            const amt = roundNumber(detailLine.amount);
            const payload = {
                batchNumber:       batchNo.value,
                batchDate:         receiptDate.value,
                batchDescription:  detailLine.description || `VAT Withholding Payment (#${batchNo.value})`,
                isTemporary:       true,
                totalCredit:       amt,
                totalDebit:        amt,
                id:                emptyGuid,
                transactionSource: 'GL',
                journalDetails:    buildJournalDetailsPayload(),
            };

            try {
                await axios.post('/GeneralLedger/SaveJournal', payload);
                if (voucherId.value) {
                    axios.get('/GeneralLedger/GetVoucherDetails?id=' + voucherId.value).then(res => {
                        if (res.data?.proposedJournalHeader) {
                            proposedJournalHeaderId.value = res.data.proposedJournalHeader.id;
                            proposedJournalDetailIdList.value = (res.data.proposedJournalDetails || []).map(a => a.id);
                        }
                    }).catch(() => {});
                }
            } catch (err) {
                console.error('Save journal error:', err);
                toastHandler('error', 'Voucher saved, but unable to save proposed journal entry.');
            }
        }

        // ── Save / Update Voucher ─────────────────────────────────────
        async function saveVoucher(andPreview = false) {
            showSaveMenu.value = false;
            if (!validate()) {
                toastHandler('warning', 'Please fill in all required fields (Supplier/Payee, Bank G/L, VAT Withheld G/L, Amount).');
                return;
            }

            isLoading.value = true;
            const payload  = buildVoucherPayload();
            const updating = Boolean(isEditMode.value && voucherId.value);
            const endpoint = updating
                ? `/GeneralLedger/UpdateVoucher?id=${voucherId.value}`
                : '/GeneralLedger/CreateVoucher';

            try {
                const res = await axios.post(endpoint, payload);
                const createdId = res.data?.id || res.data?.result?.id || voucherId.value;
                if (createdId && createdId !== emptyGuid) {
                    voucherId.value = createdId;
                    isEditMode.value = true;
                }
                toastHandler('success', `VAT withholding payment voucher ${updating ? 'updated' : 'saved'}.`);
                await saveJournal();

                if (andPreview) {
                    await openPreviewModal();
                } else {
                    setTimeout(() => {
                        window.location.href = '/GeneralLedger/Vouchers?tab=supplier';
                    }, 1200);
                }
            } catch (err) {
                console.error('Save voucher error:', err);
                toastHandler('error', `Unable to ${updating ? 'update' : 'save'} VAT withholding payment voucher.`);
            } finally {
                isLoading.value = false;
            }
        }

        // ── Preview Modal ─────────────────────────────────────────────
        function previewVoucher() {
            showSaveMenu.value = false;
            openPreviewModal();
        }

        async function openPreviewModal() {
            showPreviewModal.value = true;
            isPreviewLoading.value = true;
            previewError.value     = '';
            previewReport.value    = null;

            try {
                if (!companyName.value) await loadCompanyProfile();

                const supplierInfo = supplierList.value.find(a => String(a.id).toLowerCase() === String(supplierId.value).toLowerCase());
                const bankRecord   = resolveBankAccount(bankAccountId.value);
                const glBankId     = bankRecord ? (bankRecord.accountId || bankRecord.id) : bankAccountId.value;
                const bankAccInfo  = bankGlAccountsList.value.find(a => String(a.id).toLowerCase() === String(glBankId).toLowerCase())
                    || findAccountById(glBankId)
                    || findAccountById(bankAccountId.value);
                const debitAccInfo = findAccountById(detailLine.accountId);
                const ouInfo       = costCenterHierachyList.value.find(a => String(a.id).toLowerCase() === String(detailLine.ouId || '').toLowerCase());
                const amt          = roundNumber(detailLine.amount);

                const voucherData = {
                    id:                voucherId.value || 'draft',
                    batchNo:           batchNo.value || 'Draft',
                    voucherNumber:     batchNo.value || 'Draft',
                    voucherEntryDate:  receiptDate.value,
                    paymentDate:       receiptDate.value,
                    voucherType:       'supplier',
                    supplierName:      supplierInfo ? supplierInfo.name : '',
                    payeeName:         supplierInfo ? supplierInfo.name : '',
                    bankAccountName:   bankRecord ? bankRecord.accountIdentifier : (bankAccInfo ? bankAccInfo.accountIdentifier : ''),
                    bankGlAccountName: bankAccInfo ? (bankAccInfo.accountIdentifier || bankAccInfo.accountName) : '',
                    modePayment:       modePayment.value,
                    chequeNo:          modePayment.value === 'Cheque' ? chequeNo.value : '',
                    receiptNo:         graCertificateNo.value || '',
                    currencyCode:      currencyCode.value,
                    grossAmount:       amt,
                    netAmount:         amt,
                    totalWithheld:     0,
                    totalVatWithheld:  0,
                    totalRetained:     0,
                    hasWithHolding:    false,
                    details: [{
                        invoiceNo:        detailLine.invoiceNo || '',
                        referenceNo:      detailLine.referenceNo || '',
                        debitAccountName: debitAccInfo ? debitAccInfo.accountIdentifier : '',
                        description:      detailLine.description || '',
                        amount:           amt,
                        localDebitAmount: amt,
                        ouName:           ouInfo ? ouInfo.name : '--',
                    }],
                    retensions: [],
                };

                const summary = {
                    gross:             amt.toFixed(2),
                    net:               amt.toFixed(2),
                    retained:          '0.00',
                    incomeWithholding: '0.00',
                    vatWithholding:    '0.00',
                    nhil:              '0.00',
                    getfund:           '0.00',
                    vat:               '0.00',
                    cst:               '0.00',
                    covid:             '0.00',
                };

                const rep = window.TopazReportViewer.buildVoucherReport(voucherData, summary, companyName.value);
                previewReport.value = rep;
                previewExporters.value = {
                    pdf:  async () => window.TopazReportViewer.createVoucherPdf(previewReport.value),
                    xlsx: async () => window.TopazReportViewer.createVoucherExcel(previewReport.value),
                    docx: async () => window.TopazReportViewer.createVoucherWord(previewReport.value),
                };
            } catch (e) {
                console.error('Preview error:', e);
                previewError.value = e?.message || 'Unable to prepare voucher preview.';
            } finally {
                isPreviewLoading.value = false;
            }
        }

        function closePreviewModal() {
            showPreviewModal.value = false;
        }

        // ── Post / Delete Voucher ─────────────────────────────────────
        async function postVoucher() {
            showSaveMenu.value = false;
            if (!voucherId.value) {
                toastHandler('warning', 'Please save the voucher before posting.');
                return;
            }
            const resConfirm = await Swal.fire({
                title: 'Post Voucher?',
                text: 'Are you sure you want to post this VAT withholding payment voucher? This will affect the general ledger and cannot be undone.',
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#059669',
                cancelButtonColor: '#64748b',
                confirmButtonText: 'Yes, Post',
                cancelButtonText: 'Cancel',
            });
            if (!resConfirm.isConfirmed) return;

            isLoading.value = true;
            try {
                const payload = { ids: [voucherId.value] };
                let res;
                try {
                    res = await axios.post('/GeneralLedger/PostVouchers', payload);
                } catch {
                    res = await axios.post('/GeneralLedger/PostVoucher', payload);
                }
                if (res?.data && res.data.success === false) {
                    toastHandler('error', res.data.message || 'Unable to post voucher.');
                    return;
                }
                isPosted.value = true;
                toastHandler('success', 'Voucher posted successfully.');
                setTimeout(() => { window.location.href = '/GeneralLedger/Vouchers?tab=supplier'; }, 1400);
            } catch {
                toastHandler('error', 'Unable to post voucher.');
            } finally {
                isLoading.value = false;
            }
        }

        async function deleteVoucher() {
            showSaveMenu.value = false;
            if (!voucherId.value) return;
            const resConfirm = await Swal.fire({
                title: 'Delete Voucher?',
                text: 'Are you sure you want to delete this VAT withholding payment voucher? This action cannot be undone.',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc2626',
                cancelButtonColor: '#64748b',
                confirmButtonText: 'Yes, Delete',
                cancelButtonText: 'Cancel',
            });
            if (!resConfirm.isConfirmed) return;

            isLoading.value = true;
            try {
                let res;
                try {
                    res = await axios.post('/GeneralLedger/DeleteVouchers', { ids: [voucherId.value] });
                } catch {
                    res = await axios.post('/GeneralLedger/DeleteVoucher', { ids: [voucherId.value] });
                }
                if (res?.data && res.data.success === false) {
                    toastHandler('error', res.data.message || 'Unable to delete voucher.');
                    return;
                }
                toastHandler('success', 'Voucher deleted.');
                setTimeout(() => { window.location.href = '/GeneralLedger/UnpaidVatWithholding'; }, 1200);
            } catch {
                toastHandler('error', 'Unable to delete voucher.');
            } finally {
                isLoading.value = false;
            }
        }

        // ── Watchers ──────────────────────────────────────────────────
        watch(bankAccountId, val => {
            if (!val) {
                bankBranch.value = '';
                return;
            }
            const bankRecord = resolveBankAccount(val);
            if (bankRecord) {
                bankBranch.value = bankRecord.bankBranchName || bankRecord.bankName || '';
                if (bankRecord.currencyId) currencyId.value = bankRecord.currencyId;
                return;
            }
            const bankGl = bankGlAccountsList.value.find(a => String(a.id).toLowerCase() === String(val).toLowerCase());
            if (bankGl?.currencyId) currencyId.value = bankGl.currencyId;
        });

        watch(currencyId, val => {
            const c = currencyList.value.find(x => String(x.id).toLowerCase() === String(val || '').toLowerCase());
            if (c) {
                const rate = c.buyRate !== undefined ? c.buyRate
                    : (c.BuyRate !== undefined ? c.BuyRate
                    : (c.rates?.[0]?.buyingRate || c.rates?.[0]?.BuyingRate || 1));
                currencyRate.value = rate != null ? parseFloat(rate) : 1;
                isMultiCurrency.value = c.isDefault === false;
            } else {
                currencyRate.value = 1;
                isMultiCurrency.value = false;
            }
        });

        // ── Lifecycle ─────────────────────────────────────────────────
        onMounted(async () => {
            const urlParams = new URLSearchParams(window.location.search);
            const qSourceId = urlParams.get('sourceVoucherId');
            const qId       = urlParams.get('id');

            if (!sourceVoucherId.value && qSourceId && qSourceId !== emptyGuid) {
                sourceVoucherId.value = qSourceId;
            }
            if (!voucherId.value && qId && qId !== emptyGuid) {
                voucherId.value = qId;
                isEditMode.value = true;
            }

            isShimmerLoading.value = true;
            try {
                await Promise.all([
                    getBankGlAccounts(),
                    getAccounts(),
                    getBankAccounts(),
                    getCostCenters(),
                    getCurrencies(),
                    getSuppliers(),
                    getSystemNumbers(),
                    loadCompanyProfile(),
                    getDefaultGlSetup(),
                ]);

                if (!currencyId.value && currencyList.value.length) {
                    const defCurr = currencyList.value.find(c => c.isDefault) || currencyList.value[0];
                    if (defCurr) currencyId.value = defCurr.id;
                }

                if (isEditMode.value && voucherId.value) {
                    await loadExistingVoucher(voucherId.value);
                } else if (sourceVoucherId.value) {
                    await loadSourceWithholdingVoucher(sourceVoucherId.value);
                } else {
                    detailLine.id = uuid();
                    detailLine.accountId = defaultVatWhAccountId.value || '';
                }
            } catch (err) {
                console.error('Initialization error:', err);
                toastHandler('error', 'VAT withholding payment voucher initialization failed.');
            } finally {
                isShimmerLoading.value = false;
            }

            document.addEventListener('click', (e) => {
                const wrapper = document.getElementById('saveMenuWrapper');
                if (wrapper && !wrapper.contains(e.target)) {
                    showSaveMenu.value = false;
                }
            });
        });

        return {
            isLoading,
            isShimmerLoading,
            showSaveMenu,
            sourceVoucherId,
            voucherId,
            isEditMode,
            isPosted,
            sourceBatchNumber,
            sourceSupplierName,
            sourceVatWithholdingRate,

            // Header
            supplierId,
            receiptDate,
            bankAccountId,
            bankBranch,
            batchOriginator,
            batchNo,
            currencyId,
            currencyRate,
            formattedCurrencyRate,
            isMultiCurrency,
            modePayment,
            chequeNo,
            graCertificateNo,

            // Single VAT Withholding Detail Line
            detailLine,
            detailAmount,

            // Lists & Computed
            supplierList,
            accountsList,
            bankGlAccountsList,
            bankGlList,
            currencyList,
            costCenterHierachyList,
            currencyCode,
            currencyName,
            currencySymbol,
            proposedJournalEntries,
            proposedJournalTotals,
            errors,

            // Preview
            showPreviewModal,
            previewReport,
            previewExporters,
            isPreviewLoading,
            previewError,

            // Methods
            saveVoucher,
            previewVoucher,
            closePreviewModal,
            postVoucher,
            deleteVoucher,
            fmtNum,
            fmtDisplayDate,
        };
    }
}).mount('#app');
