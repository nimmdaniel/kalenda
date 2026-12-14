/**
 * Optional hosted helper — most hosts should paste the self-contained snippet
 * from /app/embed. This script supports data-attribute bootstrap:
 *
 * <script src="https://HOST/kalenda-embed.js"
 *   data-slug="erstgespraech"
 *   data-kind="floating"
 *   data-primary="#b8956c"
 *   async></script>
 */
(function () {
  var script = document.currentScript;
  if (!script) return;
  var slug = script.getAttribute("data-slug");
  if (!slug) return;
  var kind = script.getAttribute("data-kind") || "floating";
  var primary = script.getAttribute("data-primary") || "#b8956c";
  var text = script.getAttribute("data-text") || "Termin buchen";
  var height = script.getAttribute("data-height") || "700px";
  var origin = script.src ? new URL(script.src).origin : window.location.origin;
  var src =
    origin +
    "/embed/" +
    encodeURIComponent(slug) +
    "?hideHeader=1&primary=" +
    encodeURIComponent(primary.replace("#", ""));

  function openModal() {
    var existing = document.getElementById("kalenda-modal-hosted");
    if (existing) {
      existing.hidden = false;
      existing.style.display = "flex";
      document.body.style.overflow = "hidden";
      return;
    }
    var modal = document.createElement("div");
    modal.id = "kalenda-modal-hosted";
    modal.setAttribute("role", "dialog");
    modal.style.cssText =
      "position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:1rem;background:rgb(10 10 10 / 45%);";
    modal.innerHTML =
      '<div style="position:relative;width:min(42rem,100%);height:min(90vh,' +
      height +
      ');background:#fff;border-radius:0.5rem;overflow:hidden;">' +
      '<button type="button" aria-label="Schließen" id="kalenda-close-hosted" style="position:absolute;top:0.5rem;right:0.5rem;z-index:2;width:2.75rem;height:2.75rem;border:0;border-radius:0.25rem;background:#fff;cursor:pointer;font-size:1.25rem;">×</button>' +
      '<iframe src="' +
      src +
      '" title="Kalenda Buchung" style="width:100%;height:100%;border:0;" allow="clipboard-write"></iframe></div>';
    document.body.appendChild(modal);
    document.body.style.overflow = "hidden";
    function hide() {
      modal.hidden = true;
      modal.style.display = "none";
      document.body.style.overflow = "";
    }
    modal.addEventListener("click", function (e) {
      if (e.target === modal) hide();
    });
    document.getElementById("kalenda-close-hosted").addEventListener("click", hide);
    document.addEventListener("keydown", function onKey(e) {
      if (e.key === "Escape") {
        hide();
        document.removeEventListener("keydown", onKey);
      }
    });
  }

  if (kind === "inline") {
    var wrap = document.createElement("div");
    wrap.innerHTML =
      '<iframe src="' +
      src +
      '" title="Kalenda Buchung" loading="lazy" style="width:100%;height:' +
      height +
      ';border:0;border-radius:0.5rem;display:block;" allow="clipboard-write"></iframe>';
    script.parentNode.insertBefore(wrap, script.nextSibling);
    return;
  }

  var btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = text;
  if (kind === "floating") {
    btn.style.cssText =
      "position:fixed;right:1rem;bottom:1rem;z-index:99998;appearance:none;cursor:pointer;border:0;background:" +
      primary +
      ";color:#fff;padding:0.875rem 1.25rem;border-radius:999px;font:inherit;font-weight:600;box-shadow:0 4px 14px rgb(0 0 0 / 18%);";
  } else {
    btn.style.cssText =
      "appearance:none;cursor:pointer;border:0;background:" +
      primary +
      ";color:#fff;padding:0.75rem 1.25rem;border-radius:0.5rem;font:inherit;font-weight:600;";
  }
  btn.addEventListener("click", openModal);
  if (kind === "floating") document.body.appendChild(btn);
  else script.parentNode.insertBefore(btn, script.nextSibling);
})();
