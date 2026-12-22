"use strict";

/* Barra di controllo mostrata sopra la webchat. Sta in uno shadow DOM, così gli
   stili della pagina e quelli dell'estensione non si disturbano. */

const BAR_HTML = `
<style>
  :host { all: initial; }
  #bar {
    color-scheme: light dark;
    --bg: light-dark(#f2f5fa, #262b35); --button: light-dark(#fff, #1c1f26);
    --text: light-dark(#1a2233, #e8ecf4); --muted: light-dark(#53607a, #a6b0c3);
    --line: light-dark(#cfd7e5, #3b4353); --accent: light-dark(#1d5fd1, #7fb0ff);
    --danger: light-dark(#b3261e, #ff9b92); --on-danger: light-dark(#fff, #42100c);
    --warn-bg: light-dark(#fff1d6, #43341a);
    position: fixed; inset: 0 0 auto 0; z-index: 2147483647;
    font: 14px/1.45 system-ui, sans-serif; color: var(--text);
    background: var(--bg); border-bottom: 1px solid var(--line);
  }
  [hidden] { display: none !important; }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: 8px 14px; }
  .info { flex: 1 1 260px; min-width: 0; }
  #room { font: 600 14px/1.4 ui-monospace, monospace; overflow-wrap: anywhere; user-select: all; }
  #status { color: var(--muted); font-size: 13px; }
  #status.warning { color: var(--danger); }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  button { font: inherit; padding: 6px 12px; border: 1px solid var(--line); border-radius: 6px; background: var(--button); color: var(--text); cursor: pointer; }
  button:hover:not(:disabled) { border-color: var(--accent); }
  button:disabled { opacity: .55; cursor: default; }
  button.danger { border-color: var(--danger); color: var(--danger); }
  button.danger.armed { background: var(--danger); color: var(--on-danger); }
  button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  #alert { background: var(--warn-bg); font-weight: 600; }
  .privacy { margin: 0; padding: 0 14px 6px; font-size: 12px; color: var(--muted); }
</style>
<div id="bar">
  <div class="row">
    <div class="info">
      <div id="room"></div>
      <div id="status" role="status">Caricamento della webchat…</div>
    </div>
    <div class="actions">
      <button id="copy-code" type="button">Copia codice</button>
      <button id="copy-link" type="button" title="Per chi non ha l'estensione: la sua copia non si cancella da sola">Copia link web</button>
      <button id="leave" type="button">Esci e cancella</button>
      <button id="close-all" type="button" class="danger" hidden>Chiudi per tutti</button>
    </div>
  </div>
  <div id="alert" class="row" role="alert" hidden>
    <span id="alert-text"></span>
    <button id="stay" type="button">Resta</button>
  </div>
  <p class="privacy">Messaggi non cifrati end-to-end. Gli altri partecipanti possono sempre copiarli o fotografare lo schermo.</p>
</div>`;

let shadow = null;
const $ = (id) => shadow.getElementById(id);
const key = (nick) => (nick || "").toLowerCase();

let session = null;
let ending = false;
let me = "";
let users = new Map(); // nick in minuscolo -> true se operatore
const owners = new Set(); // chi è stato operatore, cioè chi ha creato la stanza
let countdown = null;
let lastActivity = Date.now();
let joined = false;

function setStatus(text, warning) {
  $("status").textContent = text;
  $("status").classList.toggle("warning", Boolean(warning));
}

function showPeople() {
  const count = users.size;
  setStatus(count === 1 ? "Sei solo nella stanza" : count + " persone nella stanza");
}

function command(message) {
  window.postMessage({ chatEffimeraCommand: message }, location.origin);
}

/* ---------- Fine della chat ---------- */

async function end(reason) {
  if (ending === "done") {
    return;
  }
  ending = "done";
  stopCountdown();
  setStatus("Cancellazione in corso…");
  await browser.runtime.sendMessage({ type: "destroy", reason });
}

function startCountdown(kind, seconds, text) {
  if (countdown || ending) {
    return;
  }
  const deadline = Date.now() + seconds * 1000;
  const tick = () => {
    const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    $("alert-text").textContent = text + " La chat si autodistrugge tra " + left + " s.";
    if (left === 0) {
      command({ type: "quit" });
      setTimeout(() => end(kind), 300);
      stopCountdown();
    }
  };
  countdown = { kind, timer: setInterval(tick, 500) };
  $("stay").hidden = kind !== "idle";
  $("alert").hidden = false;
  tick();
}

function stopCountdown(kind) {
  if (countdown && (!kind || countdown.kind === kind)) {
    clearInterval(countdown.timer);
    countdown = null;
    $("alert").hidden = true;
  }
}

function checkOwner() {
  const present = [...owners].some((nick) => users.has(nick));
  if (present) {
    stopCountdown("owner");
  } else if (owners.size > 0 && users.size > 0) {
    // L'avviso di inattività non deve nascondere l'uscita di chi ha creato la stanza.
    stopCountdown("idle");
    startCountdown("owner", CONFIG.ownerGraceSeconds, "Chi ha creato la stanza è uscito.");
  }
}

/* ---------- Eventi dalla webchat ---------- */

