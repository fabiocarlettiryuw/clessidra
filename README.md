# Clessidra

    .=========================.
    |_________________________|
     \   Clessidra project   /
      \  .:.:.:.:.:.:.:.:.  /
       \   .:.:.:.:.:.:.   /
        \    .:.:.:.:.    /
         \     .:.:.     /          C L E S S I D R A
          \      .      /           -----------------
           )     :     (            la chat che svanisce
          /      .      \           quando la chiudi
         /       :       \
        /        .        \         by Fabio C. aka ryuw
       /        .:.        \
      /       .:.:.:.       \
     /      .:.:.:.:.:.      \
    |____.:.:.:.:.:.:.:.:.____|
    '========================='

Estensione per Firefox che crea chat di gruppo temporanee: quando chiudi la
stanza, la conversazione viene cancellata dal browser. Open source, senza
account e senza server da gestire. Progetto di Fabio Carletti.

> **Stato: in sviluppo (0.2.1).** Si installa solo come componente temporaneo,
> perché non è ancora firmata da Mozilla: sparisce al riavvio di Firefox.
>
> **I messaggi non sono cifrati end-to-end.** Leggi "Quando non usarla".

## Lo scopo

Molte conversazioni servono per pochi minuti, ma restano per anni in cronologie,
backup e telefoni. Clessidra nasce per le chat che non hanno motivo di restare:
si apre una stanza, si parla, si chiude, e nel browser non rimane la
conversazione.

L'idea è la minimizzazione dei dati: ciò che non viene conservato non può essere
perso, rubato o letto per sbaglio mesi dopo.

## I vantaggi

- **Si cancella da sola:** alla chiusura, dopo 30 minuti di silenzio o quando
  esce chi ha creato la stanza.
- **Si chiude per tutti:** chi ha creato la stanza la distrugge in tutti i
  browser che usano l'estensione, non solo nel proprio.
- **Nessun account:** bastano un nick e un codice d'invito.
- **Nessun server da gestire:** usa la webchat pubblica di
  [Libera.Chat](https://libera.chat), basata su KiwiIRC.
- **Isolata dal resto:** ogni stanza vive in un contenitore Firefox usa e getta,
  separato dai tuoi cookie e dai tuoi accessi.
- **Fuori dalla cronologia:** il nome della stanza non compare nell'indirizzo.
- **Resiste ai crash:** se Firefox si blocca, i resti vengono cancellati al
  riavvio.
- **Verificabile:** il codice è piccolo, leggibile e senza librerie esterne.

## Quando usarla

- Coordinarsi al volo durante un evento, una riunione o un intervento.
- Domande e risposte in un corso o in un laboratorio, da chiudere a fine lezione.
- Confronti veloci tra chi collabora a un progetto open source.
- Parlare con persone con cui non vuoi scambiare numero di telefono o contatti.
- Lavorare da un computer condiviso senza lasciare la conversazione nel browser.

## Quando non usarla

- **Password, chiavi, dati sanitari o di clienti, risultati di pentest:** chi
  gestisce Libera.Chat può leggere i messaggi.
- **Comunicazioni da conservare** per legge, contratto o come prova.
- **Se ti serve l'anonimato:** la rete vede il tuo indirizzo IP.
- **Con persone di cui non ti fidi:** chiunque può copiare i messaggi o
  fotografare lo schermo.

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
| "Chiudi per tutti" (solo chi ha creato la stanza) | I browser con l'estensione cancellano la chat; gli altri vengono espulsi |
| Chi ha creato la stanza esce o perde la connessione | Gli altri hanno 60 secondi, poi la chat si cancella |
| 30 minuti senza messaggi | Avviso di 60 secondi, poi la chat si cancella |
| "Esci e cancella" o chiusura della scheda | Si cancella solo la propria copia |
| Crash o riavvio di Firefox | I resti vengono cancellati all'avvio successivo |

I tempi si cambiano in `common.js`.

## Come funziona

- **Contenitore usa e getta:** rimuovendolo, Firefox cancella localStorage,
  cookie, IndexedDB e cache della chat. Si chiudono anche i link aperti dalla
  chat.
- **Nome della stanza:** è l'hash di un segreto casuale (`##cls-` + 100 bit).
  Per chiudere la stanza si pubblica il segreto, che gli altri verificano: un
  partecipante non può falsificare il segnale.
- **Scheda normale, non iframe:** Libera.Chat non permette di includere la
  webchat in altre pagine. L'estensione la apre in una scheda e aggiunge in alto
  la propria barra.
- **Stanza, nick e segreto** stanno in `storage.session`, cioè in RAM.

## Limiti tecnici

- La webchat scrive temporaneamente la chat sul disco. Dopo la cancellazione
  possono restare tracce nei blocchi liberi, nello swap o nei backup: usa la
  cifratura del disco.
- Chiunque abbia il codice può entrare.
- La chiusura per tutti usa le API interne di KiwiIRC. Se cambiano, l'estensione
  lo segnala e cancella solo la copia locale.

## Permessi

| Permesso | Motivo |
|---|---|
| `contextualIdentities`, `cookies` | Creare e rimuovere il contenitore usa e getta |
| `scripting` e `web.libera.chat` | Rilevare entrate e uscite, inviare il segnale di chiusura |
| `storage` | Stanza corrente (in RAM) e ID dei contenitori da ripulire dopo un crash |

## In English

**Clessidra** ("hourglass") is a Firefox extension for temporary group chats:
when you close the room, the conversation is erased from the browser.

**Purpose.** Many conversations matter for a few minutes but stay in histories
and backups for years. Clessidra is for chats that have no reason to stay.

**Benefits.** No account, no server to run, one disposable Firefox container per
room, automatic deletion after 30 idle minutes, cleanup after a crash, and a
"close for everyone" button for the room creator.

**Use it for** quick coordination at events or meetings, questions during a class
or lab, open source collaboration, and shared computers.

**Do not use it for** passwords, health or client data, pentest findings, records
you must keep, or anonymity. Messages are **not** end-to-end encrypted, the
network can see your IP address, and other participants can always copy them.

## Licenza

GPL 3.0, vedi `LICENSE`. Progetto di Fabio Carletti, indipendente: non è
affiliato né approvato da Libera.Chat, KiwiIRC o Mozilla.
