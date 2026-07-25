# Grow-Matic Admin Intelligence Chatbot Portal

An AI-powered senior analytics assistant designed to help managers track compliance, monitor device telemetry logs, and analyze battery optimizations, GPS dropouts, and user duty cycles across multiple subdomains of the **Grow-Matic** administrative platform.

The system maps user search prompts to specialized backend telemetry API routes using Gemini's native tool calling framework, retrieves and transforms raw data, and streams executive summaries alongside interactive visual tables.

---

## 🚀 Key Features & Approach

### 1. Gemini-Powered Intent Classification & Routing
- **Native Tool Calling**: Rather than writing custom regex for query routing, the application exposes a unified `fetch_dashboard_metrics` declaration to the Gemini model. Gemini dynamically resolves query requirements—extracting target subdomains (such as mapping `"krystal"` or `"grayquest"` to IDs), date ranges (e.g., `"yesterday"` to `1` day, `"last month"` to `30` days), pagination sizes, and target user IDs.
- **Key Rotation**: Built-in rotating key engine shuffle-selects from a pool of `GEMINI_API_KEYS` in `.env` to prevent rate-limiting bottlenecks and increase overall infrastructure availability.

### 2. Live Telemetry Proxy & Feature Engineering
- **Direct Express Gateway**: Backend proxies secure requests directly to the Grow-Matic admin services with automated cookies/session cache management.
- **Calculated Metric Injector**: Ingests raw data lists and processes daily metrics (e.g., sessions-per-day, unique-users-per-day, average-session-length, estimated daily average duty hours) to satisfy manager inquiries regarding metrics not exposed by basic API fields.

### 3. Dual-Mode Fallback & Aggregation
- **Precomputed Database Cache**: Incorporates an offline precomputation engine (`precomputeService.js`) that processes large local databases (`all_tenants.json`, `missing_gps_events.json`, `bad_app_settings.json`, and `most_on_duty_users.json`) to create a cached analytics catalog (`precomputed_aggregates.json`).
- **Global Precomputes**: Instantly routes global analytics requests (e.g. tracking android OS failure rates, device models with the highest tracking risk, and lists of tenants running strict battery optimizations) directly to cached aggregates.

### 4. Interactive Glassmorphic React Frontend
- **Streaming Server-Sent Events (SSE)**: The API streams updates sequentially as it processes:
  1. *Intent Mapping* (diagnostics showing what variables Gemini parsed).
  2. *Data Fetching* (listing backend endpoints queried).
  3. *Raw JSON Viewer* (collapsible log allowing admins to audit the raw API payload).
  4. *Conversational Stream* (streaming Gemini responses in real-time).
- **Responsive Telemetry Widgets**: Renders specialized visual comparison tables for duty leaderboards, device battery statuses, GPS tracking telemetry, and application versions.

---

## 📁 Repository Structure

```text
├── .gitignore
├── .env                       # Rotating Gemini API keys configuration
├── package.json               # Backend dependencies (Express, @google/genai, Axios)
├── precomputed_aggregates.json# Cached local databases aggregates catalog
├── server.js                  # Main server initialization
├── verify_backend.js          # Service validation checker script
├── routes/
│   └── chat.js                # SSE Chat stream endpoints
├── services/
│   ├── apiService.js          # Grow-Matic Admin endpoint proxy and cache
│   ├── geminiService.js       # Tool schemas and Gemini prompt orchestrator
│   └── precomputeService.js   # Local database compiler & offline precomputations
└── frontend/
    ├── package.json           # Frontend dependencies (React 19, Vite 8, React Markdown)
    ├── vite.config.ts         # Dev server and reverse API proxies
    ├── index.html             # React base layout shell
    ├── tsconfig*.json         # Strict TypeScript compiler options
    ├── public/
    │   ├── favicon.svg        # Portal logo vector
    │   └── icons.svg          # Social media/documentation icon symbol pool
    └── src/
        ├── App.tsx            # Main header and UI container
        ├── index.css          # Customized glassmorphic dark-theme design system
        ├── main.tsx           # Dom mounting node
        └── components/
            ├── ChatInterface.tsx     # Handles SSE network feeds and UI streams
            ├── DiagnosticLogger.tsx  # Displays intent routing stage details
            └── VisualResponse.tsx    # Renders tabular widgets and charts
```

---

## 🛠️ Setup & How to Run

Ensure you have **Node.js (v18+)** installed.

### 1. Install Backend Dependencies
Run in the repository root directory:
```bash
npm install
```

### 2. Configure API Keys
Create or open the `.env` file in the root directory and specify your Gemini keys (separated by commas for rotation support):
```env
PORT=8503
GEMINI_API_KEYS=YOUR_GEMINI_KEY_1,YOUR_GEMINI_KEY_2
```

### 3. Install Frontend Dependencies
Run in the `frontend` subdirectory:
```bash
cd frontend
npm install
cd ..
```

---

## 🖥️ Running the Application

### Option A: Development Mode (Recommended)
This runs the servers separately to support Hot Module Replacement (HMR) and real-time frontend CSS tweaks.

1. **Start Backend Express Server**:
   In the project root folder:
   ```bash
   npm run dev
   ```
   *Backend API will run at `http://localhost:8503`.*

2. **Start Frontend Vite Server**:
   In a new terminal window inside the `frontend` folder:
   ```bash
   cd frontend
   npm run dev
   ```
   *Frontend UI will open at `http://localhost:5173` (with proxies to the Express backend).*

---

### Option B: Production Mode
This builds the frontend React app and serves it natively through the backend Express server.

1. **Build and Start**:
   From the repository root:
   ```bash
   cd frontend
   npm run build
   cd ..
   npm start
   ```
2. **Access Portal**:
   Open your browser and visit: **`http://localhost:8503`**

---

## 🧪 Validation & Self-Testing

You can verify that all API proxy routes, precomputed caches, and Gemini connections are healthy by running the backend validation script:
```bash
node verify_backend.js
```
Expected output:
```text
=== Grow-Matic Backend Validation Script ===

1. Checking Env configurations...
✅ Success: Found 8 API keys in rotation pool.

2. Validating Precompute service...
✅ Success: Precompute parsed successfully.

3. Validating API Service caches...
✅ Success: User profile cached: admin_yogesh
✅ Success: Tenant dropdown options resolved: 426 options.
✅ Success: API proxying and fallback logic verified.

🎉 ALL MOCK SERVICE CHECKS COMPLETED SUCCESSFULLY!
```
