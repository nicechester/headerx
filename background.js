async function buildRules(headers, urlFilter) {
  if (!headers || headers.length === 0) {
    return [];
  }

  const requestHeaders = headers.map(h => ({
    header: h.name,
    operation: "set",
    value: h.value
  }));

  // No urlFilter means the rule matches every URL
  const condition = {
    resourceTypes: ["main_frame", "sub_frame", "xmlhttprequest", "ping"]
  };
  if (urlFilter) {
    condition.urlFilter = urlFilter;
  }

  return [
    {
      id: 1,
      priority: 1,
      action: {
        type: "modifyHeaders",
        requestHeaders
      },
      condition
    }
  ];
}

async function applyRules(headers, urlFilter) {
  const rules = await buildRules(headers, urlFilter);
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const existingIds = existingRules.map(rule => rule.id);

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existingIds,
    addRules: rules
  });

  console.log(`Applied ${rules.length} rule(s) with ${headers?.length || 0} header(s)`);
}

chrome.runtime.onInstalled.addListener(async () => {
  const { headers = [], urlFilter = "" } = await chrome.storage.local.get([
    "headers",
    "urlFilter"
  ]);
  await applyRules(headers, urlFilter);
});

chrome.runtime.onMessage.addListener(async (message, sender, sendResponse) => {
  if (message.action === "updateRules") {
    await chrome.storage.local.set({
      headers: message.headers,
      urlFilter: message.urlFilter
    });
    await applyRules(message.headers, message.urlFilter);
    sendResponse({ success: true });
  }
});
