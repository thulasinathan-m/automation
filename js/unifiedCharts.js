/**
 * Unified Charts Component
 * Combines Data and Cons Data views with a dual-toggle interface.
 */

import { DataInsight } from './dataInsight.js';
import { DataCharts } from './dataCharts.js';
import { ConsDataInsight } from './consDataInsight.js';
import { ConsDataCharts } from './consDataCharts.js';

export const UnifiedCharts = {
    // State to track current selections
    state: {
        source: 'data', // 'data' (Con's Data) or 'cons' (End Con's Data)
        view: 'insight' // 'insight' or 'charts'
    },

    render: async function (container) {
        // Clear container and setup layout structure
        container.innerHTML = `
            <div class="unified-charts-layout">
                <div class="chart-controls">
                    <!-- Source Toggle (Primary) -->
                    <div class="control-group">
                        <span class="control-label">Source:</span>
                        <div class="toggle-switch-container">
                            <button class="toggle-btn ${this.state.source === 'data' ? 'active' : ''}" data-source="data">
                                Con's Data
                            </button>
                            <button class="toggle-btn ${this.state.source === 'cons' ? 'active' : ''}" data-source="cons">
                                End Con's Data
                            </button>
                        </div>
                    </div>

                    <!-- View Toggle (Secondary) -->
                    <div class="control-group">
                        <span class="control-label">View:</span>
                        <div class="view-options-container">
                            <button class="view-btn ${this.state.view === 'insight' ? 'active' : ''}" data-view="insight">
                                <span class="icon">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
                                </span>
                                Insight
                            </button>
                            <button class="view-btn ${this.state.view === 'charts' ? 'active' : ''}" data-view="charts">
                                <span class="icon">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
                                </span>
                                Charts
                            </button>
                        </div>
                    </div>
                </div>

                <div id="unified-content-area" class="unified-content">
                    <div class="loading-spinner">Initializing view...</div>
                </div>
            </div>
        `;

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
