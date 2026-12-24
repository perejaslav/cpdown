// Opens an AI chat for the "Для ИИ" menu and puts the text into its message box.
(() => {
  const sites = self.CPDOWN_CONFIG.aiSites;

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== "OPEN_AI_CHAT") return;
    const site = sites.find((item) => item.id === message.siteId);
    if (!site) return;
    openChat(site, message.text, message.paste, sender.tab)
      .catch((error) => console.error("[cpdown] AI chat failed:", error));
    sendResponse({ ok: true });
  });

  async function openChat(site, text, paste, sourceTab) {
    const options = { url: site.url, active: true };
    if (sourceTab) Object.assign(options, { index: sourceTab.index + 1, windowId: sourceTab.windowId });
    const tab = await chrome.tabs.create(options);
    if (!paste) return;

    let result = null;
    // A sign-in check may reload the page in the middle of the attempt
    for (let attempt = 1; attempt <= 3 && !result; attempt++) {
      await waitForLoad(tab.id);
      if (!(await isSiteOpen(tab.id, site))) break;
      try {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content-scripts/ai-paste.js"] });
        const [injection] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: (value, selector) => window.__cpdownPasteIntoChat(value, selector),
          args: [text, site.input || ""]
        });
        result = injection?.result || null;
      } catch (error) {
        console.warn("[cpdown] AI paste attempt", attempt, error?.message);
      }
    }
    if (result?.ok) return;

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["shared-config.js", "content-scripts/toast-overlay.js"]
    });
    await chrome.tabs.sendMessage(tab.id, {
      type: "SHOW_TRANSCRIPT_TOAST",
      payload: {
        error: "Не получилось вставить текст. Он в буфере обмена: войдите в чат, если нужно, щёлкните по полю и нажмите Ctrl+V (⌘V на Mac).",
        debug: result?.debug || ["site: " + site.id, "page was not ready"]
      }
    });
  }

  // The text goes only to the chosen site, not to a sign-in page it may redirect to
  async function isSiteOpen(tabId, site) {
    const tab = await chrome.tabs.get(tabId);
    try { return new URL(tab.url).hostname === new URL(site.url).hostname; } catch { return false; }
  }

  function waitForLoad(tabId) {
    return new Promise((resolve) => {
      const timer = setTimeout(finish, 15000);
      function finish() {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(onUpdated);
        resolve();
      }
      function onUpdated(id, change) {
        if (id === tabId && change.status === "complete") finish();
      }
      chrome.tabs.onUpdated.addListener(onUpdated);
      chrome.tabs.get(tabId).then((tab) => { if (tab.status === "complete") finish(); }, finish);
    });
  }
})();
