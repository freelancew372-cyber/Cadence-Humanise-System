# Deploying Cadence to Vercel & Windows Desktop (.exe)

## 1. Deploy to Vercel (Free Hosting + Fast API Routes)
1. Push this project folder to a GitHub repository.
2. Go to [vercel.com/new](https://vercel.com/new) and import that repository.
3. In **Environment Variables**, add:
   - `GEMINI_API_KEY` = your Gemini API key
4. Leave the build settings at defaults (`vercel.json` is already configured with `npm run build`, `dist`, and 60s API routes in `/api/*`).
5. Click **Deploy**. You will get a live HTTPS link (for example `https://cadence-app.vercel.app`) that works on both laptop and mobile.

## 2. Instant Desktop App with Desktop Icon (Fastest — 10 seconds)
No command line required once your Vercel link is open:
- **Windows / Mac (Chrome or Edge):** Open your Cadence URL → click the **Install** icon in the address bar (or the **Install App** button inside Cadence). It installs a standalone desktop window with a **Desktop icon** and Start Menu entry.
- **Android (Chrome):** Open your URL → tap **Install App** or menu (`⋮`) → **Add to Home screen**.
- **iPhone / iPad (Safari):** Open your URL → tap **Share** → **Add to Home Screen**.

## 3. Build a Standalone Windows Installer (`.exe`)
This repository includes `electron/main.cjs` and `electron-builder.json` to package Cadence into a real Windows NSIS installer (`release/Cadence Setup 0.0.0.exe`) with a Desktop shortcut and Start Menu icon:

1. Open `electron/main.cjs` and replace `https://your-cadence-app.vercel.app` with your live Vercel URL.
2. On a Windows laptop with Node.js installed, run:
   ```bash
   npm install -D electron electron-builder
   npx electron-builder --win --config electron-builder.json
   ```
3. Run the generated `release/Cadence Setup 0.0.0.exe` to install Cadence with a desktop icon.
