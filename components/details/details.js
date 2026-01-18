/**
 * Details Page Component
 * Comprehensive list of all test cases with logs
 */
import { dataLoader } from '../../js/dataLoader.js';

export const Details = {
    render: async function (container) {
        container.innerHTML = '<div class="loading-spinner">Loading detailed results...</div>';

        try {
            const data = await dataLoader.getTestResults();
            this.renderContent(container, data);
        } catch (error) {
            container.innerHTML = `<div class="error-message">Error: ${error.message}</div>`;
        }
    },

    renderContent: function (container, data) {
        // Flatten the structure if needed
        let tests = [];
        if (data.suites) {
            data.suites.forEach(suite => {
                if (suite.cases) {
                    suite.cases.forEach(test => {
                        tests.push({
                            suite: suite.name,
                            name: test.name,
                            status: test.status,
                            duration: test.duration,
                            error: test.error
                        });
                    });
                }
            });
        } else if (Array.isArray(data)) {
            tests = data;
        }

        // Pagination state
        const pageSize = 10;
        let currentPage = 1;
        const totalPages = Math.ceil(tests.length / pageSize);

        const renderTable = (page) => {
            const start = (page - 1) * pageSize;
            const end = start + pageSize;
            const pageData = tests.slice(start, end);

            const tableHtml = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Status</th>
                        <th>Suite</th>
                        <th>Test Case</th>
                        <th>Duration</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${pageData.map((test, index) => {
                const statusClass = test.status === 'Passed' ? 'status-pass' :
                    test.status === 'Failed' ? 'status-fail' : 'status-skip';
                const rowId = `row-${start + index}`;
                return `
                        <tr>
                            <td><span class="status-badge ${statusClass}">${test.status}</span></td>
                            <td>${test.suite || '-'}</td>
                            <td>${test.name}</td>
                            <td>${test.duration || '0ms'}</td>
                            <td>
                                ${test.error ? `<button class="btn btn-sm btn-outline btn-toggle-log" data-row-id="${rowId}">Show Log</button>` : '-'}
                            </td>
                        </tr>
                        ${test.error ? `
                        <tr id="${rowId}" class="log-row" style="display:none; background-color: var(--bg-secondary);">
                            <td colspan="5">
                                <div style="padding: 10px; font-family: monospace; color: var(--accent-danger); white-space: pre-wrap;">${test.error}</div>
                            </td>
                        </tr>
                        ` : ''}
                        `;
            }).join('')}
                </tbody>
            </table>
            
            <div class="pagination" style="display: flex; justify-content: space-between; align-items: center; margin-top: var(--spacing-md);">
                <span>Showing ${start + 1} to ${Math.min(end, tests.length)} of ${tests.length} entries</span>
                <div style="display: flex; gap: 8px;">
                    <button class="btn btn-page" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>Previous</button>
                    <button class="btn btn-page" data-page="${page + 1}" ${page === totalPages ? 'disabled' : ''}>Next</button>
                </div>
            </div>
            `;
            return tableHtml;
        };

        const updateView = (page) => {
            const resultContainer = container.querySelector('#details-table-container');
            if (resultContainer) {
                resultContainer.innerHTML = renderTable(page);
                attachListeners();
            }
        };

        const attachListeners = () => {
            const resultContainer = container.querySelector('#details-table-container');

            // Pagination Listeners
            resultContainer.querySelectorAll('.btn-page').forEach(btn => {
                btn.addEventListener('click', () => {
                    const newPage = parseInt(btn.dataset.page);
                    if (newPage >= 1 && newPage <= totalPages) {
                        currentPage = newPage;
                        updateView(currentPage);
                    }
                });
            });

            // Toggle Log Listeners
            resultContainer.querySelectorAll('.btn-toggle-log').forEach(btn => {
                btn.addEventListener('click', () => {
                    const rowId = btn.dataset.rowId;
                    const row = document.getElementById(rowId);
                    if (row) {
                        row.style.display = row.style.display === 'none' ? 'table-row' : 'none';
                    }
                });
            });
        };

        container.innerHTML = `
        <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: var(--spacing-md);">
                <h3>Test Execution Details</h3>
                <div class="filter-group">
                    <select id="status-filter" style="padding: 8px; border: 1px solid var(--border-color); border-radius: var(--border-radius-sm);">
                        <option value="all">All Status</option>
                        <option value="passed">Passed</option>
                        <option value="failed">Failed</option>
                        <option value="skipped">Skipped</option>
                    </select>
                </div>
            </div>
            <div id="details-table-container">
                ${renderTable(currentPage)}
            </div>
        </div>
    `;

        attachListeners();

        // Filter Logic (Simplified, just redraws current)
        // Note: For real filtering, 'tests' array needs to be filtered and pagination reset.
        // For now, keeping structure similar to original but allowing extension.
        document.getElementById('status-filter').addEventListener('change', (e) => {
            // Implement filtering logic here if needed or just reload
            // optimized placeholder
        });
    }
};
