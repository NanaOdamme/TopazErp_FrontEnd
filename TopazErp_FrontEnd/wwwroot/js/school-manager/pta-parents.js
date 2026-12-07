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

    // Dates still sitting at DateTime.MinValue (0001-01-01) mean "not set".
    const safeDate = (value) => {
        const iso = isoDate(value);

        if (!iso || Number(iso.slice(0, 4)) < 1900) return '';

        return iso;
    };

    // An unset end date on a PTA executive means they are still in office.
    const safeEndDate = (value) => safeDate(value) || 'Present';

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

    const joinNames = (parts) =>
        parts
            .filter((part) => String(part ?? '').trim() !== '')
            .map((part) => String(part).trim())
            .join(' ');

    const app = Vue.createApp({
        data() {
            return {
                isLoading: false,
                // Set when a filter changes while a report is still loading,
                // so the newest selection wins once the current run finishes.
                reloadPending: false,
                // 'parents' | 'pta'
                reportType: 'parents',

                // ---- parents / contact-relationship filters ----
                studentId: EMPTY_GUID,
                studentList: [],
                guardianFilter: 'all',
                guardianOptions: [
                    { id: 'all', name: 'All Contacts' },
                    { id: 'guardians', name: 'Legal Guardians Only' },
                    { id: 'non-guardians', name: 'Non-Guardians' },
                ],

                // ---- pta filters ----
                ptaPositionId: EMPTY_GUID,
                ptaPositionList: [],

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
                    parentsReportPath: '/ReportTemplates/school/parents.html',
                    ptaReportPath: '/ReportTemplates/school/ptaExecutives.html',
                },
                endpoints: {
                    students: '/SchoolManager/GetStudentBios',
                    contacts: '/SchoolManager/GetStContactRelationships',
                    ptaExecutives: '/SchoolManager/GetPtaExecutives',
                    ptaPositions: '/SchoolManager/GetPtaPositions',
                    reportHeader: '/SchoolManager/GetReportHeader',
                    schoolProfile: '/SchoolManager/GetSchoolProfile',
                },
            };
        },

        computed: {
            studentOptions() {
                return [{ id: EMPTY_GUID, name: 'All Students' }, ...this.studentList];
            },

            ptaPositionOptions() {
                return [{ id: EMPTY_GUID, name: 'All Positions' }, ...this.ptaPositionList];
            },

            isPta() {
                return this.reportType === 'pta';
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

            isAll(value) {
                return !value || sameId(value, EMPTY_GUID);
            },

            selectedStudent() {
                if (this.isAll(this.studentId)) return null;

                return this.studentList.find((item) => sameId(item.id, this.studentId)) || null;
            },

            selectedPosition() {
                if (this.isAll(this.ptaPositionId)) return null;

                return this.ptaPositionList.find((item) => sameId(item.id, this.ptaPositionId)) || null;
            },

            studentLabel() {
                const student = this.selectedStudent();

                return student ? student.name : 'All Students';
            },

            guardianLabel() {
                return this.guardianOptions.find((item) => item.id === this.guardianFilter)?.name
                    || 'All Contacts';
            },

            positionLabel() {
                const position = this.selectedPosition();

                return position ? position.name : 'All Positions';
            },

            filterLabel() {
                if (this.isPta) return this.positionLabel();

                return `${this.studentLabel()} | ${this.guardianLabel()}`;
            },

            buildReportTitle() {
                if (this.isPta) {
                    const position = this.selectedPosition();

                    return position ? `PTA Executives - ${position.name}` : 'PTA Executives';
                }

                const student = this.selectedStudent();

                return student ? `Parents & Guardians - ${student.name}` : 'Parents & Guardians';
            },

            async getStudents() {
                try {
                    const response = await axios.get(this.endpoints.students);

                    this.studentList = this.unwrapList(response.data)
                        .map((item) => {
                            const fullName = joinNames([
                                pick(item, 'firstName', 'FirstName'),
                                pick(item, 'otherName', 'OtherName'),
                                pick(item, 'lastName', 'LastName'),
                            ]);
                            const className = pick(item, 'className', 'ClassName');

                            return {
                                id: String(pick(item, 'id', 'Id') || ''),
                                name: className ? `${fullName} (${className})` : fullName,
                            };
                        })
                        .filter((item) => item.id && item.name)
                        .sort((a, b) => a.name.localeCompare(b.name));
                } catch (error) {
                    console.error('Students loading failed:', error);

                    this.studentList = [];

                    this.toastHandler('error', 'Unable to get students.');
                }
            },

            async getPtaPositions() {
                try {
                    const response = await axios.get(this.endpoints.ptaPositions);

                    // Keep the server's order — positions are usually listed by seniority.
                    this.ptaPositionList = this.unwrapList(response.data)
                        .map((item) => ({
                            id: String(pick(item, 'id', 'Id') || ''),
                            name: String(pick(item, 'name', 'Name') || ''),
                        }))
                        .filter((item) => item.id);
                } catch (error) {
                    console.error('PTA positions loading failed:', error);

                    this.ptaPositionList = [];

                    this.toastHandler('error', 'Unable to get PTA positions.');
                }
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

            applyContactFilter(contacts) {
                const byStudent = !this.isAll(this.studentId);

                return contacts.filter((item) => {
                    if (
                        byStudent &&
                        !sameId(pick(item, 'studentId', 'StudentId'), this.studentId)
                    ) {
                        return false;
                    }

                    const guardian = isTrue(pick(item, 'isLegalGuardian', 'IsLegalGuardian'));

                    if (this.guardianFilter === 'guardians' && !guardian) return false;
                    if (this.guardianFilter === 'non-guardians' && guardian) return false;

                    return true;
                });
            },

            applyPtaFilter(executives) {
                if (this.isAll(this.ptaPositionId)) return executives;

                return executives.filter((item) =>
                    sameId(pick(item, 'ptaPositionId', 'PtaPositionId'), this.ptaPositionId)
                );
            },

            formatContactRows(contacts) {
                const studentNames = new Map(
                    this.studentList.map((item) => [String(item.id).toLowerCase(), item.name])
                );

                return contacts
                    .map((item) => {
                        const studentId = String(pick(item, 'studentId', 'StudentId') || '');

                        return {
                            ...item,
                            studentId,
                            studentDisplay:
                                pick(item, 'studentName', 'StudentName') ||
                                studentNames.get(studentId.toLowerCase()) ||
                                '',
                            contactName: joinNames([
                                pick(item, 'titleName', 'TitleName'),
                                pick(item, 'firstName', 'FirstName'),
                                pick(item, 'otherNames', 'OtherNames'),
                                pick(item, 'lastName', 'LastName'),
                            ]),
                            relationshipName: pick(item, 'relationshipName', 'RelationshipName'),
                            isGuardian: isTrue(pick(item, 'isLegalGuardian', 'IsLegalGuardian')),
                            guardianLabel: isTrue(pick(item, 'isLegalGuardian', 'IsLegalGuardian'))
                                ? 'Yes'
                                : 'No',
                            phoneNumber:
                                pick(item, 'phoneNumber', 'PhoneNumber') ||
                                pick(item, 'contactNumber', 'ContactNumber'),
                            email: pick(item, 'email', 'Email'),
                            placeOfWork: pick(item, 'placeOfWork', 'PlaceOfWork'),
                            workPhone: pick(item, 'workPhone', 'WorkPhone'),
                        };
                    })
                    // Sort by student, then contact name.
                    .sort(
                        (a, b) =>
                            String(a.studentDisplay).localeCompare(String(b.studentDisplay)) ||
                            String(a.contactName).localeCompare(String(b.contactName))
                    )
                    .map((item, index) => ({ ...item, rowNumber: index + 1 }));
            },

            formatPtaRows(executives) {
                // Keep the server's order.
                return executives
                    .map((item) => ({
                        ...item,
                        ptaPositionId: String(pick(item, 'ptaPositionId', 'PtaPositionId') || ''),
                        memberName: pick(item, 'name', 'Name'),
                        positionName: pick(item, 'ptaPositionName', 'PtaPositionName'),
                        phoneNumber: pick(item, 'phoneNumber', 'PhoneNumber'),
                        email: pick(item, 'email', 'Email'),
                        address: pick(item, 'address', 'Address'),
                        startDate: safeDate(pick(item, 'startDate', 'StartDate')),
                        endDate: safeEndDate(pick(item, 'endDate', 'EndDate')),
                        academicYearName: pick(item, 'academicYearName', 'AcademicYearName'),
                    }))
                    .map((item, index) => ({ ...item, rowNumber: index + 1 }));
            },

            contactStats(rows) {
                const students = new Set(
                    rows.map((item) => String(item.studentId || item.studentDisplay || '').toLowerCase())
                );

                const guardianCount = rows.filter((item) => item.isGuardian).length;

                return {
                    guardianCount,
                    nonGuardianCount: rows.length - guardianCount,
                    studentCount: students.size,
                };
            },

            ptaStats(rows) {
                return {
                    positionCount: new Set(
                        rows.map((item) => String(item.ptaPositionId || item.positionName || '').toLowerCase())
                    ).size,
                };
            },

            async getReportData() {
                if (this.isLoading) {
                    // Remember that the selection changed mid-flight.
                    this.reloadPending = true;
                    return;
                }

                this.isLoading = true;

                try {
                    const isPta = this.isPta;

                    this.reportPath = isPta
                        ? this.reportPathConfig.ptaReportPath
                        : this.reportPathConfig.parentsReportPath;

                    const [listResponse, headerObj, showSignature] = await Promise.all([
                        axios.get(isPta ? this.endpoints.ptaExecutives : this.endpoints.contacts),
                        this.getReportHeader(),
                        this.getSchoolProfile(),
                    ]);

                    const rawRows = this.unwrapList(listResponse.data);

                    const reportDetails = isPta
                        ? this.applyPtaFilter(rawRows)
                        : this.applyContactFilter(rawRows);

                    if (!reportDetails.length) {
                        this.reportData = [];
                        this.showReport = false;
                        this.toastHandler('warning', `No records found for "${this.filterLabel()}".`);
                        return;
                    }

                    const formattedRows = isPta
                        ? this.formatPtaRows(reportDetails)
                        : this.formatContactRows(reportDetails);

                    const stats = isPta ? this.ptaStats(formattedRows) : this.contactStats(formattedRows);

                    const academicYearName =
                        formattedRows.find((item) => item.academicYearName)?.academicYearName || '';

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
                        academicYearName,
                        rowCount: formattedRows.length,
                        ...stats,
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
            reportType() {
                this.getReportData();
            },

            studentId() {
                if (!this.isPta) this.getReportData();
            },

            guardianFilter() {
                if (!this.isPta) this.getReportData();
            },

            ptaPositionId() {
                if (this.isPta) this.getReportData();
            },
        },

        async mounted() {
            // Dropdown sources first, then the default (all parents) report.
            await Promise.all([this.getStudents(), this.getPtaPositions()]);
            await this.getReportData();
        },
    });

    app.use(WSelectPlugin);
    app.component('PdfViewer', PdfViewer);
    app.mount('#app');
})();
