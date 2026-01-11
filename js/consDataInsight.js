/**
 * Consolidated Data Insight Page Component
 */
import { dataLoader } from './dataLoader.js';
import { Utils } from './utils.js';
import { charts } from './charts.js';

export const ConsDataInsight = {
    render: async function (container) {
        container.innerHTML = '<div class="loading-spinner">Loading consolidated insights...</div>';

        try {
            const data = await dataLoader.getConsolidatedData();
            this.renderContent(container, data);
        } catch (error) {
            container.innerHTML = `<div class="error-message">Error: ${error.message}</div>`;
        }
    },

    renderContent: function (container, data) {
        const { releases, stability, flakiness } = data;
        const latestRelease = releases[releases.length - 1];
        const previousRelease = releases[releases.length - 2];

        const improvement = ((latestRelease.passRate - previousRelease.passRate) / previousRelease.passRate * 100).toFixed(1);
        const improvementClass = improvement >= 0 ? 'text-success' : 'text-danger';
        const improvementIcon = improvement >= 0 ? '↑' : '↓';

        container.innerHTML = `
        <div class="dashboard-grid">
            <div class="card metric-card">
                <span class="metric-label">Latest Release (${latestRelease.name})</span>
                <span class="metric-value">${latestRelease.passRate}%</span>
                <small class="${improvementClass}">${improvementIcon} ${Math.abs(improvement)}% vs ${previousRelease.name}</small>
            </div>
            <div class="card metric-card">
                <span class="metric-label">Total Tests</span>
                <span class="metric-value">${Utils.formatNumber(latestRelease.total)}</span>
                <small class="text-muted">Across all suites</small>
            </div>
             <div class="card metric-card">
                <span class="metric-label">Avg Stability</span>
                <span class="metric-value">${(stability.values.reduce((a, b) => a + b, 0) / stability.values.length).toFixed(1)}%</span>
                <small class="text-muted">Last 4 weeks</small>
            </div>
        </div>

        <div class="dashboard-grid" style="grid-template-columns: 2fr 1fr;">
            <div class="card">
                <h3>Stability Trend (Weekly)</h3>
                <div id="stability-trend-chart" class="chart-container"></div>
            </div>
            <div class="card">
                <h3>Top Flaky Suites</h3>
                <ul class="insight-list">
                    ${flakiness.map(f => `
                        <li class="insight-item" style="border-left-color: ${f.status === 'Critical' ? 'var(--accent-danger)' : 'var(--accent-warning)'}">
                            <div style="display:flex; justify-content:space-between; align-items:center;">
                                <strong>${f.suite}</strong>
                                <span class="badge ${f.status === 'Critical' ? 'bg-danger' : 'bg-warning'}">${f.status}</span>
                            </div>
                            <small class="text-muted">Flakiness Score: ${f.score}</small>
                        </li>
                    `).join('')}
                </ul>
            </div>
        </div>
    `;

        // Render Charts
        const trendData = stability.values.map((val, i) => ({
            label: stability.labels[i],
            value: val
        }));

        charts.createLineChart(
            document.getElementById('stability-trend-chart'),
            trendData,
            { height: 300, color: '#8b5cf6' }
        );
    }
};
