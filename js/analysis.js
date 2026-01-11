/**
 * Analysis Page Component
 * Redesigned with Filters, Search, and Resizable Split View
 */
import { dataLoader } from './dataLoader.js';

let currentData = null;
let currentSettings = {
    view: 'list',
    filter: 'All',
    search: '',
    selectedId: null,
    detailsOpen: false
};

export const Analysis = {
    render: async function (container, params = {}) {
        container.innerHTML = '<div class="loading-spinner">Loading analysis data...</div>';

        // Apply Params
        if (params.filter) currentSettings.filter = params.filter;
        if (params.selectedId) currentSettings.selectedId = params.selectedId;

        try {
            const results = await dataLoader.getTestResults();
            const rawTests = results.tests || [];
            currentData = this.processTests(rawTests);

            // Render Structure
            this.renderContent(container);

            // Initial Selection Logic
            const filteredData = this.getFilteredData();

            if (currentSettings.selectedId) {
                this.selectItem(currentSettings.selectedId, false);
            } else if (filteredData.length > 0) {
                // Default to first item
                this.selectItem(filteredData[0].id, true);
            } else {
                this.renderEmptyDetails();
            }

        } catch (error) {
            console.error("Analysis Render Error:", error);
            container.innerHTML = `<div class="error-message">Error: ${error.message}</div>`;
        }
    },

    processTests: function (tests) {
        // First pass: add categories
        const processed = tests.map((t, index) => {
            let category = 'Other Failure';
            if (t.appError || t.error?.includes('500') || t.error?.includes('Connection refused')) category = 'System Failure';
            else if (t.firstSeen === "2025-12-28") category = 'New Failure';
            else if (t.history && t.history.every(h => h.status === 'failed')) category = 'Consistent Failure';
            else if (t.rerun > 0 && t.status === 'passed') category = 'Flaky Tests';
            else if (t.flaky) category = 'Unreliable Tests';

            // Ensure unique ID for every run for drill-down selection
            // Using existing id + index to guarantee uniqueness if duplicates exist
            const runId = t.id + '_' + index;

            return { ...t, category, runId };
        });

        // Filter out passed tests (unless flaky etc) - matches original logic
        const filteredRaw = processed.filter(t => t.status !== 'passed' || t.category === 'Flaky Tests');

        // Second pass: Group by Suite + Name
        const groups = {};
        filteredRaw.forEach(t => {
            const key = t.suite + '|' + t.name;
            if (!groups[key]) {
                groups[key] = {
                    id: 'group_' + key.replace(/[^a-zA-Z0-9]/g, '_'), // Safe ID
                    name: t.name,
                    suite: t.suite,
                    category: t.category, // Initial category
                    status: 'failed', // Default
                    runs: [],
                    isGroup: true
                };
            }
            groups[key].runs.push(t);
            // Update category priority?
            // If any run is 'System Failure', maybe the whole group should be?
            // For now, let's stick to the category of the FIRST run encountered (which is usually the first one in the list)
            // Or render the category of the latest run?
        });

        // Convert to array
        return Object.values(groups).map(g => {
            // Derive group properties from runs
            const runCount = g.runs.length;
            // Use the category of the most recent run (assuming list is sorted by time or just use first)
            // Or maybe aggregate: if any unique category exists?
            // Let's keep it simple: take category of the first run in the list.
            const primaryRun = g.runs[0];
            return {
                ...g,
                category: primaryRun.category,
                failStep: primaryRun.failStep, // Representative
                error: primaryRun.error,       // Representative
                runCount
            };
        });
    },

    renderContent: function (container) {
        const filters = ['All', 'System Failure', 'New Failure', 'Consistent Failure', 'Flaky Tests', 'Unreliable Tests'];

        // Determine initial width (70% default or stored)
        // Note: We can't query container width reliably if it's not in DOM yet or hidden.
        // But here container is passed.
        let defaultWidth = 450;
        if (container.clientWidth > 0) {
            defaultWidth = container.clientWidth * 0.7; // 70% for Details Pane
        }

        // If localStorage has a value, use it. Otherwise use default.
        // We need to update currentSettings.detailsWidth if it was just the static fallback
        const storedWidth = localStorage.getItem('analysis_details_width');
        if (!storedWidth) {
            currentSettings.detailsWidth = defaultWidth;
        }

        container.innerHTML = `
        <div class="analysis-header">
            <h2>Failure Analysis</h2>
            <div class="analysis-actions">
                <span class="text-muted" id="total-count-badge">Loading...</span>
            </div>
        </div>

        <div class="analysis-controls">
            <div class="search-wrapper">
                <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input type="text" class="search-input" id="analysis-search" placeholder="Search failures..." value="${currentSettings.search}">
            </div>

            <div class="control-group" id="filter-group">
                ${filters.map(f => `
                    <button class="filter-btn ${currentSettings.filter === f ? 'active' : ''}" data-filter="${f}">${f}</button>
                `).join('')}
            </div>
        </div>

        <div class="analysis-split-container" id="split-container">
            <div class="list-pane" id="analysis-list-pane">
                <!-- List content -->
            </div>
            
            <div class="resizer" id="drag-handle"></div>

            <div class="details-pane" id="analysis-details-pane" style="width: ${currentSettings.detailsWidth}px">
                <!-- Details content -->
            </div>
        </div>
        `;

        this.attachListeners(container);
        this.renderList();
    },

    attachListeners: function (container) {
        // Search
        const searchInput = document.getElementById('analysis-search');
        searchInput.addEventListener('input', (e) => {
            currentSettings.search = e.target.value.toLowerCase();
            this.renderList();

            // Re-select logic after search
            const filteredData = this.getFilteredData();
            if (filteredData.length > 0) {
                this.selectItem(filteredData[0].id, true);
            } else {
                this.renderEmptyDetails();
            }
        });

        // Filters
        const filterGroup = document.getElementById('filter-group');
        filterGroup.addEventListener('click', (e) => {
            if (e.target.classList.contains('filter-btn')) {
                filterGroup.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                currentSettings.filter = e.target.dataset.filter;

                this.renderList();

                // Select first item by default
                const filteredData = this.getFilteredData();
                if (filteredData.length > 0) {
                    this.selectItem(filteredData[0].id, true);
                } else {
                    this.renderEmptyDetails();
                }
            }
        });

        // Resizing Logic
        const resizer = document.getElementById('drag-handle');
        const splitContainer = document.getElementById('split-container');
        const detailsPane = document.getElementById('analysis-details-pane');

        let isResizing = false;
        let dragState = {
            rightEdge: 0,
            containerWidth: 0
        };

        resizer.addEventListener('mousedown', (e) => {
            isResizing = true;
            const rect = splitContainer.getBoundingClientRect();
            dragState.rightEdge = rect.right;
            dragState.containerWidth = rect.width;

            resizer.classList.add('resizing');
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none'; // Prevent text selection
        });

        document.addEventListener('mousemove', (e) => {
            if (!isResizing) return;

            // Use cached values to prevent feedback loops if container grows
            const rightEdge = dragState.rightEdge;
            const containerWidth = dragState.containerWidth;

            // Details pane is on the right, so width is distance from right edge to mouse
            let newWidth = rightEdge - e.clientX;

            // Constraints: 10% min width for both panes
            // List Pane Min Width = 10% -> Max Details Width = 90%
            // Details Pane Min Width = 10%

            const minDetailsWidth = containerWidth * 0.70;
            const maxDetailsWidth = containerWidth * 0.80;

            // Clamp the value
            if (newWidth < minDetailsWidth) newWidth = minDetailsWidth;
            if (newWidth > maxDetailsWidth) newWidth = maxDetailsWidth;

            // Apply the new width
            detailsPane.style.width = `${newWidth}px`;
            currentSettings.detailsWidth = newWidth;
        });

        document.addEventListener('mouseup', () => {
            if (isResizing) {
                isResizing = false;
                resizer.classList.remove('resizing');
                document.body.style.cursor = '';
                document.body.style.userSelect = '';

                // Save width to localStorage
                localStorage.setItem('analysis_details_width', currentSettings.detailsWidth);
            }
        });
    },

    getFilteredData: function () {
        let filtered = currentData; // These are GROUPS now
        if (currentSettings.filter !== 'All') {
            filtered = filtered.filter(g => g.category === currentSettings.filter);
        }
        if (currentSettings.search) {
            const s = currentSettings.search;
            // Search in group name OR any run's error
            filtered = filtered.filter(g =>
                g.name.toLowerCase().includes(s) ||
                g.runs.some(r => r.error?.toLowerCase().includes(s))
            );
        }
        return filtered;
    },

    renderList: function () {
        const listPane = document.getElementById('analysis-list-pane');
        const badge = document.getElementById('total-count-badge');
        const data = this.getFilteredData();

        badge.textContent = `${data.length} tests`;

        if (data.length === 0) {
            listPane.innerHTML = '<div style="padding:20px; text-align:center; color:var(--text-muted)">No records found.</div>';
            return;
        }

        const rows = data.map(g => {
            const isActive = g.id === currentSettings.selectedId;
            const badgeClass = this.getBadgeClass(g.category);
            const runCountBadge = g.runCount > 1 ? `<span style="background:#e2e8f0; color:#475569; padding:1px 6px; border-radius:4px; font-size:0.8em; margin-left:8px; border:1px solid #cbd5e1;">${g.runCount} Runs</span>` : '';

            return `
            <tr class="failure-row ${isActive ? 'active' : ''}" data-id="${g.id}">
                <td style="width: 60%;">
                    <div style="font-weight:600; overflow:hidden; text-overflow:ellipsis;">
                        ${g.name}
                    </div>
                    <div class="text-muted" style="font-size:0.8em; margin-top:4px; display:flex; align-items:center;">
                        ${g.suite}
                        ${runCountBadge}
                    </div>
                </td>
                <td style="width: 40%; text-align:right;">
                    <span class="failure-badge ${badgeClass}">${g.category}</span>
                </td>
            </tr>
            `;
        }).join('');

        listPane.innerHTML = `
            <table class="analysis-table">
                <tbody>${rows}</tbody>
            </table>
        `;

        // Row Click Listeners
        listPane.querySelectorAll('.failure-row').forEach(row => {
            row.addEventListener('click', () => {
                this.selectItem(row.dataset.id, true);
            });
        });
    },

    selectItem: function (id, updateUrl = true) {
        currentSettings.selectedId = id;

        // Update UI Active State
        const listPane = document.getElementById('analysis-list-pane');
        if (listPane) {
            listPane.querySelectorAll('.failure-row').forEach(r => r.classList.remove('active'));
            const activeRow = listPane.querySelector(`.failure-row[data-id="${id}"]`);
            if (activeRow) activeRow.classList.add('active');
        }

        // Open details with default run index 0
        this.renderDetails(id, 0);

        if (updateUrl) {
            const newHash = `analysis?selectedId=${id}`;
            history.replaceState(null, '', `#${newHash}`);
        }
    },

    renderDetails: function (groupId, runIndex = 0) {
        const detailsPane = document.getElementById('analysis-details-pane');
        const group = currentData.find(g => g.id === groupId);

        if (!group) return;

        // Ensure valid index
        if (runIndex < 0) runIndex = 0;
        if (runIndex >= group.runs.length) runIndex = group.runs.length - 1;

        const activeRun = group.runs[runIndex];
        const runCount = group.runs.length;

        // Navigation Controls
        const navControls = runCount > 1 ? `
            <div class="run-navigation" style="display:flex; align-items:center; gap:10px; margin-bottom:15px; background:var(--bg-tertiary); padding:8px; border-radius:6px; border:1px solid var(--border-color); border-radius:4px;">
                <button class="nav-btn-prev" ${runIndex === 0 ? 'disabled' : ''} style="cursor:pointer; padding:4px 8px; border:1px solid var(--border-color); border-radius:4px; background:white;">&larr; Prev</button>
                <span style="font-weight:600; font-size:0.9em; flex-grow:1; text-align:center;">Run ${runCount - runIndex} of ${runCount}</span>
                <button class="nav-btn-next" ${runIndex === runCount - 1 ? 'disabled' : ''} style="cursor:pointer; padding:4px 8px; border:1px solid var(--border-color); border-radius:4px; background:white;">Next &rarr;</button>
            </div>
        ` : '';

        // Generate historical trend for this specific test
        const trendHTML = this.generateHistoricalTrendHTML(activeRun);

        detailsPane.innerHTML = `
            <div class="details-header">
                <div>
                    <h3 style="font-size:1.1rem; margin-bottom: 4px;">${group.name}</h3>
                    <div style="display: flex; align-items: center; gap: 12px; margin-top: 8px;">
                        <span class="failure-badge ${this.getBadgeClass(group.category)}">${group.category}</span>
                        ${trendHTML}
                    </div>
                </div>
            </div>
            
            <div class="details-content">
                ${navControls}

                <div class="detail-row">
                    <span class="detail-label">Suite</span>
                    <span class="detail-value">${group.suite}</span>
                </div>

                <div class="detail-row">
                    <span class="detail-label">Run Metadata</span>
                    <div style="font-size:0.9em; color:var(--text-primary);">
                        <span style="margin-right:15px;"><strong>Status:</strong> <span style="color:${activeRun.status === 'passed' ? 'green' : 'red'}">${activeRun.status.toUpperCase()}</span></span>
                        <span><strong>Time:</strong> ${activeRun.firstSeen || activeRun.lastSeen || 'N/A'}</span>
                    </div>
                </div>

                <div class="detail-row">
                    <span class="detail-label">Error Message</span>
                    <div class="code-block" style="color:#f87171;">${activeRun.error || 'No error message'}</div>
                </div>

                <div class="detail-row">
                    <span class="detail-label">Fail Step</span>
                    <span class="detail-value">${activeRun.failStep || 'N/A'}</span>
                </div>

                ${activeRun.appError ? `
                <div class="detail-row">
                    <span class="detail-label">Application Log</span>
                    <div class="code-block">${activeRun.appError}</div>
                </div>` : ''}
            </div>

            <div class="details-footer">
                <span>Run ID: ${activeRun.runId}</span>
                <span>Duration: ${activeRun.duration}ms</span>
            </div>
        `;

        // Event Listeners for Nav
        if (runCount > 1) {
            const prevBtn = detailsPane.querySelector('.nav-btn-prev');
            const nextBtn = detailsPane.querySelector('.nav-btn-next');

            if (prevBtn) {
                prevBtn.addEventListener('click', () => {
                    this.renderDetails(groupId, runIndex - 1);
                });
            }
            if (nextBtn) {
                nextBtn.addEventListener('click', () => {
                    this.renderDetails(groupId, runIndex + 1);
                });
            }
        }
    },

    getBadgeClass: function (category) {
        switch (category) {
            case 'System Failure': return 'badge-system';
            case 'New Failure': return 'badge-new';
            case 'Consistent Failure': return 'badge-consistent';
            case 'Flaky Tests': return 'badge-flaky';
            case 'Unreliable Tests': return 'badge-flaky';
            default: return 'badge-other';
        }
    },

    generateHistoricalTrendHTML: function (run) {
        // Check if this run has historical data
        if (!run.history || run.history.length === 0) {
            return '<span class="text-muted" style="font-size: 0.75rem;">No historical data</span>';
        }

        // Sort by build number (descending) and take last 10
        const builds = [...run.history]
            .sort((a, b) => {
                const buildA = parseInt(a.build) || 0;
                const buildB = parseInt(b.build) || 0;
                return buildB - buildA;
            })
            .slice(0, 10);

        // Render circle points
        const circles = builds.map(build => {
            let statusClass = 'trend-point-gray';
            if (build.status === 'passed') statusClass = 'trend-point-passed';
            else if (build.status === 'failed') statusClass = 'trend-point-failed';

            return `
                <div class="trend-point ${statusClass}" 
                     data-build="${build.build}" 
                     data-date="${build.date}"
                     data-status="${build.status}"
                     title="Build #${build.build} - ${build.date} - ${build.status.toUpperCase()}">
                </div>
            `;
        }).join('');

        return `
            <div class="historical-trend-inline">
                <span class="trend-label">Historical Trend:</span>
                <div class="trend-points-container">
                    ${circles}
                </div>
            </div>
        `;
    },

    renderEmptyDetails: function () {
        const detailsPane = document.getElementById('analysis-details-pane');
        if (detailsPane) {
            detailsPane.innerHTML = `
                <div style="display: flex; align-items: center; justify-content: center; height: 100%; color: var(--text-muted);">
                    <p>Select a test to view details</p>
                </div>
            `;
        }
    }
};
