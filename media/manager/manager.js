(function () {
  const vscode = acquireVsCodeApi();
  const state = {
    buttons: [],
    tasks: [],
    vscodeCommands: [],
    collapsed: false,
    strings: {},
    openId: null,
    dragId: null,
    selectedCommand: "",
  };

  const els = {
    title: document.getElementById("title"),
    subtitle: document.getElementById("subtitle"),
    addTask: document.getElementById("addTask"),
    addShell: document.getElementById("addShell"),
    addVscode: document.getElementById("addVscode"),
    collapseToggle: document.getElementById("collapseToggle"),
    collapseLabel: document.getElementById("collapseLabel"),
    list: document.getElementById("list"),
    empty: document.getElementById("empty"),
    taskOverlay: document.getElementById("taskOverlay"),
    taskTitle: document.getElementById("taskTitle"),
    taskList: document.getElementById("taskList"),
    taskEmpty: document.getElementById("taskEmpty"),
    taskCancel: document.getElementById("taskCancel"),
    taskConfirm: document.getElementById("taskConfirm"),
    shellOverlay: document.getElementById("shellOverlay"),
    shellTitle: document.getElementById("shellTitle"),
    shellLabel: document.getElementById("shellLabel"),
    shellCommand: document.getElementById("shellCommand"),
    shellCommandHint: document.getElementById("shellCommandHint"),
    shellLabelInput: document.getElementById("shellLabelInput"),
    shellCommandInput: document.getElementById("shellCommandInput"),
    shellCancel: document.getElementById("shellCancel"),
    shellConfirm: document.getElementById("shellConfirm"),
    vscodeOverlay: document.getElementById("vscodeOverlay"),
    vscodeTitle: document.getElementById("vscodeTitle"),
    vscodeLabel: document.getElementById("vscodeLabel"),
    vscodeSearchLabel: document.getElementById("vscodeSearchLabel"),
    vscodeLabelInput: document.getElementById("vscodeLabelInput"),
    vscodeSearchInput: document.getElementById("vscodeSearchInput"),
    vscodeList: document.getElementById("vscodeList"),
    vscodeEmpty: document.getElementById("vscodeEmpty"),
    vscodeCancel: document.getElementById("vscodeCancel"),
    vscodeConfirm: document.getElementById("vscodeConfirm"),
  };

  function t(key) {
    return state.strings[key] || key;
  }

  function post(message) {
    vscode.postMessage(message);
  }

  function applyStrings() {
    els.title.textContent = t("title");
    els.subtitle.textContent = t("subtitle");
    els.addTask.textContent = t("addTask");
    els.addShell.textContent = t("addShell");
    els.addVscode.textContent = t("addVscode");
    els.collapseLabel.textContent = t("collapse");
    els.empty.textContent = t("empty");
    els.taskTitle.textContent = t("pickTasks");
    els.taskEmpty.textContent = t("noTasks");
    els.taskCancel.textContent = t("cancel");
    els.taskConfirm.textContent = t("addSelected");
    els.shellTitle.textContent = t("addShell");
    els.shellLabel.textContent = t("label");
    els.shellCommand.textContent = t("command");
    els.shellCommandHint.textContent = t("commandHint");
    els.shellCancel.textContent = t("cancel");
    els.shellConfirm.textContent = t("create");
    els.vscodeTitle.textContent = t("pickVscode");
    els.vscodeLabel.textContent = t("label");
    els.vscodeSearchLabel.textContent = t("searchCommands");
    els.vscodeEmpty.textContent = t("noCommands");
    els.vscodeCancel.textContent = t("cancel");
    els.vscodeConfirm.textContent = t("create");
  }

  function render() {
    applyStrings();
    els.collapseToggle.checked = Boolean(state.collapsed);
    els.list.innerHTML = "";
    els.empty.hidden = state.buttons.length > 0;

    state.buttons.forEach((button) => {
      els.list.appendChild(renderCard(button));
    });
  }

  function badgeFor(button) {
    if (button.kind === "shell") {
      return t("shellBadge");
    }
    if (button.kind === "vscode") {
      return t("vscodeBadge");
    }
    return t("taskBadge");
  }

  function detailFor(button) {
    if (button.kind === "shell") {
      return button.command || t("noCommand");
    }
    if (button.kind === "vscode") {
      return button.command || t("noCommand");
    }
    return [button.source, button.folderName].filter(Boolean).join(" · ");
  }

  function renderCard(button) {
    const card = document.createElement("article");
    card.className = "card" + (state.openId === button.id ? " open" : "");
    card.draggable = true;
    card.dataset.id = button.id;

    const commandEditor =
      button.kind === "shell"
        ? `<div class="field full">
                <label>${escapeHtml(t("command"))}</label>
                <textarea data-field="command" rows="4">${escapeHtml(button.command || "")}</textarea>
                <small>${escapeHtml(t("commandHint"))}</small>
              </div>`
        : button.kind === "vscode"
          ? `<div class="field full">
                <label>${escapeHtml(t("command"))}</label>
                <input type="text" data-field="command" value="${escapeAttr(button.command || "")}" />
              </div>`
          : "";

    card.innerHTML = `
      <div class="card-main">
        <div class="handle" title="${escapeHtml(t("drag"))}">⋮⋮</div>
        <div class="swatch" style="background:${escapeHtml(button.color || "var(--vscode-descriptionForeground)")}"></div>
        <div class="meta">
          <strong>${escapeHtml(button.label || button.name)}${
            button.confirm ? `<span class="badge">${escapeHtml(t("confirmBadge"))}</span>` : ""
          }<span class="badge">${escapeHtml(badgeFor(button))}</span></strong>
          <span>${escapeHtml(detailFor(button))}</span>
        </div>
        <div class="row-actions">
          <button type="button" data-action="toggle">${escapeHtml(t("edit"))}</button>
          <button type="button" data-action="run">${escapeHtml(t("run"))}</button>
          <button type="button" class="danger" data-action="remove">${escapeHtml(t("remove"))}</button>
        </div>
      </div>
      <div class="editor">
        <div class="field">
          <label>${escapeHtml(t("label"))}</label>
          <input type="text" data-field="label" value="${escapeAttr(button.label || button.name)}" />
        </div>
        <div class="field">
          <label>${escapeHtml(t("color"))}</label>
          <label class="checkbox color-toggle">
            <input type="checkbox" data-field="useColor" ${button.color ? "checked" : ""} />
            ${escapeHtml(t("useColor"))}
          </label>
          <input type="color" data-field="color" value="${escapeAttr(button.color || "#4fc1ff")}" />
        </div>
        <label class="checkbox">
          <input type="checkbox" data-field="confirm" ${button.confirm ? "checked" : ""} />
          ${escapeHtml(t("confirm"))}
        </label>
        <div class="field full">
          <label>${escapeHtml(t("confirmMessage"))}</label>
          <input type="text" data-field="confirmMessage" value="${escapeAttr(button.confirmMessage || "")}" placeholder="${escapeAttr(
            t("confirmPlaceholder")
          )}" />
        </div>
        ${commandEditor}
        <div class="form-actions full">
          <button type="button" class="primary" data-action="save">${escapeHtml(t("save"))}</button>
          <button type="button" data-action="clearColor">${escapeHtml(t("clearColor"))}</button>
        </div>
      </div>
    `;

    card.addEventListener("dragstart", (event) => {
      state.dragId = button.id;
      card.classList.add("dragging");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", button.id);
    });
    card.addEventListener("dragend", () => {
      state.dragId = null;
      card.classList.remove("dragging");
      document.querySelectorAll(".card.drag-over").forEach((node) => node.classList.remove("drag-over"));
    });
    card.addEventListener("dragover", (event) => {
      event.preventDefault();
      card.classList.add("drag-over");
    });
    card.addEventListener("dragleave", () => {
      card.classList.remove("drag-over");
    });
    card.addEventListener("drop", (event) => {
      event.preventDefault();
      card.classList.remove("drag-over");
      const fromId = state.dragId || event.dataTransfer.getData("text/plain");
      if (!fromId || fromId === button.id) {
        return;
      }
      const ids = state.buttons.map((item) => item.id);
      const fromIndex = ids.indexOf(fromId);
      const toIndex = ids.indexOf(button.id);
      if (fromIndex < 0 || toIndex < 0) {
        return;
      }
      ids.splice(fromIndex, 1);
      ids.splice(toIndex, 0, fromId);
      post({ type: "reorder", ids });
    });

    card.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) {
        return;
      }
      const action = target.dataset.action;
      if (action === "toggle") {
        state.openId = state.openId === button.id ? null : button.id;
        render();
      } else if (action === "run") {
        post({ type: "run", id: button.id });
      } else if (action === "remove") {
        post({ type: "remove", id: button.id });
      } else if (action === "save") {
        saveCard(card, button);
      } else if (action === "clearColor") {
        post({ type: "update", id: button.id, patch: { color: null } });
      }
    });

    return card;
  }

  function saveCard(card, button) {
    const label = card.querySelector('[data-field="label"]');
    const color = card.querySelector('[data-field="color"]');
    const useColor = card.querySelector('[data-field="useColor"]');
    const confirm = card.querySelector('[data-field="confirm"]');
    const confirmMessage = card.querySelector('[data-field="confirmMessage"]');
    const command = card.querySelector('[data-field="command"]');
    const patch = {
      label: label instanceof HTMLInputElement ? label.value : button.label,
      color:
        useColor instanceof HTMLInputElement && useColor.checked && color instanceof HTMLInputElement
          ? color.value
          : null,
      confirm: confirm instanceof HTMLInputElement ? confirm.checked : button.confirm,
      confirmMessage: confirmMessage instanceof HTMLInputElement ? confirmMessage.value : "",
    };
    if (command instanceof HTMLInputElement || command instanceof HTMLTextAreaElement) {
      patch.command = command.value;
    }
    post({ type: "update", id: button.id, patch });
  }

  function openTaskDialog() {
    els.taskList.innerHTML = "";
    const available = state.tasks.filter((task) => !task.pinned);
    els.taskEmpty.hidden = available.length > 0;
    available.forEach((task) => {
      const row = document.createElement("label");
      row.className = "task-item";
      row.innerHTML = `
        <input type="checkbox" value="${escapeAttr(task.id)}" />
        <span>
          ${escapeHtml(task.name)}
          <small>${escapeHtml([task.source, task.folderName].filter(Boolean).join(" · "))}</small>
        </span>
      `;
      els.taskList.appendChild(row);
    });
    els.taskOverlay.classList.add("open");
  }

  function selectedTaskIds() {
    return [...els.taskList.querySelectorAll("input[type=checkbox]:checked")].map((input) => input.value);
  }

  function openShellDialog() {
    els.shellLabelInput.value = "";
    els.shellCommandInput.value = "";
    els.shellOverlay.classList.add("open");
    els.shellLabelInput.focus();
  }

  function openVscodeDialog() {
    els.vscodeLabelInput.value = "";
    els.vscodeSearchInput.value = "";
    state.selectedCommand = "";
    renderVscodeCommands();
    els.vscodeOverlay.classList.add("open");
    els.vscodeSearchInput.focus();
  }

  function renderVscodeCommands() {
    const query = els.vscodeSearchInput.value.trim().toLowerCase();
    const matches = state.vscodeCommands.filter((command) => command.toLowerCase().includes(query)).slice(0, 200);
    els.vscodeList.innerHTML = "";
    els.vscodeEmpty.hidden = matches.length > 0;
    matches.forEach((command) => {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "command-item" + (state.selectedCommand === command ? " selected" : "");
      row.textContent = command;
      row.addEventListener("click", () => {
        state.selectedCommand = command;
        if (!els.vscodeLabelInput.value.trim()) {
          els.vscodeLabelInput.value = command;
        }
        renderVscodeCommands();
      });
      els.vscodeList.appendChild(row);
    });
  }

  function closeDialogs() {
    els.taskOverlay.classList.remove("open");
    els.shellOverlay.classList.remove("open");
    els.vscodeOverlay.classList.remove("open");
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/'/g, "&#39;");
  }

  els.addTask.addEventListener("click", () => {
    post({ type: "refreshTasks" });
    openTaskDialog();
  });
  els.addShell.addEventListener("click", openShellDialog);
  els.addVscode.addEventListener("click", () => {
    post({ type: "refreshCommands" });
    openVscodeDialog();
  });
  els.collapseToggle.addEventListener("change", () => {
    post({ type: "setCollapsed", collapsed: els.collapseToggle.checked });
  });
  els.taskCancel.addEventListener("click", closeDialogs);
  els.shellCancel.addEventListener("click", closeDialogs);
  els.vscodeCancel.addEventListener("click", closeDialogs);
  els.taskConfirm.addEventListener("click", () => {
    const ids = selectedTaskIds();
    if (ids.length > 0) {
      post({ type: "addTasks", ids });
    }
    closeDialogs();
  });
  els.shellConfirm.addEventListener("click", () => {
    const command = els.shellCommandInput.value.trim();
    if (!command) {
      els.shellCommandInput.focus();
      return;
    }
    post({
      type: "addShell",
      label: els.shellLabelInput.value.trim(),
      command,
    });
    closeDialogs();
  });
  els.vscodeConfirm.addEventListener("click", () => {
    if (!state.selectedCommand) {
      els.vscodeSearchInput.focus();
      return;
    }
    post({
      type: "addVscode",
      label: els.vscodeLabelInput.value.trim(),
      command: state.selectedCommand,
    });
    closeDialogs();
  });
  els.vscodeSearchInput.addEventListener("input", renderVscodeCommands);
  els.taskOverlay.addEventListener("click", (event) => {
    if (event.target === els.taskOverlay) {
      closeDialogs();
    }
  });
  els.shellOverlay.addEventListener("click", (event) => {
    if (event.target === els.shellOverlay) {
      closeDialogs();
    }
  });
  els.vscodeOverlay.addEventListener("click", (event) => {
    if (event.target === els.vscodeOverlay) {
      closeDialogs();
    }
  });

  window.addEventListener("message", (event) => {
    const message = event.data;
    if (!message || message.type !== "state") {
      return;
    }
    state.buttons = message.buttons || [];
    state.tasks = message.tasks || [];
    state.vscodeCommands = message.vscodeCommands || [];
    state.collapsed = Boolean(message.collapsed);
    state.strings = message.strings || {};
    if (state.openId && !state.buttons.some((button) => button.id === state.openId)) {
      state.openId = null;
    }
    render();
    if (els.taskOverlay.classList.contains("open")) {
      openTaskDialog();
    }
    if (els.vscodeOverlay.classList.contains("open")) {
      renderVscodeCommands();
    }
  });

  post({ type: "ready" });
})();
