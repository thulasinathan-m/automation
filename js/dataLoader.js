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

    /**
     * Parse duration string (hh:mm or mm:ss) to milliseconds
     * @param {string|number} duration 
     * @returns {number}
     */
    parseDuration(duration) {
        if (typeof duration === 'number') return duration;
        if (!duration || typeof duration !== 'string') return 0;

        const parts = duration.split(':');
        if (parts.length === 2) {
            const first = parseInt(parts[0], 10) || 0;
            const second = parseInt(parts[1], 10) || 0;
            // Treating 2 parts as hh:mm as per user request for "hh:mm format"
            return (first * 3600 + second * 60) * 1000;
        }
        if (parts.length === 3) {
            const h = parseInt(parts[0], 10) || 0;
            const m = parseInt(parts[1], 10) || 0;
            const s = parseInt(parts[2], 10) || 0;
            return (h * 3600 + m * 60 + s) * 1000;
        }
        return parseFloat(duration) || 0;
    }

    async getMetrics() {
        const data = await this.getConsolidatedData();
        return data.metrics;
    }

    async getTestResults() {
        const data = await this.getConsolidatedData();
        return data.results;
    }

    async getDrilldownData() {
        const data = await this.getConsolidatedData();
        return data.drilldownData;
    }

    async getDurationBaselines() {
        const data = await this.getConsolidatedData();
        return data.durationBaselines;
    }

    async getConsolidatedData() {
        if (this.consolidatedData) return this.consolidatedData;

        try {
            const [testResults, historicData] = await Promise.all([
                this.fetchData('test-results'),
                this.fetchData('historic-data')
            ]);

            // 1. Process Metrics
            let metrics = {
                current: testResults.summary,
                history: (historicData.builds || []).map(b => ({
                    date: b.date,
                    buildNum: b.buildNum,
                    passRate: b.passRate
                }))
            };

            // 2. Process Test Results (Hierarchical)
            // The new JSON structure has "testOutcome" which contains the tests and their runs.
            // We want to pass this structure somewhat directly to DataCharts, but normalized.
            const tests = (testResults.testOutcome || []).map(to => {
                // Find failure details if any
                const failureInfo = (testResults.failures || []).find(f => f.testName === to.testName);

                // Map runs
                const runs = (to.runs || []).map((run, index) => {
                    const runId = index + 1; // 1-based run index for display
                    const runFailure = failureInfo?.runs?.find(r => r.runId === runId);

                    return {
                        runId: runId,
                        status: run.steps.failed > 0 ? 'failed' : 'passed', // Infer run status from steps
                        duration: this.parseDuration(run.duration),
                        lastSeen: run.executionTime,
                        steps: {
                            total: run.steps.total,
                            passed: run.steps.passed,
                            failed: run.steps.failed
                        },
                        // Failure details specific to this run
                        failType: failureInfo?.failType,
                        failCategory: failureInfo?.failCategory, // Category is usually test-level
                        failStep: runFailure?.failStep,
                        error: runFailure?.systemStacktrace || runFailure?.automationStacktrace || runFailure?.systemFailure, // Fallback for error summary
                        systemFailure: runFailure?.systemFailure,
                        systemStacktrace: runFailure?.systemStacktrace,
                        automationStacktrace: runFailure?.automationStacktrace
                    };
                });

                // Determine overall status and last run
                const lastRun = runs.length > 0 ? runs[runs.length - 1] : null;

                // Build History Array from historicData
                const history = [];
                let firstSeenBuild = 999999;

                // First pass to find when it first appeared (either in failedStories or we could assume it's always there, but user asked for "not present")
                // In this dataset, if it's not in failedStories, we assume it passed IF the test is currently active.
                // However, a test might be new. Let's look at all builds.
                (historicData.builds || []).forEach(build => {
                    const failedStory = (build.failedStories || []).find(fs => fs.storyName === to.testName);
                    if (failedStory) {
                        firstSeenBuild = Math.min(firstSeenBuild, parseInt(build.buildNum));
                    }
                });

                // If it's not in any failure, it might be a passing test that's always been there, 
                // but since we only have failedStories in historicData, we can't be sure of "Pass" unless we have a full registry.
                // But for "not present", let's assume if it's not in the latest builds and doesn't appear until later, it's not present.
                // Actually, the request says "If the test is not present in the build".
                // In historic-data.json, we don't have a "all tests" list per build.
                // We'll simulate 'not-present' for builds before the first known failure if it's a "New Failure".

                (historicData.builds || []).forEach(build => {
                    const failedStory = (build.failedStories || []).find(fs => fs.storyName === to.testName);

                    let status = 'passed';
                    if (failedStory) {
                        status = 'failed';
                    } else if (parseInt(build.buildNum) < firstSeenBuild && failureInfo?.failType === 'new failure') {
                        // If it's a new failure and this build is older than its first failure, mark as not-present
                        status = 'not-present';
                    }

                    history.push({
                        build: build.buildNum,
                        date: build.date,
                        status: status
                    });
                });

                return {
                    id: to.testName, // Use name as ID for now
                    name: to.testName,
                    suite: failureInfo?.failCategory || 'Regression', // Map failCategory to suite (replaces 'Regression')
                    status: to.finalStatus.toLowerCase(), // 'pass' or 'failed' from JSON
                    duration: lastRun ? lastRun.duration : 0,
                    lastSeen: lastRun ? lastRun.lastSeen : null,
                    rerun: to.runCount > 1 ? to.runCount - 1 : 0,
                    runs: runs, // Keep all runs nested
                    // Top-level failure info
                    failCategory: failureInfo?.failCategory,
                    failType: failureInfo?.failType,
                    firstSeen: failureInfo?.firstFailDate,
                    history: history, // Attach history
                    category: failureInfo?.failType // Pre-set category for UI (Rules Filters)
                };
            });

            // 3. Process Releases for ConsDataCharts
            // historic-data.json has builds, map them to "releases" format
            const releases = (historicData.builds || []).map(b => ({
                name: `Build ${b.buildNum}`,
                passRate: b.passRate,
                total: 0 // WARNING: Total count is missing in historic-data.json, defaulting to 0
            })).reverse(); // Oldest first for charts usually

            // Add current build to releases if not present (optional, but good for completeness)
            if (testResults.summary) {
                const currentBuildNum = testResults.summary.buildNum;
                if (!releases.find(r => r.name.includes(String(currentBuildNum)))) {
                    releases.push({
                        name: `Build ${currentBuildNum}`,
                        passRate: testResults.summary.passRate,
                        total: testResults.summary.totalTests
                    });
                }
            }

            // 4. Process Drilldown Data (Historical Failures)
            const storyFailures = {};
            (historicData.builds || []).forEach(b => {
                (b.failedStories || []).forEach(fs => {
                    if (fs.finalStatus === 'Failed') {
                        if (!storyFailures[fs.storyName]) storyFailures[fs.storyName] = [];
                        storyFailures[fs.storyName].push({
                            build: b.buildNum,
                            reason: 'Failed'
                        });
                    }
                });
            });

            const drilldownData = {
                allEntries: Object.entries(storyFailures).map(([name, history]) => ({
                    name,
                    history
                }))
            };

            // 5. Process Duration Baselines
            const baselines = {};
            (historicData.storyRuntimes || []).forEach(sr => {
                baselines[sr.storyName] = this.parseDuration(sr.runtime);
            });
            const durationBaselines = { baselines };

            this.consolidatedData = {
                results: { tests },
                metrics,
                releases, // Add this for ConsDataCharts
                drilldownData,
                durationBaselines
            };

            return this.consolidatedData;
        } catch (error) {
            console.error("Error consolidating data:", error);
            throw error;
        }
    }
}

// Create a singleton instance
export const dataLoader = new DataLoader();
