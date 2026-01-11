/**
 * Data Loader Component
 * Handles fetching and caching of data
 */

export class DataLoader {
    constructor() {
        this.baseUrl = 'source'; // Relative path to source directory
        this.cache = new Map();
    }

    /**
     * Fetch data from global object (offline) or file (online)
     * @param {string} key - The cache key and default filename
     * @param {string} [filename] - Optional specific filename if different from key
     */
    async fetchData(key, filename) {
        filename = filename || key;

        if (this.cache.has(key)) {
            return this.cache.get(key);
        }

        try {
            // Priority: Try fetching from JSON file first (Online/External Mode)
            try {
                // Add cache buster for development
                const cacheBuster = `?t=${new Date().getTime()}`;
                const response = await fetch(`${this.baseUrl}/${filename}.json${cacheBuster}`);
                if (response.ok) {
                    const data = await response.json();
                    this.cache.set(key, data);
                    console.log(`Loaded ${key} from ${filename}.json`);
                    return data;
                }
            } catch (fetchError) {
                console.warn(`Fetch failed for ${filename}.json, falling back to global data.`, fetchError);
            }

            // Fallback: Check if global data exists (Offline Mode / Legacy)
            let globalProperty = key;
            if (key === 'test-results') globalProperty = 'results';

            if (window.TEST_DATA && window.TEST_DATA[globalProperty]) {
                const data = window.TEST_DATA[globalProperty];
                this.cache.set(key, data);
                console.log(`Loaded ${key} from window.TEST_DATA.${globalProperty}`);
                return data;
            }

            throw new Error(`Data not found for ${key} in both JSON and window.TEST_DATA`);
        } catch (error) {
            console.error(`Error loading ${key}:`, error);
            throw error;
        }
    }

    async getMetrics() {
        return this.fetchData('metrics');
    }

    async getTestResults() {
        return this.fetchData('test-results');
    }

    async getConsolidatedData() {
        return this.fetchData('consolidated');
    }

    async getDrilldownData() {
        return this.fetchData('drilldown', 'drilldown-data');
    }

    async getDurationBaselines() {
        return this.fetchData('duration-baselines');
    }
}

// Create a singleton instance
export const dataLoader = new DataLoader();
