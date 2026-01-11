/**
 * Data Insight Page Component
 */
import { dataLoader } from './dataLoader.js';
import { Utils } from './utils.js';

export const DataInsight = {
    render: async function (container) {
        container.innerHTML = '<div class="loading-spinner">Loading insights...</div>';

        try {
            const results = await dataLoader.getTestResults();
            this.renderInsights(container, results);
        } catch (error) {
            container.innerHTML = `<div class="error-message">Error: ${error.message}</div>`;
            console.error(error);
        }
    },

    renderInsights: function (container, results) {
        const { summary, metadata, tests } = results;

        // Fallbacks if metadata is missing (backward compatibility)
        const build = metadata?.build || "N/A";
        const tag = metadata?.tag || "N/A";
        const env = metadata?.env || "Unknown";
        const passPct = metadata?.pass_percentage || ((summary.passed / summary.total) * 100).toFixed(1);

        // Calculate rerun stats if not provided pre-calculated
        let rerunStats = metadata?.steps_rerun_data?.rerun_distribution || {};
        let totalReruns = 0;

        // If not in metadata, calculate from tests array (dynamic fallback)
        if (Object.keys(rerunStats).length === 0 && tests) {
            tests.forEach(test => {
                if (test.rerun && test.rerun > 0) {
                    rerunStats[test.rerun] = (rerunStats[test.rerun] || 0) + 1;
                    totalReruns += test.rerun;
                }
            });
        } else {
            // Count total reruns from distribution
            Object.entries(rerunStats).forEach(([count, tests]) => {
                // This is an approximation if we only have distribution "X reruns -> Y tests"
                // We assume number of reruns is Key * Value
                totalReruns += parseInt(count) * tests;
            });
        }

        const rerunHtml = Object.entries(rerunStats)
            .sort((a, b) => b[0] - a[0]) // Sort by count descending (highest reruns first)
            .map(([rerunCount, testCount]) => `
            <li class="rerun-item">
                <span>${rerunCount} Rerun(s)</span>
                <span class="rerun-count">${testCount} times</span>
            </li>
        `).join('');

        container.innerHTML = `
        <div class="data-insight-grid">
            <div class="metric-card premium">
                <h4>Build</h4>
                <div class="metric-value" style="-webkit-text-fill-color: var(--text-primary)">${build}</div>
                <div class="metric-sub">${tag}</div>
            </div>
            <div class="metric-card premium">
                <h4>Environment</h4>
                <div class="metric-value" style="-webkit-text-fill-color: var(--text-primary)">${env}</div>
                <div class="metric-sub">Target System</div>
            </div>
             <div class="metric-card premium">
                <h4>Pass Percentage</h4>
                <div class="metric-value" style="-webkit-text-fill-color: ${passPct >= 95 ? 'var(--accent-success)' : 'var(--accent-warning)'}">
                    ${passPct}%
                </div>
                <div class="metric-sub">${summary.passed} / ${summary.total} Passed</div>
            </div>
            <div class="metric-card premium">
                <h4>Total Scenarios</h4>
                <div class="metric-value" style="-webkit-text-fill-color: var(--text-primary)">${summary.total}</div>
                <div class="metric-sub">Executed</div>
            </div>
        </div>

        <div class="dashboard-grid">
             <div class="card">
                <div class="section-header">
                    <h3>Rerun Analysis</h3>
                </div>
                ${Object.keys(rerunStats).length > 0 ? `
                    <div class="metric-sub mb-3">Total Tests Rerun: <strong style="color: var(--text-primary)">${Object.values(rerunStats).reduce((a, b) => a + b, 0)}</strong></div>
                    <ul class="rerun-list">
                        ${rerunHtml}
                    </ul>
                ` : '<p class="text-muted">No rerun data available.</p>'}
            </div>

            <div class="card">
                <h3>Execution Summary</h3>
                <ul class="insight-list">
                    <li class="insight-item">
                        <strong>Results:</strong> ${summary.passed} Passed, ${summary.failed} Failed, ${summary.skipped} Skipped.
                    </li>
                    <li class="insight-item">
                        <strong>Duration:</strong> Total execution took ${Utils.formatDuration(summary.duration)}.
                    </li>
                </ul>
            </div>
        </div>
    `;
    }
};
