/* BRAC AI chat widget — custom UI on the Shrobon (Chatwoot) public client API.
   Config: window.BRAC_CHAT_CONFIG = { base: "https://<host>", inbox: "<inbox identifier>", avatar: "brac-ai.png" }
   Page API: window.BRACChat.open(), window.BRACChat.ask(text)
*/
(function () {
  "use strict";
  var CFG = window.BRAC_CHAT_CONFIG || {};
  if (!CFG.base || !CFG.inbox) { console.warn("BRAC chat: missing config"); return; }
  var API = CFG.base.replace(/\/$/, "") + "/public/api/v1/inboxes/" + CFG.inbox;
  var AVATAR = CFG.avatar || "brac-ai.png";
  var LS_KEY = "brac_ai_chat_v1_" + CFG.inbox.slice(0, 8);
  var REPLY_TIMEOUT_MS = CFG.replyTimeoutMs || 60000; // no reply in a minute: offer a call back
  var FAST_POLL = 2000, IDLE_POLL = 6000, CLOSED_POLL = 15000;
  // The bot posts the account's handover text when the AI hands over. Recognise it (any language we set).
  var HANDOVER_MARKERS = [
    "we don't have an answer to your query right now",
    "we do not have an answer to your query right now",
    "one of our agents will reach out",
    "আমাদের একজন প্রতিনিধি আপনার সাথে যোগাযোগ"
  ];

  var T = {
    en: {
      title: "BRAC AI", status: "Online · replies in seconds", launch: "Ask BRAC AI",
      welcome: "Welcome to BRAC Bank! I'm BRAC AI. Ask me about accounts, cards, loans or Premium Banking lounges, in English or বাংলা.",
      chips: ["Lounge service ache ki?", "Which card suits me for travel?", "Home loan er jonno ki lagbe?", "Astha app e kivabe register korbo?"],
      typing: "BRAC AI is typing…", placeholder: "Type your question…", send: "Send",
      note: "BRAC AI can make mistakes. Never share your PIN, OTP or card number.",
      agent: "BRAC Bank agent",
      handover: "Dear Valued Customer, we don't have an answer to your query right now. One of our agents will reach out to you shortly. Please share your name and phone number.",
      timeout: "Dear Valued Customer, we couldn't get an answer for you right now. One of our agents will reach out to you shortly. Please share your name and phone number.",
      name: "Your name", phone: "Mobile number", phoneHint: "e.g. 01712345678",
      consent: "We will use this number only to contact you about this query.",
      submit: "Request a call back", sending: "Sending…",
      errName: "Please enter your name.", errPhone: "Please enter a valid Bangladeshi mobile number (01XXXXXXXXX).",
      errCard: "Please don't share card or account numbers here.",
      thanks: function (n, p) { return "Thank you, " + n + ". Our agent will contact you at " + p + " as soon as possible. For urgent help, call 16221 (24/7)."; },
      haveNumber: function (l4) { return "Dear Valued Customer, we don't have an answer to your query right now. One of our agents will contact you at your number ending " + l4 + " shortly."; },
      otherNumber: "Use a different number",
      collect: "Share your details below and our team will contact you.",
      haveNumberShort: function (l4) { return "One of our agents can contact you at your number ending " + l4 + "."; },
      cardWarn: "For your safety, this message was not sent. Never share your card number, PIN or OTP with anyone, including BRAC AI. For card issues call 16221.",
      sendFail: "Not sent. Tap to retry.", startFail: "We couldn't connect right now. Please try again, or call 16221 (24/7).",
      newChat: "Start a new chat", newChatConfirm: "Start a new chat? This conversation will be cleared from this screen.",
      close: "Close chat", tooLong: "Please keep your message under 1,000 characters."
    },
    bn: {
      title: "BRAC AI", status: "অনলাইন · দ্রুত উত্তর দেয়", launch: "BRAC AI-কে জিজ্ঞাসা করুন",
      welcome: "ব্র্যাক ব্যাংকে স্বাগতম! আমি BRAC AI। অ্যাকাউন্ট, কার্ড, লোন বা প্রিমিয়াম ব্যাংকিং লাউঞ্জ নিয়ে বাংলা বা ইংরেজিতে প্রশ্ন করুন।",
      chips: ["লাউঞ্জ সেবা আছে কি?", "ভ্রমণের জন্য কোন কার্ড ভালো?", "হোম লোনের জন্য কী লাগবে?", "Astha অ্যাপে কীভাবে রেজিস্টার করব?"],
      typing: "BRAC AI লিখছে…", placeholder: "আপনার প্রশ্ন লিখুন…", send: "পাঠান",
      note: "BRAC AI ভুল করতে পারে। কখনো পিন, ওটিপি বা কার্ড নম্বর শেয়ার করবেন না।",
      agent: "ব্র্যাক ব্যাংক প্রতিনিধি",
      handover: "সম্মানিত গ্রাহক, এই মুহূর্তে আপনার প্রশ্নের উত্তর আমাদের কাছে নেই। আমাদের একজন প্রতিনিধি শীঘ্রই আপনার সাথে যোগাযোগ করবেন। অনুগ্রহ করে আপনার নাম ও ফোন নম্বর দিন।",
      timeout: "সম্মানিত গ্রাহক, এই মুহূর্তে আমরা উত্তর দিতে পারছি না। আমাদের একজন প্রতিনিধি শীঘ্রই আপনার সাথে যোগাযোগ করবেন। অনুগ্রহ করে আপনার নাম ও ফোন নম্বর দিন।",
      name: "আপনার নাম", phone: "মোবাইল নম্বর", phoneHint: "যেমন 01712345678",
      consent: "এই নম্বরটি শুধু এই বিষয়ে আপনার সাথে যোগাযোগের জন্য ব্যবহার করা হবে।",
      submit: "কল ব্যাকের অনুরোধ করুন", sending: "পাঠানো হচ্ছে…",
      errName: "অনুগ্রহ করে আপনার নাম লিখুন।", errPhone: "অনুগ্রহ করে সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)।",
      errCard: "অনুগ্রহ করে এখানে কার্ড বা অ্যাকাউন্ট নম্বর দেবেন না।",
      thanks: function (n, p) { return "ধন্যবাদ, " + n + "। আমাদের প্রতিনিধি যত দ্রুত সম্ভব " + p + " নম্বরে আপনার সাথে যোগাযোগ করবেন। জরুরি প্রয়োজনে 16221 (২৪/৭) নম্বরে কল করুন।"; },
      haveNumber: function (l4) { return "সম্মানিত গ্রাহক, এই মুহূর্তে আপনার প্রশ্নের উত্তর আমাদের কাছে নেই। আমাদের একজন প্রতিনিধি শীঘ্রই আপনার ..." + l4 + " নম্বরে যোগাযোগ করবেন।"; },
      otherNumber: "অন্য নম্বর দিন",
      collect: "নিচে আপনার তথ্য দিন, আমাদের টিম আপনার সাথে যোগাযোগ করবে।",
      haveNumberShort: function (l4) { return "আমাদের একজন প্রতিনিধি আপনার ..." + l4 + " নম্বরে যোগাযোগ করতে পারবেন।"; },
      cardWarn: "আপনার নিরাপত্তার জন্য বার্তাটি পাঠানো হয়নি। কার্ড নম্বর, পিন বা ওটিপি কারো সাথে শেয়ার করবেন না, BRAC AI-এর সাথেও নয়। কার্ড সংক্রান্ত সমস্যায় 16221 নম্বরে কল করুন।",
      sendFail: "পাঠানো যায়নি। আবার চেষ্টা করতে চাপুন।", startFail: "এই মুহূর্তে সংযোগ দেওয়া যাচ্ছে না। আবার চেষ্টা করুন অথবা 16221 (২৪/৭) নম্বরে কল করুন।",
      newChat: "নতুন চ্যাট শুরু করুন", newChatConfirm: "নতুন চ্যাট শুরু করবেন? এই কথোপকথনটি এই স্ক্রিন থেকে মুছে যাবে।",
      close: "চ্যাট বন্ধ করুন", tooLong: "অনুগ্রহ করে ১,০০০ অক্ষরের মধ্যে লিখুন।"
    }
  };

  // ---------- state ----------
  function load() { try { return JSON.parse(localStorage.getItem(LS_KEY)) || {}; } catch (e) { return {}; } }
  function norm(x) {
    x = x || {};
    x.local = x.local || [];               // local cards: {type, afterId, key}
    x.handoverDone = x.handoverDone || {}; // server message id -> card shown
    x.doneCards = x.doneCards || {};       // cards whose form was submitted
    // older builds guessed handovers from the reply text: drop those cards
    x.local = x.local.filter(function (l) { return !l.hideMsg && l.type !== "fallback"; });
    return x;                              // x.gen: when this chat was started (newer chat wins across tabs)
  }
  var S = norm(load());
  // Several tabs share one stored chat. A tab never writes over a newer chat started in another tab; it follows it.
  function save() {
    try {
      var cur = load();
      if (cur.gen && (!S.gen || cur.gen > S.gen)) { adopt(cur); return; }
      localStorage.setItem(LS_KEY, JSON.stringify(S));
    } catch (e) {}
  }
  var server = [];                 // server messages (sorted by id)
  var pending = [];                // local outgoing not yet acknowledged
  var waiting = null;              // { since, afterId }
  var open = false, unread = 0, pollTimer = null, starting = null;

  function isBangla(s) { return /[ঀ-৿]/.test(s || ""); }
  function lang() { return S.lang === "bn" ? "bn" : "en"; }
  function t(k) { return T[lang()][k]; }

  // ---------- helpers ----------
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function md(src) {
    var s = esc(src || "");
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/(^|[\s(（])(https?:\/\/[^\s<]+[^\s<.,;:!?)'"।])/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
    s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>").replace(/(^|\s)\*([^*\n]+)\*(?=\s|$)/g, "$1<em>$2</em>");
    var out = [], list = null;
    s.split(/\n/).forEach(function (line) {
      var m = line.match(/^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/);
      if (m) {
        var type = m[1] ? "ol" : "ul";
        if (!list || list.type !== type) { if (list) out.push("</" + list.type + ">"); list = { type: type }; out.push("<" + type + ">"); }
        out.push("<li>" + m[2] + "</li>");
      } else {
        if (list) { out.push("</" + list.type + ">"); list = null; }
        if (line.trim()) out.push("<p>" + line + "</p>");
      }
    });
    if (list) out.push("</" + list.type + ">");
    return out.join("");
  }
  function looksLikeCard(s) {
    // ignore Bangladeshi mobile numbers (with or without +88) before looking for 13-19 digit card/account runs
    var x = String(s || "").replace(/(?:\+?\s*8\s*8[\s-]*)?0[\s-]*1[\s-]*[3-9](?:[\s-]*\d){8}(?!\d)/g, " ");
    var m = x.replace(/[^\d -]/g, " ").match(/(?:\d[ -]?){13,19}/);
    return !!m && m[0].replace(/\D/g, "").length >= 13;
  }
  function looksLikeOtp(s) { return (/\b(otp|o\.t\.p|pin)\b/i.test(s) || /(ওটিপি|পিন)/.test(s)) && /(^|\D)\d{4,8}(\D|$)/.test(s); }
  // the bot itself asks for contact details (callback / complaint flows in the prompt)
  function asksForDetails(c) {
    var x = (c || "").toLowerCase();
    var en = /share your (full )?name/.test(x) && /(mobile|phone|contact)( number)?|number/.test(x);
    var bn = /নাম/.test(c || "") && /(মোবাইল|ফোন)/.test(c || "") && /(জানা|দিন|শেয়ার)/.test(c || "");
    return en || bn;
  }
  function recentPhone() {
    var ins = server.filter(function (m) { return m.message_type === 0; }).slice(-4).reverse();
    for (var i = 0; i < ins.length; i++) { var m = (ins[i].content || "").match(/(?:\+?88)?01[3-9]\d{8}/); if (m) return m[0]; }
    return "";
  }
  // the AI confirms recorded details after our form already thanked the customer: hide that duplicate
  function isRecordedThanks(c) { return /recorded your details|তথ্যগুলো আমরা সংগ্রহ/i.test(c || ""); }
  function displayIncoming(c) { return String(c || "").replace(/^\[Callback request\]\s*/, ""); }
  function isHandoverText(c) { var low = (c || "").toLowerCase(); return HANDOVER_MARKERS.some(function (m) { return low.indexOf(m.toLowerCase()) !== -1; }); }
  function normPhone(raw) {
    var d = String(raw || "").replace(/[\s\-().]/g, "");
    d = d.replace(/^\+/, "");
    if (/^8801[3-9]\d{8}$/.test(d)) d = d.slice(2);
    if (/^01[3-9]\d{8}$/.test(d)) return { local: d, e164: "+88" + d };
    return null;
  }
  function req(method, path, body) {
    return fetch(API + path, { method: method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.text().then(function (txt) { var j = null; try { j = JSON.parse(txt); } catch (e) {} if (!r.ok) { var e2 = new Error("HTTP " + r.status); e2.status = r.status; e2.body = j; throw e2; } return j; }); });
  }

  // ---------- session ----------
  function ensureSession() {
    if (S.source_id && S.conversation_id) return Promise.resolve();
    if (starting) return starting;
    starting = (S.source_id ? Promise.resolve() : req("POST", "/contacts", { name: "Website visitor" }).then(function (c) { S.source_id = c.source_id; save(); }))
      .then(function () { return req("POST", "/contacts/" + S.source_id + "/conversations", {}); })
      .then(function (conv) { S.conversation_id = conv.id; S.gen = Date.now(); save(); })
      .finally(function () { starting = null; });
    return starting;
  }
  function msgsPath() { return "/contacts/" + S.source_id + "/conversations/" + S.conversation_id + "/messages"; }

  // ---------- DOM ----------
  var root = document.createElement("div");
  root.className = "bai";
  root.innerHTML =
    '<button class="bai-launch" type="button" aria-label=""><img alt="" src="' + esc(AVATAR) + '"><span class="bai-launch-t"></span><span class="bai-badge" aria-live="polite"></span></button>' +
    '<div class="bai-panel" role="dialog" aria-modal="false">' +
    '  <div class="bai-head"><img alt="" src="' + esc(AVATAR) + '"><div class="t"><b class="bai-title"></b><span class="bai-status"></span></div>' +
    '    <button class="bai-icon bai-new" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>' +
    '    <button class="bai-icon bai-close" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>' +
    '  <div class="bai-body" aria-live="polite"></div>' +
    '  <div class="bai-foot"><form class="bai-compose"><textarea rows="1" maxlength="1200"></textarea><button class="bai-send" type="submit" disabled><svg viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg></button></form><div class="bai-note"></div></div>' +
    "</div>";
  document.body.appendChild(root);
  var $ = function (sel) { return root.querySelector(sel); };
  var body = $(".bai-body"), ta = $("textarea"), sendBtn = $(".bai-send");

  function paintStatic() {
    $(".bai-launch-t").textContent = t("launch");
    $(".bai-launch").setAttribute("aria-label", t("launch"));
    $(".bai-title").textContent = t("title");
    $(".bai-status").textContent = t("status");
    $(".bai-panel").setAttribute("aria-label", t("title"));
    $(".bai-new").setAttribute("aria-label", t("newChat")); $(".bai-new").title = t("newChat");
    $(".bai-close").setAttribute("aria-label", t("close")); $(".bai-close").title = t("close");
    ta.placeholder = t("placeholder");
    sendBtn.setAttribute("aria-label", t("send"));
    $(".bai-note").textContent = t("note");
  }

  function row(role, html, opts) {
    opts = opts || {};
    var who = "";
    if (role === "agent") who = '<div class="bai-who">' + esc(opts.name || t("agent")) + "</div>";
    var av = role === "me" ? "" : '<img class="av" alt="" src="' + esc(AVATAR) + '">';
    var meta = opts.meta ? '<div class="bai-meta' + (opts.metaErr ? " err" : "") + '"' + (opts.retry ? ' data-retry="' + esc(opts.retry) + '"' : "") + ">" + esc(opts.meta) + "</div>" : "";
    return who + '<div class="bai-row ' + role + '">' + av + '<div><div class="bai-msg">' + html + "</div>" + meta + "</div></div>";
  }

  function handoverCard(key, kind) {
    var text = kind === "timeout" ? t("timeout") : kind === "collect" ? t("collect") : t("handover");
    var submitted = S.details && !S.formOpen;
    if (submitted) {
      var have = (kind === "handover" || kind === "timeout") ? T[lang()].haveNumber(S.details.last4) : T[lang()].haveNumberShort(S.details.last4);
      return '<div class="bai-card" data-card="' + esc(key) + '"><p>' + esc(have) + '</p><button class="bai-link" type="button" data-other="' + esc(key) + '">' + esc(t("otherNumber")) + "</button></div>";
    }
    return '<div class="bai-card" data-card="' + esc(key) + '"><p>' + esc(text) + "</p>" +
      '<form class="bai-form" data-key="' + esc(key) + '" novalidate>' +
      "<label>" + esc(t("name")) + '</label><input name="name" autocomplete="name" maxlength="60" value="' + esc((S.draft && S.draft.name) || "") + '"><div class="err" data-err="name"></div>' +
      "<label>" + esc(t("phone")) + '</label><input name="phone" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="' + esc(t("phoneHint")) + '" value="' + esc((S.draft && S.draft.phone) || recentPhone()) + '"><div class="err" data-err="phone"></div>' +
      '<div class="consent">' + esc(t("consent")) + '</div><div class="actions"><button class="bai-btn" type="submit">' + esc(t("submit")) + "</button></div></form></div>";
  }

  var lastSig = "";
  function render(force) {
    // redraw only when something visible changed, so a customer typing in the form never loses input
    var sig = JSON.stringify([server.map(function (m) { return m.id + ":" + (m.content || "").length; }), pending.map(function (p) { return p.temp + p.status; }),
      S.local.map(function (l) { return l.key; }), !!waiting, lang(), S.details ? S.details.at : 0, !!S.formOpen]);
    if (!force && sig === lastSig) return;
    lastSig = sig;
    var keep = {}, active = document.activeElement, activeName = null, activeKey = null;
    body.querySelectorAll(".bai-form").forEach(function (f) { keep[f.getAttribute("data-key")] = { name: f.name.value, phone: f.phone.value }; });
    if (active && active.form && active.form.classList.contains("bai-form")) { activeName = active.name; activeKey = active.form.getAttribute("data-key"); }
    var h = [];
    h.push(row("bot", md(t("welcome"))));
    var anyUser = server.some(function (m) { return m.message_type === 0; }) || pending.length;
    if (!anyUser) {
      h.push('<div class="bai-chips">' + t("chips").map(function (c) { return '<button class="bai-chip" type="button">' + esc(c) + "</button>"; }).join("") + "</div>");
    }
    var lastCardIndex = -1;
    var CARD = { handover: 1, timeout: 1, collect: 1 };
    S.local.forEach(function (l, i) { if (CARD[l.type] && !S.doneCards[l.key]) lastCardIndex = i; });
    function locals(afterId) {
      S.local.forEach(function (l, i) {
        if (l.afterId !== afterId) return;
        if (CARD[l.type]) { if (i === lastCardIndex) h.push(handoverCard(l.key, l.type)); }
        else if (l.type === "thanks") h.push(row("bot", md(l.text)));
        else if (l.type === "warn") h.push(row("bot", md(l.text)));
      });
    }
    locals(null);
    server.forEach(function (m) { // AI replies are never hidden; cards only appear below them
      if (m.message_type === 0) h.push(row("me", md(displayIncoming(m.content))));
      else if (m.message_type === 1 || m.message_type === 3) {
        if (isHandoverText(m.content)) { /* rendered as a card via S.local */ }
        else if (S.details && S.details.at && m.created_at * 1000 >= S.details.at - 5000 && isRecordedThanks(m.content)) { /* our thank-you already shown */ }
        else if (m.sender && m.sender.type === "user") h.push(row("agent", md(m.content), { name: t("agent") }));
        else h.push(row("bot", md(m.content)));
      }
      locals(m.id);
    });
    pending.forEach(function (p) {
      var meta = p.status === "error" ? t("sendFail") : "";
      h.push(row("me", md(p.text), { meta: meta, metaErr: p.status === "error", retry: p.status === "error" ? p.temp : "" }));
    });
    if (waiting) h.push('<div class="bai-typing-label">' + esc(t("typing")) + '</div><div class="bai-row bot"><img class="av" alt="" src="' + esc(AVATAR) + '"><div class="bai-msg bai-typing" aria-label="' + esc(t("typing")) + '"><i></i><i></i><i></i></div></div>');
    var nearBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 120;
    var prevTop = body.scrollTop;
    body.innerHTML = h.join("");
    body.querySelectorAll(".bai-form").forEach(function (f) {
      var k = keep[f.getAttribute("data-key")];
      if (k) { f.name.value = k.name; f.phone.value = k.phone; }
      if (activeKey && f.getAttribute("data-key") === activeKey && f[activeName]) f[activeName].focus();
    });
    if (nearBottom || waiting) body.scrollTop = body.scrollHeight; else body.scrollTop = prevTop;
  }

  // ---------- sending ----------
  function addLocal(item) { S.local.push(item); save(); }
  function lastServerId() { return server.length ? server[server.length - 1].id : null; }

  function send(text, temp) {
    text = (text || "").trim();
    if (!text) return;
    if (text.length > 1000) { addLocal({ type: "warn", afterId: lastServerId(), text: t("tooLong"), key: "w" + Date.now() }); render(); return; }
    if (!temp) { var nl = isBangla(text) ? "bn" : "en"; if (S.lang !== nl) { S.lang = nl; save(); paintStatic(); } } // the customer's own script sets the UI language
    if (!temp && (looksLikeCard(text) || looksLikeOtp(text))) { addLocal({ type: "warn", afterId: lastServerId(), text: t("cardWarn"), key: "w" + Date.now() }); render(); return; }
    var p;
    if (temp) { p = pending.find(function (x) { return x.temp === temp; }); if (!p) return; p.status = "sending"; }
    else { p = { temp: "t" + Date.now() + Math.random().toString(36).slice(2, 6), text: text, status: "sending" }; pending.push(p); }
    render();
    var sendCid = null;
    ensureSession()
      .then(function () { sendCid = S.conversation_id; return req("POST", msgsPath(), { content: p.text, echo_id: p.temp }); })
      .then(function (m) {
        pending = pending.filter(function (x) { return x !== p; });
        if (sendCid !== S.conversation_id) { render(); return; } // another tab switched the chat meanwhile
        upsert(m);
        // after a handover, messages go to human agents: no AI typing indicator or AI timeout
        waiting = S.handedOver ? null : { since: Date.now(), afterId: m.id };
        render(); schedule(FAST_POLL);
      })
      .catch(function (e) {
        if (e && e.status === 404) { S.conversation_id = null; save(); }
        p.status = "error"; render();
        if (!S.source_id) addLocal({ type: "warn", afterId: lastServerId(), text: t("startFail"), key: "w" + Date.now() });
      });
  }

  function upsert(m) {
    if (!m || !m.id) return;
    var i = server.findIndex(function (x) { return x.id === m.id; });
    if (i === -1) { server.push(m); server.sort(function (a, b) { return a.id - b.id; }); } else server[i] = m;
  }

  // ---------- polling ----------
  function schedule(ms) { clearTimeout(pollTimer); pollTimer = setTimeout(poll, ms); }
  function nextDelay() { return waiting ? FAST_POLL : (open ? IDLE_POLL : CLOSED_POLL); }

  function poll() {
    if (!S.source_id || !S.conversation_id) { schedule(nextDelay()); return; }
    var pollCid = S.conversation_id;
    req("GET", msgsPath()).then(function (list) {
      if (pollCid !== S.conversation_id) return; // the chat changed while this request was out
      var firstLoad = S.seen === undefined;
      var before = S.seen || 0;
      (Array.isArray(list) ? list : (list && list.payload) || []).forEach(upsert);
      var newOut = server.filter(function (m) { return m.id > before && (m.message_type === 1 || m.message_type === 3); });
      if (server.length) { S.seen = Math.max(before, server[server.length - 1].id); save(); }
      if (pollCid !== S.conversation_id) return; // save() found a newer chat from another tab and switched to it
      newOut.forEach(function (m) {
        var c = m.content || "";
        var recentlySubmitted = S.details && S.details.at && (Date.now() - S.details.at < 10 * 60 * 1000);
        if (isHandoverText(c) && !S.handoverDone[m.id]) {
          S.handoverDone[m.id] = 1; S.handedOver = true;
          var prev = server.filter(function (x) { return x.id < m.id; });
          var prevBot = prev.filter(function (x) { return x.message_type === 1 && !isHandoverText(x.content); }).slice(-1)[0];
          // the AI's own reply already asked for name and mobile, and its form is on screen: no second card
          var formShown = prevBot && S.local.some(function (l) { return l.type === "collect" && l.afterId === prevBot.id; });
          if (!recentlySubmitted && !formShown) { // details just given: the thank-you is already on screen, do not ask again
            addLocal({ type: "handover", afterId: prev.length ? prev[prev.length - 1].id : null, key: "h" + m.id });
          }
        } else if (m.message_type === 1 && asksForDetails(c) && !S.handoverDone[m.id] && !recentlySubmitted) {
          S.handoverDone[m.id] = 1;
          addLocal({ type: "collect", afterId: m.id, key: "c" + m.id });
        }
        // a late AI reply after our timeout card: Shrobon did not hand over, so keep the typing indicator for later questions
        // and retire the unanswered timeout card, since the customer has the answer now
        if (S.handedOver === "timeout" && m.message_type === 1 && !(m.sender && m.sender.type === "user") && !isHandoverText(c)) {
          S.handedOver = false;
          S.local = S.local.filter(function (l) { return !(l.type === "timeout" && !S.doneCards[l.key]); });
          save();
        }
        if (!open && !firstLoad) unread++;
      });
      if (waiting && server.some(function (m) { return m.id > waiting.afterId && (m.message_type === 1 || m.message_type === 3); })) waiting = null;
      if (waiting && Date.now() - waiting.since > REPLY_TIMEOUT_MS) {
        S.handedOver = "timeout";
        addLocal({ type: "timeout", afterId: lastServerId(), key: "to" + Date.now() });
        waiting = null;
      }
      paintBadge(); render();
    }).catch(function (e) {
      if (e && e.status === 404) { S.conversation_id = null; save(); }
    }).finally(function () { schedule(nextDelay()); });
  }

  function paintBadge() {
    var b = $(".bai-badge");
    if (unread > 0 && !open) { b.textContent = unread > 9 ? "9+" : String(unread); b.classList.add("on"); }
    else { b.classList.remove("on"); b.textContent = ""; }
  }

  // ---------- handover form ----------
  function submitDetails(form) {
    var name = form.name.value.trim(), phoneRaw = form.phone.value.trim();
    var errN = form.querySelector('[data-err="name"]'), errP = form.querySelector('[data-err="phone"]');
    errN.textContent = ""; errP.textContent = "";
    S.draft = { name: name, phone: phoneRaw }; save();
    var ok = true;
    if (looksLikeCard(name) || looksLikeCard(phoneRaw)) { errP.textContent = t("errCard"); return; }
    if (name.length < 2 || /\d/.test(name) || !/[A-Za-zঀ-৿]/.test(name)) { errN.textContent = t("errName"); ok = false; }
    var ph = normPhone(phoneRaw);
    if (!ph) { errP.textContent = t("errPhone"); ok = false; }
    if (!ok) return;
    var btn = form.querySelector("button[type=submit]");
    btn.disabled = true; btn.textContent = t("sending");
    var attrs = { callback_requested: true, callback_name: name, callback_phone: ph.local, callback_requested_at: new Date().toISOString(), callback_source: "website-chat" };
    ensureSession()
      .then(function () { return req("PATCH", "/contacts/" + S.source_id, { name: name, phone_number: ph.e164, custom_attributes: attrs }); })
      .catch(function () { return req("PATCH", "/contacts/" + S.source_id, { name: name, custom_attributes: attrs }); }) // e.g. number held by another contact: keep it in custom attributes, never lose it
      .then(function () { return req("POST", msgsPath(), { content: "[Callback request] Name: " + name + " | Mobile: " + ph.local }).then(function (m) { upsert(m); }); })
      .then(function () {
        S.details = { name: name, last4: ph.local.slice(-4), at: Date.now() }; S.formOpen = false; S.draft = null;
        S.doneCards[form.getAttribute("data-key")] = 1;
        addLocal({ type: "thanks", afterId: lastServerId(), text: T[lang()].thanks(name, ph.local), key: "th" + Date.now() });
        render();
      })
      .catch(function () { btn.disabled = false; btn.textContent = t("submit"); errP.textContent = t("startFail"); });
  }

  // ---------- events ----------
  function setOpen(v) {
    open = v; root.classList.toggle("open", v);
    if (v) { unread = 0; paintBadge(); render(); setTimeout(function () { ta.focus(); }, 50); if (window.innerWidth <= 600) document.documentElement.style.overflow = "hidden"; }
    else { document.documentElement.style.overflow = ""; }
    schedule(v ? 300 : nextDelay());
  }
  $(".bai-launch").addEventListener("click", function () { setOpen(true); });
  $(".bai-close").addEventListener("click", function () { setOpen(false); });
  $(".bai-new").addEventListener("click", function () {
    if (!window.confirm(t("newChatConfirm"))) return;
    var keepLang = S.lang; S = norm({ lang: keepLang, gen: Date.now() }); save();
    server = []; pending = []; waiting = null; render();
  });
  ta.addEventListener("input", function () { sendBtn.disabled = !ta.value.trim(); ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 110) + "px"; });
  ta.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault(); var f = $(".bai-compose");
      if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event("submit", { cancelable: true }));
    }
  });
  $(".bai-compose").addEventListener("submit", function (e) { e.preventDefault(); var v = ta.value; ta.value = ""; sendBtn.disabled = true; ta.style.height = "auto"; send(v); });
  body.addEventListener("click", function (e) {
    var chip = e.target.closest(".bai-chip"); if (chip) { send(chip.textContent); return; }
    var retry = e.target.closest("[data-retry]"); if (retry) { send(null, retry.getAttribute("data-retry")); return; }
    var other = e.target.closest("[data-other]"); if (other) { S.formOpen = true; save(); render(); return; }
  });
  body.addEventListener("submit", function (e) { var f = e.target.closest(".bai-form"); if (f) { e.preventDefault(); submitDetails(f); } });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && open) setOpen(false); });

  // ---------- other tabs ----------
  function adopt(next) {
    next = norm(next);
    var sameChat = !!next.conversation_id && next.conversation_id === S.conversation_id && next.source_id === S.source_id;
    S = next;
    if (!sameChat) { server = []; pending = []; waiting = null; unread = 0; }
    lastSig = ""; paintStatic(); paintBadge(); render(true);
    schedule(S.source_id && S.conversation_id ? 300 : nextDelay());
  }
  window.addEventListener("storage", function (e) {
    if (e.key !== null && e.key !== LS_KEY) return; // null = storage cleared
    if (e.storageArea && e.storageArea !== localStorage) return;
    adopt(load());
  });

  window.BRACChat = {
    open: function () { setOpen(true); },
    ask: function (q) { setOpen(true); send(q); },
    _state: function () { return { S: S, server: server.length, pending: pending.length, waiting: !!waiting }; }
  };

  paintStatic(); render();
  if (S.source_id && S.conversation_id) poll(); else schedule(CLOSED_POLL);
})();
