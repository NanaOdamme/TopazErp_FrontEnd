(() => {
    'use strict';

    const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';

    // Same scope as the approved reports: MidTerm is excluded, Exam is weighted
    // separately, everything else makes up the class score.
    const ALLOWED_TYPES = ['ClassAssignment', 'HomeWork', 'ClassTest', 'Project', 'Exam'];

    const REPORT_TYPES = [
        { id: 'continuous', name: 'Continuous Assessment', path: 'continuousPath', fallback: 0 },
        { id: 'bySubject', name: 'Results by Subject', path: 'bySubjectPath', fallback: 50 }
    ];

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

    const formatNumber = (value) => {
        const num = Number(value);

        if (!Number.isFinite(num)) return '';

        return String(Math.round(num * 100) / 100);
    };

    const formatPercent = (pct) =>
        pct === null || pct === undefined || !Number.isFinite(pct) ? '' : `${Math.round(pct)}%`;

    const average = (values) =>
        values.length ? values.reduce((total, value) => total + value, 0) / values.length : null;

    // Canonical casing for an assessment type (case-insensitive lookup).
    const canonicalType = (type) =>
        ALLOWED_TYPES.find((item) => lower(item) === lower(type)) || '';

    const app = Vue.createApp({
        data() {
            return {
                isLoading: false,
                // Set when a filter changes while a report is still loading,
                // so the newest selection wins once the current run finishes.
                reloadPending: false,

                // ---- report type ----
                reportType: 'continuous',
                reportTypeOptions: REPORT_TYPES,

                // ---- filters (all four are required) ----
                classId: '',
                // [{ id, name, levelId, levelName }] — levelId drives the
                // class / exam percentage weighting.
                classOptions: [],
                academicYearId: '',
                academicYearOptions: [],
                termId: '',
                termOptions: [],
                subjectId: '',
                allSubjects: [],
                // [{ classId, subjectIds }] from GetAssignedSubjects — the
                // subjects that may be picked for a class.
                assignedSubjectsMap: [],

                // ---- source lists ----
                students: [],
                teacherSubjects: [],
                // [{ academicYearId, details: [{ levelId, levelName, classPercentage, examPercentage }] }]
                classLevelPercentages: [],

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
                    continuousPath: '/ReportTemplates/school/continuousAssessment.html',
                    bySubjectPath: '/ReportTemplates/school/resultsBySubject.html',
                },
                endpoints: {
                    results: '/SchoolManager/GetResults',
                    academicYears: '/SchoolManager/GetAcademicYears',
                    terms: '/jsonDataSample/terms.json',
                    levelClasses: '/SchoolManager/GetLevelClasses',
                    subjects: '/SchoolManager/GetSubjects',
                    assignedSubjects: '/SchoolManager/GetAssignedSubjects',
                    students: '/SchoolManager/GetStudentBios',
                    teacherSubjects: '/SchoolManager/GetTeacherSubjects',
                    classLevelPercentages: '/SchoolManager/GetClassLevelPercentages',
                    reportHeader: '/SchoolManager/GetReportHeader',
                    schoolProfile: '/SchoolManager/GetSchoolProfile',
                },
            };
        },

        computed: {
            isBySubject() {
                return this.reportType === 'bySubject';
            },

            scopeReady() {
                return Boolean(this.classId && this.academicYearId && this.termId && this.subjectId);
            },

            selectedClass() {
                return this.classOptions.find((item) => sameId(item.id, this.classId)) || null;
            },

            // Subjects assigned to the selected class.
            subjectOptions() {
                if (!this.classId) return [];

                const classId = lower(this.classId);
                const allowed = new Set();

                this.assignedSubjectsMap.forEach((entry) => {
                    if (lower(entry.classId) === classId) {
                        entry.subjectIds.forEach((id) => allowed.add(lower(id)));
                    }
                });

                return this.allSubjects.filter((subject) => allowed.has(lower(subject.id)));
            },

            // Students on the class register (used for names and class size).
            classStudents() {
                return this.students.filter((student) => sameId(student.classId, this.classId));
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

            normalizeStudents(rows) {
                return this.unwrapList(rows).map((row) => {
                    const firstName = String(pick(row, 'firstName', 'FirstName') ?? '').trim();
                    const otherName = String(pick(row, 'otherName', 'OtherName') ?? '').trim();
                    const lastName = String(pick(row, 'lastName', 'LastName') ?? '').trim();

                    return {
                        id: String(pick(row, 'id', 'Id') || ''),
                        studentIdentifier: String(pick(row, 'studentIdentifier', 'StudentIdentifier') ?? '').trim(),
                        firstName,
                        otherName,
                        lastName,
                        classId: String(pick(row, 'classId', 'ClassId') || ''),
                    };
                });
            },

            normalizeTeacherSubjects(rows) {
                return this.unwrapList(rows).map((row) => ({
                    staffId: String(pick(row, 'staffId', 'StaffId') || ''),
                    staffName: String(pick(row, 'staffName', 'StaffName') ?? '').trim(),
                    classId: String(pick(row, 'classId', 'ClassId') || ''),
                    subjectId: String(pick(row, 'subjectId', 'SubjectId') || ''),
                }));
            },

            // ClassLevelPercentage records with a plain details array.
            normalizeClassLevelPercentages(rows) {
                return this.unwrapList(rows).map((row) => {
                    const details = pick(row, 'details', 'Details');

                    return {
                        academicYearId: String(pick(row, 'academicYearId', 'AcademicYearId') || ''),
                        details: (Array.isArray(details) ? details : []).map((detail) => ({
                            levelId: String(pick(detail, 'levelId', 'LevelId') || ''),
                            levelName: String(pick(detail, 'levelName', 'LevelName') ?? ''),
                            classPercentage: Number(pick(detail, 'classPercentage', 'ClassPercentage') ?? 0),
                            examPercentage: Number(pick(detail, 'examPercentage', 'ExamPercentage') ?? 0),
                        })),
                    };
                });
            },

            async getFilterOptions() {
                // terms.json is static — bust the browser cache.
                const termsUrl = `${this.endpoints.terms}?v=${new Date().getTime()}`;

                const [years, terms, classes, subjects, assigned, students, teacherSubjects] = await Promise.all([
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
                    this.fetchList(this.endpoints.students, 'students'),
                    this.fetchList(this.endpoints.teacherSubjects, 'teacher subjects'),
                ]);

                this.academicYearOptions = years;
                this.termOptions = terms;
                this.classOptions = this.normalizeClasses(classes);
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
                this.students = this.normalizeStudents(students);
                this.teacherSubjects = this.normalizeTeacherSubjects(teacherSubjects);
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
                            termId: String(pick(item, 'termId', 'TermId') || ''),
                            classId: String(pick(item, 'classId', 'ClassId') || ''),
                            subjectId: String(pick(item, 'subjectId', 'SubjectId') || ''),
                            type: canonicalType(pick(item, 'type', 'Type')),
                            overallMark: Number(pick(item, 'overallMark', 'OverallMark') ?? 0),
                            isCanceled: isTrue(pick(item, 'isCanceled', 'IsCanceled')),
                            details: detailsList.map((detail) => ({
                                studentIdentifier: String(pick(detail, 'studentIdentifier', 'StudentIdentifier') ?? '').trim(),
                                marks: Number(pick(detail, 'marks', 'Marks') ?? 0),
                            })),
                        };
                    })
                    // Same rule as the entry page: canceled assessments never show.
                    .filter((item) => !item.isCanceled && ALLOWED_TYPES.includes(item.type));
            },

            // Class / exam percentages for the selected class's level in the
            // selected academic year; the report type's fallback when nothing
            // is configured.
            weightingFor(yearId, levelId) {
                const fallback = REPORT_TYPES.find((item) => item.id === this.reportType)?.fallback ?? 0;

                const year = this.classLevelPercentages.find((item) => sameId(item.academicYearId, yearId));

                const level = year?.details.find((item) => sameId(item.levelId, levelId));

                return {
                    found: Boolean(level),
                    classPercentage: level ? level.classPercentage : fallback,
                    examPercentage: level ? level.examPercentage : fallback,
                };
            },

            // Teacher(s) of the subject — for the selected class where possible.
            teacherNameFor(subjectId, classId) {
                const forClass = this.teacherSubjects.filter(
                    (item) => sameId(item.subjectId, subjectId) && sameId(item.classId, classId)
                );
                const source = forClass.length
                    ? forClass
                    : this.teacherSubjects.filter((item) => sameId(item.subjectId, subjectId));

                return [...new Set(source.map((item) => item.staffName).filter(Boolean))].join(', ');
            },

            // Approved accumulation: raw marks are summed per student and per
            // assessment type; Exam marks go to the exam totals.
            accumulate(assessments) {
                const students = this.classStudents;
                const studentMap = new Map();

                assessments.forEach((assessment) => {
                    assessment.details.forEach((detail) => {
                        let entry = studentMap.get(detail.studentIdentifier);

                        if (!entry) {
                            const student = students.find(
                                (item) => item.studentIdentifier === detail.studentIdentifier
                            );

                            const studentName = student
                                ? [student.lastName, student.firstName, student.otherName]
                                    .filter((part) => part && part.trim() !== '')
                                    .join(' ')
                                : 'Unknown Student';

                            entry = {
                                studentIdentifier: detail.studentIdentifier,
                                studentName,
                                ClassAssignment: 0,
                                HomeWork: 0,
                                ClassTest: 0,
                                Project: 0,
                                Exam: 0,
                                classScoreObtained: 0,
                                classScoreOverall: 0,
                                examScoreObtained: 0,
                                examScoreOverall: 0,
                            };
                            studentMap.set(detail.studentIdentifier, entry);
                        }

                        const marks = Number(detail.marks) || 0;
                        const overall = Number(assessment.overallMark) || 0;

                        if (assessment.type === 'Exam') {
                            entry.examScoreObtained += marks;
                            entry.examScoreOverall += overall;
                            entry.Exam += marks;
                        } else {
                            entry.classScoreObtained += marks;
                            entry.classScoreOverall += overall;
                            entry[assessment.type] += marks;
                        }
                    });
                });

                return [...studentMap.values()];
            },

            // Approved scoring: each block is scaled to its level percentage.
            scoreOf(entry, classPercentage, examPercentage) {
                const classPercent100 = entry.classScoreOverall > 0
                    ? (entry.classScoreObtained / entry.classScoreOverall) * 100
                    : 0;

                const percentageClassScore = (classPercent100 / 100) * classPercentage;

                const examPercent100 = entry.examScoreOverall > 0
                    ? (entry.examScoreObtained / entry.examScoreOverall) * 100
                    : 0;

                const percentageExam = (examPercent100 / 100) * examPercentage;

                return {
                    classPercent100,
                    percentageClassScore,
                    examPercent100,
                    percentageExam,
                    total: percentageClassScore + percentageExam,
                };
            },

            // Position by total score (highest first); equal totals share a position.
            withPositions(rows) {
                let position = 0;
                let previousTotal = null;

                const ranked = new Map();

                rows
                    .slice()
                    .sort((a, b) => b.totalValue - a.totalValue)
                    .forEach((row, index) => {
                        if (previousTotal === null || row.totalValue !== previousTotal) {
                            position = index + 1;
                            previousTotal = row.totalValue;
                        }
                        ranked.set(row.studentIdentifier + row.studentName, position);
                    });

                return rows.map((row, index) => ({
                    ...row,
                    rowNumber: `${index + 1}.`,
                    position: `${ranked.get(row.studentIdentifier + row.studentName)}/${rows.length}`,
                }));
            },

            // Continuous Assessment: full detail — obtained / overall plus the
            // weighted class and exam scores.
            buildContinuousRows(entries, weighting) {
                const rows = entries
                    .map((entry) => {
                        const score = this.scoreOf(entry, weighting.classPercentage, weighting.examPercentage);

                        return {
                            studentIdentifier: entry.studentIdentifier,
                            studentName: entry.studentName,
                            classAssignment: formatNumber(entry.ClassAssignment),
                            homeWork: formatNumber(entry.HomeWork),
                            classTest: formatNumber(entry.ClassTest),
                            project: formatNumber(entry.Project),
                            classScore: `${formatNumber(entry.classScoreObtained)} / ${formatNumber(entry.classScoreOverall)}\n${formatPercent(score.classPercent100)}`,
                            classWeighted: formatNumber(score.percentageClassScore),
                            examScore: `${formatNumber(entry.examScoreObtained)} / ${formatNumber(entry.examScoreOverall)}\n${formatPercent(score.examPercent100)}`,
                            examWeighted: formatNumber(score.percentageExam),
                            total: formatNumber(score.total),
                            totalValue: score.total,
                        };
                    })
                    .sort((a, b) => a.studentName.localeCompare(b.studentName));

                return this.withPositions(rows);
            },

            // Results by Subject: marks per assessment type, the exam mark and
            // the weighted total.
            buildBySubjectRows(entries, weighting) {
                const rows = entries
                    .map((entry) => {
                        const score = this.scoreOf(entry, weighting.classPercentage, weighting.examPercentage);

                        return {
                            studentIdentifier: entry.studentIdentifier,
                            studentName: entry.studentName,
                            classAssignment: formatNumber(entry.ClassAssignment),
                            homeWork: formatNumber(entry.HomeWork),
                            classTest: formatNumber(entry.ClassTest),
                            project: formatNumber(entry.Project),
                            exam: formatNumber(entry.Exam),
                            total: formatNumber(score.total),
                            totalValue: score.total,
                        };
                    })
                    .sort((a, b) => a.studentName.localeCompare(b.studentName));

                return this.withPositions(rows);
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
                const url = `${this.endpoints.reportHeader}?title=${encodeURIComponent(this.reportTitle)}`;
                const response = await axios.get(url);

                // SmReportHeader: schoolName, phoneNo, address, email,
                // companyLogo, signature, title, currencyName
                this.reportHeader = this.unwrapObject(response.data);
                return this.reportHeader;
            },

            async getReportData(silent = false) {
                if (!this.scopeReady) {
                    if (!silent) {
                        this.toastHandler(
                            'warning',
                            'Please select Class, Academic Year, Term and Subject to generate the report.'
                        );
                    }
                    return;
                }

                if (this.isLoading) {
                    // Remember that the selection changed mid-flight.
                    this.reloadPending = true;
                    return;
                }

                this.isLoading = true;

                try {
                    const reportType = REPORT_TYPES.find((item) => item.id === this.reportType) || REPORT_TYPES[0];
                    this.reportPath = this.reportPathConfig[reportType.path];

                    /* ===============================
                       BASIC METADATA
                    =============================== */
                    const classInfo = this.selectedClass || {};
                    const className = classInfo.name || '';
                    const levelId = classInfo.levelId || '';

                    const academicYearName =
                        this.academicYearOptions.find((item) => sameId(item.id, this.academicYearId))?.name || '';

                    const termName =
                        this.termOptions.find((item) => sameId(item.id, this.termId))?.name || '';

                    const subjectName =
                        this.allSubjects.find((item) => sameId(item.id, this.subjectId))?.name || '';

                    this.reportTitle = this.isBySubject
                        ? `Results by Subject - ${subjectName} (${termName} ${academicYearName})`
                        : `Continuous Assessment Report - ${subjectName} (${termName} ${academicYearName})`;

                    const teacherName = this.teacherNameFor(this.subjectId, this.classId);

                    const [resultsResponse, percentagesResponse, headerObj, showSignature] = await Promise.all([
                        axios.get(this.endpoints.results),
                        axios.get(this.endpoints.classLevelPercentages),
                        this.getReportHeader(),
                        this.getSchoolProfile(),
                    ]);

                    this.classLevelPercentages = this.normalizeClassLevelPercentages(percentagesResponse.data);

                    /* ===============================
                       FILTER RESULTS
                    =============================== */
                    const assessments = this.normalizeResults(resultsResponse.data).filter((item) =>
                        sameId(item.classId, this.classId) &&
                        sameId(item.academicYearId, this.academicYearId) &&
                        sameId(item.termId, this.termId) &&
                        sameId(item.subjectId, this.subjectId)
                    );

                    if (!assessments.length) {
                        this.reportData = [];
                        this.showReport = false;
                        this.toastHandler('warning', 'No results found for the selected criteria.');
                        return;
                    }

                    /* ===============================
                       GET CLASS / EXAM PERCENTAGES + ROWS
                    =============================== */
                    const weighting = this.weightingFor(this.academicYearId, levelId);

                    if (!weighting.found) {
                        this.toastHandler(
                            'warning',
                            `No class level percentage is configured for this class level and year - using ${weighting.classPercentage}% / ${weighting.examPercentage}%.`
                        );
                    }

                    const entries = this.accumulate(assessments);

                    const rows = this.isBySubject
                        ? this.buildBySubjectRows(entries, weighting)
                        : this.buildContinuousRows(entries, weighting);

                    const classSize = this.classStudents.length;
                    const totals = rows.map((row) => row.totalValue);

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
                        className,
                        subjectName,
                        teacherName,
                        academicYearName,
                        termName,
                        classSize,
                        rowCount: rows.length,
                        classPercentage: weighting.classPercentage,
                        examPercentage: weighting.examPercentage,
                        classAverage: formatNumber(average(totals)),
                        highest: totals.length ? formatNumber(Math.max(...totals)) : '',
                        lowest: totals.length ? formatNumber(Math.min(...totals)) : '',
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
                        this.getReportData(true);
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
                this.getReportData(true);
            },

            classId() {
                // Subjects follow the class — drop one that is no longer available.
                if (this.subjectId && !this.subjectOptions.some((item) => sameId(item.id, this.subjectId))) {
                    this.subjectId = '';
                }

                this.getReportData(true);
            },

            academicYearId() {
                this.getReportData(true);
            },

            termId() {
                this.getReportData(true);
            },

            subjectId() {
                this.getReportData(true);
            },
        },

        async mounted() {
            await this.getFilterOptions();
        },
    });

    app.use(WSelectPlugin);
    app.component('PdfViewer', PdfViewer);
    app.mount('#app');
})();
