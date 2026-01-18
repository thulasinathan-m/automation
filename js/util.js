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
     * Format duration from milliseconds to hh:mm
     * @param {number} ms 
     * @returns {string}
     */
    formatDuration(ms) {
        if (!ms || isNaN(ms)) return "00:00";
        const totalSeconds = Math.floor(ms / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);

        const hStr = hours.toString().padStart(2, '0');
        const mStr = minutes.toString().padStart(2, '0');

        return `${hStr}:${mStr}`;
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
