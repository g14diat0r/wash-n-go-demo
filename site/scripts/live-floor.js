(function () {
  "use strict";

  var STATUSES = ["open", "running", "reserved"];

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function statusLabel(status) {
    if (status === "open") {
      return "Open";
    }
    if (status === "running") {
      return "Running";
    }
    if (status === "reserved") {
      return "Reserved";
    }
    return "Open";
  }

  function statusClass(status) {
    return "status status-" + status;
  }

  function countOpen(kind) {
    return $all('.board-row[data-kind="' + kind + '"][data-status="open"]').length;
  }

  function updateMeta() {
    var meta = $("[data-board-meta]");
    if (!meta) {
      return;
    }
    var washers = countOpen("washer");
    var dryers = countOpen("dryer");
    meta.textContent =
      "Sample board, updated locally. " +
      washers +
      " washers open, " +
      dryers +
      " dryers open.";
  }

  function updateHomeSnapshot() {
    var snapshot = $("[data-live-snapshot]");
    var washerFree = $("[data-washer-free]");
    var dryerFree = $("[data-dryer-free]");
    if (snapshot) {
      snapshot.textContent = "8 washers free right now";
    }
    if (washerFree) {
      washerFree.textContent = "8 open";
    }
    if (dryerFree) {
      dryerFree.textContent = "6 open";
    }
  }

  function applyFilter(filter) {
    $all(".board-row").forEach(function (row) {
      var match = filter === "all" || row.getAttribute("data-status") === filter;
      row.hidden = !match;
    });
    $all("[data-filter]").forEach(function (button) {
      button.setAttribute("aria-pressed", button.getAttribute("data-filter") === filter ? "true" : "false");
    });
  }

  function paintRow(row, status, minutes) {
    row.setAttribute("data-status", status);
    var badge = row.querySelector(".status");
    var time = row.querySelector("span:last-child");
    if (badge) {
      badge.className = statusClass(status);
      badge.textContent = statusLabel(status);
    }
    if (time) {
      time.textContent = status === "open" ? "--" : String(minutes);
    }
  }

  function refreshBoard() {
    $all(".board-row").forEach(function (row, index) {
      var current = row.getAttribute("data-status") || "open";
      var next = current;
      var roll = (index * 7 + Date.now()) % 11;
      if (roll === 0) {
        next = STATUSES[(STATUSES.indexOf(current) + 1) % STATUSES.length];
      } else if (roll === 1 && current !== "open") {
        next = "open";
      }
      var minutes = next === "open" ? 0 : 5 + ((index * 3 + roll) % 28);
      paintRow(row, next, minutes);
    });
    var active = $('[data-filter][aria-pressed="true"]');
    applyFilter(active ? active.getAttribute("data-filter") : "all");
    updateMeta();
  }

  function bindFloor() {
    if (!$("[data-live-floor]")) {
      return;
    }
    $all("[data-filter]").forEach(function (button) {
      button.addEventListener("click", function () {
        applyFilter(button.getAttribute("data-filter"));
      });
    });
    var refresh = $("[data-refresh]");
    if (refresh) {
      refresh.addEventListener("click", refreshBoard);
    }
    updateMeta();
  }

  function bindDemoForms() {
    $all("[data-demo-form]").forEach(function (form) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
      });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    bindDemoForms();
    bindFloor();
    updateHomeSnapshot();
  });
})();
