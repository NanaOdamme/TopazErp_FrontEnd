(() => {
    'use strict';

    const pick = (object, ...keys) => {
        for (const key of keys) {
            if (object && object[key] !== undefined && object[key] !== null) {
                return object[key];
            }
        }
        return '';
    };

    const hasField = (object, ...keys) => {
        return keys.some(key => object && Object.prototype.hasOwnProperty.call(object, key));
    };

    const text = value => String(value ?? '').trim();

    const safeId = value => {
        if (typeof value === 'number') {
            return Number.isSafeInteger(value) && value > 0;
        }

        const id = text(value);
        return /^[1-9]\d*$/.test(id) && BigInt(id) <= 9223372036854775807n;
    };

    const responseError = value => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return '';

        if (value.success === false || value.Success === false) {
            const error = value.error ?? value.Error ?? value.message ?? value.Message;
            if (error && typeof error === 'object') {
                return text(error.message ?? error.Message) || 'The request failed.';
            }
            return text(error) || 'The request failed.';
        }

        for (const field of ['result', 'Result', 'data', 'Data']) {
            const error = responseError(value[field]);
            if (error) return error;
        }
        return '';
    };

    const confirmedSuccess = response => {
        if (!response || typeof response !== 'object' || Array.isArray(response)) return false;
        if (response.success !== true && response.Success !== true) return false;
        if (response.result === false || response.Result === false) return false;
        return !responseError(response);
    };

    const formatDate = value => {
        if (!value || String(value).startsWith('0001-01-01')) return '—';
        const date = new Date(value);
        return Number.isNaN(date.getTime())
            ? text(value)
            : date.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
    };

    const emptyForm = () => ({ name:'', surname:'', userName:'', emailAddress:'' });

    const app = Vue.createApp({
        data() {
            return {
                user: null,
                rawUser: null,
                loading: false,
                saving: false,
                error: '',
                editorOpen: false,
                editorError: '',
                form: emptyForm(),
                requestSeq: 0
            };
        },
        methods: {
            toastHandler(type, message) {
                if (typeof Swal === 'undefined') return;
                Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: type,
                    title: message,
                    showConfirmButton: false,
                    timer: 4000,
                    timerProgressBar: true
                });
            },

            async getUser() {
                if (this.loading || this.saving) return;
                this.loading = true;
                this.error = '';
                const seq = ++this.requestSeq;

                try {
                    const response = await axios.get('/Manage/GetCurrentUser');
                    if (seq !== this.requestSeq) return;

                    const body = response.data;
                    const error = responseError(body);
                    if (error) throw new Error(error);
                    if (!confirmedSuccess(body)) throw new Error('Unable to verify the current user response.');

                    const result = body.result ?? body.Result;
                    if (!result || typeof result !== 'object' || Array.isArray(result)) {
                        throw new Error('The current user response was empty or invalid.');
                    }

                    const id = pick(result, 'id', 'Id');
                    const active = pick(result, 'isActive', 'IsActive');
                    if (!safeId(id) || typeof active !== 'boolean') {
                        throw new Error('The current user ID or account status is invalid.');
                    }

                    const roles = pick(result, 'roleNames', 'RoleNames');
                    const lastLogin = pick(result, 'lastLoginTime', 'LastLoginTime');
                    this.rawUser = result;
                    this.user = {
                        id,
                        fullName: text(pick(result, 'fullName', 'FullName')),
                        name: text(pick(result, 'name', 'Name')),
                        surname: text(pick(result, 'surname', 'Surname')),
                        userName: text(pick(result, 'userName', 'UserName')),
                        emailAddress: text(pick(result, 'emailAddress', 'EmailAddress')),
                        isActive: active,
                        roles: Array.isArray(roles) ? roles.filter(role => typeof role === 'string') : [],
                        rolesAvailable: Array.isArray(roles),
                        creationTime: formatDate(pick(result, 'creationTime', 'CreationTime')),
                        lastLoginTime: lastLogin ? formatDate(lastLogin) : 'Never'
                    };
                } catch (error) {
                    if (seq !== this.requestSeq) return;
                    this.rawUser = null;
                    this.user = null;
                    this.error = responseError(error.response?.data)
                        || error.response?.data?.error?.message
                        || error.response?.data?.message
                        || error.message
                        || 'Unable to retrieve your profile.';
                } finally {
                    if (seq === this.requestSeq) this.loading = false;
                }
            },

            openEditor() {
                if (!this.user || !this.rawUser || this.saving) return;

                // Keep original audit fields when using the existing general UpdateUser DTO.
                if (!hasField(this.rawUser, 'creationTime', 'CreationTime')
                    || !pick(this.rawUser, 'creationTime', 'CreationTime')
                    || !hasField(this.rawUser, 'lastLoginTime', 'LastLoginTime')) {
                    this.toastHandler('warning', 'Profile data is incomplete. Reload it before editing.');
                    this.error = 'Profile data is incomplete; the original creation and last-login fields are required for an update.';
                    return;
                }

                this.form = {
                    name: this.user.name,
                    surname: this.user.surname,
                    userName: this.user.userName,
                    emailAddress: this.user.emailAddress
                };
                this.editorError = '';
                this.editorOpen = true;
                this.$nextTick(() => this.$refs.profileName?.focus());
            },

            closeEditor() {
                if (this.saving) return;
                const wasOpen = this.editorOpen;
                this.editorOpen = false;
                this.editorError = '';
                this.form = emptyForm();
                if (wasOpen) this.$nextTick(() => this.$refs.editButton?.focus());
            },

            async updateProfile() {
                if (this.saving || !this.user || !this.rawUser) return;
                this.editorError = '';

                const name = text(this.form.name);
                const surname = text(this.form.surname);
                const userName = text(this.form.userName);
                const emailAddress = text(this.form.emailAddress);

                if (!name || !surname || !userName || !emailAddress) {
                    this.editorError = 'Complete all required fields.';
                    this.toastHandler('warning', this.editorError);
                    return;
                }
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress)) {
                    this.editorError = 'Enter a valid email address.';
                    this.toastHandler('warning', this.editorError);
                    return;
                }

                const payload = {
                    id: this.user.id,
                    name,
                    surname,
                    userName,
                    emailAddress,
                    isActive: this.user.isActive,
                    fullName: pick(this.rawUser, 'fullName', 'FullName'),
                    creationTime: pick(this.rawUser, 'creationTime', 'CreationTime'),
                    lastLoginTime: this.rawUser.lastLoginTime ?? this.rawUser.LastLoginTime ?? null,
                    roleNames: null
                };

                this.saving = true;
                try {
                    const response = await axios.post('/Manage/UpdateUser', payload);
                    const error = responseError(response.data);
                    if (error) throw new Error(error);
                    if (!confirmedSuccess(response.data)) {
                        throw new Error('The server did not confirm the update. Refresh your profile before retrying.');
                    }

                    this.saving = false;
                    this.closeEditor();
                    this.toastHandler('success', 'Profile updated successfully.');
                    await this.getUser();
                } catch (error) {
                    this.editorError = responseError(error.response?.data)
                        || error.response?.data?.error?.message
                        || error.response?.data?.message
                        || error.message
                        || 'Unable to update your profile.';
                    this.toastHandler('error', this.editorError);
                } finally {
                    this.saving = false;
                }
            }
        },
        async mounted() {
            await this.getUser();
        }
    });

    app.use(WSelectPlugin);
    app.mount('#app');
})();
