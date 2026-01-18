/**
 * Analysis Page Component
 * Redesigned with Filters, Search, and Resizable Split View
 */
import { dataLoader } from '../../js/dataLoader.js';
import { TemplateManager } from '../../js/templateManager.js';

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
            await this.renderContent(container);
            this.initTooltipEngine();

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

    initTooltipEngine: function () {
        // Simple singleton tooltip
        if (document.getElementById('analysis-tooltip')) return;

        const tooltip = document.createElement('div');
        tooltip.id = 'analysis-tooltip';
        tooltip.className = 'custom-tooltip';
        Object.assign(tooltip.style, {
            position: 'absolute',
            zIndex: '1000',
            padding: '8px 12px',
            background: 'rgba(15, 23, 42, 0.9)',
            color: 'white',
            borderRadius: '6px',
            fontSize: '0.75rem',
            pointerEvents: 'none',
            opacity: '0',
            transition: 'opacity 0.2s',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
        });
        document.body.appendChild(tooltip);

        document.addEventListener('mouseover', e => {
            const target = e.target.closest('[data-tooltip]');
            if (target) {
                tooltip.innerHTML = target.dataset.tooltip;
                tooltip.style.opacity = '1';
                const rect = target.getBoundingClientRect();
                const scrollX = window.scrollX || window.pageXOffset;
                const scrollY = window.scrollY || window.pageYOffset;
                tooltip.style.left = `${rect.left + scrollX}px`;
                tooltip.style.top = `${rect.top + scrollY - 35}px`;
            }
        });

        document.addEventListener('mouseout', e => {
            const target = e.target.closest('[data-tooltip]');
            if (target) {
                tooltip.style.opacity = '0';
            }
        });
    },

    processTests: function (rawTests) {
        // Group by name
        const groups = {};

        rawTests.forEach(test => {
            const name = test.name || 'Unnamed Test';
            if (!groups[name]) {
                groups[name] = {
                    id: name.replace(/[^a-zA-Z0-9]/g, '-'),
                    name: name,
                    suite: test.suite || 'Unknown Suite',
                    runs: []
                };
            }
            groups[name].runs.push(test);
        });

        // Determine Category for the group
        return Object.values(groups).map(g => {
            // Sort runs by runId or build if available, default to array order
            // Assuming last in array is latest execution attempt
            const latestRun = g.runs[g.runs.length - 1];

            let category = 'Unreliable Tests';

            if (latestRun.failType) {
                const map = {
                    'system failure': 'System Failure',
                    'consistent failure': 'Consistent Failure',
                    'new failure': 'New Failure',
                    'flaky failure': 'Flaky Failure'
                };
                category = map[latestRun.failType.toLowerCase()] || 'Other Failure';
            } else {
                // Fallback Logic
                if (latestRun.status === 'failed') category = 'Consistent Failure';
                else if (g.runs.length > 1) category = 'Flaky Failure';
                else if (latestRun.error && latestRun.error.includes('Timeout')) category = 'Performance Regression';
            }

            return {
                ...g,
                category,
                runCount: g.runs.length
            };
        }).sort((a, b) => {
            // Sort by Category Severity then Name
            const severity = {
                'System Failure': 5,
                'Consistent Failure': 4,
                'New Failure': 3,
                'Performance Regression': 2,
                'Flaky Failure': 1,
                'Unreliable Tests': 0
            };
            return (severity[b.category] || 0) - (severity[a.category] || 0) || a.name.localeCompare(b.name);
        });
    },

    renderContent: async function (container) {
        const filters = ['All', 'System Failure', 'New Failure', 'Consistent Failure', 'Flaky Failure', 'Unreliable Tests'];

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

        const filtersHtml = filters.map(f => `
            <button class="filter-btn ${currentSettings.filter === f ? 'active' : ''}" data-filter="${f}">${f}</button>
        `).join('');

        const html = await TemplateManager.render('components/analysis/analysis.html', {
            searchValue: currentSettings.search,
            filtersHtml: filtersHtml,
            detailsWidth: currentSettings.detailsWidth
        });

        container.innerHTML = html;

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
        const data = this.getFilteredData();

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
            <div class="details-nav">
                <button class="nav-btn nav-prev" ${runIndex === 0 ? 'disabled' : ''} aria-label="Previous Run">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
                </button>
                <span class="nav-count">Run ${runCount - runIndex} <span class="nav-total">/ ${runCount}</span></span>
                <button class="nav-btn nav-next" ${runIndex === runCount - 1 ? 'disabled' : ''} aria-label="Next Run">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                </button>
            </div>
        ` : '';

        // Generate historical trend (KEEPING AS REQUESTED)
        const trendHTML = this.generateHistoricalTrendHTML(group);

        // Helper function to get failure type icon
        const getFailureIcon = (category) => {
            const icons = {
                'System Failure': '⚠️',
                'New Failure': '🆕',
                'Consistent Failure': '🔴',
                'Flaky Failure': '⚡',
                'Unreliable Tests': '🔄'
            };
            return icons[category] || '❌';
        };

        // --- NEW NARRATIVE LOGIC ---
        // Focus on: Scenario, Step, Error
        const scenario = activeRun.failScenario || 'the main test scenario';
        const step = activeRun.failStep || 'an execution step';
        const errorMsg = activeRun.error || activeRun.systemFailure || 'No error message provided.';

        // Extract Exception Name (simple regex)
        let exceptionName = 'Error';
        const exceptionMatch = errorMsg.match(/^([a-zA-Z.]+Exception|[a-zA-Z]*Error):/);
        if (exceptionMatch) {
            exceptionName = exceptionMatch[1]; // e.g., java.lang.NullPointerException
            // Simplify java names by removing package
            if (exceptionName.includes('.')) {
                const parts = exceptionName.split('.');
                exceptionName = parts[parts.length - 1];
            }
        } else {
            // If no exception pattern, try to infer from first few words or category
            exceptionName = this.getErrorType(errorMsg);
        }

        let narrativeText = `
            The test <strong>${group.name}</strong> failed during the <span class="highlight">${scenario}</span> scenario.
            Execution halted at the <span class="highlight">${step}</span> step when a <strong>${exceptionName}</strong> was encountered.
        `;

        if (runCount > 1) {
            narrativeText += ` This was <strong>Run #${runCount - runIndex}</strong> of ${runCount} attempts in this build.`;
        }

        detailsPane.innerHTML = `
            <div class="details-header">
                <div class="header-left">
                    <h3 class="details-title">
                        <span>${getFailureIcon(group.category)}</span>
                        <span>${group.name}</span>
                    </h3>
                    <div class="details-meta">
                        <span class="failure-badge ${this.getBadgeClass(group.category)}">${group.category}</span>
                        <span style="color: rgba(255,255,255,0.7); font-size: 0.8rem; margin-left: 10px;">
                            ${group.suite || 'Unknown Suite'} 
                            &bull; ${activeRun.duration}ms
                        </span>
                    </div>
                </div>
                <div class="header-right">
                    ${trendHTML}
                </div>
            </div>
            
            <div class="details-content">
                
                <!-- The Story Section -->
                <div class="detail-section">
                    <div class="section-header-with-nav">
                        <h4 class="section-title"><span class="emoji">📖</span> Failure Experience</h4>
                        ${navControls}
                    </div>
                    <div class="narrative-block">
                        <p>${narrativeText}</p>
                    </div>
                </div>

                <!-- Execution Timeline -->
                <div class="detail-section">
                    <h4 class="section-title"><span class="emoji">📍</span> Execution Point</h4>
                     <div class="failure-timeline">
                        <div class="timeline-item">
                            <div class="timeline-label">Scenario</div>
                            <div class="timeline-content">${scenario}</div>
                        </div>
                        <div class="timeline-item failed">
                            <div class="timeline-label">Failed Step</div>
                            <div class="timeline-content error">${step}</div>
                        </div>
                    </div>
                </div>

                <!-- Technical Details Section -->
                <div class="detail-section">
                    <h4 class="section-title"><span class="emoji">🛠️</span> Stack Trace</h4>
                    
                    ${activeRun.systemStacktrace ? `
                    <div class="error-showcase" style="margin-bottom: 20px;">
                        <div class="error-header">
                            <span class="error-title">
                                <span style="margin-right:8px">🖥️</span> System Stacktrace
                            </span>
                            <button class="copy-btn" onclick="navigator.clipboard.writeText(this.parentElement.nextElementSibling.textContent); this.textContent = '✓ Copied!';">
                                📋 Copy
                            </button>
                        </div>
                        <div class="code-block">${this.formatError(activeRun.systemStacktrace)}</div>
                    </div>
                    ` : ''}

                    <div class="error-showcase">
                        <div class="error-header">
                            <span class="error-title">
                                <span style="margin-right:8px">🤖</span> Automation Stacktrace
                            </span>
                            <button class="copy-btn" onclick="navigator.clipboard.writeText(this.parentElement.nextElementSibling.textContent); this.textContent = '✓ Copied!';">
                                📋 Copy
                            </button>
                        </div>
                        <div class="code-block">${this.formatError(activeRun.automationStacktrace || activeRun.error || 'No stacktrace available')}</div>
                    </div>
                </div>

                ${activeRun.appError ? `
                <div class="detail-section">
                    <h4 class="section-title"><span class="emoji">📝</span> Application Logs</h4>
                    <div class="error-showcase">
                        <div class="error-header">
                            <span class="error-title">Application Output</span>
                             <button class="copy-btn" onclick="navigator.clipboard.writeText(this.parentElement.nextElementSibling.textContent); this.textContent = '✓ Copied!';">
                                📋 Copy
                            </button>
                        </div>
                        <div class="code-block">${activeRun.appError}</div>
                    </div>
                </div>` : ''}

            </div>
        `;

        // Event Listeners for Nav
        if (runCount > 1) {
            const prevBtn = detailsPane.querySelector('.nav-prev');
            const nextBtn = detailsPane.querySelector('.nav-next');
            if (prevBtn) prevBtn.addEventListener('click', () => this.renderDetails(groupId, runIndex - 1));
            if (nextBtn) nextBtn.addEventListener('click', () => this.renderDetails(groupId, runIndex + 1));
        }
    },

    getBadgeClass: function (category) {
        switch (category) {
            case 'System Failure': return 'badge-system';
            case 'New Failure': return 'badge-new';
            case 'Consistent Failure': return 'badge-consistent';
            case 'Flaky Failure': return 'badge-flaky';
            case 'Unreliable Tests': return 'badge-unreliable';
            default: return 'badge-other';
        }
    },

    getErrorType: function (errorMessage) {
        if (!errorMessage) return 'Unknown Error';

        const errorPatterns = {
            'NullPointerException': 'Null Pointer',
            'TimeoutError': 'Timeout',
            'AssertionError': 'Assertion Failed',
            'ConnectionError': 'Connection Issue',
            'NetworkError': 'Network Issue',
            'ElementNotFound': 'Element Missing',
            'StaleElementReference': 'Stale Element'
        };

        for (const [pattern, type] of Object.entries(errorPatterns)) {
            if (errorMessage.includes(pattern)) {
                return type;
            }
        }

        return 'Runtime Error';
    },

    formatError: function (errorMessage) {
        if (!errorMessage) return 'No error message available';

        // Escape HTML
        let formatted = errorMessage
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        // Highlight exception names
        formatted = formatted.replace(
            /(java\.\w+\.\w+Exception|Error|TimeoutError|AssertionError)/g,
            '<span class="error-highlight">$1</span>'
        );

        // Highlight file paths and line numbers
        formatted = formatted.replace(
            /(\w+\.java:\d+)/g,
            '<span style="color: #60a5fa;">$1</span>'
        );

        // Highlight method names
        formatted = formatted.replace(
            /at ([\w.]+)\(/g,
            'at <span style="color: #a78bfa;">$1</span>('
        );

        return formatted;
    },

    generateHistoricalTrendHTML: function (testItem) {
        // Check if this run has historical data
        if (!testItem.history || testItem.history.length === 0) {
            return '<span class="text-muted" style="font-size: 0.75rem;">No historical data</span>';
        }

        // Sort by build number (descending) and take last 50
        // Sort by build number (descending) and take last 50, then reverse for chronological display (Left=Oldest, Right=Newest)
        const builds = [...testItem.history]
            .sort((a, b) => {
                const buildA = parseInt(a.build) || 0;
                const buildB = parseInt(b.build) || 0;
                return buildB - buildA;
            })
            .slice(0, 50)
            .reverse();

        // Render circle points
        const circles = builds.map((build, idx) => {
            let statusClass = 'trend-point-gray';
            if (build.status === 'passed') statusClass = 'trend-point-passed';
            else if (build.status === 'failed') statusClass = 'trend-point-failed';
            else if (build.status === 'not-present') statusClass = 'trend-point-gray'; // Explicitly handle not-present

            return `
                <div class="trend-point ${statusClass}" 
                     data-tooltip="Build #${build.build} &bull; ${build.date} &bull; ${build.status.toUpperCase()}"
                     data-build="${build.build}" 
                     data-date="${build.date}"
                     data-status="${build.status}">
                </div>
            `;
        }).join('');

        // Generate SVG connector lines
        // We assume 12px gap + 14px width = 26px interval roughly
        // But flex gap makes it dynamic. We'll use a simple SVG that spans the container.
        const svgConnector = builds.length > 1 ? `
            <svg class="trend-svg-connector" preserveAspectRatio="none">
                <line x1="0" y1="50%" x2="100%" y2="50%" class="trend-connector-line" />
            </svg>
        ` : '';

        return `
            <div class="historical-trend-inline">
                <div class="trend-points-container">
                    ${svgConnector}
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
