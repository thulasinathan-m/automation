/**
 * Navigation Component
 * Handles sidebar interactions and active state management
 */

export class Navigation {
    constructor() {
        this.sidebar = document.getElementById('side-nav');
        this.mainContent = document.getElementById('main-content');
        this.toggleBtn = document.getElementById('nav-toggle');
        this.navLinks = document.querySelectorAll('.nav-link');
        this.navHeaders = document.querySelectorAll('.nav-link-header');

        this.init();
    }

    init() {
        // Toggle Sidebar
        this.toggleBtn.addEventListener('click', () => {
            this.toggleSidebar();
        });

        // Handle Submenus
        this.navHeaders.forEach(header => {
            header.addEventListener('click', (e) => {
                const submenuId = `submenu-${header.dataset.submenu}`;
                const submenu = document.getElementById(submenuId);
                this.toggleSubmenu(header, submenu);
            });
        });

        // Mobile Responsive: Close sidebar when clicking outside on small screens
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 768 &&
                !this.sidebar.contains(e.target) &&
                !this.toggleBtn.contains(e.target) &&
                !this.sidebar.classList.contains('collapsed')) {
                // In mobile, "collapsed" might mean hidden or just icon view. 
                // For now, we'll rely on CSS media queries, but this is a placeholder for mobile logic.
            }
        });
    }

    toggleSidebar() {
        this.sidebar.classList.toggle('collapsed');
        this.mainContent.classList.toggle('expanded');
    }

    toggleSubmenu(header, submenu) {
        // If sidebar is collapsed, expand it first
        if (this.sidebar.classList.contains('collapsed')) {
            this.toggleSidebar();
        }

        const isExpanded = header.classList.contains('expanded');

        // Close all other submenus
        this.navHeaders.forEach(h => {
            if (h !== header) {
                h.classList.remove('expanded');
                const subId = `submenu-${h.dataset.submenu}`;
                const sub = document.getElementById(subId);
                if (sub) {
                    sub.classList.remove('expanded');
                    sub.style.maxHeight = null;
                }
            }
        });

        // Toggle current
        header.classList.toggle('expanded');
        submenu.classList.toggle('expanded');

        if (!isExpanded) {
            submenu.style.maxHeight = submenu.scrollHeight + "px";
        } else {
            submenu.style.maxHeight = null;
        }
    }

    setActiveRoute(route) {
        // Remove active class from all links and headers
        this.navLinks.forEach(link => link.classList.remove('active'));
        this.navHeaders.forEach(header => header.classList.remove('active'));

        // Find link matching route
        const activeLink = document.querySelector(`.nav-link[data-route="${route}"]`);

        // Check if the active link is inside a submenu
        let parentItem = null;
        if (activeLink) {
            activeLink.classList.add('active');
            parentItem = activeLink.closest('.submenu');
        }

        if (parentItem) {
            const submenuId = parentItem.id;
            const headerData = submenuId.replace('submenu-', '');
            const header = document.querySelector(`.nav-link-header[data-submenu="${headerData}"]`);
            if (header) {
                header.classList.add('active'); // Highlight parent
                if (!header.classList.contains('expanded')) {
                    this.toggleSubmenu(header, parentItem);
                }
            }
        } else {
            // If top-level item (or activeLink not found), close all open submenus
            this.closeAllSubmenus();
        }
    }

    closeAllSubmenus() {
        this.navHeaders.forEach(h => {
            h.classList.remove('expanded');
            const subId = `submenu-${h.dataset.submenu}`;
            const sub = document.getElementById(subId);
            if (sub) {
                sub.classList.remove('expanded');
                sub.style.maxHeight = '0px'; // Explicitly collapse

                // Clear inline style after transition to let CSS handle it (cleaner)
                setTimeout(() => {
                    sub.style.maxHeight = null;
                }, 300);
            }
        });
    }
}
