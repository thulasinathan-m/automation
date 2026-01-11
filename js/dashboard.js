/**
 * Dashboard Page Component - Analytical Layout
 */

import { dataLoader } from './dataLoader.js';
import { Utils } from './utils.js';
import { charts } from './charts.js';

const state = {
    filterBuilds: 10
};

export const Dashboard = {
    render: async function (container) {
        container.innerHTML = '<div class="loading-spinner">Loading dashboard analytics...</div>';

        try {
            const [results, metrics, drilldownData, durationBaselines] = await Promise.all([
                dataLoader.getTestResults(),
                dataLoader.getMetrics(),
                dataLoader.getDrilldownData(),
                dataLoader.getDurationBaselines()
            ]);

            Dashboard.renderDashboard(container, results, metrics, drilldownData, durationBaselines);
        } catch (error) {
            container.innerHTML = `
                <div class="error-message">
                    <h3>Failed to load dashboard</h3>
                    <p>${error.message}</p>
                    <button class="btn btn-primary" onclick="location.reload()">Retry</button>
                </div>
            `;
        }
    },

    renderDashboard: function (container, results, metrics, drilldownData, durationBaselines) {
        const trendData = metrics.trends.builds || metrics.trends.daily;

        // Helper to calculate stats
        const calculateKPI = (data, count, key, customCurrentVal = null) => {
            const recentData = data.slice(0, count);
            const slicedData = [...recentData].reverse(); // Ascending for charts

            const currentVal = customCurrentVal !== null ? customCurrentVal : slicedData[slicedData.length - 1][key];
            const avgVal = slicedData.reduce((acc, curr) => acc + curr[key], 0) / slicedData.length;
            const diffPercent = ((currentVal - avgVal) / avgVal) * 100;

            return {
                current: currentVal,
                today: slicedData[slicedData.length - 1][key],
                avg: avgVal,
                diff: diffPercent,
                history: slicedData.map(d => ({
                    value: d[key],
                    label: d.buildNum ? `#${d.buildNum}` : new Date(d.date).toLocaleDateString()
                }))
            };
        };

        const renderView = () => {
            const count = state.filterBuilds;
            const recentBuilds = trendData.slice(0, count);
            const maxBuild = Math.max(...recentBuilds.map(b => b.buildNum));
            const minBuild = Math.min(...recentBuilds.map(b => b.buildNum));

            // Group tests by name to handle retries/duplicates (Today's run)
            const testsByName = results.tests.reduce((acc, t) => {
                // If we have multiple entries, prefer the passing one (as it's the final state)
                if (!acc[t.name] || (t.status === 'passed' && acc[t.name].status !== 'passed')) {
                    acc[t.name] = t;
                }
                return acc;
            }, {});

            const allEntries = drilldownData.allEntries || [];
            const processed = Object.keys(testsByName).map(name => {
                const testResult = testsByName[name];
                const entry = allEntries.find(e => e.name === name) || { name, history: [], description: '' };
                const history = entry.history.filter(h => h.build >= minBuild && h.build <= maxBuild);
                const failRate = (history.length / count) * 100;

                // Meta data from Today
                const hasAppError = testResult && testResult.appError;
                const rerunCount = testResult ? (testResult.rerun || 0) : 0;
                const firstSeenDate = testResult ? testResult.firstSeen : 'N/A';
                const currentDuration = testResult ? (testResult.duration || 0) : 0;

                // Categorization logic
                const sortedHist = [...entry.history].sort((a, b) => b.build - a.build);
                const latestRunInHistory = sortedHist.find(h => h.build === maxBuild);
                const failedNow = testResult.status === 'failed' || testResult.status === 'error';

                // Build info from first seen (earliest in history)
                const firstSeenBuild = sortedHist.length > 0 ? sortedHist[sortedHist.length - 1].build : 'N/A';

                // Runtime Performance Monitoring (Tiered logic)
                // Use historical baseline from duration-baselines.json
                const baselineDuration = durationBaselines?.baselines?.[name] || currentDuration;

                const diff = currentDuration - baselineDuration;
                const pctIncrease = baselineDuration > 0 ? (diff / baselineDuration) * 100 : 0;

                let perfRegression = null;
                if (diff > 900000) perfRegression = { baseline: baselineDuration, current: currentDuration, pct: pctIncrease }; // Absolute > 15m
                else if (currentDuration > 1800000 && pctIncrease > 25) perfRegression = { baseline: baselineDuration, current: currentDuration, pct: pctIncrease }; // > 30m, 25%
                else if (currentDuration > 1200000 && pctIncrease > 50) perfRegression = { baseline: baselineDuration, current: currentDuration, pct: pctIncrease }; // > 20m, 50%
                else if (currentDuration > 600000 && pctIncrease > 75) perfRegression = { baseline: baselineDuration, current: currentDuration, pct: pctIncrease }; // > 10m, 75%
                else if (currentDuration > 300000 && pctIncrease > 100) perfRegression = { baseline: baselineDuration, current: currentDuration, pct: pctIncrease }; // > 5m, 100%
                else if (name === 'GenerateReport' && pctIncrease > 30) perfRegression = { baseline: baselineDuration, current: currentDuration, pct: pctIncrease };

                // Debug logging for performance regression detection


                // Check for consecutive failures
                let consecutiveFails = 0;
                for (let i = 0; i < 5; i++) {
                    const buildNum = maxBuild - i;
                    if (entry.history.some(h => h.build === buildNum)) {
                        consecutiveFails++;
                    } else {
                        break;
                    }
                }
                const consistentFail = consecutiveFails >= 3;

                const passedPrev = !entry.history.some(h => h.build === (maxBuild - 1));
                const newBreakage = failedNow && passedPrev;

                let category = 'Stable';
                if (failedNow) {
                    if (hasAppError) category = 'System Failure';
                    else if (newBreakage) category = 'New Failure';
                    else if (consistentFail) category = 'Consistent Failure';
                    else if (failRate >= 30 && failRate <= 50) category = 'Flaky';
                    else if (rerunCount > 0) category = 'Unreliable';
                    else category = 'Other Failure';
                } else if (perfRegression) {
                    category = 'Performance Regression';
                }

                return {
                    ...entry,
                    history,
                    failRate,
                    category,
                    newBreakage,
                    owner: entry.owner || 'Alice',
                    firstSeenDate,
                    firstSeenBuild,
                    rerunCount,
                    totalRunsInWindow: history.length,
                    perfRegression
                };
            });

            const kpis = {
                passRate: calculateKPI(trendData, count, 'passRate'),
                runtime: calculateKPI(trendData, count, 'duration')
            };

            const renderKPI = (id, title, value, subtext, colorClass) => {
                return `
                <div class="kpi-card-new" style="border-top-color: ${colorClass}">
                    <div class="kpi-header">
                        <div class="kpi-title">${title}</div>
                        <div class="kpi-metric-large">${value}</div>
                        <div class="kpi-subtext">${subtext}</div>
                    </div>
                    <div id="${id}" class="sparkline-wrapper"></div>
                </div>`;
            };

            container.innerHTML = `
                <div class="dashboard-layout">
                    
                    <!-- Top Section: KPI (25%) + Content (75%) -->
                    <div class="dashboard-top-section">
                        <!-- KPI Column -->
                        <div class="kpi-column">
                            ${renderKPI('kpi-spark-pass', 'Pass Rate', `${kpis.passRate.today.toFixed(1)}%`,
                `<span style="color:${kpis.passRate.diff >= 0 ? '#10b981' : '#ef4444'}">${kpis.passRate.diff >= 0 ? '↑' : '↓'} ${Math.abs(kpis.passRate.diff).toFixed(1)}%</span> vs ${count} Builds Avg`,
                '#10b981')}
                            
                            ${renderKPI('kpi-spark-runtime', 'Runtime', Utils.formatDuration(kpis.runtime.today),
                    `<span style="color:${kpis.runtime.diff <= 0 ? '#10b981' : '#ef4444'}">${kpis.runtime.diff > 0 ? '↑' : '↓'} ${Math.abs(kpis.runtime.diff).toFixed(1)}%</span> vs ${count} Builds Avg`,
                    '#4f46e5')}
                        </div>

                        <!-- Content Column -->
                        <div class="content-column">
                            <!-- Health Overview Banner -->
                            <section class="health-overview-banner">
                                <div class="health-main">
                                    <div class="gauge-wrapper">
                                        <div id="gauge-pass-rate"></div>
                                        <div class="gauge-value" id="pass-rate-val">${kpis.passRate.today.toFixed(0)}%</div>
                                    </div>
                                    <div class="status-summary">
                                        <h1 class="status-title">${kpis.passRate.today > 90 ? 'System Healthy' : 'Action Required'}</h1>
                                        <p class="status-narrative">
                                            The latest run finished with a <strong>${kpis.passRate.today.toFixed(1)}% pass rate</strong>. 
                                            Stability is <strong>${kpis.passRate.diff >= 0 ? 'improving' : 'slightly down'}</strong> by ${Math.abs(kpis.passRate.diff).toFixed(1)}% compared to the historical average.
                                        </p>
                                    </div>
                                </div>
                            </section>
        
                            <!-- Failure Analysis -->
                            <section class="analysis-section">
                                <div class="section-header">
                                    <h2 class="section-title">Failure Analysis <span class="text-muted" style="font-weight:400; font-size:0.9rem;">Today</span></h2>
                                </div>
                                <div id="failure-composition-container"></div>
                            </section>
                        </div>
                    </div>

                    <!-- Bottom Row: Issues + Watchlist -->
                    <div class="bottom-row">
                        <!-- Actionable Issues -->
                        <section class="issues-section">
                            <div class="section-header">
                                <h2 class="section-title">Actionable Issues</h2>
                                <button class="btn btn-ghost btn-sm" onclick="location.hash='#analysis?filter=All'">View all</button>
                            </div>
                            <div class="issues-grid">
                                <div class="issue-column">
                                    <div class="issue-column-header">
                                        <span>Critical Failures (${processed.filter(p => p.category === 'System Failure').length})</span>
                                        <a href="#analysis?filter=System Failure" class="text-accent" style="font-size:0.75rem; float:right;">View all</a>
                                    </div>
                                    <div class="issue-list" id="critical-failures-list"></div>
                                </div>
                                <div class="issue-column">
                                    <div class="issue-column-header">
                                        <span>Investigate (${processed.filter(p => p.category === 'New Failure' || p.category === 'Consistent Failure').length})</span>
                                        <a href="#analysis?filter=New Failure" id="view-all-investigate" class="text-accent" style="font-size:0.75rem;">View all</a>
                                    </div>
                                    <div class="issue-list" id="investigate-list"></div>
                                </div>
                                <div class="issue-column">
                                    <div class="issue-column-header">
                                        <span>Performance Bottlenecks (${processed.filter(p => p.category === 'Performance Regression').length})</span>
                                        <a href="#" id="view-all-perf" class="text-accent" style="font-size:0.75rem;">View all</a>
                                    </div>
                                    <div class="issue-list" id="performance-bottlenecks-list"></div>
                                </div>
                            </div>
                        </section>

                        <!-- Stability Watchlist (Low Priority) -->
                        <section class="matrix-section">
                            <div class="section-header">
                                <h2 class="section-title" title="Tests that are flaky or unstable">Stability Watchlist</h2>
                                <button class="btn btn-ghost btn-sm" onclick="location.hash='#analysis?filter=Flaky Tests'">View all</button>
                            </div>
                            <div class="composition-legend" style="margin-bottom: 16px;">
                                <div class="legend-item"><span class="legend-dot" style="background:#64748b;"></span> Flaky / Unreliable</div>
                                <div class="legend-item"><span class="legend-dot" style="background:#10b981;"></span> Stable</div>
                            </div>
                            <div class="matrix-list" id="stability-watchlist-list"></div>
                        </section>
                    </div>
                </div>
            `;

            // Draw Charts
            setTimeout(() => {
                const gaugeContainer = document.getElementById('gauge-pass-rate');
                if (gaugeContainer) {
                    charts.createRadialGauge(gaugeContainer, kpis.passRate.today, {
                        size: 80, // Slightly smaller
                        thickness: 6,
                        color: kpis.passRate.today > 90 ? '#10b981' : (kpis.passRate.today > 75 ? '#eab308' : '#ef4444')
                    });
                }

                // Render KPI Sparklines
                const passSpark = document.getElementById('kpi-spark-pass');
                if (passSpark) {
                    // Chronological data for sparkline
                    const sparkData = kpis.passRate.history.slice().reverse();
                    charts.createSparkline(passSpark, sparkData, {
                        width: passSpark.clientWidth,
                        height: 60,
                        color: '#10b981',
                        fill: true,
                        smooth: true,
                        formatValue: (v) => v.toFixed(1) + '%'
                    });
                }

                const runtimeSpark = document.getElementById('kpi-spark-runtime');
                if (runtimeSpark) {
                    const sparkData = kpis.runtime.history.slice().reverse().map(d => ({
                        label: d.label,
                        value: d.value // duration in ms
                    }));

                    charts.createSparkline(runtimeSpark, sparkData, {
                        width: runtimeSpark.clientWidth,
                        height: 60,
                        color: '#4f46e5',
                        fill: true,
                        smooth: true,
                        formatValue: (v) => Utils.formatDuration(v)
                    });
                }

            }, 50);

            // Render Composition Bar
            const totalFailures = processed.filter(p => p.category !== 'Stable').length;
            const segments = [
                { label: 'System Failure', key: 'System Failure', isCategory: true, color: '#7e22ce' }, // Purple
                { label: 'New Failure', key: 'New Failure', isCategory: true, color: '#ef4444' }, // Red
                { label: 'Consistent Failure', key: 'Consistent Failure', isCategory: true, color: '#f97316' }, // Orange 
                { label: 'Flaky/Unreliable', key: 'Unreliable', isGroup: true, subKeys: ['Flaky', 'Unreliable'], color: '#64748b' } // Slate/Gray-ish
            ];

            const compositionHTML = `
                <div class="failure-composition-bar">
                    ${segments.map(s => {
                let count = 0;
                if (s.isGroup) {
                    count = processed.filter(p => s.subKeys.includes(p.category)).length;
                } else {
                    count = processed.filter(p => p.category === s.key).length;
                }

                const pct = totalFailures > 0 ? (count / totalFailures) * 100 : 0;
                if (pct === 0) return '';
                return `<div class="composition-segment" style="width:${pct}%; background:${s.color};" title="${s.label}: ${count}">${Math.round(pct)}%</div>`;
            }).join('')}
                </div>
    <div class="composition-legend">
        ${segments.map(s => `
                        <div class="legend-item">
                            <span class="legend-dot" style="background:${s.color};"></span>
                            ${s.label}
                        </div>
                    `).join('')}
        <div style="margin-left:auto; font-weight:700; color:var(--text-primary); font-size:1.2rem;">${totalFailures} <span class="text-muted" style="font-size:0.75rem; font-weight:500;">Total Failures</span></div>
    </div>
`;
            const compContainer = document.getElementById('failure-composition-container');
            if (compContainer) compContainer.innerHTML = compositionHTML;

            // Render Lists
            const renderTestItem = (test, showDetails = false) => {
                let iconColor = '#ef4444';
                let iconBg = '#fef2f2';
                if (test.category === 'Flaky' || test.category === 'Unreliable') {
                    iconColor = '#64748b'; // Gray/Slate
                    iconBg = '#f1f5f9';
                } else if (test.category === 'System Failure') {
                    iconColor = '#7e22ce'; // Purple
                    iconBg = '#f5f3ff';
                } else if (test.category === 'Consistent Failure') {
                    iconColor = '#f97316'; // Orange
                    iconBg = '#ffedd5';
                } else if (test.category === 'Performance Regression') {
                    iconColor = '#3b82f6'; // Blue
                    iconBg = '#eff6ff';
                }

                let detailsHtml = '';
                if (showDetails) {
                    if (test.category === 'Performance Regression' && test.perfRegression) {
                        const reg = test.perfRegression;
                        detailsHtml = `<span class="text-muted" style="display:block; font-size:0.75rem;">
    Jumped from ${Utils.formatDuration(reg.baseline)} to ${Utils.formatDuration(reg.current)} (${Math.round(reg.pct)}% increase)
                        </span>`;
                    } else {
                        detailsHtml = `<span class="text-muted" style="display:block; font-size:0.75rem;">First Seen: ${test.firstSeenDate} • Build #${test.firstSeenBuild}</span>`;
                    }
                }

                return `
    <div class="issue-item">
                    <div class="issue-icon" style="background:${iconBg}; color:${iconColor};">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                    </div>
                    <div class="issue-content">
                        <div class="issue-name">${test.name}</div>
                        <div class="issue-status">
                            ${test.category} 
                            ${detailsHtml}
                        </div>
                    </div>
                </div>
    `;
            };

            const renderWatchlistItem = (t) => {
                let color = '#f59e0b';
                return `
    <div class="matrix-item" style="padding: 12px;">
                    <span class="status-indicator" style="background:${color};"></span>
                    <div class="issue-content">
                        <div class="issue-name">${t.name}</div>
                        <div class="issue-status" style="font-size:0.7rem;">
                            ${t.category} in last ${state.filterBuilds} runs
                            <span class="text-muted" style="display:block; margin-top: 4px;">
                                Failed ${t.totalRunsInWindow}/${state.filterBuilds} runs and ${t.rerunCount} times passed after rerunning
                            </span>
                        </div>
                    </div>
                </div>
    `;
            };

            const criticalList = document.getElementById('critical-failures-list');
            if (criticalList) {
                criticalList.innerHTML = processed
                    .filter(p => p.category === 'System Failure')
                    .slice(0, 4)
                    .map(t => renderTestItem(t, true)).join('');
            }

            const investigateList = document.getElementById('investigate-list');
            if (investigateList) {
                const investigateItems = processed.filter(p => p.category === 'New Failure' || p.category === 'Consistent Failure');
                investigateList.innerHTML = investigateItems
                    .slice(0, 4)
                    .map(t => renderTestItem(t, true)).join('');
            }

            const perfList = document.getElementById('performance-bottlenecks-list');
            if (perfList) {
                const perfItems = processed.filter(p => p.category === 'Performance Regression');
                perfList.innerHTML = perfItems
                    .slice(0, 4)
                    .map(t => renderTestItem(t, true)).join('');
            }

            // Stability Watchlist
            const matrixList = document.getElementById('stability-watchlist-list');
            if (matrixList) {
                matrixList.innerHTML = processed
                    .filter(p => p.category === 'Flaky' || p.category === 'Unreliable')
                    .slice(0, 6)
                    .map(t => renderWatchlistItem(t)).join('');
            }

            // Setup event listeners for "View All" links
            setTimeout(() => {
                const viewAllInvestigate = document.getElementById('view-all-investigate');
                if (viewAllInvestigate) {
                    viewAllInvestigate.addEventListener('click', (e) => {
                        // Default behavior handles the href hash change now
                    });
                }

                const viewAllPerf = document.getElementById('view-all-perf');
                if (viewAllPerf) {
                    viewAllPerf.addEventListener('click', (e) => {
                        e.preventDefault();
                        window.location.hash = 'analysis';
                        // Note: If there's no specific tab for performance yet, 
                        // we might default to the main analysis view or a specific filter
                    });
                }
            }, 500);

        };

        renderView();
    }
};
