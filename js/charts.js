/**
 * Custom Charting Library (SVG)
 */

export class Charts {
    constructor() {
        this.ns = "http://www.w3.org/2000/svg";
        this._initTooltip();
    }

    _initTooltip() {
        let tooltip = document.getElementById('chart-tooltip-global');
        if (!tooltip) {
            tooltip = document.createElement("div");
            tooltip.id = 'chart-tooltip-global';
            tooltip.className = "chart-tooltip";
            tooltip.style.position = "absolute";
            tooltip.style.pointerEvents = "none";
            tooltip.style.opacity = "0";
            tooltip.style.transform = "translate(-50%, -100%)";
            tooltip.style.marginTop = "-15px"; // Increased gap for better breathing room
            tooltip.style.transition = "opacity 0.2s, transform 0.2s ease-out"; // Smoother movement
            tooltip.style.zIndex = "9999";
            document.body.appendChild(tooltip);
        }
        this.tooltip = tooltip;
    }

    /**
     * Create a Bar Chart
     * @param {HTMLElement} container 
     * @param {Array} data - Array of objects { label, value }
     * @param {Object} options 
     */
    createBarChart(container, data, options = {}) {
        container.innerHTML = '';
        const { width = container.clientWidth, height = 300, color = '#0d6efd' } = options;
        const padding = { top: 20, right: 20, bottom: 40, left: 50 };
        const chartWidth = width - padding.left - padding.right;
        const chartHeight = height - padding.top - padding.bottom;

        const svg = document.createElementNS(this.ns, "svg");
        svg.setAttribute("width", width);
        svg.setAttribute("height", height);
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        svg.classList.add("chart-svg");

        // Calculate scales
        const maxValue = Math.max(...data.map(d => d.value)) * 1.1; // 10% headroom
        const barWidth = (chartWidth / data.length) * 0.6; // 60% width, 40% gap
        const gap = (chartWidth / data.length) * 0.4;

        // Group for chart content
        const g = document.createElementNS(this.ns, "g");
        g.setAttribute("transform", `translate(${padding.left}, ${padding.top})`);

        // Axes
        this._createAxes(g, chartWidth, chartHeight, maxValue, data.map(d => d.label));

        // Bars
        data.forEach((d, i) => {
            const barHeight = (d.value / maxValue) * chartHeight;
            const x = i * (chartWidth / data.length) + (gap / 2);
            const y = chartHeight - barHeight;

            const rect = document.createElementNS(this.ns, "rect");
            rect.setAttribute("x", x);
            rect.setAttribute("y", y);
            rect.setAttribute("width", barWidth);
            rect.setAttribute("height", barHeight);
            rect.setAttribute("fill", color);
            rect.classList.add("chart-bar");

            // Tooltip attributes
            rect.setAttribute("data-value", d.value);
            rect.setAttribute("data-label", d.label);
            rect.innerHTML = `<title>${d.label}: ${d.value}</title>`; // Native tooltip

            // Simple animation
            rect.style.transformOrigin = `0 ${chartHeight}px`;
            rect.style.animation = `grow-up 0.5s ease-out ${i * 0.1}s forwards`;
            rect.style.transform = "scaleY(0)";

            g.appendChild(rect);
        });

        svg.appendChild(g);
        container.appendChild(svg);
    }

