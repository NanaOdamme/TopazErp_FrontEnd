(() => {
    'use strict';
    const pad = value => String(value).padStart(2, '0');
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    const validDate = value => { if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false; const d = new Date(`${value}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value; };
    const pick = (obj, ...keys) => { for (const key of keys) if (obj && obj[key] !== undefined && obj[key] !== null) return obj[key]; return ''; };
    const text = value => value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
    const detail = value => {
        if (value === null || value === undefined || value === '') return '—';
        if (typeof value === 'object') { try { return JSON.stringify(value, null, 2); } catch (_) { return String(value); } }
        const raw = String(value); try { return JSON.stringify(JSON.parse(raw), null, 2); } catch (_) { return raw; }
    };
    const localTime = value => {
        if (value === null || value === undefined || value === '') return '—';
        const d = new Date(value); return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString();
    };
    const errorInfo = value => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return '';
        if (value.success === false || value.Success === false || Number(value.code ?? value.Code) >= 400) {
            const e = pick(value, 'message', 'Message', 'error', 'Error');
            return text(typeof e === 'object' ? pick(e, 'message', 'Message') : e) || 'Unable to load audit logs.';
        }
        for (const k of ['result', 'Result', 'data', 'Data']) { const e = errorInfo(value[k]); if (e) return e; }
        return '';
    };
    const unwrap = value => {
        while (value && typeof value === 'object' && !Array.isArray(value)) {
            const k = ['result', 'Result', 'items', 'Items', 'data', 'Data'].find(k => value[k] !== undefined && value[k] !== null);
            if (!k) break; value = value[k];
        }
        return value;
    };
    const escapeHtml = value => String(value ?? '').replace(/[&<>"'{}]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
    const serviceParts = value => {
        const parts = String(value ?? '').trim().split('.').map(x => x.trim()).filter(Boolean);
        if (parts[0]?.toLowerCase() === 'topazerp') parts.shift();
        if (parts[0]?.toLowerCase() === 'services') parts.shift();
        if (parts.length && /appservice$/i.test(parts[parts.length - 1])) parts.pop();
        return {module: parts.shift() || '—', action: parts.join('.') || '—'};
    };
    const normalize = (record, index) => {
        const exception = pick(record, 'exception', 'Exception'), exceptionMessage = pick(record, 'exceptionMessage', 'ExceptionMessage');
        const userId = pick(record, 'userId', 'UserId');
        const service = serviceParts(pick(record, 'serviceName', 'ServiceName'));
        return {
            rowKey: index,
            id: text(pick(record, 'id', 'Id')) || '—',
            user: text(pick(record, 'userFullName', 'UserFullName')) || (userId !== '' ? `User #${text(userId)}` : '—'),
            userId: userId !== '' ? text(userId) : '—',
            module: service.module, action: service.action,
            methodName: text(pick(record, 'methodName', 'MethodName')) || '—',
            executionTime: localTime(pick(record, 'executionTime', 'ExecutionTime')),
            executionTimeRaw: text(pick(record, 'executionTime', 'ExecutionTime')) || '—',
            clientName: text(pick(record, 'clientName', 'ClientName')) || '—',
            browserInfo: text(pick(record, 'browserInfo', 'BrowserInfo')) || '—',
            urlPath: text(pick(record, 'urlPath', 'UrlPath')) || '—',
            status: text(exceptionMessage).trim() || (exception && (typeof exception !== 'object' || Object.keys(exception).length)) ? 'Exception' : 'No exception',
            parameters: detail(pick(record, 'parameters', 'Parameters')),
            returnValue: detail(pick(record, 'returnValue', 'ReturnValue')),
            exceptionMessage: detail(exceptionMessage), exception: detail(exception),
            customData: detail(pick(record, 'customData', 'CustomData')),
            impersonatorUserId: detail(pick(record, 'impersonatorUserId', 'ImpersonatorUserId')),
            impersonatorTenantId: detail(pick(record, 'impersonatorTenantId', 'ImpersonatorTenantId'))
        };
    };
    const app = Vue.createApp({
        data() { return { isLoading: false, auditLogsList: [], startDate: today(), endDate: today(), loadedStartDate: '', loadedEndDate: '', search: '', statusFilter: 'all', page: 1, pageSize: 25, detailRow: null, detailTrigger: null, hasLoaded: false, loadError: '', requestSeq: 0, showReport: false, reportData: {}, reportPath: '/ReportTemplates/audit-logs.html', reportTitle: 'Topaz-ERP Audit Logs', viewerColor: '#0645e7' }; },
        computed: {
            filteredLogs() {
                const q = this.search.trim().toLowerCase();
                return this.auditLogsList.filter(row => {
                    if (this.statusFilter !== 'all' && row.status !== this.statusFilter) return false;
                    return !q || [row.id, row.user, row.userId, row.module, row.action, row.methodName, row.executionTime, row.clientName, row.urlPath, row.status].some(value => String(value).toLowerCase().includes(q));
                });
            },
            totalPages() { return Math.max(1, Math.ceil(this.filteredLogs.length / Number(this.pageSize))); },
            pagedLogs() { const start = (this.page - 1) * Number(this.pageSize); return this.filteredLogs.slice(start, start + Number(this.pageSize)); },
            firstRow() { return this.filteredLogs.length ? (this.page - 1) * Number(this.pageSize) + 1 : 0; },
            lastRow() { return Math.min(this.page * Number(this.pageSize), this.filteredLogs.length); }
        },
        watch: {
            startDate() { this.invalidate(); }, endDate() { this.invalidate(); },
            search() { this.page = 1; this.closeDetails(false); this.clearReport(); }, statusFilter() { this.page = 1; this.closeDetails(false); this.clearReport(); }, pageSize() { this.page = 1; this.closeDetails(false); }
        },
        methods: {
            clearReport() { const wasOpen = this.showReport; this.showReport = false; this.reportData = {}; if (wasOpen) this.$nextTick(() => this.$refs.auditPreviewButton?.focus()); },
            invalidate() { this.closeDetails(false); this.clearReport(); this.requestSeq++; this.isLoading = false; this.auditLogsList = []; this.hasLoaded = false; this.loadError = ''; this.loadedStartDate = ''; this.loadedEndDate = ''; this.page = 1; },
            toastHandler(type, message) { if (typeof Swal === 'undefined') { console.warn(message); return; } Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:5000,timerProgressBar:true}); },
            async getAuditLogs() {
                if (this.isLoading) return;
                if (!validDate(this.startDate) || !validDate(this.endDate)) { this.toastHandler('warning', 'Please select valid start and end dates.'); return; }
                if (this.startDate > this.endDate) { this.toastHandler('warning', 'Start date cannot be greater than end date.'); return; }
                const startDate = this.startDate, endDate = this.endDate;
                this.invalidate(); const seq = this.requestSeq; this.isLoading = true;
                try {
                    const response = await axios.get('/Manage/GetAuditLogs/', { params: {startDate, endDate} });
                    if (seq !== this.requestSeq || startDate !== this.startDate || endDate !== this.endDate) return;
                    const raw = response.data, error = errorInfo(raw); if (error) throw new Error(error);
                    const result = unwrap(raw); if (!Array.isArray(result)) throw new Error('Unexpected audit log response.');
                    this.auditLogsList = result.map(normalize); this.loadedStartDate = startDate; this.loadedEndDate = endDate; this.hasLoaded = true;
                } catch (error) {
                    if (seq !== this.requestSeq) return;
                    console.error('Error fetching audit logs:', error); this.loadError = error.response?.data?.error?.message || error.response?.data?.message || error.message || 'Unable to get logs.';
                    this.toastHandler('error', this.loadError);
                } finally { if (seq === this.requestSeq) this.isLoading = false; }
            },
            openDetails(row, event) {
                this.detailTrigger = event?.currentTarget || null;
                this.detailRow = row;
                this.$nextTick(() => { if (this.detailRow) this.$refs.auditDetailsClose?.focus(); });
            },
            closeDetails(restoreFocus = true) {
                const trigger = this.detailTrigger;
                this.detailRow = null; this.detailTrigger = null;
                if (restoreFocus && trigger) this.$nextTick(() => { if (trigger.isConnected) trigger.focus(); });
            },
            previousPage() { if (this.page > 1) { this.closeDetails(false); this.page--; } },
            nextPage() { if (this.page < this.totalPages) { this.closeDetails(false); this.page++; } },
            printLogs() {
                if (!this.hasLoaded || !this.filteredLogs.length || this.isLoading) { this.toastHandler('warning', 'No audit logs to print.'); return; }
                const rows = this.filteredLogs.map((row, i) => ({rowNumber:i + 1, executionTime:escapeHtml(row.executionTime), user:escapeHtml(row.user), module:escapeHtml(row.module), action:escapeHtml(row.action), methodName:escapeHtml(row.methodName), status:escapeHtml(row.status)}));
                this.reportData = {reportTitle:'Topaz-ERP Audit Logs', startDate:escapeHtml(this.loadedStartDate), endDate:escapeHtml(this.loadedEndDate), statusFilter:escapeHtml(this.statusFilter === 'all' ? 'All' : this.statusFilter), rowCount:rows.length, generatedAt:escapeHtml(new Date().toLocaleString()), rows};
                this.showReport = true;
                this.$nextTick(() => { if (this.showReport) this.$refs.auditModalClose?.focus(); });
            }
        },
        mounted() { this.getAuditLogs(); }
    });
    app.use(WSelectPlugin); app.component('PdfViewer', PdfViewer); app.mount('#app');
})();