const events = {
  ready(event) {
    if (joined) {
      return;
    }
    if (event.filled) {
      setStatus("Premi il pulsante di avvio qui sotto per entrare");
    } else {
      setStatus("Scrivi ##" + roomCode(session.room) + " nel campo Canale, poi premi il pulsante di avvio", true);
    }
  },
  unsupported() {
    setStatus("Chiusura per tutti non disponibile: alla chiusura si cancella solo la tua copia", true);
    $("close-all").hidden = true;
  },
  users(event) {
    me = event.me;
    users = new Map(event.users.map((user) => [key(user.nick), user.op]));
    for (const [nick, op] of users) {
      if (op) {
        owners.add(nick);
      }
    }
    if (!joined) {
      joined = true;
      lastActivity = Date.now();
    }
    if (session.secret && users.get(key(me))) {
      command({ type: "protect" });
    }
    showPeople();
    checkOwner();
  },
  join(event) {
    if (event.nick === event.me) {
      me = event.me;
      return; // segue l'elenco completo
    }
    users.set(key(event.nick), false);
    showPeople();
    checkOwner();
  },
  leave(event) {
    if (event.nick === event.me) {
      events.offline();
      return;
    }
    if (users.delete(key(event.nick))) {
      showPeople();
      checkOwner();
    }
  },
  nick(event) {
    const from = key(event.nick);
    const to = key(event.newNick);
    if (users.has(from)) {
      users.set(to, users.get(from));
      users.delete(from);
    }
    if (owners.delete(from)) {
      owners.add(to);
    }
  },
  op(event) {
    if (users.has(key(event.nick))) {
      users.set(key(event.nick), event.op);
      if (event.op) {
        owners.add(key(event.nick));
      }
    }
  },
  activity() {
    lastActivity = Date.now();
    stopCountdown("idle");
  },
  async message(event) {
    if (!event.text || !event.text.startsWith(CLOSE_MARK)) {
      return;
    }
    const secret = event.text.slice(CLOSE_MARK.length).trim();
    if (!ending && (await roomFromSecret(secret)) === session.room) {
      command({ type: "quit" });
      setTimeout(() => end("closed"), 300);
    }
  },
  kicked() {
    end("closed");
  },
  offline() {
    if (!ending) {
      users.clear();
      setStatus("Connessione interrotta, la webchat prova a ricollegarsi", true);
    }
  },
  closed() {
    end("closed-by-me");
  },
};

window.addEventListener("message", (event) => {
  if (!session || event.source !== window || event.origin !== CONFIG.webchat) {
    return;
  }
  const message = event.data && event.data.chatEffimeraEvent;
  if (message && Object.hasOwn(events, message.type) && ending !== "done") {
    events[message.type](message);
  }
});

/* ---------- Avvio ---------- */

/* Fa spazio alla barra: la webchat occupa il 100% del corpo della pagina. */
function mountBar() {
  const host = document.createElement("chat-effimera-barra");
  shadow = host.attachShadow({ mode: "closed" });
  const parsed = new DOMParser().parseFromString(BAR_HTML, "text/html");
  shadow.append(...parsed.head.childNodes, ...parsed.body.childNodes);
  document.documentElement.append(host);
  const style = document.body.style;
  style.setProperty("position", "relative", "important");
  const fit = () => {
    const height = $("bar").offsetHeight + "px";
    style.setProperty("margin-top", height, "important");
    style.setProperty("height", "calc(100% - " + height + ")", "important");
  };
  new ResizeObserver(fit).observe($("bar"));
  fit();
}

async function copy(button, text) {
  const label = button.textContent;
  await navigator.clipboard.writeText(text);
  button.textContent = "Copiato";
  setTimeout(() => { button.textContent = label; }, 1500);
}

function closeAll() {
  const button = $("close-all");
  if (!button.classList.contains("armed")) {
    button.classList.add("armed");
    button.textContent = "Confermi? Chiudi per tutti";
    setTimeout(() => {
      button.classList.remove("armed");
      button.textContent = "Chiudi per tutti";
    }, 4000);
    return;
  }
  ending = "closing";
  stopCountdown();
  button.disabled = true;
  $("leave").disabled = true;
  setStatus("Chiusura della stanza per tutti…");
  command({ type: "close", signal: CLOSE_MARK + " " + session.secret });
  // Se la webchat non risponde, la copia locale si cancella comunque.
  setTimeout(() => end("unconfirmed"), 20000);
}

function leave() {
  ending = "closing";
  command({ type: "quit" });
  setTimeout(() => end("left"), 400);
}

async function start() {
  session = await browser.runtime.sendMessage({ type: "session" });
  if (!session) {
    return;
  }
  mountBar();
  $("room").textContent = roomCode(session.room);
  $("close-all").hidden = !session.secret;
  $("copy-code").addEventListener("click", (event) => copy(event.target, roomCode(session.room)));
  $("copy-link").addEventListener("click", (event) => copy(event.target, webchatUrl(session.room)));
  $("close-all").addEventListener("click", closeAll);
  $("leave").addEventListener("click", leave);
  $("stay").addEventListener("click", events.activity);
  setInterval(() => {
    if (joined && Date.now() - lastActivity > CONFIG.idleMinutes * 60000) {
      startCountdown("idle", CONFIG.idleWarningSeconds, "Nessun messaggio da " + CONFIG.idleMinutes + " minuti.");
    }
  }, 5000);
}

if (!window.chatEffimeraBar) {
  window.chatEffimeraBar = true;
  start();
}
