\# ReproLens 2.0

\### Privacy-First Browser Bug Capture \& Reproduction Reporting



ReproLens is a Chrome browser extension with a React-based developer dashboard. It automatically monitors browser activity, detects potential incidents, correlates related events, generates reproduction timelines, and provides rule-based diagnostic suggestions while applying privacy sanitization to captured data.



\## Problem Statement



Developers often need to manually inspect browser console errors, failed network requests, and user interactions to understand why an application fails. Reconstructing the sequence of events leading to an issue can be time-consuming.



ReproLens aims to simplify this process by automatically capturing relevant browser events and organizing them into structured incident reports.



\## Key Features



\- Automatic browser-side error monitoring.

\- Runtime error and unhandled promise rejection detection.

\- Network and resource loading error monitoring.

\- Console error capture.

\- User interaction tracking.

\- Rolling event buffer.

\- Automatic incident detection.

\- Time-window-based event correlation.

\- Rule-based diagnosis and severity classification.

\- Privacy sanitization of sensitive information.

\- Incident reproduction timeline.

\- JSON incident report export.

\- React-based developer dashboard.



\## Technology Stack



| Component | Technology |

|---|---|

| Browser extension | Chrome Manifest V3 |

| Frontend dashboard | React.js |

| Development/build tool | Vite |

| Programming language | JavaScript |

| Data storage | Chrome Storage API |

| Backend test server | Node.js |

| Version control | Git and GitHub |



\## System Architecture

## Screenshots

### 1. ReproLens Dashboard
![ReproLens Dashboard](Screenshots/dashboard.png)

### 2. Incident Details and Diagnosis
![Incident Details](Screenshots/incident-details.png)

### 3. Reproduction Timeline
![Reproduction Timeline](Screenshots/timeline.png)

### 4. JSON Incident Report Export
![JSON Export](Screenshots/json-export.png)


ReproLens consists of two primary components:



1\. \*\*Chrome Extension:\*\* Monitors browser events, maintains a rolling event buffer, detects incidents, correlates events, applies diagnosis rules, and sanitizes captured information.

2\. \*\*Developer Dashboard:\*\* Displays incident summaries, incident details, diagnostic suggestions, reproduction timelines, and JSON export functionality.



\## Algorithms and Techniques Used



1\. \*\*Sliding Window Algorithm:\*\* Maintains a rolling buffer of recent browser events.

2\. \*\*Rule-Based Event Detection:\*\* Identifies potential incidents using predefined conditions.

3\. \*\*Time-Window-Based Event Correlation:\*\* Groups related events occurring within a defined time interval.

4\. \*\*Rule-Based Inference:\*\* Generates possible diagnostic explanations from captured event information.

5\. \*\*Rule-Based Severity Classification:\*\* Assigns severity levels based on predefined conditions.

6\. \*\*Pattern-Based Data Redaction:\*\* Identifies and sanitizes sensitive information before storage and reporting.



\## Project Structure



```text

ReproLens-2.0/

├── manifest.json

├── background/

├── content/

├── modules/

├── dashboard/

│   ├── src/

│   ├── public/

│   └── package.json

├── test-site/

├── test-server.js

└── README.md

```



\## Installation and Execution



\### 1. Clone the repository



```bash

git clone https://github.com/YASHVARDHAN1802/ReproLens-2.0.git

cd ReproLens-2.0

```



\### 2. Start the test API server



```bash

node test-server.js

```



\### 3. Start the developer dashboard



Open another terminal:



```bash

cd dashboard

npm install

npm run dev

```



Open the localhost URL displayed by Vite.



\### 4. Load the Chrome extension



1\. Open `chrome://extensions/`.

2\. Enable Developer Mode.

3\. Select Load unpacked.

4\. Choose the ReproLens project folder containing `manifest.json`.

5\. Ensure the extension is enabled.



\### 5. Start the test website



Open another terminal in the project root:



```bash

npx http-server . -p 8000

```



Visit:



```text

http://localhost:8000/test-site/payment-error.html

```



Trigger the test scenarios and inspect the generated incidents in the dashboard.



\## Testing



The prototype has been manually tested with scenarios involving:



\- Runtime errors.

\- Unhandled promise rejections.

\- Network failures.

\- Resource loading failures.

\- Console errors.

\- User interactions.

\- Incident correlation.

\- Diagnostic suggestions.

\- Privacy sanitization.

\- Dashboard incident display.

\- JSON report export.



\## Privacy Considerations



ReproLens applies sanitization rules to reduce exposure of sensitive information in captured browser events and exported reports. It avoids storing actual form input values and applies redaction to recognized sensitive fields.



Privacy sanitization reduces risk but does not guarantee that every possible sensitive value will be detected.



\## Limitations



\- Currently designed for Chrome using Manifest V3.

\- Diagnosis is rule-based and does not guarantee the actual root cause.

\- Automated test coverage has not been implemented.

\- Performance under large-scale production workloads has not been established.

\- Cross-browser compatibility has not been validated.



\## Future Enhancements



\- Automated testing and regression validation.

\- Improved diagnostic rules.

\- More advanced event correlation.

\- Performance and scalability evaluation.

\- Cross-browser support.

\- Additional developer reporting features.



\## Project Information



\*\*Project:\*\* ReproLens 2.0  

\*\*Category:\*\* Browser Extension / Software Debugging  

\*\*Repository:\*\* https://github.com/YASHVARDHAN1802/ReproLens-2.0



\---



\*ReproLens 2.0 is an academic engineering project developed to explore privacy-focused browser monitoring, incident detection, and reproduction reporting.\*

