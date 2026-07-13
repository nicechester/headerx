const headersList = document.getElementById("headersList");
const headerNameInput = document.getElementById("headerName");
const headerValueInput = document.getElementById("headerValue");
const addBtn = document.getElementById("addBtn");
const saveBtn = document.getElementById("saveBtn");
const urlFilterInput = document.getElementById("urlFilter");
const statusDiv = document.getElementById("status");
const profileSelect = document.getElementById("profileSelect");
const profileNameInput = document.getElementById("profileName");
const saveProfileBtn = document.getElementById("saveProfileBtn");
const loadProfileBtn = document.getElementById("loadProfileBtn");
const deleteProfileBtn = document.getElementById("deleteProfileBtn");
const jsonBox = document.getElementById("jsonBox");
const importJsonBtn = document.getElementById("importJsonBtn");
const exportJsonBtn = document.getElementById("exportJsonBtn");

let headers = [];
let editingIndex = null;
let profiles = {};

async function loadState() {
  const { headers: saved = [], urlFilter = "", profiles: savedProfiles = {} } =
    await chrome.storage.local.get(["headers", "urlFilter", "profiles"]);
  headers = saved;
  profiles = savedProfiles;
  urlFilterInput.value = urlFilter;
  renderHeaders();
  renderProfiles();
}

function renderProfiles() {
  profileSelect.innerHTML = '<option value="">— saved profiles —</option>';
  Object.keys(profiles).sort().forEach(name => {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = `${name} (${profiles[name].headers.length} header${profiles[name].headers.length === 1 ? "" : "s"})`;
    profileSelect.appendChild(opt);
  });
}

function renderHeaders() {
  headersList.innerHTML = "";

  if (headers.length === 0) {
    headersList.innerHTML = '<div style="padding: 12px; color: #999; font-size: 12px;">No headers added yet</div>';
    return;
  }

  headers.forEach((header, index) => {
    const item = document.createElement("div");
    item.className = "header-item" + (editingIndex === index ? " edit-mode" : "");

    if (editingIndex === index) {
      // Edit mode
      item.innerHTML = `
        <div class="edit-inputs">
          <input type="text" class="edit-name" value="${escapeHtml(header.name)}" placeholder="Header name">
          <input type="text" class="edit-value" value="${escapeHtml(header.value)}" placeholder="Header value">
        </div>
        <div class="edit-buttons">
          <button class="save" data-index="${index}">Save</button>
          <button class="cancel" data-index="${index}">Cancel</button>
        </div>
      `;
    } else {
      // View mode
      item.innerHTML = `
        <div class="header-item-info">
          <div class="header-item-name">${escapeHtml(header.name)}</div>
          <div class="header-item-value">${escapeHtml(header.value)}</div>
        </div>
        <div style="display: flex; gap: 8px;">
          <button class="edit" data-index="${index}">Edit</button>
          <button class="delete" data-index="${index}">Remove</button>
        </div>
      `;
    }

    headersList.appendChild(item);
  });

  // Attach event listeners
  document.querySelectorAll("button.delete").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const index = parseInt(e.target.dataset.index);
      headers.splice(index, 1);
      editingIndex = null;
      renderHeaders();
    });
  });

  document.querySelectorAll("button.edit").forEach(btn => {
    btn.addEventListener("click", (e) => {
      editingIndex = parseInt(e.target.dataset.index);
      renderHeaders();
      setTimeout(() => {
        document.querySelector(".edit-name").focus();
      }, 0);
    });
  });

  document.querySelectorAll("button.save").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const index = parseInt(e.target.dataset.index);
      const newName = document.querySelector(".edit-name").value.trim();
      const newValue = document.querySelector(".edit-value").value.trim();

      if (!newName || !newValue) {
        showStatus("Header name and value required", "error");
        return;
      }

      headers[index] = { name: newName, value: newValue };
      editingIndex = null;
      renderHeaders();
      showStatus("Header updated", "success");
    });
  });

  document.querySelectorAll("button.cancel").forEach(btn => {
    btn.addEventListener("click", () => {
      editingIndex = null;
      renderHeaders();
    });
  });
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

