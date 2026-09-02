# ✏️ Letter Studio App (DSD Application)

> **Letter Studio** with Authentication, Background Cloud Auto-Save, Multi-Device Session Recovery, AI Assistant, and PDF Export.
> Built to run seamlessly locally and deploy with 1-click on **Vercel** or **Netlify**.

---

## 🌟 Key Features

- **🔐 Basic Authentication (Sign In & Sign Up)**:
  - Secure JWT authentication with `bcryptjs` password encryption.
  - Personal private drafts for each user.
  - Profile pill in toolbar with instant logout.

- **☁️ Cloud Draft Auto-Save (Work from Anywhere)**:
  - Automatically saves your letter in the background as you type (debounced at 1.2 seconds).
  - Preserves letter body, headers, dates, recipient details, quick-fill fields, and placed/resized signatures.
  - Live toolbar status pill: `☁️ Cloud Synced`, `🔄 Saving...`, or `⚠️ Offline (Saved locally)`.
  - Immediate flush on tab close/unload via `keepalive` fetch.

- **🔄 Seamless Multi-Device Session Resume**:
  - If you leave a letter half-done on your office computer, opening the app on your phone or home laptop automatically loads your active draft!
  - Gentle top banner alerts you when a previous session is resumed.

- **📑 "My Drafts" Manager**:
  - View all saved letters with relative timestamps ("Just now", "10m ago", "Yesterday").
  - Open, switch between, duplicate, or delete drafts.
  - "➕ New Letter" button to start a fresh document anytime without losing existing drafts.

- **🪄 Hindi Auto-Format & Presets**:
  - Smart automatic structuring for official letters: "सेवा मे", "विषय", "महाशय", "अतः श्रीमान से निवेदन...".
  - One-click presets: General Application, Notice / Circular, Declaration / Undertaking, Clean Paragraphs.

- **✨ Gemini AI Letter Assistant**:
  - Generate body paragraphs, instruct revisions, enhance Hindi grammar, and structure notes into formal letters.

- **🖋️ Multi-Mode Signatures**:
  - Draw with mouse/touch, type with cursive font, upload custom signature, or use the pre-saved सूरज प्रताप सिंह signature card.
  - Draggable, resizable, and deletable on the canvas.

- **📥 Exact A4 PDF Download**:
  - High-resolution, pixel-perfect 210mm × 297mm A4 export.

---

## 🚀 Quick Start (Local Development)

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Development Server
```bash
npm run dev
# or
npm start
```

### 3. Open in Browser
- **Desktop**: Open `http://localhost:3000`
- **Mobile on Same Wi-Fi**: Open `http://<your-computer-ip>:3000` (e.g. `http://192.168.1.15:3000`)

*Note: For local development, Letter Studio automatically saves to `./data/local_db.json` with zero database configuration required!*

---

## 🌐 Deploying to Vercel (Recommended)

Vercel is a serverless platform with global edge CDN.

### Step 1: Push code to GitHub
```bash
git add .
git commit -m "Add authentication, auto-save drafts, and Vercel support"
git push origin main
```

### Step 2: Import Project on Vercel
1. Go to [vercel.com](https://vercel.com) and click **"Add New Project"**.
2. Select your `DSDAPPLICATION-APP` repository.
3. Keep default settings (`vercel.json` will automatically configure routing).

### Step 3: Add Environment Variables
In the Vercel project settings, go to **Settings > Environment Variables** and add:
- `JWT_SECRET`: Any random strong key (e.g. `dsd_letter_studio_secret_2026_xyz`)

#### Cloud Database Persistence for Vercel:
Because Vercel serverless functions have ephemeral file storage, connect a free serverless database so your drafts persist across all devices:
- **Turso (Serverless SQLite over HTTP - Free 9GB)**:
  1. Create a free database at [turso.tech](https://turso.tech).
  2. Add variables:
     - `TURSO_DATABASE_URL`: `libsql://your-db-name.turso.io`
     - `TURSO_AUTH_TOKEN`: `your_turso_token`

*Turso uses standard HTTP requests with zero native C++ compilation, making it lightning-fast and 100% reliable on Vercel.*

### Step 4: Click Deploy!
Your app will be live at `https://your-project.vercel.app` accessible from any smartphone, tablet, or computer worldwide!

---

## 🌍 Deploying to Netlify

1. Go to [netlify.com](https://netlify.com) and click **"Add new site" > "Import an existing project"**.
2. Connect your GitHub repository.
3. Netlify automatically reads `netlify.toml` for functions and publish directory (`public`).
4. In **Site Configuration > Environment Variables**, add:
   - `JWT_SECRET`
   - `TURSO_DATABASE_URL` (optional for persistent cloud DB)
   - `TURSO_AUTH_TOKEN` (optional)
5. Click **Deploy Site**.

---

## 📂 Project Architecture

```
DSDAPPLICATION-APP/
├── api/
│   └── index.js              # Serverless entry point for Vercel & Netlify
├── server.js                 # Local development server (port 3000)
├── app.js                    # Express app configuration & middleware
├── vercel.json               # Vercel serverless rewrite rules
├── netlify.toml              # Netlify build & redirects configuration
├── package.json              # Express, JWT, bcryptjs, cors
├── .env.example              # Environment variables template
├── db/
│   └── index.js              # Dual-engine DB (Local JSON file / Turso Cloud SQLite)
├── middleware/
│   └── auth.js               # JWT verification middleware
├── routes/
│   ├── auth.js               # POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
│   └── drafts.js             # GET /api/drafts, GET /api/drafts/active, PUT /api/drafts/:id
└── public/
    ├── index.html            # Main UI with Auth Modal, Sync Pill, Drafts Manager
    └── Suraj-sign.png        # Default signature asset
```

---

## 🧪 Testing the API

Run the automated integration test suite:
```bash
node test_api.js
```
This tests:
- Server health check
- User registration
- User login & password hashing
- JWT validation
- Auto-save draft creation & updates
- Active draft resume
- Draft listing and deletion
