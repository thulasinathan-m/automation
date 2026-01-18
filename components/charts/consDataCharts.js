/**
 * Consolidated Data Charts Page Component
 */
import { dataLoader } from '../../js/dataLoader.js';
import { charts } from '../../js/charts.js';

export const ConsDataCharts = {
    render: async function (container) {
        container.innerHTML = '<div class="loading-spinner">Loading consolidated charts...</div>';

        try {
            const data = await dataLoader.getConsolidatedData();
            this.renderContent(container, data);
        } catch (error) {
            container.innerHTML = `<div class="error-message">Error: ${error.message}</div>`;
        }
    },

    renderContent: function (container, data) {
        // Use the releases array prepared by DataLoader
        const releases = data.releases || [];

        container.innerHTML = `
        <div class="card">
            <h3>Release Comparison (Pass Rate)</h3>
            <div id="release-comparison-chart" class="chart-container"></div>
        </div>

        <div class="dashboard-grid" style="grid-template-columns: 1fr 1fr;">
             <div class="card">
                <h3>Test Volume Growth</h3>
                <div id="volume-growth-chart" class="chart-container"></div>
            </div>
            <div class="card">
                <h3>Release Health Distribution</h3>
                <div id="health-pie-chart" class="chart-container"></div>
            </div>
        </div>
    `;

        // Release Comparison Bar Chart
        const releaseData = releases.map(r => ({
            label: r.name,
            value: r.passRate
        }));
        charts.createBarChart(
            document.getElementById('release-comparison-chart'),
            releaseData,
            { height: 300, color: '#4f46e5' }
        );

        // Volume Growth Line Chart
        const volumeData = releases.map(r => ({
            label: r.name,
            value: r.total
        }));
        charts.createLineChart(
            document.getElementById('volume-growth-chart'),
            volumeData,
            { height: 300, color: '#10b981' }
        );

        // Health Pie Chart (Simulated distribution of latest release)
        const latest = releases[releases.length - 1];
        const passed = Math.round(latest.total * (latest.passRate / 100));
        const failed = latest.total - passed;

        const pieData = [
            { label: 'Passed', value: passed, color: '#10b981' },
            { label: 'Failed', value: failed, color: '#ef4444' }
        ];
        charts.createPieChart(
            document.getElementById('health-pie-chart'),
            pieData,
            { height: 300, donut: true }
        );
    }
};
