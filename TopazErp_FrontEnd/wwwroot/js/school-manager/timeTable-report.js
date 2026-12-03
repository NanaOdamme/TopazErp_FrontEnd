(() => {
    'use strict';

    const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';

    const DAY_COLUMNS = 7;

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

    // Weekday order (Monday first); anything unrecognised sorts last.
    const DAY_ORDER = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7 };

    const dayOrder = (day) =>
        DAY_ORDER[String(day ?? '').trim().slice(0, 3).toLowerCase()] ?? 8;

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

    // Any lookup list ([{ id, name }] in various shapes) -> [{ id, name }].
    const toOptions = (rows, idKeys, nameKeys) =>
        rows
            .map((row) => ({
                id: String(pick(row, ...idKeys) ?? ''),
                name: String(pick(row, ...nameKeys) ?? '').trim(),
            }))
            .filter((item) => item.id && item.name);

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
                classId: EMPTY_GUID,
                classOptions: [],
                subjectId: EMPTY_GUID,
                subjectOptions: [],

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
                    timeTableReportPath: '/ReportTemplates/school/timeTable.html',
                },
                endpoints: {
                    timeTables: '/SchoolManager/GetTimeTables',
                    academicYears: '/SchoolManager/GetAcademicYears',
                    terms: '/jsonDataSample/terms.json',
                    levelClasses: '/SchoolManager/GetLevelClasses',
                    subjects: '/SchoolManager/GetSubjects',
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

            isAll(value) {
                return !value || sameId(value, EMPTY_GUID);
            },

            // The selected dropdown entry ({ id, name }) or null for "All …".
            selectedOption(options, value) {
                if (this.isAll(value)) return null;

                return options.find((item) => sameId(item.id, value)) || null;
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

                const [years, terms, classes, subjects] = await Promise.all([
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
                    this.getList(
                        this.endpoints.levelClasses,
                        ['id', 'classId'],
                        ['name', 'className'],
                        'classes'
                    ),
                    this.getList(
                        this.endpoints.subjects,
                        ['id', 'subjectId'],
                        ['name', 'subjectName'],
                        'subjects'
                    ),
                ]);

                this.academicYearOptions = [{ id: EMPTY_GUID, name: 'All Academic Years' }, ...years];
                this.termOptions = [{ id: EMPTY_GUID, name: 'All Terms' }, ...terms];
                this.classOptions = [{ id: EMPTY_GUID, name: 'All Classes' }, ...classes];
                this.subjectOptions = [{ id: EMPTY_GUID, name: 'All Subjects' }, ...subjects];
            },

            filterLabel() {
                return [
                    this.selectedOption(this.academicYearOptions, this.academicYearId)?.name || 'All Academic Years',
                    this.selectedOption(this.termOptions, this.termId)?.name || 'All Terms',
                    this.selectedOption(this.classOptions, this.classId)?.name || 'All Classes',
                    this.selectedOption(this.subjectOptions, this.subjectId)?.name || 'All Subjects',
                ].join(' | ');
            },

            buildReportTitle() {
                const className = this.selectedOption(this.classOptions, this.classId)?.name;
                const subjectName = this.selectedOption(this.subjectOptions, this.subjectId)?.name;

                const parts = [className, subjectName].filter(Boolean);

                return parts.length ? `Time Table - ${parts.join(' / ')}` : 'Time Table';
            },

            // A selected dropdown entry matches a record by id, or by name when
            // the lookup list uses a different id shape (e.g. terms.json).
            matchesOption(record, selected, idKey, nameKey) {
                if (!selected) return true;

                if (sameId(record[idKey], selected.id)) return true;

                return String(record[nameKey] ?? '').trim().toLowerCase() === selected.name.toLowerCase();
            },

            // TimeTable records -> plain camelCase objects with normalised details.
            normalizeTimeTables(raw) {
                return this.unwrapList(raw).map((item) => {
                    const details = pick(item, 'details', 'Details');

                    return {
                        academicYearId: String(pick(item, 'academicYearId', 'AcademicYearId') || ''),
                        academicYearName: String(pick(item, 'academicYearName', 'AcademicYearName') || ''),
                        termId: String(pick(item, 'termId', 'TermId') || ''),
                        termName: String(pick(item, 'termName', 'TermName') || ''),
                        classId: String(pick(item, 'classId', 'ClassId') || ''),
                        className: String(pick(item, 'className', 'ClassName') || ''),
                        day: String(pick(item, 'day', 'Day') || ''),
                        details: (Array.isArray(details) ? details : []).map((detail) => ({
                            subjectId: String(pick(detail, 'subjectId', 'SubjectId') || ''),
                            subjectName: String(pick(detail, 'subjectName', 'SubjectName') ?? ''),
                            teacherName: String(pick(detail, 'teacherName', 'TeacherName') ?? ''),
                            startTime: String(pick(detail, 'startTime', 'StartTime') ?? ''),
                            endTime: String(pick(detail, 'endTime', 'EndTime') ?? ''),
                        })),
                    };
                });
            },

            applyFilter(timetables) {
                const year = this.selectedOption(this.academicYearOptions, this.academicYearId);
                const term = this.selectedOption(this.termOptions, this.termId);
                const klass = this.selectedOption(this.classOptions, this.classId);
                const subject = this.selectedOption(this.subjectOptions, this.subjectId);

                return timetables
                    .filter((item) =>
                        this.matchesOption(item, year, 'academicYearId', 'academicYearName') &&
                        this.matchesOption(item, term, 'termId', 'termName') &&
                        this.matchesOption(item, klass, 'classId', 'className')
                    )
                    // Subject filtering happens at period level.
                    .map((item) => {
                        if (!subject) return item;

                        return {
                            ...item,
                            details: item.details.filter(
                                (detail) =>
                                    sameId(detail.subjectId, subject.id) ||
                                    detail.subjectName.trim().toLowerCase() === subject.name.toLowerCase()
                            ),
                        };
                    })
                    .filter((item) => item.details.length > 0);
            },

            // Grid layout: one row per time slot, one column per day.
            // Multiple classes get a shaded section row each.
            buildGrid(timetables) {
                const days = [...new Set(timetables.map((item) => item.day).filter(Boolean))]
                    .sort((a, b) => dayOrder(a) - dayOrder(b))
                    .slice(0, DAY_COLUMNS);

                const classes = distinctOptions(timetables, 'classId', 'className')
                    .sort((a, b) => a.name.localeCompare(b.name));

                // Column slots that have no day collapse (display:none).
                const dayStyle = (index) => (index < days.length ? '' : 'display:none');

                const dayColumns = {};

                for (let index = 0; index < DAY_COLUMNS; index += 1) {
                    dayColumns[`day${index + 1}Name`] = days[index] || '';
                    dayColumns[`day${index + 1}Style`] = dayStyle(index);
                }

                const rows = [];

                classes.forEach((klass) => {
                    const classTimetables = timetables.filter((item) => sameId(item.classId, klass.id));

                    // Section row — only when the report covers more than one class.
                    if (classes.length > 1) {
                        rows.push({
                            kind: 'class',
                            rowStyle: 'background:#e5e7eb;font-weight:700;',
                            timeSlot: klass.name,
                            ...this.emptyDayCells(dayStyle),
                        });
                    }

                    // Union of this class's time slots, earliest first.
                    const slots = new Map();

                    classTimetables.forEach((item) => {
                        item.details.forEach((detail) => {
                            const key = `${detail.startTime}|${detail.endTime}`;

                            if (!slots.has(key)) {
                                slots.set(key, {
                                    key,
                                    startMinutes: parseSpan(detail.startTime) ?? 0,
                                    startTime: detail.startTime,
                                    endTime: detail.endTime,
                                });
                            }
                        });
                    });

                    [...slots.values()]
                        .sort((a, b) => a.startMinutes - b.startMinutes)
                        .forEach((slot) => {
                            const cells = days.map((day) => {
                                const entries = [];

                                classTimetables
                                    .filter((item) => item.day === day)
                                    .forEach((item) => {
                                        item.details
                                            .filter((detail) => `${detail.startTime}|${detail.endTime}` === slot.key)
                                            .forEach((detail) => {
                                                entries.push(`${detail.subjectName}\n${detail.teacherName}`);
                                            });
                                    });

                                return entries.join('\n');
                            });

                            const row = {
                                kind: 'period',
                                rowStyle: '',
                                timeSlot: `${formatTime(slot.startTime)}\n– ${formatTime(slot.endTime)}`,
                                ...this.emptyDayCells(dayStyle),
                            };

                            cells.forEach((text, index) => {
                                row[`day${index + 1}`] = text;
                            });

                            rows.push(row);
                        });
                });

                return { days, classes, dayColumns, rows };
            },

            emptyDayCells(dayStyle) {
                const cells = {};

                for (let index = 0; index < DAY_COLUMNS; index += 1) {
                    cells[`day${index + 1}`] = '';
                    cells[`day${index + 1}Style`] = dayStyle(index);
                }

                return cells;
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
                    this.reportPath = this.reportPathConfig.timeTableReportPath;

                    const [listResponse, headerObj, showSignature] = await Promise.all([
                        axios.get(this.endpoints.timeTables),
                        this.getReportHeader(),
                        this.getSchoolProfile(),
                    ]);

                    const scoped = this.applyFilter(this.normalizeTimeTables(listResponse.data));

                    const grid = this.buildGrid(scoped);

                    if (!grid.rows.length) {
                        this.reportData = [];
                        this.showReport = false;
                        this.toastHandler('warning', `No periods found for "${this.filterLabel()}".`);
                        return;
                    }

                    const periods = scoped.reduce((total, item) => total + item.details.length, 0);

                    const subjectCount = new Set(
                        scoped.flatMap((item) => item.details.map((detail) => detail.subjectName.toLowerCase()))
                    ).size;

                    const first = scoped[0];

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
                        academicYearName: first.academicYearName,
                        termName: first.termName,
                        classCount: grid.classes.length,
                        dayCount: grid.days.length,
                        subjectCount,
                        rowCount: periods,
                        // Day column headers for the grid.
                        ...grid.dayColumns,
                    };

                    this.reportData = [headerItem, ...grid.rows];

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

            classId() {
                this.getReportData();
            },

            subjectId() {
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
