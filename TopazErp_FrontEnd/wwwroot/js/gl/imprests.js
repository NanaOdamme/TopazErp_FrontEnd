let activeImprestRowMenu = null;

const ImprestRowMenu = {
    name: 'ImprestRowMenu',
    props: {
        value: { default: null },
        row: { type: Object, required: true },
        column: { type: Object, default: () => ({}) },
        grid: { type: Object, default: null },
        search: { type: String, default: '' },
    },
    data() {
        return {
            isOpen: false,
            isDark: false,
            menuStyle: {},
            menuId: 'imprest-row-menu-' + Math.random().toString(36).slice(2, 9),
        };
    },
    computed: {
        actions() {
            const isPosted = Boolean(this.row?.postedToGL);
            const tab = this.column?.tab || 'disbursements';

            if (tab === 'disbursements') {
                return [
                    {
                        key: 'edit',
                        label: isPosted ? 'View' : 'Edit',
                        icon: isPosted ? 'bi bi-eye' : 'bi bi-pencil-square',
                        colorClass: 'text-slate-600 dark:text-slate-300',
                    },
                    {
                        key: 'retire',
                        label: 'Retire',
                        icon: 'bi bi-clipboard-check',
                        colorClass: 'text-blue-600 dark:text-blue-400',
                        dividerBefore: true,
                    },
                    {
                        key: 'refund',
                        label: 'Refund',
                        icon: 'bi bi-arrow-return-left',
                        colorClass: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                        key: 'writeoff',
                        label: 'Write Off',
                        icon: 'bi bi-slash-circle',
                        colorClass: 'text-amber-600 dark:text-amber-400',
                    },
                    {
                        key: 'payroll-loan',
                        label: 'Convert to Payroll Loan',
                        icon: 'bi bi-cash-coin',
                        colorClass: 'text-purple-600 dark:text-purple-400',
                    },
                    {
                        key: 'delete',
                        label: 'Delete',
                        icon: 'bi bi-trash3',
                        colorClass: isPosted ? 'text-slate-300 dark:text-slate-600' : 'text-rose-600 dark:text-rose-400',
                        disabled: isPosted,
                        danger: !isPosted,
                        dividerBefore: true,
                    },
                ];
            }

            const items = [
                {
                    key: 'edit',
                    label: isPosted ? 'View' : 'Edit',
                    icon: isPosted ? 'bi bi-eye' : 'bi bi-pencil-square',
                    colorClass: 'text-slate-600 dark:text-slate-300',
                },
            ];

            if (tab === 'retirements' || tab === 'refunds' || tab === 'writeoffs' || tab === 'payroll-loans') {
                items.push({
                    key: 'post',
                    label: 'Post to GL',
                    icon: 'bi bi-send-check',
                    colorClass: isPosted ? 'text-slate-300 dark:text-slate-600' : 'text-emerald-600 dark:text-emerald-400',
                    disabled: isPosted,
                });
            }

            items.push({
                key: 'delete',
                label: 'Delete',
                icon: 'bi bi-trash3',
                colorClass: isPosted ? 'text-slate-300 dark:text-slate-600' : 'text-rose-600 dark:text-rose-400',
                disabled: isPosted,
                danger: !isPosted,
                dividerBefore: true,
            });

            return items;
        },
    },
    methods: {
        toggleMenu() {
            if (this.isOpen) {
                this.closeMenu();
                return;
            }
            if (activeImprestRowMenu && activeImprestRowMenu !== this) {
                activeImprestRowMenu.closeMenu();
            }
            this.isDark = Boolean(
                (this.$el && this.$el.closest && this.$el.closest('.dark')) ||
                document.documentElement.classList.contains('dark')
            );
            this.isOpen = true;
            activeImprestRowMenu = this;
            this.positionMenu();
            this.addListeners();
            this.$nextTick(() => this.positionMenu());
        },
        closeMenu(returnFocus = false) {
            if (!this.isOpen) return;
            this.isOpen = false;
            this.removeListeners();
            if (activeImprestRowMenu === this) {
                activeImprestRowMenu = null;
            }
            if (returnFocus && this.$refs.triggerBtn) {
                this.$refs.triggerBtn.focus();
            }
        },
        positionMenu() {
            const trigger = this.$refs.triggerBtn;
            if (!trigger) return;
            const rect = trigger.getBoundingClientRect();
            const menuWidth = 224;
            const menuHeight = 280;
            const gutter = 8;
            const gap = 4;
            const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
            const vh = window.innerHeight || document.documentElement.clientHeight || 768;

            const spaceBelow = vh - rect.bottom - gutter;
            const spaceAbove = rect.top - gutter;
            const openAbove = spaceBelow < menuHeight && spaceAbove > spaceBelow;

            const top = openAbove
                ? Math.max(gutter, rect.top - gap - menuHeight)
                : Math.min(rect.bottom + gap, vh - menuHeight - gutter);
            const left = Math.max(gutter, Math.min(rect.right - menuWidth, vw - menuWidth - gutter));

            this.menuStyle = {
                position: 'fixed',
                top: `${top}px`,
                left: `${left}px`,
                width: `${menuWidth}px`,
                zIndex: 10000,
            };
        },
        onOutsidePointer(e) {
            const trigger = this.$refs.triggerBtn;
            const menu = this.$refs.menuPanel;
            if ((trigger && trigger.contains(e.target)) || (menu && menu.contains(e.target))) {
                return;
            }
            this.closeMenu();
        },
        onKeydown(e) {
            if (e.key === 'Escape' && this.isOpen) {
                e.preventDefault();
                this.closeMenu(true);
            }
        },
        onViewportChange() {
            if (this.isOpen) {
                this.positionMenu();
            }
        },
        addListeners() {
            this._outsideHandler = this.onOutsidePointer.bind(this);
            this._keyHandler = this.onKeydown.bind(this);
            this._viewportHandler = this.onViewportChange.bind(this);
            document.addEventListener('mousedown', this._outsideHandler);
            document.addEventListener('keydown', this._keyHandler);
            window.addEventListener('scroll', this._viewportHandler, true);
            window.addEventListener('resize', this._viewportHandler);
        },
        removeListeners() {
            if (this._outsideHandler) document.removeEventListener('mousedown', this._outsideHandler);
            if (this._keyHandler) document.removeEventListener('keydown', this._keyHandler);
            if (this._viewportHandler) {
                window.removeEventListener('scroll', this._viewportHandler, true);
                window.removeEventListener('resize', this._viewportHandler);
            }
        },
        triggerAction(item) {
            if (!item || item.disabled) return;
            this.closeMenu();
            if (typeof this.column?.onAction === 'function') {
                this.column.onAction(item.key, this.row);
            }
        },
    },
    beforeUnmount() {
        this.removeListeners();
        if (activeImprestRowMenu === this) {
            activeImprestRowMenu = null;
        }
    },
    template: `
        <div class="inline-flex items-center justify-end">
            <button ref="triggerBtn"
                    type="button"
                    aria-haspopup="menu"
                    :aria-expanded="isOpen ? 'true' : 'false'"
                    :aria-controls="menuId"
                    :aria-label="'Actions for ' + (row?.imprestNo || 'imprest')"
                    title="Actions"
                    @click.stop="toggleMenu"
                    class="grid h-7 w-7 place-items-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200">
                <i class="bi bi-three-dots-vertical text-sm" aria-hidden="true"></i>
            </button>

            <Teleport to="body">
                <div v-if="isOpen"
                     ref="menuPanel"
                     :id="menuId"
                     role="menu"
                     :style="menuStyle"
                     :class="['overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-900 dark:ring-white/10', isDark ? 'dark' : '']">
                    <template v-for="item in actions" :key="item.key">
                        <div v-if="item.dividerBefore" class="my-1 border-t border-slate-100 dark:border-slate-800"></div>
                        <button type="button"
                                role="menuitem"
                                :disabled="item.disabled"
                                :aria-disabled="item.disabled ? 'true' : undefined"
                                :title="item.disabled ? 'Posted imprest cannot be deleted' : item.label"
                                @click.stop="triggerAction(item)"
                                :class="[
                                    'flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium transition',
                                    item.disabled
                                        ? 'cursor-not-allowed text-slate-300 dark:text-slate-600'
                                        : item.danger
                                            ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10'
                                            : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800'
                                ]">
                            <i :class="[item.icon, item.colorClass, 'text-sm shrink-0']" aria-hidden="true"></i>
                            <span class="truncate">{{ item.label }}</span>
                        </button>
                    </template>
                </div>
            </Teleport>
        </div>
    `,
};

