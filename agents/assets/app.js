(function () {
  "use strict";

  var TZ = "Asia/Kolkata";
  var dateFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ });
  var timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });
  var stampFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function when(iso) {
    var d = new Date(iso);
    return { date: dateFmt.format(d), time: timeFmt.format(d), full: stampFmt.format(d) + " IST" };
  }

  function duration(a, b) {
    var rawMins = Math.max(0, (new Date(b) - new Date(a)) / 60000);
    var mins = Math.round(rawMins);
    if (rawMins > 0 && mins === 0) return "under 1 min";
    if (mins < 60) return mins + " min";
    var h = Math.floor(mins / 60), m = mins % 60;
    return h + " hr" + (m ? " " + m + " min" : "");
  }

  function statusChip(status) {
    var cls = status === "completed" ? "ok" : status === "blocked" ? "blocked" : "";
    return '<span class="chip ' + cls + '">' + esc(status) + "</span>";
  }

  function linkRow(links) {
    if (!links || !links.length) return "";
    return '<div class="linkrow">' + links.map(function (l) {
      return '<a href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' + esc(l.label) + "</a>";
    }).join("") + "</div>";
  }

  function latest(runs) {
    return runs.slice().sort(function (a, b) { return new Date(b.finished) - new Date(a.finished); })[0];
  }

  function runsFor(data, id) {
    return data.runs.filter(function (r) { return r.performed_by === id; })
      .sort(function (a, b) { return new Date(b.finished) - new Date(a.finished); });
  }

  function renderOverview(data) {
    var host = document.getElementById("overview-grid");
    var all = Array.isArray(data.runs) ? data.runs : [];
    var newest = latest(all);
    var active = data.agents.filter(function (a) {
      return all.some(function (r) { return r.performed_by === a.id; });
    }).length;
    var lastFinished = newest ? esc(when(newest.finished).full) : "None yet";
    var stats = '<div class="overview-stats">' +
      '<div class="overview-stat"><span>Recorded runs</span><strong>' + all.length + '</strong></div>' +
      '<div class="overview-stat"><span>Agents with runs</span><strong>' + active + ' of ' + data.agents.length + '</strong></div>' +
      '<div class="overview-stat"><span>Last run finished</span><strong>' + lastFinished + '</strong></div>' +
      '</div>';

    if (!all.length) {
      host.innerHTML = stats + '<div class="overview-empty"><p>No runs have been recorded yet. The charts will appear when a run is added.</p></div>';
      return;
    }

    var counts = data.agents.map(function (a) {
      return { agent: a, count: all.filter(function (r) { return r.performed_by === a.id; }).length };
    });
    var max = Math.max.apply(null, counts.map(function (x) { return x.count; }).concat([1]));
    var bars = counts.map(function (x) {
      var width = Math.max(0, Math.min(100, x.count / max * 100));
      var countLabel = x.count + (x.count === 1 ? ' run' : ' runs');
      return '<li class="agent-bar-row"><button type="button" class="agent-bar-button" data-agent="' + esc(x.agent.id) + '" aria-haspopup="dialog" aria-controls="panel" aria-label="Open ' + esc(x.agent.name) + ' run list, ' + countLabel + '">' +
        '<span class="agent-bar-name" style="--accent:' + esc(x.agent.accent) + '"><span class="dot"></span><span>' + esc(x.agent.name) + '</span></span>' +
        '<span class="agent-bar-track" aria-hidden="true"><span class="agent-bar-fill" style="--accent:' + esc(x.agent.accent) + ';width:' + width + '%"></span></span>' +
        '<span class="agent-bar-count">' + countLabel + '</span></button></li>';
    }).join("");

    var statusColors = { completed: "#9ece6a", blocked: "#e0af68", failed: "#f7768e", cancelled: "#6b7d92", skipped: "#6b7d92" };
    var byStatus = Object.create(null);
    all.forEach(function (r) {
      var status = String(r.status || "unknown");
      byStatus[status] = (byStatus[status] || 0) + 1;
    });
    var statuses = Object.keys(byStatus).sort(function (a, b) { return a.localeCompare(b); }).map(function (name) {
      return { name: name, count: byStatus[name], color: Object.prototype.hasOwnProperty.call(statusColors, name) ? statusColors[name] : "#7aa2f7" };
    });
    var circumference = 2 * Math.PI * 42;
    var offset = 0;
    var arcs = statuses.map(function (s) {
      var length = s.count / all.length * circumference;
      var countLabel = s.count + (s.count === 1 ? ' run' : ' runs');
      var label = 'Explain ' + s.name + ' status, ' + countLabel;
      var circle = '<circle class="status-segment" data-status="' + esc(s.name) + '" role="button" tabindex="0" aria-label="' + esc(label) + '" cx="60" cy="60" r="42" fill="none" stroke="' + s.color + '" stroke-width="13" stroke-dasharray="' + length + ' ' + (circumference - length) + '" stroke-dashoffset="' + (-offset) + '"><title>' + esc(label) + '</title></circle>';
      offset += length;
      return circle;
    }).join("");
    var label = statuses.map(function (s) { return s.name + ': ' + s.count; }).join(", ");
    var legend = statuses.map(function (s) {
      var countLabel = s.count + (s.count === 1 ? ' run' : ' runs');
      var actionLabel = 'Explain ' + s.name + ' status, ' + countLabel;
      return '<li><button type="button" class="status-legend-button" data-status="' + esc(s.name) + '" aria-haspopup="dialog" aria-controls="status-dialog" aria-label="' + esc(actionLabel) + '"><span class="status-swatch" style="--swatch:' + s.color + '"></span><span class="status-legend-name">' + esc(s.name) + '</span><b>' + s.count + '</b></button></li>';
    }).join("");

    host.innerHTML = stats +
      '<div class="overview-panels">' +
        '<div class="viz-card"><h3>Runs per agent</h3><ul class="agent-bars" aria-label="Runs per agent">' + bars + '</ul></div>' +
        '<div class="viz-card"><h3>Run status split</h3><div class="status-layout">' +
          '<svg class="status-donut" viewBox="0 0 120 120" role="img" aria-label="Run status split: ' + esc(label) + '">' +
            '<circle cx="60" cy="60" r="42" fill="none" stroke="#1e2836" stroke-width="13"></circle>' +
            '<g transform="rotate(-90 60 60)">' + arcs + '</g>' +
            '<text x="60" y="57" class="status-center">' + all.length + '</text>' +
            '<text x="60" y="73" class="status-center-label">RUNS</text>' +
          '</svg><ul class="status-legend" aria-label="Run status counts">' + legend + '</ul>' +
        '</div></div>' +
      '</div>';

    host.addEventListener("click", function (e) {
      var agentButton = e.target.closest(".agent-bar-button");
      if (agentButton) openPanel(data, agentButton.dataset.agent, agentButton);
      var statusControl = e.target.closest("[data-status]");
      if (statusControl) openStatusPopup(data, statusControl.dataset.status, statusControl);
    });
    host.addEventListener("keydown", function (e) {
      if (e.target.matches("circle.status-segment") && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        openStatusPopup(data, e.target.dataset.status, e.target);
      }
    });
  }

  function render(data) {
    renderOverview(data);
    var grid = document.getElementById("agent-grid");
    var tbody = document.querySelector("#run-table tbody");
    var byId = {};
    data.agents.forEach(function (a) { byId[a.id] = a; });

    grid.innerHTML = data.agents.map(function (a) {
      var mine = runsFor(data, a.id);
      var last = latest(mine);
      var lastBlock = last
        ? '<span class="label">Last run</span><span class="what">' + esc(last.task) + "</span>"
        : '<span class="label">Last run</span><span class="what" style="color:var(--ink-3)">Nothing recorded yet.</span>';
      return '<button class="card" type="button" data-agent="' + esc(a.id) + '" style="--accent:' + esc(a.accent) + '" aria-haspopup="dialog">' +
        '<span class="card-top"><span class="dot"></span><span class="card-name">' + esc(a.name) + '</span><span class="card-id">' + esc(a.id) + "</span></span>" +
        '<span class="card-role">' + esc(a.role) + "</span>" +
        '<span class="card-last">' + lastBlock + "</span>" +
        '<span class="card-foot">' +
          (last
            ? '<span class="chip ok">' + esc(when(last.finished).date) + " · " + esc(when(last.finished).time) + "</span>"
            : '<span class="chip quiet">quiet</span>') +
          '<span class="count">' + mine.length + (mine.length === 1 ? " run" : " runs") + "</span>" +
        "</span></button>";
    }).join("");

    var all = data.runs.slice().sort(function (a, b) { return new Date(b.finished) - new Date(a.finished); });
    tbody.innerHTML = all.map(function (r) {
      var a = byId[r.performed_by] || { name: "Unattributed", accent: "#9aa5b1" };
      var f = when(r.finished);
      return "<tr>" +
        '<td class="when">' + esc(f.date) + "<br>" + esc(f.time) + "</td>" +
        '<td class="agent" style="--accent:' + esc(a.accent) + '"><span class="dot"></span>' + esc(a.name) + "</td>" +
        '<td class="what">' + esc(r.task) + "</td>" +
        '<td class="dur">' + esc(duration(r.started, r.finished)) + "</td>" +
        "<td>" + statusChip(r.status) + "</td>" +
        '<td><span class="outcome">' + esc(r.outcome) + "</span>" + linkRow(r.links) + "</td>" +
        "</tr>";
    }).join("");

    var quiet = data.agents.filter(function (a) { return runsFor(data, a.id).length === 0; }).length;
    document.getElementById("tally").innerHTML =
      "<li><b>" + data.agents.length + "</b> agents</li>" +
      "<li><b>" + data.runs.length + "</b> completed runs recorded</li>" +
      "<li><b>" + quiet + "</b> quiet</li>" +
      "<li>last write <b>" + esc(when(data.as_of).full) + "</b></li>";
    document.getElementById("stamp").textContent = "records as of " + when(data.as_of).full;

    grid.addEventListener("click", function (e) {
      var card = e.target.closest(".card");
      if (card) openPanel(data, card.dataset.agent, card);
    });
  }

  var dialog = document.getElementById("panel");
  var statusDialog = document.getElementById("status-dialog");
  var lastPanelTrigger = null;
  var lastStatusTrigger = null;

  function openStatusPopup(data, status, trigger) {
    var meanings = {
      completed: "The run finished and came back with a result.",
      blocked: "The run started but could not finish because something outside it stopped it, such as a page that no longer existed or an input it did not have.",
      failed: "The run stopped with an error instead of returning a successful result.",
      cancelled: "The run was stopped before the work finished.",
      skipped: "The work was intentionally left out rather than carried through."
    };
    var count = data.runs.filter(function (r) { return String(r.status || "unknown") === status; }).length;
    var meaning = meanings[status] || "The page records this status, but does not define what it means.";
    document.getElementById("status-dialog-title").textContent = status + " status";
    document.getElementById("status-dialog-copy").textContent = meaning;
    document.getElementById("status-dialog-count").textContent = count === 1
      ? "There is 1 run with this status on this page."
      : "There are " + count + " runs with this status on this page.";
    lastStatusTrigger = trigger;
    if (!statusDialog.open) {
      if (typeof statusDialog.showModal === "function") statusDialog.showModal();
      else statusDialog.setAttribute("open", "");
    }
    document.getElementById("status-dialog-close").focus();
  }

  document.getElementById("status-dialog-close").addEventListener("click", function () {
    if (typeof statusDialog.close === "function") statusDialog.close();
    else statusDialog.removeAttribute("open");
  });
  statusDialog.addEventListener("click", function (e) {
    if (e.target === statusDialog) {
      if (typeof statusDialog.close === "function") statusDialog.close();
      else statusDialog.removeAttribute("open");
    }
  });
  statusDialog.addEventListener("close", function () {
    if (lastStatusTrigger && lastStatusTrigger.isConnected) lastStatusTrigger.focus();
    lastStatusTrigger = null;
  });

  function openPanel(data, id, trigger) {
    var a = data.agents.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    var mine = runsFor(data, id);
    var last = latest(mine);
    lastPanelTrigger = trigger || null;

    dialog.style.setProperty("--accent", a.accent);
    document.getElementById("panel-kicker").textContent = a.id;
    document.getElementById("panel-name").textContent = a.name;
    document.getElementById("panel-role").textContent = a.role;
    document.getElementById("panel-cadence").textContent = "When it runs: " + a.cadence;
    document.getElementById("panel-tally").innerHTML =
      "<li><b>" + mine.length + "</b> runs recorded</li>" +
      (last
        ? "<li>last finished <b>" + esc(when(last.finished).full) + "</b></li>"
        : "<li><b>quiet</b> since the page went up</li>");

    var tbody = document.querySelector("#panel-table tbody");
    document.getElementById("panel-table").classList.toggle("is-empty", mine.length === 0);
    tbody.innerHTML = mine.length
      ? mine.map(function (r) {
          var f = when(r.finished), s = when(r.started);
          return "<tr>" +
            '<td class="when">' + esc(f.date) + "<br>" + esc(f.time) + "</td>" +
            '<td class="what">' + esc(r.task) + "</td>" +
            '<td class="when">' + esc(s.time) + "</td>" +
            '<td class="dur">' + esc(duration(r.started, r.finished)) + "</td>" +
            "<td>" + statusChip(r.status) + "</td>" +
            '<td><span class="outcome">' + esc(r.outcome) + "</span>" + linkRow(r.links) + "</td>" +
            "</tr>";
        }).join("")
      : '<tr><td colspan="6" class="empty">No recorded runs yet.</td></tr>';

    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    document.getElementById("panel-close").focus();
  }

  function closePanel() {
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
    if (location.hash.indexOf("#agent-") === 0) history.replaceState(null, "", location.pathname);
  }

  document.getElementById("panel-close").addEventListener("click", closePanel);
  dialog.addEventListener("click", function (e) { if (e.target === dialog) closePanel(); });
  dialog.addEventListener("close", function () {
    if (location.hash.indexOf("#agent-") === 0) history.replaceState(null, "", location.pathname);
    if (lastPanelTrigger && lastPanelTrigger.isConnected) lastPanelTrigger.focus();
    lastPanelTrigger = null;
  });

  fetch("data/runs.json", { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error("runs.json " + r.status); return r.json(); })
    .then(function (data) {
      render(data);
      var m = location.hash.match(/^#agent-(.+)$/);
      if (m) openPanel(data, m[1]);
    })
    .catch(function (err) {
      document.getElementById("overview-grid").innerHTML = '<div class="overview-empty"><p>Could not load the run summary.</p></div>';
      document.getElementById("agent-grid").innerHTML =
        '<p class="empty">Could not load data/runs.json (' + esc(err.message) + ").</p>";
    });
})();


