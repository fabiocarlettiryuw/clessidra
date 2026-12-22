"use strict";

/* Impostazioni e funzioni condivise da popup, sfondo e pagina della chat. */

const CONFIG = {
  webchat: "https://web.libera.chat",
  containerName: "Chat effimera",
  roomPrefix: "##eph-",
  // Secondi di attesa dopo l'uscita di chi ha creato la stanza.
  ownerGraceSeconds: 60,
  // Minuti senza messaggi prima della chiusura automatica.
  idleMinutes: 30,
  // Secondi di preavviso prima della chiusura per inattività.
  idleWarningSeconds: 60,
};

const CLOSE_MARK = "[chat-effimera:chiudi]";
const BASE32 = "abcdefghijklmnopqrstuvwxyz234567";
const ROOM_RE = /(?:##)?eph-([a-z2-7]{20})(?![a-z2-7])/i;

function base32(bytes) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
  }
  if (bits > 0) {
    out += BASE32[(value << (5 - bits)) & 31];
  }
  return out;
}

/* Il nome della stanza è l'hash di un segreto che resta a chi l'ha creata.
   Per chiudere la stanza si pubblica il segreto: chiunque può verificarlo,
   nessun altro può produrlo prima. */
async function roomFromSecret(secret) {
  const data = new TextEncoder().encode("chat-effimera/v1:" + secret);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return CONFIG.roomPrefix + base32(new Uint8Array(hash)).slice(0, 20);
}

function newSecret() {
  return base32(crypto.getRandomValues(new Uint8Array(20)));
}

/* Accetta il codice (eph-...), il nome del canale o il link completo. */
function parseRoom(text) {
  const match = ROOM_RE.exec(text || "");
  return match ? CONFIG.roomPrefix + match[1].toLowerCase() : null;
}

function roomCode(room) {
  return room.replace(/^##/, "");
}

/* Regole IRC per i nick: niente cifra o trattino iniziale, massimo 16 caratteri. */
function cleanNick(text) {
  const nick = (text || "")
    .normalize("NFD")
    .replace(/[^A-Za-z0-9_\-[\]\\`^{|}]/g, "")
    .replace(/^[0-9-]+/, "")
    .slice(0, 16);
  return nick || "ospite" + (1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000));
}

function webchatUrl(room, nick) {
  const query = nick ? "?nick=" + encodeURIComponent(nick) : "?nick=ospite?";
  return CONFIG.webchat + "/" + query + room;
}