    /**
     * Create a Line Chart
     * @param {HTMLElement} container 
     * @param {Array} data - Array of objects { label, value }
     * @param {Object} options 
     */
    createLineChart(container, data, options = {}) {
        container.innerHTML = '';
        const { width = container.clientWidth, height = 300, color = '#0d6efd' } = options;
        const padding = { top: 20, right: 20, bottom: 40, left: 50 };
        const chartWidth = width - padding.left - padding.right;
        const chartHeight = height - padding.top - padding.bottom;

        const svg = document.createElementNS(this.ns, "svg");
        svg.setAttribute("width", width);
        svg.setAttribute("height", height);
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

        const g = document.createElementNS(this.ns, "g");
        g.setAttribute("transform", `translate(${padding.left}, ${padding.top})`);

        const maxValue = Math.max(...data.map(d => d.value)) * 1.1;

        // Axes
        this._createAxes(g, chartWidth, chartHeight, maxValue, data.map(d => d.label));

        // Line Path
        let pathD = "";
        const points = [];

        data.forEach((d, i) => {
            const x = i * (chartWidth / (data.length - 1));
            const y = chartHeight - ((d.value / maxValue) * chartHeight);
            points.push({ x, y, value: d.value, label: d.label });

            if (i === 0) pathD += `M ${x} ${y}`;
            else pathD += ` L ${x} ${y}`;
        });

        const path = document.createElementNS(this.ns, "path");
        path.setAttribute("d", pathD);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", color);
        path.setAttribute("stroke-width", "3");
        path.classList.add("chart-line");

        // Animation
        const length = Math.ceil(Math.sqrt(Math.pow(chartWidth, 2) + Math.pow(chartHeight, 2)) * 2); // Approx max length
        path.style.strokeDasharray = length;
        path.style.strokeDashoffset = length;
        path.style.animation = "draw-line 1s ease-out forwards";

        g.appendChild(path);

        // Points
        points.forEach((p, i) => {
            const circle = document.createElementNS(this.ns, "circle");
            circle.setAttribute("cx", p.x);
            circle.setAttribute("cy", p.y);
            circle.setAttribute("r", "4");
            circle.setAttribute("fill", "#fff");
            circle.setAttribute("stroke", color);
            circle.setAttribute("stroke-width", "2");
            circle.classList.add("chart-point");
            circle.setAttribute("data-value", p.value);
            circle.setAttribute("data-label", p.label);
            circle.innerHTML = `<title>${p.label}: ${p.value}</title>`; // Native tooltip
            g.appendChild(circle);
        });

        svg.appendChild(g);
        container.appendChild(svg);
    }

