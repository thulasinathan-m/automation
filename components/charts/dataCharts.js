/**
 * Data Charts Page Component
 */
import { dataLoader } from '../../js/dataLoader.js';
import { Utils } from '../../js/util.js';

export const DataCharts = {
    render: async function (container) {
        container.innerHTML = '<div class="loading-spinner">Loading charts...</div>';

        try {
            const results = await dataLoader.getTestResults();
            this.renderCharts(container, results);
        } catch (error) {
            container.innerHTML = `<div class="error-message">Error: ${error.message}</div>`;
            console.error(error);
        }
    },

    renderCharts: function (container, results) {
        const { tests } = results;

        // No need to flatten and regroup. We use the hierarchical structure from DataLoader directly.
        // Structure: tests array -> each test has { ..., runs: [...] }
        // Latest run is the last element in 'runs' array.

        const formatTime = (isoString) => {
            if (!isoString) return 'N/A';
            const date = new Date(isoString);
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        };

        const toggleAllReruns = (masterBtn) => {
            const isExpanding = !masterBtn.classList.contains('active');
            masterBtn.classList.toggle('active', isExpanding);

            const allToggles = container.querySelectorAll('.btn-toggle-rerun.main-toggle');
            allToggles.forEach(btn => {
                if (isExpanding !== btn.classList.contains('active')) {
                    btn.click();
                }
            });
        };

        // Updated Individual Toggle Handler
        const toggleReruns = (id, btn) => {
            const childRows = container.querySelectorAll(`.child-row-${id}`); // ID is now just Name
            const parentRow = btn.closest('tr');
            const parentTbody = btn.closest('tbody');
            const isActive = btn.classList.contains('active');

            if (isActive) {
                childRows.forEach(row => {
                    row.classList.remove('visible');
                    setTimeout(() => row.style.display = 'none', 300);
                });
                btn.classList.remove('active');
                parentRow.classList.remove('expanded');
                if (parentTbody) parentTbody.classList.remove('expanded-group');
            } else {
                childRows.forEach(row => {
                    row.style.display = 'table-row';
                    setTimeout(() => row.classList.add('visible'), 10);
                });
                btn.classList.add('active');
                parentRow.classList.add('expanded');
                if (parentTbody) parentTbody.classList.add('expanded-group');
            }
        };

        const getStatusBadge = (status) => {
            const s = status ? status.toLowerCase() : 'unknown';
            return `<span class="status-pill ${s}">${s}</span>`;
        };

        const renderMetric = (val, type) => {
            if (val === '-' || val === 0 || val === null || val === undefined) return `<span class="metric-val neutral">-</span>`;
            if (type === 'pass') return `<span class="metric-val pass">${val}</span>`;
            if (type === 'fail') return `<span class="metric-val fail">${val}</span>`;
            return `<span class="metric-val">${val}</span>`;
        };

        container.innerHTML = `
        <div class="card">
            <div class="section-header">
                <h3>Test Execution Details</h3>
                <div class="table-actions">
                     <span class="text-muted" style="font-size: 0.85rem">Showing ${tests.length} tests</span>
                </div>
            </div>
            
            <div class="data-table-container">
                <table class="data-table-detailed single-row-header">
                    <thead>
                        <tr>
                            <th class="text-left" style="width: 25%">
                                <div style="display: flex; align-items: center;">
                                    <button class="btn-toggle-rerun" id="btn-toggle-all" title="Expand/Collapse All">
                                        <svg class="icon-svg" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"></path></svg>
                                    </button>
                                    <span>TestCase / Attempt</span>
                                </div>
                            </th>
                            <th class="col-separator">Status</th>
                            <th class="composite-header col-separator">
                                <div class="header-main">Scenario</div>
                                <div class="header-sub">Total | Pass | Fail</div>
                            </th>
                            <th class="composite-header col-separator">
                                <div class="header-main">Steps</div>
                                <div class="header-sub">Total | Pass | Fail</div>
                            </th>
                            <th class="col-separator">Reruns</th>
                            <th>Execution Time</th>
                            <th class="col-separator">Duration</th>
                            <th>Links</th>
                        </tr>
                    </thead>
                    ${tests.map(test => {
            const runs = test.runs || [];
            const lastRun = runs.length > 0 ? runs[runs.length - 1] : { steps: {} };
            const previousRuns = runs.length > 1 ? runs.slice(0, runs.length - 1).reverse() : [];

            // Metrics for the top-level row (Summarized from test object or last run)
            // If test.status is 'passed', we assume all scenarios in final run passed? 
            // Actually 'scenario' per test seem to be 1 in JSON.
            const totalScenarios = 1;
            const passedScenarios = test.status === 'pass' || test.status === 'passed' ? 1 : 0;
            const failedScenarios = test.status === 'failed' ? 1 : 0;

            const steps = lastRun.steps || { total: '-', passed: '-', failed: '-' };

            const hasReruns = previousRuns.length > 0;
            // const groupId = test.id.replace(/\s+/g, '-'); // Sanitize ID for DOM if needed, but simple string usually ok if no special chars
            // Let's rely on simple replace for ID safely
            const groupId = test.id.replace(/[^a-zA-Z0-9-_]/g, '_');

            const toggleBtn = hasReruns
                ? `<button class="btn-toggle-rerun main-toggle" data-id="${groupId}">
                             <svg class="icon-svg" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"></path></svg>
                           </button>`
                : `<button class="btn-toggle-rerun" style="visibility: hidden; pointer-events: none;">
                             <svg class="icon-svg" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"></path></svg>
                           </button>`;

            // Main Row
            const mainRow = `
                        <tr class="parent-row" data-id="${groupId}">
                            <td class="cell-left">
                                <div style="display: flex; align-items: center;">
                                    ${toggleBtn}
                                    <span title="${test.name}">${test.name}</span>
                                </div>
                            </td>
                            <td class="col-separator">${getStatusBadge(test.status)}</td>
                            <td class="col-group-scenario col-separator">
                                <div class="composite-data">
                                    ${renderMetric(totalScenarios, 'total')}
                                    <span class="divider">|</span>
                                    ${renderMetric(passedScenarios, 'pass')}
                                    <span class="divider">|</span>
                                    ${renderMetric(failedScenarios > 0 ? failedScenarios : '-', 'fail')}
                                </div>
                            </td>
                            <td class="col-group-steps col-separator">
                                <div class="composite-data">
                                    ${renderMetric(steps.total, 'total')}
                                    <span class="divider">|</span>
                                    ${renderMetric(steps.passed, 'pass')}
                                    <span class="divider">|</span>
                                    ${renderMetric(steps.failed !== '-' && steps.failed > 0 ? steps.failed : '-', 'fail')}
                                </div>
                            </td>
                            <td class="col-separator">
                                ${hasReruns ? `<span class="badge-rerun-count">${previousRuns.length}</span>` : '-'}
                            </td>
                            <td style="color: #64748b; font-size: 0.8rem;">${formatTime(test.lastSeen)}</td>
                            <td class="duration-mono col-separator">${Utils.formatDuration(test.duration)}</td>
                            <td>
                                <div class="action-links">
                                    <a href="#" class="link-icon">HTML</a>
                                    <a href="#" class="link-icon">TXT</a>
                                    <a href="#" class="link-icon">CSV</a>
                                </div>
                            </td>
                        </tr>
                        ${this.generatePreviousRunsRows(previousRuns, groupId, getStatusBadge, renderMetric, formatTime)}
                        <tr class="group-spacer"><td colspan="8"></td></tr>
                    `;
            // Wrap in tbody
            const statusClass = (test.status === 'pass' || test.status === 'passed') ? 'group-status-pass' : 'group-status-fail';
            return `<tbody class="test-group ${statusClass}" id="group-${groupId}">${mainRow}</tbody>`;
        }).join('')}
                </table>
            </div>
        </div>
    `;

        const toggleAllBtn = container.querySelector('#btn-toggle-all');
        if (toggleAllBtn) {
            toggleAllBtn.addEventListener('click', (e) => toggleAllReruns(e.currentTarget));
        }

        container.querySelectorAll('.btn-toggle-rerun.main-toggle').forEach(btn => {
            btn.addEventListener('click', (e) => toggleReruns(btn.dataset.id, btn));
        });
    },

    // Helper: Generate Previous Runs as actual <tr> elements
    generatePreviousRunsRows: function (runs, groupId, getStatusBadge, renderMetric, formatTime) {
        return runs.map((run, index) => {
            const steps = run.steps || { total: '-', passed: '-', failed: '-' };
            // runs are already reversed in the call above (latest previous first)
            // Let's say we have runs [3, 2, 1] (latest was 4). map index 0 -> Run #3
            const attemptNumber = run.runId;

            const isLast = index === runs.length - 1;
            const lastChildClass = isLast ? 'is-last-child' : '';

            // Previous run scenarios
            // Infer from status
            const passed = run.status === 'passed' ? 1 : 0;
            const failed = run.status === 'failed' ? 1 : 0;

            return `
            <tr class="child-row child-row-${groupId} ${lastChildClass}" style="display: none;">
                <td class="cell-left" style="padding-left: 3.8rem;">
                    <span class="attempt-tag">Run #${attemptNumber}</span>
                </td>
                <td class="col-separator">${getStatusBadge(run.status)}</td>
                <td class="col-group-scenario col-separator">
                    <div class="composite-data">
                        <span class="metric-val total">1</span>
                        <span class="divider">|</span>
                        ${renderMetric(passed, 'pass')}
                        <span class="divider">|</span>
                        ${renderMetric(failed > 0 ? failed : '-', 'fail')}
                    </div>
                </td>
                <td class="col-group-steps col-separator">
                    <div class="composite-data">
                        ${renderMetric(steps.total, 'total')}
                        <span class="divider">|</span>
                        ${renderMetric(steps.passed, 'pass')}
                        <span class="divider">|</span>
                        ${renderMetric(steps.failed !== '-' && steps.failed > 0 ? steps.failed : '-', 'fail')}
                    </div>
                </td>
                <td>-</td>
                <td style="color: #64748b; font-size: 0.8rem;">${formatTime(run.lastSeen)}</td>
                <td class="duration-mono">${Utils.formatDuration(run.duration)}</td>
                <td>
                    <div class="action-links">
                        <a href="#" class="link-icon">HTML</a>
                        <a href="#" class="link-icon">TXT</a>
                        <a href="#" class="link-icon">CSV</a>
                    </div>
                </td>
            </tr>
            `;
        }).join('');
    }
};
