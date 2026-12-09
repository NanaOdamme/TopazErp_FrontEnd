
(() => {
    'use strict';

    const elements = {
        initials: document.getElementById('userInitials'),
        initialsLg: document.getElementById('userInitialsLg'),
        fullName: document.getElementById('userFullName'),
        fullNameLg: document.getElementById('userFullNameLg'),
        email: document.getElementById('userEmail'),
        role: document.getElementById('userRole'),
        sideBaInitials: document.getElementById('initials'),
        sideBarName: document.getElementById('name'),
    };

    const getInitials = (name) => {
        return String(name || 'User')
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map(part => part.charAt(0).toUpperCase())
            .join('');
    };

    const setText = (element, value) => {
        if (element) {
            element.textContent = value || '';
        }
    };

    const loadCurrentUser = async () => {
        try {
            const response = await axios.get('/Manage/GetCurrentUser');

            if (!response.data?.success) {
                throw new Error(
                    response.data?.error?.message || 'Unable to retrieve user.'
                );
            }

            const result = response.data.result;

            if (!result) {
                throw new Error('User information was not returned.');
            }

            const fullName = result.fullName
                || `${result.name || ''} ${result.surname || ''}`.trim()
                || result.userName
                || 'User';

            const initials = getInitials(fullName);

            setText(elements.initials, initials);
            setText(elements.initialsLg, initials);

            setText(elements.fullName, fullName);
            setText(elements.fullNameLg, fullName);
            setText(elements.sideBaInitials, initials);
            setText(elements.sideBarName, fullName);

            setText(elements.email, result.emailAddress || 'No email address');

            // The current-user endpoint returns roleNames as an array.
            const roles = result.roleNames || [];
            setText(elements.role, Array.isArray(roles) && roles.length
                ? roles.join(', ')
                : 'No assigned role');

        } catch (error) {
            console.error('Failed to load current user:', error);

            setText(elements.fullName, 'User');
            setText(elements.fullNameLg, 'User');
            setText(elements.initials, 'U');
            setText(elements.initialsLg, 'U');
            setText(elements.email, '');
            setText(elements.role, '');
            setText(elements.sideBaInitials, 'U');
            setText(elements.sideBarName, 'User');
        }
    };

    document.addEventListener('DOMContentLoaded', loadCurrentUser);
})();
