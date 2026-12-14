/* AI 비서실 — 대시보드 스크립트
   피클 AI + 메타 뮤즈가 같은 방에서 말하는 화면.
   config.js 에는 API_BASE 와 GOOGLE_CLIENT_ID 만 둡니다(비밀값 금지). */
(function () {
  "use strict";

  var CFG = window.AI_OFFICE_CONFIG || {};
  var API_BASE = String(CFG.API_BASE || "").replace(/\/+$/, "");
  var CLIENT_ID = String(CFG.GOOGLE_CLIENT_ID || "");
  var DEMO = new URLSearchParams(location.search).get("demo") === "1";
  var SESSION_KEY = "ai-office.session";
  var PREFS_KEY = "ai-office.prefs";

  var $ = function (sel) { return document.querySelector(sel); };
  var state = {
    session: null,
    target: "muse",
    mode: "single",
    turns: 6,
    tab: "brief",
    items: [],
    pollTimer: null,
    googleReady: false
  };

  /* ------------------------------------------------------------------ util */
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function timeLabel(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false
    }).format(d);
  }

  function dateKey(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", weekday: "short"
    }).format(d);
  }

  function toast(text, ms) {
    var node = $("#toast");
    node.textContent = text;
    node.classList.remove("hidden");
    clearTimeout(node._t);
    node._t = setTimeout(function () { node.classList.add("hidden"); }, ms || 2600);
  }

  function show(id) {
    ["#view-setup", "#view-login", "#view-app"].forEach(function (sel) {
      $(sel).classList.toggle("hidden", sel !== id);
    });
  }

  function speakerOf(source) {
    if (source === "pickle") return { name: "피클 AI", cls: "pickle", initial: "피" };
    return { name: "메타 뮤즈", cls: "muse", initial: "뮤" };
  }

  /* ------------------------------------------------------------------ demo */
  function demoItems() {
    var now = Date.now();
    var iso = function (minutesAgo) { return new Date(now - minutesAgo * 60000).toISOString(); };
    return [
      {
        id: "demo01", source: "agent-room", status: "done", acked: false,
        message: "[자동 회의 1/6] 주제: 12월 신제품 텀블러 홍보\n사용자 지시: 12월 신제품 텀블러 홍보를 기획해 줘. 예산은 30만원, 채널은 인스타그램 중심.\n\n직전 검토를 보완해 아이디어·카피·구성을 3~6문장으로 제안하세요.",
        reply: "겨울 텀블러는 '손난로 대신'이라는 각도가 좋습니다. 30만원이면 릴스 3편과 협찬 1건이 현실적이고, 첫 주에 '출근길 3분' 시리즈로 온도를 체감시키는 구성이 어울립니다. 카피는 \"따뜻함은 들고 다니는 것\"부터 시작해 보세요.",
        created_at: iso(46), replied_at: iso(44), meeting_id: "demo-mtg", topic: "12월 신제품 텀블러 홍보",
        turn_index: 1, max_turns: 6, turns_left: 5
      },
      {
        id: "demo02", source: "pickle", status: "done", acked: false,
        message: "[자동 회의 2/6] 주제: 12월 신제품 텀블러 홍보\n상대 직전 답변: 겨울 텀블러는 '손난로 대신'…",
        reply: "실행 기준으로 보면 촬영은 12/18까지 끝내야 12/22 발행이 가능합니다. 릴스 3편은 같은 촬영본에서 컷을 나누면 제작비를 20만원대로 낮출 수 있고, 협찬 1건은 12/17까지 섭외를 확정해야 일정이 밀리지 않습니다.",
        created_at: iso(43), replied_at: iso(41), meeting_id: "demo-mtg", topic: "12월 신제품 텀블러 홍보",
        turn_index: 2, max_turns: 6, turns_left: 4
      },
      {
        id: "demo03", source: "agent-room", status: "done", acked: false,
        message: "[자동 회의 3/6] 주제: 12월 신제품 텀블러 홍보\n상대 직전 답변: 실행 기준으로 보면…",
        reply: "그 일정이면 카피는 짧게 가는 편이 좋습니다. \"출근길 3분, 12시간 따뜻하게\"로 메인을 잡고 릴스마다 한 문장씩만 붙이세요. 12/22 발행에 맞춰 예약 발행 문구까지 이번 주에 확정해 두겠습니다.",
        created_at: iso(40), replied_at: iso(38), meeting_id: "demo-mtg", topic: "12월 신제품 텀블러 홍보",
        turn_index: 3, max_turns: 6, turns_left: 3
      },
      {
        id: "demo04", source: "pickle", status: "pending", acked: false,
        message: "[자동 회의 4/6] 주제: 12월 신제품 텀블러 홍보\n상대 직전 답변: 그 일정이면 카피는 짧게…",
        reply: null,
        created_at: iso(36), replied_at: null, meeting_id: "demo-mtg", topic: "12월 신제품 텀블러 홍보",
        turn_index: 4, max_turns: 6, turns_left: 2
      },
      {
        id: "demo05", source: "pickle", status: "done", acked: true,
        message: "이번 주 금요일 오후 일정 비워 줘.",
        reply: "금요일 15시 이후 일정 세 건을 모두 비웠습니다. 대신 목요일 오전으로 옮겨 둔 일정이 하나 있어요.",
        created_at: iso(180), replied_at: iso(177), meeting_id: null, topic: null,
        turn_index: 1, max_turns: 1, turns_left: 0
      }
    ];
  }

  /* ------------------------------------------------------------------ api */
  function ApiError(message, status) {
    this.name = "ApiError";
    this.message = message;
    this.status = status;
  }
  ApiError.prototype = Object.create(Error.prototype);

  function api(path, options) {
    options = options || {};
    var headers = { "Content-Type": "application/json" };
    if (options.auth !== false && state.session && state.session.token) {
      headers.Authorization = "Bearer " + state.session.token;
    }
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 60000);
    var init = {
      method: options.method || "GET",
      headers: headers,
      cache: "no-store",
      signal: controller.signal
    };
    if (options.body) init.body = JSON.stringify(options.body);
    return fetch(API_BASE + path, init).then(function (res) {
      clearTimeout(timer);
      if (res.status === 401 && options.auth !== false) {
        logout("다시 로그인해 주세요.");
        throw new ApiError("unauthorized", 401);
      }
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) throw new ApiError(data.detail || ("HTTP " + res.status), res.status);
        return data;
      });
    }, function (err) {
      clearTimeout(timer);
      throw new ApiError(err.name === "AbortError" ? "서버 응답이 늦습니다. 잠시 뒤 다시 시도해 주세요." : "네트워크에 연결하지 못했습니다.", 0);
    });
  }

  /* ------------------------------------------------------------------ session */
  function readSession() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); }
    catch (e) { return null; }
  }

  function saveSession(session) {
    state.session = session;
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function clearSession() {
    state.session = null;
    sessionStorage.removeItem(SESSION_KEY);
  }

  function logout(message) {
    stopPolling();
    clearSession();
    state.items = [];
    $("#login-error").classList.toggle("hidden", !message);
    $("#login-error").textContent = message || "";
    show("#view-login");
    if (window.google && window.google.accounts && state.googleReady) {
      window.google.accounts.id.disableAutoSelect();
    }
  }

  /* ------------------------------------------------------------------ login */
  function configReady() {
    return API_BASE && CLIENT_ID && API_BASE.indexOf("YOUR-") === -1 && CLIENT_ID.indexOf("YOUR-") === -1;
  }

  function onCredential(response) {
    if (!response || !response.credential) return;
    api("/api/auth/google", { method: "POST", body: { credential: response.credential }, auth: false })
      .then(function (data) {
        saveSession({ token: data.token, email: data.email, name: data.name, expires_at: data.expires_at });
        enterApp();
      })
      .catch(function (err) {
        var text = "로그인하지 못했습니다.";
        if (err.status === 403) text = "이 Google 계정은 초대 목록에 없습니다. ALLOWED_EMAILS 를 확인해 주세요.";
        else if (err.status === 503) text = "서버에 GOOGLE_CLIENT_ID 가 설정되지 않았습니다.";
        else if (err.message) text = err.message;
        $("#login-error").classList.remove("hidden");
        $("#login-error").textContent = text;
      });
  }

  function initGoogle() {
    if (!window.google || !window.google.accounts || !window.google.accounts.id) {
      setTimeout(initGoogle, 400);
      return;
    }
    state.googleReady = true;
    window.google.accounts.id.initialize({
      client_id: CLIENT_ID,
      callback: onCredential,
      auto_select: false,
      cancel_on_tap_outside: true,
      use_fedcm_for_prompt: true
    });
    var target = $("#gsi-button");
    target.innerHTML = "";
    window.google.accounts.id.renderButton(target, {
      type: "standard",
      theme: "filled_black",
      size: "large",
      shape: "pill",
      text: "signin_with",
      logo_alignment: "left",
      locale: "ko",
      width: 260
    });
  }

  /* ------------------------------------------------------------------ app */
  function enterApp() {
    if (!state.session) return;
    $("#user-email").textContent = state.session.email || "";
    show("#view-app");
    restorePrefs();
    setTab(state.tab || "brief");
    loadFeed();
    startPolling();
  }

  function restorePrefs() {
    try {
      var prefs = JSON.parse(sessionStorage.getItem(PREFS_KEY) || "null");
      if (prefs && (prefs.target === "muse" || prefs.target === "pickle")) state.target = prefs.target;
      if (prefs && (prefs.mode === "single" || prefs.mode === "meeting")) state.mode = prefs.mode;
      if (prefs && [4, 6, 8].indexOf(prefs.turns) !== -1) state.turns = prefs.turns;
    } catch (e) { /* ignore */ }
    renderComposer();
  }

  function savePrefs() {
    sessionStorage.setItem(PREFS_KEY, JSON.stringify({ target: state.target, mode: state.mode, turns: state.turns }));
  }

  function renderComposer() {
    document.querySelectorAll("#target .seg").forEach(function (btn) {
      var on = btn.dataset.target === state.target;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-checked", on ? "true" : "false");
    });
    document.querySelectorAll("#mode .seg").forEach(function (btn) {
      var on = btn.dataset.mode === state.mode;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-checked", on ? "true" : "false");
    });
    document.querySelectorAll("#turns .pill").forEach(function (btn) {
      btn.classList.toggle("is-active", Number(btn.dataset.turns) === state.turns);
    });
    var meeting = state.mode === "meeting";
    $("#turns-row").hidden = !meeting;
    document.querySelectorAll("#target .seg").forEach(function (btn) { btn.disabled = meeting; });
    $("#target").style.opacity = meeting ? ".45" : "1";
    $("#turns-hint").textContent = meeting ? "뮤즈가 먼저 시작합니다 · 최대 10턴" : "";
    $("#btn-send").textContent = meeting ? "회의 시작" : "보내기";
  }

  function setTab(tab) {
    state.tab = tab;
    $("#tab-brief").classList.toggle("is-active", tab === "brief");
    $("#tab-room").classList.toggle("is-active", tab === "room");
    $("#tab-brief").setAttribute("aria-selected", tab === "brief" ? "true" : "false");
    $("#tab-room").setAttribute("aria-selected", tab === "room" ? "true" : "false");
    $("#panel-brief").classList.toggle("hidden", tab !== "brief");
    $("#panel-room").classList.toggle("hidden", tab !== "room");
    startPolling();
    loadFeed();
  }

  function startPolling() {
    stopPolling();
    var interval = state.tab === "brief" ? 25000 : 28000;
    state.pollTimer = setInterval(loadFeed, interval);
  }

  function stopPolling() {
    if (state.pollTimer) clearInterval(state.pollTimer);
    state.pollTimer = null;
  }

  /* ------------------------------------------------------------------ data */
  function loadFeed() {
    if (DEMO) {
      state.items = demoItems();
      render();
      return Promise.resolve();
    }
    return api("/api/agent-chat/feed?limit=100")
      .then(function (data) {
        state.items = (data.items || []).slice().sort(function (a, b) {
          return String(a.created_at).localeCompare(String(b.created_at));
        });
        render();
        $("#feed-status").textContent = "마지막 동기화 " + timeLabel(new Date().toISOString()) + " · 28초마다";
      })
      .catch(function (err) {
        if (err.status === 401) return;
        $("#feed-status").textContent = err.message || "동기화 실패";
      });
  }

  function render() {
    renderBrief();
    renderRoom();
  }

  /* ---- 탭 1: 보낸 지시(1회 질문) ---- */
  function renderBrief() {
    var list = $("#brief-list");
    var singles = state.items.filter(function (item) { return !item.meeting_id; }).slice().reverse();
    list.innerHTML = "";
    if (!singles.length) {
      var empty = el("p", "empty", "아직 보낸 지시가 없습니다. 위에서 첫 지시를 보내 보세요.");
      list.appendChild(empty);
      return;
    }
    singles.slice(0, 15).forEach(function (item) {
      var sp = speakerOf(item.source);
      var card = el("div", "brief-card");
      var top = el("div", "brief-top");
      var who = el("div", "brief-who");
      var dot = el("i", "dot " + (sp.cls === "pickle" ? "dot-mint" : "dot-lav"));
      who.appendChild(dot);
      who.appendChild(el("span", null, "→ " + sp.name));
      top.appendChild(who);
      top.appendChild(el("span", "brief-time", timeLabel(item.created_at)));
      card.appendChild(top);
      card.appendChild(el("p", "brief-q", item.message));
      if (item.reply) {
        var answer = el("div", "brief-a" + (sp.cls === "pickle" ? " pickle" : ""));
        answer.textContent = item.reply;
        card.appendChild(answer);
      } else {
        var waiting = el("div", "waiting");
        waiting.appendChild(el("span", null, "답변을 기다리는 중"));
        var dots = el("span", "dots");
        dots.appendChild(el("i")); dots.appendChild(el("i")); dots.appendChild(el("i"));
        waiting.appendChild(dots);
        card.appendChild(waiting);
      }
      if (item.reply) {
        var actions = el("div", "brief-actions");
        var ack = el("button", "ack-btn" + (item.acked ? " is-done" : ""), item.acked ? "확인함" : "확인");
        ack.type = "button";
        if (!item.acked) {
          ack.addEventListener("click", function () {
            if (DEMO) {
              item.acked = true;
              ack.textContent = "확인함";
              ack.classList.add("is-done");
              ack.disabled = true;
              return;
            }
            ack.disabled = true;
            ack.textContent = "확인 중…";
            api("/api/muse-chat/ack", { method: "POST", body: { ids: [item.id] } })
              .then(function () { item.acked = true; ack.textContent = "확인함"; ack.classList.add("is-done"); ack.disabled = true; })
              .catch(function (err) { ack.disabled = false; ack.textContent = "확인"; toast(err.message || "확인하지 못했습니다."); });
          });
        } else {
          ack.disabled = true;
        }
        actions.appendChild(ack);
        card.appendChild(actions);
      }
      list.appendChild(card);
    });
  }

  /* ---- 탭 2: 에이전트 채팅방 ---- */
  function userInstruction(item) {
    if (!item.meeting_id) return item.message || "";
    var label = "사용자 지시: ";
    var text = String(item.message || "");
    var idx = text.indexOf(label);
    if (idx === -1) return "";
    var rest = text.slice(idx + label.length);
    return rest.split("\n\n직전 검토를 보완해")[0].split("\n\n위 내용을")[0].split("\n\n이번이 마지막")[0].trim();
  }

  function meetingCard(topic, turn, max) {
    var card = el("div", "meeting-card");
    var top = el("div", "mc-top");
    top.appendChild(el("span", "mc-chip", "자동 회의"));
    top.appendChild(el("span", "mc-count", turn + " / " + max));
    card.appendChild(top);
    card.appendChild(el("div", "mc-topic", "주제 · " + (topic || "자동 회의")));
    return card;
  }

  function turnBadge(turn, max, speaker) {
    var badge = el("div", "turn-badge");
    var b = el("b", null, "회의 " + turn + "/" + max);
    badge.appendChild(b);
    badge.appendChild(el("span", null, speaker.name + "에게 전달"));
    return badge;
  }

  function bubbleRow(speaker, text, time, pending) {
    var row = el("div", "msg left " + speaker.cls);
    var avatar = el("div", "avatar " + speaker.cls, speaker.initial);
    var body = el("div", "msg-body");
    body.appendChild(el("div", "msg-who", speaker.name + " · " + time));
    if (pending) {
      var bubble = el("div", "bubble pending");
      bubble.appendChild(el("span", null, "답변을 기다리는 중"));
      var dots = el("span", "dots");
      dots.appendChild(el("i")); dots.appendChild(el("i")); dots.appendChild(el("i"));
      bubble.appendChild(dots);
      body.appendChild(bubble);
    } else {
      body.appendChild(el("div", "bubble", text));
    }
    row.appendChild(avatar);
    row.appendChild(body);
    return row;
  }

  function meRow(text, time) {
    var row = el("div", "msg right me");
    var body = el("div", "msg-body");
    body.appendChild(el("div", "msg-who", "나 · " + time));
    body.appendChild(el("div", "bubble", text));
    row.appendChild(body);
    return row;
  }

  function renderRoom() {
    var feed = $("#feed");
    feed.innerHTML = "";
    if (!state.items.length) {
      feed.appendChild(el("p", "empty", "아직 대화가 없습니다. 비서실 지시에서 첫 메시지를 보내면 여기에 흐릅니다."));
      return;
    }
    var lastDate = "";

    state.items.forEach(function (item) {
      var speaker = speakerOf(item.source);
      var day = dateKey(item.created_at);
      if (day && day !== lastDate) {
        lastDate = day;
        var sep = el("div", "turn-badge");
        sep.appendChild(el("b", null, day));
        feed.appendChild(sep);
      }

      if (item.meeting_id) {
        if (Number(item.turn_index) === 1) {
          feed.appendChild(meetingCard(item.topic, item.turn_index, item.max_turns));
          var instruction = userInstruction(item);
          if (instruction) feed.appendChild(meRow(instruction, timeLabel(item.created_at)));
        } else {
          feed.appendChild(turnBadge(item.turn_index, item.max_turns, speaker));
        }
      } else {
        feed.appendChild(meRow(item.message, timeLabel(item.created_at)));
      }

      feed.appendChild(
        bubbleRow(
          speaker,
          item.reply,
          timeLabel(item.replied_at || item.created_at),
          item.status !== "done"
        )
      );
    });
  }

  /* ------------------------------------------------------------------ send */
  function send(event) {
    event.preventDefault();
    var message = $("#message").value.trim();
    if (!message) { $("#message").focus(); return; }
    var meeting = state.mode === "meeting";
    var body = {
      message: message,
      target: state.target,
      meeting_turns: meeting ? state.turns : 1
    };
    var btn = $("#btn-send");
    btn.disabled = true;
    btn.textContent = meeting ? "시작하는 중…" : "보내는 중…";
    api("/api/muse-chat/send", { method: "POST", body: body })
      .then(function (data) {
        $("#message").value = "";
        $("#char-count").textContent = "0 / 2000";
        if (data.meeting) {
          toast("자동 회의를 시작했습니다 · 채팅방에서 이어집니다");
          setTab("room");
        } else {
          toast("지시를 보냈습니다 · 답변은 25초 안에 표시됩니다");
          loadFeed();
        }
      })
      .catch(function (err) {
        toast(err.message || "보내지 못했습니다.");
      })
      .then(function () {
        btn.disabled = false;
        renderComposer();
      });
  }

  /* ------------------------------------------------------------------ wire */
  function bind() {
    $("#tab-brief").addEventListener("click", function () { setTab("brief"); });
    $("#tab-room").addEventListener("click", function () { setTab("room"); });
    $("#btn-refresh-brief").addEventListener("click", function () { loadFeed(); });
    $("#btn-refresh-room").addEventListener("click", function () { loadFeed(); });
    $("#btn-logout").addEventListener("click", function () { logout(""); });

    $("#target").addEventListener("click", function (event) {
      var btn = event.target.closest(".seg");
      if (!btn || btn.disabled) return;
      state.target = btn.dataset.target;
      savePrefs();
      renderComposer();
    });

    $("#mode").addEventListener("click", function (event) {
      var btn = event.target.closest(".seg");
      if (!btn) return;
      state.mode = btn.dataset.mode;
      savePrefs();
      renderComposer();
    });

    $("#turns").addEventListener("click", function (event) {
      var btn = event.target.closest(".pill");
      if (!btn) return;
      state.turns = Number(btn.dataset.turns);
      savePrefs();
      renderComposer();
    });

    $("#composer").addEventListener("submit", send);
    $("#message").addEventListener("input", function (event) {
      $("#char-count").textContent = event.target.value.length + " / 2000";
    });
    $("#message").addEventListener("keydown", function (event) {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) send(event);
    });

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && state.session) loadFeed();
    });
  }

  /* ------------------------------------------------------------------ boot */
  function boot() {
    bind();
    if (DEMO) {
      document.title = "AI 비서실 (미리보기)";
      var brand = document.querySelector(".brand-text");
      if (brand) brand.textContent = "AI 비서실 · 미리보기";
      state.session = { token: "demo", email: "preview@ai-office" };
      $("#user-email").textContent = "미리보기 모드";
      show("#view-app");
      restorePrefs();
      setTab("brief");
      loadFeed();
      return;
    }
    if (!configReady()) {
      show("#view-setup");
      return;
    }
    initGoogle();
    var session = readSession();
    if (session && session.token) {
      state.session = session;
      api("/api/auth/me")
        .then(function (data) {
          state.session.email = data.email || session.email;
          saveSession(state.session);
          enterApp();
        })
        .catch(function () { logout("세션이 만료되었습니다. 다시 로그인해 주세요."); });
    } else {
      show("#view-login");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
