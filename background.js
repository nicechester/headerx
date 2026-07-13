function buildRules(headers, enabled) {
  // Per-header flag: enabled defaults to true unless explicitly false
  const active = (headers || []).filter(h => h.enabled !== false);

  if (!enabled || active.length === 0) {
    return [];
  }

  const requestHeaders = active.map(h => ({
    header: h.name,
    operation: "set",
    value: h.value
  }));

  return [
    {
      id: 1,
      priority: 1,
      action: {
        type: "modifyHeaders",
        requestHeaders
      },
      condition: {
        // No urlFilter: matches every URL while enabled
        resourceTypes: ["main_frame", "sub_frame", "xmlhttprequest", "ping"]
      }
    }
  ];
}

async function applyRules(headers, enabled) {
  const rules = buildRules(headers, enabled);
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const existingIds = existingRules.map(rule => rule.id);

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existingIds,
    addRules: rules
  });

  console.log(
    enabled
      ? `HeaderX on: injecting ${rules[0]?.action.requestHeaders.length || 0} header(s)`
      : "HeaderX off: no headers injected"
  );
}

chrome.runtime.onInstalled.addListener(async () => {
  const { headers = [], enabled = false } = await chrome.storage.local.get([
    "headers",
    "enabled"
  ]);
  await applyRules(headers, enabled);
});

chrome.runtime.onMessage.addListener(async (message, sender, sendResponse) => {
  if (message.action === "updateRules") {
    await chrome.storage.local.set({
      headers: message.headers,
      enabled: message.enabled
    });
    await applyRules(message.headers, message.enabled);
    sendResponse({ success: true });
  }
});
