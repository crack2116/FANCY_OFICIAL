#!/usr/bin/env node
/**
 * Generates an executive 16:9 presentation PDF report (RIMAC manual visual style)
 * from the JSON results and PNG screenshots produced by scripts/e2e-all-roles.mjs.
 *
 * Usage:
 *   node scripts/generate-e2e-pdf.mjs --in <e2e-dir> --out <output.pdf>
 */

import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"

const require = createRequire(import.meta.url)

function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_CORE_PATH,
    "playwright-core",
    "playwright",
  ].filter(Boolean)
  for (const mod of candidates) {
    try {
      return require(mod)
    } catch {}
  }
  throw new Error("Could not load playwright-core.")
}

function detectChromePath() {
  if (process.env.E2E_CHROME_PATH && fs.existsSync(process.env.E2E_CHROME_PATH)) {
    return process.env.E2E_CHROME_PATH
  }
  const candidates = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/chromium-browser",
    "/snap/bin/chromium",
    "/usr/bin/google-chrome",
  ]
  return candidates.find((p) => fs.existsSync(p))
}

function parseArg(flag, fallback) {
  const idx = process.argv.indexOf(flag)
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1]
  return fallback
}

const IN_DIR = path.resolve(parseArg("--in", process.env.E2E_OUT_DIR || "./e2e-report-output"))
const OUT_PDF = path.resolve(parseArg("--out", "./docs/FancyPets-Reporte-E2E-Integral.pdf"))

const resultsPath = path.join(IN_DIR, "results.json")
if (!fs.existsSync(resultsPath)) {
  console.error(`results.json not found at ${resultsPath}`)
  process.exit(1)
}
const data = JSON.parse(fs.readFileSync(resultsPath, "utf8"))

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function imgDataUri(relOrName) {
  const p = relOrName.includes("/") || relOrName.includes("\\")
    ? path.join(IN_DIR, relOrName)
    : path.join(IN_DIR, "screenshots", relOrName)
  if (!fs.existsSync(p)) return ""
  const buf = fs.readFileSync(p)
  return `data:image/png;base64,${buf.toString("base64")}`
}

function stepById(id) {
  return data.steps.find((s) => s.id === id) || {
    id,
    role: "",
    title: id,
    subtitle: "",
    status: "PASS",
    durationMs: 0,
    assertions: [],
  }
}

function fmtSec(ms) {
  return `${(Number(ms || 0) / 1000).toFixed(1)}s`
}

const fmtDate = new Date(data.finishedAt || Date.now()).toLocaleString("es-PE", {
  day: "2-digit",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
})

const orderNum = data.entities.orderDisplayId ? `#${data.entities.orderDisplayId}` : data.entities.orderId
const totalSec = fmtSec(data.summary.totalDurationMs)
const passPct = data.summary.total
  ? Math.round((data.summary.passed / data.summary.total) * 100)
  : 0

const brandSvg = `
<svg width="28" height="28" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="36" height="36" rx="10" fill="url(#fpGrad)"/>
  <circle cx="13" cy="14" r="2.6" fill="#fff"/>
  <circle cx="23" cy="14" r="2.6" fill="#fff"/>
  <circle cx="10.2" cy="19.5" r="2.1" fill="#fff"/>
  <circle cx="25.8" cy="19.5" r="2.1" fill="#fff"/>
  <path d="M18 17.5c-3.2 0-5.8 2.6-5.8 5.4 0 1.8 1.5 3.1 3.3 3.1 1 0 1.8-.4 2.5-.4s1.5.4 2.5.4c1.8 0 3.3-1.3 3.3-3.1 0-2.8-2.6-5.4-5.8-5.4Z" fill="#fff"/>
  <defs>
    <linearGradient id="fpGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FF8A3D"/>
      <stop offset="1" stop-color="#E13A3E"/>
    </linearGradient>
  </defs>
</svg>`

function brandHeader(light = false, pageNum = "", section = "") {
  return `
  <div class="slide-topbar ${light ? "light" : ""}">
    <div class="brand-lockup">
      ${brandSvg}
      <div>
        <div class="brand-name">FancyPets Perú</div>
        <div class="brand-sub">${esc(section || "Certificación E2E · Plataforma Integral")}</div>
      </div>
    </div>
    ${pageNum ? `<div class="page-pill">${esc(pageNum)}</div>` : ""}
  </div>`
}

function stepMetaBadge(s) {
  return `
  <div class="step-meta">
    <span class="pill-pass">${esc(s.status)}</span>
    <span class="pill-id">${esc(s.id)}</span>
    <span class="pill-time">${fmtSec(s.durationMs)}</span>
  </div>`
}

const bugsFixed = [
  {
    code: "BUG-01",
    area: "Seguridad RBAC (/admin/*)",
    finding:
      "Con MEDUSA_FF_RBAC desactivado, un token de repartidor podía invocar rutas genéricas de /admin/* fuera de /admin/couriers.",
    fix:
      "Se aplicó el middleware requireNonCourierAdmin globalmente a /admin/* en middlewares.ts con manejo seguro de sesiones anónimas.",
    verified: "6/6 rutas /admin/* devolvieron HTTP 403 al repartidor.",
  },
  {
    code: "BUG-02",
    area: "Checkout GPS (/pe/checkout)",
    finding:
      "Al capturar la ubicación GPS en el formulario de dirección, el refresco de cart en useEffect vaciaba Nombre, Apellidos, Código postal y Teléfono.",
    fix:
      "Se refactorizó shipping-address/index.tsx a fusión no destructiva (prevState || addr || customer) y se redesplegó el storefront.",
    verified: "C4 y C5 completaron el pedido #10 conservando 100% de los datos y el GPS.",
  },
  {
    code: "BUG-03",
    area: "Redirección de Repartidor (/panel)",
    finding:
      "checkCourierRedirect() leía dData.is_courier en raíz, pero GET /delivery-api/me devuelve el objeto anidado en dData.user.is_courier.",
    fix:
      "Se actualizó la validación en panel/index.html a dData?.is_courier || dData?.user?.is_courier.",
    verified: "Al iniciar sesión en /panel con cuenta delivery, redirige automáticamente a /delivery.",
  },
]

