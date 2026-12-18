# MU BNCC Platoon — Cadet Profile Portal

Official Cadet Profile & Data Collection Portal for **Metropolitan University BNCC Platoon** (**7 BNCC Battalion · Mainamati Regiment**).

## Features

- **2-Step Guided Workflow:** Strict **Step 1 (Fill Details)** → **Step 2 (2-Page Official A4 Preview & Confirm/Submit)** flow with live completion tracking (`17` required fields) and inline Bengali/English validation.
- **Bilingual & Rank Support:** Dual-language (বাংলা & English) inputs for cadet and parent names, required BNCC Army Wing **Cadet Rank (`ক্যাডেটের পদবী`)** selector, and unified single-field inputs for Present Address, Parents' Workplace Address, and Special Skills.
- **High-Legibility Typography & Theme:** Uses `Noto Sans Bengali`, `Plus Jakarta Sans`, `Rajdhani`, and tabular `JetBrains Mono` for crisp digit readability across IDs, registration numbers, and phone numbers, with Light/Dark theme persistence.
- **2-Page A4 Preview & PDF Export:** Generates a print-ready 2-page A4 PDF (`Page 1`: Cadet Information Form with passport photo, `Page 2`: Birth Certificate / NID attachment) via `html2canvas` and `jsPDF`.
- **Google Apps Script Submission & Gated Admin Settings:** Submits structured cadet data and base64 PDF directly to the platoon's Apps Script webhook. Admin webhook configuration stays hidden behind `?admin=bncc2026` or `Ctrl+Shift+A` (`Cmd+Shift+A` on macOS).
- **Optional AI Document Auto-Fill:** When served with the Express backend (`server.ts`) and `GEMINI_API_KEY`, cadets can auto-extract names and address from an uploaded NID or Birth Certificate image via `/api/extract-document`.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **PDF & Image Processing:** `jspdf`, `html2canvas`, client-side canvas image compression
- **Backend (Optional / Full-Stack Dev):** Express, `@google/genai`
- **CI/CD:** GitHub Actions → GitHub Pages (`.github/workflows/deploy.yml`)

## Local Development

```bash
# Install dependencies
npm install

# Start development server (Express + Vite on http://localhost:3000)
npm run dev

# Type-check
npm run lint

# Run unit tests
npx tsx --test src/utils/validation.test.ts

# Build static production bundle (outputs to ./dist)
npm run build
```

## Environment Variables

Copy `.env.example` to `.env.local` for local full-stack development (`.env` and `.env.local` are ignored by Git):

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Enables `/api/extract-document` AI auto-fill in `server.ts` |
| `APP_URL` | Public URL used by the server runtime when hosted |

## GitHub Pages Deployment

This repository is preconfigured for automated deployment to GitHub Pages under `/mu-bncc-cadet-portal/`:

1. Push this repository to the `main` branch of a GitHub repository named `mu-bncc-cadet-portal` (if you use a different repository name, update `base` in `vite.config.ts` to match `/<repo-name>/`).
2. In GitHub, open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. Optionally add `GEMINI_API_KEY` / `VITE_GEMINI_API_KEY` under **Settings → Secrets and variables → Actions**.
4. Every push to `main` (or manual run via the **Actions** tab) triggers `.github/workflows/deploy.yml` to build `./dist` and publish the portal.

> **Note:** GitHub Pages hosts static client-side files only, so form entry, 2-page A4 PDF generation, and Google Apps Script submission work directly in the browser, while the server-side `/api/extract-document` endpoint requires running `server.ts` on a Node.js host.
