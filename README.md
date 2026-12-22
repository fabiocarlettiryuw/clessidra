# Clessidra

    .=========================.
    |_________________________|
     \   ciao!     ci sei?   /
      \  .:.:.:.:.:.:.:.:.  /
       \   .:.:.:.:.:.:.   /
        \    .:.:.:.:.    /
         \     .:.:.     /          C L E S S I D R A
          \      .      /           -----------------
           )     :     (            la chat che svanisce
          /      .      \           quando la chiudi
         /       :       \
        /        .        \         by ryuw
       /        .:.        \
      /       .:.:.:.       \
     /      .:.:.:.:.:.      \
    |____.:.:.:.:.:.:.:.:.____|
    '========================='

Estensione Firefox per chat di gruppo temporanee. Usa la webchat pubblica di
[Libera.Chat](https://libera.chat) (KiwiIRC): non serve nessun server proprio.

> **Stato: in sviluppo (0.2.1).** Si installa solo come componente temporaneo,
> perché non è ancora firmata da Mozilla: sparisce al riavvio di Firefox.

## Installazione

Serve Firefox 142 o successivo per computer.

1. Scarica il codice da GitHub con **Code > Download ZIP** ed estrailo.
2. Apri `about:debugging#/runtime/this-firefox`.
3. Premi **Carica componente aggiuntivo temporaneo** e scegli `manifest.json`.

## Uso

1. Apri il popup, scegli un nick e premi **Crea una nuova stanza**.
2. Nella webchat premi il pulsante di avvio per collegarti.
3. Premi **Copia codice** e mandalo agli altri, che lo incollano nel loro popup.

**Copia link web** serve per chi non ha l'estensione: può partecipare, ma la sua
copia della chat non si cancella da sola.

## Quando si autodistrugge

| Evento | Effetto |
|---|---|
| "Chiudi per tutti" (solo chi ha creato la stanza) | Tutti i browser con l'estensione cancellano la chat; gli altri vengono espulsi |
| Chi ha creato la stanza esce o perde la connessione | Gli altri hanno 60 secondi, poi la chat si cancella |
| 30 minuti senza messaggi | Avviso di 60 secondi, poi la chat si cancella |
| "Esci e cancella" o chiusura della scheda | Si cancella solo la propria copia |
| Crash o riavvio di Firefox | I resti vengono cancellati all'avvio successivo |

I tempi si cambiano in `common.js`.

## Come funziona

- **Contenitore usa e getta:** ogni stanza si apre in un contenitore Firefox
  dedicato. Rimuovendolo, Firefox cancella localStorage, cookie, IndexedDB e
  cache della chat. Si chiudono anche i link aperti dalla chat.
- **Nome della stanza:** è l'hash di un segreto casuale (`##cls-` + 100 bit).
  Per chiudere la stanza si pubblica il segreto, che gli altri verificano:
  un partecipante non può falsificare il segnale.
- **Scheda normale, non iframe:** Libera.Chat non permette di includere la
  webchat in altre pagine. L'estensione la apre in una scheda e aggiunge in alto
  la propria barra. La stanza non compare nell'indirizzo né nella cronologia.
- **Stanza, nick e segreto** stanno in `storage.session`, cioè in RAM.

## Limiti

- **Nessuna cifratura end-to-end.** Chi gestisce Libera.Chat può leggere i
  messaggi. Non usarla per password, dati sanitari o informazioni riservate.
- Gli altri partecipanti possono copiare i messaggi, fotografare lo schermo o
  usare un client IRC che registra tutto.
- Chiunque abbia il codice può entrare.
- La webchat scrive temporaneamente la chat sul disco. Dopo la cancellazione
  possono restare tracce nei blocchi liberi, nello swap o nei backup: usa la
  cifratura del disco.
- La chiusura per tutti usa le API interne di KiwiIRC. Se cambiano,
  l'estensione lo segnala e cancella solo la copia locale.

## Permessi

| Permesso | Motivo |
|---|---|
| `contextualIdentities`, `cookies` | Creare e rimuovere il contenitore usa e getta |
| `scripting` e `web.libera.chat` | Rilevare entrate e uscite, inviare il segnale di chiusura |
| `storage` | Stanza corrente (in RAM) e ID dei contenitori da ripulire dopo un crash |

## In English

Firefox extension for temporary group chats on the public Libera.Chat webchat.
Each room lives in a disposable container: when the chat ends, its data is
removed from the browser. The room creator can close it for everyone using the
extension. Messages are **not** end-to-end encrypted, and other participants can
always copy them.

## Licenza

GPL 3.0, vedi `LICENSE`. Progetto di Fabio Carletti, indipendente: non è
affiliato né approvato da Libera.Chat, KiwiIRC o Mozilla.
