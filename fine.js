"use strict";

const REASONS = {
  closed: ["La stanza è stata chiusa", "La stanza è stata chiusa per tutti, oppure sei stato rimosso."],
  "closed-by-me": ["Stanza chiusa per tutti", "Il segnale di chiusura è stato inviato ai partecipanti."],
  unconfirmed: ["Chiusura non confermata", "La webchat non ha risposto: gli altri potrebbero essere ancora nella stanza."],
  owner: ["La chat si è autodistrutta", "Chi ha creato la stanza è uscito e non è rientrato in tempo."],
  idle: ["La chat si è autodistrutta", "Nessuno ha scritto per troppo tempo."],
  left: ["Sei uscito dalla chat", "Gli altri possono continuare a parlare."],
};

const [title, text] = REASONS[decodeURIComponent(location.hash.slice(1))] || REASONS.closed;
document.title = title;
document.getElementById("title").textContent = title;
document.getElementById("text").textContent =
  text + " La copia in questo browser è stata cancellata.";
