/**
 * Coverage Page Component
 */
import { Utils } from './utils.js';

let rawData = [];
let currentGroups = [];
let currentTab = 'client'; // 'client' | 'branch' | 'status'
let globalMetrics = {
    totalEntities: 0,
    prodEntities: 0,
    testEntities: 0
};
let pagination = {
    page: 1,
    pageSize: 10,
    filter: ''
};
let drilldown = {
    activeGroup: null,
    page: 1,
    pageSize: 20,
    filter: '',
    showProdOnly: false,
    showUncoveredOnly: false
};

export const Coverage = {
    render: async function (container) {
        container.innerHTML = '<div class="loading-spinner">Loading detailed coverage data...</div>';

        try {
            const cacheBuster = `?t=${new Date().getTime()}`;
            // Assuming source/coverage.json exists relative to index.html
            const response = await fetch(`source/coverage.json${cacheBuster}`);
            if (!response.ok) throw new Error("Failed to fetch coverage.json");
            rawData = await response.json();

            this.switchTab(container, 'client');
        } catch (error) {
            console.error("Coverage Render Error:", error);
            container.innerHTML = `<div class="error-message">Error loading data: ${error.message}</div>`;
        }
    },

    renderDashboard: function (container) {
        if (!container) return;

        container.innerHTML = `
        <div class="coverage-header">
            <div>
                <h2>Coverage Analysis</h2>
                <div class="text-muted text-sm">Compare Prod Usage vs Test Coverage</div>
            </div>
            <div class="nav-dropdown unified-nav" id="analyze-dropdown">
                <button class="dropdown-trigger active">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 4px;"><path d="M4 6h16M4 12h16M4 18h7"></path></svg>
                    <span>Analyze By</span>
                    <svg class="chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"></polyline></svg>
                </button>
                <div class="dropdown-menu align-right">
                    <!-- PLS Category -->
                    <div class="dropdown-item has-submenu ${['client', 'branch'].includes(currentTab) ? 'active-cat' : ''}">
                        <div class="item-content">
                            <span>PLS</span>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg>
                        </div>
                        <div class="cov-submenu">
                            <button class="dropdown-item ${currentTab === 'client' ? 'selected' : ''}" data-tab="client">Clients</button>
                            <button class="dropdown-item ${currentTab === 'branch' ? 'selected' : ''}" data-tab="branch">Branches</button>
                        </div>
                    </div>
                    
                    <!-- CRD Category -->
                    <div class="dropdown-item has-submenu ${currentTab === 'status' ? 'active-cat' : ''}">
                        <div class="item-content">
                            <span>CRD</span>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg>
                        </div>
                        <div class="cov-submenu">
                            <button class="dropdown-item ${currentTab === 'status' ? 'selected' : ''}" data-tab="status">Statuses</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- KPI Cards Section -->
        <div id="kpi-section" class="kpi-grid"></div>

        <!-- Main Content Grid -->
        <div class="content-grid-single">
            <!-- Search & Filters -->
            <div class="filter-bar">
                <div class="search-input-wrapper">
                    <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                    <input type="text" id="group-search" placeholder="Search ${currentTab}s...">
                </div>
            </div>

            <!-- Rich List Container -->
            <div id="coverage-list-container" class="list-container"></div>
            
            <div class="pagination-controls" id="group-pagination"></div>
        </div>

        <!-- Side Drawer Details -->
        <div id="side-drawer" class="side-drawer">
            <div class="drawer-resize-handle" id="drawer-resize-handle"></div>
            <div class="drawer-header">
                <div>
                    <h3 id="drawer-title" class="mb-0">Details</h3>
                    <div id="drawer-subtitle" class="text-xs text-muted"></div>
                </div>
                <button class="close-btn" id="drawer-close-btn">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
            </div>
            
            <div class="drawer-controls">
                <div class="drawer-metrics-summary" id="drawer-metrics"></div>
                <div class="drawer-filters">
                    <input type="text" id="drilldown-search" class="drawer-search" placeholder="Search flows...">
                    <div class="drawer-toggles">
                        <label class="toggle-control">
                            <input type="checkbox" id="filter-prod-only">
                            <span class="toggle-label">Prod Only</span>
                        </label>
                        <label class="toggle-control">
                            <input type="checkbox" id="filter-uncovered-only">
                            <span class="toggle-label">Uncovered Only</span>
                        </label>
                    </div>
                </div>
            </div>

            <div class="drawer-content" id="drawer-content"></div>
            <div class="drawer-footer" id="drawer-pagination" style="padding: 16px 24px; border-top: 1px solid var(--border-color); background: var(--bg-primary);"></div>
        </div>
        <div id="drawer-backdrop" class="drawer-backdrop"></div>
    `;

        this.attachMainListeners(container);
        this.renderKPIs();
        this.renderList();
    },

    attachMainListeners: function (container) {
        // Tab switching
        container.querySelectorAll('[data-tab]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchTab(container, e.target.dataset.tab);
            });
        });

        // Search
        const searchInput = container.querySelector('#group-search');
        if (searchInput) {
            searchInput.addEventListener('keyup', (e) => {
                this.handleSearch(e.target.value);
            });
        }

        // Drawer Close (only via close button, not backdrop)
        const closeBtn = container.querySelector('#drawer-close-btn');
        if (closeBtn) closeBtn.addEventListener('click', () => this.closeDrawer());

        // Drawer Resize Functionality
        const resizeHandle = container.querySelector('#drawer-resize-handle');
        const drawer = container.querySelector('#side-drawer');

        if (resizeHandle && drawer) {
            let isResizing = false;
            let startX = 0;
            let startWidth = 0;
            let hasMoved = false;

            const handleMouseMove = (e) => {
                if (!isResizing) return;
                hasMoved = true;

                const deltaX = startX - e.clientX;
                const newWidth = startWidth + deltaX;
                const maxWidth = window.innerWidth * 0.6; // 60% of viewport
                const minWidth = 400;

                if (newWidth >= minWidth && newWidth <= maxWidth) {
                    drawer.style.width = `${newWidth}px`;
                }
            };

            const handleMouseUp = () => {
                if (isResizing) {
                    isResizing = false;
                    resizeHandle.classList.remove('resizing');
                    document.body.style.cursor = '';
                    document.body.style.userSelect = '';

                    // Remove listeners after resize is done
                    document.removeEventListener('mousemove', handleMouseMove);
                    document.removeEventListener('mouseup', handleMouseUp);

                    // Reset moved flag after a short delay
                    setTimeout(() => {
                        hasMoved = false;
                    }, 100);
                }
            };

            resizeHandle.addEventListener('mousedown', (e) => {
                isResizing = true;
                hasMoved = false;
                startX = e.clientX;
                startWidth = drawer.offsetWidth;
                resizeHandle.classList.add('resizing');
                document.body.style.cursor = 'ew-resize';
                document.body.style.userSelect = 'none';
                e.preventDefault();
                e.stopPropagation();

                // Add listeners only when dragging starts
                document.addEventListener('mousemove', handleMouseMove);
                document.addEventListener('mouseup', handleMouseUp);
            });
        }

        // Drilldown Filters
        const drilldownSearch = container.querySelector('#drilldown-search');
        if (drilldownSearch) {
            drilldownSearch.addEventListener('keyup', (e) => this.handleDrilldownSearch(e.target.value));
        }
        const filterProd = container.querySelector('#filter-prod-only');
        if (filterProd) {
            filterProd.addEventListener('change', () => this.toggleDrilldownFilter('prod', filterProd.checked));
        }
        const filterUncovered = container.querySelector('#filter-uncovered-only');
        if (filterUncovered) {
            filterUncovered.addEventListener('change', () => this.toggleDrilldownFilter('uncovered', filterUncovered.checked));
        }
    },

    switchTab: function (container, groupByField) {
        currentTab = groupByField;
        pagination.page = 1;

        const groups = {};
        const raw = rawData;

        // Aggregation Pass
        raw.forEach(row => {
            const key = row[groupByField] || 'Unknown';
            if (!groups[key]) {
                groups[key] = {
                    name: key,
                    totalFlowCount: 0,
                    prodFlowCount: 0,
                    testFlowCount: 0,
                    deprecatedCount: 0,
                    activeCoveredCount: 0,
                    activeUncoveredCount: 0,
                    hasProd: false,
                    hasTest: false
                };
            }

            const g = groups[key];
            g.totalFlowCount++;

            if (row.inProd) {
                g.prodFlowCount++;
                g.hasProd = true;
            }

            if (row.covered) {
                g.testFlowCount++;
                g.hasTest = true;
            }

            if (row.status === 'Deprecated') {
                g.deprecatedCount++;
            } else {
                if (row.covered) {
                    g.activeCoveredCount++;
                } else {
                    g.activeUncoveredCount++;
                }
            }
        });

        // Calculate Derived Metrics and Global KPIs
        let globalTotalEntities = 0;
        let globalProdEntities = 0;
        let globalTestEntities = 0;

        currentGroups = Object.values(groups).map(g => {
            globalTotalEntities++;
            if (g.hasProd) globalProdEntities++;
            if (g.hasTest) globalTestEntities++;

            const total = g.totalFlowCount || 1;

            return {
                ...g,
                coveragePct: Math.round((g.testFlowCount / total) * 100),
                deprecatedPct: Math.round((g.deprecatedCount / total) * 100),
                barMetrics: {
                    covered: (g.activeCoveredCount / total) * 100,
                    missing: (g.activeUncoveredCount / total) * 100,
                    deprecated: (g.deprecatedCount / total) * 100
                },
                riskScore: (g.prodFlowCount > 0 && g.testFlowCount === 0) ? 100 : 0
            };
        }).sort((a, b) => b.prodFlowCount - a.prodFlowCount);

        globalMetrics = {
            totalEntities: globalTotalEntities,
            prodEntities: globalProdEntities,
            testEntities: globalTestEntities
        };

        this.renderDashboard(container);
    },

    renderKPIs: function () {
        const { totalEntities, prodEntities, testEntities } = globalMetrics;
        const tabName = currentTab.charAt(0).toUpperCase() + currentTab.slice(1) + 's';

        const kpiHTML = `
        <div class="kpi-card primary">
            <div class="kpi-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            </div>
            <div class="kpi-content">
                <div class="kpi-value">${prodEntities}</div>
                <div class="kpi-label">${tabName} in Prod</div>
            </div>
        </div>
        <div class="kpi-card secondary">
            <div class="kpi-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
            </div>
            <div class="kpi-content">
                <div class="kpi-value">${testEntities}</div>
                <div class="kpi-label">${tabName} Covered</div>
            </div>
        </div>
        <div class="kpi-card tertiary">
            <div class="kpi-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            </div>
            <div class="kpi-content">
                <div class="kpi-value">${prodEntities - testEntities}</div>
                <div class="kpi-label">Gap (In Prod but No Tests)</div>
            </div>
        </div>
    `;

        const kpiEl = document.getElementById('kpi-section');
        if (kpiEl) kpiEl.innerHTML = kpiHTML;
    },

    renderList: function () {
        const listContainer = document.getElementById('coverage-list-container');
        if (!listContainer) return;

        const { page, pageSize, filter } = pagination;
        let data = currentGroups;

        if (filter) {
            data = data.filter(g => g.name.toLowerCase().includes(filter));
        }

        const totalPages = Math.ceil(data.length / pageSize);
        const start = (page - 1) * pageSize;
        const pageData = data.slice(start, start + pageSize);

        if (pageData.length === 0) {
            listContainer.innerHTML = '<div class="empty-state">No matching records found.</div>';
            return;
        }

        const rows = pageData.map(g => {
            const { covered, missing, deprecated } = g.barMetrics;
            const missingPct = Math.round(missing);

            const coverageColor = g.coveragePct > 0 ? 'var(--accent-success)' : 'inherit';
            const missingColor = missingPct > 0 ? 'var(--accent-danger)' : 'inherit';
            const deprecatedColor = g.deprecatedPct > 0 ? 'var(--accent-warning)' : 'inherit';

            return `
        <tr class="group-row" data-group="${g.name}">
            <td>
                <div class="fw-bold">${g.name}</div>
            </td>
            <td class="text-right font-mono">${g.totalFlowCount}</td>
            <td class="text-right text-primary font-mono">${g.prodFlowCount}</td>
            <td class="text-right text-success font-mono">${g.testFlowCount}</td>
            <td class="text-right">
                <span class="fw-bold" style="color: ${coverageColor}">${g.coveragePct}%</span>
            </td>
            <td class="text-right">
                <span class="fw-bold" style="color: ${missingColor}">${missingPct}%</span>
            </td>
            <td class="text-right">
                <span class="fw-bold" style="color: ${deprecatedColor}">${g.deprecatedPct}%</span>
            </td>
        </tr>
        `;
        }).join('');

        listContainer.innerHTML = `
        <div class="table-responsive">
            <table class="modern-table">
                <thead>
                    <tr>
                        <th width="30%">Entity Name</th>
                        <th class="text-right">Total Flows</th>
                        <th class="text-right">In Prod</th>
                        <th class="text-right">Covered</th>
                        <th class="text-right">Coverage %</th>
                        <th class="text-right">Missing %</th>
                        <th class="text-right">Deprecated %</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
    `;

        // Event Listeners for Rows
        listContainer.querySelectorAll('.group-row').forEach(row => {
            row.addEventListener('click', () => {
                this.openDrawer(row.dataset.group);
            });
        });

        // Pagination
        const pagContainer = document.getElementById('group-pagination');
        pagContainer.innerHTML = `
        <span class="text-xs text-muted">Showing ${start + 1}-${Math.min(start + pageSize, data.length)} of ${data.length}</span>
        <div class="btn-group">
            <button class="btn btn-sm btn-nav-page" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>Prev</button>
            <button class="btn btn-nav-page" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>Next</button>
        </div>
    `;

        pagContainer.querySelectorAll('.btn-nav-page').forEach(btn => {
            btn.addEventListener('click', () => {
                if (!btn.disabled) {
                    this.changePage(parseInt(btn.dataset.page));
                }
            });
        });
    },

    handleSearch: function (val) {
        pagination.filter = val.toLowerCase();
        pagination.page = 1;
        this.renderList();
    },

    changePage: function (newPage) {
        pagination.page = newPage;
        this.renderList();
    },

    openDrawer: function (groupName) {
        drilldown.activeGroup = groupName;
        drilldown.page = 1;
        drilldown.filter = '';
        drilldown.showProdOnly = false;
        drilldown.showUncoveredOnly = false;

        const groupData = currentGroups.find(g => g.name === groupName);

        document.getElementById('side-drawer').classList.add('open');
        document.getElementById('drawer-backdrop').classList.add('open');
        document.getElementById('drawer-title').innerText = groupName;
        document.getElementById('drawer-subtitle').innerText = `${groupData.totalFlowCount} Total Flows associated with this ${currentTab}`;

        // Reset UI inputs
        const searchInput = document.getElementById('drilldown-search');
        if (searchInput) searchInput.value = '';
        const prodCheck = document.getElementById('filter-prod-only');
        if (prodCheck) prodCheck.checked = false;
        const uncovCheck = document.getElementById('filter-uncovered-only');
        if (uncovCheck) uncovCheck.checked = false;

        // Render Metrics Summary
        document.getElementById('drawer-metrics').innerHTML = `
        <div class="d-metric">
            <span class="dm-label">Prod Flows</span>
            <span class="dm-value text-primary">${groupData.prodFlowCount}</span>
        </div>
        <div class="d-metric">
            <span class="dm-label">Test Flows</span>
            <span class="dm-value text-success">${groupData.testFlowCount}</span>
        </div>
        <div class="d-metric">
            <span class="dm-label">Depr.</span>
            <span class="dm-value text-warning">${groupData.deprecatedCount}</span>
        </div>
    `;

        // Don't disable body scroll - let background remain scrollable
        this.renderDrilldown();
    },

    closeDrawer: function () {
        const drawer = document.getElementById('side-drawer');
        drawer.classList.remove('open');
        document.getElementById('drawer-backdrop').classList.remove('open');

        // Reset drawer width after it's fully off-screen
        setTimeout(() => {
            drawer.style.width = '500px';
        }, 350);
    },

    handleDrilldownSearch: function (val) {
        drilldown.filter = val.toLowerCase();
        drilldown.page = 1;
        this.renderDrilldown();
    },

    toggleDrilldownFilter: function (type, checked) {
        if (type === 'prod') {
            drilldown.showProdOnly = checked;
        } else if (type === 'uncovered') {
            drilldown.showUncoveredOnly = checked;
        }
        drilldown.page = 1;
        this.renderDrilldown();
    },

    renderDrilldown: function () {
        const groupName = drilldown.activeGroup;
        const field = currentTab;
        const { page, pageSize, filter, showProdOnly, showUncoveredOnly } = drilldown;

        let items = rawData.filter(r => r[field] === groupName);

        if (showProdOnly) {
            items = items.filter(r => r.inProd);
        }
        if (showUncoveredOnly) {
            items = items.filter(r => !r.covered);
        }
        if (filter) {
            items = items.filter(r =>
                r.id.toLowerCase().includes(filter) ||
                r.client?.toLowerCase().includes(filter) ||
                r.branch?.toLowerCase().includes(filter) ||
                r.status?.toLowerCase().includes(filter)
            );
        }

        const totalPages = Math.ceil(items.length / pageSize);
        const start = (page - 1) * pageSize;
        const pageItems = items.slice(start, start + pageSize);

        const drawerContent = document.getElementById('drawer-content');
        const drawerPagination = document.getElementById('drawer-pagination');

        if (items.length === 0) {
            drawerContent.innerHTML = `<div class="empty-state-small">No flows match the current filters.</div>`;
            drawerPagination.innerHTML = '';
            return;
        }

        drawerContent.innerHTML = `
        <div class="flow-list">
            ${pageItems.map(r => `
                <div class="flow-item">
                    <div style="flex: 1; min-width: 0;">
                        <div class="flow-id">
                            <span class="font-mono text-sm fw-bold">${r.id}</span>
                        </div>
                        <div style="display: flex; gap: 8px; margin-top: 4px; flex-wrap: wrap; font-size: 0.75rem; color: var(--text-muted);">
                            ${r.client ? `<span><strong>Client:</strong> ${r.client}</span>` : ''}
                            ${r.branch ? `<span><strong>Branch:</strong> ${r.branch}</span>` : ''}
                            ${r.status ? `<span><strong>Status:</strong> ${r.status}</span>` : ''}
                        </div>
                    </div>
                    <div class="flow-meta">
                        ${r.inProd
                ? `<span class="badge badge-pill badge-primary">Prod</span>`
                : `<span class="badge badge-pill badge-neutral">Draft</span>`}
                        
                        ${r.covered
                ? `<span class="badge badge-pill badge-success">Covered</span>`
                : `<span class="badge badge-pill badge-danger">Uncovered</span>`}
                            
                        ${r.status === 'Deprecated' ? `<span class="badge badge-pill badge-warning">Deprecated</span>` : ''}
                    </div>
                </div>
            `).join('')}
        </div>
    `;

        drawerPagination.innerHTML = `
        <span class="text-xs">Page ${page}/${totalPages || 1} (${items.length} flows)</span>
        <div class="btn-group">
            <button class="btn btn-sm btn-drill-page" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>Prev</button>
            <button class="btn btn-sm btn-drill-page" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>Next</button>
        </div>
    `;

        drawerPagination.querySelectorAll('.btn-drill-page').forEach(btn => {
            btn.addEventListener('click', () => {
                if (!btn.disabled) {
                    this.changeDrilldownPage(parseInt(btn.dataset.page));
                }
            });
        });
    },

    changeDrilldownPage: function (p) {
        drilldown.page = p;
        this.renderDrilldown();
    }
};