    /**
     * Create a Pie Chart
     * @param {HTMLElement} container 
     * @param {Array} data - Array of objects { label, value, color }
     * @param {Object} options 
     */
    createPieChart(container, data, options = {}) {
        container.innerHTML = '';
        const { width = container.clientWidth, height = 300, donut = false } = options;
        const radius = Math.min(width, height) / 2 - 20;
        const centerX = width / 2;
        const centerY = height / 2;
        const total = data.reduce((sum, d) => sum + d.value, 0);

        const svg = document.createElementNS(this.ns, "svg");
        svg.setAttribute("width", width);
        svg.setAttribute("height", height);
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

        let startAngle = 0;

        data.forEach((d, i) => {
            const sliceAngle = (d.value / total) * 2 * Math.PI;
            const endAngle = startAngle + sliceAngle;

            // Calculate path
            const x1 = centerX + radius * Math.cos(startAngle - Math.PI / 2);
            const y1 = centerY + radius * Math.sin(startAngle - Math.PI / 2);
            const x2 = centerX + radius * Math.cos(endAngle - Math.PI / 2);
            const y2 = centerY + radius * Math.sin(endAngle - Math.PI / 2);

            const largeArcFlag = sliceAngle > Math.PI ? 1 : 0;

            let pathD = `M ${centerX} ${centerY} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;

            const path = document.createElementNS(this.ns, "path");
            path.setAttribute("d", pathD);
            path.setAttribute("fill", d.color || this._getColor(i));
            path.classList.add("chart-slice");
            path.setAttribute("data-value", d.value);
            path.setAttribute("data-label", d.label);
            path.innerHTML = `<title>${d.label}: ${d.value}</title>`; // Native tooltip

            svg.appendChild(path);
            startAngle = endAngle;
        });

        if (donut) {
            const hole = document.createElementNS(this.ns, "circle");
            hole.setAttribute("cx", centerX);
            hole.setAttribute("cy", centerY);
            hole.setAttribute("r", radius * 0.6);
            hole.setAttribute("fill", "var(--bg-primary)"); // Match background
            svg.appendChild(hole);
        }

        // Legend
        this._createLegend(svg, data, width, height);

        container.appendChild(svg);
    }

    _createAxes(g, width, height, maxValue, labels) {
        // Y Axis
        const yAxis = document.createElementNS(this.ns, "line");
        yAxis.setAttribute("x1", 0);
        yAxis.setAttribute("y1", 0);
        yAxis.setAttribute("x2", 0);
        yAxis.setAttribute("y2", height);
        yAxis.setAttribute("stroke", "var(--border-color)");
        g.appendChild(yAxis);

        // X Axis
        const xAxis = document.createElementNS(this.ns, "line");
        xAxis.setAttribute("x1", 0);
        xAxis.setAttribute("y1", height);
        xAxis.setAttribute("x2", width);
        xAxis.setAttribute("y2", height);
        xAxis.setAttribute("stroke", "var(--border-color)");
        g.appendChild(xAxis);

        // Y Axis Ticks & Labels (5 steps)
        for (let i = 0; i <= 5; i++) {
            const val = (maxValue / 5) * i;
            const y = height - ((val / maxValue) * height);

            // Grid line
            if (i > 0) {
                const grid = document.createElementNS(this.ns, "line");
                grid.setAttribute("x1", 0);
                grid.setAttribute("y1", y);
                grid.setAttribute("x2", width);
                grid.setAttribute("y2", y);
                grid.setAttribute("stroke", "var(--border-color)");
                grid.setAttribute("stroke-dasharray", "4 4");
                grid.setAttribute("opacity", "0.5");
                g.appendChild(grid);
            }

            // Label
            const text = document.createElementNS(this.ns, "text");
            text.setAttribute("x", -10);
            text.setAttribute("y", y + 4);
            text.setAttribute("text-anchor", "end");
            text.setAttribute("font-size", "10");
            text.setAttribute("fill", "var(--text-secondary)");
            text.textContent = Math.round(val);
            g.appendChild(text);
        }

        // X Axis Labels
        labels.forEach((label, i) => {
            // Show every nth label if too many
            if (labels.length > 10 && i % Math.ceil(labels.length / 10) !== 0) return;

            const x = i * (width / (labels.length > 1 ? labels.length - 1 : 1)) + (labels.length > 1 ? 0 : width / 2);

            const text = document.createElementNS(this.ns, "text");
            text.setAttribute("x", x);
            text.setAttribute("y", height + 20);
            text.setAttribute("text-anchor", "middle");
            text.setAttribute("font-size", "10");
            text.setAttribute("fill", "var(--text-secondary)");
            text.textContent = label;
            g.appendChild(text);
        });
    }

    /**
     * Create a Sparkline Chart (Simplified Line Chart) with Interactivity
     * @param {HTMLElement} container 
     * @param {Array} data - Array of numbers or objects { value, label }
     * @param {Object} options 
     */
    createSparkline(container, data, options = {}) {
        container.innerHTML = '';
        const {
            width = container.clientWidth,
            height = 50,
            color = '#0d6efd',
            smooth = false,
            fill = false,
            strokeWidth = 2,
            fillOpacity = 0.2,
            formatValue = (v) => v
        } = options;
        const padding = 4; // Padding for dots

        const svg = document.createElementNS(this.ns, "svg");
        svg.setAttribute("width", "100%");
        svg.setAttribute("height", "100%");
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        svg.style.overflow = "visible";

        // Define Gradient
        const gradientId = `gradient-${Math.random().toString(36).substr(2, 9)}`;
        if (fill) {
            const defs = document.createElementNS(this.ns, "defs");
            const linearGradient = document.createElementNS(this.ns, "linearGradient");
            linearGradient.id = gradientId;
            linearGradient.setAttribute("x1", "0%");
            linearGradient.setAttribute("y1", "0%");
            linearGradient.setAttribute("x2", "0%");
            linearGradient.setAttribute("y2", "100%");

            const stop1 = document.createElementNS(this.ns, "stop");
            stop1.setAttribute("offset", "0%");
            stop1.setAttribute("stop-color", color);
            stop1.setAttribute("stop-opacity", fillOpacity);

            const stop2 = document.createElementNS(this.ns, "stop");
            stop2.setAttribute("offset", "100%");
            stop2.setAttribute("stop-color", color);
            stop2.setAttribute("stop-opacity", "0");

            linearGradient.appendChild(stop1);
            linearGradient.appendChild(stop2);
            defs.appendChild(linearGradient);
            svg.appendChild(defs);
        }

        // Normalize data
        const points = data.map((d, i) => {
            const val = typeof d === 'object' ? d.value : d;
            const lbl = typeof d === 'object' ? d.label : '';
            return { value: val, label: lbl, original: d };
        });

        const values = points.map(p => p.value);
        const maxValue = Math.max(...values);
        const minValue = Math.min(...values);
        const range = maxValue - minValue || 1;

        // Calculate coordinates
        const stepX = (width - padding * 2) / (points.length - 1);
        points.forEach((p, i) => {
            p.x = padding + i * stepX;
            const normalizedVal = (p.value - minValue) / range;
            p.y = height - padding - (normalizedVal * (height - padding * 2));
        });

        // Line Path
        let pathD = "";
        if (smooth && points.length > 1) {
            pathD = `M ${points[0].x} ${points[0].y}`;
            for (let i = 0; i < points.length - 1; i++) {
                const p0 = points[i];
                const p1 = points[i + 1];
                const cp = this._getControlPoints(points[Math.max(0, i - 1)], p0, p1, points[Math.min(points.length - 1, i + 2)]);
                pathD += ` C ${cp.cp1x} ${cp.cp1y}, ${cp.cp2x} ${cp.cp2y}, ${p1.x} ${p1.y}`;
            }
        } else {
            points.forEach((p, i) => {
                if (i === 0) pathD += `M ${p.x} ${p.y}`;
                else pathD += ` L ${p.x} ${p.y}`;
            });
        }

        // Fill Path
        if (fill) {
            const fillPath = document.createElementNS(this.ns, "path");
            const fillD = `${pathD} L ${points[points.length - 1].x} ${height} L ${points[0].x} ${height} Z`;
            fillPath.setAttribute("d", fillD);
            fillPath.setAttribute("fill", `url(#${gradientId})`);
            fillPath.style.pointerEvents = "none";
            svg.appendChild(fillPath);
        }

        const path = document.createElementNS(this.ns, "path");
        path.setAttribute("d", pathD);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", color);
        path.setAttribute("stroke-width", strokeWidth);
        path.setAttribute("stroke-linejoin", "round");
        path.setAttribute("stroke-linecap", "round");
        svg.appendChild(path);

        // Min/Max Indicators
        const minPoint = points.find(p => p.value === minValue);
        const maxPoint = points.find(p => p.value === maxValue);

        [minPoint, maxPoint].forEach(p => {
            if (!p) return;
            const dot = document.createElementNS(this.ns, "circle");
            dot.setAttribute("cx", p.x);
            dot.setAttribute("cy", p.y);
            dot.setAttribute("r", "2");
            dot.setAttribute("fill", p === maxPoint ? "var(--accent-success)" : "var(--accent-danger)");
            dot.setAttribute("stroke", "var(--bg-primary)");
            dot.setAttribute("stroke-width", "1");
            svg.appendChild(dot);
        });

        // Interaction Layer
        const cursorLine = document.createElementNS(this.ns, "line");
        cursorLine.setAttribute("y1", 0);
        cursorLine.setAttribute("y2", height);
        cursorLine.setAttribute("stroke", "var(--text-muted)");
        cursorLine.setAttribute("stroke-width", "1");
        cursorLine.setAttribute("stroke-dasharray", "3 3");
        cursorLine.style.opacity = "0";
        svg.appendChild(cursorLine);

        // Active Dot
        const activeDot = document.createElementNS(this.ns, "circle");
        activeDot.setAttribute("r", "4");
        activeDot.setAttribute("fill", color);
        activeDot.setAttribute("stroke", "var(--bg-primary)");
        activeDot.setAttribute("stroke-width", "2");
        activeDot.style.opacity = "0";
        activeDot.style.filter = `drop-shadow(0 0 4px ${color})`; // Glow effect
        svg.appendChild(activeDot);

        container.style.position = "relative";

        // Overlay for events
        const overlay = document.createElementNS(this.ns, "rect");
        overlay.setAttribute("width", width);
        overlay.setAttribute("height", height);
        overlay.setAttribute("fill", "transparent");
        svg.appendChild(overlay);

        overlay.addEventListener("mousemove", (e) => {
            const rect = svg.getBoundingClientRect();
            // Convert screen coordinates to SVG viewBox coordinates
            const mouseXScreen = e.clientX - rect.left;
            const scaleX = width / rect.width; // viewBox width / actual rendered width
            const mouseX = mouseXScreen * scaleX;

            // Find nearest point
            const index = Math.round((mouseX - padding) / stepX);
            const point = points[Math.max(0, Math.min(index, points.length - 1))];

            if (point) {
                cursorLine.setAttribute("x1", point.x);
                cursorLine.setAttribute("x2", point.x);
                cursorLine.style.opacity = "0.5";

                activeDot.setAttribute("cx", point.x);
                activeDot.setAttribute("cy", point.y);
                activeDot.style.opacity = "1";

                // Use global tooltip
                const dateHtml = point.original.date ? `<span class="chart-tooltip-date">${point.original.date}</span>` : '';
                this.tooltip.innerHTML = `
                    <div class="chart-tooltip-header">
                        <span class="chart-tooltip-label">${point.label}</span>
                        ${dateHtml}
                    </div>
                    <div class="chart-tooltip-value">
                        <span class="chart-tooltip-indicator" style="background: ${color}"></span>
                        ${formatValue(point.value)}
                    </div>
                `;

                // Calculate absolute position using screen coordinates
                const absoluteX = window.scrollX + rect.left + (point.x / scaleX);
                const absoluteY = window.scrollY + rect.top + (point.y * (rect.height / height));

                // Smart Position: Check if there's enough space above
                const tooltipHeight = 100; // Estimated height
                const spaceAbove = absoluteY - window.scrollY;

                if (spaceAbove < tooltipHeight + 50) {
                    // Not enough space above, flip to bottom
                    this.tooltip.style.transform = "translate(-50%, 15px)";
                } else {
                    // Standard position (above)
                    this.tooltip.style.transform = "translate(-50%, -100%)";
                }

                this.tooltip.style.left = `${absoluteX}px`;
                this.tooltip.style.top = `${absoluteY}px`;
                this.tooltip.style.opacity = "1";
            }
        });

        overlay.addEventListener("mouseleave", () => {
            cursorLine.style.opacity = "0";
            activeDot.style.opacity = "0";
            this.tooltip.style.opacity = "0";
        });

        container.appendChild(svg);
    }

    _getControlPoints(p0, p1, p2, p3, tension = 0.3) {
        const d1 = Math.sqrt(Math.pow(p1.x - p0.x, 2) + Math.pow(p1.y - p0.y, 2));
        const d2 = Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
        const d3 = Math.sqrt(Math.pow(p3.x - p2.x, 2) + Math.pow(p3.y - p2.y, 2));

        const fa = tension * d1 / (d1 + d2);
        const fb = tension * d3 / (d2 + d3);

        const cp1x = p1.x + fa * (p2.x - p0.x);
        const cp1y = p1.y + fa * (p2.y - p0.y);

        const cp2x = p2.x - fb * (p3.x - p1.x);
        const cp2y = p2.y - fb * (p3.y - p1.y);

        return { cp1x, cp1y, cp2x, cp2y };
    }

    /**
     * Create a Radial Gauge
     * @param {HTMLElement} container 
     * @param {number} value - 0 to 100
     * @param {Object} options 
     */
    createRadialGauge(container, value, options = {}) {
        container.innerHTML = '';
        const { size = 120, color = '#10b981', thickness = 10, backgroundColor = '#f1f5f9' } = options;
        const radius = (size - thickness) / 2;
        const center = size / 2;
        const circumference = 2 * Math.PI * radius;
        const offset = circumference - (value / 100) * circumference;

        const svg = document.createElementNS(this.ns, "svg");
        svg.setAttribute("width", size);
        svg.setAttribute("height", size);
        svg.style.overflow = "visible";

        // Background Circle
        const bg = document.createElementNS(this.ns, "circle");
        bg.setAttribute("cx", center);
        bg.setAttribute("cy", center);
        bg.setAttribute("r", radius);
        bg.setAttribute("fill", "none");
        bg.setAttribute("stroke", backgroundColor);
        bg.setAttribute("stroke-width", thickness);
        svg.appendChild(bg);

        // Progress Circle
        const progress = document.createElementNS(this.ns, "circle");
        progress.setAttribute("cx", center);
        progress.setAttribute("cy", center);
        progress.setAttribute("r", radius);
        progress.setAttribute("fill", "none");
        progress.setAttribute("stroke", color);
        progress.setAttribute("stroke-width", thickness);
        progress.setAttribute("stroke-dasharray", circumference);
        progress.setAttribute("stroke-dashoffset", circumference);
        progress.setAttribute("stroke-linecap", "round");
        progress.style.transition = "stroke-dashoffset 1s ease-out";
        progress.style.transform = `rotate(-90deg)`;
        progress.style.transformOrigin = "50% 50%";

        svg.appendChild(progress);
        container.appendChild(svg);

        // Trigger animation
        setTimeout(() => {
            progress.setAttribute("stroke-dashoffset", offset);
        }, 100);
    }

    _getColor(index) {
        const colors = [
            '#0d6efd', '#6610f2', '#6f42c1', '#d63384', '#dc3545',
            '#fd7e14', '#ffc107', '#198754', '#20c997', '#0dcaf0'
        ];
        return colors[index % colors.length];
    }
    /**
     * Create an Animated Circular Progress Bar (Premium)
     * @param {HTMLElement} container 
     * @param {number} value - 0 to 100
     * @param {string} label - Label text below the percentage
     * @param {Object} options 
     */
    createAnimatedCircularProgressBar(container, value, label, options = {}) {
        container.innerHTML = '';
        container.style.display = 'flex';
        container.style.flexDirection = 'column';
        container.style.alignItems = 'center';
        container.style.justifyContent = 'center';

        const {
            size = 180,
            thickness = 20,
            passThreshold = 90,
            colorPass = '#10b981',
            colorFail = '#ef4444',
            bgColor = '#eceff1',
            textColor = '#1f2937'
        } = options;

        const isPass = value >= passThreshold;

        // 1. Status Header (Above the Chart)
        const statusDiv = document.createElement('div');
        statusDiv.style.marginBottom = '8px';
        statusDiv.style.fontFamily = "'Inter', sans-serif";
        statusDiv.style.fontWeight = '700';
        statusDiv.style.fontSize = '14px';
        statusDiv.style.letterSpacing = '1px';
        statusDiv.style.textTransform = 'uppercase';
        statusDiv.style.color = isPass ? colorPass : colorFail;
        statusDiv.textContent = isPass ? "Healthy" : "Need Attention";
        container.appendChild(statusDiv);

        const radius = (size - thickness) / 2;
        const center = size / 2;
        const circumference = 2 * Math.PI * radius;

        // Ensure visible gap for high values (but not 100%)
        let offset = circumference - (value / 100) * circumference;
        if (value < 100 && value > 98) {
            // Force a minimum gap so it doesn't look like 100%
            // Gap roughly equal to thickness
            const minGap = thickness * 1.2;
            const minOffset = (minGap / circumference) * circumference; // Actually minGap is arc length
            if (offset < minGap) offset = minGap;
        }

        // Gradients
        const gradientId = `grad-${Math.random().toString(36).substr(2, 9)}`;
        const startColor = isPass ? '#34d399' : '#f87171';
        const endColor = isPass ? '#059669' : '#dc2626';

        const svg = document.createElementNS(this.ns, "svg");
        svg.setAttribute("width", size);
        svg.setAttribute("height", size);
        svg.style.display = "block";
        svg.style.margin = "0 auto";
        svg.style.overflow = "visible";

        const defs = document.createElementNS(this.ns, "defs");

        // Linear Gradient for stroke
        const linearGradient = document.createElementNS(this.ns, "linearGradient");
        linearGradient.id = gradientId;
        linearGradient.setAttribute("x1", "0%");
        linearGradient.setAttribute("y1", "0%");
        linearGradient.setAttribute("x2", "100%");
        linearGradient.setAttribute("y2", "0%");

        const stop1 = document.createElementNS(this.ns, "stop");
        stop1.setAttribute("offset", "0%");
        stop1.setAttribute("stop-color", startColor);

        const stop2 = document.createElementNS(this.ns, "stop");
        stop2.setAttribute("offset", "100%");
        stop2.setAttribute("stop-color", endColor);

        linearGradient.appendChild(stop1);
        linearGradient.appendChild(stop2);
        defs.appendChild(linearGradient);

        // Drop Shadow for the progress ring (Glow)
        const filterId = `shadow-${Math.random().toString(36).substr(2, 9)}`;
        const filter = document.createElementNS(this.ns, "filter");
        filter.id = filterId;
        // x, y, width, height adjustment to prevent clipping
        filter.setAttribute("x", "-50%");
        filter.setAttribute("y", "-50%");
        filter.setAttribute("width", "200%");
        filter.setAttribute("height", "200%");

        filter.innerHTML = `
            <feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="${endColor}" flood-opacity="0.5"/>
        `;
        defs.appendChild(filter);

        // Inner shadow for track (Neumorphic Groove)
        // Creates a "pressed in" look
        const innerShadowId = `inner-${Math.random().toString(36).substr(2, 9)}`;
        const innerFilter = document.createElementNS(this.ns, "filter");
        innerFilter.id = innerShadowId;
        innerFilter.setAttribute("x", "-50%");
        innerFilter.setAttribute("y", "-50%");
        innerFilter.setAttribute("width", "200%");
        innerFilter.setAttribute("height", "200%");

        innerFilter.innerHTML = `
            <!-- Shadow offset -->
            <feOffset dx="2" dy="2"/>
            <feGaussianBlur stdDeviation="2" result="offset-blur"/>
            <!-- Invert source to get inner part -->
            <feComposite operator="out" in="SourceGraphic" in2="offset-blur" result="inverse"/>
            <feFlood flood-color="black" flood-opacity="0.2" result="color"/>
            <feComposite operator="in" in="color" in2="inverse" result="shadow"/>
            <!-- Blend shadow over original -->
            <feComposite operator="over" in="shadow" in2="SourceGraphic"/> 
        `;
        defs.appendChild(innerFilter);

        svg.appendChild(defs);

        // 1. Background Track (Outer Ring)
        const track = document.createElementNS(this.ns, "circle");
        track.setAttribute("cx", center);
        track.setAttribute("cy", center);
        track.setAttribute("r", radius);
        track.setAttribute("fill", "none");
        track.setAttribute("stroke", bgColor);
        track.setAttribute("stroke-width", thickness);
        track.setAttribute("filter", `url(#${innerShadowId})`); // Applied Neumorphic Groove
        svg.appendChild(track);

        // 2. Animated Progress Circle
        const progress = document.createElementNS(this.ns, "circle");
        progress.setAttribute("cx", center);
        progress.setAttribute("cy", center);
        progress.setAttribute("r", radius);
        progress.setAttribute("fill", "none");
        progress.setAttribute("stroke", `url(#${gradientId})`);
        progress.setAttribute("stroke-width", thickness);
        progress.setAttribute("stroke-dasharray", circumference);
        progress.setAttribute("stroke-dashoffset", circumference);
        progress.setAttribute("stroke-linecap", "round");
        progress.style.transition = "stroke-dashoffset 1.5s ease-in-out"; // Slower, smoother
        progress.style.transform = `rotate(-90deg)`;
        progress.style.transformOrigin = "50% 50%";
        progress.setAttribute("filter", `url(#${filterId})`); // Glow
        svg.appendChild(progress);

        // 3. Center Text Group
        const textGroup = document.createElementNS(this.ns, "g");

        // Percentage
        const percentageText = document.createElementNS(this.ns, "text");
        percentageText.setAttribute("x", center);
        percentageText.setAttribute("y", center + 4);
        percentageText.setAttribute("text-anchor", "middle");
        percentageText.setAttribute("font-family", "'Inter', sans-serif");
        percentageText.setAttribute("font-weight", "700"); // Match KPI 700
        percentageText.setAttribute("font-size", `${size * 0.18}px`); // Reduced size
        percentageText.setAttribute("fill", textColor);
        percentageText.textContent = "0%";
        textGroup.appendChild(percentageText);

        // Label
        if (label) {
            const labelText = document.createElementNS(this.ns, "text");
            labelText.setAttribute("x", center);
            labelText.setAttribute("y", center + (size * 0.12));
            labelText.setAttribute("text-anchor", "middle");
            labelText.setAttribute("font-family", "'Inter', sans-serif");
            labelText.setAttribute("font-weight", "600");
            labelText.setAttribute("font-size", `${size * 0.07}px`); // Reduced size
            labelText.setAttribute("fill", "#9ca3af");
            labelText.setAttribute("style", "letter-spacing: 0.05em; text-transform: uppercase;"); // Match KPI spacing
            labelText.textContent = label;
            textGroup.appendChild(labelText);

            // Adjust percentage text up slightly if label exists
            percentageText.setAttribute("y", center - (size * 0.05));
        }

        svg.appendChild(textGroup);
        container.appendChild(svg);

        // Animation
        setTimeout(() => {
            progress.setAttribute("stroke-dashoffset", offset);
        }, 100);

        const duration = 1500;
        const startTime = performance.now();
        const animateCounter = (currentTime) => {
            const elapsed = currentTime - startTime;
            const progressRatio = Math.min(elapsed / duration, 1);
            // Ease in out
            const ease = progressRatio < .5 ? 2 * progressRatio * progressRatio : -1 + (4 - 2 * progressRatio) * progressRatio;

            const currentVal = (ease * value).toFixed(1);
            percentageText.textContent = `${currentVal}%`;

            if (progressRatio < 1) {
                requestAnimationFrame(animateCounter);
            }
        };
        requestAnimationFrame(animateCounter);
    }
}


export const charts = new Charts();
