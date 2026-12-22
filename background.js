"use strict";

/* Ogni stanza vive in un contenitore Firefox usa e getta. Rimuovendo il
   contenitore, Firefox cancella cookie, localStorage, IndexedDB e cache.

   - storage.local:   solo gli ID dei contenitori aperti, per ripulire dopo un crash
   - storage.session: stanza, nick e segreto; sta in RAM e non viene scritto su disco */

/* Le modifiche all'elenco passano da una coda, per non sovrascriversi. */
let queue = Promise.resolve();
function updateContainers(change) {
  queue = queue.then(async () => {
    const { containers = [] } = await browser.storage.local.get("containers");
    await browser.storage.local.set({ containers: change(containers) });
  }).catch(console.error);
  return queue;
}

async function openRoom({ room, nick, secret }) {
  const identity = await browser.contextualIdentities.create({
    name: CONFIG.containerName,
    color: "blue",
    icon: "fingerprint",
  });
  const store = identity.cookieStoreId;
  await updateContainers((list) => [...list, store]);
  try {
    await browser.storage.session.set({ [store]: { room, nick, secret: secret || null } });
    const tab = await browser.tabs.create({ url: "about:blank", cookieStoreId: store });
    await browser.storage.session.set({ ["tab-" + tab.id]: store });
    await browser.tabs.update(tab.id, { url: CONFIG.webchat + "/", loadReplace: true });
  } catch (error) {
    await wipe(store);
    throw error;
  }
}

/* Chiude le schede del contenitore e ne cancella tutti i dati. */
async function wipe(store) {
  const all = await browser.storage.session.get(null);
  const keys = Object.keys(all).filter((key) => key === store || all[key] === store);
  await browser.storage.session.remove(keys);
  try {
    // Prima le schede: una pagina ancora viva potrebbe riscrivere dei dati.
    const tabs = await browser.tabs.query({ cookieStoreId: store });
    await browser.tabs.remove(tabs.map((tab) => tab.id));
    await browser.contextualIdentities.remove(store);
  } catch (error) {
    // Se il contenitore esiste ancora, resta in elenco e si ritenta all'avvio.
    const left = await browser.contextualIdentities.query({ name: CONFIG.containerName });
    if (left.some((identity) => identity.cookieStoreId === store)) {
      console.error("Contenitore non rimosso", store, error);
      return;
    }
  }
  await updateContainers((list) => list.filter((item) => item !== store));
}

async function destroy(store, reason, showNotice) {
  if (showNotice) {
    await browser.tabs.create({ url: "fine.html#" + encodeURIComponent(reason) });
  }
  await wipe(store);
}

/* Dopo un crash o un riavvio non deve sopravvivere nessuna stanza. */
async function wipeLeftovers() {
  await queue;
  const { containers = [] } = await browser.storage.local.get("containers");
  const live = await browser.storage.session.get(containers);
  for (const store of containers) {
    if (!live[store]) {
      await wipe(store);
    }
  }
}

browser.runtime.onStartup.addListener(wipeLeftovers);
browser.runtime.onInstalled.addListener(wipeLeftovers);

browser.tabs.onRemoved.addListener(async (tabId) => {
  const key = "tab-" + tabId;
  const store = (await browser.storage.session.get(key))[key];
  if (store) {
    await wipe(store);
  }
});

/* La webchat si apre come scheda normale, perché il sito non permette di essere
   incluso in altre pagine. Qui si aggiungono la barra e il ponte. */
async function attach(tabId, store) {
  const { [store]: session } = await browser.storage.session.get(store);
  if (!session) {
    return;
  }
  await browser.storage.session.set({ ["ready-" + tabId]: store });
  await browser.scripting.executeScript({ target: { tabId }, files: ["common.js", "bar.js"] });
  await browser.scripting.executeScript({
    target: { tabId },
    world: "MAIN",
    func: chatBridge,
    args: [session.room, session.nick],
  });
}

/* Se la scheda passa a un altro sito, la chat è finita. Ricaricarla è permesso.
   L'indirizzo dei siti esterni non è visibile all'estensione: basta che sia cambiato. */
browser.tabs.onUpdated.addListener(async (tabId, change, tab) => {
  if (change.status !== "complete") {
    return;
  }
  const keys = await browser.storage.session.get(["tab-" + tabId, "ready-" + tabId]);
  const store = keys["tab-" + tabId];
  if (!store) {
    return;
  }
  if (tab.url && tab.url.startsWith(CONFIG.webchat + "/")) {
    await attach(tabId, store);
  } else if (keys["ready-" + tabId]) {
    await wipe(store);
  }
});

/* La barra gira dentro la webchat: può chiedere solo la propria stanza e la
   propria distruzione. Aprire stanze è riservato alle pagine dell'estensione. */
async function fromBar(message, tabId) {
  const key = "tab-" + tabId;
  const store = (await browser.storage.session.get(key))[key];
  if (!store) {
    return null;
  }
  if (message.type === "session") {
    return (await browser.storage.session.get(store))[store] || null;
  }
  if (message.type === "destroy") {
    await destroy(store, message.reason, true);
  }
  return null;
}

browser.runtime.onMessage.addListener((message, sender) => {
  const ownPage = (sender.url || "").startsWith(browser.runtime.getURL(""));
  if (message.type === "open") {
    return ownPage ? openRoom(message) : undefined;
  }
  return sender.tab && sender.frameId === 0 ? fromBar(message, sender.tab.id) : undefined;
});
