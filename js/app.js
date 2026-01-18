/**
 * Main Application Entry Point
 * Handles initialization and routing configuration
 */

import { Navigation } from './navigation.js';
import { Router } from './router.js';
import { Dashboard } from '../components/dashboard/dashboard.js';
import { UnifiedCharts } from '../components/charts/charts.js';
import { Analysis } from '../components/analysis/analysis.js';
import { Coverage } from '../components/coverage/coverage.js';
import { Details } from '../components/details/details.js';

class App {
    constructor() {
        this.navigation = new Navigation();
        this.contentArea = document.getElementById('content-area');

        // Route Definitions
        const routes = {
            'dashboard': {
                title: 'Dashboard',
                description: 'Real-time overview of test execution metrics and health status',
                name: 'dashboard',
                render: Dashboard.render.bind(Dashboard)
            },
            'charts': {
                title: 'Charts',
                description: 'Visual insights into test trends and performance data',
                name: 'charts',
                render: UnifiedCharts.render.bind(UnifiedCharts)
            },
            'analysis': {
                title: 'Failure Analysis',
                description: 'Deep dive into test failures and error patterns',
                name: 'analysis',
                render: Analysis.render.bind(Analysis)
            },
            'coverage': {
                title: 'Coverage Analysis',
                description: 'Detailed breakdown of flows and test coverage',
                name: 'coverage',
                render: Coverage.render.bind(Coverage)
            },
            'details': {
                title: 'Execution Details',
                description: 'Comprehensive log of all executed tests',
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
