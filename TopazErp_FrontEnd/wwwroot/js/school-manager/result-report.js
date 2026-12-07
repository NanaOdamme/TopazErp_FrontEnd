(() => {
    'use strict';

    const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';

    // Same six assessment types (and order) as the results entry page.
    const ASSESSMENT_TYPES = [
        { id: 'ClassAssignment', name: 'Class Assignment', key: 'classAssignment' },
        { id: 'ClassTest', name: 'Class Test', key: 'classTest' },
        { id: 'HomeWork', name: 'Home Work', key: 'homeWork' },
        { id: 'Project', name: 'Project', key: 'project' },
        { id: 'MidTerm', name: 'Mid Term', key: 'midTerm' },
        { id: 'Exam', name: 'Exam', key: 'exam' }
    ];

    const REPORT_TYPES = [
        { id: 'marksheet', name: 'Mark Sheet (by assessment)', path: 'marksheetPath' },
        { id: 'summary', name: 'Student Summary (by assessment type)', path: 'summaryPath' },
        { id: 'register', name: 'Assessment Register', path: 'registerPath' }
    ];

    const SECTION_STYLE = 'background:#e5e7eb;font-weight:700;';

    // Used only when no ClassLevelPercentage is configured for the class's level.
    const DEFAULT_WEIGHTING = { levelName: '', classPercentage: 50, examPercentage: 50, isDefault: true };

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

    const lower = (value) => String(value ?? '').trim().toLowerCase();

    // Any lookup list ([{ id, name }] in various shapes) -> [{ id, name }].
    const toOptions = (rows, idKeys, nameKeys, sortByName = false) => {
        const options = rows
            .map((row) => ({
                id: String(pick(row, ...idKeys) ?? ''),
                name: String(pick(row, ...nameKeys) ?? '').trim(),
            }))
            .filter((item) => item.id && item.name);

        return sortByName ? options.sort((a, b) => a.name.localeCompare(b.name)) : options;
    };

    const typeName = (type) => {
        const found = ASSESSMENT_TYPES.find((item) => lower(item.id) === lower(type));

        return found ? found.name : String(type ?? '');
    };

    const typeOrder = (type) => {
        const index = ASSESSMENT_TYPES.findIndex((item) => lower(item.id) === lower(type));

        return index === -1 ? ASSESSMENT_TYPES.length : index;
    };

    const isKnownType = (type) => ASSESSMENT_TYPES.some((item) => lower(item.id) === lower(type));

    // Marks -> percentage. isPercentage means the stored mark already is one;
    // otherwise it is a raw mark out of the assessment's overallMark.
    const toPercent = (assessment, marks) => {
        const value = Number(marks);

        if (!Number.isFinite(value)) return null;

        if (assessment.isPercentage) return value;

        const overall = Number(assessment.overallMark) || 0;

        if (!overall) return null;

        return (value / overall) * 100;
    };

    const formatPercent = (pct) =>
        pct === null || pct === undefined || !Number.isFinite(pct) ? '' : `${Math.round(pct)}%`;

    const formatNumber = (value) => {
        const num = Number(value);

        if (!Number.isFinite(num)) return '';

        return String(Math.round(num * 100) / 100);
    };

    const average = (values) =>
        values.length ? values.reduce((total, value) => total + value, 0) / values.length : null;

    const finite = (value) => value !== null && value !== undefined && Number.isFinite(value);

    const app = Vue.createApp({
        data() {
            return {
                isLoading: false,
                // Set when a filter changes while a report is still loading,
                // so the newest selection wins once the current run finishes.
                reloadPending: false,

                // ---- report type ----
                reportType: 'marksheet',
                reportTypeOptions: REPORT_TYPES,

                // ---- filters ----
                // '' = all assessment types
                assessmentType: '',
                assessmentTypeOptions: [{ id: '', name: 'All Assessment Types' }, ...ASSESSMENT_TYPES],
                academicYearId: EMPTY_GUID,
                academicYearOptions: [],
                termId: EMPTY_GUID,
                termOptions: [],
                classId: EMPTY_GUID,
                // [{ id, name, levelId, levelName }] — levelId drives the
                // class / exam percentage weighting.
                classOptions: [],
                subjectId: EMPTY_GUID,
                allSubjects: [],
                // [{ classId, subjectIds }] from GetAssignedSubjects — drives the
                // subject dropdown for the selected class.
                assignedSubjectsMap: [],

                // ---- weighting ----
                // Map<academicYearId, Map<levelId, { levelName, classPercentage, examPercentage }>>
                weightings: new Map(),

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
                    marksheetPath: '/ReportTemplates/school/resultsMarksheet.html',
                    summaryPath: '/ReportTemplates/school/resultsSummary.html',
                    registerPath: '/ReportTemplates/school/resultsRegister.html',
                },
                endpoints: {
                    results: '/SchoolManager/GetResults',
                    academicYears: '/SchoolManager/GetAcademicYears',
                    terms: '/jsonDataSample/terms.json',
                    levelClasses: '/SchoolManager/GetLevelClasses',
                    subjects: '/SchoolManager/GetSubjects',
                    assignedSubjects: '/SchoolManager/GetAssignedSubjects',
                    classLevelPercentages: '/SchoolManager/GetClassLevelPercentages',
                    reportHeader: '/SchoolManager/GetReportHeader',
                    schoolProfile: '/SchoolManager/GetSchoolProfile',
                },
            };
        },

        computed: {
            // Subjects assigned to the selected class; all subjects when no
            // class is chosen.
            subjectOptions() {
                const all = [{ id: EMPTY_GUID, name: 'All Subjects' }];

                if (this.isAll(this.classId)) return [...all, ...this.allSubjects];

                const classId = lower(this.classId);
                const allowed = new Set();

                this.assignedSubjectsMap.forEach((entry) => {
                    if (lower(entry.classId) === classId) {
                        entry.subjectIds.forEach((id) => allowed.add(lower(id)));
                    }
                });

                return [...all, ...this.allSubjects.filter((subject) => allowed.has(lower(subject.id)))];
            },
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

            async getList(url, idKeys, nameKeys, label, sortByName = false) {
                return toOptions(await this.fetchList(url, label), idKeys, nameKeys, sortByName);
            },

            // Level classes carry the level each class belongs to.
            normalizeClasses(rows) {
                return this.unwrapList(rows)
                    .map((row) => ({
                        id: String(pick(row, 'id', 'classId', 'Id', 'ClassId') || ''),
                        name: String(pick(row, 'className', 'name', 'ClassName', 'Name') ?? '').trim(),
                        levelId: String(pick(row, 'levelId', 'LevelId') || ''),
                        levelName: String(pick(row, 'levelName', 'LevelName') ?? '').trim(),
                    }))
                    .filter((item) => item.id && item.name)
                    .sort((a, b) => a.name.localeCompare(b.name));
            },

            async getFilterOptions() {
                // terms.json is static — bust the browser cache.
                const termsUrl = `${this.endpoints.terms}?v=${new Date().getTime()}`;

                const [years, terms, classes, subjects, assigned] = await Promise.all([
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
                    this.fetchList(this.endpoints.levelClasses, 'classes'),
                    this.getList(
                        this.endpoints.subjects,
                        ['id', 'subjectId'],
                        ['name', 'subjectName'],
                        'subjects',
                        true
                    ),
                    this.fetchList(this.endpoints.assignedSubjects, 'assigned subjects'),
                ]);

                this.academicYearOptions = [{ id: EMPTY_GUID, name: 'All Academic Years' }, ...years];
                this.termOptions = [{ id: EMPTY_GUID, name: 'All Terms' }, ...terms];
                this.classOptions = [{ id: EMPTY_GUID, name: 'All Classes', levelId: '', levelName: '' }, ...this.normalizeClasses(classes)];
                this.allSubjects = subjects;
                this.assignedSubjectsMap = assigned.map((item) => {
                    const details = pick(item, 'details', 'Details');
                    const classId = pick(item, 'classId', 'ClassId');

                    return {
                        classId: String(classId || ''),
                        subjectIds: (Array.isArray(details) ? details : [])
                            .map((detail) => String(pick(detail, 'subjectId', 'SubjectId') || ''))
                            .filter(Boolean),
                    };
                }).filter((item) => item.classId);
            },

            // ClassLevelPercentage records -> Map<yearId, Map<levelId, weighting>>.
            normalizeWeightings(raw) {
                const map = new Map();

                this.unwrapList(raw).forEach((row) => {
                    const yearId = lower(pick(row, 'academicYearId', 'AcademicYearId'));
                    const details = pick(row, 'details', 'Details');

                    (Array.isArray(details) ? details : []).forEach((detail) => {
                        const levelId = lower(pick(detail, 'levelId', 'LevelId'));

                        if (!levelId || levelId === EMPTY_GUID) return;

                        if (!map.has(yearId)) map.set(yearId, new Map());

                        map.get(yearId).set(levelId, {
                            levelName: String(pick(detail, 'levelName', 'LevelName') ?? ''),
                            classPercentage: Number(pick(detail, 'classPercentage', 'ClassPercentage') ?? 0),
                            examPercentage: Number(pick(detail, 'examPercentage', 'ExamPercentage') ?? 0),
                            isDefault: false,
                        });
                    });
                });

                return map;
            },

            // Weighting for a class level: the record for that academic year
            // first, otherwise any year that configures the level.
            weightingFor(yearId, levelId) {
                const level = lower(levelId);

                if (!level || level === EMPTY_GUID) return null;

                const exact = this.weightings.get(lower(yearId))?.get(level);
                if (exact) return exact;

                for (const byLevel of this.weightings.values()) {
                    const found = byLevel.get(level);
                    if (found) return found;
                }

                return null;
            },

            levelIdForClass(classId, className) {
                const found = this.classOptions.find(
                    (item) => sameId(item.id, classId) || sameText(item.name, className)
                );

                return found?.levelId || '';
            },

            isAll(value) {
                return !value || sameId(value, EMPTY_GUID);
            },

            // The selected dropdown entry ({ id, name }) or null for "All …".
            selectedOption(options, value) {
                if (this.isAll(value)) return null;

                return options.find((item) => sameId(item.id, value)) || null;
            },

            // A selected dropdown entry matches a record by id, or by name when
            // the lookup list uses a different id shape (e.g. terms.json).
            matchesOption(record, selected, idKey, nameKey) {
                if (!selected) return true;

                if (sameId(record[idKey], selected.id)) return true;

                return sameText(record[nameKey], selected.name);
            },

            filterLabel() {
                const type = ASSESSMENT_TYPES.find((item) => item.id === this.assessmentType)?.name;

                return [
                    this.selectedOption(this.academicYearOptions, this.academicYearId)?.name || 'All Academic Years',
                    this.selectedOption(this.termOptions, this.termId)?.name || 'All Terms',
                    this.selectedOption(this.classOptions, this.classId)?.name || 'All Classes',
                    this.selectedOption(this.subjectOptions, this.subjectId)?.name || 'All Subjects',
                    type || 'All Assessment Types',
                ].join(' | ');
            },

            buildReportTitle() {
                const base = REPORT_TYPES.find((item) => item.id === this.reportType)?.name.split(' (')[0] || 'Results';

                const parts = [
                    this.selectedOption(this.academicYearOptions, this.academicYearId)?.name,
                    this.selectedOption(this.termOptions, this.termId)?.name,
                    this.selectedOption(this.classOptions, this.classId)?.name,
                    this.selectedOption(this.subjectOptions, this.subjectId)?.name,
                ].filter(Boolean);

                return parts.length ? `${base} - ${parts.join(' - ')}` : base;
            },

            // ClassAssignment records -> plain camelCase objects. Details may
            // arrive as an array or as a JSON string (jsonb column).
            normalizeResults(raw) {
                return this.unwrapList(raw)
                    .map((item) => {
                        const detailsRaw = pick(item, 'details', 'Details');
                        let detailsList = [];

                        if (typeof detailsRaw === 'string') {
                            try {
                                detailsList = JSON.parse(detailsRaw);
                            } catch (error) {
                                detailsList = [];
                            }
                        } else if (Array.isArray(detailsRaw)) {
                            detailsList = detailsRaw;
                        }

                        return {
                            id: String(pick(item, 'id', 'Id') || ''),
                            academicYearId: String(pick(item, 'academicYearId', 'AcademicYearId') || ''),
                            academicYearName: String(pick(item, 'academicYearName', 'AcademicYearName') ?? ''),
                            termId: String(pick(item, 'termId', 'TermId') || ''),
                            termName: String(pick(item, 'termName', 'TermName') ?? ''),
                            classId: String(pick(item, 'classId', 'ClassId') || ''),
                            className: String(pick(item, 'className', 'ClassName') ?? ''),
                            subjectId: String(pick(item, 'subjectId', 'SubjectId') || ''),
                            subjectName: String(pick(item, 'subjectName', 'SubjectName') ?? ''),
                            assignmentNumber: Number(pick(item, 'assignmentNumber', 'AssignmentNumber') ?? 1),
                            type: String(pick(item, 'type', 'Type') ?? ''),
                            overallMark: Number(pick(item, 'overallMark', 'OverallMark') ?? 0),
                            isPercentage: isTrue(pick(item, 'isPercentage', 'IsPercentage')),
                            isCanceled: isTrue(pick(item, 'isCanceled', 'IsCanceled')),
                            assignedDate: safeDate(pick(item, 'assignedDate', 'AssignedDate')),
                            details: detailsList.map((detail) => ({
                                studentIdentifier: String(pick(detail, 'studentIdentifier', 'StudentIdentifier') ?? ''),
                                studentName: String(pick(detail, 'studentName', 'StudentName') ?? ''),
                                marks: Number(pick(detail, 'marks', 'Marks') ?? 0),
                            })),
                        };
                    })
                    // Same rule as the entry page: canceled assessments never show.
                    .filter((item) => !item.isCanceled);
            },

            applyFilter(results) {
                const year = this.selectedOption(this.academicYearOptions, this.academicYearId);
                const term = this.selectedOption(this.termOptions, this.termId);
                const klass = this.selectedOption(this.classOptions, this.classId);
                const subject = this.selectedOption(this.subjectOptions, this.subjectId);
                const type = lower(this.assessmentType);

                return results.filter((item) => {
                    if (!this.matchesOption(item, year, 'academicYearId', 'academicYearName')) return false;
                    if (!this.matchesOption(item, term, 'termId', 'termName')) return false;
                    if (!this.matchesOption(item, klass, 'classId', 'className')) return false;
                    if (subject && !sameId(item.subjectId, subject.id) && !sameText(item.subjectName, subject.name)) return false;
                    if (type && lower(item.type) !== type) return false;

                    return true;
                });
            },

            // Class, subject, then assessment type in the standard order, then number.
            sortResults(results) {
                return results.slice().sort(
                    (a, b) =>
                        a.className.localeCompare(b.className) ||
                        a.subjectName.localeCompare(b.subjectName) ||
                        typeOrder(a.type) - typeOrder(b.type) ||
                        a.assignmentNumber - b.assignmentNumber
                );
            },

            assessmentLabel(item) {
                return `${typeName(item.type)} #${item.assignmentNumber}`;
            },

            assessmentStats(item) {
                const percents = item.details
                    .map((detail) => toPercent(item, detail.marks))
                    .filter(finite);

                return {
                    count: item.details.length,
                    average: average(percents),
                    highest: percents.length ? Math.max(...percents) : null,
                    lowest: percents.length ? Math.min(...percents) : null,
                };
            },

            // Marks already sorted highest first; equal marks share a position.
            withPositions(details) {
                let position = 0;
                let previousMarks = null;

                return details.map((detail, index) => {
                    if (previousMarks === null || detail.marks !== previousMarks) {
                        position = index + 1;
                        previousMarks = detail.marks;
                    }

                    return { ...detail, position };
                });
            },

            // Mark sheet: shaded assessment row, then every student's mark.
            formatMarksheetRows(results) {
                const rows = [];

                results.forEach((item, index) => {
                    const stats = this.assessmentStats(item);

                    const meta = [
                        `${item.subjectName} - ${this.assessmentLabel(item)}`,
                        [
                            item.className,
                            displayDate(item.assignedDate),
                            `Overall Mark: ${formatNumber(item.overallMark)}`,
                            `Class Average: ${formatPercent(stats.average)}`,
                            `${stats.count} students`,
                        ]
                            .filter(Boolean)
                            .join(' | '),
                    ].join('\n');

                    rows.push({
                        kind: 'assessment',
                        rowStyle: SECTION_STYLE,
                        rowNumber: `${index + 1}.`,
                        studentIdentifier: '',
                        studentName: meta,
                        marks: '',
                        percent: '',
                        position: '',
                    });

                    const sorted = item.details
                        .slice()
                        .sort((a, b) => b.marks - a.marks || a.studentName.localeCompare(b.studentName));

                    this.withPositions(sorted).forEach((detail) => {
                        rows.push({
                            kind: 'student',
                            rowStyle: '',
                            rowNumber: '',
                            studentIdentifier: detail.studentIdentifier,
                            studentName: detail.studentName,
                            marks: formatNumber(detail.marks),
                            percent: formatPercent(toPercent(item, detail.marks)),
                            position: `${detail.position}/${sorted.length}`,
                        });
                    });
                });

                return rows;
            },

            // Register: one row per assessment with its class statistics.
            formatRegisterRows(results) {
                return results.map((item, index) => {
                    const stats = this.assessmentStats(item);

                    return {
                        rowNumber: `${index + 1}.`,
                        className: item.className,
                        subjectName: item.subjectName,
                        assessmentLabel: this.assessmentLabel(item),
                        assignedDate: displayDate(item.assignedDate),
                        overallMark: formatNumber(item.overallMark),
                        studentCount: String(stats.count),
                        classAverage: formatPercent(stats.average),
                        highest: formatPercent(stats.highest),
                        lowest: formatPercent(stats.lowest),
                    };
                });
            },

            // Student summary: one row per class / student / subject.
            //
            //  - Continuous assessment (Class Assignment, Class Test, Home Work,
            //    Project ...) -> average % -> "Class Score", weighted by the
            //    level's ClassPercentage.
            //  - Mid Term -> its own column, taken as-is (written once, 100%).
            //  - Exam -> its own column, weighted by the level's ExamPercentage.
            //  - Total = Class Score + Exam Score.
            formatSummaryRows(results) {
                const groups = new Map();
                const usedWeightings = new Map();

                results.forEach((item) => {
                    const levelId = this.levelIdForClass(item.classId, item.className);

                    item.details.forEach((detail) => {
                        const studentKey = lower(detail.studentIdentifier || detail.studentName);
                        const key = `${lower(item.classId)}|${studentKey}|${lower(item.subjectId)}`;

                        let group = groups.get(key);

                        if (!group) {
                            group = {
                                className: item.className,
                                studentName: detail.studentName,
                                subjectName: item.subjectName,
                                yearId: item.academicYearId,
                                levelId,
                                types: {},
                            };
                            groups.set(key, group);
                        }

                        const pct = toPercent(item, detail.marks);

                        if (finite(pct)) {
                            const typeKey = lower(item.type);
                            (group.types[typeKey] = group.types[typeKey] || []).push(pct);
                        }
                    });
                });

                const rows = [...groups.values()]
                    .sort(
                        (a, b) =>
                            a.className.localeCompare(b.className) ||
                            a.studentName.localeCompare(b.studentName) ||
                            a.subjectName.localeCompare(b.subjectName)
                    )
                    .map((group, index) => {
                        const weighting = this.weightingFor(group.yearId, group.levelId) || DEFAULT_WEIGHTING;

                        // Remember which weightings the report used (for the info block).
                        if (weighting.isDefault) {
                            usedWeightings.set('default', 'No class level percentage configured - defaulting to Class 50% / Exam 50%');
                        } else {
                            const key = `${weighting.levelName}|${weighting.classPercentage}|${weighting.examPercentage}`;
                            usedWeightings.set(
                                key,
                                `${weighting.levelName || 'Level'}: Class ${weighting.classPercentage}% / Exam ${weighting.examPercentage}%`
                            );
                        }

                        const row = {
                            rowNumber: `${index + 1}.`,
                            className: group.className,
                            studentName: group.studentName,
                            subjectName: group.subjectName,
                        };

                        const continuous = [];
                        const midTerms = [];
                        const exams = [];

                        ASSESSMENT_TYPES.forEach((type) => {
                            const values = group.types[lower(type.id)] || [];

                            row[type.key] = values.length ? formatPercent(average(values)) : '';

                            if (type.id === 'Exam') exams.push(...values);
                            else if (type.id === 'MidTerm') midTerms.push(...values);
                            else continuous.push(...values);
                        });

                        // Types outside the known six count as continuous assessment.
                        Object.keys(group.types).forEach((typeKey) => {
                            if (!isKnownType(typeKey)) continuous.push(...group.types[typeKey]);
                        });

                        const classAggregate = average(continuous);
                        const midTermAverage = average(midTerms);
                        const examAverage = average(exams);

                        const classScore = classAggregate === null
                            ? null
                            : (classAggregate * weighting.classPercentage) / 100;
                        const examScore = examAverage === null
                            ? null
                            : (examAverage * weighting.examPercentage) / 100;

                        const total = classScore === null && examScore === null
                            ? null
                            : (classScore ?? 0) + (examScore ?? 0);

                        row.midTerm = formatPercent(midTermAverage);
                        row.exam = formatPercent(examAverage);
                        row.classScore = formatNumber(classScore);
                        row.examScore = formatNumber(examScore);
                        row.total = formatNumber(total);

                        return row;
                    });

                return {
                    rows,
                    weightingLabel: [...usedWeightings.values()].join('; '),
                };
            },

            computeStats(results) {
                const entryCount = results.reduce((total, item) => total + item.details.length, 0);

                const percents = results
                    .flatMap((item) => item.details.map((detail) => toPercent(item, detail.marks)))
                    .filter(finite);

                const students = new Set(
                    results.flatMap((item) =>
                        item.details.map((detail) => `${lower(item.classId)}|${lower(detail.studentIdentifier || detail.studentName)}`)
                    )
                );

                const subjects = new Set(results.map((item) => lower(item.subjectId)));

                return {
                    assessmentCount: results.length,
                    entryCount,
                    studentCount: students.size,
                    subjectCount: subjects.size,
                    classAverage: formatPercent(average(percents)),
                };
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
                    const reportType = REPORT_TYPES.find((item) => item.id === this.reportType) || REPORT_TYPES[0];
                    this.reportPath = this.reportPathConfig[reportType.path];

                    const [listResponse, percentageResponse, headerObj, showSignature] = await Promise.all([
                        axios.get(this.endpoints.results),
                        axios.get(this.endpoints.classLevelPercentages),
                        this.getReportHeader(),
                        this.getSchoolProfile(),
                    ]);

                    // Class / exam weighting per level (and year), used by the summary.
                    this.weightings = this.normalizeWeightings(percentageResponse.data);

                    const results = this.sortResults(this.applyFilter(this.normalizeResults(listResponse.data)));

                    if (!results.length) {
                        this.reportData = [];
                        this.showReport = false;
                        this.toastHandler('warning', `No results found for "${this.filterLabel()}".`);
                        return;
                    }

                    let rows;
                    let weightingLabel = '';

                    if (this.reportType === 'summary') {
                        const summary = this.formatSummaryRows(results);
                        rows = summary.rows;
                        weightingLabel = summary.weightingLabel;
                    } else if (this.reportType === 'register') {
                        rows = this.formatRegisterRows(results);
                    } else {
                        rows = this.formatMarksheetRows(results);
                    }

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
                        weightingLabel,
                        academicYearName: results[0].academicYearName,
                        termName: results[0].termName,
                        className: this.selectedOption(this.classOptions, this.classId)?.name || '',
                        rowCount: rows.length,
                        ...this.computeStats(results),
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
            reportType() {
                this.getReportData();
            },

            assessmentType() {
                this.getReportData();
            },

            academicYearId() {
                this.getReportData();
            },

            termId() {
                this.getReportData();
            },

            classId() {
                // The subject list follows the class — drop a subject that is no
                // longer available before re-running.
                if (!this.isAll(this.subjectId) && !this.subjectOptions.some((item) => sameId(item.id, this.subjectId))) {
                    this.subjectId = EMPTY_GUID;
                }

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