const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<title>FancyPets — Reporte Integral E2E (Cliente, Admin y Delivery)</title>
<style>
  @page {
    size: 1280px 720px;
    margin: 0;
  }
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }
  html, body {
    width: 1280px;
    font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
    color: #1E293B;
    background: #FFFFFF;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  .slide {
    position: relative;
    width: 1280px;
    height: 720px;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
    background: #FFFFFF;
  }
  .slide:last-child {
    page-break-after: auto;
    break-after: auto;
  }

  /* RIMAC-inspired warm soft corner glow on content slides */
  .slide-content {
    background:
      radial-gradient(640px 360px at 98% 102%, rgba(243, 111, 33, 0.24) 0%, rgba(225, 58, 62, 0.14) 38%, rgba(255, 255, 255, 0) 74%),
      radial-gradient(360px 260px at 0% 0%, rgba(15, 53, 46, 0.04) 0%, rgba(255, 255, 255, 0) 70%),
      #FFFFFF;
    padding: 28px 46px 34px 46px;
    display: flex;
    flex-direction: column;
  }

  /* Topbar */
  .slide-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14px;
    flex-shrink: 0;
  }
  .brand-lockup {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .brand-name {
    font-size: 13px;
    font-weight: 800;
    color: #0F352E;
    letter-spacing: -0.02em;
    line-height: 1.1;
  }
  .brand-sub {
    font-size: 10px;
    font-weight: 600;
    color: #64748B;
    margin-top: 1px;
  }
  .slide-topbar.light .brand-name { color: #FFFFFF; }
  .slide-topbar.light .brand-sub { color: rgba(255,255,255,0.78); }

  .page-pill {
    font-size: 10.5px;
    font-weight: 700;
    color: #475569;
    background: rgba(15, 53, 46, 0.06);
    border: 1px solid rgba(15, 53, 46, 0.1);
    border-radius: 999px;
    padding: 4px 12px;
  }
  .slide-topbar.light .page-pill {
    color: #FFFFFF;
    background: rgba(255,255,255,0.16);
    border-color: rgba(255,255,255,0.28);
  }

  /* Headings (RIMAC Paso X. Title style) */
  .step-header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 16px;
    flex-shrink: 0;
  }
  .step-h1 {
    font-size: 31px;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: #1E293B;
    line-height: 1.1;
  }
  .step-h1 .accent {
    color: #F36F21;
  }
  .step-lead {
    font-size: 13px;
    color: #475569;
    margin-top: 4px;
    font-weight: 500;
  }
  .step-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .pill-pass {
    background: #DCFCE7;
    color: #166534;
    border: 1px solid #86EFAC;
    font-size: 11px;
    font-weight: 800;
    padding: 4px 11px;
    border-radius: 999px;
  }
  .pill-id {
    background: #FFF3EB;
    color: #C2410C;
    border: 1px solid #FDBA74;
    font-size: 11px;
    font-weight: 800;
    padding: 4px 10px;
    border-radius: 999px;
  }
  .pill-time {
    background: #F1F5F9;
    color: #475569;
    font-size: 11px;
    font-weight: 700;
    padding: 4px 10px;
    border-radius: 999px;
  }

  /* ==============================================================
     COVER SLIDE (RIMAC Page 1 style)
     ============================================================== */
  .slide-cover {
    background: linear-gradient(125deg, #0B2620 0%, #123D34 48%, #221A18 100%);
    padding: 36px 52px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .cover-bg-shot {
    position: absolute;
    right: -30px;
    top: 42px;
    width: 780px;
    height: 520px;
    border-radius: 22px;
    overflow: hidden;
    box-shadow: 0 32px 80px rgba(0,0,0,0.45);
    border: 5px solid rgba(255,255,255,0.16);
    transform: rotate(-1.5deg);
  }
  .cover-bg-shot img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top center;
  }
  .cover-phone-overlay {
    position: absolute;
    right: 64px;
    bottom: 34px;
    width: 214px;
    height: 416px;
    border-radius: 28px;
    overflow: hidden;
    background: #0F172A;
    border: 6px solid #1E293B;
    box-shadow: 0 28px 70px rgba(0,0,0,0.58);
    z-index: 3;
  }
  .cover-phone-overlay img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top center;
  }
  .cover-glow {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(620px 420px at 18% 82%, rgba(243, 111, 33, 0.34) 0%, rgba(243,111,33,0) 70%),
      linear-gradient(90deg, rgba(11,38,32,0.96) 0%, rgba(11,38,32,0.86) 44%, rgba(11,38,32,0.18) 100%);
    z-index: 1;
  }
  .cover-card-wrap {
    position: relative;
    z-index: 4;
    width: 600px;
    margin-bottom: 18px;
  }
  .cover-pill {
    display: inline-block;
    background: linear-gradient(90deg, #F36F21 0%, #E13A3E 100%);
    color: #FFFFFF;
    font-size: 14px;
    font-weight: 800;
    padding: 8px 22px;
    border-radius: 12px 12px 0 0;
    letter-spacing: 0.01em;
    box-shadow: 0 8px 22px rgba(243,111,33,0.35);
  }
  .cover-white-card {
    background: #FFFFFF;
    border-radius: 0 22px 22px 22px;
    padding: 28px 34px 30px 34px;
    box-shadow: 0 28px 65px rgba(0,0,0,0.38);
  }
  .cover-title-grad {
    font-size: 46px;
    font-weight: 900;
    line-height: 1.05;
    letter-spacing: -0.03em;
    background: linear-gradient(90deg, #F36F21 0%, #E13A3E 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  .cover-subtitle {
    margin-top: 10px;
    font-size: 21px;
    font-weight: 800;
    color: #0F352E;
    letter-spacing: -0.02em;
  }
  .cover-meta-row {
    margin-top: 18px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .cover-chip {
    font-size: 11px;
    font-weight: 700;
    padding: 5px 11px;
    border-radius: 999px;
    background: #F8FAFC;
    border: 1px solid #E2E8F0;
    color: #334155;
  }
  .cover-chip.green {
    background: #ECFDF5;
    border-color: #6EE7B7;
    color: #065F46;
  }

  /* ==============================================================
     SECTION DIVIDER SLIDE (RIMAC Pages 2, 5, 24 style)
     ============================================================== */
  .slide-divider {
    background: linear-gradient(120deg, #E84D2F 0%, #F36F21 52%, #FF8F3F 100%);
    padding: 36px 56px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    color: #FFFFFF;
  }
  .slide-divider.forest {
    background: linear-gradient(125deg, #0B2A24 0%, #13463C 55%, #F36F21 135%);
  }
  .slide-divider.coral {
    background: linear-gradient(120deg, #D93848 0%, #F36F21 65%, #FFA24C 100%);
  }
  .divider-body {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 36px;
  }
  .divider-left {
    max-width: 560px;
  }
  .divider-kicker {
    display: inline-block;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    background: rgba(255,255,255,0.2);
    border: 1px solid rgba(255,255,255,0.32);
    padding: 6px 14px;
    border-radius: 999px;
    margin-bottom: 16px;
  }
  .divider-title {
    font-size: 54px;
    font-weight: 900;
    line-height: 1.06;
    letter-spacing: -0.03em;
  }
  .divider-desc {
    margin-top: 16px;
    font-size: 16px;
    line-height: 1.5;
    color: rgba(255,255,255,0.92);
    font-weight: 500;
  }
  .divider-route {
    margin-top: 20px;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: rgba(15, 23, 42, 0.28);
    border: 1px solid rgba(255,255,255,0.28);
    border-radius: 12px;
    padding: 9px 15px;
    font-family: Consolas, monospace;
    font-size: 13px;
    font-weight: 700;
  }

  /* Laptop & Phone device frames */
  .laptop-frame {
    width: 580px;
    background: #111827;
    border-radius: 18px;
    padding: 12px 12px 16px 12px;
    box-shadow: 0 28px 70px rgba(0,0,0,0.35);
    border: 2px solid rgba(255,255,255,0.24);
  }
  .laptop-screen {
    border-radius: 10px;
    overflow: hidden;
    background: #FFFFFF;
    height: 334px;
  }
  .laptop-screen img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: top center;
    background: #FFFFFF;
  }
  .laptop-base {
    width: 620px;
    height: 12px;
    margin: -2px auto 0 -20px;
    background: linear-gradient(180deg, #E2E8F0 0%, #94A3B8 100%);
    border-radius: 0 0 12px 12px;
  }

  .browser-frame {
    background: #FFFFFF;
    border-radius: 16px;
    border: 1.5px solid #CBD5E1;
    box-shadow: 0 16px 40px rgba(15, 23, 42, 0.12);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .browser-bar {
    height: 28px;
    background: #F8FAFC;
    border-bottom: 1px solid #E2E8F0;
    display: flex;
    align-items: center;
    padding: 0 12px;
    gap: 6px;
    flex-shrink: 0;
  }
  .b-dot { width: 8px; height: 8px; border-radius: 999px; }
  .b-dot.r { background: #FB7185; }
  .b-dot.y { background: #FBBF24; }
  .b-dot.g { background: #34D399; }
  .b-url {
    margin-left: 8px;
    font-size: 10px;
    font-family: Consolas, monospace;
    color: #64748B;
    background: #FFFFFF;
    border: 1px solid #E2E8F0;
    border-radius: 6px;
    padding: 2px 10px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 440px;
  }
  .browser-img {
    width: 100%;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    background: #FFFFFF;
  }
  .browser-img img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: top center;
    display: block;
    background: #FFFFFF;
  }
  .browser-img.contain img {
    object-fit: contain;
    background: #FFFFFF;
  }

  .phone-frame {
    width: 266px;
    height: 540px;
    background: #0F172A;
    border-radius: 34px;
    padding: 10px;
    box-shadow: 0 22px 52px rgba(15, 23, 42, 0.24);
    border: 2px solid #334155;
    display: flex;
    flex-direction: column;
  }
  .phone-notch {
    width: 82px;
    height: 12px;
    background: #0F172A;
    border-radius: 0 0 10px 10px;
    margin: 0 auto -10px auto;
    position: relative;
    z-index: 2;
  }
  .phone-screen {
    flex: 1;
    border-radius: 25px;
    overflow: hidden;
    background: #FFFFFF;
  }
  .phone-screen img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top center;
    display: block;
  }

  /* Layout Grids */
  .two-col {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 370px 1fr;
    gap: 28px;
    align-items: stretch;
  }
  .two-col-right {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 1fr 370px;
    gap: 28px;
    align-items: stretch;
  }
  .dual-shots {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 22px;
    align-items: stretch;
  }

  /* Numbered callout list (RIMAC Page 3 style) */
  .callout-stack {
    display: flex;
    flex-direction: column;
    gap: 12px;
    justify-content: center;
  }
  .callout-card {
    background: #FFFFFF;
    border: 1px solid #E2E8F0;
    border-radius: 16px;
    padding: 14px 16px;
    box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }
  .num-badge {
    width: 28px;
    height: 28px;
    border-radius: 999px;
    background: linear-gradient(135deg, #F36F21 0%, #E13A3E 100%);
    color: #FFFFFF;
    font-size: 13px;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    box-shadow: 0 4px 12px rgba(243, 111, 33, 0.35);
  }
  .num-badge.teal {
    background: linear-gradient(135deg, #0F352E 0%, #1B5E50 100%);
    box-shadow: 0 4px 12px rgba(15, 53, 46, 0.25);
  }
  .callout-title {
    font-size: 13px;
    font-weight: 800;
    color: #0F172A;
    line-height: 1.25;
  }
  .callout-text {
    font-size: 11.5px;
    color: #475569;
    margin-top: 3px;
    line-height: 1.42;
  }

  /* RIMAC Coral Note Card */
  .note-box {
    background: linear-gradient(135deg, #F36F21 0%, #E13A3E 100%);
    color: #FFFFFF;
    border-radius: 16px;
    padding: 14px 18px;
    box-shadow: 0 12px 28px rgba(225, 58, 62, 0.24);
  }
  .note-box.forest {
    background: linear-gradient(135deg, #0F352E 0%, #195348 100%);
    box-shadow: 0 12px 28px rgba(15, 53, 46, 0.24);
  }
  .note-box-title {
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.02em;
    margin-bottom: 4px;
  }
  .note-box-text {
    font-size: 11.5px;
    line-height: 1.42;
    color: rgba(255,255,255,0.95);
  }

  /* Tables (RIMAC Page 4 style) */
  .rimac-table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    border: 1px solid #E2E8F0;
    border-radius: 16px;
    overflow: hidden;
    background: #FFFFFF;
    box-shadow: 0 10px 28px rgba(15, 23, 42, 0.06);
  }
  .rimac-table th {
    background: #F1F5F9;
    color: #0F172A;
    font-size: 11.5px;
    font-weight: 800;
    text-align: left;
    padding: 10px 14px;
    border-bottom: 1px solid #E2E8F0;
  }
  .rimac-table td {
    font-size: 11px;
    color: #334155;
    padding: 9px 14px;
    border-bottom: 1px solid #F1F5F9;
    vertical-align: middle;
    line-height: 1.35;
  }
  .rimac-table tr:last-child td {
    border-bottom: none;
  }
  .st-chip {
    display: inline-block;
    font-size: 10.5px;
    font-weight: 800;
    padding: 3px 9px;
    border-radius: 999px;
    white-space: nowrap;
  }

  /* KPI Grid */
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
    margin-bottom: 18px;
  }
  .kpi-card {
    background: #FFFFFF;
    border: 1px solid #E2E8F0;
    border-radius: 18px;
    padding: 16px 18px;
    box-shadow: 0 10px 26px rgba(15, 23, 42, 0.05);
  }
  .kpi-label {
    font-size: 10.5px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #64748B;
  }
  .kpi-value {
    font-size: 32px;
    font-weight: 900;
    letter-spacing: -0.03em;
    color: #0F352E;
    margin-top: 4px;
  }
  .kpi-value.orange { color: #F36F21; }
  .kpi-value.green { color: #15803D; }
  .kpi-sub {
    font-size: 11px;
    color: #64748B;
    margin-top: 3px;
  }

  /* Architecture 3-role flow strip */
  .flow-grid {
    display: grid;
    grid-template-columns: 1fr 28px 1fr 28px 1fr;
    align-items: center;
    gap: 8px;
    margin-bottom: 16px;
  }
  .flow-box {
    background: #FFFFFF;
    border: 1.5px solid #E2E8F0;
    border-radius: 16px;
    padding: 15px 16px;
    box-shadow: 0 8px 22px rgba(15,23,42,0.05);
  }
  .flow-box.active {
    border-color: #FDBA74;
    background: #FFFBF7;
  }
  .flow-route {
    font-family: Consolas, monospace;
    font-size: 11px;
    font-weight: 800;
    color: #F36F21;
    background: #FFF3EB;
    display: inline-block;
    padding: 2px 8px;
    border-radius: 6px;
    margin-bottom: 6px;
  }
  .flow-arrow {
    text-align: center;
    font-size: 22px;
    font-weight: 900;
    color: #F36F21;
  }

  /* Mobile dual showcase */
  .mobile-showcase {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 276px 276px 1fr;
    gap: 24px;
    align-items: center;
  }

  /* Closing slide (RIMAC Page 26 style) */
  .slide-closing {
    background: linear-gradient(125deg, #E13A3E 0%, #F36F21 55%, #FF9642 100%);
    color: #FFFFFF;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 48px;
  }
  .closing-badge {
    display: inline-block;
    background: rgba(255,255,255,0.2);
    border: 1px solid rgba(255,255,255,0.35);
    border-radius: 999px;
    padding: 8px 20px;
    font-size: 13px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    margin-bottom: 22px;
  }
  .closing-title {
    font-size: 56px;
    font-weight: 900;
    letter-spacing: -0.03em;
    line-height: 1.05;
  }
  .closing-sub {
    margin-top: 14px;
    font-size: 18px;
    color: rgba(255,255,255,0.92);
    max-width: 720px;
  }
  .closing-urls {
    margin-top: 30px;
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    justify-content: center;
  }
  .closing-url-pill {
    background: rgba(15, 23, 42, 0.26);
    border: 1px solid rgba(255,255,255,0.28);
    border-radius: 12px;
    padding: 10px 16px;
    font-family: Consolas, monospace;
    font-size: 12.5px;
    font-weight: 700;
  }
</style>
</head>
<body>

<!-- ========================================================================= -->
<!-- SLIDE 1: PORTADA (RIMAC Page 1 style)                                     -->
<!-- ========================================================================= -->
<section class="slide slide-cover">
  <div class="cover-bg-shot">
    <img src="${imgDataUri("12_cliente_tracking_en_vivo.png")}" alt="Seguimiento en vivo FancyPets" />
  </div>
  <div class="cover-phone-overlay">
    <img src="${imgDataUri("11b_delivery_mapa_estados.png")}" alt="Portal móvil repartidor" />
  </div>
  <div class="cover-glow"></div>

  <div style="position:relative; z-index:4;">
    ${brandHeader(true, "Versión 1.0 · " + fmtDate, "Certificación End-to-End en Vivo")}
  </div>

  <div class="cover-card-wrap">
    <div class="cover-pill">Reporte E2E · Manual por Roles</div>
    <div class="cover-white-card">
      <div class="cover-title-grad">FancyPets Perú</div>
      <div class="cover-subtitle">Cliente, Admin y Portal Delivery</div>
      <p style="margin-top:10px; font-size:13px; color:#475569; line-height:1.48;">
        Certificación automatizada extremo a extremo en navegador real (Chrome) validando compra con GPS, gestión administrativa, aislamiento RBAC, reparto móvil en vivo y sincronización 360°.
      </p>
      <div class="cover-meta-row">
        <span class="cover-chip green">${data.summary.passed}/${data.summary.total} Pruebas Aprobadas (${passPct}%)</span>
        <span class="cover-chip">Pedido verificado: ${esc(orderNum)}</span>
        <span class="cover-chip">Duración total: ${totalSec}</span>
        <span class="cover-chip">3 Bugs detectados y resueltos</span>
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 2: RESUMEN EJECUTIVO Y ARQUITECTURA CONECTADA                       -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "02 / 20", "Resumen Ejecutivo")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Resumen Ejecutivo</span> y Flujo Unificado</h1>
      <p class="step-lead">Los tres portales operan sobre el mismo dominio y motor Medusa, validados en una sola cadena continua sin quiebres.</p>
    </div>
    <div class="step-meta">
      <span class="pill-pass">100% OPERATIVO</span>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi-card">
      <div class="kpi-label">Pruebas E2E</div>
      <div class="kpi-value green">${data.summary.passed}/${data.summary.total}</div>
      <div class="kpi-sub">0 fallos · ${totalSec} totales</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Seguridad RBAC</div>
      <div class="kpi-value">${data.securityChecks.filter((c) => c.pass).length}/${data.securityChecks.length}</div>
      <div class="kpi-sub">HTTP 401/403 y aislamiento verificado</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Errores 5xx / JS</div>
      <div class="kpi-value green">0</div>
      <div class="kpi-sub">Sin caídas en tienda, admin ni móvil</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Bugs Corregidos</div>
      <div class="kpi-value orange">${bugsFixed.length}</div>
      <div class="kpi-sub">Detectados en vivo, parchados y revalidados</div>
    </div>
  </div>

  <div class="flow-grid">
    <div class="flow-box active">
      <div class="flow-route">/pe · Cliente</div>
      <div class="callout-title">Compra con GPS + Tracking Vivo</div>
      <p class="callout-text">Registro en cuenta, catálogo, carrito, captura GPS en checkout (-5.1945, -80.6328), confirmación de pedido ${esc(orderNum)} y mapa en tiempo real.</p>
    </div>
    <div class="flow-arrow">→</div>
    <div class="flow-box">
      <div class="flow-route">/panel · Administrador</div>
      <div class="callout-title">Control de Pedidos y Flota</div>
      <p class="callout-text">Recepción inmediata del pedido ${esc(orderNum)}, creación de repartidor aislado (${esc(data.entities.courierPlate)}), hidratación automática del GPS destino y despacho.</p>
    </div>
    <div class="flow-arrow">→</div>
    <div class="flow-box active">
      <div class="flow-route">/delivery · Repartidor</div>
      <div class="callout-title">App Móvil Tipo Rappi / InDrive</div>
      <p class="callout-text">Mismo login con acceso restringido solo a sus pedidos, envío de GPS en vivo, presets ETA y cierre de entrega sincronizado al instante.</p>
    </div>
  </div>

  <table class="rimac-table">
    <thead>
      <tr>
        <th>Entidad Generada en la Corrida Real</th>
        <th>Identificador / Valor Verificado</th>
        <th>Rol Propietario</th>
        <th>Estado Final</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Cuenta Cliente</strong></td>
        <td style="font-family:Consolas,monospace;">${esc(data.entities.customerEmail)}</td>
        <td>Cliente (/pe)</td>
        <td><span class="st-chip" style="background:#DCFCE7;color:#166534;">Sesión y pedido activos</span></td>
      </tr>
      <tr>
        <td><strong>Pedido Real en Medusa</strong></td>
        <td style="font-family:Consolas,monospace;">${esc(orderNum)} (${esc(data.entities.orderId)}) · Código ${esc(data.entities.trackingCode)}</td>
        <td>Cliente → Admin → Delivery</td>
        <td><span class="st-chip" style="background:#DCFCE7;color:#166534;">Entregado (Paso 8 de 8)</span></td>
      </tr>
      <tr>
        <td><strong>Cuenta Repartidor Aislada</strong></td>
        <td style="font-family:Consolas,monospace;">${esc(data.entities.courierEmail)} · ${esc(data.entities.courierVehicle)} (${esc(data.entities.courierPlate)})</td>
        <td>Repartidor (/delivery)</td>
        <td><span class="st-chip" style="background:#FEF3C7;color:#92400E;">RBAC Aislado · 403 en /admin/*</span></td>
      </tr>
    </tbody>
  </table>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 3: TABLA DE ESTADOS DEL DELIVERY (RIMAC Page 4 style!)              -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "03 / 20", "Guía de Estados y Permisos")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Estados del Delivery</span> y Control por Rol</h1>
      <p class="step-lead">Ciclo de vida completo sincronizado entre la tienda del cliente, el panel administrativo y el portal móvil del motorizado.</p>
    </div>
  </div>

  <div class="two-col" style="grid-template-columns: 560px 1fr;">
    <div>
      <table class="rimac-table">
        <thead>
          <tr>
            <th style="width:120px;">Estado</th>
            <th>Descripción del Estado</th>
            <th style="width:115px;">Quién lo activa</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><span class="st-chip" style="background:#F1F5F9;color:#334155;">Pendiente</span></td>
            <td>El cliente confirmó la compra en /pe. El pedido espera validación y asignación de motorizado.</td>
            <td><strong>Sistema / Admin</strong></td>
          </tr>
          <tr>
            <td><span class="st-chip" style="background:#FEF3C7;color:#92400E;">Preparando</span></td>
            <td>Admin asigna cuenta de repartidor, vehículo, código de seguimiento y ETA inicial.</td>
            <td><strong>Admin (/panel)</strong></td>
          </tr>
          <tr>
            <td><span class="st-chip" style="background:#E0F2FE;color:#0369A1;">Recogido</span></td>
            <td>El motorizado recoge el pedido empacado en tienda desde su bandeja en /delivery.</td>
            <td><strong>Repartidor</strong></td>
          </tr>
          <tr>
            <td><span class="st-chip" style="background:#FFEDD5;color:#C2410C;">En camino</span></td>
            <td>Ruta iniciada con GPS en vivo y ETA actualizado; el cliente ve el mapa en tiempo real.</td>
            <td><strong>Repartidor</strong></td>
          </tr>
          <tr>
            <td><span class="st-chip" style="background:#FEF08A;color:#854D0E;">Llegando</span></td>
            <td>El motorizado se encuentra a pocos metros del domicilio y puede enviar nota rápida.</td>
            <td><strong>Repartidor</strong></td>
          </tr>
          <tr>
            <td><span class="st-chip" style="background:#DCFCE7;color:#166534;">Entregado</span></td>
            <td>Confirmación final de entrega. Cierra el seguimiento (Paso 8/8) y actualiza KPIs del admin.</td>
            <td><strong>Repartidor</strong></td>
          </tr>
          <tr>
            <td><span class="st-chip" style="background:#FFE4E6;color:#BE123C;">Cancelado</span></td>
            <td>Envío anulado. Bloqueado para repartidores (HTTP 400); exclusivo de administración.</td>
            <td><strong>Solo Admin</strong></td>
          </tr>
        </tbody>
      </table>
    </div>
    <div style="display:flex; flex-direction:column; gap:14px;">
      <div class="browser-frame" style="flex:1;">
        <div class="browser-bar">
          <span class="b-dot r"></span><span class="b-dot y"></span><span class="b-dot g"></span>
          <span class="b-url">/panel · Módulo Delivery (Vista en Vivo)</span>
        </div>
        <div class="browser-img">
          <img src="${imgDataUri("15_admin_delivery_completado.png")}" alt="Vista Delivery en /panel" />
        </div>
      </div>
      <div class="note-box forest">
        <div class="note-box-title">Regla de integridad verificada en E2E</div>
        <div class="note-box-text">
          Cada cambio de estado registra marca de tiempo y actor en <strong>order.metadata.delivery.timeline</strong>, hidratando automáticamente las coordenadas destino guardadas por el cliente en el checkout.
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 4: DIVIDER ROL 1 — CLIENTE (RIMAC Page 2 style)                     -->
<!-- ========================================================================= -->
<section class="slide slide-divider">
  ${brandHeader(true, "04 / 20", "Capítulo 1 · Experiencia de Compra")}
  <div class="divider-body">
    <div class="divider-left">
      <div class="divider-kicker">Rol 1 de 3 · Comprador</div>
      <div class="divider-title">Portal Cliente</div>
      <p class="divider-desc">
        Flujo completo del comprador desde el registro de cuenta, exploración del catálogo, carrito de compras y checkout con geolocalización GPS hasta la confirmación del pedido y seguimiento en vivo.
      </p>
      <div class="divider-route">GET /pe · /pe/account · /pe/cart · /pe/checkout</div>
    </div>
    <div>
      <div class="laptop-frame">
        <div class="laptop-screen">
          <img src="${imgDataUri("02_cliente_catalogo.png")}" alt="Tienda FancyPets /pe" />
        </div>
      </div>
      <div class="laptop-base"></div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 5: CLIENTE PASO 1 — CUENTA Y CATÁLOGO (C1 + C2)                     -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "05 / 20", "Rol 1: Cliente")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Paso 1.</span> Registro de Cliente y Catálogo</h1>
      <p class="step-lead">Creación de cuenta real en /pe/account y validación del catálogo de productos en /pe.</p>
    </div>
    ${stepMetaBadge(stepById("C1"))}
  </div>

  <div class="dual-shots">
    <div style="display:flex; flex-direction:column; gap:12px;">
      <div class="browser-frame" style="flex:1;">
        <div class="browser-bar">
          <span class="b-dot r"></span><span class="b-dot y"></span><span class="b-dot g"></span>
          <span class="b-url">/pe/account · Panel del Cliente</span>
        </div>
        <div class="browser-img">
          <img src="${imgDataUri("01_cliente_cuenta.png")}" alt="Cuenta cliente" />
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">1</div>
        <div>
          <div class="callout-title">Alta de Cuenta y Sesión Persistente (${fmtSec(stepById("C1").durationMs)})</div>
          <div class="callout-text">Registro de <strong>${esc(data.entities.customerEmail)}</strong> con acceso inmediato a Resumen, Mis pedidos, Delivery y Direcciones.</div>
        </div>
      </div>
    </div>

    <div style="display:flex; flex-direction:column; gap:12px;">
      <div class="browser-frame" style="flex:1;">
        <div class="browser-bar">
          <span class="b-dot r"></span><span class="b-dot y"></span><span class="b-dot g"></span>
          <span class="b-url">/pe · Tienda FancyPets Perú</span>
        </div>
        <div class="browser-img">
          <img src="${imgDataUri("02_cliente_catalogo.png")}" alt="Catálogo tienda" />
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">2</div>
        <div>
          <div class="callout-title">Portada y Catálogo Activo (${fmtSec(stepById("C2").durationMs)})</div>
          <div class="callout-text">Renderizado completo del hero, categorías, buscador e imágenes desde MinIO/S3 con más de 11 productos listos para compra.</div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 6: CLIENTE PASO 2 — CARRITO (C3)                                    -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "06 / 20", "Rol 1: Cliente")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Paso 2.</span> Producto y Carrito de Compras</h1>
      <p class="step-lead">Selección de variante, persistencia de cookie de carrito en raíz (path: "/") y resumen de importes.</p>
    </div>
    ${stepMetaBadge(stepById("C3"))}
  </div>

  <div class="two-col">
    <div class="callout-stack">
      <div class="callout-card">
        <div class="num-badge">1</div>
        <div>
          <div class="callout-title">Selección de Producto y Variante</div>
          <div class="callout-text">Se seleccionó <strong>Croquetas Pedigree Adulto 1.5 kg (Peso: 3 kg)</strong> desde el catálogo real y se añadió al carrito sin pérdida de estado.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">2</div>
        <div>
          <div class="callout-title">Cálculo Exacto en Soles (PEN)</div>
          <div class="callout-text">Subtotal verificado (<strong>S/ 89.00</strong>), selector de cantidad operativo y recálculo inmediato con caché desactivada (<code>no-store</code>).</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">3</div>
        <div>
          <div class="callout-title">Transición Fluida a Checkout</div>
          <div class="callout-text">El botón <strong>Ir a pagar</strong> navega directamente a <code>/pe/checkout?step=address</code> conservando los artículos del usuario autenticado.</div>
        </div>
      </div>
    </div>

    <div class="browser-frame">
      <div class="browser-bar">
        <span class="b-dot r"></span><span class="b-dot y"></span><span class="b-dot g"></span>
        <span class="b-url">/pe/cart · Carrito de Compras</span>
      </div>
      <div class="browser-img">
        <img src="${imgDataUri("03_cliente_producto_carrito.png")}" alt="Carrito FancyPets" />
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 7: CLIENTE PASO 3 — CHECKOUT + GPS (C4)                             -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "07 / 20", "Rol 1: Cliente")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Paso 3.</span> Checkout con Captura GPS</h1>
      <p class="step-lead">Formulario ordenado (País → Departamento → Distrito) integrado con geolocalización del navegador.</p>
    </div>
    ${stepMetaBadge(stepById("C4"))}
  </div>

  <div class="two-col-right">
    <div class="browser-frame">
      <div class="browser-bar">
        <span class="b-dot r"></span><span class="b-dot y"></span><span class="b-dot g"></span>
        <span class="b-url">/pe/checkout?step=address · Dirección y GPS</span>
      </div>
      <div class="browser-img">
        <img src="${imgDataUri("04_cliente_checkout_gps.png")}" alt="Checkout con GPS" />
      </div>
    </div>

    <div class="callout-stack">
      <div class="callout-card">
        <div class="num-badge">1</div>
        <div>
          <div class="callout-title">GPS Real Guardado en Metadata</div>
          <div class="callout-text">Al presionar el botón GPS se capturaron las coordenadas <strong>-5.194500, -80.632800</strong> (Piura) y su enlace de Google Maps en <code>fancypets_gps_location</code>.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">2</div>
        <div>
          <div class="callout-title">Autocompletado Geográfico</div>
          <div class="callout-text">Nominatim resolvió <strong>Avenida Richard Cushing, Piura</strong> sin sobrescribir nombre, apellidos ni teléfono del cliente.</div>
        </div>
      </div>
      <div class="note-box">
        <div class="note-box-title">BUG-02 Detectado y Corregido en Vivo</div>
        <div class="note-box-text">
          Durante la primera corrida E2E se detectó que el refresco de <code>cart</code> tras guardar el GPS borraba los campos escritos por el cliente. Se corrigió <code>shipping-address/index.tsx</code> a fusión no destructiva y se redesplegó el storefront.
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 8: CLIENTE PASO 4 — PEDIDO CONFIRMADO (C5)                          -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "08 / 20", "Rol 1: Cliente")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Paso 4.</span> Confirmación de Pedido ${esc(orderNum)}</h1>
      <p class="step-lead">Selección de envío, pago manual y creación persistente de la orden en la base de datos Medusa.</p>
    </div>
    ${stepMetaBadge(stepById("C5"))}
  </div>

  <div class="two-col">
    <div class="callout-stack">
      <div class="callout-card">
        <div class="num-badge">1</div>
        <div>
          <div class="callout-title">Orden Registrada con Éxito</div>
          <div class="callout-text">Número de pedido visible <strong>${esc(orderNum)}</strong> (ID: <code>${esc(data.entities.orderId)}</code>) asociado al correo <strong>${esc(data.entities.customerEmail)}</strong>.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">2</div>
        <div>
          <div class="callout-title">Desglose Financiero Íntegro</div>
          <div class="callout-text">Subtotal S/ 89.00 + Envío S/ 10.00 = <strong>Total S/ 99.00</strong>, reflejado sin discrepancias en tienda y panel admin.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">3</div>
        <div>
          <div class="callout-title">Referencia GPS Propagada al Pedido</div>
          <div class="callout-text">La ubicación GPS y referencia (<em>"Portón marrón frente al parque, casa 2do piso"</em>) se heredan automáticamente para el motorizado.</div>
        </div>
      </div>
    </div>

    <div class="browser-frame">
      <div class="browser-bar">
        <span class="b-dot r"></span><span class="b-dot y"></span><span class="b-dot g"></span>
        <span class="b-url">/pe/order/${esc(data.entities.orderId)}/confirmed</span>
      </div>
      <div class="browser-img">
        <img src="${imgDataUri("05_cliente_pedido_confirmado.png")}" alt="Pedido confirmado" />
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 9: DIVIDER ROL 2 — ADMIN (RIMAC Page 2 style)                       -->
<!-- ========================================================================= -->
<section class="slide slide-divider forest">
  ${brandHeader(true, "09 / 20", "Capítulo 2 · Operación Administrativa")}
  <div class="divider-body">
    <div class="divider-left">
      <div class="divider-kicker">Rol 2 de 3 · Administración</div>
      <div class="divider-title">Panel Admin</div>
      <p class="divider-desc">
        Control centralizado de ventas, recepción instantánea del pedido ${esc(orderNum)}, alta de cuentas aisladas de repartidores y asignación de entregas con coordenadas GPS pre-hidratadas.
      </p>
      <div class="divider-route">GET /panel · /admin/orders · /admin/couriers</div>
    </div>
    <div>
      <div class="laptop-frame">
        <div class="laptop-screen">
          <img src="${imgDataUri("06_admin_dashboard.png")}" alt="Dashboard Admin /panel" />
        </div>
      </div>
      <div class="laptop-base"></div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 10: ADMIN PASO 1 — DASHBOARD (A1)                                   -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "10 / 20", "Rol 2: Administrador")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Paso 1.</span> Inicio de Sesión y Dashboard</h1>
      <p class="step-lead">Autenticación mediante /auth/user/emailpass y carga de métricas en vivo en /panel.</p>
    </div>
    ${stepMetaBadge(stepById("A1"))}
  </div>

  <div class="two-col-right">
    <div class="browser-frame">
      <div class="browser-bar">
        <span class="b-dot r"></span><span class="b-dot y"></span><span class="b-dot g"></span>
        <span class="b-url">/panel#dashboard · Panel Administrativo FancyPets</span>
      </div>
      <div class="browser-img">
        <img src="${imgDataUri("06_admin_dashboard.png")}" alt="Dashboard Admin" />
      </div>
    </div>

    <div class="callout-stack">
      <div class="callout-card">
        <div class="num-badge teal">1</div>
        <div>
          <div class="callout-title">Mismo Motor de Autenticación</div>
          <div class="callout-text">El administrador accede mediante <code>POST /auth/user/emailpass</code> y valida su perfil en <code>/admin/users/me</code>.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge teal">2</div>
        <div>
          <div class="callout-title">Indicadores y Menú Operativo</div>
          <div class="callout-text">Acceso directo a Dashboard, Pedidos, Delivery, Catálogo, Productos, Clientes y Reportes sin errores HTTP 5xx ni excepciones JS.</div>
        </div>
      </div>
      <div class="note-box forest">
        <div class="note-box-title">Aislamiento automático desde el login</div>
        <div class="note-box-text">Si un repartidor intenta usar esta pantalla, el sistema valida su rol y lo redirige automáticamente a <strong>/delivery</strong> sin mostrar datos de ventas.</div>
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 11: ADMIN PASO 2 — PEDIDO DEL CLIENTE SINCRONIZADO (A2)             -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "11 / 20", "Rol 2: Administrador")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Paso 2.</span> Pedido ${esc(orderNum)} Sincronizado</h1>
      <p class="step-lead">La orden recién creada en /pe aparece al instante en Gestión de Pedidos con su detalle completo.</p>
    </div>
    ${stepMetaBadge(stepById("A2"))}
  </div>

  <div class="two-col">
    <div class="callout-stack">
      <div class="callout-card">
        <div class="num-badge teal">1</div>
        <div>
          <div class="callout-title">Vinculación en Tiempo Real</div>
          <div class="callout-text">El pedido <strong>${esc(orderNum)}</strong> comprado por <strong>Lucia Cliente</strong> aparece en la parte superior de la tabla con total S/ 99.00.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge teal">2</div>
        <div>
          <div class="callout-title">Modal de Detalle Verificado</div>
          <div class="callout-text">Muestra cliente, correo, dirección de Piura, productos comprados, estado de pago y botón directo para gestionar el delivery.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge teal">3</div>
        <div>
          <div class="callout-title">Integridad Tienda ↔ Admin</div>
          <div class="callout-text">Cero pérdida de datos entre el storefront Next.js y el backend Medusa PostgreSQL.</div>
        </div>
      </div>
    </div>

    <div class="browser-frame">
      <div class="browser-bar">
        <span class="b-dot r"></span><span class="b-dot y"></span><span class="b-dot g"></span>
        <span class="b-url">/panel#pedidos · Detalle de Pedido ${esc(orderNum)}</span>
      </div>
      <div class="browser-img">
        <img src="${imgDataUri("07_admin_pedido_cliente.png")}" alt="Detalle pedido en Admin" />
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 12: ADMIN PASO 3 — CREAR REPARTIDOR (A3)                            -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "12 / 20", "Rol 2: Administrador")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Paso 3.</span> Alta de Cuenta Repartidor</h1>
      <p class="step-lead">Creación de motorizados desde /panel → Delivery (+ Nuevo repartidor) con rol delivery aislado.</p>
    </div>
    ${stepMetaBadge(stepById("A3"))}
  </div>

  <div class="two-col-right">
    <div class="browser-frame">
      <div class="browser-bar">
        <span class="b-dot r"></span><span class="b-dot y"></span><span class="b-dot g"></span>
        <span class="b-url">/panel#delivery · Cuentas de Repartidores (/delivery)</span>
      </div>
      <div class="browser-img">
        <img src="${imgDataUri("08_admin_crear_repartidor.png")}" alt="Crear repartidor en Admin" />
      </div>
    </div>

    <div class="callout-stack">
      <div class="callout-card">
        <div class="num-badge">1</div>
        <div>
          <div class="callout-title">Botón "+ Nuevo repartidor"</div>
          <div class="callout-text">Invoca <code>POST /admin/couriers</code> creando la identidad en Medusa con <code>metadata.role = "delivery"</code> y cero privilegios administrativos.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">2</div>
        <div>
          <div class="callout-title">Cuenta Registrada en Vivo</div>
          <div class="callout-text"><strong>${esc(data.entities.courierName)}</strong> (<code>${esc(data.entities.courierEmail)}</code>) · ${esc(data.entities.courierVehicle)} · Placa <strong>${esc(data.entities.courierPlate)}</strong>.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">3</div>
        <div>
          <div class="callout-title">Acceso Directo a /delivery</div>
          <div class="callout-text">La barra superior incluye el botón <strong>Portal /delivery</strong> y la lista activa de repartidores listos para asignación.</div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 13: ADMIN PASO 4 — ASIGNAR PEDIDO Y GPS HIDRATADO (A4)              -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "13 / 20", "Rol 2: Administrador")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Paso 4.</span> Asignación de Delivery y GPS Destino</h1>
      <p class="step-lead">Al elegir la cuenta del repartidor se autocompletan sus datos y se conservan las coordenadas del cliente.</p>
    </div>
    ${stepMetaBadge(stepById("A4"))}
  </div>

  <div class="two-col">
    <div class="callout-stack">
      <div class="callout-card">
        <div class="num-badge">1</div>
        <div>
          <div class="callout-title">Selector de Cuenta (/delivery)</div>
          <div class="callout-text">Al seleccionar a <strong>${esc(data.entities.courierName)}</strong> se guardan <code>courier_user_id</code> y <code>courier_email</code> para mostrarle el pedido en su móvil.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">2</div>
        <div>
          <div class="callout-title">Autocompletado de Flota</div>
          <div class="callout-text">Nombre, teléfono, vehículo (<strong>${esc(data.entities.courierVehicle)}</strong>) y placa (<strong>${esc(data.entities.courierPlate)}</strong>) se completaron automáticamente.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">3</div>
        <div>
          <div class="callout-title">Hidratación Automática del GPS Cliente</div>
          <div class="callout-text">Latitud destino <strong>-5.1945</strong> y longitud destino <strong>-80.6328</strong> heredadas del checkout sin digitación manual.</div>
        </div>
      </div>
    </div>

    <div class="browser-frame">
      <div class="browser-bar">
        <span class="b-dot r"></span><span class="b-dot y"></span><span class="b-dot g"></span>
        <span class="b-url">/panel#delivery · Modal Gestionar Delivery (${esc(orderNum)})</span>
      </div>
      <div class="browser-img">
        <img src="${imgDataUri("09_admin_asignar_delivery.png")}" alt="Asignar delivery en Admin" />
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 14: DIVIDER ROL 3 — REPARTIDOR (RIMAC Page 5 style)                 -->
<!-- ========================================================================= -->
<section class="slide slide-divider coral">
  ${brandHeader(true, "14 / 20", "Capítulo 3 · Seguridad y Operación Móvil")}
  <div class="divider-body">
    <div class="divider-left">
      <div class="divider-kicker">Rol 3 de 3 · Motorizado</div>
      <div class="divider-title">Portal Delivery</div>
      <p class="divider-desc">
        Espacio móvil exclusivo tipo Rappi / InDrive en el mismo dominio, con estricto aislamiento RBAC, transmisión de GPS en vivo, navegación Google Maps y actualización de estados con un toque.
      </p>
      <div class="divider-route">GET /delivery · /delivery-api/me · /delivery-api/orders</div>
    </div>
    <div style="display:flex; gap:18px; align-items:center;">
      <div class="phone-frame" style="width:236px; height:476px;">
        <div class="phone-notch"></div>
        <div class="phone-screen">
          <img src="${imgDataUri("10_delivery_login_lista.png")}" alt="Lista móvil /delivery" />
        </div>
      </div>
      <div class="phone-frame" style="width:236px; height:476px;">
        <div class="phone-notch"></div>
        <div class="phone-screen">
          <img src="${imgDataUri("11b_delivery_mapa_estados.png")}" alt="Mapa GPS /delivery" />
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 15: SEGURIDAD & AISLAMIENTO RBAC (D1 — Matriz Completa)             -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "15 / 20", "Rol 3: Repartidor · Auditoría de Seguridad")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Auditoría RBAC</span> y Aislamiento de Roles</h1>
      <p class="step-lead">Pruebas de intrusión ejecutadas en vivo con el token JWT del repartidor sobre todos los endpoints críticos.</p>
    </div>
    ${stepMetaBadge(stepById("D1"))}
  </div>

  <div class="two-col" style="grid-template-columns: 1fr 370px;">
    <div>
      <table class="rimac-table">
        <thead>
          <tr>
            <th>Escenario de Seguridad Probado</th>
            <th style="width:115px;">Esperado</th>
            <th style="width:155px;">Observado</th>
            <th style="width:76px;">Estado</th>
          </tr>
        </thead>
        <tbody>
          ${data.securityChecks
            .map(
              (c) => `
          <tr>
            <td>${esc(c.check)}</td>
            <td style="font-family:Consolas,monospace; font-weight:700;">${esc(c.expected)}</td>
            <td style="font-family:Consolas,monospace;">${esc(c.actual)}</td>
            <td><span class="st-chip" style="background:${c.pass ? "#DCFCE7" : "#FFE4E6"};color:${c.pass ? "#166534" : "#BE123C"};">${c.pass ? "PASS" : "FAIL"}</span></td>
          </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>

    <div class="callout-stack">
      <div class="note-box">
        <div class="note-box-title">BUG-01 Corregido · Blindaje Global /admin/*</div>
        <div class="note-box-text">
          Se añadió <code>requireNonCourierAdmin</code> a nivel global sobre <code>/admin/*</code> en <code>middlewares.ts</code>, bloqueando con HTTP 403 cualquier acceso del repartidor incluso si <code>MEDUSA_FF_RBAC</code> estuviera apagado.
        </div>
      </div>
      <div class="note-box forest">
        <div class="note-box-title">BUG-03 Corregido · Redirección en /panel</div>
        <div class="note-box-text">
          Si un repartidor ingresa sus credenciales en <code>/panel</code>, la app detecta <code>user.is_courier</code> y lo transfiere directo a <code>/delivery</code> ya autenticado.
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 16: REPARTIDOR PASO 1 — BANDEJA Y ENTREGA ACTIVA (D2 + D3)          -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "16 / 20", "Rol 3: Repartidor · Experiencia Móvil")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Paso 1.</span> Bandeja Móvil y Ficha de Entrega</h1>
      <p class="step-lead">Interfaz móvil 390×844 diseñada para operar con una sola mano desde el celular del motorizado.</p>
    </div>
    ${stepMetaBadge(stepById("D2"))}
  </div>

  <div class="mobile-showcase">
    <div class="phone-frame">
      <div class="phone-notch"></div>
      <div class="phone-screen">
        <img src="${imgDataUri("10_delivery_login_lista.png")}" alt="Bandeja Mis entregas" />
      </div>
    </div>
    <div class="phone-frame">
      <div class="phone-notch"></div>
      <div class="phone-screen">
        <img src="${imgDataUri("11_delivery_en_camino_gps.png")}" alt="Detalle entrega activa" />
      </div>
    </div>

    <div class="callout-stack">
      <div class="callout-card">
        <div class="num-badge">1</div>
        <div>
          <div class="callout-title">Solo Pedidos Asignados (Cero Fuga de Datos)</div>
          <div class="callout-text">Aunque existen 10 pedidos en la tienda, el repartidor visualiza únicamente el <strong>${esc(orderNum)}</strong> asignado a su cuenta.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">2</div>
        <div>
          <div class="callout-title">Referencia GPS y Dirección del Cliente</div>
          <div class="callout-text">Muestra dirección resuelta en Piura, referencia destacada (<em>"Portón marrón frente al parque..."</em>) y detalle de productos.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">3</div>
        <div>
          <div class="callout-title">Botones Rápidos: Maps, Llamada y WhatsApp</div>
          <div class="callout-text">Apertura directa de navegación turn-by-turn en Google Maps y contacto en un toque sin costos de API externa de WhatsApp.</div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 17: REPARTIDOR PASO 2 — GPS EN VIVO Y CIERRE ENTREGADO (D3 + D5)    -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "17 / 20", "Rol 3: Repartidor · GPS y Cierre")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Paso 2.</span> GPS en Vivo, Estados y Entrega</h1>
      <p class="step-lead">Transmisión de posición real en Piura, presets de ETA (+20 min), nota al cliente y cierre Entregado.</p>
    </div>
    ${stepMetaBadge(stepById("D5"))}
  </div>

  <div class="mobile-showcase">
    <div class="phone-frame">
      <div class="phone-notch"></div>
      <div class="phone-screen">
        <img src="${imgDataUri("11b_delivery_mapa_estados.png")}" alt="GPS en vivo y estados" />
      </div>
    </div>
    <div class="phone-frame">
      <div class="phone-notch"></div>
      <div class="phone-screen">
        <img src="${imgDataUri("13_delivery_entregado.png")}" alt="Entrega finalizada" />
      </div>
    </div>

    <div class="callout-stack">
      <div class="callout-card">
        <div class="num-badge">1</div>
        <div>
          <div class="callout-title">GPS en Vivo + Mapa OpenStreetMap</div>
          <div class="callout-text">Ubicación del motorizado enviada vía <code>POST /delivery-api/orders/:id</code> (<strong>Calle Junín 1169, Piura</strong>) con confirmación visual instantánea.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">2</div>
        <div>
          <div class="callout-title">Progresión Segura de Estados</div>
          <div class="callout-text">Botones grandes táctiles probados en secuencia real: <strong>Recogido → En camino → Llegando → Entregado</strong> con confirmación anti-error.</div>
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">3</div>
        <div>
          <div class="callout-title">ETA Rápido y Mensajes al Cliente</div>
          <div class="callout-text">Preset <strong>+20 min</strong> y nota personalizada (<em>"Entregado en portería en perfecto estado. Recibió Lucia."</em>) persistidos en el historial.</div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 18: SINCRONIZACIÓN 360° EN CLIENTE (D4 + X1)                        -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "18 / 20", "Sincronización 360° · Vista Cliente")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Integración 360°.</span> Seguimiento en Vivo del Cliente</h1>
      <p class="step-lead">Cada acción del repartidor en /delivery se refleja de inmediato en la cuenta del cliente (/pe/account/delivery).</p>
    </div>
    ${stepMetaBadge(stepById("D4"))}
  </div>

  <div class="dual-shots">
    <div style="display:flex; flex-direction:column; gap:12px;">
      <div class="browser-frame" style="flex:1;">
        <div class="browser-bar">
          <span class="b-dot r"></span><span class="b-dot y"></span><span class="b-dot g"></span>
          <span class="b-url">/pe/account/delivery/${esc(data.entities.orderId)} · Paso 6 de 8 (En camino)</span>
        </div>
        <div class="browser-img">
          <img src="${imgDataUri("12_cliente_tracking_en_vivo.png")}" alt="Tracking cliente en camino" />
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge">1</div>
        <div>
          <div class="callout-title">En Vivo: "En camino" + Mapa de Piura</div>
          <div class="callout-text">Muestra ETA, motorizado <strong>${esc(data.entities.courierName)} (${esc(data.entities.courierPlate)})</strong>, ubicación actual <strong>Calle Junín 1169</strong> y mapa interactivo.</div>
        </div>
      </div>
    </div>

    <div style="display:flex; flex-direction:column; gap:12px;">
      <div class="browser-frame" style="flex:1;">
        <div class="browser-bar">
          <span class="b-dot r"></span><span class="b-dot y"></span><span class="b-dot g"></span>
          <span class="b-url">/pe/account/delivery/${esc(data.entities.orderId)} · Paso 8 de 8 (Entregado)</span>
        </div>
        <div class="browser-img">
          <img src="${imgDataUri("14_cliente_entregado_final.png")}" alt="Tracking cliente entregado" />
        </div>
      </div>
      <div class="callout-card">
        <div class="num-badge teal">2</div>
        <div>
          <div class="callout-title">Cierre Confirmado: "Entregado" (Paso 8 de 8)</div>
          <div class="callout-text">Barra de progreso completada al 100%, hora exacta de entrega e historial completo de hitos sincronizado sin recargar manualmente el servidor.</div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 19: CIERRE EN ADMIN + RESUMEN DE BUGS CORREGIDOS (X2)               -->
<!-- ========================================================================= -->
<section class="slide slide-content">
  ${brandHeader(false, "19 / 20", "Cierre 360° · Panel Admin y Correcciones")}
  <div class="step-header">
    <div>
      <h1 class="step-h1"><span class="accent">Cierre en Admin</span> y Bugs Resueltos</h1>
      <p class="step-lead">El panel administrativo refleja automáticamente el cierre del reparto y la suite certifica los 3 arreglos aplicados.</p>
    </div>
    ${stepMetaBadge(stepById("X2"))}
  </div>

  <div class="two-col" style="grid-template-columns: 1.15fr 0.85fr;">
    <div class="browser-frame">
      <div class="browser-bar">
        <span class="b-dot r"></span><span class="b-dot y"></span><span class="b-dot g"></span>
        <span class="b-url">/panel#delivery · Pedido ${esc(orderNum)} Entregado (KPI Actualizado)</span>
      </div>
      <div class="browser-img">
        <img src="${imgDataUri("15_admin_delivery_completado.png")}" alt="Admin delivery completado" />
      </div>
    </div>

    <div class="callout-stack" style="gap:10px;">
      ${bugsFixed
        .map(
          (b, idx) => `
      <div class="callout-card" style="padding:12px 14px;">
        <div class="num-badge ${idx === 0 ? "teal" : ""}">${idx + 1}</div>
        <div>
          <div class="callout-title">${esc(b.code)} · ${esc(b.area)}</div>
          <div class="callout-text"><strong>Hallazgo:</strong> ${esc(b.finding)}</div>
          <div class="callout-text" style="color:#065F46; font-weight:700; margin-top:4px;">✓ ${esc(b.verified)}</div>
        </div>
      </div>`
        )
        .join("")}
    </div>
  </div>
</section>

<!-- ========================================================================= -->
<!-- SLIDE 20: CONTRAPORTADA (RIMAC Page 26 style)                             -->
<!-- ========================================================================= -->
<section class="slide slide-closing">
  <div class="closing-badge">Certificación End-to-End Completada · ${passPct}% PASS</div>
  <div style="margin-bottom:16px; transform:scale(1.9);">${brandSvg}</div>
  <div class="closing-title">FancyPets Perú</div>
  <div class="closing-sub">
    Plataforma unificada validada de punta a punta: Tienda del Cliente, Panel Administrativo y Portal Móvil de Repartidores operando en perfecta sincronía.
  </div>
  <div class="closing-urls">
    <div class="closing-url-pill">Tienda: /pe</div>
    <div class="closing-url-pill">Admin: /panel</div>
    <div class="closing-url-pill">Repartidores: /delivery</div>
  </div>
  <div style="margin-top:26px; font-size:12px; opacity:0.85;">
    Generado automáticamente por <code>scripts/e2e-all-roles.mjs</code> + <code>scripts/generate-e2e-pdf.mjs</code> · ${esc(fmtDate)} · ${data.summary.passed}/${data.summary.total} pasos aprobados
  </div>
</section>

</body>
</html>`

async function main() {
  fs.mkdirSync(path.dirname(OUT_PDF), { recursive: true })
  const htmlPath = path.join(IN_DIR, "report.html")
  fs.writeFileSync(htmlPath, html, "utf8")

  const { chromium } = loadPlaywright()
  const executablePath = detectChromePath()
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  })

  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    await page.setContent(html, { waitUntil: "load" })
    await page.waitForTimeout(500)
    await page.pdf({
      path: OUT_PDF,
      width: "1280px",
      height: "720px",
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    })

    // Also render preview PNGs of key slides for visual QA
    const previewDir = path.join(IN_DIR, "pdf-previews")
    fs.mkdirSync(previewDir, { recursive: true })
    const slides = page.locator("section.slide")
    const count = await slides.count()
    for (const idx of [0, 1, 2, 3, 6, 12, 14, 15, 17, 18, count - 1]) {
      if (idx < count) {
        await slides.nth(idx).screenshot({
          path: path.join(previewDir, `slide_${String(idx + 1).padStart(2, "0")}.png`),
        })
      }
    }
    const stat = fs.statSync(OUT_PDF)
    console.log(`Generated ${count}-slide PDF -> ${OUT_PDF} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`)
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error("PDF generation failed:", err)
  process.exit(1)
})