(function () {
  "use strict";

  var style = document.createElement("style");
  style.textContent = [
    "td .outcome{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden}",
    "td .outcome.is-expanded{display:block;-webkit-line-clamp:unset;line-clamp:unset;overflow:visible}",
    ".outcome-toggle{display:inline-block;margin-top:5px;padding:0;border:0;border-bottom:1px solid #2c4472;background:none;color:#a8c7ff;font:inherit;font-size:12.5px;line-height:1.5;cursor:pointer}",
    ".outcome-toggle:hover{color:#cfe0ff}",
    ".outcome-toggle:focus-visible{outline:2px solid #7aa2f7;outline-offset:2px;border-radius:2px}"
  ].join("");
  document.head.appendChild(style);

  function updateOutcomeToggles() {
    document.querySelectorAll(".outcome").forEach(function (outcome) {
      var toggle = outcome.nextElementSibling;
      if (toggle && toggle.classList.contains("outcome-toggle")) {
        toggle.hidden = !outcome.classList.contains("is-expanded") && outcome.scrollHeight <= outcome.clientHeight + 1;
        return;
      }
      if (outcome.scrollHeight <= outcome.clientHeight + 1) return;

      toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "outcome-toggle";
      toggle.textContent = "See more";
      toggle.setAttribute("aria-expanded", "false");
      toggle.addEventListener("click", function () {
        var expanded = toggle.getAttribute("aria-expanded") === "true";
        outcome.classList.toggle("is-expanded", !expanded);
        toggle.setAttribute("aria-expanded", String(!expanded));
        toggle.textContent = expanded ? "See more" : "See less";
      });
      outcome.insertAdjacentElement("afterend", toggle);
    });
  }

  var observer = new MutationObserver(updateOutcomeToggles);
  document.querySelectorAll("#run-table tbody, #panel-table tbody").forEach(function (tbody) {
    observer.observe(tbody, { childList: true, subtree: true });
  });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", updateOutcomeToggles, { once: true });
  } else {
    updateOutcomeToggles();
  }
  window.addEventListener("resize", updateOutcomeToggles);
})();
