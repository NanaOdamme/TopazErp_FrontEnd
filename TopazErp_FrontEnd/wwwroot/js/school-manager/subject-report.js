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

    // Distinct { id, name } pairs, first-appearance order.
    const distinctOptions = (rows, idKey, nameKey) => {
        const seen = new Map();

        rows.forEach((row) => {
            const id = String(row[idKey] ?? '');

            if (!id || seen.has(id.toLowerCase())) return;

            seen.set(id.toLowerCase(), { id, name: String(row[nameKey] || id) });
        });

        return [...seen.values()];
    };

    const byName = (a, b) => a.name.localeCompare(b.name);

    const app = Vue.createApp({
        data() {
            return {
                isLoading: false,
                // Set when a filter changes while a report is still loading,
                // so the newest selection wins once the current run finishes.
                reloadPending: false,

                // ---- filters ----
                // 'all' | 'nbes' | 'core'
                subjectType: 'all',
                subjectTypeOptions: [
                    { id: 'all', name: 'All Subjects' },
                    { id: 'nbes', name: 'NBES (Best Subject)' },
                    { id: 'core', name: 'Core Subjects' },
                ],
                classId: EMPTY_GUID,
                classOptions: [],
                teacherId: EMPTY_GUID,
                teacherOptions: [],

                // ---- source lists (refreshed on every run) ----
                // AssignedSubject: class -> details[{ subjectId, subjectName }]
                assignedSubjects: [],
                // TeacherSubject: staff -> subject (per class)
                teacherSubjects: [],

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
                    subjectsReportPath: '/ReportTemplates/school/subjects.html',
                },
                endpoints: {
                    subjects: '/SchoolManager/GetSubjects',
                    assignedSubjects: '/SchoolManager/GetAssignedSubjects',
                    teacherSubjects: '/SchoolManager/GetTeacherSubjects',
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

            async fetchList(url, label) {
                try {
                    const response = await axios.get(url);

                    return this.unwrapList(response.data);
                } catch (error) {
                    console.error(`${label} loading failed:`, error);

                    this.toastHandler('error', `Unable to get ${label}.`);

                    return [];
                }
            },

            isAll(value) {
                return !value || sameId(value, EMPTY_GUID);
            },

            // The selected dropdown entry ({ id, name }) or null for "All …".
            selectedOption(options, value) {
                if (this.isAll(value)) return null;

                return options.find((item) => sameId(item.id, value)) || null;
            },

            isNbes(item) {
                return isTrue(pick(item, 'isBestSubject', 'IsBestSubject'));
            },

            // ---- normalisation ----
            normalizeSubjects(rows) {
                return rows.map((item) => ({
                    id: String(pick(item, 'id', 'Id') || ''),
                    name: String(pick(item, 'name', 'Name') ?? ''),
                    abbreviation: String(pick(item, 'abbreviation', 'Abbreviation') ?? ''),
                    isNbes: this.isNbes(item),
                }));
            },

            normalizeAssignedSubjects(rows) {
                return rows.map((item) => {
                    const details = pick(item, 'details', 'Details');

                    return {
                        academicYearId: String(pick(item, 'academicYearId', 'AcademicYearId') || ''),
                        classId: String(pick(item, 'classId', 'ClassId') || ''),
                        className: String(pick(item, 'className', 'ClassName') || ''),
                        termId: String(pick(item, 'termId', 'TermId') || ''),
                        details: (Array.isArray(details) ? details : []).map((detail) => ({
                            subjectId: String(pick(detail, 'subjectId', 'SubjectId') || ''),
                            subjectName: String(pick(detail, 'subjectName', 'SubjectName') ?? ''),
                        })),
                    };
                });
            },

            normalizeTeacherSubjects(rows) {
                return rows.map((item) => ({
                    staffId: String(pick(item, 'staffId', 'StaffId') || ''),
                    staffName: String(pick(item, 'staffName', 'StaffName') ?? ''),
                    classId: String(pick(item, 'classId', 'ClassId') || ''),
                    className: String(pick(item, 'className', 'ClassName') ?? ''),
                    subjectId: String(pick(item, 'subjectId', 'SubjectId') || ''),
                    subjectName: String(pick(item, 'subjectName', 'SubjectName') ?? ''),
                }));
            },

            // A subject matches a record by id, or by name when ids differ.
            sameSubject(subject, record) {
                return sameId(subject.id, record.subjectId) || sameText(subject.name, record.subjectName);
            },

            // ---- filters ----
            subjectAssignedToClass(subject, klass) {
                return this.assignedSubjects.some((assigned) => {
                    const inClass = sameId(assigned.classId, klass.id) || sameText(assigned.className, klass.name);

                    return inClass && assigned.details.some((detail) => this.sameSubject(subject, detail));
                });
            },

            subjectTaughtBy(subject, teacher) {
                return this.teacherSubjects.some(
                    (item) =>
                        (sameId(item.staffId, teacher.id) || sameText(item.staffName, teacher.name)) &&
                        this.sameSubject(subject, item)
                );
            },

            applyFilters(subjects) {
                const klass = this.selectedOption(this.classOptions, this.classId);
                const teacher = this.selectedOption(this.teacherOptions, this.teacherId);

                return subjects.filter((subject) => {
                    if (this.subjectType === 'nbes' && !subject.isNbes) return false;
                    if (this.subjectType === 'core' && subject.isNbes) return false;
                    if (klass && !this.subjectAssignedToClass(subject, klass)) return false;
                    if (teacher && !this.subjectTaughtBy(subject, teacher)) return false;

                    return true;
                });
            },

            // Teachers of a subject, scoped to the selected class / teacher.
            teachersForSubject(subject, klass, teacher) {
                const names = [];

                this.teacherSubjects.forEach((item) => {
                    if (!this.sameSubject(subject, item)) return;

                    if (klass && !sameId(item.classId, klass.id) && !sameText(item.className, klass.name)) return;

                    if (teacher && !sameId(item.staffId, teacher.id) && !sameText(item.staffName, teacher.name)) return;

                    if (item.staffName && !names.includes(item.staffName)) names.push(item.staffName);
                });

                return names.join(', ');
            },

            formatRows(subjects) {
                const klass = this.selectedOption(this.classOptions, this.classId);
                const teacher = this.selectedOption(this.teacherOptions, this.teacherId);

                // NBES subjects first, then core; alphabetical within each group.
                return subjects
                    .map((subject) => ({
                        ...subject,
                        subjectName: subject.name,
                        abbreviation: subject.abbreviation,
                        nbesLabel: subject.isNbes ? 'Yes' : 'No',
                        subjectTypeLabel: subject.isNbes ? 'NBES' : 'Core',
                        teachers: this.teachersForSubject(subject, klass, teacher),
                    }))
                    .sort(
                        (a, b) =>
                            Number(b.isNbes) - Number(a.isNbes) ||
                            a.subjectName.localeCompare(b.subjectName)
                    )
                    .map((item, index) => ({ ...item, rowNumber: index + 1 }));
            },

            filterLabel() {
                const type = this.subjectTypeOptions.find((item) => item.id === this.subjectType)?.name
                    || 'All Subjects';

                return [
                    type,
                    this.selectedOption(this.classOptions, this.classId)?.name || 'All Classes',
                    this.selectedOption(this.teacherOptions, this.teacherId)?.name || 'All Teachers',
                ].join(' | ');
            },

            buildReportTitle() {
                const parts = [
                    this.subjectType === 'nbes' ? 'NBES' : this.subjectType === 'core' ? 'Core' : '',
                    this.selectedOption(this.classOptions, this.classId)?.name || '',
                    this.selectedOption(this.teacherOptions, this.teacherId)?.name || '',
                ].filter(Boolean);

                return parts.length ? `Subjects - ${parts.join(' - ')}` : 'Subjects';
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
                    this.reportPath = this.reportPathConfig.subjectsReportPath;

                    const [subjectRows, assignedRows, teacherRows, headerObj, showSignature] = await Promise.all([
                        this.fetchList(this.endpoints.subjects, 'subjects'),
                        this.fetchList(this.endpoints.assignedSubjects, 'assigned subjects'),
                        this.fetchList(this.endpoints.teacherSubjects, 'teacher subjects'),
                        this.getReportHeader(),
                        this.getSchoolProfile(),
                    ]);

                    // Class and teacher dropdowns come from the assignment lists.
                    this.assignedSubjects = this.normalizeAssignedSubjects(assignedRows);
                    this.teacherSubjects = this.normalizeTeacherSubjects(teacherRows);

                    this.classOptions = [
                        { id: EMPTY_GUID, name: 'All Classes' },
                        ...distinctOptions(this.assignedSubjects, 'classId', 'className').sort(byName),
                    ];

                    this.teacherOptions = [
                        { id: EMPTY_GUID, name: 'All Teachers' },
                        ...distinctOptions(this.teacherSubjects, 'staffId', 'staffName').sort(byName),
                    ];

                    const subjects = this.normalizeSubjects(subjectRows);
                    const reportDetails = this.applyFilters(subjects);

                    if (!reportDetails.length) {
                        this.reportData = [];
                        this.showReport = false;
                        this.toastHandler('warning', `No subjects found for "${this.filterLabel()}".`);
                        return;
                    }

                    const formattedRows = this.formatRows(reportDetails);

                    const nbesCount = formattedRows.filter((item) => item.isNbes).length;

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
                        rowCount: formattedRows.length,
                        nbesCount,
                        coreCount: formattedRows.length - nbesCount,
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
            subjectType() {
                this.getReportData();
            },

            classId() {
                this.getReportData();
            },

            teacherId() {
                this.getReportData();
            },
        },

        async mounted() {
            await this.getReportData();
        },
    });

    app.use(WSelectPlugin);
    app.component('PdfViewer', PdfViewer);
    app.mount('#app');
})();
