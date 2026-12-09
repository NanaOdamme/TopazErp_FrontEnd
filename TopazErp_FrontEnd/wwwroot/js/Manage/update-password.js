(() => {
    'use strict';

    const errorMessage = value => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return '';

        if (value.success === false || value.Success === false) {
            const error = value.error ?? value.Error ?? value.message ?? value.Message;
            if (error && typeof error === 'object') {
                return String(error.message ?? error.Message ?? 'Unable to change password.');
            }
            return String(error || 'Unable to change password.');
        }

        for (const field of ['result', 'Result', 'data', 'Data']) {
            const message = errorMessage(value[field]);
            if (message) return message;
        }
        return '';
    };

    const confirmedSuccess = response => {
        if (!response || typeof response !== 'object' || Array.isArray(response)) return false;
        if (response.success !== true && response.Success !== true) return false;
        if (response.result === false || response.Result === false) return false;
        return !errorMessage(response);
    };

    const app = Vue.createApp({
        data() {
            return {
                currentPassword: '',
                newPassword: '',
                confirmPassword: '',
                showCurrent: false,
                showNew: false,
                showConfirm: false,
                saving: false,
                error: '',
                success: '',
                errors: {
                    currentPassword: '',
                    newPassword: '',
                    confirmPassword: ''
                }
            };
        },
        computed: {
            passwordRequirements() {
                return [
                    { key: 'length', label: 'At least 10 characters', met: this.newPassword.length >= 10 },
                    { key: 'lowercase', label: 'Lowercase letter', met: /[a-z]/.test(this.newPassword) },
                    { key: 'uppercase', label: 'Uppercase letter', met: /[A-Z]/.test(this.newPassword) },
                    { key: 'number', label: 'Number', met: /\d/.test(this.newPassword) },
                    { key: 'special', label: 'Special character', met: /[!@#$%^&*()\-_=+{};:,<.>]/.test(this.newPassword) }
                ];
            }
        },
        methods: {
            toastHandler(type, message) {
                if (typeof Swal === 'undefined') {
                    return Promise.resolve();
                }

                return Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: type,
                    title: message,
                    showConfirmButton: false,
                    timer: 2000,
                    timerProgressBar: true
                });
            },
            clearError(field) {
                this.errors[field] = '';
                this.error = '';
                this.success = '';
            },
            validateNewPassword() {
                this.clearError('newPassword');
                if (!this.newPassword) {
                    this.errors.newPassword = 'New password is required.';
                } else if (!this.passwordRequirements.every(requirement => requirement.met)) {
                    this.errors.newPassword = 'Your password must meet all the requirements below.';
                }
                if (this.confirmPassword) this.validateConfirmPassword();
            },
            validateConfirmPassword() {
                this.clearError('confirmPassword');
                if (!this.confirmPassword) {
                    this.errors.confirmPassword = 'Please confirm your new password.';
                } else if (this.confirmPassword !== this.newPassword) {
                    this.errors.confirmPassword = 'The new passwords do not match.';
                }
            },
            validateForm() {
                this.errors.currentPassword = this.currentPassword ? '' : 'Current password is required.';
                this.validateNewPassword();
                this.validateConfirmPassword();

                const firstInvalid = ['currentPassword', 'newPassword', 'confirmPassword']
                    .find(field => this.errors[field]);
                if (firstInvalid) {
                    this.$nextTick(() => this.$refs[firstInvalid]?.focus());
                    return false;
                }
                return true;
            },
            async changePassword() {
                if (this.saving) return;

                this.error = '';
                this.success = '';

                if (!this.validateForm()) {
                    this.toastHandler('warning', 'Please correct the highlighted fields.');
                    return;
                }

                this.saving = true;
                try {
                    // MVC's ordinary complex-model binding reads form fields without
                    // requiring a [FromBody] change to the supplied controller action.
                    const form = new URLSearchParams();
                    form.append('CurrentPassword', this.currentPassword);
                    form.append('NewPassword', this.newPassword);

                    const token = this.$refs.passwordForm?.querySelector('input[name="__RequestVerificationToken"]');
                    if (token?.value) form.append('__RequestVerificationToken', token.value);

                    const response = await axios.post('/Manage/ChangePassword', form, {
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }
                    });

                    const message = errorMessage(response.data);
                    if (message) throw new Error(message);
                    if (!confirmedSuccess(response.data)) {
                        throw new Error('The server did not confirm the password was changed. Check your account before retrying.');
                    }

                    this.currentPassword = '';
                    this.newPassword = '';
                    this.confirmPassword = '';
                    this.showCurrent = false;
                    this.showNew = false;
                    this.showConfirm = false;
                    this.success = 'Your password was changed successfully. Redirecting to login...';
                    await this.toastHandler('success', this.success);
                    window.location.assign('/Account/Login');
                } catch (error) {
                    const response = error.response?.data;
                    this.error = errorMessage(response)
                        || response?.error?.message
                        || response?.message
                        || error.message
                        || 'Unable to change password.';
                    this.toastHandler('error', this.error);
                } finally {
                    this.saving = false;
                }
            }
        },
        beforeUnmount() {
            this.currentPassword = '';
            this.newPassword = '';
            this.confirmPassword = '';
        }
    });

    app.mount('#app');
})();