addBtn.addEventListener("click", () => {
  const name = headerNameInput.value.trim();
  const value = headerValueInput.value.trim();

  if (!name || !value) {
    showStatus("Header name and value required", "error");
    return;
  }

  headers.push({ name, value });
  headerNameInput.value = "";
  headerValueInput.value = "";
  renderHeaders();
  showStatus("Header added", "success");
});

headerNameInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") addBtn.click();
});

headerValueInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") addBtn.click();
});

saveBtn.addEventListener("click", async () => {
  const urlFilter = urlFilterInput.value.trim();

  chrome.runtime.sendMessage(
    {
      action: "updateRules",
      headers,
      urlFilter
    },
    (response) => {
      if (response && response.success) {
        showStatus(
          `Applied ${headers.length} header(s) to ${urlFilter ? `"${urlFilter}"` : "all URLs"}`,
          "success"
        );
      }
    }
  );
});

// --- Profiles ---

saveProfileBtn.addEventListener("click", async () => {
  const name = profileNameInput.value.trim() || profileSelect.value;

  if (!name) {
    showStatus("Enter a profile name (or select one to overwrite)", "error");
    return;
  }

  profiles[name] = {
    headers: [...headers],
    urlFilter: urlFilterInput.value.trim()
  };
  await chrome.storage.local.set({ profiles });
  profileNameInput.value = "";
  renderProfiles();
  profileSelect.value = name;
  showStatus(`Profile "${name}" saved`, "success");
});

loadProfileBtn.addEventListener("click", () => {
  const name = profileSelect.value;

  if (!name || !profiles[name]) {
    showStatus("Select a profile to load", "error");
    return;
  }

  headers = [...profiles[name].headers];
  urlFilterInput.value = profiles[name].urlFilter || "";
  editingIndex = null;
  renderHeaders();
  showStatus(`Profile "${name}" loaded — click Save & Apply Rules to activate`, "success");
});

deleteProfileBtn.addEventListener("click", async () => {
  const name = profileSelect.value;

  if (!name || !profiles[name]) {
    showStatus("Select a profile to delete", "error");
    return;
  }

  delete profiles[name];
  await chrome.storage.local.set({ profiles });
  renderProfiles();
  showStatus(`Profile "${name}" deleted`, "success");
});

// --- JSON import / export ---

exportJsonBtn.addEventListener("click", () => {
  jsonBox.value = JSON.stringify(
    { urlFilter: urlFilterInput.value.trim(), headers },
    null,
    2
  );
  showStatus("Exported current set — copy the JSON below", "success");
});

importJsonBtn.addEventListener("click", () => {
  const text = jsonBox.value.trim();

  if (!text) {
    showStatus("Paste JSON into the box first", "error");
    return;
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    showStatus(`Invalid JSON: ${err.message}`, "error");
    return;
  }

  // Accepted formats:
  //   [{"name": "X", "value": "y"}, ...]
  //   {"urlFilter": "...", "headers": [{"name": "X", "value": "y"}, ...]}
  //   {"X-Header": "value", ...}
  let imported;
  if (Array.isArray(parsed)) {
    imported = parsed;
  } else if (parsed && Array.isArray(parsed.headers)) {
    imported = parsed.headers;
    if (typeof parsed.urlFilter === "string") {
      urlFilterInput.value = parsed.urlFilter;
    }
  } else if (parsed && typeof parsed === "object") {
    imported = Object.entries(parsed).map(([name, value]) => ({
      name,
      value: String(value)
    }));
  } else {
    showStatus("Unrecognized JSON format", "error");
    return;
  }

  const valid = imported.filter(
    h => h && typeof h.name === "string" && h.name.trim() && h.value !== undefined
  );

  if (valid.length === 0) {
    showStatus("No valid headers found in JSON", "error");
    return;
  }

  headers = valid.map(h => ({ name: h.name.trim(), value: String(h.value) }));
  editingIndex = null;
  renderHeaders();
  showStatus(
    `Imported ${headers.length} header(s) — click Save & Apply Rules to activate`,
    "success"
  );
});

function showStatus(message, type) {
  statusDiv.textContent = message;
  statusDiv.className = `status ${type}`;
  setTimeout(() => {
    statusDiv.className = "status";
  }, 3000);
}

loadState();
