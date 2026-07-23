const INACTIVE_ICONS = {
  16: "icons/icon-16.png",
  32: "icons/icon-32.png",
  48: "icons/icon-48.png"
};

const ACTIVE_ICONS = {
  16: "icons/icon-active-16.png",
  32: "icons/icon-active-32.png",
  48: "icons/icon-active-48.png"
};

const BADGE_ACTIVE_COLOR = "#22c55e";

function countActiveHeaders(headers, enabled) {
  if (!enabled) {
    return 0;
  }
  return (headers || []).filter(h => h.enabled !== false).length;
}

async function updateToolbarIndicator(headers, enabled) {
  const activeCount = countActiveHeaders(headers, enabled);

  if (!enabled) {
    await chrome.action.setIcon({ path: INACTIVE_ICONS });
    await chrome.action.setBadgeText({ text: "" });
    await chrome.action.setTitle({ title: "HeaderX — off" });
    return;
  }

  await chrome.action.setIcon({ path: ACTIVE_ICONS });
  await chrome.action.setBadgeBackgroundColor({ color: BADGE_ACTIVE_COLOR });
  await chrome.action.setBadgeText({
    text: activeCount > 0 ? String(activeCount) : ""
  });
  await chrome.action.setTitle({
    title: activeCount > 0
      ? `HeaderX — ${activeCount} header${activeCount === 1 ? "" : "s"} active`
      : "HeaderX — on (no headers)"
  });
}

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

  await updateToolbarIndicator(headers, enabled);
}

async function restoreToolbarIndicator() {
  const { headers = [], enabled = false } = await chrome.storage.local.get([
    "headers",
    "enabled"
  ]);
  await updateToolbarIndicator(headers, enabled);
}

chrome.runtime.onStartup.addListener(() => {
  restoreToolbarIndicator().catch(err => {
    console.error("HeaderX indicator restore failed:", err);
  });
});

restoreToolbarIndicator().catch(err => {
  console.error("HeaderX indicator restore failed:", err);
});

chrome.runtime.onInstalled.addListener(async () => {
  const { headers = [], enabled = false } = await chrome.storage.local.get([
    "headers",
    "enabled"
  ]);
  await applyRules(headers, enabled);
});

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== "local" || (!changes.headers && !changes.enabled)) {
    return;
  }

  const { headers = [], enabled = false } = await chrome.storage.local.get([
    "headers",
    "enabled"
  ]);
  await updateToolbarIndicator(headers, enabled);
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
