# F.U.B.A.R. — Formatted Uniquely to Beat Automated Recruiters

**Live App:** [https://fubar.made-a-thing.co.uk](https://fubar.made-a-thing.co.uk)

**F.U.B.A.R.** (*Formatted Uniquely to Beat Automated Recruiters*) is a **100% client-side** React + TypeScript + Vite + Tailwind CSS web application integrated directly with **Google Drive** and **Google Gemini (`gemini-3.5-flash-lite`)**. It requires **no backend server** and can be used immediately via the hosted web app or forked and deployed to **Cloudflare Pages**, **GitHub Pages**, or **Vercel**.

---

## Using the Hosted App (No Setup Required)

1. Open **[fubar.made-a-thing.co.uk](https://fubar.made-a-thing.co.uk)**.
2. Click **Sign in with Google** to connect your Google Drive (uses restricted `drive.file` access so F.U.B.A.R. can only see the folders and files it creates).
3. Obtain a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) (an illustrated 5-step guide is built into the Setup screen) and paste it into F.U.B.A.R.
4. Upload your master CV into `Current CV`, add writing samples into `Writing Examples`, and start tailoring applications.

---

## Key Capabilities

- **Automatic Startup Access Check & Dynamic Model Discovery:** Verifies your Google OAuth session, checks your token against `drive/v3/about?fields=user` and confirms `drive.file` scope, validates your Gemini API key via `GET /v1beta/models` (without running a live inference call, so temporary `503` demand spikes never block startup), and automatically reconnects to your existing Google Drive folders without creating duplicates.
- **Live Gemini Model Selector (Free & Paid Tiers):** Switch between any text-capable `generateContent` model enabled on your key (`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.8-flash`, `gemini-4-hydrogen`, `gemini-4-neon`, `gemini-3.1-pro-preview`, or a custom model ID) right from the Setup screen, main workspace header, or **F.U.B.A.R. Settings**. During CV and cover letter generation, `503`/`429`/`404` responses automatically retry once and fall back across available account models.
- **Structured Google Drive Vault:** Organises everything cleanly inside a customisable Root Folder (default `Job Applications`):
  - `Current CV` — Master CVs (`.pdf` sent natively to Gemini as `inlineData`, `.docx` extracted via `mammoth`, `.txt`, `.md`, Google Docs).
  - `Writing Examples` — Your past cover letters, emails, articles, or an AI-generated Writing & Voice Guide (includes a built-in prompt generator and quick-save tool) so cover letters reflect your genuine human tone, cadence, and spelling locale (default UK English).
  - `Career Notes` — Houses your editable `Verified Career Notes` Google Doc, persisting confirmed timeline clarifications across future applications.
- **Target Role & Job URL Capture:** Enter the job title, date, source (auto-detected when pasting a job link), optional job posting URL, and job description—with a live progress tracker showing every audit and generation stage.
- **Strict Anti-Hallucination Fact & Gap Audit Gate:** Before writing a single word of your tailored CV, Gemini audits employment timeline gaps, missing essential/desirable qualifications, and ambiguous scope. You answer or click **"Skip / Leave off CV"**; confirmed answers append automatically to `Verified Career Notes`.
- **Editable Google Docs Export:** Creates `{job_title}-{date}-{job_source}` (e.g., `IT Manager-June 2026-Indeed`) inside your Root Folder and saves `{job_title} - CV` and `{job_title} - Cover Letter` as editable Google Docs via Drive v3 multipart HTML upload, alongside an ATS Keyword & Honesty Report and saved job URL reference.

---

## Security, Privacy & Free-Tier Compatibility

- **Zero backend servers:** All document parsing, Gemini API requests, and Google Drive uploads run directly in your browser.
- **Restricted `drive.file` permissions:** F.U.B.A.R. only requests `https://www.googleapis.com/auth/drive.file`, meaning it can only access folders and files created or uploaded through the app—never your unrelated personal Drive files.
- **Zero hardcoded API keys:** No Gemini API keys are committed to the repository. Each user enters their own free Gemini API key in the UI (stored locally in browser `localStorage`).
- **Free & paid Google accounts supported:** Works with personal Gmail accounts and defaults to free-tier-friendly `gemini-3.5-flash-lite`, while paid/billing-enabled API keys can select `gemini-3.8-flash`, `gemini-4-hydrogen`, or `Pro` models directly in the UI.

> **Note on Client-Side Keys:** Because this application is a static site with no backend server, never commit a `.env` file or hardcode a personal `VITE_GEMINI_API_KEY` into a public repository build.

---

## Self-Hosting & Local Development Guide

If you fork this repository to host your own instance, follow the steps below to configure your own Google OAuth Client ID and static deployment.

### Step 1: Create a Free Google OAuth 2.0 Web Client ID

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create a free project (no billing account required).
2. Navigate to **APIs & Services → Library**, search for **Google Drive API**, and click **Enable**.
3. Open **Google Auth Platform → Audience** (or **OAuth consent screen**):
   - Select **External** user type.
   - Enter an app name (e.g., `F.U.B.A.R.`) and your email address.
   - Add the non-sensitive scope `https://www.googleapis.com/auth/drive.file`.
   - Under **Publishing status**, click **Publish App** if you want anyone with a Google account to sign in (or stay in **Testing** and list specific test users).
4. Open **Clients → Create Client → Web application**:
   - Under **Authorised JavaScript origins**, add every origin where you will run the app (without trailing slashes):
     - Local development: `http://localhost:3000`
     - Custom domain: `https://<your-domain>`
     - GitHub Pages: `https://<your-username>.github.io`
     - Cloudflare Pages / Vercel: `https://<your-project>.pages.dev` or `https://<your-project>.vercel.app`
   - Leave **Authorised redirect URIs** blank (Google Identity Services token flow runs purely client-side via popup).
5. Copy the resulting **Client ID** (`*.apps.googleusercontent.com`).

### Step 2: Obtain a Free Google Gemini API Key

1. Visit [Google AI Studio API Keys](https://aistudio.google.com/apikey).
2. Click **Create API key** in a free-tier project.
3. Copy the key (`AIzaSy...`) and paste it into F.U.B.A.R.'s Setup screen (or Settings menu).

### Step 3: Run Locally

```bash
npm install
cp .env.example .env   # Optional: set VITE_GOOGLE_CLIENT_ID locally
npm run dev
