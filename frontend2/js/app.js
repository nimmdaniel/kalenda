(function () {
  const app = document.getElementById("app");
  const today = startOfDay(new Date());

  function themeById(id) {
    return KalendaThemes.find((item) => item.id === id);
  }

  function initialThemeId() {
    const params = new URLSearchParams(location.search);
    if (params.has("theme")) {
      const id = params.get("theme");
      if (themeById(id)) return id;
      return "siegelstunde";
    }
    const stored = sessionStorage.getItem("kalenda-theme");
    if (themeById(stored)) return stored;
    return "siegelstunde";
  }

  function syncThemeUrl() {
    try {
      const url = new URL(location.href);
      const current = url.searchParams.get("theme");
      if (themeById(current) && current === theme.id) return;
      if (!url.searchParams.has("theme") && theme.id === "siegelstunde") return;
      if (theme.id === "siegelstunde" && url.searchParams.has("theme") && !themeById(current)) {
        url.searchParams.delete("theme");
        history.replaceState(null, "", url);
        return;
      }
      if (theme.id !== "siegelstunde" && current !== theme.id) {
        url.searchParams.set("theme", theme.id);
        history.replaceState(null, "", url);
      }
    } catch {
      /* file:// may refuse replaceState. The page still renders. */
    }
  }

  function cloneEvents(source) {
    return source.events.map((item) => ({ ...item, active: item.active !== false }));
  }

  function cloneBookings(source) {
    return source.bookings.map((item) => ({ ...item }));
  }

  let theme = themeById(initialThemeId()) || themeById("siegelstunde");
  document.documentElement.dataset.theme = theme.id;
  sessionStorage.setItem("kalenda-theme", theme.id);
  syncThemeUrl();

  const data = {
    host: theme.host,
    zones: KalendaZones,
  };

  const state = {
    events: cloneEvents(theme),
    bookings: cloneBookings(theme),
    session: readSession(),
    zone: "Europe/Vienna",
    month: today.getMonth(),
    year: today.getFullYear(),
    slug: "",
    day: "",
    slot: "",
    step: "pick",
    tzNote: "",
    errors: {},
    values: { name: "", email: "", note: "" },
    dialog: "",
    notice: "",
    booking: null,
    cancelled: false,
    draft: { name: "", minutes: "30", where: "Video" },
    title: "kalenda",
  };

  let painting = false;
  let lastPath = "";

  const ICONS = {
    left: '<path d="M15 6 L9 12 L15 18"/>',
    right: '<path d="M9 6 L15 12 L9 18"/>',
    check: '<path d="M5 12.5 L10 17 L19 7"/>',
    close: '<path d="M6 6 L18 18 M18 6 L6 18"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15 V6 a2 2 0 0 1 2-2 h9"/>',
  };

  function icon(name) {
    return `<svg class="kal-icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));
  }

  function readSession() {
    try {
      return JSON.parse(sessionStorage.getItem("kalenda-host") || "null");
    } catch {
      return null;
    }
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function iso(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseIso(value) {
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function weekdayOpen(date) {
    const day = date.getDay();
    return day !== 0 && day !== 6;
  }

  function slotsFor(date) {
    if (!weekdayOpen(date) || date < today) return [];
    if (date.getDay() === 5) return ["09:00", "11:00"];
    return ["09:00", "10:30", "13:00", "15:30", "17:00"];
  }

  function eventBySlug(slug) {
    return state.events.find((item) => item.slug === slug && item.active);
  }

  function anyEvent(slug) {
    return state.events.find((item) => item.slug === slug);
  }

  function route() {
    const path = (location.hash.replace(/^#/, "") || "/").split("?")[0];
    const parts = path.split("/").filter(Boolean);
    return { path: `/${parts.join("/")}`, parts };
  }

  function monthGrid(year, month) {
    const first = new Date(year, month, 1);
    const pad = (first.getDay() + 6) % 7;
    const count = new Date(year, month + 1, 0).getDate();
    const cells = Array(pad).fill(null);
    for (let day = 1; day <= count; day += 1) cells.push(new Date(year, month, day));
    while (cells.length % 7) cells.push(null);
    return cells;
  }

  function formatLong(date) {
    return new Intl.DateTimeFormat("de-AT", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  }

  function formatMonth(year, month) {
    return new Intl.DateTimeFormat("de-AT", { month: "long", year: "numeric" }).format(new Date(year, month, 1));
  }

  function formatShort(isoDay, time) {
    const date = parseIso(isoDay);
    const day = new Intl.DateTimeFormat("de-AT", { weekday: "short", day: "numeric", month: "short" }).format(date);
    return time ? `${day} · ${time}` : day;
  }

  function statusChip(kind) {
    if (kind === "bestaetigt") {
      return `<span class="kal-status kal-status-ok"><span class="kal-mark" aria-hidden="true"></span>Bestätigt</span>`;
    }
    if (kind === "storniert") {
      return `<span class="kal-status kal-status-bad"><span class="kal-mark" aria-hidden="true"></span>Storniert</span>`;
    }
    if (kind === "aktiv") return `<span class="kal-meta">Aktiv</span>`;
    if (kind === "inaktiv") {
      return `<span class="kal-status"><span class="kal-mark kal-mark-hollow" aria-hidden="true"></span>Inaktiv</span>`;
    }
    return `<span class="kal-status"><span class="kal-mark kal-mark-hollow" aria-hidden="true"></span>Wartet</span>`;
  }

  function field(opts) {
    const invalid = Boolean(opts.error);
    const described = opts.error ? `${opts.id}-msg` : opts.hint ? `${opts.id}-hint` : "";
    const tag = opts.multiline ? "textarea" : opts.options ? "select" : "input";
    const common = `id="${opts.id}" name="${opts.name}" class="${tag === "select" ? "kal-select" : tag === "textarea" ? "kal-textarea" : "kal-input"}" ${invalid ? 'aria-invalid="true"' : ""} ${described ? `aria-describedby="${described}"` : ""} ${opts.autocomplete ? `autocomplete="${opts.autocomplete}"` : ""} ${opts.type ? `type="${opts.type}"` : ""} ${opts.autofocus ? "autofocus" : ""}`;
    let control = "";
    if (tag === "select") {
      control = `<select ${common}>${opts.options.map((opt) => `<option value="${esc(opt[0])}" ${opt[0] === opts.value ? "selected" : ""}>${esc(opt[1])}</option>`).join("")}</select>`;
    } else if (tag === "textarea") {
      control = `<textarea ${common}>${esc(opts.value || "")}</textarea>`;
    } else {
      control = `<input ${common} value="${esc(opts.value || "")}">`;
    }
    return `<label class="kal-field">
      <span class="kal-label">${esc(opts.label)}</span>
      ${control}
      ${opts.error ? `<span class="kal-error" id="${opts.id}-msg">${esc(opts.error)}</span>` : opts.hint ? `<span class="kal-hint" id="${opts.id}-hint">${esc(opts.hint)}</span>` : ""}
    </label>`;
  }

  function shell(current, inner) {
    const items = [
      ["/app", "Übersicht"],
      ["/app/typen", "Event-Typen"],
      ["/app/buchungen", "Buchungen"],
    ];
    const nav = items.map(([href, label]) => {
      const on = current === href ? ' aria-current="page"' : "";
      return `<a href="#${href}"${on}>${label}</a>`;
    }).join("");
    const who = state.session?.name || data.host.person;
    return `<div class="kal-root">
      <a class="kal-skip" href="#inhalt">Zum Inhalt</a>
      <header class="kal-top">
        <a class="kal-wordmark" href="#/app">kalenda</a>
        <nav class="kal-nav" aria-label="Schreibtisch">${nav}</nav>
        <details class="kal-account">
          <summary class="kal-btn kal-btn-secondary">${esc(who)}</summary>
          <div class="kal-account-panel">
            <p class="kal-meta">${esc(state.session?.email || data.host.email)}</p>
            <button type="button" class="kal-btn kal-btn-secondary" data-act="signout">Abmelden</button>
          </div>
        </details>
      </header>
      <main class="kal-page" id="inhalt">${inner}</main>
      <footer class="kal-footer"><span>kalenda · Schreibtisch</span><span class="kal-cluster"><a class="kal-link" href="#/themes">Themes</a><a class="kal-link" href="#/">Buchungsseite</a></span></footer>
    </div>`;
  }

  function publicFoot() {
    return `<footer class="kal-footer"><span>kalenda</span><span class="kal-cluster"><a class="kal-link" href="#/themes">Themes</a><a class="kal-link" href="#/login">Für Hosts</a></span></footer>`;
  }

  function viewThemes() {
    state.title = "Themes · kalenda";
    const cards = KalendaThemes.map((item) => {
      const current = item.id === theme.id ? ' aria-current="true"' : "";
      return `<li>
        <a class="kal-theme kal-rise" data-theme="${esc(item.id)}" href="?theme=${esc(item.id)}#/"${current}>
          <span class="kal-theme-cover">${esc(item.host.monogram)}</span>
          <span class="kal-theme-body">
            <span class="kal-kicker">${esc(item.label)}</span>
            <span class="kal-title">${esc(item.host.name)}</span>
            <span class="kal-meta">${esc(item.trade)} · ${esc(item.fonts)}</span>
            <span class="kal-meta">${esc(item.note)}</span>
            <span class="kal-go">${item.id === theme.id ? "Gerade aktiv" : "Ansehen"}</span>
          </span>
        </a>
      </li>`;
    }).join("");
    return `<div class="kal-root">
      <a class="kal-skip" href="#inhalt">Zum Inhalt</a>
      <main class="kal-page" id="inhalt">
        <header class="kal-mast kal-rise">
          <div class="kal-stack-sm">
            <p class="kal-kicker">Themes</p>
            <h1 class="kal-display">Die Firma trägt ihr eigenes Buch.</h1>
            <p class="kal-lede">Ein eigener Terminkalender auf dem Server der Firma, in ihrem Aussehen. Beides ist in der Dienstleistung enthalten.</p>
          </div>
        </header>
        <ul class="kal-theme-list">${cards}</ul>
      </main>
      ${publicFoot()}
    </div>`;
  }

  function viewCatalog(empty) {
    state.title = `${data.host.name} · Termine`;
    const items = empty ? [] : state.events.filter((item) => item.active);
    const list = items.length
      ? `<ul class="kal-ledger">${items.map((item) => `<li>
          <a class="kal-ledger-link kal-rise" href="#/b/${esc(item.slug)}">
            <span class="kal-stack-sm">
              <span class="kal-title">${esc(item.name)}</span>
              <span class="kal-meta">${esc(item.summary)}</span>
            </span>
            <span class="kal-ledger-aside">
              <span class="kal-time">${item.minutes} min</span>
              <span>${esc(item.where)}</span>
              <span class="kal-go">Zeit wählen</span>
            </span>
          </a>
        </li>`).join("")}</ul>`
      : `<div class="kal-stack"><h2 class="kal-display">Noch keine Termine</h2><p class="kal-lede">Dieser Host hat aktuell nichts veröffentlicht.</p></div>`;
    return `<div class="kal-root">
      <a class="kal-skip" href="#inhalt">Zum Inhalt</a>
      <main class="kal-page" id="inhalt">
        <header class="kal-mast kal-rise">
          <div class="kal-stack-sm">
            <p class="kal-kicker">Termin buchen</p>
            <h1 class="kal-display">${esc(data.host.name)}</h1>
            <p class="kal-lede">Wähle, was du brauchst. Danach Tag, Uhrzeit und deinen Namen.</p>
          </div>
          <p class="kal-facts">${esc(data.host.city)}<br>${items.length ? `${items.length} Angebote` : "Keine Angebote"}</p>
        </header>
        ${list}
      </main>
      ${publicFoot()}
    </div>`;
  }

  function viewMissing() {
    state.title = "Termin nicht gefunden · kalenda";
    return `<div class="kal-root">
      <main class="kal-page" id="inhalt">
        <div class="kal-stack">
          <p class="kal-kicker">Buchung</p>
          <h1 class="kal-display">Diesen Termin gibt es nicht.</h1>
          <p class="kal-lede">Der Link führt auf kein Angebot von ${esc(data.host.name)}.</p>
          <a class="kal-btn kal-btn-primary" href="#/">Alle Termine</a>
        </div>
      </main>
      ${publicFoot()}
    </div>`;
  }

  function ensureBooking(slug) {
    if (state.slug !== slug) {
      state.slug = slug;
      state.day = "";
      state.slot = "";
      state.step = "pick";
      state.tzNote = "";
      state.errors = {};
      state.month = today.getMonth();
      state.year = today.getFullYear();
    }
  }

  function cover(event, whenLine) {
    const when = state.day
      ? `<div class="kal-cover-day">
          <span class="kal-numeral kal-num">${parseIso(state.day).getDate()}</span>
          <p class="kal-cover-when">${esc(whenLine || formatLong(parseIso(state.day)))}${state.slot ? `<br><span class="kal-time">${esc(state.slot)}</span>` : ""}</p>
        </div>`
      : `<p class="kal-meta kal-cover-day">Wähle einen Tag. Die Uhrzeit folgt daneben.</p>`;
    return `<aside class="kal-cover">
      <a class="kal-link" href="#/">Alle Termine</a>
      <span class="kal-monogram" aria-hidden="true">${esc(data.host.monogram)}</span>
      <p class="kal-kicker">${esc(data.host.name)}</p>
      <h1 class="kal-display kal-italic">${esc(event.name)}</h1>
      <p class="kal-meta"><span class="kal-time">${event.minutes} min</span> · ${esc(event.where)}${event.price ? ` · <span class="kal-num">${esc(event.price)}</span>` : ""}</p>
      <p>${esc(event.summary)}</p>
      ${when}
    </aside>`;
  }

  function viewBooking(slug) {
    const event = eventBySlug(slug);
    if (!event) return viewMissing();
    ensureBooking(slug);
    state.title = `${event.name} · ${data.host.name}`;
    if (state.step === "done" && state.booking) return viewDone(event);

    const cells = monthGrid(state.year, state.month);
    const monthLabel = formatMonth(state.year, state.month);
    const atCurrent = state.year === today.getFullYear() && state.month === today.getMonth();
    const ahead = (state.year - today.getFullYear()) * 12 + (state.month - today.getMonth());
    const days = cells.map((date) => {
      if (!date) return `<span></span>`;
      const key = iso(date);
      const open = slotsFor(date);
      const pressed = state.day === key ? ' aria-pressed="true"' : ' aria-pressed="false"';
      const isToday = key === iso(today) ? ' data-today="true"' : "";
      const label = `${formatLong(date)}${open.length ? ", frei" : ", keine Zeit"}`;
      return `<button type="button" class="kal-day" data-act="day" data-day="${key}" ${open.length ? "" : "disabled"} aria-label="${esc(label)}"${pressed}${isToday}>${date.getDate()}</button>`;
    }).join("");

    const picked = state.day ? parseIso(state.day) : null;
    const slotButtons = picked
      ? slotsFor(picked).map((time) => {
          const on = state.slot === time;
          return `<button type="button" class="kal-slot" data-act="slot" data-time="${time}" aria-pressed="${on ? "true" : "false"}"><span class="kal-time">${time}</span>${on ? icon("check") : ""}</button>`;
        }).join("")
      : "";

    const form = state.slot
      ? `<form class="kal-stack" data-form="book">
          <h2 class="kal-headline">Wer kommt?</h2>
          ${field({ id: "name", name: "name", label: "Name", value: state.values.name, error: state.errors.name, autocomplete: "name" })}
          ${field({ id: "email", name: "email", label: "E-Mail", type: "email", value: state.values.email, error: state.errors.email, hint: state.errors.email ? "" : "Für die Bestätigung.", autocomplete: "email" })}
          ${field({ id: "note", name: "note", label: "Notiz", value: state.values.note, multiline: true, hint: "Optional. Was sollen wir wissen?" })}
          <p class="kal-meta">Name und E-Mail nur für diese Buchung.</p>
          <div class="kal-cluster">
            <button type="submit" class="kal-btn kal-btn-primary">Termin festhalten</button>
            <button type="button" class="kal-btn kal-btn-secondary" data-act="clear-slot">Andere Uhrzeit</button>
          </div>
        </form>`
      : "";

    return `<div class="kal-root">
      <a class="kal-skip" href="#inhalt">Zum Inhalt</a>
      <main class="kal-page kal-page-book" id="inhalt">
        <article class="kal-book kal-rise">
          ${cover(event)}
          <div class="kal-sheet-pane">
            ${state.tzNote ? `<p class="kal-note" role="status">${esc(state.tzNote)}</p>` : ""}
            <div class="kal-cal-head">
              <h2 class="kal-title" id="monat">${esc(monthLabel)}</h2>
              <div class="kal-cluster">
                <button type="button" class="kal-icon-btn" data-act="month" data-dir="-1" aria-label="Voriger Monat" ${atCurrent ? "disabled" : ""}>${icon("left")}</button>
                <button type="button" class="kal-icon-btn" data-act="month" data-dir="1" aria-label="Nächster Monat" ${ahead >= 3 ? "disabled" : ""}>${icon("right")}</button>
              </div>
            </div>
            <div>
              <div class="kal-weekdays" aria-hidden="true">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => `<span class="kal-weekday">${d}</span>`).join("")}</div>
              <div class="kal-cal-grid" role="group" aria-labelledby="monat">${days}</div>
            </div>
            ${picked ? `<div class="kal-stack-sm"><h3 class="kal-headline">Uhrzeit am ${esc(formatLong(picked))}</h3><div class="kal-slots">${slotButtons}</div></div>` : `<p class="kal-meta">Zuerst ein Tag mit freier Zeit. Samstag und Sonntag sind zu.</p>`}
            ${field({
              id: "zone",
              name: "zone",
              label: "Zeitzone",
              value: state.zone,
              options: data.zones,
            }).replace("<select ", '<select data-act="zone" ')}
            ${form}
          </div>
        </article>
      </main>
      ${publicFoot()}
    </div>`;
  }

  function viewDone(event) {
    const b = state.booking;
    return `<div class="kal-root">
      <a class="kal-skip" href="#inhalt">Zum Inhalt</a>
      <main class="kal-page kal-page-book" id="inhalt">
        <article class="kal-book">
          ${cover(event, formatLong(parseIso(b.day)))}
          <div class="kal-sheet-pane">
            <p class="kal-kicker">Bestätigung</p>
            <h2 class="kal-display">Der Termin steht.</h2>
            <dl class="kal-recap">
              <dt>Was</dt><dd>${esc(event.name)}</dd>
              <dt>Wann</dt><dd>${esc(formatLong(parseIso(b.day)))}, <span class="kal-time">${esc(b.time)}</span></dd>
              <dt>Wo</dt><dd>${esc(event.where)}</dd>
              <dt>Wer</dt><dd>${esc(b.name)}<br>${esc(b.email)}</dd>
            </dl>
            <div class="kal-cluster">
              <a class="kal-btn kal-btn-primary" href="#/t/aktuell">Termin verwalten</a>
              <a class="kal-link" href="#/">Weiteres Angebot</a>
            </div>
          </div>
        </article>
      </main>
      ${publicFoot()}
    </div>`;
  }

  function viewManage(token) {
    state.title = "Termin verwalten · kalenda";
    const own = token === "aktuell" ? state.booking : null;
    const sample = token === "demo" ? state.bookings[0] : null;
    const record = own || sample;
    if (!record) {
      return `<div class="kal-root"><main class="kal-page" id="inhalt"><div class="kal-stack"><h1 class="kal-display">Unter diesem Link liegt kein Termin.</h1><a class="kal-btn kal-btn-primary" href="#/">Alle Termine</a></div></main>${publicFoot()}</div>`;
    }
    const event = anyEvent(record.slug) || { name: record.event, minutes: 60, where: theme.places[0], summary: "", price: "" };
    const cancelled = record.status === "storniert" || (own && state.cancelled);
    const body = cancelled
      ? `<p class="kal-kicker">Verwalten</p><h2 class="kal-display">Der Termin ist storniert.</h2><a class="kal-btn kal-btn-primary" href="#/">Neuen Termin wählen</a>`
      : `<p class="kal-kicker">Verwalten</p>
         <h2 class="kal-headline">Umbuchen oder stornieren?</h2>
         <dl class="kal-recap">
           <dt>Was</dt><dd>${esc(record.event || event.name)}</dd>
           <dt>Wann</dt><dd>${esc(formatLong(parseIso(record.day)))}, <span class="kal-time">${esc(record.time)}</span></dd>
           <dt>Wer</dt><dd>${esc(record.name || record.who)}</dd>
         </dl>
         <div class="kal-cluster">
           <a class="kal-btn kal-btn-primary" href="#/b/${esc(record.slug || event.slug)}">Umbuchen</a>
           <button type="button" class="kal-btn kal-btn-danger" data-act="open-dialog" data-dialog="cancel" data-token="${esc(token)}">Stornieren</button>
         </div>`;
    return `<div class="kal-root">
      <a class="kal-skip" href="#inhalt">Zum Inhalt</a>
      <main class="kal-page kal-page-book" id="inhalt">
        <article class="kal-book">
          <aside class="kal-cover">
            <a class="kal-link" href="#/">Alle Termine</a>
            <p class="kal-kicker">${esc(data.host.name)}</p>
            <h1 class="kal-display kal-italic">${esc(record.event || event.name)}</h1>
            <div class="kal-cover-day"><span class="kal-numeral kal-num">${parseIso(record.day).getDate()}</span><p class="kal-cover-when">${esc(formatLong(parseIso(record.day)))}<br><span class="kal-time">${esc(record.time)}</span></p></div>
          </aside>
          <div class="kal-sheet-pane kal-stack">${body}</div>
        </article>
        ${dialogHtml()}
      </main>
      ${publicFoot()}
    </div>`;
  }

  function viewLogin() {
    state.title = "Anmeldung · kalenda";
    return `<div class="kal-root">
      <a class="kal-skip" href="#inhalt">Zum Inhalt</a>
      <main class="kal-page" id="inhalt">
        <form class="kal-panel kal-stack kal-narrow" data-form="login">
          <p class="kal-kicker">Für Hosts</p>
          <h1 class="kal-display">Bist du der Host?</h1>
          ${field({ id: "login-email", name: "email", label: "E-Mail", type: "email", value: state.values.loginEmail || "", error: state.errors.loginEmail, autocomplete: "username" })}
          ${field({ id: "login-pass", name: "password", label: "Passwort", type: "password", value: "", error: state.errors.loginPass, autocomplete: "current-password" })}
          <button type="submit" class="kal-btn kal-btn-primary">Schreibtisch öffnen</button>
          <p class="kal-meta">Demo-Schreibtisch in diesem Ordner. Jede E-Mail und ein Passwort öffnen ihn. Es geht nichts an einen Server.</p>
        </form>
      </main>
      ${publicFoot()}
    </div>`;
  }

  function viewOverview() {
    state.title = "Übersicht · kalenda";
    const next = state.bookings.find((item) => item.status !== "storniert");
    const inner = `<div class="kal-stack">
      <header class="kal-stack-sm">
        <p class="kal-kicker">${esc(data.host.name)}</p>
        <h1 class="kal-display">Was steht als Nächstes an?</h1>
      </header>
      ${next ? `<section class="kal-panel kal-stack">
        <p class="kal-meta">Nächste Buchung</p>
        <h2 class="kal-title">${esc(next.who)}</h2>
        <p>${esc(next.event)} · <span class="kal-time">${esc(formatShort(next.day, next.time))}</span></p>
        ${statusChip(next.status)}
        <div class="kal-cluster">
          <button type="button" class="kal-btn kal-btn-primary" data-act="copy" data-slug="${esc(next.slug)}">Link kopieren</button>
          <a class="kal-btn kal-btn-secondary" href="#/app/buchungen">Alle Buchungen</a>
        </div>
        <p class="kal-notice" role="status">${esc(state.notice)}</p>
      </section>` : `<section class="kal-panel"><h2 class="kal-headline">Keine kommende Buchung</h2></section>`}
    </div>`;
    return shell("/app", inner);
  }

  function viewTypes() {
    state.title = "Event-Typen · kalenda";
    const rows = state.events.map((item) => `<div class="kal-row">
      <div class="kal-stack-sm">
        <span class="kal-headline">${esc(item.name)}</span>
        <span class="kal-meta">${esc(item.summary)}</span>
      </div>
      <div class="kal-cluster">
        <span class="kal-time">${item.minutes} min</span>
        <span class="kal-meta">${esc(item.where)}</span>
        ${statusChip(item.active ? "aktiv" : "inaktiv")}
      </div>
      <button type="button" class="kal-btn kal-btn-secondary" data-act="copy" data-slug="${esc(item.slug)}">Link kopieren</button>
    </div>`).join("");
    const inner = `<div class="kal-stack">
      <div class="kal-split">
        <div class="kal-stack-sm">
          <p class="kal-kicker">Angebot</p>
          <h1 class="kal-display">Welchen Termin bietest du an?</h1>
        </div>
        <button type="button" class="kal-btn kal-btn-primary" data-act="open-dialog" data-dialog="create">Neu anlegen</button>
      </div>
      <section class="kal-panel"><div class="kal-rows">${rows}</div></section>
      <p class="kal-notice" role="status">${esc(state.notice)}</p>
      ${dialogHtml()}
    </div>`;
    return shell("/app/typen", inner);
  }

  function viewBookings() {
    state.title = "Buchungen · kalenda";
    const rows = state.bookings.map((item) => `<div class="kal-row">
      <div class="kal-stack-sm">
        <span class="kal-headline">${esc(item.who)}</span>
        <span class="kal-meta">${esc(item.event)}</span>
      </div>
      <span class="kal-time">${esc(formatShort(item.day, item.time))}</span>
      ${statusChip(item.status)}
    </div>`).join("");
    const inner = `<div class="kal-stack">
      <div class="kal-stack-sm">
        <p class="kal-kicker">Laufend</p>
        <h1 class="kal-display">Welche Buchungen laufen?</h1>
      </div>
      <section class="kal-panel"><div class="kal-rows">${rows}</div></section>
    </div>`;
    return shell("/app/buchungen", inner);
  }

  function viewKit() {
    state.title = "Baukasten · kalenda";
    return `<div class="kal-root"><main class="kal-page" id="inhalt"><div class="kal-specimen">
      <h1 class="kal-display">Baukasten</h1>
      <div class="kal-swatch"><i class="is-paper"></i><span>Papier</span></div>
      <div class="kal-swatch"><i class="is-sheet"></i><span>Blatt</span></div>
      <div class="kal-swatch"><i class="is-cover"></i><span>Einband</span></div>
      <div class="kal-swatch"><i class="is-accent"></i><span>Tide, nur für die Aktion</span></div>
      <div class="kal-cluster">
        <button type="button" class="kal-btn kal-btn-primary">Termin festhalten</button>
        <button type="button" class="kal-btn kal-btn-secondary">Abbrechen</button>
        <button type="button" class="kal-btn kal-btn-danger">Stornieren</button>
        <button type="button" class="kal-icon-btn" aria-label="Schließen">${icon("close")}</button>
      </div>
      <div class="kal-cluster">
        ${statusChip("bestaetigt")}
        ${statusChip("wartet")}
        ${statusChip("storniert")}
      </div>
      <button type="button" class="kal-slot" aria-pressed="true"><span class="kal-time">09:00</span>${icon("check")}</button>
      <button type="button" class="kal-btn kal-btn-secondary" data-act="open-dialog" data-dialog="sample">Dialog zeigen</button>
      ${dialogHtml()}
    </div></main></div>`;
  }

  function dialogHtml() {
    if (state.dialog === "cancel") {
      return `<dialog class="kal-dialog" aria-labelledby="dlg-title">
        <form data-form="cancel">
          <div class="kal-dialog-head">
            <h2 class="kal-headline" id="dlg-title">Termin stornieren?</h2>
            <button type="button" class="kal-icon-btn" data-act="close-dialog" aria-label="Schließen">${icon("close")}</button>
          </div>
          <div class="kal-dialog-body">
            <p>Die Zeit wird frei. Diese Ansicht schickt keine Mail.</p>
            <div class="kal-cluster">
              <button type="button" class="kal-btn kal-btn-primary" data-act="close-dialog" autofocus>Termin behalten</button>
              <button type="submit" class="kal-btn kal-btn-danger">Endgültig stornieren</button>
            </div>
          </div>
        </form>
      </dialog>`;
    }
    if (state.dialog === "create") {
      return `<dialog class="kal-dialog" aria-labelledby="dlg-title">
        <form data-form="create">
          <div class="kal-dialog-head">
            <h2 class="kal-headline" id="dlg-title">Event-Typ anlegen</h2>
            <button type="button" class="kal-icon-btn" data-act="close-dialog" aria-label="Schließen">${icon("close")}</button>
          </div>
          <div class="kal-dialog-body">
            ${field({ id: "new-name", name: "name", label: "Name", value: state.draft.name, error: state.errors.draftName, autocomplete: "off", autofocus: true })}
            ${field({ id: "new-min", name: "minutes", label: "Dauer", value: state.draft.minutes, options: [["20", "20 min"], ["30", "30 min"], ["60", "60 min"]] })}
            ${field({ id: "new-where", name: "where", label: "Ort", value: state.draft.where, options: theme.places.map((place) => [place, place]) })}
            <div class="kal-cluster">
              <button type="button" class="kal-btn kal-btn-secondary" data-act="close-dialog">Abbrechen</button>
              <button type="submit" class="kal-btn kal-btn-primary">Anlegen</button>
            </div>
          </div>
        </form>
      </dialog>`;
    }
    if (state.dialog === "sample") {
      return `<dialog class="kal-dialog" aria-labelledby="dlg-title">
        <div class="kal-dialog-head">
          <h2 class="kal-headline" id="dlg-title">Dialog</h2>
          <button type="button" class="kal-icon-btn" data-act="close-dialog" aria-label="Schließen" autofocus>${icon("close")}</button>
        </div>
        <div class="kal-dialog-body">
          <p>Ein Fenster, zentriert, mit Schließen im Kopf.</p>
          <button type="button" class="kal-btn kal-btn-primary" data-act="close-dialog">Schließen</button>
        </div>
      </dialog>`;
    }
    return "";
  }

  function render() {
    const y = window.scrollY;
    const { path, parts } = route();
    painting = true;
    let html = "";
    if (path.startsWith("/app") && !state.session) {
      painting = false;
      location.hash = "/login";
      return;
    }
    if (path === "/" || path === "") html = viewCatalog(false);
    else if (path === "/themes") html = viewThemes();
    else if (path === "/leer") html = viewCatalog(true);
    else if (path === "/login") html = viewLogin();
    else if (path === "/kit") html = viewKit();
    else if (parts[0] === "b" && parts[1]) html = viewBooking(parts[1]);
    else if (parts[0] === "t" && parts[1]) html = viewManage(parts[1]);
    else if (path === "/app") html = viewOverview();
    else if (path === "/app/typen") html = viewTypes();
    else if (path === "/app/buchungen") html = viewBookings();
    else html = viewMissing();
    app.innerHTML = `<div class="kal">${html}</div>`;
    document.title = state.title;
    if (path === lastPath) window.scrollTo(0, y);
    else window.scrollTo(0, 0);
    lastPath = path;
    const dialog = app.querySelector("dialog");
    if (state.dialog && dialog && !dialog.open) dialog.showModal();
    painting = false;
  }

  async function copyLink(slug) {
    const url = `${location.href.split("#")[0]}#/b/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      state.notice = "Link kopiert.";
    } catch {
      state.notice = url;
    }
    render();
  }

  document.addEventListener("click", (event) => {
    const el = event.target.closest("[data-act]");
    if (!el || !app.contains(el)) return;
    const act = el.dataset.act;
    if (act === "month") {
      const dir = Number(el.dataset.dir);
      const next = new Date(state.year, state.month + dir, 1);
      state.year = next.getFullYear();
      state.month = next.getMonth();
      render();
    } else if (act === "day") {
      state.day = el.dataset.day;
      state.slot = "";
      state.step = "pick";
      state.tzNote = "";
      render();
    } else if (act === "slot") {
      state.slot = el.dataset.time;
      state.errors = {};
      render();
    } else if (act === "clear-slot") {
      state.slot = "";
      render();
    } else if (act === "zone") {
      /* change handler below */
    } else if (act === "copy") {
      void copyLink(el.dataset.slug);
    } else if (act === "open-dialog") {
      state.dialog = el.dataset.dialog;
      state.errors = {};
      render();
    } else if (act === "close-dialog") {
      state.dialog = "";
      render();
    } else if (act === "signout") {
      state.session = null;
      sessionStorage.removeItem("kalenda-host");
      location.hash = "/login";
    }
  });

  document.addEventListener("change", (event) => {
    const el = event.target;
    if (!app.contains(el) || el.dataset.act !== "zone") return;
    state.zone = el.value;
    state.day = "";
    state.slot = "";
    state.tzNote = "Zeitzone geändert. Tag und Uhrzeit bitte neu wählen.";
    render();
  });

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !app.contains(form)) return;
    event.preventDefault();
    const kind = form.dataset.form;
    const body = new FormData(form);
    if (kind === "book") {
      const name = String(body.get("name") || "").trim();
      const email = String(body.get("email") || "").trim();
      const note = String(body.get("note") || "").trim();
      const errors = {};
      if (!name) errors.name = "Name fehlt.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "E-Mail prüfe bitte noch einmal.";
      state.values = { name, email, note };
      state.errors = errors;
      if (Object.keys(errors).length) {
        render();
        return;
      }
      state.booking = {
        slug: state.slug,
        event: eventBySlug(state.slug).name,
        day: state.day,
        time: state.slot,
        name,
        email,
        note,
        status: "bestaetigt",
      };
      state.cancelled = false;
      state.step = "done";
      state.bookings.unshift({
        id: "neu",
        who: name,
        email,
        slug: state.slug,
        event: state.booking.event,
        day: state.day,
        time: state.slot,
        status: "bestaetigt",
      });
      render();
    } else if (kind === "login") {
      const email = String(body.get("email") || "").trim();
      const password = String(body.get("password") || "");
      const errors = {};
      if (!email) errors.loginEmail = "E-Mail fehlt.";
      if (!password) errors.loginPass = "Passwort fehlt.";
      state.errors = errors;
      state.values.loginEmail = email;
      if (Object.keys(errors).length) {
        render();
        return;
      }
      state.session = { name: data.host.person, email };
      sessionStorage.setItem("kalenda-host", JSON.stringify(state.session));
      location.hash = "/app";
    } else if (kind === "create") {
      const name = String(body.get("name") || "").trim();
      if (!name) {
        state.draft.name = "";
        state.errors = { draftName: "Name fehlt." };
        render();
        return;
      }
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `typ-${state.events.length + 1}`;
      state.events.push({
        slug,
        name,
        summary: "Neu angelegt in dieser Ansicht.",
        minutes: Number(body.get("minutes") || 30),
        where: String(body.get("where") || "Video"),
        price: "",
        active: true,
      });
      state.dialog = "";
      state.draft = { name: "", minutes: "30", where: "Video" };
      state.notice = `${name} ist angelegt.`;
      render();
    } else if (kind === "cancel") {
      if (state.booking) state.cancelled = true;
      const demo = state.bookings[0];
      if (demo && location.hash.includes("/t/demo")) demo.status = "storniert";
      if (state.booking && location.hash.includes("/t/aktuell")) state.booking.status = "storniert";
      state.dialog = "";
      render();
    }
  });

  document.addEventListener("close", (event) => {
    if (painting) return;
    if (event.target instanceof HTMLDialogElement && state.dialog) {
      state.dialog = "";
      render();
    }
  }, true);

  window.addEventListener("hashchange", render);
  if (!location.hash) location.hash = "/";
  render();
})();
