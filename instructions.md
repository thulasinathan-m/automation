# Project Breakdown & Instructions

## 1. Project Overview
**TestDash** is a lightweight, dependency-free Single Page Application (SPA) designed to visualize test execution reports. It runs entirely in the browser using modern vanilla JavaScript (ES Modules) and CSS, requiring no build steps or bundlers (like Webpack/Vite).

## 2. Technology Stack
- **HTML5**: Semantic structure.
- **CSS3**: Native CSS variables, Flexbox/Grid, and modular CSS files.
- **JavaScript (ES6+)**: ES Modules (`import/export`), async/await, Classes.
- **Micro-Charts**: Native SVG implementations for Sparklines and Radial Gauges (no charting libraries required).

## 3. Architecture

### Core Components
1.  **Entry Point (`js/app.js`)**:
    -   Initializes the application.
    -   Sets up the `Router`.
    -   Binds navigation logic.

2.  **Routing (`js/router.js`)**:
    -   **Hash-based Routing**: Handles navigation via URL hashes (e.g., `#dashboard`, `#details`).
    -   **Dynamic Rendering**: Clears the `#content-area` and invokes the `render()` method of the requested module.
    -   **Parameter Handling**: Parses query strings (e.g., `#analysis?filter=Failed`).

3.  **Data Layer (`js/dataLoader.js`)**:
    -   **Hybrid Mode**:
        -   **Online/Dev**: Fetches JSON files from the `source/` directory.
        -   **Offline/Embedded**: Falls back to a global `window.TEST_DATA` object if JSON fetch fails (useful for single-file HTML reports).
    -   **Caching**: Implements a simple memory cache to avoid redundant network requests.

4.  **Modular Views**:
    -   Each page (Dashboard, Charts, Analysis) is a standalone ES Module exporting a `render(container, params)` method.
    -   Example: `js/dashboard.js`, `js/analysis.js`.

### File Structure
```
/
├── index.html              # Main App Shell
├── instructions.md         # This documentation
├── css/                    # Modular Styles
│   ├── main.css            # specialized resets and variables
│   ├── dashboard.css       # Specific view styles
│   └── ...                 # (analysis, charts, navigation, etc.)
├── js/                     # Logic Modules
│   ├── app.js              # Init
│   ├── router.js           # Navigation Controller
│   ├── dataLoader.js       # Data Fetching & Caching
│   ├── utils.js            # Helpers (Formatters, DOM)
│   ├── charts.js           # SVG Chart rendering library
│   └── ...                 # Feature modules (dashboard.js, coverage.js, etc.)
└── source/                 # Data Source (JSON files)
    ├── metrics.json        # Trends and KPIS
    ├── test-results.json   # Latest execution results
    └── ...
```

## 4. Key Logic & Features

### Dashboard (`js/dashboard.js`)
The dashboard aggregates metrics to show health at a glance.
-   **KPIs**: Calculates "Pass Rate" and "Runtime" based on the last N builds (default 10).
    -   Compares current run vs. historical average (`diff`).
    -   Renders SVG Sparklines for trends.
-   **Failure Analysis Logic**:
    -   **System Failure**: Tests with `appError`.
    -   **New Failure**: Failed today but passed yesterday.
    -   **Consistent Failure**: Failed for 3+ consecutive runs.
    -   **Flaky**: Fail rate between 30-50%.
    -   **Performance Regression**: Runtime spiked compared to baseline (heuristics defined in `renderView`).

### Data Sources (`source/*.json`)
The app expects the following JSON structures in `source/`:

**1. metrics.json** (Trends):
```json
{
  "trends": {
    "builds": [
      { "buildNum": 100, "date": "...", "passRate": 98.5, "duration": 45000 },
      ...
    ]
  }
}
```

**2. test-results.json** (Latest Run):
```json
{
  "results": {
    "tests": [
       { "name": "TestA", "status": "passed", "duration": 500, "retries": 0 },
       { "name": "TestB", "status": "failed", "duration": 0, "error": "..." }
    ]
  }
}
```

**3. drilldown.json** (History per test):
```json
{
  "allEntries": [
    { 
      "name": "TestA", 
      "history": [ { "build": 100, "status": "passed" }, ... ] 
    }
  ]
}
```

## 5. How to Recreate / Extend
1.  **Structure**: Maintain the `index.html` layout with `<nav>` and `<main>`.
2.  **Routing**: Ensure any new view is registered in the `routes` object in `js/app.js`.
3.  **Styles**: Add a new CSS file for the view and link it in `index.html`.
4.  **Logic**: Create a new JS file (e.g., `js/mypage.js`) with a `render` function and import it in `app.js`.

## 6. Running Local
Simply use any static file server.
```bash
# Python 3
python -m http.server 8000

# NPM modules (e.g., serve)
npx serve .
```
Open `http://localhost:8000` in your browser.
