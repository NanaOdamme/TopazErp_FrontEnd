(() => {
    'use strict';

    const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';

    // Number of columns in the excursion table — the group header spans all of them.
    const EXCURSION_COLUMNS = 5;
    const HIDDEN = 'display:none';

    const pad = (value) => String(value).padStart(2, '0');

    const MONTHS = {
        jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
        jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
    };

    const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

    // Dates still sitting at DateTime.MinValue (0001-01-01) mean "not set".
    const safeDate = (value) => {
        const iso = isoDate(value);

        if (!iso || Number(iso.slice(0, 4)) < 1900) return '';

        return iso;
    };

    // "2026-03-12" -> "12-Mar-2026"
    const displayDate = (value) => {
        const iso = safeDate(value);

        if (!iso) return '';

        const [year, month, day] = iso.split('-');

        return `${day}-${MONTH_NAMES[Number(month) - 1]}-${year}`;
    };

    // .NET TimeSpan arrives as "hh:mm:ss", "d.hh:mm:ss" or "hh:mm".
    // Returns minutes since midnight, or null when unparseable.
    const parseSpan = (value) => {
        const match = /^(?:(\d+)\.)?(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/.exec(
            String(value ?? '').trim()
        );

        if (!match) return null;

        const days = Number(match[1] || 0);
        const hours = Number(match[2]);
        const minutes = Number(match[3]);

        return (days * 24 + hours) * 60 + minutes;
    };

    // "08:30:00" -> "8:30 AM"
    const formatTime = (value) => {
        if (value === null || value === undefined || value === '') return '';

        const total = parseSpan(value);

        if (total === null) return String(value);

        const hours = Math.floor(total / 60) % 24;
        const minutes = total % 60;
        const suffix = hours >= 12 ? 'PM' : 'AM';
        const h12 = hours % 12 === 0 ? 12 : hours % 12;

        return `${h12}:${pad(minutes)} ${suffix}`;
    };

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
                    excursionReportPath: '/ReportTemplates/school/excursions.html',
                },
                endpoints: {
                    excursions: '/SchoolManager/GetExcursions',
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

                return parts.length ? `Excursions - ${parts.join(' - ')}` : 'Excursions';
            },

            // A selected dropdown entry matches a record by id, or by name when
            // the lookup list uses a different id shape (e.g. terms.json).
            matchesOption(record, selected, idKey, nameKey) {
                if (!selected) return true;

                if (sameId(record[idKey], selected.id)) return true;

                return sameText(record[nameKey], selected.name);
            },

            // Excursion records -> plain camelCase objects with normalised participants.
            normalizeExcursions(raw) {
                return this.unwrapList(raw).map((item) => {
                    const students = pick(item, 'students', 'Students');
                    const teachers = pick(item, 'teachers', 'Teachers');

                    return {
                        id: String(pick(item, 'id', 'Id') || ''),
                        departureDate: safeDate(pick(item, 'departureDate', 'DepartureDate')),
                        departureTime: String(pick(item, 'departureTime', 'DepartureTime') ?? ''),
                        returnDate: safeDate(pick(item, 'returnDate', 'ReturnDate')),
                        returnTime: String(pick(item, 'returnTime', 'ReturnTime') ?? ''),
                        point: String(pick(item, 'point', 'Point') ?? ''),
                        destination: String(pick(item, 'destination', 'Destination') ?? ''),
                        classId: String(pick(item, 'classId', 'ClassId') || ''),
                        className: String(pick(item, 'className', 'ClassName') ?? ''),
                        academicYearId: String(pick(item, 'academicYearId', 'AcademicYearId') || ''),
                        academicYearName: String(pick(item, 'academicYearName', 'AcademicYearName') ?? ''),
                        termId: String(pick(item, 'termId', 'TermId') || ''),
                        termName: String(pick(item, 'termName', 'TermName') ?? ''),
                        students: (Array.isArray(students) ? students : []).map((student) => ({
                            studentId: String(pick(student, 'studentId', 'StudentId') || ''),
                            studentIdentifier: String(pick(student, 'studentIdentifier', 'StudentIdentifier') ?? ''),
                            studentName: String(pick(student, 'studentName', 'StudentName') ?? ''),
                            isPresent: isTrue(pick(student, 'isPresent', 'IsPresent')),
                        })),
                        teachers: (Array.isArray(teachers) ? teachers : []).map((teacher) => ({
                            teacherId: String(pick(teacher, 'teacherId', 'TeacherId') || ''),
                            teacherName: String(pick(teacher, 'teacherName', 'TeacherName') ?? ''),
                        })),
                    };
                });
            },

            applyFilter(excursions) {
                const year = this.selectedOption(this.academicYearOptions, this.academicYearId);
                const term = this.selectedOption(this.termOptions, this.termId);

                return excursions.filter((item) =>
                    this.matchesOption(item, year, 'academicYearId', 'academicYearName') &&
                    this.matchesOption(item, term, 'termId', 'termName')
                );
            },

            // Grouped layout: a group header row per excursion (one cell that
            // spans the whole table) followed by one row per participant.
            formatRows(excursions) {
                const rows = [];

                excursions
                    // Chronological, then destination.
                    .slice()
                    .sort(
                        (a, b) =>
                            a.departureDate.localeCompare(b.departureDate) ||
                            a.destination.localeCompare(b.destination)
                    )
                    .forEach((item, index) => {
                        const presentCount = item.students.filter((student) => student.isPresent).length;
                        const teacherNames = item.teachers.map((teacher) => teacher.teacherName).filter(Boolean);

                        const when = (date, time) =>
                            [displayDate(date), formatTime(time)].filter(Boolean).join(' ') || '-';

                        const groupHeader = [
                            `${index + 1}. ${item.destination || 'Excursion'}${item.className ? ` - ${item.className}` : ''}`,
                            [
                                `Departure: ${when(item.departureDate, item.departureTime)}`,
                                `Return: ${when(item.returnDate, item.returnTime)}`,
                                item.point ? `Point: ${item.point}` : '',
                            ]
                                .filter(Boolean)
                                .join('   |   '),
                            [
                                teacherNames.length ? `Teachers: ${teacherNames.join(', ')}` : '',
                                `Students: ${item.students.length} (Present: ${presentCount})`,
                            ]
                                .filter(Boolean)
                                .join('   |   '),
                        ].join('\n');

                        rows.push({
                            kind: 'excursion',
                            rowStyle: 'background:#e5e7eb;font-weight:700;',
                            span: String(EXCURSION_COLUMNS),
                            headerStyle: '',
                            hide: HIDDEN,
                            groupHeader,
                            rowNumber: '',
                            studentIdentifier: '',
                            studentName: '',
                            type: '',
                            present: '',
                        });

                        let number = 0;

                        item.students.forEach((student) => {
                            number += 1;

                            rows.push({
                                kind: 'student',
                                rowStyle: '',
                                span: '1',
                                headerStyle: HIDDEN,
                                hide: '',
                                groupHeader: '',
                                rowNumber: `${number}.`,
                                studentIdentifier: student.studentIdentifier,
                                studentName: student.studentName,
                                type: 'Student',
                                present: student.isPresent ? 'Yes' : 'No',
                            });
                        });

                        item.teachers.forEach((teacher) => {
                            number += 1;

                            rows.push({
                                kind: 'teacher',
                                rowStyle: '',
                                span: '1',
                                headerStyle: HIDDEN,
                                hide: '',
                                groupHeader: '',
                                rowNumber: `${number}.`,
                                studentIdentifier: '',
                                studentName: teacher.teacherName,
                                type: 'Teacher',
                                present: '',
                            });
                        });
                    });

                return rows;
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
                    this.reportPath = this.reportPathConfig.excursionReportPath;

                    const [listResponse, headerObj, showSignature] = await Promise.all([
                        axios.get(this.endpoints.excursions),
                        this.getReportHeader(),
                        this.getSchoolProfile(),
                    ]);

                    const scoped = this.applyFilter(this.normalizeExcursions(listResponse.data));

                    if (!scoped.length) {
                        this.reportData = [];
                        this.showReport = false;
                        this.toastHandler('warning', `No excursions found for "${this.filterLabel()}".`);
                        return;
                    }

                    const rows = this.formatRows(scoped);

                    const studentCount = scoped.reduce((total, item) => total + item.students.length, 0);
                    const presentCount = scoped.reduce(
                        (total, item) => total + item.students.filter((student) => student.isPresent).length,
                        0
                    );
                    const teacherCount = scoped.reduce((total, item) => total + item.teachers.length, 0);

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
                        academicYearName: scoped[0].academicYearName,
                        termName: scoped[0].termName,
                        excursionCount: scoped.length,
                        studentCount,
                        presentCount,
                        teacherCount,
                        rowCount: studentCount + teacherCount,
                    };

                    this.reportData = [headerItem, ...rows];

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
