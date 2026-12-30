import type { EmbedConfig } from "./types";

export type SnippetContext = {
  origin: string;
  /** Resolved button/primary colour (branding or override). */
  primaryColor: string;
  brandName: string;
};

function embedPageUrl(cfg: EmbedConfig, ctx: SnippetContext): string {
  const u = new URL(`${ctx.origin}/embed/${encodeURIComponent(cfg.slug || "SLUG")}`);
  if (cfg.hideHeader) u.searchParams.set("hideHeader", "1");
  if (cfg.theme !== "auto") u.searchParams.set("theme", cfg.theme);
  u.searchParams.set("primary", ctx.primaryColor.replace("#", ""));
  return u.toString();
}

export function buildEmbedSrc(cfg: EmbedConfig, ctx: SnippetContext): string {
  return embedPageUrl(cfg, ctx);
}

/** Self-contained HTML/JS for copy-paste (no dependency on kalenda-embed.js). */
export function generateSnippet(cfg: EmbedConfig, ctx: SnippetContext): string {
  const src = embedPageUrl(cfg, ctx);
  const color = ctx.primaryColor;
  const radius = cfg.borderRadius;
  const btnText = escapeHtml(cfg.buttonText);
  const brand = escapeHtml(ctx.brandName);

  if (cfg.kind === "inline") {
    return `<!-- Kalenda inline embed · ${brand} -->
<div class="kalenda-embed" style="width:${cfg.width};max-width:100%;">
  <iframe
    src="${src}"
    title="Kalenda Buchung"
    loading="lazy"
    style="width:100%;height:${cfg.height};border:0;border-radius:${radius};display:block;background:#fafaf9;"
    allow="clipboard-write"
  ></iframe>
</div>`;
  }

  if (cfg.kind === "popup") {
    return `<!-- Kalenda popup embed · ${brand} -->
<button type="button" id="kalenda-open" style="appearance:none;cursor:pointer;border:0;background:${color};color:#fff;padding:0.75rem 1.25rem;border-radius:${radius};font:inherit;font-weight:600;">
  ${btnText}
</button>
<div id="kalenda-modal" hidden style="position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:1rem;background:rgb(10 10 10 / 45%);">
  <div style="position:relative;width:min(42rem,100%);height:min(90vh,${cfg.height});background:#fff;border-radius:${radius};overflow:hidden;box-shadow:0 8px 30px rgb(0 0 0 / 20%);">
    <button type="button" id="kalenda-close" aria-label="Schließen" style="position:absolute;top:0.5rem;right:0.5rem;z-index:2;width:2.75rem;height:2.75rem;border:0;border-radius:${radius};background:#fff;cursor:pointer;font-size:1.25rem;line-height:1;">×</button>
    <iframe src="${src}" title="Kalenda Buchung" style="width:100%;height:100%;border:0;" allow="clipboard-write"></iframe>
  </div>
</div>
<script>
(function(){
  var m=document.getElementById("kalenda-modal");
  var open=document.getElementById("kalenda-open");
  var close=document.getElementById("kalenda-close");
  if(!m||!open||!close) return;
  function show(){ m.hidden=false; m.style.display="flex"; document.body.style.overflow="hidden"; }
  function hide(){ m.hidden=true; m.style.display="none"; document.body.style.overflow=""; }
  open.addEventListener("click", show);
  close.addEventListener("click", hide);
  m.addEventListener("click", function(e){ if(e.target===m) hide(); });
  document.addEventListener("keydown", function(e){ if(e.key==="Escape" && !m.hidden) hide(); });
})();
</script>`;
  }

  // floating
  return `<!-- Kalenda floating button · ${brand} -->
<button type="button" id="kalenda-fab" aria-label="${btnText}" style="position:fixed;right:1rem;bottom:1rem;z-index:99998;appearance:none;cursor:pointer;border:0;background:${color};color:#fff;padding:0.875rem 1.25rem;border-radius:999px;font:inherit;font-weight:600;box-shadow:0 4px 14px rgb(0 0 0 / 18%);">
  ${btnText}
</button>
<div id="kalenda-modal" hidden style="position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:1rem;background:rgb(10 10 10 / 45%);">
  <div style="position:relative;width:min(42rem,100%);height:min(90vh,${cfg.height});background:#fff;border-radius:${radius};overflow:hidden;box-shadow:0 8px 30px rgb(0 0 0 / 20%);">
    <button type="button" id="kalenda-close" aria-label="Schließen" style="position:absolute;top:0.5rem;right:0.5rem;z-index:2;width:2.75rem;height:2.75rem;border:0;border-radius:${radius};background:#fff;cursor:pointer;font-size:1.25rem;line-height:1;">×</button>
    <iframe src="${src}" title="Kalenda Buchung" style="width:100%;height:100%;border:0;" allow="clipboard-write"></iframe>
  </div>
</div>
<script>
(function(){
  var m=document.getElementById("kalenda-modal");
  var open=document.getElementById("kalenda-fab");
  var close=document.getElementById("kalenda-close");
  if(!m||!open||!close) return;
  function show(){ m.hidden=false; m.style.display="flex"; document.body.style.overflow="hidden"; }
  function hide(){ m.hidden=true; m.style.display="none"; document.body.style.overflow=""; }
  open.addEventListener("click", show);
  close.addEventListener("click", hide);
  m.addEventListener("click", function(e){ if(e.target===m) hide(); });
  document.addEventListener("keydown", function(e){ if(e.key==="Escape" && !m.hidden) hide(); });
})();
</script>`;
}

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
