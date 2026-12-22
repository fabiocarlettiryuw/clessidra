"use strict";

const nick = document.getElementById("nick");
const code = document.getElementById("code");
const error = document.getElementById("error");

function showError(text) {
  error.textContent = text;
  error.hidden = false;
}

async function open(room, secret) {
  try {
    await browser.runtime.sendMessage({ type: "open", room, secret, nick: cleanNick(nick.value) });
    window.close();
  } catch (reason) {
    console.error(reason);
    showError("Non riesco ad aprire la stanza. Controlla che le schede contenitore siano attive in Firefox.");
  }
}

document.getElementById("create").addEventListener("click", async () => {
  const secret = newSecret();
  open(await roomFromSecret(secret), secret);
});

document.getElementById("join").addEventListener("submit", (event) => {
  event.preventDefault();
  const room = parseRoom(code.value);
  if (room) {
    open(room, null);
  } else {
    showError("Codice non valido. Deve avere la forma cls- seguito da 20 caratteri.");
  }
});
