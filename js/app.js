/**
 * Main Application Entry Point
 * Handles initialization and routing configuration
 */

import { Navigation } from './navigation.js';
import { Router } from './router.js';
import { Dashboard } from './dashboard.js';
import { DataInsight } from './dataInsight.js';
import { DataCharts } from './dataCharts.js';
import { ConsDataInsight } from './consDataInsight.js';
import { ConsDataCharts } from './consDataCharts.js';
import { Analysis } from './analysis.js';
import { Coverage } from './coverage.js';
import { Details } from './details.js';
import { UnifiedCharts } from './unifiedCharts.js';

class App {
    constructor() {
        this.navigation = new Navigation();
        this.contentArea = document.getElementById('content-area');

        // Route Definitions
        const routes = {
            'dashboard': {
                title: 'Dashboard',
                name: 'dashboard',
                render: Dashboard.render.bind(Dashboard)
            },
            'charts': {
                title: 'Charts',
                name: 'charts',
                render: UnifiedCharts.render.bind(UnifiedCharts)
            },
            'analysis': {
                title: 'Failure Analysis',
                name: 'analysis',
                render: Analysis.render.bind(Analysis)
            },
            'coverage': {
                title: 'Coverage Analysis',
                name: 'coverage',
                render: Coverage.render.bind(Coverage)
            },
            'details': {
                title: 'Execution Details',
                name: 'details',
                render: Details.render.bind(Details)
            }
        };

        this.router = new Router(routes, this);
        this.init();
    }

    init() {
        // Handle initial load or hash change
        window.addEventListener('load', () => this.router.handleRoute());
        window.addEventListener('hashchange', () => this.router.handleRoute());
    }
}

// Initialize App
const app = new App();
export { app };
