(() => {
    'use strict';

    const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';

    const pad = (value) => String(value).padStart(2, '0');

    const MONTHS = {
        jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
        jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
    };

    // Convert dates to YYYY-MM-DD without Moment.
    const isoDate = (date) => {
        if (date === null || date === undefined || date === '') return '';

        if (typeof date === 'string') {
            const raw = date.trim();

            if (!raw) return '';

            if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
                return raw.slice(0, 10);
            }

            // Handle .NET JSON dates.
            const ms = /\/Date\((-?\d+)\)\//.exec(raw);

            if (ms) {
                const d = new Date(Number(ms[1]));

                return Number.isNaN(d.getTime())
                    ? ''
                    : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
            }

            // Handle dd-MMM-yyyy (e.g. "12-Nov-2026").
            const dMonY = /^(\d{1,2})[/-]([A-Za-z]{3})[/-](\d{4})$/.exec(raw);

            if (dMonY) {
                const month = MONTHS[dMonY[2].toLowerCase()];
                if (month) return `${dMonY[3]}-${month}-${pad(dMonY[1])}`;
            }

            // Handle DD/MM/YYYY or DD-MM-YYYY.
            const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/.exec(raw);

            if (dmy) {
                return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`;
            }

            // Handle YYYY/MM/DD.
            const ymd = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/.exec(raw);

            if (ymd) {
                return `${ymd[1]}-${pad(ymd[2])}-${pad(ymd[3])}`;
            }
        }

        const d = date instanceof Date ? date : new Date(date);

        if (Number.isNaN(d.getTime())) return '';

        const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);

        return local.toISOString().slice(0, 10);
    };

    const today = isoDate(new Date());

    const TRANSPARENT_PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

    const toLogoDataUri = (logo) => {
        if (!logo || typeof logo !== 'string') return TRANSPARENT_PIXEL;

        const trimmed = logo.trim();

        if (!trimmed) return TRANSPARENT_PIXEL;

        if (trimmed.startsWith('data:')) return trimmed;

        return `data:image/jpeg;base64,${trimmed}`;
    };

    // First defined value among the given keys — tolerates camelCase and
    // PascalCase JSON serialisation.
    const pick = (obj, ...keys) => {
        for (const key of keys) {
            if (obj && obj[key] !== undefined && obj[key] !== null) return obj[key];
        }
        return '';
    };

    const isTrue = (value) =>
        value === true || value === 1 || String(value ?? '').trim().toLowerCase() === 'true';

    const sameId = (a, b) =>
        String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

    const sameText = (a, b) =>
        String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

    // Any lookup list ([{ id, name }] in various shapes) -> [{ id, name }].
    const toOptions = (rows, idKeys, nameKeys) =>
        rows
            .map((row) => ({
                id: String(pick(row, ...idKeys) ?? ''),
                name: String(pick(row, ...nameKeys) ?? '').trim(),
            }))
            .filter((item) => item.id && item.name);

    const app = Vue.createApp({
        data() {
            return {
                isLoading: false,
                // Set when a filter changes while a report is still loading,
                // so the newest selection wins once the current run finishes.
                reloadPending: false,

                // ---- filters ----
                academicYearId: EMPTY_GUID,
                academicYearOptions: [],
                termId: EMPTY_GUID,
                termOptions: [],

                // ---- report ----
                reportData: [],
                reportTitle: '',
                viewerColor: '#0645e7',
                showReport: false,
                // SmReportHeader returned by /SchoolManager/GetReportHeader.
                reportHeader: {},
                // School profile returned by /SchoolManager/GetSchoolProfile.
                schoolProfile: {},
                showSignature: false,
                reportPath: '',
                reportPathConfig: {
                    prizeAwardReportPath: '/ReportTemplates/school/prizeAwards.html',
                },
                endpoints: {
                    prizeAwards: '/SchoolManager/GetPrizeAwards',
                    academicYears: '/SchoolManager/GetAcademicYears',
                    terms: '/jsonDataSample/terms.json',
                    reportHeader: '/SchoolManager/GetReportHeader',
                    schoolProfile: '/SchoolManager/GetSchoolProfile',
                },
            };
        },

        methods: {
            unwrapList(raw) {
                if (!raw) return [];

                if (Array.isArray(raw)) return raw;

                if (raw.result !== undefined) {
                    return this.unwrapList(raw.result);
                }

                if (Array.isArray(raw.result?.items)) return raw.result.items;
                if (Array.isArray(raw.items)) return raw.items;
                if (Array.isArray(raw.data)) return raw.data;

                const firstArray = Object.values(raw).find(
                    (value) => Array.isArray(value)
                );

                return firstArray || [];
            },

            // Single-object payloads may arrive as { result: {...} }, { data: {...} }
            // or the object itself.
            unwrapObject(raw) {
                if (!raw) return {};

                if (Array.isArray(raw)) return raw[0] || {};

                if (raw.result !== undefined) return this.unwrapObject(raw.result);

                if (raw.data !== undefined) return this.unwrapObject(raw.data);

                return raw;
            },

            async getList(url, idKeys, nameKeys, label) {
                try {
                    const response = await axios.get(url);

                    return toOptions(this.unwrapList(response.data), idKeys, nameKeys);
                } catch (error) {
                    console.error(`${label} loading failed:`, error);

                    this.toastHandler('error', `Unable to get ${label}.`);

                    return [];
                }
            },

            async getFilterOptions() {
                // terms.json is static — bust the browser cache.
                const termsUrl = `${this.endpoints.terms}?v=${new Date().getTime()}`;

                const [years, terms] = await Promise.all([
                    this.getList(
                        this.endpoints.academicYears,
                        ['id', 'academicYearId'],
                        ['name', 'academicYearName', 'yearName', 'title'],
                        'academic years'
                    ),
                    this.getList(
                        termsUrl,
                        ['id', 'termId', 'value'],
                        ['name', 'termName', 'text', 'label'],
                        'terms'
                    ),
                ]);

                this.academicYearOptions = [{ id: EMPTY_GUID, name: 'All Academic Years' }, ...years];
                this.termOptions = [{ id: EMPTY_GUID, name: 'All Terms' }, ...terms];
            },

            isAll(value) {
                return !value || sameId(value, EMPTY_GUID);
            },

            // The selected dropdown entry ({ id, name }) or null for "All …".
            selectedOption(options, value) {
                if (this.isAll(value)) return null;

                return options.find((item) => sameId(item.id, value)) || null;
            },

            filterLabel() {
                return [
                    this.selectedOption(this.academicYearOptions, this.academicYearId)?.name || 'All Academic Years',
                    this.selectedOption(this.termOptions, this.termId)?.name || 'All Terms',
                ].join(' | ');
            },

            buildReportTitle() {
                const parts = [
                    this.selectedOption(this.academicYearOptions, this.academicYearId)?.name,
                    this.selectedOption(this.termOptions, this.termId)?.name,
                ].filter(Boolean);

                return parts.length ? `Prize & Awards - ${parts.join(' - ')}` : 'Prize & Awards';
            },

            // A selected dropdown entry matches a record by id, or by name when
            // the lookup list uses a different id shape (e.g. terms.json).
            matchesOption(record, selected, idKey, nameKey) {
                if (!selected) return true;

                if (sameId(record[idKey], selected.id)) return true;

                return sameText(record[nameKey], selected.name);
            },

            // PrizeAwarded records -> plain camelCase objects with normalised details.
            normalizePrizeAwards(raw) {
                return this.unwrapList(raw).map((item) => {
                    const details = pick(item, 'details', 'Details');

                    return {
                        id: String(pick(item, 'id', 'Id') || ''),
                        academicYearId: String(pick(item, 'academicYearId', 'AcademicYearId') || ''),
                        academicYearName: String(pick(item, 'academicYearName', 'AcademicYearName') ?? ''),
                        termId: String(pick(item, 'termId', 'TermId') || ''),
                        termName: String(pick(item, 'termName', 'TermName') ?? ''),
                        levelId: String(pick(item, 'levelId', 'LevelId') || ''),
                        levelName: String(pick(item, 'levelName', 'LevelName') ?? ''),
                        details: (Array.isArray(details) ? details : []).map((detail) => ({
                            awardId: String(pick(detail, 'awardId', 'AwardId') || ''),
                            awardName: String(pick(detail, 'awardName', 'AwardName') ?? ''),
                            prizeId: String(pick(detail, 'prizeId', 'PrizeId') || ''),
                            prizeName: String(pick(detail, 'prizeName', 'PrizeName') ?? ''),
                            studentId: String(pick(detail, 'studentId', 'StudentId') || ''),
                            studentName: String(pick(detail, 'studentName', 'StudentName') ?? ''),
                        })),
                    };
                });
            },

            applyFilter(prizeAwards) {
                const year = this.selectedOption(this.academicYearOptions, this.academicYearId);
                const term = this.selectedOption(this.termOptions, this.termId);

                return prizeAwards.filter((item) =>
                    this.matchesOption(item, year, 'academicYearId', 'academicYearName') &&
                    this.matchesOption(item, term, 'termId', 'termName')
                );
            },

            // One row per awarded prize. Server order is kept (levels and
            // positions are usually already in a meaningful order).
            formatRows(prizeAwards) {
                const rows = [];

                prizeAwards.forEach((item) => {
                    item.details.forEach((detail) => {
                        rows.push({
                            academicYearName: item.academicYearName,
                            termName: item.termName,
                            levelName: item.levelName,
                            awardName: detail.awardName,
                            prizeName: detail.prizeName,
                            studentName: detail.studentName,
                        });
                    });
                });

                return rows.map((row, index) => ({ ...row, rowNumber: index + 1 }));
            },

            async getSchoolProfile() {
                try {
                    const response = await axios.get(this.endpoints.schoolProfile);

                    const profile = this.unwrapObject(response.data);

                    this.schoolProfile = profile;
                    this.showSignature = isTrue(pick(profile, 'showSignature', 'ShowSignature'));
                } catch (error) {
                    console.error('School profile loading failed:', error);

                    this.schoolProfile = {};
                    this.showSignature = false;
                }

                return this.showSignature;
            },

            async getReportHeader() {
                this.reportTitle = this.buildReportTitle();

                const url = `${this.endpoints.reportHeader}?title=${encodeURIComponent(this.reportTitle)}`;
                const response = await axios.get(url);

                // SmReportHeader: schoolName, phoneNo, address, email,
                // companyLogo, signature, title, currencyName
                this.reportHeader = this.unwrapObject(response.data);
                return this.reportHeader;
            },

            async getReportData() {
                if (this.isLoading) {
                    // Remember that the selection changed mid-flight.
                    this.reloadPending = true;
                    return;
                }

                this.isLoading = true;

                try {
                    this.reportPath = this.reportPathConfig.prizeAwardReportPath;

                    const [listResponse, headerObj, showSignature] = await Promise.all([
                        axios.get(this.endpoints.prizeAwards),
                        this.getReportHeader(),
                        this.getSchoolProfile(),
                    ]);

                    const scoped = this.applyFilter(this.normalizePrizeAwards(listResponse.data));
                    const formattedRows = this.formatRows(scoped);

                    if (!formattedRows.length) {
                        this.reportData = [];
                        this.showReport = false;
                        this.toastHandler('warning', `No prizes found for "${this.filterLabel()}".`);
                        return;
                    }

                    const countDistinct = (key) =>
                        new Set(formattedRows.map((row) => String(row[key] ?? '').toLowerCase())).size;

                    // Signature: only when ShowSignature is on in the school profile
                    // AND the report header actually carries one. When hidden the
                    // block collapses (transparent pixel, zero height, no line).
                    const signature = pick(headerObj, 'signature', 'Signature');
                    const signatureVisible = Boolean(showSignature && signature);

                    const headerItem = {
                        ...headerObj,
                        companyLogo: toLogoDataUri(pick(headerObj, 'companyLogo', 'CompanyLogo')),
                        schoolName: pick(headerObj, 'schoolName', 'SchoolName'),
                        phoneNo: pick(headerObj, 'phoneNo', 'PhoneNo'),
                        address: pick(headerObj, 'address', 'Address'),
                        email: pick(headerObj, 'email', 'Email'),
                        signature: signatureVisible ? toLogoDataUri(signature) : TRANSPARENT_PIXEL,
                        signatureHeight: signatureVisible ? 64 : 0,
                        signatureCaption: signatureVisible ? 'Authorised Signature' : '',
                        signatureLine: signatureVisible ? '1px solid #1f1f1f' : 'none',
                        signatureMargin: signatureVisible ? 40 : 0,
                        CurrentDate: today,
                        reportTitle: pick(headerObj, 'title', 'Title') || this.reportTitle,
                        filterLabel: this.filterLabel(),
                        academicYearName: formattedRows[0].academicYearName,
                        termName: formattedRows[0].termName,
                        levelCount: countDistinct('levelName'),
                        awardCount: countDistinct('awardName'),
                        rowCount: formattedRows.length,
                    };

                    this.reportData = [headerItem, ...formattedRows];

                    // Show the report in the PdfViewer.
                    this.showReport = this.reportData.length > 1;

                    if (!this.showReport) {
                        this.toastHandler('warning', 'No data found.');
                    }
                } catch (error) {
                    console.error('Report loading failed:', error);

                    this.reportData = [];
                    this.showReport = false;

                    this.toastHandler(
                        'error',
                        error.response?.data?.message || 'Unable to get report data.'
                    );
                } finally {
                    this.isLoading = false;

                    // A filter changed while we were loading — run again with the
                    // latest selection.
                    if (this.reloadPending) {
                        this.reloadPending = false;
                        this.getReportData();
                    }
                }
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
                    timerProgressBar: true,
                });
            },
        },

        watch: {
            academicYearId() {
                this.getReportData();
            },

            termId() {
                this.getReportData();
            },
        },

        async mounted() {
            await this.getFilterOptions();
            await this.getReportData();
        },
    });

    app.use(WSelectPlugin);
    app.component('PdfViewer', PdfViewer);
    app.mount('#app');
})();
