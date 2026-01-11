/**
 * Data Charts Page Component
 */
import { dataLoader } from './dataLoader.js';
import { Utils } from './utils.js';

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

        // Group tests by ID to identify attempts of the same test
        const groupedMap = new Map();
        tests.forEach(test => {
            if (!groupedMap.has(test.id)) {
                groupedMap.set(test.id, []);
            }
            groupedMap.get(test.id).push(test);
        });

        // Convert to array of groups, identifying latest and previous runs
        const groupedData = Array.from(groupedMap.values()).map(runs => {
            const sortedRuns = [...runs].reverse();
            return {
                latest: sortedRuns[0],
                previous: sortedRuns.slice(1)
            };
        });

        const relevantGroups = groupedData;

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
            const childRows = container.querySelectorAll(`.child-row-${id}`);
            const parentRow = btn.closest('tr'); // Still needed for immediate row styles if any
            const parentTbody = btn.closest('tbody'); // Get the group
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
            const s = status.toLowerCase();
            return `<span class="status-pill ${s}">${s}</span>`;
        };

        const renderMetric = (val, type) => {
            if (val === '-' || val === 0) return `<span class="metric-val neutral">${val}</span>`;
            if (type === 'pass') return `<span class="metric-val pass">${val}</span>`;
            if (type === 'fail') return `<span class="metric-val fail">${val}</span>`;
            return `<span class="metric-val">${val}</span>`;
        };

        container.innerHTML = `
        <div class="card">
            <div class="section-header">
                <h3>Test Execution Details</h3>
                <div class="table-actions">
                     <span class="text-muted" style="font-size: 0.85rem">Showing ${relevantGroups.length} unique tests</span>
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
                    ${relevantGroups.map(group => {
            const test = group.latest;
            const previousRuns = group.previous;
            const steps = test.steps || { total: '-', passed: '-', failed: '-' };
            const rerunCount = test.rerun || 0;
            const totalExecs = 1 + rerunCount;
            let scenPass = test.status === 'passed' ? 1 : 0;
            let scenFail = test.status === 'passed' ? rerunCount : totalExecs;

            if (test.status === 'passed') {
                scenFail = rerunCount;
            } else {
                scenPass = 0;
                scenFail = totalExecs;
            }

            const timestamp = test.lastSeen || 'N/A';
            const groupId = test.id;
            const hasReruns = previousRuns.length > 0;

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
                        <span>${test.name}</span>
                    </div>
                </td>
                <td class="col-separator">${getStatusBadge(test.status)}</td>
                <td class="col-group-scenario col-separator">
                    <div class="composite-data">
                        ${renderMetric(totalExecs, 'total')}
                        <span class="divider">|</span>
                        ${renderMetric(scenPass, 'pass')}
                        <span class="divider">|</span>
                        ${renderMetric(scenFail > 0 ? scenFail : '-', 'fail')}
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
                <td style="color: #64748b; font-size: 0.8rem;">${formatTime(timestamp)}</td>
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
        `;
            // Wrap in tbody
            return `<tbody class="test-group" id="group-${groupId}">${mainRow}</tbody>`;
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
            const attemptNumber = runs.length - index;
            const isLast = index === runs.length - 1;
            const lastChildClass = isLast ? 'is-last-child' : '';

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
                        ${renderMetric(run.status === 'passed' ? 1 : 0, 'pass')}
                        <span class="divider">|</span>
                        ${renderMetric(run.status === 'failed' ? 1 : '-', 'fail')}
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
