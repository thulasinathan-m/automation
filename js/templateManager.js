/**
 * TemplateManager Utility
 * Handles fetching, caching, and interpolating external HTML templates.
 */

const cache = new Map();

export const TemplateManager = {
    /**
     * Fetch a template from the templates directory
     * @param {string} path - Relative path to the template (e.g. 'dashboard/layout.html')
     * @returns {Promise<string>}
     */
    async get(pathOrId) {
        if (cache.has(pathOrId)) {
            return cache.get(pathOrId);
        }

        // Check if it's a template ID in the DOM
        const templateElement = document.getElementById(pathOrId);
        if (templateElement && templateElement.tagName === 'TEMPLATE') {
            const html = templateElement.innerHTML;
            cache.set(pathOrId, html);
            return html;
        }

        // Fallback to fetch if it looks like a path or if no element found
        if (pathOrId.includes('/') || pathOrId.includes('.html')) {
            try {
                const response = await fetch(`${pathOrId}?v=${Date.now()}`);
                if (!response.ok) {
                    throw new Error(`Failed to load template: ${pathOrId} (${response.status})`);
                }
                const rawHtml = await response.text();

                // Parse the HTML to extract templates and body
                const parser = new DOMParser();
                const doc = parser.parseFromString(rawHtml, 'text/html');

                // Extract and inject all <template> tags into the current document
                const fetchedTemplates = doc.querySelectorAll('template');
                fetchedTemplates.forEach(t => {
                    if (!document.getElementById(t.id)) {
                        document.body.appendChild(document.importNode(t, true));
                    }
                });

                // Get the main content (body content excluding templates)
                let contentHtml = '';
                const body = doc.body;
                if (body) {
                    // Create a clone of the body to manipulate without affecting original
                    const tempBody = body.cloneNode(true);

                    // Remove template tags from the body before returning its innerHTML
                    const bodyTemplates = tempBody.querySelectorAll('template');
                    bodyTemplates.forEach(t => t.remove());

                    contentHtml = tempBody.innerHTML;
                } else {
                    contentHtml = rawHtml;
                }

                cache.set(pathOrId, contentHtml);
                return contentHtml;
            } catch (error) {
                console.error(error);
                return `<div class="error-message">Template Error: ${error.message}</div>`;
            }
        }

        return `<div class="error-message">Template Not Found: ${pathOrId}</div>`;
    },

    /**
     * Render a template with provided data
     * @param {string} path - Template path
     * @param {Object} data - Key-value pairs for interpolation
     * @returns {Promise<string>}
     */
    async render(pathOrId, data = {}) {
        let html = await this.get(pathOrId);

        // Interpolation: {{ key }} or {{key}}
        return html.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, key) => {
            const keys = key.split('.');
            let value = data;

            for (const k of keys) {
                if (value !== null && typeof value === 'object' && k in value) {
                    value = value[k];
                } else {
                    value = null;
                    break;
                }
            }

            // Return the value if it's not null/undefined, otherwise empty string
            // This ensures '0' or 'false' are rendered properly
            const result = (value !== undefined && value !== null) ? value : '';
            if (pathOrId === 'dashboard/dashboard.html' && result === '') {
                console.warn(`TemplateManager: Empty value for key "${key}" in ${pathOrId}`);
            }
            return result;
        });
    },

    /**
     * Render a list of items using a template
     * @param {string} path - Template path
     * @param {Array} items - Array of data objects
     * @returns {Promise<string>}
     */
    async renderList(pathOrId, items = []) {
        const results = await Promise.all(items.map(item => this.render(pathOrId, item)));
        return results.join('');
    }
};
