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

  function render(data) {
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
      if (card) openPanel(data, card.dataset.agent);
    });
  }

  var dialog = document.getElementById("panel");

  function openPanel(data, id) {
    var a = data.agents.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    var mine = runsFor(data, id);
    var last = latest(mine);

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
      : '<tr><td colspan="6" class="empty">No runs recorded. This agent has not finished a task yet.</td></tr>';

    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    dialog.focus();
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
  });

  fetch("data/runs.json", { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error("runs.json " + r.status); return r.json(); })
    .then(function (data) {
      render(data);
      var m = location.hash.match(/^#agent-(.+)$/);
      if (m) openPanel(data, m[1]);
    })
    .catch(function (err) {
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
