# F.U.B.A.R. — Formatted Uniquely to Beat Automated Recruiters

**F.U.B.A.R.** (*Formatted Uniquely to Beat Automated Recruiters*) is a **100% client-side** React + TypeScript + Vite + Tailwind CSS web application integrated directly with **Google Drive** and **Google Gemini (`gemini-3.5-flash-lite`)**. It requires **no backend server** and can be pushed directly to GitHub and deployed to **GitHub Pages**, **Cloudflare Pages**, or **Vercel**.

---

## Key Capabilities

- **Automatic Startup Access Check & Dynamic Model Discovery:** Verifies your Google OAuth Client ID, attempts silent Google Identity Services sign-in (`prompt: ''`), checks your OAuth token against `drive/v3/about?fields=user` and confirms `drive.file` + `drive.readonly` scopes, validates your Gemini API key via `GET /v1beta/models` (without running a live inference call, so temporary `503` demand spikes never block startup), and automatically reconnects to your existing Google Drive folders without creating duplicates.
- **Live Gemini Model Selector (Free & Paid Tiers):** Switch between any text-capable `generateContent` model enabled on your key (`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.8-flash`, `gemini-4-hydrogen`, `gemini-4-neon`, `gemini-3.1-pro-preview`, or a custom model ID) right from the Setup screen, main workspace header, or **F.U.B.A.R. Settings**. During CV and cover letter generation, `503`/`429`/`404` responses automatically retry once after 1.5s and fall back across available account models.
- **Structured Google Drive Vault:** Organises everything cleanly inside a customisable Root Folder (default `Job Applications`):
  - `Current CV` — Master CVs (`.pdf` sent natively to Gemini as `inlineData`, `.docx` extracted via `mammoth`, `.txt`, `.md`, Google Docs).
  - `Writing Examples` — Your past cover letters, emails, or articles so cover letters reflect your genuine human tone, cadence, and spelling locale (default UK English).
  - `Career Notes` — Houses your editable `Verified Career Notes` Google Doc, persisting confirmed timeline clarifications across future applications.
- **Strict Anti-Hallucination Fact & Gap Audit Gate:** Before writing a single word of your tailored CV, Gemini audits employment timeline gaps, missing essential/desirable qualifications, and ambiguous scope. You answer or click **"Skip / Leave off CV"**; confirmed answers append automatically to `Verified Career Notes`.
- **Editable Google Docs Export:** Creates `{job_title}-{date}-{job_source}` (e.g., `IT Manager-June 2026-Indeed`) inside your Root Folder and uploads `{job_title} - CV` and `{job_title} - Cover Letter` as editable Google Docs via Drive v3 multipart HTML upload, alongside an ATS Keyword & Honesty Report.

---

## Security & Free-Tier Compatibility

- **Zero hardcoded keys:** No API keys or OAuth client IDs are committed to the repository.
- **Browser-local storage:** Users can paste their own Google OAuth 2.0 Web Client ID and free Gemini API key directly in the Setup Wizard (stored in browser `localStorage`).
- **Free & paid Google accounts supported:** Works with personal Gmail accounts and defaults to free-tier-friendly `gemini-3.5-flash-lite`, while paid/billing-enabled API keys can select `gemini-3.8-flash`, `gemini-4-hydrogen`, or `Pro` models directly in the UI.

> **Note on Client-Side Keys:** Because this application is designed as a static site with no backend server, each user enters their own Gemini API key in their browser (`localStorage`). Never commit your personal `.env` file or hardcode a shared `VITE_GEMINI_API_KEY` into a public repository build.

---

## Step 1: Create a Free Google OAuth 2.0 Web Client ID

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create a free project (no billing account required).
2. Navigate to **APIs & Services → Library**, search for **Google Drive API**, and click **Enable**.
3. Open **Google Auth Platform → Audience** (or **OAuth consent screen**):
   - Select **External** user type.
   - Enter an app name (e.g., `F.U.B.A.R.`) and your email address.
   - Under **Test users**, add your own Google/Gmail email address (while in Testing mode, you do not need Google verification).
4. Open **Clients → Create Client → Web application**:
   - Under **Authorised JavaScript origins**, add every origin where you will run the app:
     - Local development: `http://localhost:3000`
     - GitHub Pages: `https://<your-username>.github.io`
     - Cloudflare Pages / Vercel: `https://<your-project>.pages.dev` or `https://<your-project>.vercel.app`
   - Leave **Authorised redirect URIs** blank (Google Identity Services token flow runs purely client-side via popup).
5. Copy the resulting **Client ID** (`*.apps.googleusercontent.com`).

---

## Step 2: Obtain a Free Google Gemini API Key

1. Visit [Google AI Studio API Keys](https://aistudio.google.com/apikey).
2. Click **Create API key** in a free-tier project.
3. Copy the key (`AIzaSy...`) and paste it into F.U.B.A.R.'s Setup Wizard (or Settings menu).

---

## Step 3: Run Locally

```bash
npm install
cp .env.example .env   # Optional: pre-fill VITE_GOOGLE_CLIENT_ID locally
npm run dev
```

Open `http://localhost:3000`.

---

## Step 4: Push to GitHub & Deploy as a Static Site

### Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit: F.U.B.A.R. — Formatted Uniquely to Beat Automated Recruiters"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### Deploy to Cloudflare Pages (Recommended)

1. Log in to [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages → Create → Pages → Connect to Git**.
2. Select your GitHub repository.
3. Configure build settings:
   - **Framework preset:** Vite
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. *(Optional)* Add `VITE_GOOGLE_CLIENT_ID` under **Settings → Environment variables**. Leave `VITE_GEMINI_API_KEY` empty so each user enters their own free key in the UI.
5. Add your `https://<project>.pages.dev` URL to **Authorised JavaScript origins** in Google Cloud Console.

### Deploy to GitHub Pages

1. If deploying to `https://<username>.github.io/<repo>/`, set `base: '/<repo>/'` in `vite.config.ts` (or use `base: './'`).
2. Add a `.github/workflows/deploy.yml` workflow that runs `npm ci && npm run build` and deploys the `dist/` folder using `actions/deploy-pages@v4`.
3. Add `https://<username>.github.io` (without the trailing repo path) to **Authorised JavaScript origins** in Google Cloud Console.

### Deploy to Vercel

1. Import your GitHub repository in [Vercel](https://vercel.com/).
2. Vercel auto-detects Vite (`npm run build`, output `dist`).
3. Add your `https://<project>.vercel.app` URL to **Authorised JavaScript origins** in Google Cloud Console.
