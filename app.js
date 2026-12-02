/* 한울 비서실 — 현황판 스크립트 */
(function () {
  "use strict";

  var OWNER = "hanul0228";
  var REPO = "hanul0228/hanul-office";
  var ISSUES_API =
    "https://api.github.com/repos/" + REPO + "/issues?state=all&per_page=20&sort=created&direction=desc";
  var NEW_ISSUE_URL = "https://github.com/" + REPO + "/issues/new";

  var state = {
    issues: [],
    tab: "open",
    statusLoaded: false,
    openCount: null
  };

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- 작은 도우미 ---------- */

  function esc(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // status.json 안의 <b> 같은 최소한의 강조만 허용한다.
  function softHtml(text) {
    return esc(text)
      .replace(/&lt;b&gt;/g, "<b>")
      .replace(/&lt;\/b&gt;/g, "</b>");
  }

  function kstParts(date) {
    var fmt = new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul",
      year: "numeric", month: "numeric", day: "numeric",
      weekday: "short", hour: "2-digit", minute: "2-digit", second: "2-digit",
      hour12: false
    });
    var out = {};
    fmt.formatToParts(date).forEach(function (p) { out[p.type] = p.value; });
    return out;
  }

  function tickClock() {
    var p = kstParts(new Date());
    var el = $("clock");
    if (el) el.textContent = p.hour + ":" + p.minute;
    var d = $("heroDate");
    if (d) {
      d.textContent =
        Number(p.month) + "월 " + Number(p.day) + "일 " + p.weekday + " · 비서실 현황";
    }
  }

  function timeAgo(iso) {
    var then = new Date(iso).getTime();
    if (isNaN(then)) return "";
    var diff = Math.max(0, Date.now() - then) / 1000;
    if (diff < 60) return "방금 전";
    if (diff < 3600) return Math.floor(diff / 60) + "분 전";
    if (diff < 86400) return Math.floor(diff / 3600) + "시간 전";
    if (diff < 86400 * 7) return Math.floor(diff / 86400) + "일 전";
    var p = kstParts(new Date(iso));
    return Number(p.month) + "월 " + Number(p.day) + "일";
  }

  function updatedLabel(iso) {
    if (!iso) return "";
    var p = kstParts(new Date(iso));
    return Number(p.month) + "-" + String(p.day).padStart(2, "0") + " " + p.hour + ":" + p.minute + " 기준";
  }

  /* ---------- 현황판 ---------- */

  function renderStats(stats) {
    var box = $("stats");
    if (!box || !stats || !stats.length) return;
    box.innerHTML = stats
      .map(function (s, i) {
        var cls = "stat" + (i === 1 ? " stat--mint" : "");
        return (
          '<div class="' + cls + '" data-key="' + esc(s.key || i) + '">' +
            '<span class="stat__num">' + esc(s.num) + "</span>" +
            '<span class="stat__label">' + esc(s.label) + "</span>" +
          "</div>"
        );
      })
      .join("");
    applyOpenCount();
  }

  function applyOpenCount() {
    if (state.openCount === null) return;
    var stat = document.querySelector('.stat[data-key="orders"] .stat__num');
    if (stat) stat.textContent = String(state.openCount);
  }

  function renderTeam(team) {
    var box = $("team");
    if (!box) return;
    if (!team || !team.length) {
      box.innerHTML = '<p class="empty">팀 정보가 아직 없어요.</p>';
      return;
    }
    box.innerHTML = team
      .map(function (m) {
        return (
          '<article class="member">' +
            '<span class="member__pill" data-state="' + esc(m.state || "") + '">' +
              (m.state === "active" ? "작업 중" : m.state === "done" ? "마침" : "대기") +
            "</span>" +
            '<div class="member__face" aria-hidden="true">' +
              (m.avatar
                ? '<img class="member__avatar" src="' + esc(m.avatar) + '" alt="" />'
                : esc(m.emoji || "🙂")) +
            "</div>" +
            '<div class="member__body">' +
              '<h3 class="member__name">' + esc(m.name) +
                '<span class="member__alias">' + esc(m.alias || "") + "</span></h3>" +
              '<p class="member__duty">' + esc(m.duty || "") + "</p>" +
            "</div>" +
            '<p class="member__status">' +
              '<span class="dot dot--' + esc(m.state || "standby") + '"></span>' +
              esc(m.status || "") +
            "</p>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderProjects(projects) {
    var box = $("projects");
    if (!box) return;
    if (!projects || !projects.length) {
      box.innerHTML = '<p class="empty">프로젝트가 아직 없어요.</p>';
      return;
    }
    box.innerHTML = projects
      .map(function (p) {
        var items = (p.items || [])
          .map(function (t) { return "<li>" + softHtml(t) + "</li>"; })
          .join("");
        var meta = (p.meta || [])
          .map(function (t) { return "<span>" + esc(t) + "</span>"; })
          .join("");
        var badge = p.badge
          ? '<span class="badge" data-tone="' + esc(p.badgeTone || "dim") + '">' + esc(p.badge) + "</span>"
          : "";
        return (
          '<article class="card" style="--tone:' + esc(p.tone || "#7f8aa0") + '">' +
            '<div class="card__head">' +
              "<div>" +
                '<h3 class="card__title"><span class="card__emoji" aria-hidden="true">' +
                  esc(p.emoji || "📌") + "</span>" + esc(p.title) + "</h3>" +
                (p.handle ? '<p class="card__handle">' + esc(p.handle) + "</p>" : "") +
              "</div>" + badge +
            "</div>" +
            (items ? '<ul class="card__items">' + items + "</ul>" : "") +
            (meta ? '<p class="card__meta">' + meta + "</p>" : "") +
          "</article>"
        );
      })
      .join("");
  }

  function loadStatus() {
    return fetch("data/status.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        state.statusLoaded = true;
        renderStats(data.stats);
        renderTeam(data.team);
        renderProjects(data.projects);
        var sub = $("heroSub");
        if (sub) sub.textContent = data.greeting || "오늘 현황을 모았어요.";
        var up = $("updatedAt");
        if (up) up.textContent = updatedLabel(data.updated);
      })
      .catch(function (err) {
        var sub = $("heroSub");
        if (sub) sub.textContent = "현황 파일을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.";
        var up = $("updatedAt");
        if (up) up.textContent = "";
        if (!state.statusLoaded) {
          var team = $("team");
          if (team) team.innerHTML = '<p class="empty">팀 정보를 불러오지 못했어요.</p>';
          var proj = $("projects");
          if (proj) proj.innerHTML = '<p class="empty">프로젝트 정보를 불러오지 못했어요.</p>';
        }
        console.warn("status.json load failed:", err);
      });
  }

  /* ---------- 지시 게시판 ---------- */

  function issueKind(issue) { return issue.pull_request ? "PR" : "지시"; }

  function renderOrders() {
    var list = $("orders");
    var empty = $("ordersEmpty");
    if (!list) return;

    var wanted = state.issues.filter(function (i) {
      return state.tab === "open" ? i.state === "open" : i.state === "closed";
    });

    if (!wanted.length) {
      list.innerHTML = "";
      if (empty) {
        empty.hidden = false;
        empty.textContent =
          state.tab === "open"
            ? "진행 중인 지시가 없어요. 아래 버튼으로 첫 지시를 남겨 보세요."
            : "아직 끝난 지시가 없어요.";
      }
      return;
    }
    if (empty) empty.hidden = true;

    list.innerHTML = wanted
      .map(function (i) {
        var labels = (i.labels || [])
          .slice(0, 3)
          .map(function (l) { return '<span class="order__label">' + esc(l.name) + "</span>"; })
          .join("");
        var closed = i.state === "closed";
        return (
          '<a class="order' + (closed ? " order--closed" : "") + '" href="' + esc(i.html_url) +
            '" target="_blank" rel="noopener noreferrer">' +
            '<span class="order__state' + (closed ? " order__state--closed" : "") + '" aria-hidden="true"></span>' +
            '<div class="order__body">' +
              '<p class="order__title">' + esc(i.title) + "</p>" +
              '<p class="order__meta">' +
                "<span>#" + i.number + "</span>" +
                "<span>" + timeAgo(closed ? i.closed_at || i.updated_at : i.created_at) + "</span>" +
                labels +
              "</p>" +
            "</div>" +
            '<span class="order__arrow" aria-hidden="true">↗</span>' +
          "</a>"
        );
      })
      .join("");
  }

  function renderCounts() {
    var open = state.issues.filter(function (i) { return i.state === "open"; }).length;
    var closed = state.issues.filter(function (i) { return i.state === "closed"; }).length;
    state.openCount = open;
    var co = $("countOpen");
    var cc = $("countClosed");
    if (co) co.textContent = String(open);
    if (cc) cc.textContent = String(closed);
    applyOpenCount();
  }

  function loadIssues() {
    return fetch(ISSUES_API, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (res) {
        if (res.status === 403 || res.status === 429) {
          throw new Error("rate-limit");
        }
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        state.issues = (data || []).filter(function (i) { return !i.pull_request; });
        renderCounts();
        renderOrders();
      })
      .catch(function (err) {
        var list = $("orders");
        var empty = $("ordersEmpty");
        if (list) list.innerHTML = "";
        if (empty) {
          empty.hidden = false;
          empty.textContent =
            err && err.message === "rate-limit"
              ? "GitHub 호출 한도를 잠시 넘었어요. 몇 분 뒤 새로고침해 주세요."
              : "지시 목록을 불러오지 못했어요. 새로고침해 주세요.";
        }
        console.warn("issues load failed:", err);
      });
  }

  function bindTabs() {
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (tab) {
      tab.addEventListener("click", function () {
        state.tab = tab.getAttribute("data-state");
        Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (t) {
          var on = t === tab;
          t.classList.toggle("is-active", on);
          t.setAttribute("aria-selected", on ? "true" : "false");
        });
        var empty = $("ordersEmpty");
        if (empty) empty.hidden = true;
        renderOrders();
      });
    });
  }

  function bindRefresh() {
    var btn = $("refreshBtn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      btn.style.transform = "rotate(360deg)";
      setTimeout(function () { btn.style.transform = ""; }, 520);
      loadStatus();
      loadIssues();
    });
  }

  /* ---------- 시작 ---------- */

  function start() {
    tickClock();
    setInterval(tickClock, 15000);
    bindTabs();
    bindRefresh();
    var newBtn = $("newIssueBtn");
    if (newBtn) newBtn.href = NEW_ISSUE_URL;
    loadStatus();
    loadIssues();
    // 5분마다 조용히 갱신
    setInterval(function () {
      if (!document.hidden) { loadStatus(); loadIssues(); }
    }, 300000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
