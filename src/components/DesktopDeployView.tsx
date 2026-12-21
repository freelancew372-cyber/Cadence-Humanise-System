import { useState } from 'react';
import { Monitor, Smartphone, Globe, Copy, Check, Terminal } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface DesktopDeployViewProps {
  onNotify: (msg: string) => void;
}

export function DesktopDeployView({ onNotify }: DesktopDeployViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = async (id: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onNotify(`Copied ${label}`);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('Select and copy manually');
    }
  };

  const electronCmd =
    'npm install -D electron electron-builder && npx electron-builder --win --config electron-builder.json';

  return (
    <div className="mx-auto max-w-[1040px] px-4 pt-5 pb-24 sm:px-6 md:pb-12 lg:px-8 lg:pt-7">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] sm:text-[28px] dark:text-white">
          Desktop App &amp; Vercel Deployment
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#6B7280] dark:text-[#94A3B8]">
          Run Cadence with its own desktop shortcut icon, phone home-screen icon, or deploy your private instance to Vercel.
        </p>
      </div>

      <div className="space-y-5">
        {/* Option 1: Instant Desktop & Mobile Install */}
        <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 dark:border-[#1E2430] dark:bg-[#141922]">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F1F5F9] pb-4 dark:border-[#1E2430]">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/50 dark:text-[#60A5FA]">
                <Monitor className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#111827] dark:text-white">
                  1. Instant Desktop Icon &amp; Mobile App (Fastest)
                </h2>
                <p className="mt-0.5 text-sm text-[#6B7280] dark:text-[#94A3B8]">
                  Installs Cadence as a standalone window with its own app icon on Windows, Mac, Android, or iPhone — no terminal needed.
                </p>
              </div>
            </div>
            <PWAInstallButton />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[#111827] dark:text-white">
                <Monitor className="h-3.5 w-3.5 text-[#6B7280]" />
                Windows / Mac (Chrome or Edge)
              </h3>
              <ol className="mt-2 space-y-1.5 text-sm text-[#4B5563] dark:text-[#CBD5E1]">
                <li>1. Open your Cadence URL in Chrome or Microsoft Edge.</li>
                <li>2. Click the <strong>Install</strong> icon inside the right side of the address bar (or the button above).</li>
                <li>3. Cadence opens in its own window and adds a <strong>Desktop shortcut icon</strong> and Start Menu entry.</li>
              </ol>
            </div>
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[#111827] dark:text-white">
                <Smartphone className="h-3.5 w-3.5 text-[#6B7280]" />
                iPhone &amp; Android
              </h3>
              <ol className="mt-2 space-y-1.5 text-sm text-[#4B5563] dark:text-[#CBD5E1]">
                <li><strong>Android (Chrome):</strong> Tap menu (⋮) → <strong>Install app</strong> / Add to Home screen.</li>
                <li><strong>iPhone (Safari):</strong> Tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.</li>
                <li>Works offline for reading history, stylometry analysis, and DOCX/PDF exports.</li>
              </ol>
            </div>
          </div>
        </section>

        {/* Option 2: Vercel Deployment */}
        <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 dark:border-[#1E2430] dark:bg-[#141922]">
          <div className="flex items-start gap-3 border-b border-[#F1F5F9] pb-4 dark:border-[#1E2430]">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#111827] dark:bg-[#1E2430] dark:text-white">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#111827] dark:text-white">
                2. Deploy Cadence to Vercel
              </h2>
              <p className="mt-0.5 text-sm text-[#6B7280] dark:text-[#94A3B8]">
                This project is pre-configured with <code className="font-mono-tabular text-xs">vercel.json</code> and serverless endpoints in <code className="font-mono-tabular text-xs">/api/*</code> (60s function timeout for long documents).
              </p>
            </div>
          </div>

          <ol className="mt-4 space-y-2.5 text-sm text-[#374151] dark:text-[#CBD5E1]">
            <li>1. Export or push this project to your GitHub account.</li>
            <li>2. Open <strong>vercel.com/new</strong> and import the repository.</li>
            <li>
              3. Under <strong>Environment Variables</strong>, add this key:
              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 font-mono-tabular text-xs dark:border-[#2A3242] dark:bg-[#0D1016]">
                <span className="truncate text-[#111827] dark:text-white">GEMINI_API_KEY</span>
                <button
                  type="button"
                  onClick={() => copyText('env', 'GEMINI_API_KEY', 'env variable name')}
                  className="inline-flex shrink-0 items-center gap-1 font-sans text-xs font-medium text-[#1D4ED8] cursor-pointer dark:text-[#60A5FA]"
                >
                  {copiedId === 'env' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === 'env' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </li>
            <li>4. Leave build settings at defaults and click <strong>Deploy</strong>. Your live HTTPS link will work on laptop and mobile immediately.</li>
          </ol>
        </section>

        {/* Option 3: Windows .exe Installer */}
        <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 dark:border-[#1E2430] dark:bg-[#141922]">
          <div className="flex items-start gap-3 border-b border-[#F1F5F9] pb-4 dark:border-[#1E2430]">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#111827] dark:bg-[#1E2430] dark:text-white">
              <Terminal className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#111827] dark:text-white">
                3. Build a Standalone Windows Installer (.exe)
              </h2>
              <p className="mt-0.5 text-sm text-[#6B7280] dark:text-[#94A3B8]">
                Includes ready-to-build <code className="font-mono-tabular text-xs">electron/main.cjs</code> and <code className="font-mono-tabular text-xs">electron-builder.json</code> that package Cadence into an NSIS installer with a Windows Desktop shortcut and Start Menu icon.
              </p>
            </div>
          </div>

          <ol className="mt-4 space-y-2.5 text-sm text-[#374151] dark:text-[#CBD5E1]">
            <li>1. First deploy to Vercel (step 2) so you have your live HTTPS URL.</li>
            <li>2. Open <code className="font-mono-tabular text-xs">electron/main.cjs</code> and replace <code className="font-mono-tabular text-xs">https://your-cadence-app.vercel.app</code> with your live Vercel URL.</li>
            <li>
              3. Run this command inside the project folder on your Windows laptop (with Node.js installed):
              <div className="mt-2 flex items-start justify-between gap-2 rounded-lg border border-[#E4E7EC] bg-[#0F172A] px-3.5 py-3 font-mono-tabular text-xs text-[#E2E8F0] dark:border-[#2A3242]">
                <code className="break-all">{electronCmd}</code>
                <button
                  type="button"
                  onClick={() => copyText('exe', electronCmd, 'build command')}
                  className="inline-flex shrink-0 items-center gap-1 font-sans text-xs font-medium text-[#93C5FD] cursor-pointer"
                >
                  {copiedId === 'exe' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === 'exe' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </li>
            <li>4. Open the generated <code className="font-mono-tabular text-xs">release/Cadence Setup 0.0.0.exe</code> file to install Cadence on Windows with a permanent Desktop icon.</li>
          </ol>

          <p className="mt-4 border-t border-[#F1F5F9] pt-3 text-xs text-[#6B7280] dark:border-[#1E2430] dark:text-[#94A3B8]">
            Why build the .exe locally? Web hosting environments run on Linux, so Electron generates signed/unsigned Windows NSIS installers cleanly on Windows or via GitHub Actions. For immediate desktop-icon use with zero setup, use Option 1 above in Chrome or Edge.
          </p>
        </section>
      </div>
    </div>
  );
}
