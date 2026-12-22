"use strict";

/* Questa funzione viene eseguita dentro la webchat KiwiIRC, solo nelle schede
   aperte dall'estensione. Compila il modulo di accesso, riferisce alla barra chi
   entra ed esce e invia il segnale di chiusura. Deve essere autosufficiente. */
function chatBridge(room, nick) {
  if (window.__chatEffimera) {
    return;
  }
  window.__chatEffimera = true;

  const send = (message) => window.postMessage({ chatEffimeraEvent: message }, location.origin);
  const isRoom = (name) => typeof name === "string" && name.toLowerCase() === room;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const findNetwork = () => window.kiwi.state.networks.find((net) => net.bufferByName(room));

  /* La stanza non passa dall'indirizzo, che finirebbe nella cronologia. */
  async function fillForm() {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const fields = [...document.querySelectorAll(".kiwi-welcome-simple-form input")]
        .filter((field) => field.type === "text");
      if (fields.length >= 2) {
        const type = (field, value) => {
          field.value = value;
          field.dispatchEvent(new Event("input", { bubbles: true }));
        };
        type(fields[0], nick);
        type(fields[fields.length - 1], room);
        await wait(100);
        return fields[0].value === nick && fields[fields.length - 1].value === room;
      }
      if (findNetwork()) {
        return true; // già collegati, per esempio dopo un ricaricamento
      }
      await wait(250);
    }
    return false;
  }

  async function start(kiwi) {
    // Niente "Vuoi uscire dalla pagina?": chiudere la scheda deve cancellare subito.
    kiwi.state.setting("warnOnExit", false);
    let network = null;
    const on = (name, handler) => kiwi.on("irc." + name, (event, net) => {
      if (net) {
        network = net;
      }
      handler(event, net);
    });
    const me = () => (network ? network.ircClient.user.nick : "");

    on("userlist", (event) => {
      if (isRoom(event.channel)) {
        send({
          type: "users",
          me: me(),
          users: event.users.map((user) => ({
            nick: user.nick,
            op: (user.modes || []).includes("o"),
          })),
        });
      }
    });
    on("join", (event) => {
      if (isRoom(event.channel)) {
        send({ type: "join", nick: event.nick, me: me() });
      }
    });
    on("part", (event) => {
      if (isRoom(event.channel)) {
        send({ type: "leave", nick: event.nick, me: me() });
      }
    });
    on("kick", (event) => {
      if (isRoom(event.channel)) {
        send({ type: event.kicked === me() ? "kicked" : "leave", nick: event.kicked, me: me() });
      }
    });
    on("quit", (event) => send({ type: "leave", nick: event.nick, me: me() }));
    on("nick", (event) => send({ type: "nick", nick: event.nick, newNick: event.new_nick }));
    on("mode", (event) => {
      if (isRoom(event.target)) {
        for (const change of event.modes || []) {
          if (change.mode === "+o" || change.mode === "-o") {
            send({ type: "op", nick: change.param, op: change.mode === "+o" });
          }
        }
      }
    });
    on("privmsg", (event) => {
      if (isRoom(event.target)) {
        send({ type: "message", text: event.message });
      }
    });
    on("socket close", () => send({ type: "offline" }));
    kiwi.on("message.new", (event) => {
      const kind = event && event.message && event.message.type;
      if (event && event.buffer && isRoom(event.buffer.name) && (kind === "privmsg" || kind === "action")) {
        send({ type: "activity" });
      }
    });

    async function closeForAll(signal) {
      network = network || findNetwork();
      if (network) {
        const client = network.ircClient;
        client.say(room, signal);
        // Chi ha l'estensione esce da solo; gli altri vengono espulsi.
        await wait(2500);
        const buffer = network.bufferByName(room);
        const others = buffer
          ? Object.values(buffer.users).map((user) => user.nick).filter((nick) => nick !== me())
          : [];
        for (const nick of others.slice(0, 20)) {
          client.raw("KICK", room, nick, "Stanza chiusa");
          await wait(400);
        }
        client.quit("");
        await wait(500);
      }
      send({ type: "closed" });
    }

    window.addEventListener("message", (event) => {
      if (event.source !== window || event.origin !== location.origin || !event.data) {
        return;
      }
      const command = event.data.chatEffimeraCommand;
      if (!command) {
        return;
      }
      network = network || findNetwork();
      if (command.type === "close") {
        closeForAll(command.signal);
      } else if (command.type === "quit" && network) {
        network.ircClient.quit("");
      } else if (command.type === "protect" && network) {
        network.ircClient.raw("MODE", room, "+nst");
      }
    });

    send({ type: "ready", filled: await fillForm() });
    network = findNetwork() || network;
    if (network && network.bufferByName(room).joined) {
      network.ircClient.raw("NAMES", room);
    }
  }

  let attempts = 0;
  const timer = setInterval(() => {
    attempts += 1;
    if (window.kiwi && window.kiwi.state && window.kiwi.on) {
      clearInterval(timer);
      start(window.kiwi);
    } else if (attempts > 120) {
      clearInterval(timer);
      send({ type: "unsupported" });
    }
  }, 250);
}
