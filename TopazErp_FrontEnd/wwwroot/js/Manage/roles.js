/* global Vue, axios, Swal */
// ---------------------------------------------------------------------------
// Roles page controller — Vue 2 (options API) and Vue 3 compatible.
//
// Template contract (all of these exist here):
//   state    -> permissionsLoaded, permissionsError, rolesError, modalOpen,
//               modalTitle, deletingId, rolePermissionsLoading,
//               rolePermissionsError, originalRoleName,
//               permissionSearch, permissionScope, collapsedGroups
//   actions  -> openCreate, closeModal, resetModal, changePage, confirmDelete,
//               isGranted, togglePermission, toggleGroup, toggleGroupCollapse,
//               isGroupCollapsed, resetPermissionFilters, grantAllShown,
//               clearAllGranted
//   computed -> grantedPermissionNames, filteredPermissions, scopeCounts,
//               permissionGroups, filteredAvailable, grantedPercent
// ---------------------------------------------------------------------------
(function () {
    'use strict';

    const hasSwal = typeof Swal !== 'undefined';

    // Vue 2 needs Vue.set to add new keys to a plain object reactively.
    function setKey(obj, key, value) {
        if (typeof Vue.set === 'function') {
            Vue.set(obj, key, value);
        } else {
            obj[key] = value;
        }
    }

    const app = Vue.createApp({
        data() {
            return {
                // --- loading / error flags -----------------------------------
                isShimmerLoading: false,
                isLoading: false,
                permissionsLoaded: false,
                permissionsError: false,
                rolesError: false,

                // --- lists ----------------------------------------------------
                roleList: [],
                permissionList: [],

                // --- active role / modal -------------------------------------
                modalOpen: false,
                modalTitle: 'Create Role',
                deletingId: null,
                originalRoleName: '',
                rolePermissionsLoading: false,
                rolePermissionsError: false,

                id: null,
                name: '',
                displayName: '',
                description: '',
                grantedPermissions: [],

                // --- permission picker state ---------------------------------
                permissionSearch: '',
                permissionScope: 'all',      // 'all' | 'granted' | 'available'
                collapsedGroups: {},

                // --- pagination ----------------------------------------------
                pageNo: 1,
                pageSize: 10,
                totalCount: 0,
                totalPages: 0,
                lowerBound: 0,
                upperBound: 0,

                errors: {
                    name: false
                }
            };
        },

        computed: {
            // Set of granted names -> O(1) lookups inside the v-for rows,
            // instead of a nested .some() scan per permission per render.
            grantedPermissionNames() {
                const names = Object.create(null);
                this.grantedPermissions.forEach(p => { if (p && p.name) names[p.name] = true; });
                return names;
            },

            filteredPermissions() {
                const term = this.permissionSearch.trim().toLowerCase();

                return this.permissionList.filter(p => {
                    if (this.permissionScope === 'granted' && !this.grantedPermissionNames[p.name]) return false;
                    if (this.permissionScope === 'available' && this.grantedPermissionNames[p.name]) return false;

                    if (!term) return true;

                    const haystack = `${p.displayName || ''} ${p.name}`.toLowerCase();
                    return haystack.indexOf(term) !== -1;
                });
            },

            // Counts follow the search term so the filter chips stay honest.
            scopeCounts() {
                const term = this.permissionSearch.trim().toLowerCase();
                const matchesSearch = (p) =>
                    !term || `${p.displayName || ''} ${p.name}`.toLowerCase().indexOf(term) !== -1;

                let granted = 0;
                this.permissionList.forEach(p => {
                    if (matchesSearch(p) && this.grantedPermissionNames[p.name]) granted += 1;
                });

                return {
                    all: term
                        ? this.permissionList.filter(matchesSearch).length
                        : this.permissionList.length,
                    granted,
                    available: (term
                        ? this.permissionList.filter(matchesSearch).length
                        : this.permissionList.length) - granted
                };
            },

            // Grouped, filtered list the template renders (dot-path grouping:
            // "users.view" -> group "users").
            permissionGroups() {
                const groups = new Map();

                this.filteredPermissions.forEach(permission => {
                    const groupKey = (permission.name.split('.')[0] || 'Other').toLowerCase();

                    if (!groups.has(groupKey)) {
                        groups.set(groupKey, {
                            key: groupKey,
                            label: groupKey.replace(/[-_]/g, ' '),
                            permissions: []
                        });
                    }

                    groups.get(groupKey).permissions.push(permission);
                });

                return Array.from(groups.values()).map(group => {
                    const grantedCount = group.permissions
                        .filter(p => this.grantedPermissionNames[p.name]).length;

                    return {
                        key: group.key,
                        label: group.label,
                        permissions: group.permissions,
                        total: group.permissions.length,
                        grantedCount,
                        state: grantedCount === 0
                            ? 'none'
                            : (grantedCount === group.permissions.length ? 'all' : 'some')
                    };
                });
            },

            filteredAvailable() {
                return this.filteredPermissions.filter(p => !this.grantedPermissionNames[p.name]);
            },

            grantedPercent() {
                if (!this.permissionList.length) return 0;
                return Math.round((this.grantedPermissions.length / this.permissionList.length) * 100);
            }
        },

        methods: {
            // =================================================================
            // Permission helpers
            // =================================================================
            isGranted(permissionName) {
                return this.grantedPermissionNames[permissionName] === true;
            },

            // Human label for a permission name: "users.view" -> "View".
            permissionLabel(permission) {
                if (permission.displayName) return permission.displayName;
                const parts = permission.name.split('.');
                const tail = parts[parts.length - 1] || permission.name;
                return tail.charAt(0).toUpperCase() + tail.slice(1).replace(/[-_]/g, ' ');
            },

            togglePermission(permission) {
                if (!permission || !permission.name || this.isLoading) return;

                if (this.isGranted(permission.name)) {
                    this.grantedPermissions =
                        this.grantedPermissions.filter(p => p.name !== permission.name);
                } else {
                    this.grantedPermissions.push({
                        name: permission.name,
                        displayName: permissionLabelFor(permission)
                    });
                }
            },

            toggleGroup(group) {
                if (!group || this.isLoading) return;

                const names = group.permissions.map(p => p.name);
                const everyGranted = group.grantedCount === group.total;

                if (everyGranted) {
                    this.grantedPermissions =
                        this.grantedPermissions.filter(p => names.indexOf(p.name) === -1);
                } else {
                    const missing = group.permissions.filter(p => !this.isGranted(p.name));
                    missing.forEach(p => {
                        this.grantedPermissions.push({
                            name: p.name,
                            displayName: permissionLabelFor(p)
                        });
                    });
                }
            },

            toggleGroupCollapse(groupKey) {
                setKey(this.collapsedGroups, groupKey, !this.collapsedGroups[groupKey]);
            },

            isGroupCollapsed(groupKey) {
                return this.collapsedGroups[groupKey] === true;
            },

            grantAllShown() {
                if (this.isLoading) return;

                this.filteredAvailable.forEach(p => {
                    if (!this.isGranted(p.name)) {
                        this.grantedPermissions.push({
                            name: p.name,
                            displayName: permissionLabelFor(p)
                        });
                    }
                });
            },

            clearAllGranted() {
                if (this.isLoading) return;
                this.grantedPermissions = [];
            },

            resetPermissionFilters() {
                this.permissionSearch = '';
                this.permissionScope = 'all';
            },

            normalizePermissions(list) {
                return (Array.isArray(list) ? list : [])
                    .filter(p => p && p.name)
                    .map(p => ({
                        name: p.name,
                        displayName: permissionLabelFor(p)
                    }));
            },

            toastHandler(type, message) {
                if (!hasSwal) return;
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

            // =================================================================
            // Data loading
            // =================================================================
            async getRoles() {
                this.isShimmerLoading = true;
                this.rolesError = false;

                try {
                    const response = await axios.get('/Manage/GetAllRoles', {
                        params: {
                            pageNo: this.pageNo,
                            pageSize: this.pageSize
                        }
                    });

                    const result = response.data && response.data.result ? response.data.result : {};

                    this.roleList = Array.isArray(result.data) ? result.data : [];
                    this.totalCount = Number(result.totalCount) || 0;
                    this.totalPages = Number(result.totalPages) || 0;
                    this.lowerBound = Number(result.lowerBound) || 0;
                    this.upperBound = Number(result.upperBound) || 0;
                } catch (error) {
                    this.rolesError = true;
                    console.error(error);
                    this.toastHandler('error', 'Unable to retrieve roles.');
                } finally {
                    this.isShimmerLoading = false;
                }
            },

            async getPermissions() {
                this.permissionsError = false;
                this.permissionsLoaded = false;

                try {
                    const response = await axios.get('/Manage/GetPermissions');
                    this.permissionList = this.normalizePermissions(response.data && response.data.result);
                    this.permissionsLoaded = true;
                } catch (error) {
                    this.permissionList = [];
                    this.permissionsError = true;
                    console.error(error);
                    this.toastHandler('error', 'Unable to retrieve permissions.');
                }
            },

            async changePage(page) {
                if (page < 1 || (this.totalPages && page > this.totalPages)) return;
                if (page === this.pageNo) return;

                this.pageNo = page;
                await this.getRoles();
            },

            // =================================================================
            // Modal lifecycle
            // =================================================================
            resetModal() {
                this.id = null;
                this.name = '';
                this.displayName = '';
                this.description = '';
                this.grantedPermissions = [];
                this.originalRoleName = '';
                this.rolePermissionsLoading = false;
                this.rolePermissionsError = false;
                this.errors.name = false;
                this.collapsedGroups = {};
                this.resetPermissionFilters();
            },

            openCreate() {
                if (!this.permissionsLoaded) return;

                this.resetModal();
                this.modalTitle = 'Create Role';
                this.modalOpen = true;

                this.$nextTick(() => this.$refs.name?.focus());
            },

            closeModal() {
                if (this.isLoading) return;

                this.modalOpen = false;
                this.resetModal();
            },

            // =================================================================
            // Create / edit / delete
            // =================================================================
            async saveRole() {
                this.errors.name = !this.name.trim();

                if (this.errors.name) {
                    this.$refs.name?.focus();
                    return;
                }

                const payload = {
                    name: this.name.trim(),
                    displayName: this.displayName.trim(),
                    description: this.description.trim(),
                    grantedPermissions: this.grantedPermissions.map(x => x.name)
                };

                this.isLoading = true;

                try {
                    if (this.id) {
                        await axios.post('/Manage/UpdateRole', {
                            ...payload,
                            id: this.id
                        });

                        this.toastHandler('success', 'Role updated.');
                    } else {
                        await axios.post('/Manage/CreateRole', payload);

                        this.toastHandler('success', 'Role created.');
                    }

                    this.modalOpen = false;
                    this.resetModal();

                    await this.getRoles();
                } catch (error) {
                    this.toastHandler(
                        'error',
                        this.id ? 'Unable to update role.' : 'Unable to create role.'
                    );

                    console.error(error);
                } finally {
                    this.isLoading = false;
                }
            },

            async initUpdate(roleInfo) {
                if (!roleInfo || this.deletingId !== null) return;

                this.resetModal();

                this.modalTitle = 'Role Details';
                this.modalOpen = true;

                this.name = roleInfo.name || '';
                this.displayName = roleInfo.displayName || '';
                this.description = roleInfo.description || '';
                this.originalRoleName = roleInfo.name || '';
                this.id = roleInfo.id;

                await this.getRolePermissions(roleInfo.name);
            },

            async getRolePermissions(roleName) {
                if (!roleName) {
                    this.grantedPermissions = [];
                    return;
                }

                this.rolePermissionsLoading = true;
                this.rolePermissionsError = false;
                this.grantedPermissions = [];

                try {
                    const response = await axios.get('/Manage/GetAllPermissionsForRole', {
                        params: { roleName }
                    });

                    this.grantedPermissions = this.normalizePermissions(response.data && response.data.result);
                } catch (error) {
                    this.rolePermissionsError = true;
                    console.error(error);
                    this.toastHandler('error', 'Unable to retrieve role permissions.');
                } finally {
                    this.rolePermissionsLoading = false;
                }
            },

            async confirmDelete(role) {
                if (!role || this.deletingId !== null) return;

                if (this.modalOpen && this.id === role.id) {
                    this.toastHandler('error', 'Close the role editor before deleting this role.');
                    return;
                }

                if (hasSwal) {
                    const result = await Swal.fire({
                        title: 'Delete role?',
                        text: `"${role.name}" will be removed and its users will lose the permissions it grants.`,
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonText: 'Yes, delete it',
                        cancelButtonText: 'Cancel',
                        confirmButtonColor: '#dc2626'
                    });

                    if (!result.isConfirmed) return;
                } else if (!window.confirm(`Delete role "${role.name}"?`)) {
                    return;
                }

                await this.deleteRole(role.id);
            },

            async deleteRole(id) {
                if (this.deletingId !== null) return;

                this.deletingId = id;
                this.rolesError = false;

                try {
                    await axios.get('/Manage/DeleteRole', {
                        params: { id }
                    });

                    this.toastHandler('success', 'Role deleted.');

                    if (this.roleList.length === 1 && this.pageNo > 1) {
                        this.pageNo -= 1;
                    }

                    await this.getRoles();
                } catch (error) {
                    this.toastHandler('error', 'Unable to delete role.');
                    console.error(error);
                } finally {
                    this.deletingId = null;
                }
            }
        },

        async created() {
            await Promise.all([
                this.getRoles(),
                this.getPermissions()
            ]);
        },

        mounted() {
            // ESC closes the editor. Listening on window avoids needing focus
            // inside the dialog, which the old keydown-on-backdrop version did.
            this.__onKeydown = (event) => {
                if (event.key === 'Escape' && this.modalOpen) {
                    event.preventDefault();
                    this.closeModal();
                }
            };
            window.addEventListener('keydown', this.__onKeydown);
        },

        beforeUnmount() {
            window.removeEventListener('keydown', this.__onKeydown);
        },

        // Vue 2 hook name
        beforeDestroy() {
            if (this.__onKeydown) window.removeEventListener('keydown', this.__onKeydown);
        }
    });

    // "users.view" -> "View" when the API gives no display name.
    function permissionLabelFor(permission) {
        if (permission.displayName) return permission.displayName;

        const parts = String(permission.name).split('.');
        const tail = parts[parts.length - 1] || permission.name;
        const words = tail.replace(/[-_]+/g, ' ').trim();

        return words.charAt(0).toUpperCase() + words.slice(1);
    }

    // Vue 2 has no .mount() returned app: call createApp result differently.
    if (app && typeof app.mount === 'function') {
        app.mount('#app');
    }
})();
