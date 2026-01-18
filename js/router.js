/**
 * Simple Hash-based Router
 */

export class Router {
    constructor(routes, appInstance) {
        this.routes = routes;
        this.app = appInstance; // Pass app instance to access navigation
        this.contentArea = document.getElementById('content-area');
        this.pageTitle = document.getElementById('page-title');

        window.addEventListener('hashchange', () => this.handleRoute());
        window.addEventListener('load', () => this.handleRoute());
    }

    async handleRoute() {
        // Parse hash and query params
        const fullHash = window.location.hash.slice(1) || 'dashboard';
        const [routePath, queryString] = fullHash.split('?');
        let hash = routePath || 'dashboard';

        // Parse query params into object
        const params = {};
        if (queryString) {
            queryString.split('&').forEach(param => {
                const [key, value] = param.split('=');
                if (key) params[key] = decodeURIComponent(value || '');
            });
        }

        const routeConfig = this.routes[hash];

        if (routeConfig) {
            // Update Title and Description
            if (this.pageTitle) {
                this.pageTitle.textContent = routeConfig.title;
            }

            const pageDesc = document.getElementById('page-desc');
            if (pageDesc) {
                pageDesc.textContent = routeConfig.description || '';
            }

            // Clear KPI container on route change
            const kpiContainer = document.getElementById('kpi-container');
            if (kpiContainer) {
                kpiContainer.innerHTML = '';
            }

            document.title = `${routeConfig.title} - Test Dashboard`;

            // Update Navigation Active State
            if (this.app && this.app.navigation) {
                this.app.navigation.setActiveRoute(routeConfig.name);
            }

            // Load Content
            this.contentArea.innerHTML = '<div class="loading-spinner">Loading...</div>';

            try {
                await routeConfig.render(this.contentArea, params);
            } catch (error) {
                console.error('Error rendering page:', error);
                this.contentArea.innerHTML = `<div class="error-message">Error loading content: ${error.message}</div>`;
            }
        } else {
            this.contentArea.innerHTML = '<h2>404 - Page Not Found</h2>';
        }
    }
}
