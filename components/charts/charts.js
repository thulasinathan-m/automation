/**
 * Unified Charts Component
 * Combines Data and Cons Data views with a dual-toggle interface.
 */

import { DataInsight } from './dataInsight.js';
import { DataCharts } from './dataCharts.js';
import { ConsDataInsight } from './consDataInsight.js';
import { ConsDataCharts } from './consDataCharts.js';
import { TemplateManager } from '../../js/templateManager.js';

export const UnifiedCharts = {
    // State to track current selections
    state: {
        source: 'data', // 'data' (Con's Data) or 'cons' (End Con's Data)
        view: 'insight' // 'insight' or 'charts'
    },

    render: async function (container) {
        // Prepare data for template
        const templateData = {
            sourceDataActive: this.state.source === 'data' ? 'active' : '',
            sourceConsActive: this.state.source === 'cons' ? 'active' : '',
            viewInsightActive: this.state.view === 'insight' ? 'active' : '',
            viewChartsActive: this.state.view === 'charts' ? 'active' : ''
        };

        const html = await TemplateManager.render('components/charts/charts.html', templateData);
        container.innerHTML = html;

        this.addEventListeners(container);
        this.renderContent();
    },

    addEventListeners: function (container) {
        // Source Toggle Listeners
        const sourceBtns = container.querySelectorAll('[data-source]');
        sourceBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const newSource = e.currentTarget.dataset.source;
                if (this.state.source !== newSource) {
                    this.state.source = newSource;
                    this.updateControlsUI(container);
                    this.renderContent();
                }
            });
        });

        // View Toggle Listeners
        const viewBtns = container.querySelectorAll('[data-view]');
        viewBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const newView = e.currentTarget.dataset.view;
                if (this.state.view !== newView) {
                    this.state.view = newView;
                    this.updateControlsUI(container);
                    this.renderContent();
                }
            });
        });
    },

    updateControlsUI: function (container) {
        // Update Source Buttons
        container.querySelectorAll('[data-source]').forEach(btn => {
            if (btn.dataset.source === this.state.source) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        // Update View Buttons
        container.querySelectorAll('[data-view]').forEach(btn => {
            if (btn.dataset.view === this.state.view) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    },

    renderContent: async function () {
        const contentContainer = document.getElementById('unified-content-area');
        if (!contentContainer) return;

        contentContainer.innerHTML = '<div class="loading-spinner">Loading data...</div>';

        // Determine which component to render
        let ComponentToRender = null;
        if (this.state.source === 'data') {
            if (this.state.view === 'insight') ComponentToRender = DataInsight;
            else ComponentToRender = DataCharts;
        } else { // source === 'cons'
            if (this.state.view === 'insight') ComponentToRender = ConsDataInsight;
            else ComponentToRender = ConsDataCharts;
        }

        if (ComponentToRender) {
            try {
                // We delegate to the existing components 'render' method
                // Note: The existing components expect to control their container completely.
                await ComponentToRender.render(contentContainer);
            } catch (err) {
                console.error("Error rendering sub-component", err);
                contentContainer.innerHTML = `<div class="error-message">Failed to load view: ${err.message}</div>`;
            }
        }
    }
};
