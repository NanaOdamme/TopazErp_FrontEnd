(() => {
    'use strict';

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

    const app = Vue.createApp({
        data() {
            return {
                isLoading: false,
                // 'all' | 'gender' | 'pre-class' | 'alumni'
                reportType: 'all',
                genderOptions: [
                    { id: 'Male', name: 'Male' },
                    { id: 'Female', name: 'Female' },
                    { id: 'Other', name: 'Other' },
                ],
                gender: '',
                reportData: [],
                reportTitle: '',
                viewerColor: '#0645e7',
                showReport: false,
                // SmReportHeader returned by /SmReport/GetReportHeader.
                reportHeader: {},
                // School profile returned by /SchoolManager/GetSchoolProfile.
                schoolProfile: {},
                showSignature: false,
                reportPath: '',
                reportPathConfig: {
                    studentsReportPath: '/ReportTemplates/school/students.html',
                },
                endpoints: {
                    students: '/SchoolManager/GetStudentBios',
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

            fullName(student) {
                return [
                    pick(student, 'firstName', 'FirstName'),
                    pick(student, 'otherName', 'OtherName'),
                    pick(student, 'lastName', 'LastName'),
                ]
                    .filter((part) => String(part ?? '').trim() !== '')
                    .map((part) => String(part).trim())
                    .join(' ');
            },

            // Map any stored gender value ("M", "male", "F", ...) onto one of the
            // three filter options; anything else (including blank) is "Other".
            normalizeGender(value) {
                const gender = String(value ?? '').trim().toLowerCase();

                if (gender.startsWith('m')) return 'Male';
                if (gender.startsWith('f')) return 'Female';

                return 'Other';
            },

            filterLabel() {
                switch (this.reportType) {
                    case 'gender':
                        return this.gender ? `Gender - ${this.gender}` : 'Gender';
                    case 'pre-class':
                        return 'Pre-Class Students';
                    case 'border':
                        return 'Boarding Students';
                    case 'alumni':
                        return 'Alumni';
                    default:
                        return 'All Students';
                }
            },

            buildReportTitle() {
                const label = this.filterLabel();

                return label === 'All Students' ? 'Student List' : `Student List - ${label}`;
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
                // schoolLogo, signature, title, currencyName
                this.reportHeader = this.unwrapObject(response.data);
                return this.reportHeader;
            },

            applyFilter(students) {
                switch (this.reportType) {
                    case 'gender':
                        return students.filter(
                            (item) => this.normalizeGender(pick(item, 'gender', 'Gender')) === this.gender
                        );

                    case 'pre-class':
                        return students.filter((item) =>
                            isTrue(pick(item, 'isPreClassStudent', 'IsPreClassStudent'))
                        );

                    case 'border':
                        return students.filter((item) =>
                            isTrue(pick(item, 'isBoarder', 'IsBoarder'))
                        );

                    case 'alumni':
                        return students.filter((item) =>
                            isTrue(pick(item, 'isAlumni', 'IsAlumni'))
                        );

                    default:
                        return students;
                }
            },

            async getReportData() {
                if (this.isLoading) return;

                if (this.reportType === 'gender' && !this.gender) {
                    this.toastHandler('warning', 'Please select a gender.');
                    return;
                }

                this.isLoading = true;

                try {
                    this.reportPath = this.reportPathConfig.studentsReportPath;

                    const [studentsResponse, headerObj, showSignature] = await Promise.all([
                        axios.get(this.endpoints.students),
                        this.getReportHeader(),
                        this.getSchoolProfile(),
                    ]);

                    const reportDetails = this.applyFilter(this.unwrapList(studentsResponse.data));

                    if (!reportDetails.length) {
                        this.reportData = [];
                        this.showReport = false;
                        this.toastHandler('warning', `No students found for "${this.filterLabel()}".`);
                        return;
                    }

                    const formattedRows = reportDetails
                        .map((item) => ({
                            ...item,
                            studentIdentifier:
                                pick(item, 'studentIdentifier', 'StudentIdentifier') ||
                                pick(item, 'indexNumber', 'IndexNumber'),
                            fullName: this.fullName(item),
                            genderLabel: this.normalizeGender(pick(item, 'gender', 'Gender')),
                            dateOfBirth: isoDate(pick(item, 'dateOfBirth', 'DateOfBirth')),
                            admissionDate: isoDate(pick(item, 'admissionDate', 'AdmissionDate')),
                            className: pick(item, 'className', 'ClassName'),
                            statusName: pick(item, 'statusName', 'StatusName'),
                            boardingLabel: isTrue(pick(item, 'isBoarder', 'IsBoarder')) ? 'Boarder' : 'Day',
                            phoneNumber:
                                pick(item, 'contactNumber', 'ContactNumber') ||
                                pick(item, 'phoneNumber', 'PhoneNumber'),
                            academicYearName: pick(item, 'academicYearName', 'AcademicYearName'),
                        }))
                        // Sort by class, then student name.
                        .sort(
                            (a, b) =>
                                String(a.className).localeCompare(String(b.className)) ||
                                String(a.fullName).localeCompare(String(b.fullName))
                        )
                        .map((item, index) => ({ ...item, rowNumber: index + 1 }));

                    const genderCounts = formattedRows.reduce(
                        (counts, item) => {
                            counts[item.genderLabel] = (counts[item.genderLabel] || 0) + 1;
                            return counts;
                        },
                        {}
                    );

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
                        maleCount: genderCounts.Male || 0,
                        femaleCount: genderCounts.Female || 0,
                        otherCount: genderCounts.Other || 0,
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
            reportType(value) {
                // Wait until a gender is picked before running that report.
                if (value === 'gender' && !this.gender) return;

                this.getReportData();
            },

            gender() {
                if (this.reportType !== 'gender') return;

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
