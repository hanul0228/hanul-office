/* 한울 사옥 — 사옥 대시보드 */
(function () {
  'use strict';

  var STATUS_URL = '../data/status.json';
  var CHAT_URL = '../data/chat.json';
  var LABEL_PREF_KEY = 'hanul-hq-labels-hidden';

  var FLOOR_LABEL = { roof: '루프탑', '2f': '2층', '1f': '1층' };

  var FLOOR_HINT = {
    all: '핀을 누르면 부서 상세를 볼 수 있어요',
    roof: '루프탑 · 디지털 출판·스톡, 리서치·운영지원',
    '2f': '2층 · 경영·운영, 콘텐츠·쇼츠',
    '1f': '1층 · 스토리·블로그, 글로벌 외주·스토어'
  };

  var AGENTS = {
    pickle: { name: '피클', emoji: '🐣', duty: 'KDP · 맛의 기원 · 세모직 · 블로그' },
    keyring: { name: '키링', emoji: '📞', duty: '릴스 9:16 변환 · 업로드 · 비서실 운영' },
    vooy: { name: '부이', emoji: '💬', duty: '릴스 이미지 · 노션 · 알림 · 급여 기록' },
    muse: { name: '뮤즈', emoji: '✨', duty: '크랙 캐릭터·스토리 · 맛의 기원 검수 · Gumroad 팩' },
    grok: { name: '그록', emoji: '🤖', duty: '해외 수익화 영문 · QA · 팩트 검수' }
  };

  var DEPARTMENTS = [
    {
      id: 'mgmt',
      no: 1,
      name: '경영·운영',
      floor: '2f',
      owner: '피클',
      tagline: '총괄 · 조율 · 스케줄',
      agents: ['pickle'],
      icon: 'briefcase',
      desc: '피클이 사옥 전체의 일정과 지시를 정리하고 부서 사이를 조율해요. 팀톡 소통방과 월간 운영 기록도 여기서 챙겨요.',
      projects: ['teamchat', 'work'],
      pin: { x: 40, y: 47 }
    },
    {
      id: 'content',
      no: 2,
      name: '콘텐츠·쇼츠',
      floor: '2f',
      owner: '키링',
      tagline: '맛의 기원 · 세모직',
      agents: ['keyring'],
      icon: 'play',
      desc: '키링이 숏폼 콘텐츠 제작과 업로드를 맡아요. 음식 역사 시리즈 ‘맛의 기원’과 픽셀아트 직업 체험 ‘세모직’을 만들어요.',
      projects: ['taste', 'taste-reels', 'semojik'],
      pin: { x: 64, y: 51 }
    },
    {
      id: 'story',
      no: 3,
      name: '스토리·블로그',
      floor: '1f',
      owner: '뮤즈',
      tagline: '사유, 제주 · 밤의 서고 · 크랙',
      agents: ['muse'],
      icon: 'book',
      desc: '뮤즈가 글과 이야기를 맡아요. 네이버 블로그 ‘사유, 제주’, 밤의 서고, 크랙 캐릭터 스토리를 써요.',
      projects: ['blog', 'crack'],
      pin: { x: 32, y: 69 }
    },
    {
      id: 'global',
      no: 4,
      name: '글로벌 외주·스토어',
      floor: '1f',
      owner: '피클 · 키링',
      tagline: 'Upwork · 크몽 · Gumroad',
      agents: ['pickle', 'keyring'],
      icon: 'globe',
      desc: '해외 외주와 디지털 스토어를 운영해요. Upwork·크몽 상품과 Gumroad ‘Dohyun Studio’ 디지털 팩을 관리해요.',
      projects: ['gumroad', 'saju'],
      pin: { x: 65, y: 73 }
    },
    {
      id: 'publish',
      no: 5,
      name: '디지털 출판·스톡',
      floor: 'roof',
      owner: '피클',
      tagline: 'KDP · Adobe Stock',
      agents: ['pickle'],
      icon: 'printer',
      desc: '전자책 출간과 스톡 자산을 맡아요. Amazon KDP 컬러링북·십자수 핸드북을 출간하고 Adobe Stock 판매 자산을 쌓아요.',
      projects: ['kdp'],
      pin: { x: 25, y: 26 }
    },
    {
      id: 'research',
      no: 6,
      name: '리서치·운영지원',
      floor: 'roof',
      owner: '부이 · 그록',
      tagline: '조사 · 데이터 정리',
      agents: ['vooy', 'grok'],
      icon: 'chart',
      desc: '부이와 그록이 조사와 운영을 지원해요. 신규 수익화 리서치, 데이터 정리, 노션·알림 기록을 맡아요.',
      projects: ['notion-home', 'ab-reminder'],
      pin: { x: 62, y: 29 }
    }
  ];

  var FALLBACK_TRACKS = 12;

  var ICONS = {
    briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7"/><path d="M3 12.5h18"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9.3 5 2.7-5 2.7z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5h9.5a3 3 0 0 1 3 3V19H7.5A2.5 2.5 0 0 0 5 16.5z"/><path d="M5 16.5A2.5 2.5 0 0 1 7.5 14h10"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M4 12h16"/><path d="M12 4c2.3 2.2 3.5 4.8 3.5 8s-1.2 5.8-3.5 8c-2.3-2.2-3.5-4.8-3.5-8S9.7 6.2 12 4Z"/></svg>',
    printer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5h6a2 2 0 0 1 2 2v11a1.5 1.5 0 0 0-1.5-1.5H4z"/><path d="M20 5.5h-6a2 2 0 0 0-2 2v11a1.5 1.5 0 0 1 1.5-1.5H20z"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19V9"/><path d="M10 19V5"/><path d="M15 19v-7"/><path d="M20 19V8"/></svg>'
  };

  var PIN_BG = { roof: '#1E3A5F', '2f': '#102033', '1f': '#3A6591' };

  var state = {
    floor: 'all',
    openDept: null,
    labelsHidden: false,
    status: null,
    chat: null,
    statusUpdatedAt: null,
    chatUpdatedAt: null,
    lastFetchAt: 0,
    fetching: false
  };

  var $ = function (id) { return document.getElementById(id); };

  var el = {
    liveChip: $('liveChip'),
    liveText: $('liveText'),
    refreshBtn: $('refreshBtn'),
    statDept: $('statDept'),
    statAgents: $('statAgents'),
    statTracks: $('statTracks'),
    statUpdated: $('statUpdated'),
    stage: $('buildingStage'),
    pins: $('pins'),
    labelToggle: $('labelToggle'),
    floorTabs: $('floorTabs'),
    floorHint: $('floorHint'),
    deptGrid: $('deptGrid'),
    deptCount: $('deptCount'),
    backdrop: $('sheetBackdrop'),
    sheet: $('deptSheet'),
    sheetClose: $('sheetClose'),
    sheetScroll: $('sheetScroll'),
    sheetFloor: $('sheetFloor'),
    sheetTitle: $('sheetTitle'),
    sheetTagline: $('sheetTagline'),
    sheetAgents: $('sheetAgents'),
    sheetDesc: $('sheetDesc'),
    sheetSource: $('sheetSource'),
    sheetProjects: $('sheetProjects'),
    sheetNote: $('sheetNote')
  };

  /* ── helpers ─────────────────────────────────────── */
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function plain(value) {
    return String(value == null ? '' : value).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  function parseDate(value) {
    if (!value) return null;
    var d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }

  function latestDate() {
    var list = [parseDate(state.statusUpdatedAt), parseDate(state.chatUpdatedAt)].filter(Boolean);
    if (!list.length) return null;
    return list.reduce(function (a, b) { return a > b ? a : b; });
  }

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function formatShort(d) {
    var now = new Date();
    if (sameDay(d, now)) return pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.getFullYear() === now.getFullYear()) return (d.getMonth() + 1) + '.' + d.getDate();
    return String(d.getFullYear()).slice(2) + '.' + (d.getMonth() + 1) + '.' + d.getDate();
  }

  function formatFull(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function formatStamp(value) {
    var d = parseDate(value);
    if (!d) return '';
    var now = new Date();
    if (sameDay(d, now)) return (d.getMonth() + 1) + '.' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    return (d.getMonth() + 1) + '.' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function readPref(key) {
    try { return window.localStorage.getItem(key); } catch (err) { return null; }
  }

  function writePref(key, value) {
    try { window.localStorage.setItem(key, value); } catch (err) { /* ignore */ }
  }

  /* ── render static pieces ────────────────────────── */
  function renderPins() {
    el.pins.innerHTML = DEPARTMENTS.map(function (d) {
      return '<button class="pin" type="button" data-dept="' + d.id + '" data-floor="' + d.floor + '" ' +
        'style="--x:' + d.pin.x + '%;--y:' + d.pin.y + '%;--pin-bg:' + PIN_BG[d.floor] + '" ' +
        'aria-label="' + esc(d.name) + ', ' + FLOOR_LABEL[d.floor] + ' — 부서 상세 보기">' +
        '<span class="pin__dot" aria-hidden="true">' + d.no + '</span>' +
        '<span class="pin__label">' + esc(d.name) + '</span>' +
        '</button>';
    }).join('');
  }

  function renderCards() {
    el.deptGrid.innerHTML = DEPARTMENTS.map(function (d) {
      return '<button class="dept-card" type="button" data-dept="' + d.id + '" data-floor="' + d.floor + '" aria-haspopup="dialog" ' +
        'aria-label="' + esc(d.name) + ', ' + esc(d.owner) + ', ' + FLOOR_LABEL[d.floor] + ' — 상세 보기">' +
        '<span class="dept-card__top">' +
          '<span class="dept-card__icon" aria-hidden="true">' + (ICONS[d.icon] || '') + '</span>' +
          '<span class="dept-card__floor">' + FLOOR_LABEL[d.floor] + '</span>' +
        '</span>' +
        '<span class="dept-card__name">' + esc(d.name) + '</span>' +
        '<span class="dept-card__owner">' + esc(d.owner) + '</span>' +
        '<span class="dept-card__tagline">' + esc(d.tagline) + '</span>' +
        '</button>';
    }).join('');
  }

  /* ── floor filter ────────────────────────────────── */
  function applyFloor(floor) {
    if (!FLOOR_HINT[floor]) floor = 'all';
    state.floor = floor;

    Array.prototype.forEach.call(el.floorTabs.querySelectorAll('.floor-tab'), function (tab) {
      var on = tab.getAttribute('data-floor') === floor;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    Array.prototype.forEach.call(el.pins.querySelectorAll('.pin'), function (pin) {
      var match = floor === 'all' || pin.getAttribute('data-floor') === floor;
      pin.classList.toggle('is-floor-match', floor !== 'all' && match);
      pin.classList.toggle('is-dim', !match);
    });

    Array.prototype.forEach.call(el.deptGrid.querySelectorAll('.dept-card'), function (card) {
      var match = floor === 'all' || card.getAttribute('data-floor') === floor;
      card.classList.toggle('is-floor-match', floor !== 'all' && match);
      card.classList.toggle('is-dim', !match);
    });

    el.floorHint.textContent = FLOOR_HINT[floor];

    if (floor === 'all') {
      el.deptCount.textContent = DEPARTMENTS.length + '개 부서';
    } else {
      var n = DEPARTMENTS.filter(function (d) { return d.floor === floor; }).length;
      el.deptCount.textContent = FLOOR_LABEL[floor] + ' ' + n + '개 부서';
    }
  }

  /* ── labels toggle ───────────────────────────────── */
  function applyLabels(hidden) {
    state.labelsHidden = !!hidden;
    el.stage.classList.toggle('labels-hidden', state.labelsHidden);
    el.labelToggle.setAttribute('aria-pressed', state.labelsHidden ? 'true' : 'false');
    el.labelToggle.textContent = state.labelsHidden ? '라벨 보기' : '라벨 숨김';
  }

  /* ── stats ───────────────────────────────────────── */
  function setLive(mode) {
    el.liveChip.setAttribute('data-state', mode);
    el.liveText.textContent = mode === 'live' ? '실시간' : mode === 'partial' ? '일부 연결' : mode === 'offline' ? '오프라인' : '연결 중';
  }

  function renderStats() {
    el.statDept.textContent = String(DEPARTMENTS.length);
    el.statAgents.textContent = String(Object.keys(AGENTS).length);

    var tracks = FALLBACK_TRACKS;
    if (state.status) {
      if (Array.isArray(state.status.projects)) {
        tracks = state.status.projects.length;
      } else if (Array.isArray(state.status.stats)) {
        var hit = state.status.stats.filter(function (s) { return s && s.key === 'projects'; })[0];
        if (hit && hit.num != null && !isNaN(Number(hit.num))) tracks = Number(hit.num);
      }
    }
    el.statTracks.textContent = String(tracks);

    var latest = latestDate();
    if (latest) {
      el.statUpdated.textContent = formatShort(latest);
      el.statUpdated.title = '최근 갱신 ' + formatFull(latest);
    } else {
      el.statUpdated.textContent = '—';
      el.statUpdated.removeAttribute('title');
    }
  }

  /* ── sheet ───────────────────────────────────────── */
  function renderSheet(deptId) {
    var d = DEPARTMENTS.filter(function (x) { return x.id === deptId; })[0];
    if (!d) return;

    el.sheetFloor.textContent = FLOOR_LABEL[d.floor];
    el.sheetTitle.textContent = d.name;
    el.sheetTagline.textContent = d.owner + ' · ' + d.tagline;
    el.sheetDesc.textContent = d.desc;

    el.sheetAgents.innerHTML = d.agents.map(function (agentId) {
      var a = AGENTS[agentId];
      if (!a) return '';
      return '<div class="agent-chip">' +
        '<span class="agent-chip__emoji" aria-hidden="true">' + a.emoji + '</span>' +
        '<span class="agent-chip__text">' +
          '<span class="agent-chip__name">' + esc(a.name) + '</span>' +
          '<span class="agent-chip__duty">' + esc(a.duty) + '</span>' +
        '</span>' +
      '</div>';
    }).join('');

    var projects = state.status && Array.isArray(state.status.projects) ? state.status.projects : null;

    if (!projects) {
      el.sheetSource.textContent = '';
      el.sheetProjects.innerHTML = '';
      el.sheetNote.textContent = '실시간 현황을 불러오지 못했어요. 아래 버튼으로 비서실에서 확인해 주세요.';
      return;
    }

    var byId = {};
    projects.forEach(function (p) { if (p && p.id) byId[p.id] = p; });

    var rows = d.projects.map(function (id) { return byId[id]; }).filter(Boolean);

    el.sheetProjects.innerHTML = rows.map(function (p) {
      var badge = plain(p.badge);
      var handle = plain(p.handle);
      return '<article class="proj">' +
        '<p class="proj__title">' + esc(plain(p.title)) + '</p>' +
        (badge ? '<span class="proj__badge">' + esc(badge) + '</span>' : '') +
        (handle ? '<p class="proj__handle">' + esc(handle) + '</p>' : '') +
      '</article>';
    }).join('');

    el.sheetSource.textContent = state.statusUpdatedAt ? 'status.json · ' + formatStamp(state.statusUpdatedAt) + ' 갱신' : 'status.json 기준';
    el.sheetNote.textContent = rows.length ? '' : '이 부서에 연결된 공개 프로젝트가 아직 없어요.';
  }

  var lastFocus = null;

  function openSheet(deptId) {
    var d = DEPARTMENTS.filter(function (x) { return x.id === deptId; })[0];
    if (!d) return;

    state.openDept = d.id;
    renderSheet(d.id);

    lastFocus = document.activeElement;
    el.sheetScroll.scrollTop = 0;
    el.sheet.classList.add('is-open');
    el.sheet.setAttribute('aria-hidden', 'false');
    el.backdrop.classList.add('is-open');
    document.body.classList.add('sheet-open');

    window.setTimeout(function () {
      try { el.sheetClose.focus({ preventScroll: true }); } catch (err) { el.sheetClose.focus(); }
    }, 80);
  }

  function closeSheet() {
    if (!state.openDept) return;
    state.openDept = null;
    el.sheet.classList.remove('is-open');
    el.sheet.setAttribute('aria-hidden', 'true');
    el.backdrop.classList.remove('is-open');
    document.body.classList.remove('sheet-open');

    if (lastFocus && typeof lastFocus.focus === 'function') {
      try { lastFocus.focus({ preventScroll: true }); } catch (err) { lastFocus.focus(); }
    }
    lastFocus = null;
  }

  function trapFocus(event) {
    if (event.key !== 'Tab' || !state.openDept) return;
    var focusables = el.sheet.querySelectorAll('button, a[href]');
    if (!focusables.length) return;
    var first = focusables[0];
    var last = focusables[focusables.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ── data ────────────────────────────────────────── */
  function fetchJson(url) {
    return fetch(url, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  function refreshData(manual) {
    if (state.fetching) return Promise.resolve();
    state.fetching = true;
    state.lastFetchAt = Date.now();
    if (manual) el.refreshBtn.classList.add('is-spinning');
    if (manual) setLive('loading');

    return Promise.all([
      fetchJson(STATUS_URL).then(function (v) { return { ok: true, value: v }; }, function () { return { ok: false }; }),
      fetchJson(CHAT_URL).then(function (v) { return { ok: true, value: v }; }, function () { return { ok: false }; })
    ]).then(function (results) {
      var okCount = 0;

      if (results[0].ok) {
        state.status = results[0].value;
        state.statusUpdatedAt = (results[0].value && (results[0].value.updated || results[0].value.updated_at)) || null;
        okCount += 1;
      }
      if (results[1].ok) {
        state.chat = results[1].value;
        var chat = results[1].value;
        state.chatUpdatedAt = (chat && chat.updated_at) || null;
        if (!state.chatUpdatedAt && chat && Array.isArray(chat.messages) && chat.messages.length) {
          state.chatUpdatedAt = chat.messages[chat.messages.length - 1].created_at || null;
        }
        okCount += 1;
      }

      renderStats();
      setLive(okCount === 2 ? 'live' : okCount === 1 ? 'partial' : 'offline');
      if (state.openDept) renderSheet(state.openDept);
    }).catch(function () {
      renderStats();
      setLive('offline');
    }).then(function () {
      state.fetching = false;
      if (manual) window.setTimeout(function () { el.refreshBtn.classList.remove('is-spinning'); }, 350);
    });
  }

  /* ── wiring ──────────────────────────────────────── */
  function init() {
    renderPins();
    renderCards();
    applyFloor('all');
    applyLabels(readPref(LABEL_PREF_KEY) === '1');

    el.floorTabs.addEventListener('click', function (event) {
      var tab = event.target.closest('.floor-tab');
      if (tab) applyFloor(tab.getAttribute('data-floor'));
    });

    el.labelToggle.addEventListener('click', function () {
      applyLabels(!state.labelsHidden);
      writePref(LABEL_PREF_KEY, state.labelsHidden ? '1' : '0');
    });

    el.pins.addEventListener('click', function (event) {
      var pin = event.target.closest('.pin');
      if (pin) openSheet(pin.getAttribute('data-dept'));
    });

    el.deptGrid.addEventListener('click', function (event) {
      var card = event.target.closest('.dept-card');
      if (card) openSheet(card.getAttribute('data-dept'));
    });

    el.sheetClose.addEventListener('click', closeSheet);
    el.backdrop.addEventListener('click', closeSheet);
    el.sheet.addEventListener('keydown', trapFocus);
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && state.openDept) closeSheet();
    });

    el.refreshBtn.addEventListener('click', function () { refreshData(true); });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && Date.now() - state.lastFetchAt > 30000) refreshData(false);
    });

    window.setInterval(function () {
      if (!document.hidden) refreshData(false);
    }, 120000);

    renderStats();
    refreshData(false);

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () { /* offline fallback 없이도 동작 */ });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
