/* 한울 비서실 — 현황판 스크립트 */
(function () {
  "use strict";

  var OWNER = "hanul0228";
  var REPO = "hanul0228/hanul-office";
  var ISSUES_API =
    "https://api.github.com/repos/" + REPO + "/issues?state=all&per_page=20&sort=created&direction=desc";
  var COMMENTS_API =
    "https://api.github.com/repos/" + REPO + "/issues/comments?sort=created&direction=desc&per_page=15";
  var NEW_ISSUE_URL = "https://github.com/" + REPO + "/issues/new";

  var state = {
    issues: [],
    comments: [],
    relayError: false,
    mention: "pickle",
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

  /* ---------- 에이전트 릴레이 톡 ---------- */

  var RELAY_LIMIT = 10;

  var AGENTS = {
    pickle: {
      name: "피클", alias: "담녹색계란말이", emoji: "🐣",
      avatar: "assets/pickle-jar.png?v=2",
      duty: "KDP · 맛의 기원 · 블로그 · 정산"
    },
    keyring: {
      name: "키링", alias: "Keyring", emoji: "📞",
      avatar: "assets/keyring-avatar.png?v=2",
      duty: "릴스 이미지 변환 · 업로드"
    },
    vooy: {
      name: "부이", alias: "vooy", emoji: "💬",
      avatar: "assets/vooy-confident.jpg",
      duty: "릴스 이미지·캡션 · 노션(식재료·구매)"
    },
    muse: {
      name: "뮤즈", alias: "Meta Muse", emoji: "✨",
      avatar: "assets/muse-avatar.svg",
      duty: "코드 모션그래픽 · 효과음·BGM"
    },
    office: { name: "비서실", alias: "", emoji: "🗂", avatar: "", duty: "" },
    hanul: { name: "한울", alias: "", emoji: "🍀", avatar: "", duty: "" }
  };

  // 댓글·이슈 본문에 붙은 표기로 누가 쓴 글인지 가른다.
  // 표기가 없는 글은 이름을 지어내지 않고 '비서실'로 둔다.
  var WORD_TO_AGENT = {
    "피클": "pickle", "pickle": "pickle", "담녹색": "pickle", "담녹색계란말이": "pickle",
    "키링": "keyring", "keyring": "keyring",
    "부이": "vooy", "보이": "vooy", "vooy": "vooy",
    "뮤즈": "muse", "muse": "muse"
  };

  var AGENT_WORDS = "피클|키링|부이|보이|vooy|뮤즈|muse";

  function agentFromWord(word) {
    var w = String(word || "").toLowerCase();
    return WORD_TO_AGENT[w] || null;
  }

  function detectAgent(body, obj, allowApp) {
    var text = String(body || "");
    var head = text.slice(0, 400);
    var m;

    // 1) '[부이 → 피클]', '### 🥚a 키링 → 피클' 처럼 보낸 사람이 화살표 왼쪽에 있는 경우
    m = head.match(new RegExp("(?:^|[\\s\\[\\]()#*])(" + AGENT_WORDS + ")\\s*(?:님)?\\s*(?:→|➜|➔|->|⇒)", "i"));
    if (m && agentFromWord(m[1])) return agentFromWord(m[1]);

    // 2) '[피클]', '[키링 → …]' 처럼 대괄호로 시작하는 표기
    m = head.match(new RegExp("\\[\\s*(" + AGENT_WORDS + ")\\s*(?=[\\],·>)…])", "i"));
    if (m && agentFromWord(m[1])) return agentFromWord(m[1]);

    // 3) 댓글이 피클 앱을 통해 쓰였으면 피클
    //    (이슈는 한울 님이 피클에게 부탁해 올린 것도 앱으로 남으므로 이 판별을 쓰지 않는다)
    if (allowApp !== false && obj && obj.performed_via_github_app &&
        obj.performed_via_github_app.slug === "pickle") {
      return "pickle";
    }
    return null;
  }

  // 말풍선 앞의 '[부이 → 피클]', '### 🥚 키링 → 🥒 피클 |' 같은 보낸 사람 표기는 걷어 낸다.
  function stripSenderMark(md) {
    var t = String(md || "");
    t = t.replace(
      /^[\s>]*(?:#{1,6}\s*)?[^\n]{0,40}?(?:피클|키링|부이|보이|vooy|뮤즈|muse)\s*(?:→|➜|➔|->|⇒)[^\n]{0,40}?\|\s*/i,
      ""
    );
    t = t.replace(
      /^[\s>#*]*(?:\[|\()\s*(?:피클|키링|부이|보이|vooy|뮤즈|muse)[^\]\)\n]{0,24}[\]\)]\s*[|·—:-]?\s*/i,
      ""
    );
    return t;
  }

  // 마크다운·HTML 기호를 정리해 첫 몇 줄만 남긴다.
  function cleanText(md, maxLines, maxChars) {
    var lines = String(md || "").split(/\r?\n/);
    var out = [];
    for (var i = 0; i < lines.length && out.length < maxLines; i++) {
      var line = lines[i];
      if (/^\s*```/.test(line)) continue;
      if (/^\s*$/.test(line)) continue;
      if (/^\s*(?:[-*_]\s*){3,}$/.test(line)) continue;
      if (/^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(line)) continue;
      line = line
        .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/<[^>]+>/g, " ")
        .replace(/https?:\/\/\S+/g, "🔗")
        .replace(/^\s*#{1,6}\s*/, "")
        .replace(/^\s*>\s*/, "")
        .replace(/^\s*[-*+]\s+/, "")
        .replace(/^\s*\d+\.\s+/, "")
        .replace(/\*\*|__|~~|`/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (!line || line === "🔗") continue;
      out.push(line);
    }
    var text = out.join("\n");
    if (text.length > maxChars) {
      text = text.slice(0, maxChars).replace(/[\s·,.;]+$/, "") + "…";
    }
    return text;
  }

  // @피클 · @부이 · @키링 · @뮤즈 · #번호는 민트로 강조
  function bubbleHtml(text) {
    return esc(text)
      .split("\n")
      .map(function (line) {
        return line
          .replace(/(^|[\s(\[>“"'])(@?(?:피클|키링|부이|뮤즈))/g, "$1<span class=\"hl\">$2</span>")
          .replace(/(#\d+)/g, "<span class=\"hl\">$1</span>");
      })
      .join("<br>");
  }

  function issueByNumber(n) {
    for (var i = 0; i < state.issues.length; i++) {
      if (state.issues[i].number === n) return state.issues[i];
    }
    return null;
  }

  // 이슈(한울 님 지시)와 이슈 댓글(에이전트 답)을 한 줄기로 합쳐 최신 10개
  function buildRelay() {
    var items = [];

    state.issues.forEach(function (issue) {
      var who = detectAgent(issue.body, issue, false) || "hanul";
      items.push({
        kind: "issue",
        num: issue.number,
        ts: issue.created_at,
        who: who,
        state: issue.state,
        text: issue.title || "",
        url: issue.html_url
      });
    });

    state.comments.forEach(function (comment) {
      var num = Number(String(comment.issue_url || "").split("/").pop());
      var issue = issueByNumber(num);
      var who = detectAgent(comment.body, comment);
      items.push({
        kind: "comment",
        num: num,
        ts: comment.created_at,
        who: who || "office",
        state: issue ? issue.state : "",
        text: comment.body || "",
        url: comment.html_url
      });
    });

    items.sort(function (a, b) { return new Date(b.ts) - new Date(a.ts); });
    return items.slice(0, RELAY_LIMIT).reverse();
  }

  function renderRelay() {
    var feed = $("relayFeed");
    if (!feed) return;

    var items = buildRelay();
    var warn = state.relayError
      ? '<p class="relay__warn">댓글을 잠시 못 불러왔어요(호출 한도) · 이슈 목록만 보여 드려요</p>'
      : "";

    if (!items.length) {
      feed.innerHTML = warn +
        '<p class="empty">' +
        (state.relayError
          ? "릴레이 톡을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요."
          : "아직 이슈·댓글이 없어요. 위에서 첫 지시를 올려 보세요.") +
        "</p>";
      return;
    }

    feed.innerHTML = warn + items.map(function (it) {
      var me = it.who === "hanul";
      var agent = AGENTS[it.who] || AGENTS.office;
      var raw = it.text || "";
      var category = "";

      if (it.kind === "issue") {
        var tag = raw.match(/^\s*\[(지시|공지|공통|테스트|질문)\]\s*/);
        if (tag) {
          category = tag[1];
          raw = raw.slice(tag[0].length);
        }
      }

      var summary = cleanText(stripSenderMark(raw), it.kind === "issue" ? 2 : 3, it.kind === "issue" ? 120 : 190);
      var needAction = it.state === "open" || /승인|확인|대기/.test(raw);
      var action = needAction && it.url
        ? '<a class="bubble__action" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">이슈 #' +
          it.num + " 확인 · 처리하기 →</a>"
        : "";

      var face = agent.avatar && !me
        ? '<span class="msg__avatar"><img src="' + esc(agent.avatar) + '" alt="" loading="lazy" /></span>'
        : '<span class="msg__avatar msg__avatar--mono" aria-hidden="true">' +
          esc(me ? "한" : agent.emoji) + "</span>";

      var meta =
        '<p class="msg__meta">' +
          '<span class="msg__name">' + esc(agent.name) + "</span>" +
          (it.url
            ? '<a class="msg__num" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">#' + it.num + "</a>"
            : '<span class="msg__num">#' + it.num + "</span>") +
          '<span class="msg__time">' + esc(timeAgo(it.ts)) + "</span>" +
          (category ? '<span class="msg__cat">' + esc(category) + "</span>" : "") +
        "</p>";

      var bubble =
        '<div class="bubble">' +
          '<p class="bubble__text">' + bubbleHtml(summary || raw.slice(0, 60)) + "</p>" +
          action +
        "</div>";

      if (me) {
        return '<div class="msg msg--me" data-agent="hanul">' +
          '<div class="msg__body">' + meta + bubble + "</div>" +
          face +
        "</div>";
      }
      return '<div class="msg" data-agent="' + esc(it.who) + '">' +
        face +
        '<div class="msg__body">' + meta + bubble + "</div>" +
      "</div>";
    }).join("");

    feed.scrollTop = feed.scrollHeight;
  }

  function loadRelay() {
    return fetch(COMMENTS_API, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (res) {
        if (res.status === 403 || res.status === 429) throw new Error("rate-limit");
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        state.comments = Array.isArray(data) ? data : [];
        state.relayError = false;
        renderRelay();
      })
      .catch(function (err) {
        state.relayError = true;
        renderRelay();
        console.warn("relay comments load failed:", err);
      });
  }

  // 한 줄 지시를 GitHub 새 이슈 작성 화면으로 넘긴다.
  function issueUrlFor(key, text) {
    var targets = key === "all" ? ["pickle", "keyring", "vooy", "muse"] : [key];
    var label = key === "all" ? "@전체" : "@" + (AGENTS[key] ? AGENTS[key].name : key);
    var short = text.replace(/\s+/g, " ").trim().slice(0, 50);
    var title = "[지시] " + label + " · " + short;
    var who = targets.map(function (k) {
      var a = AGENTS[k];
      return "- [x] " + a.emoji + " " + a.name + " — " + a.duty;
    }).join("\n");
    var body =
      "## 누구에게\n\n" + who +
      "\n\n## 할 일\n\n" + text +
      "\n\n## 마감\n\n## 참고\n";
    return NEW_ISSUE_URL + "?title=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(body);
  }

  function submitMention() {
    var input = $("mentionInput");
    var note = $("mentionNote");
    var send = $("mentionSend");
    var text = input ? input.value.trim() : "";
    if (!text) {
      if (note) {
        note.classList.add("is-warn");
        note.textContent = "시킬 일을 한 줄 먼저 적어 주세요.";
      }
      if (input) input.focus();
      return false;
    }
    if (note) {
      note.classList.remove("is-warn");
      note.innerHTML = "한 줄 적고 누르면 <b>담당자·할 일</b>이 채워진 GitHub 이슈 작성 화면이 새 탭으로 열려요.";
    }
    if (send) send.href = issueUrlFor(state.mention, text);
    return true;
  }

  // 링크의 주소를 지금 칩·입력값에 맞춰 바로바로 바꿔 둔다(모바일에서도 팝업 차단 없이 열리게).
  function syncMentionHref() {
    var input = $("mentionInput");
    var send = $("mentionSend");
    if (!send) return;
    var text = input ? input.value.trim() : "";
    send.href = text ? issueUrlFor(state.mention, text) : NEW_ISSUE_URL;
  }

  function bindMention() {
    var chips = document.querySelectorAll("#mentionChips .chip");
    var input = $("mentionInput");

    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener("click", function () {
        state.mention = chip.getAttribute("data-agent") || "pickle";
        Array.prototype.forEach.call(chips, function (c) {
          var on = c === chip;
          c.classList.toggle("is-active", on);
          c.setAttribute("aria-pressed", on ? "true" : "false");
        });
        if (input) {
          var label = state.mention === "all" ? "전체" : (AGENTS[state.mention] || AGENTS.pickle).name;
          input.placeholder = "@" + label + "에게 시킬 일을 한 줄로";
        }
        syncMentionHref();
      });
    });

    var send = $("mentionSend");
    if (send) {
      send.addEventListener("click", function (e) {
        if (!submitMention()) {
          e.preventDefault();
          return;
        }
        // 다음 지시를 이어 적을 수 있게 칸을 비운다.
        setTimeout(function () {
          if (input) input.value = "";
          syncMentionHref();
        }, 0);
      });
    }

    if (input) {
      input.addEventListener("input", syncMentionHref);
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          if (send) send.click();
        }
      });
    }

    syncMentionHref();
  }

  function bindRelayRefresh() {
    var btn = $("relayRefresh");
    if (!btn) return;
    btn.addEventListener("click", function () {
      btn.style.transform = "rotate(360deg)";
      setTimeout(function () { btn.style.transform = ""; }, 520);
      loadIssues();
      loadRelay();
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
        renderRelay();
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
      loadRelay();
    });
  }

  /* ---------- 시작 ---------- */

  function start() {
    tickClock();
    setInterval(tickClock, 15000);
    bindTabs();
    bindRefresh();
    bindMention();
    bindRelayRefresh();
    var newBtn = $("newIssueBtn");
    if (newBtn) newBtn.href = NEW_ISSUE_URL;
    loadStatus();
    loadIssues();
    loadRelay();
    // 5분마다 조용히 갱신
    setInterval(function () {
      if (!document.hidden) { loadStatus(); loadIssues(); loadRelay(); }
    }, 300000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
