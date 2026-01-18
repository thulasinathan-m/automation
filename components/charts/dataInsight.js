/**
 * Data Insight Page Component
 */
import { dataLoader } from '../../js/dataLoader.js';
import { Utils } from '../../js/util.js';

export const DataInsight = {
    render: async function (container) {
        container.innerHTML = '<div class="loading-spinner">Loading insights...</div>';

        try {
            // Fetch full consolidated data to get metrics and results
            const data = await dataLoader.getConsolidatedData();
            this.renderInsights(container, data);
        } catch (error) {
            container.innerHTML = `<div class="error-message">Error: ${error.message}</div>`;
            console.error(error);
        }
    },

    renderInsights: function (container, data) {
        const { metrics } = data;
        const summary = metrics.current || {};

        // Data Preparation
        const build = summary.build || "N/A";
        const tag = summary.tag || "N/A";
        const env = summary.env || "Unknown";
        const totalScenarios = summary.totalTests || 0;
        const passedCount = summary.passed || 0;
        const failedCount = summary.failed || 0;
        const skippedCount = summary.skipped || (totalScenarios - passedCount - failedCount);
        const passPct = totalScenarios > 0 ? ((passedCount / totalScenarios) * 100).toFixed(0) : 0;

        // Rerun Stats Logic
        let rerunStats = {};
        if (summary.steps_rerun_data && summary.steps_rerun_data.rerun_distribution) {
            rerunStats = summary.steps_rerun_data.rerun_distribution;
        } else {
            console.warn("Rerun distribution data missing in summary.");
        }

        // Calculate totals for visualization
        const rerunEntries = Object.entries(rerunStats)
            .sort((a, b) => parseInt(b[0]) - parseInt(a[0]));

        const maxCount = Math.max(...Object.values(rerunStats), 1);
        const uniqueTestsWithReruns = Object.values(rerunStats).reduce((a, b) => a + b, 0);

        // Render Rerun Bars
        const rerunBarsHtml = rerunEntries.map(([rerunCount, testCount], index) => {
            const percentage = totalScenarios > 0 ? (testCount / totalScenarios) * 100 : 0;
            const barGradient = index % 2 === 0
                ? 'linear-gradient(90deg, #3b82f6 0%, #60a5fa 100%)'
                : 'linear-gradient(90deg, #0ea5e9 0%, #38bdf8 100%)';

            return `
            <div class="rerun-bar-item">
                <div class="rerun-bar-header">
                    <span class="rerun-label">${rerunCount} Rerun(s)</span>
                    <span class="rerun-value">${testCount} Tests</span>
                </div>
                <div class="progress-track">
                    <div class="progress-fill" style="width: ${percentage}%; background: ${barGradient}; box-shadow: 0 2px 4px rgba(59, 130, 246, 0.2);"></div>
                </div>
            </div>`;
        }).join('');

        // SVG Donut Logic
        const radius = 36;
        const circumference = 2 * Math.PI * radius;
        const offset = circumference - (passPct / 100) * circumference;
        const strokeColor = passPct >= 90 ? '#10b981' : (passPct >= 75 ? '#f59e0b' : '#ef4444');
        const donutGradientId = "passGradient";

        container.innerHTML = `
        <style>
            .insight-container {
                display: grid;
                grid-template-rows: auto 1fr;
                gap: 1.5rem;
                padding: 1rem;
                animation: fadeIn 0.5s ease-out;
            }

            /* Top Cards Grid */
            .insight-grid-top {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
                gap: 1.5rem;
            }

            .insight-card {
                background: white;
                border-radius: 16px;
                padding: 1.5rem;
                box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03);
                border: 1px solid #f1f5f9;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                transition: transform 0.2s, box-shadow 0.2s;
            }
            .insight-card:hover {
                transform: translateY(-2px);
                box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.05), 0 4px 6px -2px rgba(0, 0, 0, 0.025);
            }

            .card-header {
                display: flex;
                align-items: center;
                gap: 0.75rem;
                margin-bottom: 1rem;
                color: #64748b;
                font-size: 0.9rem;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 0.05em;
            }
            
            .card-icon {
                width: 32px;
                height: 32px;
                border-radius: 8px;
                display: flex;
                align-items: center;
                justify-content: center;
                background: #f8fafc;
                color: #3b82f6;
            }

            .metric-large {
                font-size: 2rem;
                font-weight: 700;
                color: #0f172a;
                line-height: 1.2;
            }

            .metric-sub {
                font-size: 0.875rem;
                color: #94a3b8;
                margin-top: 0.25rem;
            }

            /* SVG Donut Chart */
            .donut-container {
                position: relative;
                width: 100px;
                height: 100px;
            }
            .donut-svg {
                transform: rotate(-90deg);
                width: 100%;
                height: 100%;
            }
            .donut-circle-bg {
                fill: none;
                stroke: #f1f5f9;
                stroke-width: 8;
            }
            .donut-circle-fg {
                fill: none;
                stroke: url(#${donutGradientId});
                stroke-width: 8;
                stroke-dasharray: ${circumference};
                stroke-dashoffset: ${circumference}; /* Start empty */
                stroke-linecap: round;
                animation: donutFill 1s ease-out forwards;
            }
            .donut-text-center {
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                text-align: center;
            }
            .donut-val {
                font-size: 1.1rem;
                font-weight: 800;
                color: #10b981;
            }
            .donut-lbl {
                font-size: 0.65rem;
                color: #64748b;
            }

            /* Bottom Grid */
            .insight-grid-bottom {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
                gap: 1.5rem;
            }

            .section-card {
                background: white;
                border-radius: 16px;
                padding: 2rem;
                box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
                border: 1px solid #f1f5f9;
                display: flex;
                flex-direction: column;
            }

            .section-title {
                font-size: 1.25rem;
                font-weight: 700;
                color: #1e293b;
                margin-bottom: 1.5rem;
                position: relative;
                display: inline-block;
            }
            
            /* Decorative underline */
            .section-title::after {
                content: '';
                position: absolute;
                bottom: -6px;
                left: 0;
                width: 40px;
                height: 3px;
                background: #3b82f6;
                border-radius: 2px;
            }

            /* Stats Rows */
            .stats-row {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 1rem 0;
                border-bottom: 1px solid #f1f5f9;
            }
            .stats-row:last-child {
                border-bottom: none;
            }
            .stats-label {
                color: #64748b;
                font-weight: 500;
            }
            .stats-val-group {
                text-align: right;
            }
            .stats-val-main {
                color: #0f172a;
                font-weight: 700;
                font-size: 1.1rem;
            }
            
            .badges-container {
                display: flex;
                gap: 0.75rem;
                margin-top: 1rem;
                flex-wrap: wrap;
            }
            .status-pill {
                padding: 0.4rem 0.8rem;
                border-radius: 9999px;
                font-size: 0.8rem;
                font-weight: 600;
                display: flex;
                align-items: center;
                gap: 0.4rem;
            }
            .pill-green { background: #ecfdf5; color: #059669; }
            .pill-red { background: #fef2f2; color: #dc2626; }
            .pill-gray { background: #f8fafc; color: #64748b; }
            
            /* Rerun Bars */
            .rerun-container {
                display: flex;
                flex-direction: column;
                gap: 1.25rem;
            }
            .rerun-bar-item {
                width: 100%;
            }
            .rerun-bar-header {
                display: flex;
                justify-content: space-between;
                margin-bottom: 0.4rem;
                font-size: 0.9rem;
                font-weight: 600;
                color: #475569;
            }
            .rerun-value {
                color: #64748b;
                font-weight: 500;
            }
            .progress-track {
                width: 100%;
                height: 10px;
                background: #f1f5f9;
                border-radius: 999px;
                overflow: hidden;
            }
            .progress-fill {
                height: 100%;
                border-radius: 999px;
                transition: width 1s cubic-bezier(0.4, 0, 0.2, 1);
            }
            
            @keyframes fadeIn {
                from { opacity: 0; transform: translateY(10px); }
                to { opacity: 1; transform: translateY(0); }
            }
            @keyframes donutFill {
                to { stroke-dashoffset: ${offset}; }
            }
        </style>

        <div class="insight-container">
            <!-- Top Metric Cards -->
            <div class="insight-grid-top">
                <!-- Build Card -->
                <div class="insight-card">
                    <div class="card-header">
                        <div class="card-icon" style="background:#eff6ff; color:#3b82f6;">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>
                        </div>
                        Build Info
                    </div>
                    <div>
                        <div class="metric-large">${build}</div>
                        <div class="metric-sub">${tag}</div>
                    </div>
                </div>

                <!-- Environment Card -->
                <div class="insight-card">
                    <div class="card-header">
                        <div class="card-icon" style="background:#f0f9ff; color:#0ea5e9;">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"></path><path d="M12 12v9"></path><path d="m8 17 4 4 4-4"></path></svg>
                        </div>
                        Environment
                    </div>
                    <div>
                        <div class="metric-large">${env}</div>
                        <div class="metric-sub">Target System</div>
                    </div>
                </div>

                <!-- Pass Rate Card (SVG Donut) -->
                <div class="insight-card" style="flex-direction:row; align-items:center;">
                    <div style="flex:1;">
                        <div class="card-header" style="margin-bottom:0.5rem;">Pass Rate</div>
                        <div class="metric-large" style="color:#10b981;">${passPct}%</div>
                        <div class="metric-sub">Reliability Score</div>
                    </div>
                    <div class="donut-container">
                        <svg class="donut-svg" viewBox="0 0 100 100">
                            <defs>
                                <linearGradient id="${donutGradientId}" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <!-- Dynamic Gradient based on Pass Rate could be nice, keep simple Green for now -->
                                    <stop offset="0%" stop-color="#34d399" />
                                    <stop offset="100%" stop-color="#059669" />
                                </linearGradient>
                            </defs>
                            <circle class="donut-circle-bg" cx="50" cy="50" r="${radius}"></circle>
                            <circle class="donut-circle-fg" cx="50" cy="50" r="${radius}"></circle>
                        </svg>
                        <div class="donut-text-center">
                            <div class="donut-val">${passedCount}</div>
                            <div class="donut-lbl">Passed</div>
                        </div>
                    </div>
                </div>

                <!-- Total Scenarios -->
                <div class="insight-card">
                    <div class="card-header">
                         <div class="card-icon" style="background:#fdf2f8; color:#db2777;">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                        </div>
                        Total Scenarios
                    </div>
                    <div>
                        <div class="metric-large">${totalScenarios}</div>
                        <div class="metric-sub">Executed Tests</div>
                    </div>
                </div>
            </div>

            <!-- Bottom Sections -->
            <div class="insight-grid-bottom">
                
                <!-- Execution Summary -->
                <div class="section-card">
                    <div class="section-title">Execution Summary</div>
                    
                    <div class="stats-row">
                         <span class="stats-label">Test Duration</span>
                         <span class="stats-val-main">${Utils.formatDuration(this.parseDurationSimple(summary.duration))}</span>
                    </div>

                    <div class="stats-row" style="border:none; align-items:flex-start; flex-direction:column;">
                         <span class="stats-label" style="display:block; margin-bottom:0.5rem;">Results Breakdown</span>
                         <div class="badges-container">
                            <div class="status-pill pill-green">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                                ${passedCount} Passed
                            </div>
                            ${failedCount > 0 ? `
                            <div class="status-pill pill-red">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                ${failedCount} Failed
                            </div>` : ''}
                            ${skippedCount > 0 ? `
                            <div class="status-pill pill-gray">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg>
                                ${skippedCount} Skipped
                            </div>` : ''}
                         </div>
                    </div>
                </div>

                <!-- Rerun Analysis -->
                <div class="section-card">
                    <div class="section-title">Rerun Analysis</div>
                    
                    <div class="rerun-container">
                        <!-- Total Rerun Highlight -->
                         <div class="rerun-bar-item">
                            <div class="rerun-bar-header">
                                <span class="rerun-label" style="color:#0f172a; font-weight:700;">Total Tests Flaky (Rerun)</span>
                                <span class="rerun-value" style="color:#f59e0b; font-weight:700;">${uniqueTestsWithReruns}</span>
                            </div>
                             <div class="progress-track">
                                <div class="progress-fill" style="width: ${totalScenarios > 0 ? (uniqueTestsWithReruns / totalScenarios) * 100 : 0}%; background: linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%); box-shadow: 0 2px 4px rgba(245, 158, 11, 0.2);"></div>
                            </div>
                        </div>

                        ${rerunEntries.length > 0 ? rerunBarsHtml : '<div class="metric-sub" style="text-align:center; padding:1rem;">No reruns detected in this build. Stable execution.</div>'}
                    </div>
                </div>
            </div>
        </div>
        `;
    },

    parseDurationSimple: function (str) {
        if (!str) return 0;
        if (typeof str === 'number') return str;
        let ms = 0;
        const parts = str.split(' ');
        parts.forEach(p => {
            if (p.endsWith('h')) ms += parseInt(p) * 3600000;
            if (p.endsWith('m')) ms += parseInt(p) * 60000;
            if (p.endsWith('s')) ms += parseInt(p) * 1000;
        });
        return ms;
    }
};
