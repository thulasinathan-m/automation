/**
 * Dashboard Page Component - Analytical Layout
 */

import { dataLoader } from '../../js/dataLoader.js';
import { Utils } from '../../js/util.js';
import { charts } from '../../js/charts.js';
import { TemplateManager } from '../../js/templateManager.js';

const state = { filterBuilds: 10 };

export const Dashboard = {
    render: async function (container) {
        console.log("Dashboard: Initializing render process.");
        container.innerHTML = '<div class="loading-spinner">Loading dashboard analytics...</div>';
        try {
            const data = await this.fetchData();
            console.log("Dashboard: Data fetched successfully.");
            await this.renderDashboard(container, data);
            console.log("Dashboard: Rendered successfully.");
        } catch (error) {
            console.error("Dashboard: Error during render process:", error);
            this.renderError(container, error);
        }
    },

    fetchData: async () => {
        const [results, metrics, drilldownData, durationBaselines] = await Promise.all([
            dataLoader.getTestResults(),
            dataLoader.getMetrics(),
            dataLoader.getDrilldownData(),
            dataLoader.getDurationBaselines()
        ]);
        return { results, metrics, drilldownData, durationBaselines };
    },

    renderError: (container, error) => {
        container.innerHTML = `
            <div class="error-message">
                <h3>Failed to load dashboard</h3>
                <p>${error.message}</p>
                <button class="btn btn-primary" onclick="location.reload()">Retry</button>
            </div>`;
    },

    renderDashboard: async function (container, data) {
        const processed = this.getProcessedTests(data);
        const kpis = this.calculateKPIs(data.metrics);

        await this.renderLayout(container, data.metrics.current, kpis, processed);
        this.initVisuals(processed, data.results, data.metrics, kpis);
        this.initLists(processed);
    },

    calculateKPIs: (metrics) => {
        const trendData = [metrics.current, ...metrics.history];
        return {
            passRate: Dashboard.calculateKPI(trendData, state.filterBuilds, 'passRate'),
            runtime: Dashboard.calculateKPI(trendData, state.filterBuilds, 'duration')
        };
    },

    calculateKPI: (data, count, key) => {
        const recent = [...data.slice(0, count)].reverse();
        const currentVal = recent[recent.length - 1][key];

        // Safety check for numeric calculation
        const numericValues = recent.map(d => parseFloat(d[key])).filter(v => !isNaN(v));
        const avgVal = numericValues.length > 0 ?
            numericValues.reduce((acc, curr) => acc + curr, 0) / numericValues.length :
            parseFloat(currentVal) || 0;

        return {
            today: currentVal,
            diff: avgVal !== 0 ? ((parseFloat(currentVal) - avgVal) / avgVal) * 100 : 0,
            history: recent.map(d => ({
                value: d[key],
                label: d.buildNum ? `#${d.buildNum}` : '',
                date: d.date ? new Date(d.date).toLocaleDateString() : ''
            }))
        };
    },

    getProcessedTests: (data) => {
        const recentBuilds = [data.metrics.current, ...data.metrics.history].slice(0, state.filterBuilds);
        const maxBuild = Math.max(...recentBuilds.map(b => b.buildNum));
        const minBuild = Math.min(...recentBuilds.map(b => b.buildNum));

        const testsByName = data.results.tests.reduce((acc, t) => {
            if (!acc[t.name] || (t.status === 'passed' && acc[t.name].status !== 'passed')) acc[t.name] = t;
            return acc;
        }, {});

        return Object.keys(testsByName).map(name =>
            Dashboard.processSingleTest(name, testsByName[name], data, minBuild, maxBuild)
        );
    },

    processSingleTest: (name, testResult, data, minBuild, maxBuild) => {
        const entry = (data.drilldownData.allEntries || []).find(e => e.name === name) || { history: [] };
        const history = entry.history.filter(h => h.build >= minBuild && h.build <= maxBuild);
        const perfRegression = Dashboard.getPerfRegression(name, testResult, data.durationBaselines);
        const category = Dashboard.getTestCategory(testResult, entry, history, maxBuild, perfRegression);

        return {
            ...entry, name, history, category, perfRegression,
            firstSeenDate: testResult?.firstSeen || 'N/A',
            firstSeenBuild: entry.history.length > 0 ? entry.history.sort((a, b) => a.build - b.build)[0].build : 'N/A',
            rerunCount: testResult?.rerun || 0,
            totalRunsInWindow: history.length,
            currStatus: testResult?.status || 'unknown'
        };
    },

    getPerfRegression: (name, testResult, baselines) => {
        const current = testResult?.duration || 0;
        const baseline = baselines?.baselines?.[name] || current;
        if (current <= baseline) return null;

        // Condition 1: Current duration must be more than 3 minutes (180,000ms)
        const minDuration = 180000;
        if (current <= minDuration) return null;

        const diff = current - baseline;
        const pct = baseline > 0 ? (diff / baseline) * 100 : 0;

        // Multiplier scaling from 3.5x to 1.5x based on baseline
        // Scaling range: 0 to 20 minutes (1,200,000ms)
        const scaleRange = 1200000;
        const maxMultiplier = 3.5;
        const minMultiplier = 1.5;

        const baselineClamped = Math.min(baseline, scaleRange);
        const multiplier = maxMultiplier - ((maxMultiplier - minMultiplier) * (baselineClamped / scaleRange));

        if (current > (baseline * multiplier)) {
            return { baseline, current, pct };
        }
        return null;
    },

    getTestCategory: (test, entry, history, maxBuild, perf) => {
        // Priority 1: Use explicit failType from data source if available
        if (test.failType) {
            const labelMap = {
                'system failure': 'System Failure',
                'consistent failure': 'Consistent Failure',
                'new failure': 'New Failure',
                'flaky failure': 'Flaky Failure'
            };
            const mapped = labelMap[test.failType.toLowerCase()];
            if (mapped) return mapped;
        }

        const failedNow = test.status === 'failed' || test.status === 'error';

        // Priority 2: Performance regressions
        if (perf) return 'Performance Regression';

        // Priority 3: Flaky passes (passed but had reruns)
        if (!failedNow && test.rerun > 0) return 'Unreliable Tests';

        // Priority 4: Stable tests
        if (!failedNow) return 'Stable';

        // Priority 5: Failure analysis logic
        const lastBuildFailed = history.filter(h => h.build >= maxBuild - 4).length >= 3;
        const passedPrev = !entry.history.some(h => h.build === (maxBuild - 1));

        if (test.appError) return 'System Failure';
        if (passedPrev) return 'New Failure';
        if (lastBuildFailed) return 'Consistent Failure';
        if (history.length / state.filterBuilds >= 0.3) return 'Flaky Failure';
        if (test.rerun > 0) return 'Unreliable Tests';
        return 'Other Failure';
    },

    renderLayout: async (container, currentMetrics, kpis, processed) => {
        const impact = currentMetrics.impact || {};
        const layoutData = {
            ...currentMetrics,
            timeSaved: impact.timeSaved || '0 mins',
            coverageCurrent: impact.coverage?.current || 0,
            coverageDirection: impact.coverage?.direction || 'up',
            coverageChange: impact.coverage?.change || 0,
            passRateDiff: Math.abs(kpis.passRate.diff).toFixed(1),
            passRateDirection: kpis.passRate.diff >= 0 ? '↑' : '↓',
            passRateColor: kpis.passRate.diff >= 0 ? '#10b981' : '#ef4444',
            passRateBg: kpis.passRate.diff >= 0 ? '#ecfdf5' : '#fef2f2',
            systemFailureCount: processed.filter(p => p.category === 'System Failure').length,
            investigateCount: processed.filter(p => p.category === 'New Failure' || p.category === 'Consistent Failure').length,
            perfRegressionCount: processed.filter(p => p.category === 'Performance Regression').length,
            passedCount: currentMetrics.passed || 0,
            passedFlakyCount: currentMetrics.passedFlaky || 0,
            failedCount: currentMetrics.failed || 0,
            failedFlakyCount: currentMetrics.failedFlaky || 0,
            totalTests: currentMetrics.totalTests || 0,
            duration: currentMetrics.duration || 'N/A'
        };

        console.group("Dashboard Rendering Debug");
        console.log("Current Metrics:", currentMetrics);
        console.log("Generated layoutData:", layoutData);
        console.log("Rendering 'components/dashboard/dashboard.html'...");

        const renderedHtml = await TemplateManager.render('components/dashboard/dashboard.html', layoutData);
        container.innerHTML = renderedHtml;
        console.groupEnd();
    },

    initVisuals: (processed, results, metrics, kpis) => {
        setTimeout(() => {
            Dashboard.renderCharts(kpis, [metrics.current, ...metrics.history]);
            Dashboard.renderCompositionBar(processed);
            Dashboard.renderStepCategories(results);
            Dashboard.renderBreakdownSection(results);
            Dashboard.setupListeners();
        }, 50);
    },

    renderCharts: (kpis, trendData) => {
        const gaugeEl = document.getElementById('gauge-pass-rate');
        if (gaugeEl) charts.createAnimatedCircularProgressBar(gaugeEl, kpis.passRate.today, "", {
            size: 250, thickness: 12, passThreshold: 90, colorPass: '#10b981', colorFail: '#ef4444', bgColor: '#e5e7eb', textColor: '#111827'
        });

        const trendEl = document.getElementById('gauge-trend-chart');
        if (trendEl) charts.createSparkline(trendEl, trendData.slice(0, 30).reverse().map(d => ({
            value: d.passRate, label: d.buildNum ? `#${d.buildNum}` : '', date: d.date
        })), { color: '#10b981', fill: true, smooth: true, fillOpacity: 0.15, strokeWidth: 3, height: 120, formatValue: (v) => v.toFixed(1) + '%' });
    },

    renderCompositionBar: (processed) => {
        const failed = processed.filter(p => p.category !== 'Stable');
        const segments = [
            { label: 'System', key: 'System Failure', color: '#ef4444' }, // Vivid Red
            { label: 'New', key: 'New Failure', color: '#f97316' },    // Deeper Orange
            { label: 'Consistent', key: 'Consistent Failure', color: '#fb923c' }, // Mild Orange
            { label: 'Flaky', keys: ['Flaky Failure', 'Unreliable Tests'], color: '#fbbf24' } // Golden Yellow
        ];

        const container = document.getElementById('failure-composition-container');
        if (container) container.innerHTML = Dashboard.generateCompositionHTML(failed, segments);
    },

    generateCompositionHTML: (failed, segments) => {
        const total = failed.length;
        const barHTML = segments.map(s => {
            const count = failed.filter(p => s.key ? p.category === s.key : s.keys.includes(p.category)).length;
            const flexValue = total > 0 ? count : 0;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;

            return flexValue > 0
                ? `<div class="composition-segment" style="flex:${flexValue}; background:${s.color};" title="${s.label}: ${count} (${pct}%)">
                    <span class="segment-pct">${pct}%</span>
                   </div>`
                : '';
        }).join('');

        const legendHTML = segments.map(s => `
            <div class="legend-item">
                <span class="legend-dot" style="background:${s.color}; box-shadow: 0 0 10px ${s.color}66;"></span>
                ${s.label}
            </div>`).join('');

        return `
            <div class="failure-composition-bar">
                ${barHTML}
            </div>
            <div class="composition-legend">
                ${legendHTML}
                <div class="total-failures-label">
                    <span class="count">${total}</span>
                    <span class="label">Total Failures</span>
                </div>
            </div>`;
    },

    renderStepCategories: async (results) => {
        const failed = results.tests.filter(t => t.status === 'failed' || t.status === 'error');
        const counts = failed.reduce((acc, t) => {
            const s = t.failCategory || 'Unknown Category';
            acc[s] = (acc[s] || 0) + 1;
            return acc;
        }, {});

        const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
        const colors = {
            'Payment Confirmation': '#10b981', // Emerald
            'Update Stock': '#f59e0b',          // Amber
            'API Call': '#3b82f6',              // Blue
            'Click Action': '#ef4444',          // Red
            'Validation': '#8b5cf6',            // Violet
            'Navigation': '#06b6d4',            // Cyan
            'default': '#6366f1'                // Indigo
        };

        const items = sorted.map(([step, count]) => ({
            step, count, color: colors[step] || colors.default, suffix: count === 1 ? 'Failure' : 'Failures'
        }));

        const el = document.getElementById('step-category-container');
        if (el) el.innerHTML = await TemplateManager.renderList('step-item-template', items);

        const countDisplay = document.getElementById('category-count-display');
        if (countDisplay) countDisplay.textContent = sorted.length;
        const totalDisplay = document.getElementById('grouped-failures-count');
        if (totalDisplay) totalDisplay.textContent = sorted.reduce((a, b) => a + b[1], 0);
    },

    renderBreakdownSection: async (results) => {
        const failed = results.tests.filter(t => t.status === 'failed' || t.status === 'error');

        // Group by service/category
        const serviceCounts = failed.reduce((acc, t) => {
            const service = t.failCategory || 'Unknown Service';
            acc[service] = (acc[service] || 0) + 1;
            return acc;
        }, {});

        const sorted = Object.entries(serviceCounts).sort((a, b) => b[1] - a[1]);
        const totalFailures = sorted.reduce((sum, [, count]) => sum + count, 0);

        // Update summary cards
        const totalFailuresDisplay = document.getElementById('total-failures-display');
        if (totalFailuresDisplay) totalFailuresDisplay.textContent = totalFailures;

        const mostAffectedService = document.getElementById('most-affected-service');
        if (mostAffectedService && sorted.length > 0) {
            mostAffectedService.textContent = sorted[0][0];
        }

        const systemsImpacted = document.getElementById('systems-impacted-display');
        if (systemsImpacted) systemsImpacted.textContent = sorted.length;

        // Service icons and colors - matching screenshot
        const serviceConfig = {
            'Payment Service': { icon: '💳', iconBg: '#fef2f2', iconColor: '#dc2626', barColor: '#ef4444' },
            'User Profile': { icon: '👤', iconBg: '#fef3c7', iconColor: '#d97706', barColor: '#f59e0b' },
            'Order Management': { icon: '📦', iconBg: '#fed7aa', iconColor: '#ea580c', barColor: '#fb923c' },
            'Inventory System': { icon: '📊', iconBg: '#dbeafe', iconColor: '#2563eb', barColor: '#60a5fa' },
            'default': { icon: '⚠️', iconBg: '#f3f4f6', iconColor: '#6b7280', barColor: '#9ca3af' }
        };

        // Populate gradient bar
        const gradientBar = document.getElementById('breakdown-gradient-bar');
        if (gradientBar && totalFailures > 0) {
            const gradientHTML = sorted.map(([service, count]) => {
                const config = serviceConfig[service] || serviceConfig.default;
                const percentage = (count / totalFailures) * 100;
                return `<div class="gradient-segment" style="width: ${percentage}%; background: ${config.barColor};"></div>`;
            }).join('');
            gradientBar.innerHTML = gradientHTML;
        }

        // Create breakdown items
        const items = sorted.map(([service, count]) => {
            const config = serviceConfig[service] || serviceConfig.default;
            const percentage = totalFailures > 0 ? (count / totalFailures) * 100 : 0;

            return {
                name: service,
                count,
                countSuffix: count === 1 ? '' : 'S',
                sublabel: `${count} ${count === 1 ? 'failure' : 'failures'}`,
                percentage: percentage.toFixed(1),
                icon: config.icon,
                iconBg: config.iconBg,
                iconColor: config.iconColor,
                barColor: config.barColor
            };
        });

        const el = document.getElementById('breakdown-service-list');
        if (el) el.innerHTML = await TemplateManager.renderList('breakdown-item-template', items);
    },

    initLists: async (processed) => {
        Dashboard.renderActionableIssues(processed);
        Dashboard.renderStabilityWatchlist(processed);
    },

    renderActionableIssues: async (processed) => {
        const renderCol = async (id, filterFn, showDetails) => {
            const el = document.getElementById(id);
            if (!el) return;
            const items = processed.filter(filterFn).slice(0, 4);
            el.innerHTML = (await Promise.all(items.map(t => Dashboard.renderTestItem(t, showDetails)))).join('');
        };

        await renderCol('critical-failures-list', p => p.category === 'System Failure', true);
        await renderCol('investigate-list', p => p.category === 'New Failure' || p.category === 'Consistent Failure', true);
        await renderCol('performance-bottlenecks-list', p => p.category === 'Performance Regression', true);
    },

    renderTestItem: async (test, showDetails) => {
        const config = {
            'Flaky Failure': '#fbbf24',
            'Unreliable Tests': '#fbbf24',
            'System Failure': '#ef4444',
            'Consistent Failure': '#fb923c',
            'Performance Regression': '#3b82f6',
            'New Failure': '#f97316'
        };
        const color = config[test.category] || '#ef4444';
        const bh = test.category === 'Performance Regression' && test.perfRegression
            ? `Jumped from ${Utils.formatDuration(test.perfRegression.baseline)} to ${Utils.formatDuration(test.perfRegression.current)} (${Math.round(test.perfRegression.pct)}% inc)`
            : `First Seen: ${test.firstSeenDate} • Build #${test.firstSeenBuild}`;

        return await TemplateManager.render('issue-item-template', {
            ...test, borderColor: color, iconColor: color, iconBg: color + '1a', detailsHtml: showDetails ? `<span class="text-muted" style="display:block; font-size:0.75rem;">${bh}</span>` : ''
        });
    },

    renderStabilityWatchlist: async (processed) => {
        const items = processed.filter(p => p.category === 'Flaky Failure' || p.category === 'Unreliable Tests').slice(0, 6);
        const data = items.map(t => {
            const color = '#fbbf24'; // Golden Yellow for Flaky/Unreliable
            return {
                ...t,
                borderColor: color,
                statusColor: color,
                filterBuilds: state.filterBuilds
            };
        });
        const el = document.getElementById('stability-watchlist-list');
        if (el) el.innerHTML = await TemplateManager.renderList('watchlist-item-template', data);
    },

    setupListeners: () => {
        const viewAllPerf = document.getElementById('view-all-perf');
        if (viewAllPerf) viewAllPerf.onclick = (e) => { e.preventDefault(); window.location.hash = 'analysis'; };
    }
};
