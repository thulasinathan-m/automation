/**
 * Utility functions for the Test Dashboard
 */

export const Utils = {
    /**
     * Format a number with commas
     * @param {number} num 
     * @returns {string}
     */
    formatNumber(num) {
        return new Intl.NumberFormat().format(num);
    },

    /**
     * Format duration from milliseconds
     * @param {number} ms 
     * @returns {string}
     */
    formatDuration(ms) {
        if (ms < 1000) return `${ms}ms`;
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);

        if (hours > 0) return `${hours}h ${minutes % 60}m`;
        if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
        return `${seconds}s`;
    },

    /**
     * Get current date string
     * @returns {string}
     */
    getCurrentDate() {
        return new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    },

    /**
     * Create an HTML element with classes and content
     * @param {string} tag 
     * @param {string[]} classes 
     * @param {string} content 
     * @returns {HTMLElement}
     */
    createElement(tag, classes = [], content = '') {
        const el = document.createElement(tag);
        if (classes.length) el.classList.add(...classes);
        if (content) el.textContent = content;
        return el;
    }
};
