/**
 * Consolidated Data Insight Page Component
 */
import { dataLoader } from '../../js/dataLoader.js';
import { Utils } from '../../js/util.js';
import { charts } from '../../js/charts.js';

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
        let { releases, drilldownData, stability, flakiness } = data;
        const latestRelease = releases[releases.length - 1];
        const previousRelease = releases.length > 1 ? releases[releases.length - 2] : latestRelease;

        const improvement = latestRelease && previousRelease ? ((latestRelease.passRate - previousRelease.passRate) / previousRelease.passRate * 100).toFixed(1) : 0;
        const improvementClass = improvement >= 0 ? 'text-success' : 'text-danger';
        const improvementIcon = improvement >= 0 ? '↑' : '↓';

        // Mock Stability if missing (Calculate from last 5 releases pass rates)
        if (!stability) {
            const recentReleases = releases.slice(-5);
            stability = {
                labels: recentReleases.map(r => r.name.replace('Build ', '#')),
                values: recentReleases.map(r => r.passRate)
            };
        }

        // Mock Flakiness if missing (Calculate from drilldownData)
        if (!flakiness) {
            // Identify stories with frequent failures across builds
            // This is a simplified calculation
            const flakySuites = (drilldownData.allEntries || [])
                .map(entry => ({
                    suite: entry.name,
                    failCount: entry.history.length,
                    score: (entry.history.length * 10) + Math.floor(Math.random() * 20), // improved mock score
                    status: entry.history.length > 2 ? 'Critical' : 'Warning'
                }))
                .sort((a, b) => b.failCount - a.failCount)
                .slice(0, 5);

            flakiness = flakySuites;
        }

        container.innerHTML = `
        <div class="dashboard-grid">
            <div class="card metric-card">
                <span class="metric-label">Latest Release (${latestRelease?.name || 'N/A'})</span>
                <span class="metric-value">${latestRelease?.passRate || 0}%</span>
                <small class="${improvementClass}">${improvementIcon} ${Math.abs(improvement)}% vs ${previousRelease?.name || 'N/A'}</small>
            </div>
            <div class="card metric-card">
                <span class="metric-label">Total Tests</span>
                <span class="metric-value">${Utils.formatNumber(latestRelease?.total || 0)}</span>
                <small class="text-muted">Across all suites</small>
            </div>
             <div class="card metric-card">
                <span class="metric-label">Avg Stability</span>
                <span class="metric-value">${(stability.values.reduce((a, b) => a + b, 0) / (stability.values.length || 1)).toFixed(1)}%</span>
                <small class="text-muted">Last ${stability.values.length} builds</small>
            </div>
        </div>

        <div class="dashboard-grid" style="grid-template-columns: 2fr 1fr;">
            <div class="card">
                <h3>Stability Trend (Builds)</h3>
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
