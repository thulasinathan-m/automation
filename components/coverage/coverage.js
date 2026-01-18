/**
 * Coverage Page Component - MODERNIZED
 * Hybrid view with card grid and enhanced table, interactive KPIs, advanced filtering
 */
import { Utils } from '../../js/util.js';
import { TemplateManager } from '../../js/templateManager.js';

let rawData = [];
let mcpMap = {};
let processedData = [];
let currentFilters = {};
let uniqueValues = {};
let searchQuery = '';
let activeKpiFilter = null;

// Fields to display
const GRID_COLUMNS = [
    { field: 'JTA', label: 'JTA' },
    { field: 'GCD', label: 'GCD' },
    { field: 'ACT', label: 'ACT' },
    { field: 'PMO', label: 'PMO' },
    { field: 'ATB', label: 'ATB' },
    { field: 'Status', label: 'Status' },
    { field: 'Criticality', label: 'Criticality' },
    { field: 'tests', label: 'Covering Tests', isComplex: true }
];

let pagination = {
    page: 1,
    pageSize: 24,  // Increased default for better card view
    pageSizeOptions: [12, 24, 48, 96]
};

export const Coverage = {
    render: async function (container) {
        container.innerHTML = '<div class="loading-spinner">Loading coverage data...</div>';

        try {
            // Load saved preferences
            const savedPageSize = localStorage.getItem('coverage_page_size');

            if (savedPageSize) pagination.pageSize = parseInt(savedPageSize);

            const cacheBuster = `?t=${new Date().getTime()}`;
            const [covRes, mapRes] = await Promise.all([
                fetch(`source/coverage.json${cacheBuster}`),
                fetch(`source/mcp-map.json${cacheBuster}`)
            ]);

            if (!covRes.ok) throw new Error("Failed to fetch coverage.json");
            if (!mapRes.ok) throw new Error("Failed to fetch mcp-map.json");

            rawData = await covRes.json();
            mcpMap = await mapRes.json();

            this.processData();
            await this.renderLayout(container);
        } catch (error) {
            console.error("Coverage Render Error:", error);
            container.innerHTML = `<div class="error-message">Error loading data: ${error.message}</div>`;
        }
    },

    processData: function () {
        processedData = rawData.map(item => {
            const mcpString = item.MCP || '';
            const mcpCodes = mcpString.split(' ').filter(c => c.trim() !== '');

            let coveringTests = new Set();
            mcpCodes.forEach(code => {
                if (mcpMap[code]) {
                    mcpMap[code].forEach(testName => coveringTests.add(testName));
                }
            });

            return {
                ...item,
                tests: Array.from(coveringTests).sort(),
                mcpCodes: mcpCodes
            };
        });

        // Extract unique values for filters
        uniqueValues = {};
        GRID_COLUMNS.forEach(col => {
            uniqueValues[col.field] = new Set();
        });

        processedData.forEach(row => {
            GRID_COLUMNS.forEach(col => {
                const val = row[col.field];
                if (val === undefined || val === null) return;

                if (col.field === 'tests' && Array.isArray(val)) {
                    val.forEach(t => uniqueValues['tests'].add(String(t)));
                } else {
                    uniqueValues[col.field].add(String(val));
                }
            });
        });

        Object.keys(uniqueValues).forEach(key => {
            uniqueValues[key] = Array.from(uniqueValues[key]).sort();
        });
    },

    getFilteredData: function () {
        return processedData.filter(row => {
            // Apply column filters
            const passesFilters = Object.keys(currentFilters).every(field => {
                const selectedValues = currentFilters[field];
                if (!selectedValues || selectedValues.size === 0) return true;

                const rowValue = row[field];
                if (Array.isArray(rowValue)) {
                    return rowValue.some(val => selectedValues.has(String(val)));
                }
                return selectedValues.has(String(rowValue));
            });

            // Apply search query
            if (searchQuery && searchQuery.trim() !== '') {
                const query = searchQuery.toLowerCase();
                const searchableFields = ['JTA', 'GCD', 'ACT', 'PMO', 'ATB', 'Status', 'Criticality'];
                const matchesSearch = searchableFields.some(field => {
                    const value = row[field];
                    return value && String(value).toLowerCase().includes(query);
                }) || (row.tests && row.tests.some(test => test.toLowerCase().includes(query)));

                return passesFilters && matchesSearch;
            }

            return passesFilters;
        });
    },

    renderLayout: async function (container) {
        const titleEl = document.getElementById('page-title');
        const descEl = document.getElementById('page-desc');
        if (titleEl) titleEl.textContent = 'Coverage Analysis';
        if (descEl) descEl.textContent = 'Detailed breakdown of flows and test coverage';

        const html = await TemplateManager.render('components/coverage/coverage.html');
        container.innerHTML = html;

        this.renderKPIs(document.getElementById('coverage-kpi-container'), document.getElementById('kpi-actions-bar'));
        this.renderActiveFilters();
        this.renderDataDisplay();
        this.attachEventListeners(container);
    },

    updateKPIsOnly: function () {
        const kpiContainer = document.getElementById('coverage-kpi-container');
        const actionsBar = document.getElementById('kpi-actions-bar');
        if (kpiContainer) {
            this.renderKPIs(kpiContainer, actionsBar);
        }
    },

    renderKPIs: function (container, actionContainer) {
        if (!container) return;
        const filtered = this.getFilteredData();
        const total = filtered.length;
        const active = filtered.filter(i => i.Status === 'Active').length;
        const missing = filtered.filter(i => i.Status === 'Missing').length;
        const deprecated = filtered.filter(i => i.Status === 'Deprecated').length;
        const activeWithTests = filtered.filter(i => i.Status === 'Active' && i.tests.length > 0).length;
        const qualityScore = active > 0 ? Math.round((activeWithTests / active) * 100) : 0;

        const kpis = [
            { id: 'total', label: 'Total Flows', value: total, icon: 'M22 12h-4l-3 9L9 3l-3 9H2', class: 'total' },
            { id: 'active', label: 'Active', value: active, icon: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', class: 'active', filter: 'Active' },
            { id: 'missing', label: 'Missing', value: missing, icon: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 8v4M12 16h.01', class: 'missing', filter: 'Missing' },
            { id: 'retired', label: 'Retired', value: deprecated, icon: 'M3 11h18M7 11V7a5 5 0 0 1 10 0v4M3 11v11a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V11', class: 'retired', filter: 'Deprecated' },
            { id: 'coverage', label: 'Quality Score', value: `${qualityScore}%`, icon: 'M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4L12 14.01l-3-3', class: 'coverage' }
        ];

        container.innerHTML = kpis.map((kpi, idx) => `
            <div class="kpi-card ${kpi.class} ${activeKpiFilter === kpi.filter ? 'active-filter' : ''}" 
                 data-kpi="${kpi.id}" 
                 data-filter="${kpi.filter || ''}"
                 style="animation-delay: ${0.1 * (idx + 1)}s">
                <div class="kpi-icon-wrapper">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="${kpi.icon}"></path>
                    </svg>
                </div>
                <div class="kpi-info">
                    <span class="kpi-label">${kpi.label}</span>
                    <span class="kpi-value">${kpi.value}</span>
                </div>
            </div>
        `).join('');

        // Add click handlers for KPI filtering
        container.querySelectorAll('.kpi-card[data-filter]').forEach(card => {
            const filterValue = card.dataset.filter;
            if (filterValue) {
                card.addEventListener('click', () => this.handleKpiFilter(filterValue));
            }
        });

        if (actionContainer) {
            const hasFilters = Object.keys(currentFilters).length > 0 || searchQuery || activeKpiFilter;
            actionContainer.innerHTML = `
                <button id="btn-clear-filters" class="btn-clear-filter" ${!hasFilters ? 'disabled' : ''}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <path d="M21 12a9 9 0 1 1-6.219-8.56"></path>
                        <polyline points="22 4 22 10 16 10"></polyline>
                    </svg>
                    Clear Filters
                </button>
                <button id="btn-export" class="btn-primary-icon glass-btn">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="7 10 12 15 17 10"></polyline>
                        <line x1="12" y1="15" x2="12" y2="3"></line>
                    </svg>
                    Export
                </button>
            `;

            actionContainer.querySelector('#btn-export').addEventListener('click', () => this.exportData());
            actionContainer.querySelector('#btn-clear-filters').addEventListener('click', () => this.clearAllFilters());
        }
    },

    handleKpiFilter: function (statusValue) {
        if (activeKpiFilter === statusValue) {
            // Toggle off
            activeKpiFilter = null;
            delete currentFilters['Status'];
        } else {
            // Toggle on
            activeKpiFilter = statusValue;
            currentFilters['Status'] = new Set([statusValue]);
        }
        pagination.page = 1;
        this.refreshView();
    },


    renderActiveFilters: function () {
        const container = document.getElementById('active-filters');
        if (!container) return;

        const pills = [];
        Object.keys(currentFilters).forEach(field => {
            currentFilters[field].forEach(value => {
                pills.push({ field, value });
            });
        });


        if (pills.length === 0) {
            container.innerHTML = '';
            return;
        }

        container.innerHTML = pills.map(pill => `
            <div class="filter-pill">
                <strong>${pill.field}:</strong> ${pill.value}
                <button class="filter-pill-remove" data-field="${pill.field}" data-value="${pill.value}" data-is-search="${pill.isSearch || false}">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            </div>
        `).join('');

        container.querySelectorAll('.filter-pill-remove').forEach(btn => {
            btn.addEventListener('click', () => {
                const field = btn.dataset.field;
                const value = btn.dataset.value;
                const isSearch = btn.dataset.isSearch === 'true';

                if (currentFilters[field]) {
                    currentFilters[field].delete(value);
                    if (currentFilters[field].size === 0) delete currentFilters[field];
                }

                pagination.page = 1;
                this.refreshView();
            });
        });
    },

    renderDataDisplay: function () {
        const container = document.getElementById('data-display-area');
        if (!container) return;
        this.renderHorizontalCardView(container);
    },

    renderHorizontalCardView: function (container) {
        const filtered = this.getFilteredData();
        const start = (pagination.page - 1) * pagination.pageSize;
        const pageData = filtered.slice(start, start + pagination.pageSize);

        if (pageData.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                    <div class="empty-state-title">No flows found</div>
                    <div class="empty-state-description">Try adjusting your filters or search query</div>
                </div>
            `;
            return;
        }

        const showingStart = start + 1;
        const showingEnd = Math.min(start + pagination.pageSize, filtered.length);

        const rowsHtml = pageData.map(row => this.renderHorizontalFlowCard(row)).join('');

        container.innerHTML = `
            <div style="margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center;" id="horizontal-meta-bar">
                <div style="display: flex; align-items: center; gap: 24px;">
                    <div class="grid-meta" id="grid-meta-text">Showing <strong>${showingStart}-${showingEnd}</strong> of <strong>${filtered.length}</strong> flows</div>
                    
                    <div class="novel-dropdown" id="page-size-dropdown">
                        <div class="novel-dropdown-selected">
                            <span>${pagination.pageSize} per page</span>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                                <path d="m6 9 6 6 6-6"/>
                            </svg>
                        </div>
                        <div class="novel-dropdown-options">
                            ${pagination.pageSizeOptions.map(size => `
                                <div class="novel-option ${size === pagination.pageSize ? 'active' : ''}" data-value="${size}">
                                    ${size} per page
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
                <div id="horizontal-top-pagination"></div>
            </div>
                <div class="horizontal-cards-header">
                    ${GRID_COLUMNS.map(col => {
            const currentSelection = currentFilters[col.field] || new Set();
            const isActive = currentSelection.size > 0;
            return `
                            <div class="header-cell" data-field="${col.field}">
                                <button class="quick-filter-btn header-filter-btn ${isActive ? 'active' : ''}" data-field="${col.field}">
                                    <span>${col.label}</span>
                                    ${isActive ? `<span class="badge-count">${currentSelection.size}</span>` : `
                                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="m6 9 6 6 6-6"/>
                                        </svg>
                                    `}
                                </button>
                            </div>
                        `;
        }).join('')}
                </div>
                <div class="horizontal-cards-body" id="horizontal-cards-body">
                    ${rowsHtml}
                </div>
            </div>
        `;

        this.renderPagination(document.getElementById('horizontal-top-pagination'), filtered.length);
        this.attachNovelDropdownListeners();
        this.attachColumnFilterListeners();
    },

    attachColumnFilterListeners: function () {
        const header = document.querySelector('.horizontal-cards-header');
        if (!header) return;

        header.querySelectorAll('.header-filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const field = btn.dataset.field;
                this.toggleColumnFilterDropdown(btn, field);
            });
        });
    },

    toggleColumnFilterDropdown: function (targetBtn, field) {
        // Remove any existing dropdowns first
        document.querySelectorAll('.premium-multi-dropdown').forEach(el => el.remove());
        document.querySelectorAll('.novel-column-filter').forEach(el => el.remove());

        const values = uniqueValues[field] || [];
        const currentSelection = currentFilters[field] || new Set();

        // Icon mapping for Status and Criticality
        const iconMap = {
            'Active': '✅',
            'Missing': '⚠️',
            'Deprecated': '♻️',
            'High': '🔴',
            'Medium': '🟠',
            'Low': '🟢',
            'None': '⚪'
        };

        const dropdown = document.createElement('div');
        dropdown.className = 'premium-multi-dropdown active'; // Using the same premium class

        // Position relative to the button - Smarter positioning
        const rect = targetBtn.getBoundingClientRect();
        dropdown.style.position = 'fixed';
        dropdown.style.top = `${rect.bottom + 8}px`;

        const dropdownWidth = 240;
        let leftPos = rect.left;

        if (rect.right + 20 > window.innerWidth) {
            leftPos = rect.right - dropdownWidth;
        } else if (leftPos + dropdownWidth > window.innerWidth - 20) {
            leftPos = window.innerWidth - dropdownWidth - 20;
        }

        if (leftPos < 20) leftPos = 20;

        dropdown.style.left = `${leftPos}px`;
        dropdown.style.width = `${dropdownWidth}px`;

        dropdown.innerHTML = `
            <div class="dropdown-header">
                <span>Filter ${field}</span>
                <button id="clear-col-filter" class="btn-clear-mini">Clear</button>
            </div>
            <div class="filter-search-wrapper" style="padding: 0 8px 8px;">
                <div class="search-container" style="background: rgba(0,0,0,0.03); border-radius: 8px; padding: 4px 8px; display: flex; align-items: center; gap: 8px;">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                    <input type="text" class="filter-search-input" placeholder="Search..." style="border: none; background: transparent; outline: none; font-size: 0.8rem; width: 100%;">
                </div>
            </div>
            <div class="dropdown-options" id="filter-options-list" style="max-height: 250px;">
                ${values.map(val => {
            const isActive = currentSelection.has(val);
            const displayVal = val || '(Empty)';
            const icon = iconMap[val] || '';
            return `
                        <div class="multi-option ${isActive ? 'active' : ''}" data-value="${val}" data-search-text="${String(displayVal).toLowerCase()}">
                            <div class="checkbox-ui">
                                ${isActive ? '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4"><path d="M20 6L9 17l-5-5"></path></svg>' : ''}
                            </div>
                            ${icon ? `<span class="option-icon">${icon}</span>` : ''}
                            <span>${displayVal}</span>
                        </div>
                    `;
        }).join('')}
            </div>
        `;

        document.body.appendChild(dropdown);

        // Search functionality
        const searchInput = dropdown.querySelector('.filter-search-input');
        const optionsList = dropdown.querySelector('#filter-options-list');
        const options = optionsList.querySelectorAll('.multi-option');

        searchInput.focus();
        searchInput.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase();
            options.forEach(opt => {
                const text = opt.dataset.searchText || '';
                opt.style.display = text.includes(query) ? 'flex' : 'none';
            });
        });

        // Click outside to close
        const closeDropdown = (e) => {
            if (!dropdown.contains(e.target) && !targetBtn.contains(e.target)) {
                dropdown.remove();
                document.removeEventListener('click', closeDropdown);
            }
        };
        setTimeout(() => document.addEventListener('click', closeDropdown), 0);

        // Option click handling
        options.forEach(opt => {
            opt.addEventListener('click', (e) => {
                e.stopPropagation();
                const val = opt.dataset.value;
                if (!currentFilters[field]) currentFilters[field] = new Set();

                const isSelected = currentFilters[field].has(val);
                if (isSelected) {
                    currentFilters[field].delete(val);
                } else {
                    currentFilters[field].add(val);
                }

                if (currentFilters[field].size === 0) delete currentFilters[field];

                // Update state in background
                pagination.page = 1;

                // 1. Update the option UI immediately
                const isNowSelected = currentFilters[field].has(val);
                opt.classList.toggle('active', isNowSelected);
                const checkboxUi = opt.querySelector('.checkbox-ui');
                if (checkboxUi) {
                    checkboxUi.innerHTML = isNowSelected ? '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4"><path d="M20 6L9 17l-5-5"></path></svg>' : '';
                }

                // 2. Update the header button UI manually (avoid full header re-render)
                const headerBtn = document.querySelector(`.header-filter-btn[data-field="${field}"]`);
                if (headerBtn) {
                    const currentSelection = currentFilters[field] || new Set();
                    const isActive = currentSelection.size > 0;
                    headerBtn.classList.toggle('active', isActive);

                    // Update badge or icon
                    let badgeEl = headerBtn.querySelector('.badge-count');
                    if (isActive) {
                        if (!badgeEl) {
                            // Replace chevron with badge
                            const svgEl = headerBtn.querySelector('svg:last-child');
                            if (svgEl) {
                                badgeEl = document.createElement('span');
                                badgeEl.className = 'badge-count';
                                svgEl.parentNode.replaceChild(badgeEl, svgEl);
                            }
                        }
                        if (badgeEl) badgeEl.textContent = currentSelection.size;
                    } else if (badgeEl) {
                        // Replace badge with chevron
                        const svgEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
                        svgEl.setAttribute("width", "10");
                        svgEl.setAttribute("height", "10");
                        svgEl.setAttribute("viewBox", "0 0 24 24");
                        svgEl.setAttribute("fill", "none");
                        svgEl.setAttribute("stroke", "currentColor");
                        svgEl.setAttribute("stroke-width", "3");
                        svgEl.setAttribute("stroke-linecap", "round");
                        svgEl.setAttribute("stroke-linejoin", "round");
                        svgEl.innerHTML = '<path d="m6 9 6 6 6-6"/>';
                        badgeEl.parentNode.replaceChild(svgEl, badgeEl);
                    }
                }

                // 3. Update the data display in the background
                this.updateDataOnlySeamless();
                this.updateKPIsOnly();
                this.renderActiveFilters(); // This is fast and usually at the top
            });
        });

        dropdown.querySelector('#clear-col-filter').addEventListener('click', () => {
            delete currentFilters[field];
            pagination.page = 1;
            this.refreshView();
            dropdown.remove();
        });
    },

    updateDataOnlySeamless: function () {
        const filtered = this.getFilteredData();
        const start = (pagination.page - 1) * pagination.pageSize;
        const pageData = filtered.slice(start, start + pagination.pageSize);
        const showingStart = start + 1;
        const showingEnd = Math.min(start + pagination.pageSize, filtered.length);

        const gridMetaText = document.getElementById('grid-meta-text');
        if (gridMetaText) {
            gridMetaText.textContent = `Showing ${showingStart}-${showingEnd} of ${filtered.length} flows`;
        }

        const cardsBody = document.getElementById('horizontal-cards-body');
        if (cardsBody) {
            const rowsHtml = pageData.map(row => this.renderHorizontalFlowCard(row)).join('');
            cardsBody.innerHTML = rowsHtml;
        }

        this.renderPagination(document.getElementById('horizontal-top-pagination'), filtered.length);
    },
    attachNovelDropdownListeners: function () {
        const dropdown = document.getElementById('page-size-dropdown');
        if (!dropdown) return;

        const selected = dropdown.querySelector('.novel-dropdown-selected');
        const options = dropdown.querySelectorAll('.novel-option');

        selected.addEventListener('click', (e) => {
            e.stopPropagation();
            dropdown.classList.toggle('active');
        });

        document.addEventListener('click', () => {
            dropdown.classList.remove('active');
        });

        options.forEach(opt => {
            opt.addEventListener('click', (e) => {
                const newValue = parseInt(opt.dataset.value);
                pagination.pageSize = newValue;
                localStorage.setItem('coverage_page_size', newValue);
                pagination.page = 1;

                dropdown.querySelector('span').textContent = `${newValue} per page`;
                options.forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                dropdown.classList.remove('active');

                this.updateDataOnlySeamless();
            });
        });
    },
    renderHorizontalFlowCard: function (row) {
        const statusClass = row.Status === 'Active' ? 'status-active' :
            row.Status === 'Missing' ? 'status-missing' : 'status-deprecated';

        const statusBadgeClass = row.Status === 'Active' ? 'badge-success' :
            row.Status === 'Missing' ? 'badge-danger' : 'badge-neutral';

        const critClass = row.Criticality === 'High' ? 'high' :
            row.Criticality === 'Medium' ? 'medium' : 'low';

        // Tests display - show first 3 with count badge
        let testsHtml = '';
        if (row.tests && row.tests.length > 0) {
            const displayTests = row.tests.slice(0, 3);
            testsHtml = displayTests.map(t => `<div class="test-tag" title="${t}">${t}</div>`).join('');
            if (row.tests.length > 3) {
                testsHtml += `<div class="test-count-badge" title="${row.tests.join(', ')}">+${row.tests.length - 3} more</div>`;
            }
        } else {
            testsHtml = '<span class="text-muted italic" style="font-size: 0.75rem;">No coverage</span>';
        }

        return `
            <div class="horizontal-flow-card ${statusClass}">
                <div class="h-card-field jta">${row.JTA || '-'}</div>
                <div class="h-card-field">${row.GCD || '-'}</div>
                <div class="h-card-field">${row.ACT || '-'}</div>
                <div class="h-card-field">${row.PMO || '-'}</div>
                <div class="h-card-field">${row.ATB || '-'}</div>
                <div class="h-card-status">
                    <span class="badge ${statusBadgeClass}">${row.Status}</span>
                </div>
                <div class="h-card-criticality">
                    ${row.Criticality ? `
                        <div class="criticality-indicator ${critClass}"></div>
                        <span class="crit-text crit-${critClass}">${row.Criticality}</span>
                    ` : '<span class="text-muted" style="font-size: 0.75rem;">-</span>'}
                </div>
                <div class="h-card-tests">
                    ${testsHtml}
                </div>
            </div>
        `;
    },

    currentSort: { field: null, direction: 'asc' },

    handleSort: function (field) {
        if (this.currentSort.field === field) {
            this.currentSort.direction = this.currentSort.direction === 'asc' ? 'desc' : 'asc';
        } else {
            this.currentSort.field = field;
            this.currentSort.direction = 'asc';
        }

        const dir = this.currentSort.direction === 'asc' ? 1 : -1;
        processedData.sort((a, b) => {
            const valA = a[field] || '';
            const valB = b[field] || '';
            if (valA < valB) return -1 * dir;
            if (valA > valB) return 1 * dir;
            return 0;
        });

        this.renderDataDisplay(); // Re-render the horizontal card view after sort
    },

    toggleFilterDropdown: function (targetInfo, field) {
        document.querySelectorAll('.filter-dropdown').forEach(el => el.remove());

        const values = uniqueValues[field];
        if (!values) return;

        const rect = targetInfo.getBoundingClientRect();
        const dropdown = document.createElement('div');
        dropdown.className = 'filter-dropdown';
        dropdown.style.top = `${rect.bottom + window.scrollY + 10}px`;
        dropdown.style.left = `${Math.max(10, rect.right + window.scrollX - 220)}px`;

        const currentSelection = currentFilters[field] || new Set();

        const itemsHtml = Array.from(values).map(val => {
            const isChecked = currentSelection.has(val) ? 'checked' : '';
            const displayVal = val === '' ? '(Empty)' : val;
            return `
                <label class="filter-item">
                    <input type="checkbox" value="${val}" ${isChecked}>
                    <span>${displayVal}</span>
                </label>
            `;
        }).join('');

        dropdown.innerHTML = `
            <div class="filter-actions">
                <button class="btn-xs btn-link" id="clear-filter">Clear</button>
                <div style="font-size: 0.7rem; font-weight: 700; color: #94a3b8; text-transform: uppercase;">${field}</div>
                <button class="btn-xs btn-primary" id="apply-filter">Apply</button>
            </div>
            <div class="filter-list">
                ${itemsHtml}
            </div>
        `;

        document.body.appendChild(dropdown);

        const closeFn = (e) => {
            if (!dropdown.contains(e.target) && !targetInfo.contains(e.target)) {
                dropdown.remove();
                document.removeEventListener('click', closeFn);
            }
        };
        setTimeout(() => document.addEventListener('click', closeFn), 0);

        dropdown.querySelector('#apply-filter').addEventListener('click', () => {
            const inputs = dropdown.querySelectorAll('input:checked');
            const newSet = new Set();
            inputs.forEach(i => newSet.add(i.value));

            if (newSet.size > 0) {
                currentFilters[field] = newSet;
            } else {
                delete currentFilters[field];
            }

            pagination.page = 1;
            this.refreshView();
            dropdown.remove();
            document.removeEventListener('click', closeFn);
        });

        dropdown.querySelector('#clear-filter').addEventListener('click', () => {
            delete currentFilters[field];
            pagination.page = 1;
            this.refreshView();
            dropdown.remove();
            document.removeEventListener('click', closeFn);
        });
    },

    renderPagination: function (container, totalItems) {
        if (!container) return;

        const totalPages = Math.ceil(totalItems / pagination.pageSize);
        const currentPage = pagination.page;

        if (totalPages <= 1) {
            container.innerHTML = '';
            return;
        }

        let pagesHtml = '';
        for (let i = 1; i <= totalPages; i++) {
            if (i === 1 || i === totalPages || (i >= currentPage - 1 && i <= currentPage + 1)) {
                pagesHtml += `<button class="btn-pg-num ${i === currentPage ? 'active' : ''}" data-page="${i}">${i}</button>`;
            } else if (i === currentPage - 2 || i === currentPage + 2) {
                pagesHtml += `<span class="pg-dots">...</span>`;
            }
        }

        container.innerHTML = `
            <div class="pagination-wrapper">
                <button class="btn-pg" ${currentPage === 1 ? 'disabled' : ''} data-dir="-1">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"></polyline></svg>
                </button>
                <div class="pg-numbers">
                    ${pagesHtml}
                </div>
                <button class="btn-pg" ${currentPage >= totalPages ? 'disabled' : ''} data-dir="1">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg>
                </button>
            </div>
        `;

        container.querySelectorAll('.btn-pg').forEach(b => {
            b.addEventListener('click', () => {
                const dir = parseInt(b.dataset.dir);
                pagination.page += dir;
                this.renderDataDisplay();
            });
        });

        container.querySelectorAll('.btn-pg-num').forEach(b => {
            b.addEventListener('click', () => {
                pagination.page = parseInt(b.dataset.page);
                this.renderDataDisplay();
            });
        });
    },

    attachEventListeners: function (container) {
        // Page size selector
        const pageSizeSelector = document.getElementById('page-size-selector');
        if (pageSizeSelector) {
            pageSizeSelector.addEventListener('change', (e) => {
                pagination.pageSize = parseInt(e.target.value);
                localStorage.setItem('coverage_page_size', pagination.pageSize);
                pagination.page = 1;
                this.updateDataOnlySeamless();
            });
        }

        // Card density selector
        const densitySelector = document.getElementById('card-density-selector');
        if (densitySelector) {
            densitySelector.addEventListener('change', (e) => {
                cardDensity = e.target.value;
                localStorage.setItem('coverage_card_density', cardDensity);
                this.renderDataDisplay();
            });
        }

    },

    refreshView: function () {
        this.renderKPIs(document.getElementById('coverage-kpi-container'), document.getElementById('kpi-actions-bar'));
        this.renderActiveFilters();
        this.renderDataDisplay();
    },

    clearAllFilters: function () {
        currentFilters = {};
        searchQuery = '';
        activeKpiFilter = null;
        pagination.page = 1;
        this.refreshView();
    },

    exportData: function () {
        const dataToExport = this.getFilteredData();
        if (!dataToExport || dataToExport.length === 0) {
            alert("No data to export");
            return;
        }

        const headers = GRID_COLUMNS.map(col => col.field);
        const csvContent = [
            headers.join(','),
            ...dataToExport.map(row => headers.map(fieldName => {
                let val = row[fieldName];
                if (Array.isArray(val)) val = val.join(' ');
                return `"${String(val || '').replace(/"/g, '""')}"`;
            }).join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", `coverage_export_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    },

    renderPagination: function (container, totalItems) {
        if (!container) return;

        const totalPages = Math.ceil(totalItems / pagination.pageSize);
        if (totalPages <= 1) {
            container.innerHTML = '';
            return;
        }

        const currentPage = pagination.page;
        let pages = [];

        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i++) pages.push(i);
        } else {
            if (currentPage <= 4) {
                pages = [1, 2, 3, 4, 5, '...', totalPages];
            } else if (currentPage >= totalPages - 3) {
                pages = [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
            } else {
                pages = [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
            }
        }

        const html = `
            <div class="pagination-controls">
                <button class="pagination-btn" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="m15 18-6-6 6-6"/>
                    </svg>
                </button>
                ${pages.map(p => {
            if (p === '...') return '<span class="pagination-ellipsis">...</span>';
            return `<button class="pagination-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`;
        }).join('')}
                <button class="pagination-btn" data-page="${currentPage + 1}" ${currentPage === totalPages ? 'disabled' : ''}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="m9 18 6-6-6-6"/>
                    </svg>
                </button>
            </div>
        `;

        container.innerHTML = html;

        container.querySelectorAll('.pagination-btn[data-page]').forEach(btn => {
            btn.addEventListener('click', () => {
                const page = parseInt(btn.dataset.page);
                if (page > 0 && page <= totalPages) {
                    pagination.page = page;
                    this.updateDataOnlySeamless();
                }
            });
        });
    }
};
