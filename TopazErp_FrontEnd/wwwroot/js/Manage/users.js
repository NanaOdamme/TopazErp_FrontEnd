/* global Vue, axios, Swal */
// ---------------------------------------------------------------------------
// Users page controller — Vue 2 (options API) and Vue 3 compatible.
//
// Endpoints (ManageController):
//   GET  /Manage/GetAllUsers?pageNo=&pageSize=   -> AllUsersResponse
//   POST /Manage/CreateUser                      -> BaseApiResponse
//   POST /Manage/UpdateUser                      -> BaseApiResponse
//   GET  /Manage/DeleteUser?id=                  -> BaseApiResponse
//   GET  /Manage/GetAllRoles                     -> role lookup (names)
//
// Roles travel as NAMES, not ids — this mirrors the server DTO
// (RoleNames: string[]) which is ABP's IdentityUserCreateDto/UpdateDto shape:
//   { id, userName, name, surname, emailAddress, isActive, fullName, roleNames }
// ---------------------------------------------------------------------------
(function () {
    'use strict';

    const hasSwal = typeof Swal !== 'undefined';

    // Mirrors the server-side attributes:
    //   [StringLength(AbpUserBase.MaxUserNameLength)]   = 256
    //   [StringLength(AbpUserBase.MaxNameLength)]       = 64
    //   [StringLength(AbpUserBase.MaxSurnameLength)]    = 64
    //   [StringLength(AbpUserBase.MaxEmailAddressLength)] = 256
    const LIMITS = {
        userName: 256,
        name: 64,
        surname: 64,
        emailAddress: 256,
        password: 128
    };

    const MIN_PASSWORD_LENGTH = 8;

    const unwrapResult = (body) => (body && body.result !== undefined ? body.result : body);

    /** Best-effort success read: your BaseApiResponse variant decides the shape. */
    const isSuccess = (body) => {
        if (!body) return false;
        if (body.success === true) return true;
        if (body.success === false) return false;
        if (body.code !== undefined) return Number(body.code) === 200;
        if (body.status !== undefined) return Number(body.status) === 200;
        if (body.error) return false;
        if (body.result && typeof body.result === 'object' && body.result.code !== undefined) {
            return Number(body.result.code) === 200;
        }
        return true;
    };

    const failureMessage = (body, fallback) => {
        if (!body) return fallback;
        const inner = body.result && typeof body.result === 'object' ? body.result : {};
        return body.error?.message || body.error?.details ||
            body.message || body.detail || body.title ||
            inner.message || fallback;
    };

    const asText = (v) => (v === null || v === undefined ? '' : String(v));

    const app = Vue.createApp({
        data() {
            return {
                // ---- lists ---------------------------------------------------
                userList: [],
                rolesById: Object.create(null),
                rolesLoaded: false,
                rolesError: false,

                // ---- loading / errors ---------------------------------------
                isShimmerLoading: false,
                isLoading: false,
                usersError: false,
                deletingId: null,

                // ---- page filter state (client side, current page only) ------
                search: '',
                statusFilter: 'all',   // 'all' | 'active' | 'inactive'

                // ---- pagination ----------------------------------------------
                pageNo: 1,
                pageSize: 10,
                totalCount: 0,
                totalPages: 0,
                lowerBound: 0,
                upperBound: 0,

                // ---- modal ('create' | 'view' | 'edit') ----------------------
                modalOpen: false,
                modalMode: 'create',
                showPassword: false,
                roleSearch: '',
                allowUnknownRoleDrop: false,

                minPasswordLength: MIN_PASSWORD_LENGTH,
                limits: LIMITS,

                form: this.createEmptyForm(),
                errors: this.createEmptyErrors()
            };
        },

        computed: {
            isCreate() { return this.modalMode === 'create'; },
            isView() { return this.modalMode === 'view'; },
            isEdit() { return this.modalMode === 'edit'; },

            modalTitle() {
                if (this.isCreate) return 'New user';
                if (this.isView) return 'User details';
                return 'Edit user';
            },

            modalSubtitle() {
                if (this.isCreate) return 'Create an account and choose its roles.';
                if (this.isView) return 'Read-only view of this account.';
                return 'Change the account details or its roles.';
            },

            isFiltering() {
                return this.search.trim() !== '' || this.statusFilter !== 'all';
            },

            filteredUsers() {
                const term = this.search.trim().toLowerCase();

                return this.userList.filter((user) => {
                    if (this.statusFilter === 'active' && !user.isActive) return false;
                    if (this.statusFilter === 'inactive' && user.isActive) return false;
                    if (!term) return true;

                    const haystack = [
                        user.fullName, user.name, user.surname, user.userName,
                        user.emailAddress, this.userRoles(user).join(' ')
                    ].filter(Boolean).join(' ').toLowerCase();

                    return haystack.indexOf(term) !== -1;
                });
            },

            /**
             * Roles offered in the picker. Create excludes `admin` so a new
             * account is not silently granted full rights; view/edit show every
             * role, otherwise a user who already holds `admin` would appear to
             * have a role that is not listed — and saving would drop it.
             */
            roleOptions() {
                const all = Object.keys(this.rolesById)
                    .map((id) => this.rolesById[id])
                    .filter((role) => role && role.name);

                const list = this.isCreate
                    ? all.filter((role) => String(role.name).toLowerCase() !== 'admin')
                    : all;

                return list.sort((a, b) => asText(a.name).localeCompare(asText(b.name)));
            },

            visibleRoles() {
                const term = this.roleSearch.trim().toLowerCase();
                if (!term) return this.roleOptions;

                return this.roleOptions.filter((role) =>
                    `${role.name || ''} ${role.displayName || ''}`.toLowerCase().indexOf(term) !== -1);
            },

            /**
             * Role ids on the record that the role lookup could not resolve.
             * These are dropped from roleNames (there is no name to send), so
             * they must be acknowledged before an update can proceed.
             */
            unknownRoleIds() {
                return this.isCreate ? [] : (this.form.unknownRoleIds || []);
            },

            /**
             * UpdateUser replaces the role set wholesale, so a role we cannot
             * resolve would be silently revoked. Block saving until the user
             * has explicitly accepted that.
             */
            saveBlockedByUnknownRoles() {
                return this.isEdit && this.unknownRoleIds.length > 0 && !this.allowUnknownRoleDrop;
            },

            canSubmit() {
                if (this.isLoading) return false;
                if (this.isView) return false;
                if (this.saveBlockedByUnknownRoles) return false;
                if (this.isCreate && !this.rolesLoaded) return false;
                return true;
            },

            canCreate() {
                return this.rolesLoaded && !this.isLoading;
            }
        },

        methods: {
            createEmptyForm() {
                return {
                    id: null,
                    name: '',
                    surname: '',
                    userName: '',
                    emailAddress: '',
                    password: '',
                    confirmPassword: '',
                    isActive: true,
                    roleNames: [],
                    // Role ids the lookup could not resolve. Kept so the user is
                    // told they will be revoked, instead of disappearing silently.
                    unknownRoleIds: []
                };
            },

            createEmptyErrors() {
                return {
                    name: '', surname: '', userName: '', emailAddress: '',
                    password: '', confirmPassword: ''
                };
            },

            // =================================================================
            // Display helpers
            // =================================================================
            fullName(user) {
                if (!user) return '';
                const composed = [user.name, user.surname].filter(Boolean).join(' ').trim();
                return composed || user.fullName || user.userName || 'Unnamed user';
            },

            initials(user) {
                if (!user) return '?';
                const source = [user.name, user.surname].filter(Boolean).join(' ').trim()
                    || user.fullName || user.userName || '';
                const parts = source.split(/\s+/).filter(Boolean);

                if (!parts.length) return '?';
                if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
                return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
            },

            formatDate(value) {
                if (!value) return '—';

                let date;
                const ms = /\/Date\((-?\d+)/.exec(String(value));
                if (ms) {
                    date = new Date(Number(ms[1]));
                } else if (/^\d{4}-\d{2}-\d{2}T/.test(String(value))) {
                    date = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(String(value)) ? value : `${value}Z`);
                } else {
                    date = new Date(value);
                }

                if (Number.isNaN(date.getTime())) return asText(value);
                return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
            },

            roleNameForId(id) {
                const role = this.rolesById[String(id)];
                return role ? role.name : null;
            },

            /** Display labels for the table — names come from the lookup. */
            userRoles(user) {
                const rows = Array.isArray(user && user.roles) ? user.roles : [];
                return rows.map((row) => {
                    const id = row && (row.roleId ?? row.id);
                    const role = this.rolesById[String(id)];
                    return role ? (role.displayName || role.name) : `Role #${id}`;
                });
            },

            // =================================================================
            // Data loading
            // =================================================================
            async getUsers() {
                this.isShimmerLoading = true;
                this.usersError = false;

                try {
                    const response = await axios.get('/Manage/GetAllUsers', {
                        params: { pageNo: this.pageNo, pageSize: this.pageSize }
                    });

                    const result = unwrapResult(response.data) || {};
                    const rows = Array.isArray(result.data) ? result.data : [];

                    this.userList = rows.map((user) => ({
                        ...user,
                        isActive: user.isActive === true,
                        roles: Array.isArray(user.roles) ? user.roles : []
                    }));

                    this.totalCount = Number(result.totalCount) || 0;
                    this.totalPages = Number(result.totalPages) || 0;
                    this.lowerBound = Number(result.lowerBound) || 0;
                    this.upperBound = Number(result.upperBound) || 0;

                    if (result.pageNo) this.pageNo = Number(result.pageNo) || this.pageNo;
                } catch (error) {
                    this.usersError = true;
                    this.userList = [];
                    this.totalCount = 0;
                    this.totalPages = 0;
                    this.lowerBound = 0;
                    this.upperBound = 0;
                    console.error(error);
                    this.toastHandler('error', 'Unable to retrieve users.');
                } finally {
                    this.isShimmerLoading = false;
                }
            },

            async getRoles() {
                this.rolesError = false;

                try {
                    const response = await axios.get('/Manage/GetAllRoles', {
                        params: { pageNo: 1, pageSize: 1000 }
                    });

                    const result = unwrapResult(response.data) || {};
                    const rows = Array.isArray(result.data)
                        ? result.data
                        : (Array.isArray(result) ? result : []);

                    const map = Object.create(null);
                    rows.forEach((role) => {
                        if (role && role.id !== undefined && role.id !== null) {
                            map[String(role.id)] = role;
                        }
                    });

                    this.rolesById = map;
                    this.rolesLoaded = true;
                } catch (error) {
                    this.rolesError = true;
                    this.rolesLoaded = false;
                    this.rolesById = Object.create(null);
                    console.error(error);
                    this.toastHandler('error', 'Unable to retrieve roles.');
                }
            },

            async changePage(page) {
                if (page < 1) return;
                if (this.totalPages && page > this.totalPages) return;
                if (page === this.pageNo) return;

                this.pageNo = page;
                await this.getUsers();
            },

            resetFilters() {
                this.search = '';
                this.statusFilter = 'all';
            },

            // =================================================================
            // Modal
            // =================================================================
            fillFormFrom(user) {
                // roleIds -> roleNames. Ids the lookup cannot resolve are kept
                // separately so the dialog can warn before they are revoked.
                const rows = Array.isArray(user.roles) ? user.roles : [];
                const roleNames = [];
                const unknownRoleIds = [];

                rows.forEach((row) => {
                    const id = row && (row.roleId ?? row.id);
                    if (id === undefined || id === null) return;

                    const name = this.roleNameForId(id);
                    if (name) roleNames.push(name);
                    else unknownRoleIds.push(String(id));
                });

                this.form = {
                    id: user.id ?? null,
                    name: user.name || '',
                    surname: user.surname || '',
                    userName: user.userName || '',
                    emailAddress: user.emailAddress || '',
                    password: '',
                    confirmPassword: '',
                    isActive: user.isActive === true,
                    roleNames,
                    unknownRoleIds
                };

                this.errors = this.createEmptyErrors();
                this.roleSearch = '';
                this.showPassword = false;
                this.allowUnknownRoleDrop = false;
            },

            openCreate() {
                if (!this.rolesLoaded) {
                    this.toastHandler('error', 'Roles must load before a user can be created.');
                    return;
                }

                this.modalMode = 'create';
                this.form = this.createEmptyForm();
                this.errors = this.createEmptyErrors();
                this.roleSearch = '';
                this.showPassword = false;
                this.allowUnknownRoleDrop = false;
                this.modalOpen = true;

                this.$nextTick(() => this.$refs.firstField?.focus());
            },

            openView(user) {
                if (!user) return;
                this.modalMode = 'view';
                this.fillFormFrom(user);
                this.modalOpen = true;
            },

            openEdit(user) {
                if (!user) return;
                this.modalMode = 'edit';
                this.fillFormFrom(user);
                this.modalOpen = true;
            },

            switchToEdit() {
                if (!this.isView) return;
                this.modalMode = 'edit';
                this.$nextTick(() => this.$refs.firstField?.focus());
            },

            closeModal() {
                if (this.isLoading) return;
                this.modalOpen = false;
                this.form = this.createEmptyForm();
                this.errors = this.createEmptyErrors();
                this.showPassword = false;
                this.allowUnknownRoleDrop = false;
            },

            // =================================================================
            // Validation
            // =================================================================
            validateForm() {
                const form = this.form;
                const errors = this.createEmptyErrors();
                const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

                const name = form.name.trim();
                const surname = form.surname.trim();
                const userName = form.userName.trim();
                const email = form.emailAddress.trim();

                if (!name) errors.name = 'First name is required.';
                else if (name.length > LIMITS.name) errors.name = `First name must be ${LIMITS.name} characters or fewer.`;

                if (!surname) errors.surname = 'Last name is required.';
                else if (surname.length > LIMITS.surname) errors.surname = `Last name must be ${LIMITS.surname} characters or fewer.`;

                if (!userName) {
                    errors.userName = 'Username is required.';
                } else if (userName.length > LIMITS.userName) {
                    errors.userName = `Username must be ${LIMITS.userName} characters or fewer.`;
                } else if (!/^[a-zA-Z0-9._@-]{3,}$/.test(userName)) {
                    errors.userName = 'Use at least 3 characters: letters, digits, dot, underscore, dash or @.';
                }

                if (!email) {
                    errors.emailAddress = 'Email is required.';
                } else if (email.length > LIMITS.emailAddress) {
                    errors.emailAddress = `Email must be ${LIMITS.emailAddress} characters or fewer.`;
                } else if (!emailPattern.test(email)) {
                    errors.emailAddress = 'Enter a valid email address.';
                }

                if (this.isCreate) {
                    if (!form.password) {
                        errors.password = 'Password is required.';
                    } else if (form.password.length < MIN_PASSWORD_LENGTH) {
                        errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
                    } else if (form.password.length > LIMITS.password) {
                        errors.password = `Password must be ${LIMITS.password} characters or fewer.`;
                    }

                    if (!form.confirmPassword) {
                        errors.confirmPassword = 'Confirm the password.';
                    } else if (form.password !== form.confirmPassword) {
                        errors.confirmPassword = 'Passwords do not match.';
                    }
                }

                this.errors = errors;

                const order = ['name', 'surname', 'userName', 'emailAddress', 'password', 'confirmPassword'];
                const ids = ['usrName', 'usrSurname', 'usrUserName', 'usrEmail', 'usrPassword', 'usrConfirm'];
                const firstError = order.find((key) => errors[key]);

                if (firstError) {
                    const el = document.getElementById(ids[order.indexOf(firstError)]);
                    if (el) el.focus();
                    return false;
                }

                return true;
            },

            // =================================================================
            // Save (create + update)
            // =================================================================
            saveUser() {
                if (!this.canSubmit) return;
                if (!this.validateForm()) return;
                return this.isEdit ? this.updateUser() : this.createUser();
            },

            async createUser() {
                if (this.isLoading) return;

                this.isLoading = true;

                try {
                    const payload = {
                        name: this.form.name.trim(),
                        surname: this.form.surname.trim(),
                        userName: this.form.userName.trim(),
                        emailAddress: this.form.emailAddress.trim(),
                        isActive: this.form.isActive === true,
                        password: this.form.password,
                        // Role NAMES, matching RoleNames: string[]
                        roleNames: [...this.form.roleNames]
                    };

                    const response = await axios.post('/Manage/CreateUser', payload);
                    const body = response.data;

                    if (!isSuccess(body)) {
                        this.toastHandler('warning', failureMessage(body, 'Unable to create user.'));
                        return;
                    }

                    this.closeModalForcefully();
                    this.toastHandler('success', failureMessage(body, 'User created.'));

                    this.pageNo = 1;
                    await this.getUsers();
                } catch (error) {
                    const data = error && error.response && error.response.data;
                    console.error(error);
                    this.toastHandler('error', failureMessage(data, 'Unable to create user.'));
                } finally {
                    this.isLoading = false;
                }
            },

            async updateUser() {
                if (this.isLoading) return;

                this.isLoading = true;

                try {
                    const name = this.form.name.trim();
                    const surname = this.form.surname.trim();

                    const payload = {
                        id: this.form.id,
                        userName: this.form.userName.trim(),
                        name,
                        surname,
                        emailAddress: this.form.emailAddress.trim(),
                        isActive: this.form.isActive === true,
                        // FullName is on the DTO; the server may recompute it, but
                        // sending it keeps a blank from being written over the value.
                        fullName: `${name} ${surname}`.trim(),
                        roleNames: [...this.form.roleNames]
                    };

                    const response = await axios.post('/Manage/UpdateUser', payload);
                    const body = response.data;

                    if (!isSuccess(body)) {
                        this.toastHandler('warning', failureMessage(body, 'Unable to update user.'));
                        return;
                    }

                    this.closeModalForcefully();
                    this.toastHandler('success', failureMessage(body, 'User updated.'));

                    await this.getUsers();
                } catch (error) {
                    const data = error && error.response && error.response.data;
                    console.error(error);
                    this.toastHandler('error', failureMessage(data, 'Unable to update user.'));
                } finally {
                    this.isLoading = false;
                }
            },

            /** Closes the dialog even while isLoading is true (post-save). */
            closeModalForcefully() {
                this.modalOpen = false;
                this.form = this.createEmptyForm();
                this.errors = this.createEmptyErrors();
                this.showPassword = false;
                this.allowUnknownRoleDrop = false;
            },

            // =================================================================
            // Delete
            // =================================================================
            async confirmDelete(user) {
                if (!user || this.deletingId !== null) return;

                const label = user.userName || this.fullName(user);

                if (hasSwal) {
                    const result = await Swal.fire({
                        title: 'Delete user?',
                        html: `<p style="text-align:left"><strong>${escapeHtml(label)}</strong> will be removed and can no longer sign in.</p>`,
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonText: 'Yes, delete',
                        cancelButtonText: 'Cancel',
                        confirmButtonColor: '#dc2626',
                        cancelButtonColor: '#64748b',
                        reverseButtons: true,
                        focusCancel: true
                    });

                    if (!result.isConfirmed) return;
                } else if (!window.confirm(`Delete user "${label}"?`)) {
                    return;
                }

                await this.deleteUser(user.id);
            },

            async deleteUser(id) {
                if (this.deletingId !== null) return;

                this.deletingId = id;

                try {
                    const response = await axios.get('/Manage/DeleteUser', { params: { id } });
                    const body = response.data;

                    if (!isSuccess(body)) {
                        this.toastHandler('error', failureMessage(body, 'Unable to delete user.'));
                        return;
                    }

                    this.toastHandler('success', failureMessage(body, 'User deleted.'));

                    if (this.userList.length === 1 && this.pageNo > 1) {
                        this.pageNo -= 1;
                    }

                    await this.getUsers();
                } catch (error) {
                    const data = error && error.response && error.response.data;
                    console.error(error);
                    this.toastHandler('error', failureMessage(data, 'Unable to delete user.'));
                } finally {
                    this.deletingId = null;
                }
            },

            // =================================================================
            // Toast
            // =================================================================
            toastHandler(type, message) {
                if (!hasSwal) {
                    console.log(`[${type}] ${message}`);
                    return;
                }

                Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: type === 'error' ? 'error' : type === 'warning' ? 'warning' : 'success',
                    title: message,
                    showConfirmButton: false,
                    timer: 4000,
                    timerProgressBar: true
                });
            }
        },

        async created() {
            await Promise.all([
                this.getRoles(),
                this.getUsers()
            ]);
        },

        mounted() {
            this.__onKeydown = (event) => {
                if (event.key === 'Escape' && this.modalOpen) {
                    event.preventDefault();
                    this.closeModal();
                }
            };
            window.addEventListener('keydown', this.__onKeydown);
        },

        unmounted() {
            if (this.__onKeydown) window.removeEventListener('keydown', this.__onKeydown);
        },

        // Vue 2 hook name
        beforeDestroy() {
            if (this.__onKeydown) window.removeEventListener('keydown', this.__onKeydown);
        }
    });

    function escapeHtml(value) {
        return asText(value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    if (app && typeof app.mount === 'function') {
        app.mount('#app');
    }
})();
