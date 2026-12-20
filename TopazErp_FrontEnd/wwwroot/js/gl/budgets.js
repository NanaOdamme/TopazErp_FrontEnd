/**
 * General Ledger - Budgets CRUD (Vue 3)
 * Single-page CRUD for GL account & cost center monthly budget schedules
 * mapped to BudgetDto / BudgetDetail.
 */
(function () {
    'use strict';

    const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';
    const MONTH_NAMES = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const SHORT_MONTH_NAMES = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
    ];

    let comboboxCounter = 0;

    const getPath = (obj, path) => {
        if (obj === null || obj === undefined || !path) return undefined;
        return String(path).split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
    };

    /**
     * Top-layer safe searchable combobox rendered inline inside <dialog>
     * (no Teleport to <body>, so it stays clickable above showModal() backdrop
     * and intercepts Esc to close only the dropdown rather than the dialog).
     */
    const BudgetCombobox = {
        name: 'BudgetCombobox',
        props: {
            modelValue: { default: '' },
            options: { type: Array, default: () => [] },
            displayKey: { type: String, default: 'label' },
            valueKey: { type: String, default: 'value' },
            searchKeys: { type: Array, default: () => [] },
            id: { type: String, default: '' },
            label: { type: String, default: '' },
            placeholder: { type: String, default: 'Select an option' },
            searchPlaceholder: { type: String, default: 'Search…' },
            noResultsText: { type: String, default: 'No matching options' },
            required: { type: Boolean, default: false },
            clearable: { type: Boolean, default: true },
            disabled: { type: Boolean, default: false },
            error: { type: String, default: '' }
        },
        emits: ['update:modelValue', 'change'],
        data() {
            const uid = this.id || `budget-combo-${++comboboxCounter}`;
            return {
                isOpen: false,
                searchQuery: '',
                activeIndex: -1,
                inputId: uid,
                labelId: `${uid}-label`,
                listboxId: `${uid}-listbox`
            };
        },
        computed: {
            normalizedOptions() {
                return (this.options || []).map((raw, index) => {
                    const isObj = raw !== null && typeof raw === 'object';
                    const value = isObj ? getPath(raw, this.valueKey) : raw;
                    let label = isObj ? getPath(raw, this.displayKey) : raw;
                    if (label === null || label === undefined || label === '') label = value;
                    const parts = [label];
                    this.searchKeys.forEach((k) => parts.push(getPath(raw, k)));
                    return {
                        raw,
                        index,
                        value: value == null ? '' : String(value),
                        label: label == null ? '' : String(label),
                        searchText: parts.map((p) => (p == null ? '' : String(p))).join(' ').toLowerCase(),
                        domId: `${this.listboxId}-opt-${index}`
                    };
                });
            },
            filteredOptions() {
                const q = this.searchQuery.trim().toLowerCase();
                if (!q) return this.normalizedOptions;
                return this.normalizedOptions.filter((opt) => opt.searchText.includes(q));
            },
            selectedOption() {
                if (!this.modelValue) return null;
                const target = String(this.modelValue).toLowerCase();
                return this.normalizedOptions.find((opt) => opt.value.toLowerCase() === target) || null;
            },
            activeDescendant() {
                const opt = this.filteredOptions[this.activeIndex];
                return this.isOpen && opt ? opt.domId : undefined;
            }
        },
        watch: {
            searchQuery() {
                this.activeIndex = this.filteredOptions.length > 0 ? 0 : -1;
            }
        },
        mounted() {
            document.addEventListener('pointerdown', this.onOutsidePointer, true);
        },
        beforeUnmount() {
            document.removeEventListener('pointerdown', this.onOutsidePointer, true);
        },
        methods: {
            focus() {
                if (this.$refs.trigger) this.$refs.trigger.focus();
            },
            openDropdown() {
                if (this.disabled || this.isOpen) return;
                this.isOpen = true;
                this.searchQuery = '';
                const currentIdx = this.selectedOption
                    ? this.filteredOptions.findIndex((o) => o.value.toLowerCase() === this.selectedOption.value.toLowerCase())
                    : -1;
                this.activeIndex = currentIdx >= 0 ? currentIdx : (this.filteredOptions.length > 0 ? 0 : -1);
                this.$nextTick(() => {
                    if (this.$refs.searchInput) this.$refs.searchInput.focus();
                    this.scrollActiveIntoView();
                });
            },
            closeDropdown(returnFocus = false) {
                if (!this.isOpen) return;
                this.isOpen = false;
                this.searchQuery = '';
                this.activeIndex = -1;
                if (returnFocus && this.$refs.trigger) {
                    this.$nextTick(() => this.$refs.trigger.focus());
                }
            },
            toggleDropdown() {
                if (this.isOpen) this.closeDropdown();
                else this.openDropdown();
            },
            onOutsidePointer(e) {
                if (!this.isOpen) return;
                if (this.$el && !this.$el.contains(e.target)) {
                    this.closeDropdown(false);
                }
            },
            onTriggerKeydown(e) {
                if (this.disabled) return;
                if (e.key === 'Escape' && this.isOpen) {
                    e.preventDefault();
                    e.stopPropagation();
                    this.closeDropdown(true);
                    return;
                }
                if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    this.openDropdown();
                }
            },
            onSearchKeydown(e) {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (!this.filteredOptions.length) return;
                    this.activeIndex = (this.activeIndex + 1) % this.filteredOptions.length;
                    this.scrollActiveIntoView();
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (!this.filteredOptions.length) return;
                    this.activeIndex = (this.activeIndex - 1 + this.filteredOptions.length) % this.filteredOptions.length;
                    this.scrollActiveIntoView();
                } else if (e.key === 'Home') {
                    e.preventDefault();
                    if (this.filteredOptions.length) {
                        this.activeIndex = 0;
                        this.scrollActiveIntoView();
                    }
                } else if (e.key === 'End') {
                    e.preventDefault();
                    if (this.filteredOptions.length) {
                        this.activeIndex = this.filteredOptions.length - 1;
                        this.scrollActiveIntoView();
                    }
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    const opt = this.filteredOptions[this.activeIndex];
                    if (opt) this.selectOption(opt);
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    this.closeDropdown(true);
                } else if (e.key === 'Tab') {
                    this.closeDropdown(false);
                }
            },
            scrollActiveIntoView() {
                this.$nextTick(() => {
                    const opt = this.filteredOptions[this.activeIndex];
                    const el = opt && document.getElementById(opt.domId);
                    if (el && typeof el.scrollIntoView === 'function') {
                        el.scrollIntoView({ block: 'nearest' });
                    }
                });
            },
            selectOption(opt) {
                if (!opt) return;
                this.$emit('update:modelValue', opt.value);
                this.$emit('change', { value: opt.value, option: opt.raw });
                this.closeDropdown(true);
            },
            clearSelection(e) {
                if (e) e.stopPropagation();
                if (this.disabled) return;
                this.$emit('update:modelValue', '');
                this.$emit('change', { value: '', option: null });
                this.closeDropdown(true);
            }
        },
        template: `
            <div class="relative w-full">
                <label v-if="label" :id="labelId" :for="inputId" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                    {{ label }} <span v-if="required" class="text-rose-500" aria-hidden="true">*</span>
                </label>
                <div class="relative">
                    <button ref="trigger"
                            :id="inputId"
                            type="button"
                            role="combobox"
                            :disabled="disabled"
                            :aria-labelledby="label ? labelId : undefined"
                            :aria-label="label ? undefined : placeholder"
                            aria-haspopup="listbox"
                            :aria-expanded="isOpen ? 'true' : 'false'"
                            :aria-controls="listboxId"
                            :aria-required="required ? 'true' : undefined"
                            :aria-invalid="error ? 'true' : 'false'"
                            @click="toggleDropdown"
                            @keydown="onTriggerKeydown"
                            :class="[
                                'flex w-full items-center justify-between gap-2 rounded-xl border bg-white px-3 py-2.5 text-left text-sm outline-none transition',
                                'dark:bg-slate-900 dark:text-slate-100',
                                error
                                    ? 'border-rose-500 ring-2 ring-rose-500/15 dark:border-rose-500'
                                    : 'border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:hover:border-slate-600',
                                disabled ? 'cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800' : 'cursor-pointer'
                            ]">
                        <span class="min-w-0 flex-1 truncate" :class="selectedOption ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'">
                            {{ selectedOption ? selectedOption.label : placeholder }}
                        </span>
                        <span class="flex shrink-0 items-center gap-1 text-slate-400">
                            <span v-if="clearable && selectedOption && !disabled" class="w-5"></span>
                            <i class="bi bi-chevron-down text-xs transition-transform" :class="{ 'rotate-180': isOpen }" aria-hidden="true"></i>
                        </span>
                    </button>

                    <button v-if="clearable && selectedOption && !disabled"
                            type="button"
                            @click.stop="clearSelection"
                            aria-label="Clear selection"
                            class="absolute right-8 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200">
                        <i class="bi bi-x text-sm" aria-hidden="true"></i>
                    </button>

                    <div v-if="isOpen"
                         class="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-900 dark:ring-white/10">
                        <div class="border-b border-slate-100 p-2 dark:border-slate-800">
                            <label class="sr-only" :for="inputId + '-search'">Search {{ label || 'options' }}</label>
                            <div class="relative">
                                <i class="bi bi-search pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400" aria-hidden="true"></i>
                                <input ref="searchInput"
                                       :id="inputId + '-search'"
                                       v-model="searchQuery"
                                       type="search"
                                       role="combobox"
                                       autocomplete="off"
                                       :placeholder="searchPlaceholder"
                                       aria-autocomplete="list"
                                       :aria-expanded="'true'"
                                       :aria-controls="listboxId"
                                       :aria-activedescendant="activeDescendant"
                                       @keydown="onSearchKeydown"
                                       class="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-950" />
                            </div>
                        </div>

                        <ul :id="listboxId" role="listbox" :aria-labelledby="label ? labelId : undefined" class="max-h-56 overflow-y-auto p-1">
                            <li v-for="(opt, idx) in filteredOptions"
                                :key="opt.value + '-' + idx"
                                :id="opt.domId"
                                role="option"
                                :aria-selected="selectedOption && selectedOption.value.toLowerCase() === opt.value.toLowerCase() ? 'true' : 'false'"
                                @mouseenter="activeIndex = idx"
                                @click="selectOption(opt)"
                                :class="[
                                    'flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm transition',
                                    idx === activeIndex
                                        ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200'
                                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800'
                                ]">
                                <span class="min-w-0 truncate">{{ opt.label }}</span>
                                <i v-if="selectedOption && selectedOption.value.toLowerCase() === opt.value.toLowerCase()"
                                   class="bi bi-check2 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true"></i>
                            </li>
                            <li v-if="filteredOptions.length === 0" class="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                                {{ noResultsText }}
                            </li>
                        </ul>
                    </div>
                </div>
                <p v-if="error" class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                    <i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i>
                    <span>{{ error }}</span>
                </p>
            </div>
        `
    };

    const app = Vue.createApp({
        components: {
            BudgetCombobox
        },

        data() {
            const currentYear = new Date().getFullYear();
            return {
                emptyGuid: EMPTY_GUID,
                isShimmerLoading: true,
                isSaving: false,

                // Server data
                budgets: [],
                accountsList: [],
                costCenterList: [],
                costCenterHierarchyList: [],
                businessProfile: null,

                // Filters & expanded rows
                filters: {
                    search: '',
                    year: 'all',
                    ouId: 'all'
                },
                expandedIds: [],

                // Modal state
                modalMode: 'create', // 'create' | 'edit' | 'duplicate'
                editingBudgetId: null,
                discardConfirmOpen: false,
                initialFormSnapshot: '',
                detailCache: {},

                form: {
                    accountId: '',
                    accountName: '',
                    ouId: '',
                    ouName: '',
                    beginMonth: `${currentYear}-01`,
                    endMonth: `${currentYear}-12`,
                    budgetDetails: []
                },

                fieldErrors: {
                    accountId: '',
                    beginMonth: '',
                    endMonth: ''
                },

                allocator: {
                    amount: 0,
                    mode: 'each',        // 'each' | 'divide'
                    target: 'budgetAmount', // 'budgetAmount' | 'revisedAmount' | 'both'
                    priorYearPct: 100
                }
            };
        },

        computed: {
            isEditing() {
                return this.modalMode === 'edit';
            },

            modalHeading() {
                if (this.modalMode === 'edit') return 'Edit budget';
                if (this.modalMode === 'duplicate') return 'Duplicate budget';
                return 'Create budget';
            },

            accountOptions() {
                const list = (this.accountsList || []).map((acc) => ({
                    ...acc,
                    id: String(acc.id),
                    displayLabel: this.formatAccountLabel(acc)
                }));

                // Preserve an inactive/unlisted account when editing/duplicating
                if (this.form.accountId && !list.some((a) => a.id.toLowerCase() === String(this.form.accountId).toLowerCase())) {
                    list.unshift({
                        id: String(this.form.accountId),
                        accountNo: '',
                        accountName: this.form.accountName || 'Selected Account',
                        accountControlName: '',
                        displayLabel: this.form.accountName || String(this.form.accountId)
                    });
                }

                return list;
            },

            costCenterOptions() {
                const list = (this.costCenterHierarchyList || []).map((cc) => ({ ...cc }));

                if (
                    this.form.ouId &&
                    this.form.ouId !== this.emptyGuid &&
                    !list.some((c) => String(c.id).toLowerCase() === String(this.form.ouId).toLowerCase())
                ) {
                    list.unshift({
                        id: String(this.form.ouId),
                        rawName: this.form.ouName || 'Existing Cost Center',
                        name: this.form.ouName || String(this.form.ouId)
                    });
                }

                return list;
            },

            availableYears() {
                const years = new Set();
                this.budgets.forEach((b) => {
                    const bYear = this.extractYearFromDate(b.beginDate);
                    const eYear = this.extractYearFromDate(b.endDate);
                    if (bYear) years.add(bYear);
                    if (eYear) years.add(eYear);
                    (b.budgetDetails || []).forEach((d) => {
                        if (d.year) years.add(Number(d.year));
                    });
                });
                return Array.from(years).sort((a, b) => b - a);
            },

            availableOuOptions() {
                const map = new Map();
                (this.costCenterHierarchyList || []).forEach((cc) => {
                    if (cc.id && cc.id !== this.emptyGuid) {
                        map.set(String(cc.id).toLowerCase(), { id: String(cc.id), name: cc.name });
                    }
                });
                this.budgets.forEach((b) => {
                    if (b.ouId && b.ouId !== this.emptyGuid) {
                        const key = String(b.ouId).toLowerCase();
                        if (!map.has(key)) {
                            map.set(key, { id: String(b.ouId), name: b.ouName || String(b.ouId) });
                        }
                    }
                });
                return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
            },

            hasActiveFilters() {
                return Boolean(
                    this.filters.search.trim() ||
                    this.filters.year !== 'all' ||
                    this.filters.ouId !== 'all'
                );
            },

            filteredBudgets() {
                const q = this.filters.search.trim().toLowerCase();
                const yearFilter = this.filters.year;
                const ouFilter = this.filters.ouId;

                return this.budgets.filter((b) => {
                    if (yearFilter !== 'all') {
                        const targetYear = Number(yearFilter);
                        const bYear = this.extractYearFromDate(b.beginDate);
                        const eYear = this.extractYearFromDate(b.endDate);
                        const matchesDetailYear = (b.budgetDetails || []).some((d) => Number(d.year) === targetYear);
                        const spansYear = bYear && eYear && targetYear >= bYear && targetYear <= eYear;
                        if (!matchesDetailYear && !spansYear) return false;
                    }

                    if (ouFilter !== 'all') {
                        if (!b.ouId || String(b.ouId).toLowerCase() !== String(ouFilter).toLowerCase()) {
                            return false;
                        }
                    }

                    if (q) {
                        const accountTitle = this.formatAccountTitle(b).toLowerCase();
                        const costCenterTitle = this.formatCostCenterTitle(b).toLowerCase();
                        const periodText = this.formatPeriodRange(b).toLowerCase();
                        if (!accountTitle.includes(q) && !costCenterTitle.includes(q) && !periodText.includes(q)) {
                            return false;
                        }
                    }

                    return true;
                });
            },

            summaryTotals() {
                let budget = 0;
                let revised = 0;
                this.filteredBudgets.forEach((b) => {
                    budget += this.getBudgetSum(b, 'budgetAmount');
                    revised += this.getBudgetSum(b, 'revisedAmount');
                });
                return {
                    budget,
                    revised,
                    variance: revised - budget
                };
            },

            formTotals() {
                let budget = 0;
                let revised = 0;
                (this.form.budgetDetails || []).forEach((d) => {
                    budget += Number(d.budgetAmount || 0);
                    revised += Number(d.revisedAmount || 0);
                });
                return { budget, revised };
            },

            isFormDirty() {
                if (!this.initialFormSnapshot) return false;
                return this.serializeFormState() !== this.initialFormSnapshot;
            }
        },

        methods: {
            uuid() {
                if (window.crypto && typeof window.crypto.randomUUID === 'function') {
                    return window.crypto.randomUUID();
                }
                return ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) =>
                    (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)
                );
            },

            toDecimal(val) {
                if (val === '' || val === null || val === undefined) return 0;
                const num = Number(val);
                return Number.isFinite(num) ? num : 0;
            },

            roundMicro(val) {
                return Math.round((Number(val) + Number.EPSILON) * 1e6) / 1e6;
            },

            findById(list, id) {
                if (!id || !Array.isArray(list)) return null;
                const target = String(id).toLowerCase();
                return list.find((item) => item && item.id && String(item.id).toLowerCase() === target) || null;
            },

            extractYearFromDate(dateStr) {
                if (!dateStr) return null;
                const m = String(dateStr).match(/^(\d{4})/);
                if (m) return Number(m[1]);
                const d = new Date(dateStr);
                return isNaN(d.getTime()) ? null : d.getFullYear();
            },

            toYearMonthFromDate(dateStr, fallback) {
                if (!dateStr) return fallback;
                const m = String(dateStr).match(/^(\d{4})-(\d{2})/);
                if (m) return `${m[1]}-${m[2]}`;
                const d = new Date(dateStr);
                if (isNaN(d.getTime())) return fallback;
                const yr = d.getFullYear();
                const mo = String(d.getMonth() + 1).padStart(2, '0');
                return `${yr}-${mo}`;
            },

            lastDayOfMonthDateString(yearMonth) {
                const [yStr, mStr] = String(yearMonth).split('-');
                const y = Number(yStr);
                const m = Number(mStr);
                const lastDay = new Date(y, m, 0).getDate();
                return `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`;
            },

            formatMonthKey(year, month) {
                return `${year}-${String(month).padStart(2, '0')}`;
            },

            formatMonthLabel(year, month) {
                const idx = Number(month) - 1;
                const shortName = SHORT_MONTH_NAMES[idx] || '';
                return shortName ? `${shortName} ${year}` : '';
            },

            formatMonthStringReadable(yearMonth) {
                if (!yearMonth || !/^\d{4}-\d{2}$/.test(yearMonth)) return '';
                const [y, m] = yearMonth.split('-');
                const name = MONTH_NAMES[Number(m) - 1];
                return name ? `${name} ${y}` : yearMonth;
            },

            formatAccountLabel(acc) {
                if (!acc) return '';
                const no = acc.accountNo != null && acc.accountNo !== '' ? String(acc.accountNo).trim() : '';
                const name = acc.accountName ? String(acc.accountName).trim() : '';
                if (no && name) return `${no} · ${name}`;
                return name || no || '';
            },

            formatAccountTitle(budget) {
                if (!budget) return '—';
                const acc = this.findById(this.accountsList, budget.accountId);
                if (acc) return this.formatAccountLabel(acc);
                return budget.accountName || budget.accountId || '—';
            },

            formatCostCenterTitle(budget) {
                if (!budget || !budget.ouId || budget.ouId === this.emptyGuid) {
                    return budget?.ouName ? budget.ouName : 'No cost center';
                }
                const cc = this.findById(this.costCenterHierarchyList, budget.ouId);
                if (cc) return cc.name;
                return budget.ouName || 'No cost center';
            },

            formatPeriodRange(budget) {
                if (!budget) return '—';
                const beginYm = this.toYearMonthFromDate(budget.beginDate, '');
                const endYm = this.toYearMonthFromDate(budget.endDate, '');
                if (beginYm && endYm) return `${beginYm} — ${endYm}`;
                const details = this.sortedDetails(budget.budgetDetails || []);
                if (details.length > 0) {
                    const first = details[0];
                    const last = details[details.length - 1];
                    return `${this.formatMonthKey(first.year, first.month)} — ${this.formatMonthKey(last.year, last.month)}`;
                }
                return '—';
            },

            sortedDetails(details) {
                if (!Array.isArray(details)) return [];
                return [...details].sort((a, b) => (Number(a.year) - Number(b.year)) || (Number(a.month) - Number(b.month)));
            },

            getBudgetSum(budget, field) {
                if (!budget || !Array.isArray(budget.budgetDetails)) return 0;
                return budget.budgetDetails.reduce((sum, d) => sum + Number(d[field] || 0), 0);
            },

            formatMoney(val) {
                const num = Number(val || 0);
                if (!Number.isFinite(num)) return '0.00';
                return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            },

            formatSignedMoney(val) {
                const num = Number(val || 0);
                if (!Number.isFinite(num) || Math.abs(num) < 1e-9) return '0.00';
                const absFormatted = Math.abs(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                return num > 0 ? `+${absFormatted}` : `-${absFormatted}`;
            },

            formatExactNumber(val) {
                const num = Number(val || 0);
                if (!Number.isFinite(num)) return '0';
                return String(this.roundMicro(num));
            },

            formatDetailNumber(val) {
                const num = Number(val || 0);
                if (!Number.isFinite(num)) return '0.00';
                const rounded = this.roundMicro(num);
                const decimals = (String(rounded).split('.')[1] || '').length;
                const minDec = Math.max(2, Math.min(6, decimals));
                return rounded.toLocaleString('en-US', { minimumFractionDigits: minDec, maximumFractionDigits: 6 });
            },

            buildCostCenterHierarchy(arr) {
                if (!Array.isArray(arr) || !arr.length) return [];
                const map = new Map();
                arr.forEach((item) => {
                    if (item && item.id) map.set(String(item.id).toLowerCase(), item);
                });

                return arr.map((item) => {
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
                        id: String(item.id),
                        parentId: item.parentId,
                        rawName: item.name || '',
                        name: parts.join(' / ') || item.name || ''
                    };
                }).sort((a, b) => a.name.localeCompare(b.name));
            },

            normalizeBudgetRecord(raw) {
                if (!raw) return null;
                const rawDetails = raw.budgetDetails || raw.BudgetDetails || [];
                const normalizedDetails = Array.isArray(rawDetails)
                    ? rawDetails.map((d) => ({
                        id: String(d.id || d.Id || this.uuid()),
                        month: Number(d.month ?? d.Month ?? 1),
                        year: Number(d.year ?? d.Year ?? new Date().getFullYear()),
                        budgetAmount: Number(d.budgetAmount ?? d.BudgetAmount ?? 0),
                        revisedAmount: Number(d.revisedAmount ?? d.RevisedAmount ?? 0)
                    }))
                    : [];

                return {
                    id: String(raw.id || raw.Id || this.uuid()),
                    creationTime: raw.creationTime || raw.CreationTime || null,
                    accountId: String(raw.accountId || raw.AccountId || ''),
                    accountName: raw.accountName ?? raw.AccountName ?? '',
                    ouId: String(raw.ouId || raw.OuId || this.emptyGuid),
                    ouName: raw.ouName ?? raw.OuName ?? '',
                    beginDate: raw.beginDate || raw.BeginDate || '',
                    endDate: raw.endDate || raw.EndDate || '',
                    budgetDetails: this.sortedDetails(normalizedDetails)
                };
            },

            async initPage() {
                this.isShimmerLoading = true;
                try {
                    const resp = await axios.get('/GeneralLedger/InitBudgetPage');
                    const data = resp.data || {};

                    const rawAccounts = Array.isArray(data.accounts) ? data.accounts : (data.accounts?.data || []);
                    this.accountsList = rawAccounts
                        .map((a) => ({
                            ...a,
                            id: String(a.id || a.Id)
                        }))
                        .sort((a, b) => String(a.accountNo || '').localeCompare(String(b.accountNo || ''), undefined, { numeric: true }));

                    const rawCostCenters = Array.isArray(data.costCenters) ? data.costCenters : (data.costCenters?.data || []);
                    this.costCenterList = rawCostCenters;
                    this.costCenterHierarchyList = this.buildCostCenterHierarchy(rawCostCenters);
                    this.businessProfile = data.businessProfile || null;

                    const rawBudgets = Array.isArray(data.budgets) ? data.budgets : (data.budgets?.data || []);
                    this.budgets = rawBudgets.map((b) => this.normalizeBudgetRecord(b)).filter(Boolean);

                    if (data.budgetsSuccess === false && data.budgetsError) {
                        this.toast('warning', this.extractApiError(data.budgetsError, 'Could not load budgets from server.'));
                    }
                } catch (err) {
                    console.error('Error initializing Budgets page:', err);
                    this.toast('error', 'Failed to load budget data.');
                } finally {
                    this.isShimmerLoading = false;
                }
            },

            async refreshBudgets() {
                this.isShimmerLoading = true;
                try {
                    const resp = await axios.get('/GeneralLedger/GetBudgets');
                    const data = resp.data || {};
                    if (data.success === false) {
                        this.toast('error', this.extractApiError(data, 'Unable to refresh budgets.'));
                        return;
                    }
                    const rawList = Array.isArray(data.result) ? data.result : (Array.isArray(data) ? data : []);
                    this.budgets = rawList.map((b) => this.normalizeBudgetRecord(b)).filter(Boolean);
                } catch (err) {
                    console.error('Error refreshing budgets:', err);
                    this.toast('error', 'Unable to refresh budgets.');
                } finally {
                    this.isShimmerLoading = false;
                }
            },

            resetFilters() {
                this.filters.search = '';
                this.filters.year = 'all';
                this.filters.ouId = 'all';
            },

            isExpanded(id) {
                return this.expandedIds.includes(String(id));
            },

            toggleExpand(id) {
                const key = String(id);
                const idx = this.expandedIds.indexOf(key);
                if (idx >= 0) this.expandedIds.splice(idx, 1);
                else this.expandedIds.push(key);
            },

            /* ── Modal & Schedule Builders ───────────────────────────── */

            defaultFiscalMonthRange() {
                const now = new Date();
                const year = now.getFullYear();
                const firstMonth = Number(this.businessProfile?.firstMonthOfFiscalYear || 1);
                const startMonth = firstMonth >= 1 && firstMonth <= 12 ? firstMonth : 1;
                const beginMonth = `${year}-${String(startMonth).padStart(2, '0')}`;
                let endYear = year;
                let endM = startMonth - 1;
                if (endM <= 0) {
                    endM = 12;
                } else {
                    endYear = year + 1;
                }
                const endMonth = `${endYear}-${String(endM).padStart(2, '0')}`;
                return { beginMonth, endMonth };
            },

            buildMonthList(beginMonth, endMonth) {
                if (!/^\d{4}-\d{2}$/.test(beginMonth || '') || !/^\d{4}-\d{2}$/.test(endMonth || '')) {
                    return [];
                }
                const [bY, bM] = beginMonth.split('-').map(Number);
                const [eY, eM] = endMonth.split('-').map(Number);
                const startIdx = bY * 12 + (bM - 1);
                const endIdx = eY * 12 + (eM - 1);
                if (endIdx < startIdx || endIdx - startIdx > 120) {
                    return [];
                }

                const result = [];
                for (let i = startIdx; i <= endIdx; i++) {
                    const y = Math.floor(i / 12);
                    const m = (i % 12) + 1;
                    result.push({ year: y, month: m, key: this.formatMonthKey(y, m) });
                }
                return result;
            },

            syncMonthlySchedule(existingRows = null) {
                const sourceRows = Array.isArray(existingRows) ? existingRows : this.form.budgetDetails;
                sourceRows.forEach((r) => {
                    if (r && r.year && r.month) {
                        const k = this.formatMonthKey(r.year, r.month);
                        this.detailCache[k] = {
                            id: r.id || this.uuid(),
                            budgetAmount: r.budgetAmount,
                            revisedAmount: r.revisedAmount
                        };
                    }
                });

                const months = this.buildMonthList(this.form.beginMonth, this.form.endMonth);
                this.form.budgetDetails = months.map(({ year, month, key }) => {
                    const cached = this.detailCache[key];
                    return {
                        id: cached?.id || this.uuid(),
                        month,
                        year,
                        budgetAmount: cached ? cached.budgetAmount : 0,
                        revisedAmount: cached ? cached.revisedAmount : 0
                    };
                });
            },

            onMonthBoundsChange() {
                this.validateMonthBounds(false);
                if (this.form.beginMonth && this.form.endMonth && this.form.endMonth >= this.form.beginMonth) {
                    this.syncMonthlySchedule();
                } else {
                    this.form.budgetDetails = [];
                }
            },

            onAccountChange() {
                this.fieldErrors.accountId = '';
                const acc = this.findById(this.accountOptions, this.form.accountId);
                this.form.accountName = acc ? this.formatAccountLabel(acc) : '';
            },

            onOuChange() {
                const cc = this.findById(this.costCenterOptions, this.form.ouId);
                this.form.ouName = cc ? cc.name : '';
            },

            clearFormErrors() {
                this.fieldErrors.accountId = '';
                this.fieldErrors.beginMonth = '';
                this.fieldErrors.endMonth = '';
                this.discardConfirmOpen = false;
                const formEl = this.$refs.budgetForm;
                if (formEl) {
                    formEl.querySelectorAll('input, select').forEach((el) => {
                        if (el.setCustomValidity) el.setCustomValidity('');
                        el.classList.remove('user-invalid-fallback');
                        el.setAttribute('aria-invalid', 'false');
                    });
                }
            },

            serializeFormState() {
                return JSON.stringify({
                    accountId: String(this.form.accountId || '').toLowerCase(),
                    ouId: String(this.form.ouId || '').toLowerCase(),
                    beginMonth: this.form.beginMonth,
                    endMonth: this.form.endMonth,
                    details: (this.form.budgetDetails || []).map((d) => ({
                        y: Number(d.year),
                        m: Number(d.month),
                        b: String(d.budgetAmount ?? 0),
                        r: String(d.revisedAmount ?? 0)
                    }))
                });
            },

            showDialogElement() {
                const dlg = this.$refs.budgetDialog;
                if (!dlg) return;
                dlg.returnValue = '';
                if (!dlg.open) {
                    dlg.showModal();
                }
                this.$nextTick(() => {
                    if (this.$refs.accountSelect) {
                        this.$refs.accountSelect.focus();
                    }
                });
            },

            openCreateModal() {
                const range = this.defaultFiscalMonthRange();
                this.modalMode = 'create';
                this.editingBudgetId = null;
                this.detailCache = {};
                this.clearFormErrors();

                this.form = {
                    accountId: '',
                    accountName: '',
                    ouId: '',
                    ouName: '',
                    beginMonth: range.beginMonth,
                    endMonth: range.endMonth,
                    budgetDetails: []
                };
                this.allocator = {
                    amount: 0,
                    mode: 'each',
                    target: 'budgetAmount',
                    priorYearPct: 100
                };
                this.syncMonthlySchedule([]);
                this.initialFormSnapshot = this.serializeFormState();
                this.showDialogElement();
            },

            openEditModal(budget) {
                if (!budget) return;
                this.modalMode = 'edit';
                this.editingBudgetId = budget.id;
                this.detailCache = {};
                this.clearFormErrors();

                const sorted = this.sortedDetails(budget.budgetDetails || []);
                const fallbackRange = this.defaultFiscalMonthRange();
                const beginMonth = this.toYearMonthFromDate(
                    budget.beginDate,
                    sorted.length ? this.formatMonthKey(sorted[0].year, sorted[0].month) : fallbackRange.beginMonth
                );
                const endMonth = this.toYearMonthFromDate(
                    budget.endDate,
                    sorted.length ? this.formatMonthKey(sorted[sorted.length - 1].year, sorted[sorted.length - 1].month) : fallbackRange.endMonth
                );

                const hasOu = budget.ouId && budget.ouId !== this.emptyGuid;
                this.form = {
                    accountId: budget.accountId || '',
                    accountName: this.formatAccountTitle(budget),
                    ouId: hasOu ? budget.ouId : '',
                    ouName: hasOu ? this.formatCostCenterTitle(budget) : '',
                    beginMonth,
                    endMonth,
                    budgetDetails: []
                };
                this.allocator = {
                    amount: 0,
                    mode: 'each',
                    target: 'budgetAmount',
                    priorYearPct: 100
                };
                this.syncMonthlySchedule(sorted);
                this.initialFormSnapshot = this.serializeFormState();
                this.showDialogElement();
            },

            openDuplicateModal(budget) {
                if (!budget) return;
                this.modalMode = 'duplicate';
                this.editingBudgetId = null;
                this.detailCache = {};
                this.clearFormErrors();

                const sorted = this.sortedDetails(budget.budgetDetails || []).map((d) => ({
                    ...d,
                    id: this.uuid()
                }));
                const fallbackRange = this.defaultFiscalMonthRange();
                const beginMonth = this.toYearMonthFromDate(
                    budget.beginDate,
                    sorted.length ? this.formatMonthKey(sorted[0].year, sorted[0].month) : fallbackRange.beginMonth
                );
                const endMonth = this.toYearMonthFromDate(
                    budget.endDate,
                    sorted.length ? this.formatMonthKey(sorted[sorted.length - 1].year, sorted[sorted.length - 1].month) : fallbackRange.endMonth
                );

                const hasOu = budget.ouId && budget.ouId !== this.emptyGuid;
                this.form = {
                    accountId: budget.accountId || '',
                    accountName: this.formatAccountTitle(budget),
                    ouId: hasOu ? budget.ouId : '',
                    ouName: hasOu ? this.formatCostCenterTitle(budget) : '',
                    beginMonth,
                    endMonth,
                    budgetDetails: []
                };
                this.allocator = {
                    amount: 0,
                    mode: 'each',
                    target: 'budgetAmount',
                    priorYearPct: 100
                };
                this.syncMonthlySchedule(sorted);
                // Duplicated budget isn't saved yet, so mark clean until edited, or allow immediate Save budget
                this.initialFormSnapshot = this.serializeFormState();
                this.showDialogElement();
            },

            onDialogCancel() {
                this.requestCloseModal();
            },

            onDialogNativeClose() {
                const dlg = this.$refs.budgetDialog;
                if (dlg) dlg.returnValue = '';
                this.discardConfirmOpen = false;
            },

            requestCloseModal() {
                if (this.isSaving) return;
                if (this.isFormDirty) {
                    this.discardConfirmOpen = true;
                    this.$nextTick(() => {
                        if (this.$refs.discardConfirmBtn) {
                            this.$refs.discardConfirmBtn.focus();
                        }
                    });
                    return;
                }
                this.forceCloseModal();
            },

            forceCloseModal() {
                this.discardConfirmOpen = false;
                const dlg = this.$refs.budgetDialog;
                if (dlg && dlg.open) {
                    dlg.close('cancel');
                }
            },

            /* ── Allocation & Prior-Year Helpers ─────────────────────── */

            applyAllocation() {
                const rows = this.form.budgetDetails;
                if (!rows.length) {
                    this.toast('warning', 'Generate a monthly schedule first by selecting valid begin and end months.');
                    return;
                }

                const amount = Number(this.allocator.amount);
                if (!Number.isFinite(amount) || amount < 0) {
                    this.toast('warning', 'Enter a valid non-negative allocation amount.');
                    return;
                }

                const targets = this.allocator.target === 'both'
                    ? ['budgetAmount', 'revisedAmount']
                    : [this.allocator.target];

                if (this.allocator.mode === 'each') {
                    rows.forEach((row) => {
                        targets.forEach((field) => {
                            row[field] = amount;
                        });
                    });
                    this.announce(`Applied ${amount} to each of ${rows.length} monthly periods.`);
                    return;
                }

                // Divide evenly across periods with exact 6-decimal micro-unit remainder distribution
                const count = rows.length;
                const totalMicro = Math.round(amount * 1e6);
                const baseMicro = Math.floor(totalMicro / count);
                const remainder = totalMicro - baseMicro * count;

                rows.forEach((row, idx) => {
                    const share = (baseMicro + (idx < remainder ? 1 : 0)) / 1e6;
                    targets.forEach((field) => {
                        row[field] = share;
                    });
                });
                this.announce(`Divided ${amount} evenly across ${count} monthly periods.`);
            },

            copyBudgetToRevised() {
                if (!this.form.budgetDetails.length) return;
                this.form.budgetDetails.forEach((row) => {
                    row.revisedAmount = this.toDecimal(row.budgetAmount);
                });
                this.announce('Copied budget amounts to revised amounts.');
            },

            applyPriorYear() {
                if (!this.form.accountId) {
                    this.fieldErrors.accountId = 'Select a GL account before applying prior-year amounts.';
                    this.toast('warning', 'Please select a GL account first.');
                    return;
                }

                const rows = this.form.budgetDetails;
                if (!rows.length) {
                    this.toast('warning', 'Select valid begin and end months first.');
                    return;
                }

                const pct = Number(this.allocator.priorYearPct);
                if (!Number.isFinite(pct) || pct < 0) {
                    this.toast('warning', 'Enter a valid non-negative prior-year percentage.');
                    return;
                }

                const accountKey = String(this.form.accountId).toLowerCase();
                const ouKey = this.form.ouId ? String(this.form.ouId).toLowerCase() : '';

                // Gather candidate prior budgets: exact Account+OU first, then any for same Account
                const accountBudgets = this.budgets.filter(
                    (b) => String(b.accountId || '').toLowerCase() === accountKey
                );
                if (!accountBudgets.length) {
                    this.toast('info', 'No existing budget schedules were found for the selected GL account.');
                    return;
                }

                const exactOuBudgets = ouKey
                    ? accountBudgets.filter((b) => String(b.ouId || '').toLowerCase() === ouKey)
                    : accountBudgets.filter((b) => !b.ouId || b.ouId === this.emptyGuid);

                const preferredBudgets = exactOuBudgets.length ? exactOuBudgets : accountBudgets;
                const priorMap = new Map();
                preferredBudgets.forEach((b) => {
                    (b.budgetDetails || []).forEach((d) => {
                        const k = this.formatMonthKey(d.year, d.month);
                        if (!priorMap.has(k)) priorMap.set(k, d);
                    });
                });

                const factor = pct / 100;
                const targets = this.allocator.target === 'both'
                    ? ['budgetAmount', 'revisedAmount']
                    : [this.allocator.target];

                let matchedCount = 0;
                rows.forEach((row) => {
                    const priorKey = this.formatMonthKey(Number(row.year) - 1, Number(row.month));
                    const prior = priorMap.get(priorKey);
                    if (prior) {
                        matchedCount += 1;
                        targets.forEach((field) => {
                            const base = Number(prior[field] || 0);
                            row[field] = this.roundMicro(base * factor);
                        });
                    }
                });

                if (matchedCount === 0) {
                    this.toast('info', 'No prior-year monthly entries match the selected period range.');
                } else {
                    this.toast('success', `Applied ${pct}% of prior year across ${matchedCount} of ${rows.length} periods.`);
                }
            },

            /* ── Validation & DTO Submission ─────────────────────────── */

            validateMonthBounds(markInvalid = true) {
                const beginEl = document.getElementById('beginMonthInput');
                const endEl = document.getElementById('endMonthInput');
                let ok = true;

                this.fieldErrors.beginMonth = '';
                this.fieldErrors.endMonth = '';

                if (beginEl) beginEl.setCustomValidity('');
                if (endEl) endEl.setCustomValidity('');

                if (!this.form.beginMonth || !/^\d{4}-\d{2}$/.test(this.form.beginMonth)) {
                    ok = false;
                    this.fieldErrors.beginMonth = 'Please choose a valid begin month (YYYY-MM).';
                    if (beginEl) beginEl.setCustomValidity(this.fieldErrors.beginMonth);
                }

                if (!this.form.endMonth || !/^\d{4}-\d{2}$/.test(this.form.endMonth)) {
                    ok = false;
                    this.fieldErrors.endMonth = 'Please choose a valid end month (YYYY-MM).';
                    if (endEl) endEl.setCustomValidity(this.fieldErrors.endMonth);
                } else if (this.form.beginMonth && this.form.endMonth < this.form.beginMonth) {
                    ok = false;
                    this.fieldErrors.endMonth = 'End month must be the same as or after Begin month.';
                    if (endEl) endEl.setCustomValidity(this.fieldErrors.endMonth);
                } else if (this.form.beginMonth && this.buildMonthList(this.form.beginMonth, this.form.endMonth).length === 0) {
                    ok = false;
                    this.fieldErrors.endMonth = 'Budget span cannot exceed 120 months.';
                    if (endEl) endEl.setCustomValidity(this.fieldErrors.endMonth);
                }

                if (markInvalid) {
                    [beginEl, endEl].forEach((el) => {
                        if (!el) return;
                        const valid = el.checkValidity();
                        el.setAttribute('aria-invalid', valid ? 'false' : 'true');
                        el.classList.toggle('user-invalid-fallback', !valid);
                    });
                }

                return ok;
            },

            validateBudgetForm() {
                let firstInvalidEl = null;
                let firstMessage = '';

                if (!this.form.accountId) {
                    this.fieldErrors.accountId = 'Please select a GL account.';
                    firstMessage = this.fieldErrors.accountId;
                    firstInvalidEl = this.$refs.accountSelect;
                } else {
                    this.fieldErrors.accountId = '';
                }

                const boundsOk = this.validateMonthBounds(true);
                if (!boundsOk && !firstInvalidEl) {
                    const beginEl = document.getElementById('beginMonthInput');
                    const endEl = document.getElementById('endMonthInput');
                    if (beginEl && !beginEl.checkValidity()) {
                        firstInvalidEl = beginEl;
                        firstMessage = this.fieldErrors.beginMonth;
                    } else if (endEl && !endEl.checkValidity()) {
                        firstInvalidEl = endEl;
                        firstMessage = this.fieldErrors.endMonth;
                    }
                }

                const formEl = this.$refs.budgetForm;
                if (formEl) {
                    const amountInputs = formEl.querySelectorAll('tbody input[type="number"]');
                    amountInputs.forEach((el) => {
                        const raw = el.value;
                        const num = Number(raw);
                        if (raw === '' || !Number.isFinite(num) || num < 0) {
                            el.setCustomValidity('Enter a non-negative amount.');
                            el.setAttribute('aria-invalid', 'true');
                            el.classList.add('user-invalid-fallback');
                            if (!firstInvalidEl) {
                                firstInvalidEl = el;
                                firstMessage = 'All monthly budget and revised amounts must be zero or greater.';
                            }
                        } else {
                            el.setCustomValidity('');
                            el.setAttribute('aria-invalid', 'false');
                            el.classList.remove('user-invalid-fallback');
                        }
                    });
                }

                if (firstInvalidEl) {
                    if (typeof firstInvalidEl.focus === 'function') firstInvalidEl.focus();
                    this.announce(firstMessage || 'Please review the highlighted fields.');
                    this.toast('warning', firstMessage || 'Please review the highlighted fields.');
                    return false;
                }

                if (!this.form.budgetDetails.length) {
                    this.toast('warning', 'Monthly schedule cannot be empty.');
                    return false;
                }

                return true;
            },

            buildBudgetDto() {
                const acc = this.findById(this.accountOptions, this.form.accountId);
                const accountName = acc ? this.formatAccountLabel(acc) : (this.form.accountName || '');

                const hasOu = Boolean(this.form.ouId && this.form.ouId !== this.emptyGuid);
                const cc = hasOu ? this.findById(this.costCenterOptions, this.form.ouId) : null;
                const ouId = hasOu ? String(this.form.ouId) : this.emptyGuid;
                const ouName = hasOu ? (cc ? cc.name : (this.form.ouName || '')) : '';

                const beginDate = `${this.form.beginMonth}-01T00:00:00`;
                const endDate = `${this.lastDayOfMonthDateString(this.form.endMonth)}T00:00:00`;

                const budgetDetails = this.form.budgetDetails.map((d) => ({
                    id: d.id || this.uuid(),
                    month: Number(d.month),
                    year: Number(d.year),
                    budgetAmount: this.toDecimal(d.budgetAmount),
                    revisedAmount: this.toDecimal(d.revisedAmount)
                }));

                return {
                    accountId: String(this.form.accountId),
                    accountName,
                    ouId,
                    ouName,
                    beginDate,
                    endDate,
                    budgetDetails
                };
            },

            async saveBudget() {
                if (this.isSaving) return;
                if (!this.validateBudgetForm()) return;

                this.isSaving = true;
                try {
                    const dto = this.buildBudgetDto();
                    const isEdit = this.isEditing && this.editingBudgetId && this.editingBudgetId !== this.emptyGuid;
                    const resp = isEdit
                        ? await axios.put(`/GeneralLedger/UpdateBudget?id=${encodeURIComponent(this.editingBudgetId)}`, dto)
                        : await axios.post('/GeneralLedger/CreateBudget', dto);

                    const data = resp.data || {};
                    if (data.success === false) {
                        const msg = this.extractApiError(data, `Unable to ${isEdit ? 'update' : 'create'} budget.`);
                        this.toast('error', msg);
                        this.announce(msg);
                        return;
                    }

                    this.initialFormSnapshot = this.serializeFormState();
                    this.forceCloseModal();
                    this.toast('success', `Budget ${isEdit ? 'updated' : 'created'} successfully.`);
                    await this.refreshBudgets();
                } catch (err) {
                    console.error('Error saving budget:', err);
                    const msg = this.extractApiError(err?.response?.data, `Unable to ${this.isEditing ? 'update' : 'create'} budget.`);
                    this.toast('error', msg);
                    this.announce(msg);
                } finally {
                    this.isSaving = false;
                }
            },

            async confirmDeleteBudget(budget) {
                if (!budget || !budget.id || this.isSaving) return;

                const accountLabel = this.formatAccountTitle(budget);
                const periodLabel = this.formatPeriodRange(budget);

                const result = await Swal.fire({
                    title: 'Delete budget?',
                    html: `Are you sure you want to delete the budget schedule for <strong>${this.escapeHtml(accountLabel)}</strong> (${this.escapeHtml(periodLabel)})?`,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#dc2626',
                    cancelButtonColor: '#64748b',
                    confirmButtonText: 'Yes, delete',
                    cancelButtonText: 'Cancel'
                });

                if (!result.isConfirmed) return;

                this.isSaving = true;
                try {
                    const resp = await axios.delete(`/GeneralLedger/DeleteBudget?id=${encodeURIComponent(budget.id)}`);
                    const data = resp.data || {};
                    if (data.success === false) {
                        this.toast('error', this.extractApiError(data, 'Unable to delete budget.'));
                        return;
                    }

                    this.budgets = this.budgets.filter((b) => String(b.id) !== String(budget.id));
                    this.expandedIds = this.expandedIds.filter((id) => id !== String(budget.id));
                    this.toast('success', 'Budget deleted successfully.');
                    this.announce('Budget deleted.');
                } catch (err) {
                    console.error('Error deleting budget:', err);
                    this.toast('error', this.extractApiError(err?.response?.data, 'Unable to delete budget.'));
                } finally {
                    this.isSaving = false;
                }
            },

            /* ── Utilities ───────────────────────────────────────────── */

            escapeHtml(str) {
                return String(str ?? '')
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;')
                    .replace(/'/g, '&#39;');
            },

            extractApiError(data, fallbackMsg) {
                if (!data) return fallbackMsg;
                if (typeof data === 'string' && data.trim()) return data;
                if (typeof data.error === 'string' && data.error.trim()) return data.error;
                if (data.error?.message) return data.error.message;
                if (typeof data.message === 'string' && data.message.trim()) return data.message;
                return fallbackMsg;
            },

            announce(message) {
                const el = document.getElementById('budget-announcer');
                if (!el) return;
                el.textContent = '';
                setTimeout(() => {
                    el.textContent = message;
                }, 50);
            },

            toast(icon, title) {
                if (window.Swal) {
                    Swal.fire({
                        toast: true,
                        position: 'top-end',
                        icon,
                        title,
                        showConfirmButton: false,
                        timer: 3500,
                        timerProgressBar: true
                    });
                } else {
                    alert(title);
                }
            },

            setupDialogLightDismissFallback() {
                const dlg = this.$refs.budgetDialog;
                if (!dlg || 'closedBy' in HTMLDialogElement.prototype) return;

                const isOutside = (e) => {
                    const r = dlg.getBoundingClientRect();
                    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
                };

                let pressedOutside = false;
                dlg.addEventListener('pointerdown', (e) => {
                    pressedOutside = isOutside(e);
                });
                dlg.addEventListener('pointerup', (e) => {
                    if (pressedOutside && isOutside(e)) {
                        this.requestCloseModal();
                    }
                    pressedOutside = false;
                });
            }
        },

        mounted() {
            this.initPage();
            this.$nextTick(() => {
                this.setupDialogLightDismissFallback();
            });
        }
    });

    app.mount('#app');
})();