const app = Vue.createApp({
    data() {
        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

        return {
            theme: '#0645e7',
            isShimmerLoading: false,
            isLoading: false,

            // Active tab
            activeTab: 'disbursements',

            // Tab definitions
            tabs: [
                { key: 'disbursements', label: 'Disbursements', icon: 'bi bi-wallet2',          count: 0 },
                { key: 'retirements',   label: 'Retirements',   icon: 'bi bi-clipboard-check',  count: 0 },
                { key: 'refunds',       label: 'Refunds',       icon: 'bi bi-arrow-return-left', count: 0 },
                { key: 'writeoffs',     label: 'Writeoffs',     icon: 'bi bi-slash-circle',     count: 0 },
            ],

            // Filter state (shared across tabs)
            filterParams: {
                startDate: threeMonthsAgo.toISOString().split('T')[0],
                endDate:   new Date().toISOString().split('T')[0],
            },

            // Data lists per tab
            disbursementList: [],
            retirementList: [],
            refundsList: [],
            writeoffsList: [],
            payrollLoansList: [],

            // Selection
            selectedIds: [],

            // Track which tabs have been loaded
            loadedTabs: new Set(),
        };
    },

    computed: {
        journalLinesConfig() {
            return {
                key: 'proposedJournalEntries',
                columns: [
                    { key: 'id',              label: 'ID',            type: 'text',   hidden: true },
                    { key: 'referenceNumber', label: 'Reference No.', type: 'text',   width: 140, searchable: true },
                    { key: 'accountDisplay',  label: 'Account',       type: 'text',   width: 240, searchable: true },
                    { key: 'description',     label: 'Description',   type: 'text',   width: 280, searchable: true },
                    { key: 'debitAmount',     label: 'Debit Amount',  type: 'number', format: 'currency', currency: 'GHS', digits: 2, width: 150 },
                    { key: 'creditAmount',    label: 'Credit Amount', type: 'number', format: 'currency', currency: 'GHS', digits: 2, width: 150 },
                    { key: 'ouName',          label: 'Org. Unit',     type: 'text',   width: 180 },
                    { key: 'chequeNo',        label: 'Cheque No.',    type: 'text',   width: 130 },
                ],
            };
        },

        retirementDetailsConfig() {
            return {
                key: 'details',
                columns: [
                    { key: 'id',          label: 'ID',           type: 'text',   hidden: true },
                    { key: 'receiptDate', label: 'Receipt Date', type: 'date',   width: 130 },
                    { key: 'receiptNo',   label: 'Receipt No.',  type: 'text',   width: 130, searchable: true },
                    { key: 'description', label: 'Description',  type: 'text',   width: 280, searchable: true },
                    { key: 'amount',      label: 'Split Amount', type: 'number', format: 'currency', currency: 'GHS', digits: 2, width: 150 },
                ],
            };
        },

        disbursementColumns() {
            return [
                { key: 'id',                     label: 'ID',                  type: 'text',   hidden: true },
                { key: 'employeeName',           label: 'Employee',            type: 'avatar', width: 230, minWidth: 180, searchable: true, subtitleKey: 'imprestNo' },
                { key: 'imprestNo',              label: 'Imprest No.',         type: 'text',   width: 140, searchable: true },
                { key: 'imprestCategoryName',    label: 'Category',            type: 'text',   width: 170, searchable: true },
                { key: 'disbursementDate',       label: 'Disbursement Date',   type: 'date',   width: 150 },
                { key: 'expectedRetirementDate', label: 'Expected Retirement', type: 'date',   width: 160 },
                {
                    key: 'paymentMethod', label: 'Method', type: 'badge', width: 110,
                    options: [
                        { value: 'Cash',   label: 'Cash',   color: 'emerald' },
                        { value: 'Cheque', label: 'Cheque', color: 'blue' },
                    ],
                },
                { key: 'currencyCode',           label: 'Currency',            type: 'text',   width: 100 },
                { key: 'amount',                 label: 'Amount Disbursed',    type: 'number', format: 'currency', currency: 'GHS', digits: 2, width: 160 },
                { key: 'balance',                label: 'Outstanding',         type: 'number', format: 'currency', currency: 'GHS', digits: 2, width: 150 },
                { key: 'debitAccountName',       label: 'Debit G/L',           type: 'text',   width: 210, searchable: true },
                { key: 'creditAccountName',      label: 'Bank G/L',            type: 'text',   width: 210, searchable: true },
                { key: 'ouName',                 label: 'Org. Unit',           type: 'text',   width: 160 },
                {
                    key: 'postedToGL', label: 'Status', type: 'badge', width: 110,
                    options: [
                        { value: true,  label: 'Posted', color: 'green' },
                        { value: false, label: 'Draft',  color: 'amber' },
                    ],
                },
                {
                    key: 'rowMenu',
                    label: 'Actions',
                    type: 'text',
                    width: 84,
                    minWidth: 84,
                    align: 'right',
                    sortable: false,
                    searchable: false,
                    resizable: false,
                    editable: false,
                    tab: 'disbursements',
                    component: 'imprest-row-menu',
                    onAction: (action, row) => this.handleImprestAction(action, row),
                },
            ];
        },

        retirementColumns() {
            return [
                { key: 'id',             label: 'ID',              type: 'text',   hidden: true },
                { key: 'employeeName',   label: 'Employee',        type: 'avatar', width: 220, minWidth: 180, searchable: true, subtitleKey: 'imprestNo' },
                { key: 'imprestNo',      label: 'Imprest No.',     type: 'text',   width: 140, searchable: true },
                { key: 'retiredBy',      label: 'Retired By',      type: 'text',   width: 190, searchable: true },
                { key: 'retirementDate', label: 'Retirement Date', type: 'date',   width: 150 },
                { key: 'amountRetired',  label: 'Amount Retired',  type: 'number', format: 'currency', currency: 'GHS', digits: 2, width: 160 },
                { key: 'rate',           label: 'Rate',            type: 'number', digits: 4, width: 100 },
                {
                    key: 'postedToGL', label: 'Status', type: 'badge', width: 110,
                    options: [
                        { value: true,  label: 'Posted', color: 'green' },
                        { value: false, label: 'Draft',  color: 'amber' },
                    ],
                },
                {
                    key: 'rowMenu',
                    label: 'Actions',
                    type: 'text',
                    width: 84,
                    minWidth: 84,
                    align: 'right',
                    sortable: false,
                    searchable: false,
                    resizable: false,
                    editable: false,
                    tab: 'retirements',
                    component: 'imprest-row-menu',
                    onAction: (action, row) => this.handleImprestAction(action, row),
                },
            ];
        },

        refundColumns() {
            return [
                { key: 'id',               label: 'ID',          type: 'text',   hidden: true },
                { key: 'employeeName',     label: 'Employee',    type: 'avatar', width: 220, minWidth: 180, searchable: true, subtitleKey: 'imprestNo' },
                { key: 'imprestNo',        label: 'Imprest No.', type: 'text',   width: 140, searchable: true },
                { key: 'receiptNo',        label: 'Receipt No.', type: 'text',   width: 140, searchable: true },
                { key: 'refundDate',       label: 'Refund Date', type: 'date',   width: 135 },
                { key: 'refundType',       label: 'Type',        type: 'text',   width: 180 },
                { key: 'refundReceivedBy', label: 'Received By', type: 'text',   width: 170, searchable: true },
                { key: 'amount',           label: 'Amount',      type: 'number', format: 'currency', currency: 'GHS', digits: 2, width: 150 },
                { key: 'notes',            label: 'Notes',       type: 'text',   width: 200 },
                {
                    key: 'postedToGL', label: 'Status', type: 'badge', width: 110,
                    options: [
                        { value: true,  label: 'Posted', color: 'green' },
                        { value: false, label: 'Draft',  color: 'amber' },
                    ],
                },
                {
                    key: 'rowMenu',
                    label: 'Actions',
                    type: 'text',
                    width: 84,
                    minWidth: 84,
                    align: 'right',
                    sortable: false,
                    searchable: false,
                    resizable: false,
                    editable: false,
                    tab: 'refunds',
                    component: 'imprest-row-menu',
                    onAction: (action, row) => this.handleImprestAction(action, row),
                },
            ];
        },

        writeoffColumns() {
            return [
                { key: 'id',           label: 'ID',             type: 'text',   hidden: true },
                { key: 'employeeName', label: 'Employee',       type: 'avatar', width: 220, minWidth: 180, searchable: true, subtitleKey: 'imprestNo' },
                { key: 'imprestNo',    label: 'Imprest No.',    type: 'text',   width: 140, searchable: true },
                { key: 'writtenOffBy', label: 'Written Off By', type: 'text',   width: 180, searchable: true },
                { key: 'writeOffDate', label: 'Writeoff Date',  type: 'date',   width: 140 },
                { key: 'amount',       label: 'Amount',         type: 'number', format: 'currency', currency: 'GHS', digits: 2, width: 150 },
                { key: 'notes',        label: 'Notes',          type: 'text',   width: 220 },
                {
                    key: 'postedToGL', label: 'Status', type: 'badge', width: 110,
                    options: [
                        { value: true,  label: 'Posted', color: 'green' },
                        { value: false, label: 'Draft',  color: 'amber' },
                    ],
                },
                {
                    key: 'rowMenu',
                    label: 'Actions',
                    type: 'text',
                    width: 84,
                    minWidth: 84,
                    align: 'right',
                    sortable: false,
                    searchable: false,
                    resizable: false,
                    editable: false,
                    tab: 'writeoffs',
                    component: 'imprest-row-menu',
                    onAction: (action, row) => this.handleImprestAction(action, row),
                },
            ];
        },

        payrollLoanColumns() {
            return [
                { key: 'id',                 label: 'ID',               type: 'text',   hidden: true },
                { key: 'employeeName',       label: 'Employee',         type: 'avatar', width: 220, minWidth: 180, searchable: true, subtitleKey: 'imprestNo' },
                { key: 'imprestNo',          label: 'Imprest No.',      type: 'text',   width: 140, searchable: true },
                { key: 'loanTypeName',       label: 'Loan Type',        type: 'text',   width: 170, searchable: true },
                { key: 'loanDate',           label: 'Loan Date',        type: 'date',   width: 135 },
                { key: 'deductionStartDate', label: 'Deduction Starts', type: 'date',   width: 145 },
                { key: 'durationMonths',     label: 'Months',           type: 'number', digits: 0, width: 95 },
                { key: 'loanAmount',         label: 'Loan Amount',      type: 'number', format: 'currency', currency: 'GHS', digits: 2, width: 150 },
                { key: 'monthlyDeduction',   label: 'Monthly Ded.',     type: 'number', format: 'currency', currency: 'GHS', digits: 2, width: 150 },
                {
                    key: 'postedToGL', label: 'Status', type: 'badge', width: 110,
                    options: [
                        { value: true,  label: 'Posted', color: 'green' },
                        { value: false, label: 'Draft',  color: 'amber' },
                    ],
                },
                {
                    key: 'rowMenu',
                    label: 'Actions',
                    type: 'text',
                    width: 84,
                    minWidth: 84,
                    align: 'right',
                    sortable: false,
                    searchable: false,
                    resizable: false,
                    editable: false,
                    tab: 'payroll-loans',
                    component: 'imprest-row-menu',
                    onAction: (action, row) => this.handleImprestAction(action, row),
                },
            ];
        },

        activeList() {
            if (this.activeTab === 'disbursements') return this.disbursementList;
            if (this.activeTab === 'retirements') return this.retirementList;
            if (this.activeTab === 'refunds') return this.refundsList;
            if (this.activeTab === 'payroll-loans') return this.payrollLoansList;
            return this.writeoffsList;
        },

        selectedUnpostedCount() {
            if (!this.selectedIds.length) return 0;
            const cfg = this._getTabCrudConfig();
            if (!cfg || !cfg.list.length) return 0;
            const idSet = new Set(this.selectedIds.map(id => String(id).toLowerCase()));
            return cfg.list.filter(r => idSet.has(String(r.id).toLowerCase()) && !r.postedToGL).length;
        },
    },

    methods: {
        switchTab(key) {
            if (this.activeTab === key) return;
            this.activeTab = key;
            this.selectedIds = [];

            if (window.history.replaceState) {
                const url = new URL(window.location);
                url.searchParams.set('tab', key);
                window.history.replaceState({}, '', url);
            }

            if (!this.loadedTabs.has(key)) {
                this.loadActiveTab();
            }
        },

        loadActiveTab() {
            if (this.activeTab === 'disbursements') this.getImprestDisbursements();
            else if (this.activeTab === 'retirements') this.getImprestRetirements();
            else if (this.activeTab === 'refunds') this.getImprestRefunds();
            else if (this.activeTab === 'payroll-loans') this.getImprestPayrollLoans();
            else this.getImprestWriteOffs();
        },

        async getImprestDisbursements() {
            this.isShimmerLoading = true;
            try {
                const params = new URLSearchParams({
                    startDate: this.filterParams.startDate,
                    endDate:   this.filterParams.endDate,
                });

                const response = await axios.get(`/GeneralLedger/GetImprestDisbursements?${params}`);
                const raw = this._extractList(response);
                this.disbursementList = raw.map((d, idx) => this._mapDisbursement(d, idx));
                this._updateTabCount('disbursements', this.disbursementList.length);
                this.loadedTabs.add('disbursements');
            } catch (err) {
                console.error('Failed to load imprest disbursements:', err);
                this.toastHandler('error', 'Unable to retrieve imprest disbursements.');
            } finally {
                this.isShimmerLoading = false;
            }
        },

        async getImprestRetirements() {
            this.isShimmerLoading = true;
            try {
                const params = new URLSearchParams({
                    startDate: this.filterParams.startDate,
                    endDate:   this.filterParams.endDate,
                });

                const response = await axios.get(`/GeneralLedger/GetImprestRetirements?${params}`);
                const raw = this._extractList(response);
                this.retirementList = raw.map((r, idx) => ({
                    ...r,
                    id: r.id || r.imprestId || `ret_${idx}`,
                    employeeName: r.employeeName || r.retiredBy || '—',
                    imprestNo: r.imprestNo || '—',
                    retirementDate: r.retirementDate ? String(r.retirementDate).split('T')[0] : '',
                    amountRetired: Number(r.amountRetired || 0),
                    rate: Number(r.rate || 1),
                    postedToGL: Boolean(r.postedToGL),
                    details: Array.isArray(r.details) ? r.details.map((d, dIdx) => ({
                        id: d.id || `${r.id || 'ret'}_${dIdx}`,
                        receiptDate: d.receiptDate ? String(d.receiptDate).split('T')[0] : '',
                        receiptNo: d.receiptNo || '',
                        description: d.description || '',
                        amount: Number(d.amount || 0),
                    })) : [],
                }));
                this._updateTabCount('retirements', this.retirementList.length);
                this.loadedTabs.add('retirements');
            } catch (err) {
                console.error('Failed to load imprest retirements:', err);
                this.toastHandler('error', 'Unable to retrieve imprest retirements.');
            } finally {
                this.isShimmerLoading = false;
            }
        },

        async getImprestRefunds() {
            this.isShimmerLoading = true;
            try {
                const params = new URLSearchParams({
                    startDate: this.filterParams.startDate,
                    endDate:   this.filterParams.endDate,
                });

                const response = await axios.get(`/GeneralLedger/GetImprestRefunds?${params}`);
                const raw = this._extractList(response);
                this.refundsList = raw.map((r, idx) => ({
                    ...r,
                    id: r.id || r.imprestId || `ref_${idx}`,
                    employeeName: r.employeeName || r.refundReceivedBy || '—',
                    imprestNo: r.imprestNo || '—',
                    refundDate: r.refundDate ? String(r.refundDate).split('T')[0] : '',
                    amount: Number(r.amount || 0),
                    postedToGL: Boolean(r.postedToGL),
                }));
                this._updateTabCount('refunds', this.refundsList.length);
                this.loadedTabs.add('refunds');
            } catch (err) {
                console.error('Failed to load imprest refunds:', err);
                this.toastHandler('error', 'Unable to retrieve imprest refunds.');
            } finally {
                this.isShimmerLoading = false;
            }
        },

        async getImprestWriteOffs() {
            this.isShimmerLoading = true;
            try {
                const params = new URLSearchParams({
                    startDate: this.filterParams.startDate,
                    endDate:   this.filterParams.endDate,
                });

                const response = await axios.get(`/GeneralLedger/GetImprestWriteOffs?${params}`);
                const raw = this._extractList(response);
                this.writeoffsList = raw.map((w, idx) => ({
                    ...w,
                    id: w.id || w.imprestId || `wo_${idx}`,
                    employeeName: w.employeeName || w.writtenOffBy || '—',
                    imprestNo: w.imprestNo || '—',
                    writeOffDate: w.writeOffDate ? String(w.writeOffDate).split('T')[0] : '',
                    amount: Number(w.amount || 0),
                    postedToGL: Boolean(w.postedToGL),
                }));
                this._updateTabCount('writeoffs', this.writeoffsList.length);
                this.loadedTabs.add('writeoffs');
            } catch (err) {
                console.error('Failed to load imprest writeoffs:', err);
                this.toastHandler('error', 'Unable to retrieve imprest writeoffs.');
            } finally {
                this.isShimmerLoading = false;
            }
        },

        async getImprestPayrollLoans() {
            this.isShimmerLoading = true;
            try {
                const params = new URLSearchParams({
                    startDate: this.filterParams.startDate,
                    endDate:   this.filterParams.endDate,
                });

                const response = await axios.get(`/GeneralLedger/GetImprestPayrollLoans?${params}`);
                const raw = this._extractList(response);
                this.payrollLoansList = raw.map((l, idx) => ({
                    ...l,
                    id: l.id || l.imprestId || `loan_${idx}`,
                    employeeName: l.employeeName || '—',
                    imprestNo: l.imprestNo || '—',
                    loanDate: l.loanDate ? String(l.loanDate).split('T')[0] : '',
                    deductionStartDate: l.deductionStartDate ? String(l.deductionStartDate).split('T')[0] : '',
                    durationMonths: Number(l.durationMonths || 1),
                    loanAmount: Number(l.loanAmount || l.balanceAmount || 0),
                    monthlyDeduction: Number(l.monthlyDeduction || 0),
                    postedToGL: Boolean(l.postedToGL),
                }));
                this._updateTabCount('payroll-loans', this.payrollLoansList.length);
                this.loadedTabs.add('payroll-loans');
            } catch (err) {
                console.error('Failed to load imprest payroll loans:', err);
                this.toastHandler('error', 'Unable to retrieve imprest payroll loans.');
            } finally {
                this.isShimmerLoading = false;
            }
        },

        _extractList(response) {
            const res = response?.data;
            if (!res) return [];
            if (Array.isArray(res)) return res;
            if (Array.isArray(res.result)) return res.result;
            if (Array.isArray(res.result?.data)) return res.result.data;
            if (Array.isArray(res.result?.items)) return res.result.items;
            if (Array.isArray(res.data)) return res.data;
            if (Array.isArray(res.data?.items)) return res.data.items;
            return [];
        },

        _mapDisbursement(d, idx = 0) {
            const amount = Number(d.amount ?? 0);
            const balance = d.balance != null ? Number(d.balance) : amount;

            const rawLines = Array.isArray(d.proposedJournalEntries)
                ? d.proposedJournalEntries
                : (d.proposedJournalEntries?.lines || d.proposedJournalEntry?.lines || []);

            let lines = [];
            if (rawLines.length > 0) {
                lines = rawLines.map((l, lineIdx) => ({
                    id:              l.id || `${d.id || 'imp'}_${lineIdx}`,
                    referenceNumber: l.referenceNumber || d.referenceNo || d.imprestNo || '',
                    accountDisplay:  l.accountDisplay || l.accountName || '',
                    description:     l.description || d.description || '',
                    debitAmount:     parseFloat(l.debitAmount || 0),
                    creditAmount:    parseFloat(l.creditAmount || 0),
                    ouName:          l.ouName || d.ouName || '—',
                    chequeNo:        l.chequeNo || d.chequeNo || '',
                }));
            } else if (d.debitAccountName || d.creditAccountName) {
                const ref = d.referenceNo || d.imprestNo || '';
                const desc = d.description || `Imprest disbursement (${d.imprestNo || ''})`;
                if (d.debitAccountName) {
                    lines.push({
                        id: `${d.id || idx}_dr`,
                        referenceNumber: ref,
                        accountDisplay: d.debitAccountName,
                        description: desc,
                        debitAmount: amount,
                        creditAmount: 0,
                        ouName: d.ouName || '—',
                        chequeNo: d.chequeNo || '',
                    });
                }
                if (d.creditAccountName) {
                    lines.push({
                        id: `${d.id || idx}_cr`,
                        referenceNumber: ref,
                        accountDisplay: d.creditAccountName,
                        description: desc,
                        debitAmount: 0,
                        creditAmount: amount,
                        ouName: d.ouName || '—',
                        chequeNo: d.chequeNo || '',
                    });
                }
            }

            return {
                id:                     d.id || `imp_${idx}`,
                employeeId:             d.employeeId || '',
                employeeIdentifier:     d.employeeIdentifier || '',
                employeeName:           d.employeeName || d.employeeIdentifier || '—',
                imprestCategoryId:      d.imprestCategoryId || '',
                imprestCategoryName:    d.imprestCategoryName || '—',
                imprestNo:              d.imprestNo || '—',
                disbursementDate:       d.disbursementDate ? String(d.disbursementDate).split('T')[0] : '',
                expectedRetirementDate: d.expectedRetirementDate ? String(d.expectedRetirementDate).split('T')[0] : '',
                paymentMethod:          d.paymentMethod || 'Cash',
                chequeNo:               d.chequeNo || '',
                referenceNo:            d.referenceNo || '',
                description:            d.description || '',
                currencyId:             d.currencyId || '',
                currencyName:           d.currencyName || '',
                currencyCode:           d.currencyCode || 'GHS',
                amount,
                balance,
                debitAccountId:         d.debitAccountId || '',
                debitAccountName:       d.debitAccountName || '—',
                creditAccountId:        d.creditAccountId || '',
                creditAccountName:      d.creditAccountName || '—',
                ouId:                   d.ouId || '',
                ouName:                 d.ouName || '—',
                postedToGL:             Boolean(d.postedToGL),
                proposedJournalEntries: lines,
            };
        },

        _updateTabCount(key, count) {
            const tab = this.tabs.find(t => t.key === key);
            if (tab) tab.count = count;
        },

        resetFilters() {
            const d = new Date();
            d.setMonth(d.getMonth() - 3);
            this.filterParams.startDate = d.toISOString().split('T')[0];
            this.filterParams.endDate   = new Date().toISOString().split('T')[0];
            this.loadActiveTab();
        },

        onSelectionChange(payload) {
            if (!payload) {
                this.selectedIds = [];
                return;
            }

            if (payload.level && payload.level > 0) {
                return;
            }

            let raw = [];
            if (Array.isArray(payload.ids)) {
                raw = payload.ids;
            } else if (Array.isArray(payload)) {
                raw = payload;
            } else if (Array.isArray(payload.rows)) {
                raw = payload.rows.map(r => r?.id || r);
            }

            this.selectedIds = raw.map(item =>
                typeof item === 'object' && item !== null ? item.id : item
            ).filter(Boolean);
        },

        onOpenForm(event) {
            if (event?.level && event.level > 0) return;

            const row = event?.row || event;
            if (!row || !row.id) return;

            if (event?.grid && typeof event.grid.closeForm === 'function') {
                event.grid.closeForm();
            }

            if (this.activeTab === 'disbursements') {
                window.location.href = `/GeneralLedger/CreateImprest?id=${encodeURIComponent(row.id)}`;
            } else if (this.activeTab === 'retirements') {
                window.location.href = `/GeneralLedger/RetireImprest?id=${encodeURIComponent(row.id)}`;
            } else if (this.activeTab === 'refunds') {
                window.location.href = `/GeneralLedger/RefundImprest?id=${encodeURIComponent(row.id)}`;
            } else if (this.activeTab === 'writeoffs') {
                window.location.href = `/GeneralLedger/WriteOffImprest?id=${encodeURIComponent(row.id)}`;
            } else if (this.activeTab === 'payroll-loans') {
                window.location.href = `/GeneralLedger/ConvertImprestToPayrollLoan?id=${encodeURIComponent(row.id)}`;
            }
        },

        handleImprestAction(action, row) {
            if (!row) return;
            switch (action) {
                case 'edit':
                    this.onOpenForm({ row });
                    break;
                case 'post':
                    this.postSingleRecord(row);
                    break;
                case 'retire':
                    this.retireImprest(row);
                    break;
                case 'refund':
                    this.refundImprest(row);
                    break;
                case 'writeoff':
                    this.writeOffImprest(row);
                    break;
                case 'payroll-loan':
                    this.convertToPayrollLoan(row);
                    break;
                case 'delete':
                    this.onDelete({ row });
                    break;
            }
        },

        retireImprest(row) {
            if (!row?.id) return;
            window.location.href = `/GeneralLedger/RetireImprest?imprestId=${encodeURIComponent(row.id)}`;
        },

        refundImprest(row) {
            if (!row?.id) return;
            window.location.href = `/GeneralLedger/RefundImprest?imprestId=${encodeURIComponent(row.id)}`;
        },

        writeOffImprest(row) {
            if (!row?.id) return;
            window.location.href = `/GeneralLedger/WriteOffImprest?imprestId=${encodeURIComponent(row.id)}`;
        },

        _getTabCrudConfig() {
            const configs = {
                disbursements: {
                    list: this.disbursementList,
                    label: 'Imprest Disbursement',
                    shortLabel: 'Imprest',
                    postEndpoint: '/GeneralLedger/PostImprest',
                    deleteUrl: (id) => `/GeneralLedger/DeleteImprest?id=${encodeURIComponent(id)}`,
                },
                retirements: {
                    list: this.retirementList,
                    label: 'Imprest Retirement',
                    shortLabel: 'Retirement',
                    postEndpoint: '/GeneralLedger/PostImprestRetirement',
                    deleteUrl: (id) => `/GeneralLedger/DeleteImprestRetirement?id=${encodeURIComponent(id)}`,
                },
                refunds: {
                    list: this.refundsList,
                    label: 'Imprest Refund',
                    shortLabel: 'Refund',
                    postEndpoint: '/GeneralLedger/PostImprestRefund',
                    deleteUrl: (id) => `/GeneralLedger/DeleteImprestRefund?id=${encodeURIComponent(id)}`,
                },
                writeoffs: {
                    list: this.writeoffsList,
                    label: 'Imprest Write-Off',
                    shortLabel: 'Write-Off',
                    postEndpoint: '/GeneralLedger/PostImprestWriteOff',
                    deleteUrl: (id) => `/GeneralLedger/DeleteImprestWriteOff?id=${encodeURIComponent(id)}`,
                },
                'payroll-loans': {
                    list: this.payrollLoansList,
                    label: 'Imprest Payroll Loan',
                    shortLabel: 'Payroll Loan',
                    postEndpoint: '/GeneralLedger/PostImprestPayrollLoan',
                    deleteUrl: (id) => `/GeneralLedger/DeleteImprestPayrollLoan?id=${encodeURIComponent(id)}`,
                },
            };
            return configs[this.activeTab] || null;
        },

        convertToPayrollLoan(row) {
            if (!row?.id) return;
            window.location.href = `/GeneralLedger/ConvertImprestToPayrollLoan?imprestId=${encodeURIComponent(row.id)}`;
        },

        _extractApiError(data, fallback) {
            if (!data) return fallback;
            if (typeof data.error === 'string' && data.error.trim()) return data.error;
            if (data.error?.message) return data.error.message;
            if (typeof data.message === 'string' && data.message.trim()) return data.message;
            return fallback;
        },

        async postSingleRecord(row) {
            if (!row?.id || row.postedToGL) return;
            const cfg = this._getTabCrudConfig();
            if (!cfg) return;
            const { label, postEndpoint: endpoint } = cfg;

            const confirm = await Swal.fire({
                title: `Post ${label}?`,
                text: `Posted ${label.toLowerCase()}s will affect the general ledger permanently.`,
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
                const response = await axios.post(endpoint, { ids: [row.id] });
                if (response?.data && (response.data.success === false || response.data.isSuccessful === false)) {
                    this.toastHandler('error', this._extractApiError(response.data, `Unable to post ${label.toLowerCase()}.`));
                    return;
                }
                this.toastHandler('success', `${label} posted successfully.`);
                await this.loadActiveTab();
            } catch (err) {
                console.error('Error posting record:', err);
                this.toastHandler('error', this._extractApiError(err?.response?.data, `Unable to post ${label.toLowerCase()}.`));
            } finally {
                this.isLoading = false;
            }
        },

        async postSelectedImprests() {
            const cfg = this._getTabCrudConfig();
            if (!cfg || !this.selectedIds.length) {
                this.toastHandler('warning', 'Please select at least one record to post.');
                return;
            }

            const { list, label, postEndpoint: endpoint } = cfg;

            const idSet = new Set(this.selectedIds.map(id => String(id).toLowerCase()));
            const toPost = list.filter(r => idSet.has(String(r.id).toLowerCase()) && !r.postedToGL);

            if (!toPost.length) {
                this.toastHandler('warning', `The selected ${label.toLowerCase()}(s) are already posted.`);
                return;
            }

            const isSingle = toPost.length === 1;
            const confirm = await Swal.fire({
                title: isSingle ? `Post ${label}?` : `Post ${toPost.length} ${label}s?`,
                text: `Posted ${label.toLowerCase()}s will affect the general ledger permanently.`,
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#059669',
                cancelButtonColor: '#64748b',
                confirmButtonText: isSingle ? 'Yes, Post' : `Yes, Post ${toPost.length}`,
                cancelButtonText: 'Cancel',
            });
            if (!confirm.isConfirmed) return;

            this.isLoading = true;
            try {
                const ids = toPost.map(r => r.id);
                const response = await axios.post(endpoint, { ids });

                if (response?.data && (response.data.success === false || response.data.isSuccessful === false)) {
                    this.toastHandler('error', this._extractApiError(response.data, `Unable to post selected ${label.toLowerCase()}(s).`));
                    return;
                }

                this.toastHandler('success', `${ids.length} ${label.toLowerCase()}(s) posted successfully.`);
                this.selectedIds = [];
                await this.loadActiveTab();
            } catch (err) {
                console.error('Error posting records:', err);
                const errMsg = this._extractApiError(err?.response?.data, `Unable to post selected ${label.toLowerCase()}s.`);
                this.toastHandler('error', errMsg);
            } finally {
                this.isLoading = false;
            }
        },

        async deleteSelectedImprests() {
            const cfg = this._getTabCrudConfig();
            if (!cfg || !this.selectedIds.length) return;

            const { list, shortLabel: label, deleteUrl } = cfg;

            const idSet = new Set(this.selectedIds.map(id => String(id).toLowerCase()));
            const unposted = list.filter(r => idSet.has(String(r.id).toLowerCase()) && !r.postedToGL);
            const hasPosted = list.some(r => idSet.has(String(r.id).toLowerCase()) && r.postedToGL);

            if (hasPosted) {
                await Swal.fire({
                    title: `Posted ${label}s Included`,
                    text: `Some selected records are already posted to GL and cannot be deleted. Only draft records will be deleted.`,
                    icon: 'warning',
                    confirmButtonColor: '#64748b',
                });
            }

            if (!unposted.length) {
                this.toastHandler('warning', 'No deletable draft records selected.');
                return;
            }

            const confirm = await Swal.fire({
                title: `Delete ${unposted.length} ${label}${unposted.length !== 1 ? 's' : ''}?`,
                text: 'This action cannot be undone.',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc2626',
                cancelButtonColor: '#64748b',
                confirmButtonText: 'Yes, Delete',
            });
            if (!confirm.isConfirmed) return;

            this.isLoading = true;
            try {
                await Promise.all(
                    unposted.map(item => axios.delete(deleteUrl(item.id)))
                );
                this.toastHandler('success', `${unposted.length} ${label.toLowerCase()}(s) deleted successfully.`);
                this.selectedIds = [];
                await this.loadActiveTab();
            } catch (err) {
                console.error(err);
                this.toastHandler('error', `Unable to delete selected ${label.toLowerCase()}s.`);
            } finally {
                this.isLoading = false;
            }
        },

        async onDelete(event) {
            const rows = event?.rows || (event?.row ? [event.row] : (Array.isArray(event) ? event : [event]));
            if (!rows || !rows.length) return;

            const cfg = this._getTabCrudConfig();
            if (!cfg) return;
            const { shortLabel: label, deleteUrl } = cfg;

            const unposted = rows.filter(r => !r.postedToGL);
            const hasPosted = rows.some(r => r.postedToGL);

            if (hasPosted) {
                await Swal.fire({
                    title: `Posted ${label}`,
                    text: 'This record is already posted to GL and cannot be deleted.',
                    icon: 'warning',
                    confirmButtonColor: '#64748b',
                });
                this.loadActiveTab();
                return;
            }

            if (!unposted.length) {
                this.toastHandler('warning', 'No deletable draft record selected.');
                this.loadActiveTab();
                return;
            }

            const confirm = await Swal.fire({
                title: unposted.length === 1 ? `Delete ${label}?` : `Delete ${unposted.length} ${label}s?`,
                text: 'This action cannot be undone.',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc2626',
                cancelButtonColor: '#64748b',
                confirmButtonText: 'Yes, Delete',
                cancelButtonText: 'Cancel',
            });
            if (!confirm.isConfirmed) {
                this.loadActiveTab();
                return;
            }

            this.isLoading = true;
            try {
                await Promise.all(
                    unposted.map(item => axios.delete(deleteUrl(item.id)))
                );
                this.toastHandler('success', `${unposted.length} ${label.toLowerCase()}(s) deleted successfully.`);
                const deletedSet = new Set(unposted.map(u => String(u.id).toLowerCase()));
                this.selectedIds = this.selectedIds.filter(id => !deletedSet.has(String(id).toLowerCase()));
                this.loadActiveTab();
            } catch (err) {
                console.error(err);
                this.toastHandler('error', `Unable to delete ${label.toLowerCase()}.`);
                this.loadActiveTab();
            } finally {
                this.isLoading = false;
            }
        },

        toastHandler(type, message = 'An unexpected error occurred.') {
            if (typeof Swal === 'undefined') {
                console.log(`[Toast ${type}]: ${message}`);
                return;
            }
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon: type === 'error' ? 'error' : type === 'warning' ? 'warning' : type === 'info' ? 'info' : 'success',
                title: message,
                showConfirmButton: false,
                timer: 3500,
                timerProgressBar: true,
            });
        },
    },

    created() {
        const urlParams = new URLSearchParams(window.location.search);
        const tabParam = urlParams.get('tab') || (window.location.hash ? window.location.hash.replace('#', '') : '');
        const validTabs = ['disbursements', 'retirements', 'refunds', 'writeoffs', 'payroll-loans'];
        if (tabParam && validTabs.includes(tabParam.toLowerCase())) {
            this.activeTab = tabParam.toLowerCase();
        }

        this.loadActiveTab();
    },
});

if (typeof DataGridPlugin !== 'undefined') {
    app.use(DataGridPlugin);
} else if (typeof DataGrid !== 'undefined') {
    app.component('data-grid', DataGrid);
}

app.component('imprest-row-menu', ImprestRowMenu);
app.mount('#app');
