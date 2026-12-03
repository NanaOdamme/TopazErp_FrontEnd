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
                reportType: 'all',
                reportData: [],
                reportTitle: '',
                viewerColor: '#0645e7',
                showReport: false,
                reportHeader: {},
                schoolProfile: {},
                showSignature: false,
                reportPath: '',
                reportPathConfig: {
                    staffReportPath: '/ReportTemplates/school/staffs.html',
                },
                endpoints: {
                    staff: '/SchoolManager/GetStaffBios',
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

            // "Mr. John Kofi Mensah" — title is included when present.
            fullName(staff) {
                return [
                    pick(staff, 'titleName', 'TitleName'),
                    pick(staff, 'firstName', 'FirstName'),
                    pick(staff, 'otherName', 'OtherName'),
                    pick(staff, 'lastName', 'LastName'),
                ]
                    .filter((part) => String(part ?? '').trim() !== '')
                    .map((part) => String(part).trim())
                    .join(' ');
            },

            // Map any stored gender value ("M", "male", "F", ...) onto one of the
            // three options; anything else (including blank) is "Other".
            normalizeGender(value) {
                const gender = String(value ?? '').trim().toLowerCase();

                if (gender.startsWith('m')) return 'Male';
                if (gender.startsWith('f')) return 'Female';

                return 'Other';
            },

            isTeachingStaff(item) {
                return isTrue(pick(item, 'isTeacher', 'IsTeacher'));
            },

            filterLabel() {
                switch (this.reportType) {
                    case 'teaching':
                        return 'Teaching Staff';
                    case 'non-teaching':
                        return 'Non-Teaching Staff';
                    default:
                        return 'All Staff';
                }
            },

            buildReportTitle() {
                const label = this.filterLabel();

                return label === 'All Staff' ? 'Staff List' : `Staff List - ${label}`;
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

            applyFilter(staff) {
                switch (this.reportType) {
                    case 'teaching':
                        return staff.filter((item) => this.isTeachingStaff(item));

                    case 'non-teaching':
                        return staff.filter((item) => !this.isTeachingStaff(item));

                    default:
                        return staff;
                }
            },

            async getReportData() {
                if (this.isLoading) return;

                this.isLoading = true;

                try {
                    this.reportPath = this.reportPathConfig.staffReportPath;

                    const [staffResponse, headerObj, showSignature] = await Promise.all([
                        axios.get(this.endpoints.staff),
                        this.getReportHeader(),
                        this.getSchoolProfile(),
                    ]);

                    const reportDetails = this.applyFilter(this.unwrapList(staffResponse.data));

                    if (!reportDetails.length) {
                        this.reportData = [];
                        this.showReport = false;
                        this.toastHandler('warning', `No staff found for "${this.filterLabel()}".`);
                        return;
                    }

                    const formattedRows = reportDetails
                        .map((item) => ({
                            ...item,
                            staffIdentifier: pick(item, 'staffIdentifier', 'StaffIdentifier'),
                            fullName: this.fullName(item),
                            firstName: pick(item, 'firstName', 'FirstName'),
                            lastName: pick(item, 'lastName', 'LastName'),
                            genderLabel: this.normalizeGender(pick(item, 'gender', 'Gender')),
                            designationName: pick(item, 'designationName', 'DesignationName'),
                            staffCategory: this.isTeachingStaff(item) ? 'Teaching' : 'Non-Teaching',
                            contactNumber: pick(item, 'contactNumber', 'ContactNumber'),
                            email: pick(item, 'email', 'Email'),
                            dateOfEmployment: isoDate(pick(item, 'dateOfEmployment', 'DateOfEmployment')),
                            academicYearName: pick(item, 'academicYearName', 'AcademicYearName'),
                        }))
                        // Sort by surname, then first name.
                        .sort(
                            (a, b) =>
                                String(a.lastName).localeCompare(String(b.lastName)) ||
                                String(a.firstName).localeCompare(String(b.firstName))
                        )
                        .map((item, index) => ({ ...item, rowNumber: index + 1 }));

                    const counts = formattedRows.reduce(
                        (acc, item) => {
                            if (item.staffCategory === 'Teaching') {
                                acc.teaching += 1;
                            } else {
                                acc.nonTeaching += 1;
                            }
                            acc[item.genderLabel] = (acc[item.genderLabel] || 0) + 1;
                            return acc;
                        },
                        { teaching: 0, nonTeaching: 0 }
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
                        teachingCount: counts.teaching,
                        nonTeachingCount: counts.nonTeaching,
                        maleCount: counts.Male || 0,
                        femaleCount: counts.Female || 0,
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
            reportType() {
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
