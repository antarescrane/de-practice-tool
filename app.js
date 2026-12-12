/* DE Practice Tool — static backup. Browser-only, no server, no code execution.
   Data: data/*.json (7 track files + generator.json). State: localStorage only. */
"use strict";

var TRACK_FILES = ["sql", "python", "spark", "modeling", "design", "stories", "dsa"];
var TRACK_ORDER = ["SQL", "Python", "Spark & Pipelines", "Modeling", "System Design", "Stories", "DSA"];
var LS_KEY = "de-practice-v1";
var LEVEL_LABEL = { 1: "Basics", 2: "Core", 3: "Top-tier" };
var RATING_LABEL = { rough: "Rough", getting: "Getting there", solid: "Solid" };

var LIBRARY = [];          // all exercises
var BY_ID = {};
var GEN = {};              // track -> { trackOpen, topicTalk, followUps }
var COMMON = null;         // generator.json: anchorClose, conceptBoundary, framingTemplate, hintParagraphTemplate

/* ---------- state (localStorage) ---------- */
function loadState() {
  try {
    var s = JSON.parse(localStorage.getItem(LS_KEY) || "null");
    if (s && typeof s === "object") {
      s.attempts = s.attempts || {};
      s.plans = s.plans || {};
      return s;
    }
  } catch (e) {}
  return { attempts: {}, plans: {} };
}
var state = loadState();
function saveState() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {}
}
function todayStr(d) {
  d = d || new Date();
  var m = String(d.getMonth() + 1).padStart(2, "0");
  var day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + m + "-" + day;
}
function attempt(id) { return state.attempts[id] || null; }

/* ---------- helpers ---------- */
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function lowerFirst(s) {
  s = String(s || "");
  return s.charAt(0).toLowerCase() + s.slice(1);
}
function sentence(s) {
  s = String(s || "").trim();
  if (!s) return s;
  return /[.!?]$/.test(s) ? s : s + ".";
}
// FNV-1a 32-bit, matching the Muse tool's interviewScript composer.
function hash32(str) {
  var h = 2166136261;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function pick(arr, seed) { return arr[hash32(seed) % arr.length]; }
function shuffleByHash(list, seed) {
  return list.slice().sort(function (a, b) { return hash32(seed + a.id) - hash32(seed + b.id); });
}

/* ---------- interview script composer (mirrors scripts.ts interviewScript) ---------- */
function composeScript(ex) {
  var g = GEN[ex.track] || {};
  if (ex.scriptKind === "bespoke" && ex.script) {
    return {
      open: ex.script.open,
      talk: ex.script.talk.slice(),
      close: ex.script.close,
      bespoke: true
    };
  }
  var open = pick(g.trackOpen || [""], ex.id);
  var framing = (COMMON.framingTemplate || "")
    .replace("{title, first letter lowercased}", lowerFirst(ex.title))
    .replace("{topic lowercased}", String(ex.topic).toLowerCase());
  var talk = [];
  var topicTalk = (g.topicTalk || {})[ex.track + ":" + ex.topic];
  if (topicTalk) talk.push(topicTalk);
  var hintPara = (COMMON.hintParagraphTemplate || "")
    .replace("{hint, first letter lowercased}", lowerFirst(ex.hint));
  talk.push(hintPara);
  if (ex.anchor === "Concept") talk.push(COMMON.conceptBoundary || "");
  return {
    open: (open + " " + framing).trim(),
    talk: talk,
    close: (COMMON.anchorClose || {})[ex.anchor] || "",
    bespoke: false
  };
}
function followUpsFor(ex) {
  var pool = (GEN[ex.track] || {}).followUps || [];
  if (!pool.length) return [];
  var start = hash32(ex.id + ":fu") % pool.length;
  return [pool[start % pool.length], pool[(start + 1) % pool.length]];
}

/* ---------- data loading ---------- */
function loadData() {
  var jobs = TRACK_FILES.map(function (f) {
    return fetch("data/" + f + ".json").then(function (r) {
      if (!r.ok) throw new Error("data/" + f + ".json");
      return r.json();
    });
  });
  jobs.push(fetch("data/generator.json").then(function (r) {
    if (!r.ok) throw new Error("data/generator.json");
    return r.json();
  }));
  return Promise.all(jobs).then(function (results) {
    COMMON = results[results.length - 1];
    results.slice(0, TRACK_FILES.length).forEach(function (d) {
      GEN[d.track] = d.generator || {};
      d.exercises.forEach(function (ex) {
        LIBRARY.push(ex);
        BY_ID[ex.id] = ex;
      });
    });
  });
}

/* ---------- navigation ---------- */
var currentView = "today";
function showView(name) {
  currentView = name;
  document.querySelectorAll("#nav button").forEach(function (b) {
    b.classList.toggle("active", b.dataset.view === name);
  });
  document.querySelectorAll(".view").forEach(function (v) {
    v.classList.toggle("active", v.id === "view-" + name);
  });
  if (name === "log") renderLog();
  if (name === "today") renderToday();
  if (name === "library") renderLibrary();
}
document.querySelectorAll("#nav button").forEach(function (b) {
  b.addEventListener("click", function () { showView(b.dataset.view); });
});

/* ---------- exercise detail (shared by Today, Library, sessions) ---------- */
function detailHTML(ex, mode) {
  var a = attempt(ex.id) || {};
  var rating = a.rating || "";
  var badges = '<span class="badge">' + esc(ex.track) + '</span>'
    + '<span class="badge">' + esc(ex.topic) + '</span>'
    + '<span class="badge">' + esc(LEVEL_LABEL[ex.level] || "") + '</span>'
    + (ex.level === 3 ? '<span class="badge top">★ Top-tier</span>' : "")
    + '<span class="badge">' + esc(ex.minutes) + ' min</span>';
  if (ex.anchor === "Concept") badges += '<span class="badge concept">Concept — learn, don\'t claim</span>';
  if (ex.anchor === "Your work") badges += '<span class="badge work">Your work</span>';
  if (ex.anchor === "Module 1") badges += '<span class="badge">Module 1</span>';
  if ((ex.tags || []).indexOf("top-tier-set") !== -1) badges += '<span class="badge top">★ top-tier set (Netflix/Airbnb bar)</span>';
  if (rating) badges += '<span class="badge ' + rating + '">' + esc(RATING_LABEL[rating]) + '</span>';

  var h = '<h3>' + esc(ex.title) + '</h3>'
    + '<p>' + badges + '</p>'
    + (ex.track === "Stories" && ex.story ? '<p class="muted">' + esc(ex.track.toUpperCase()) + ' · ' + esc(ex.topic) + ' · ' + esc(LEVEL_LABEL[ex.level] || "") + ' · ~' + esc(ex.minutes) + ' min · tell this story: ' + esc(ex.story) + '</p>' : '')
    + '<p>' + esc(ex.prompt) + '</p>'
    + (ex.track === "Stories" ? '<p>Tell it out loud first — about two minutes, Situation → Task → Action → Result. Then reveal the sample STAR answer and compare: same story, check your numbers and your ending.</p>' : '');
  if (ex.context) {
    h += '<h4>Schema / context</h4><pre class="context">' + esc(ex.context) + '</pre>';
  }
  if (ex.track === "Stories") {
    h += '<p class="muted">No auto-run for stories — self-grade against the sample STAR answer, or tell it in chat / by voice for a real grade.</p>';
  }
  if (ex.anchor === "Concept") {
    h += '<div class="callout blue">Concept — learn, don\'t claim. Study the reasoning here; don\'t present this as a system you\'ve operated in production. The script marks that boundary for you.</div>';
  }
  if (a.note) {
    h += '<p class="note-line">Your last note: ' + esc(a.note) + '</p>';
  }
  var isStory = ex.track === "Stories";
  h += '<h4>' + (isStory ? 'Your telling — say it out loud, then jot what you actually said' : 'Your answer') + '</h4>'
    + '<textarea class="answer" data-answer="' + esc(ex.id) + '" placeholder="' + (isStory ? 'Say it out loud first, then jot what you actually said. Saved in this browser as you type.' : 'Work it here first — SQL, Python, or the reasoning in words. Saved in this browser as you type.') + '">' + esc(a.answer || "") + '</textarea>'
    + '<div class="detail-actions">'
    + '<button type="button" data-hint-btn="' + esc(ex.id) + '">' + (isStory ? 'Hint' : 'Show hint') + '</button>'
    + '<button type="button" class="primary" data-script-btn="' + esc(ex.id) + '">' + (isStory ? 'Reveal sample STAR answer' : 'Reveal interview script') + '</button>'
    + '</div>'
    + '<div data-hint-box="' + esc(ex.id) + '" style="display:none"><div class="callout">' + esc(ex.hint) + '</div></div>'
    + '<div data-script-box="' + esc(ex.id) + '" style="display:none"></div>'
    + '<h4>' + (isStory ? 'Grade yourself on' : 'Self-grading checklist') + '</h4>'
    + '<ul class="checklist">' + ex.checks.map(function (c, i) {
        var checked = a.checks && a.checks[i] ? " checked" : "";
        return '<li><label><input type="checkbox" data-check="' + esc(ex.id) + ':' + i + '"' + checked + '> ' + esc(c) + '</label></li>';
      }).join("") + '</ul>'
    + '<div class="rate-row"><span class="muted">Rate yourself:</span>'
    + ['rough', 'getting', 'solid'].map(function (r) {
        return '<button type="button" data-rate="' + esc(ex.id) + ':' + r + '"' + (rating === r ? ' class="rated-' + r + '"' : "") + '>' + RATING_LABEL[r] + '</button>';
      }).join("")
    + '<span class="spacer"></span>'
    + (mode === "run" ? '<button type="button" class="primary" data-next>Next →</button>' : '')
    + '</div>'
    + '<textarea class="pnote" data-note="' + esc(ex.id) + '" placeholder="Practice note — what tripped you up, what to remember next time. It resurfaces here next time you open this exercise.">' + esc(a.note || "") + '</textarea>';
  return h;
}

function scriptHTML(ex) {
  if (ex.track === "Stories" && ex.storySections) {
    var sh = '<div class="script star"><h4>' + esc(("Sample answer — the full STAR story · " + (ex.story || "")).toUpperCase()) + '</h4>';
    ex.storySections.forEach(function (sec) {
      sh += '<h4>' + esc(sec.heading.toUpperCase()) + '</h4>'
        + sec.paragraphs.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join("");
    });
    if (ex.verify) sh += '<div class="callout"><b>Make it yours before you tell it</b> ' + esc(ex.verify) + '</div>';
    if (ex.alsoFits && ex.alsoFits.length) {
      sh += '<h4>Same story also answers</h4><div class="detail-actions">'
        + ex.alsoFits.map(function (a) {
            return '<button type="button" data-same-story="' + esc(a.id) + '">' + esc(a.label) + ' →</button>';
          }).join("") + '</div>';
    }
    return sh + '</div>';
  }
  var s = composeScript(ex);
  var fu = followUpsFor(ex);
  var h = '<div class="script"><h4>Interview script — say it like this' + (s.bespoke ? ' <span class="muted">(from your real work)</span>' : '') + '</h4>'
    + '<h4>Open with this</h4><blockquote>' + esc(s.open) + '</blockquote>'
    + '<h4>Talk through it like this</h4>' + s.talk.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join("")
    + '<h4>The answer</h4><pre class="solution">' + esc(ex.solution) + '</pre>'
    + '<h4>Call these out unprompted</h4><ul>' + ex.checks.map(function (c) { return '<li>' + esc(sentence(c)) + '</li>'; }).join("") + '</ul>';
  if (fu.length) {
    h += '<h4>If they push</h4><ul>' + fu.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join("") + '</ul>';
  }
  if (ex.followUp) {
    h += '<p class="muted">Interviewer follow-up from the prompt: ' + esc(ex.followUp) + '</p>';
  }
  if (s.close) h += '<h4>Close</h4><blockquote>' + esc(s.close) + '</blockquote>';
  return h + '</div>';
}

function bindDetail(container, ex, onRated, onOpen) {
  container.querySelectorAll("[data-answer]").forEach(function (ta) {
    ta.addEventListener("input", function () {
      var att = state.attempts[ex.id] = state.attempts[ex.id] || {};
      att.answer = ta.value;
      saveState();
    });
  });
  container.querySelectorAll("[data-note]").forEach(function (ta) {
    ta.addEventListener("input", function () {
      var att = state.attempts[ex.id] = state.attempts[ex.id] || {};
      att.note = ta.value;
      saveState();
    });
  });
  container.querySelectorAll("[data-hint-btn]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var box = container.querySelector('[data-hint-box="' + ex.id + '"]');
      var show = box.style.display === "none";
      box.style.display = show ? "" : "none";
      btn.textContent = show ? "Hide hint" : (ex.track === "Stories" ? "Hint" : "Show hint");
    });
  });
  container.querySelectorAll("[data-script-btn]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var box = container.querySelector('[data-script-box="' + ex.id + '"]');
      var show = box.style.display === "none";
      if (show && !box.innerHTML) box.innerHTML = scriptHTML(ex);
      box.style.display = show ? "" : "none";
      btn.textContent = ex.track === "Stories"
        ? (show ? "Hide sample STAR answer" : "Reveal sample STAR answer")
        : (show ? "Hide interview script" : "Reveal interview script");
    });
  });
  container.querySelectorAll("[data-check]").forEach(function (cb) {
    cb.addEventListener("change", function () {
      var parts = cb.dataset.check.split(":");
      var idx = parseInt(parts[1], 10);
      var att = state.attempts[ex.id] = state.attempts[ex.id] || {};
      att.checks = att.checks || [];
      att.checks[idx] = cb.checked;
      saveState();
    });
  });
  if (!container.dataset.sameStoryBound) {
    container.dataset.sameStoryBound = "1";
    container.addEventListener("click", function (ev) {
      var btn = ev.target.closest ? ev.target.closest("[data-same-story]") : null;
      if (!btn) return;
      var targetId = btn.dataset.sameStory;
      if (!BY_ID[targetId]) return;
      if (container._onOpenExercise) container._onOpenExercise(targetId);
      else { showView("library"); openLibDetail(targetId); }
    });
  }
  container._onOpenExercise = onOpen || null;
  container.querySelectorAll("[data-rate]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var parts = btn.dataset.rate.split(":");
      var r = parts[1];
      var att = state.attempts[ex.id] = state.attempts[ex.id] || {};
      att.rating = r;
      att.date = todayStr();
      saveState();
      container.querySelectorAll("[data-rate]").forEach(function (b) {
        var rr = b.dataset.rate.split(":")[1];
        b.className = rr === r ? "rated-" + rr : "";
      });
      if (onRated) onRated(ex, r);
    });
  });
}

/* ---------- Today ---------- */
var todayFocus = "mixed";
var todaySize = 6;

function weaknessRank(ex) {
  var a = attempt(ex.id);
  if (!a || !a.rating) return 2;       // unattempted
  if (a.rating === "rough") return 0;  // weakest first
  if (a.rating === "getting") return 1;
  return 3;                            // solid: excluded from matched plans
}
function buildPlan(focus, size, seed) {
  var groups;
  if (focus === "dsa") groups = [["SQL"], ["DSA"]];
  else groups = [["SQL"], ["Python", "Spark & Pipelines"], ["Modeling", "System Design"], ["Stories"]];
  var pool = LIBRARY.filter(function (ex) {
    if (focus === "toptier" && ex.level !== 3) return false;
    if (focus === "dsa" && ex.track !== "DSA" && ex.track !== "SQL") return false;
    return weaknessRank(ex) < 3; // Solid graduates out
  });
  var perGroup = groups.map(function (tracks) {
    var list = pool.filter(function (ex) { return tracks.indexOf(ex.track) !== -1; });
    list.sort(function (a, b) {
      var d = weaknessRank(a) - weaknessRank(b);
      if (d) return d;
      return hash32(seed + a.id) - hash32(seed + b.id);
    });
    return list;
  });
  var ids = [], gi = 0, guard = 0;
  var idx = perGroup.map(function () { return 0; });
  while (ids.length < size && guard++ < 500) {
    var g = perGroup[gi % perGroup.length];
    if (idx[gi % perGroup.length] < g.length) ids.push(g[idx[gi % perGroup.length]++].id);
    gi++;
    if (perGroup.every(function (l, i) { return idx[i] >= l.length; })) break;
  }
  return ids;
}
function getTodayPlan() {
  var key = todayStr();
  var saved = state.plans[key];
  if (saved && saved.focus === todayFocus && saved.size === todaySize) return saved.ids;
  var ids = buildPlan(todayFocus, todaySize, key + ":" + (saved ? (saved.roll || 0) : 0));
  state.plans[key] = { focus: todayFocus, size: todaySize, ids: ids, roll: (saved && saved.roll) || 0 };
  saveState();
  return ids;
}
function renderToday() {
  document.getElementById("today-date").textContent = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  var ids = getTodayPlan();
  var totalMin = ids.reduce(function (s, id) { return s + (BY_ID[id] ? BY_ID[id].minutes : 0); }, 0);
  document.getElementById("today-minutes").textContent = ids.length ? ("~" + totalMin + " min total") : "";
  var planEl = document.getElementById("today-plan");
  if (!ids.length) {
    planEl.innerHTML = '<p class="muted">Nothing left in this pool — everything here is rated Solid. Re-roll with a different focus, or pick from the Library.</p>';
  } else {
    planEl.innerHTML = ids.map(function (id, i) {
      var ex = BY_ID[id];
      var a = attempt(id);
      var cls = a && a.rating === "solid" ? " done" : "";
      return '<div class="plan-item' + cls + '" data-open="' + esc(id) + '">'
        + '<div class="head"><h4>' + (i + 1) + '. ' + esc(ex.title) + '</h4>'
        + '<span class="badge">' + esc(ex.track) + '</span>'
        + (ex.level === 3 ? '<span class="badge top">★</span>' : '')
        + '<span class="badge">' + esc(ex.minutes) + ' min</span>'
        + (a && a.rating ? '<span class="badge ' + a.rating + '">' + esc(RATING_LABEL[a.rating]) + '</span>' : '')
        + '</div><p class="muted">' + esc(ex.topic) + '</p></div>';
    }).join("");
  }
  planEl.querySelectorAll("[data-open]").forEach(function (el) {
    el.addEventListener("click", function () { openTodayDetail(el.dataset.open); });
  });
  document.getElementById("today-detail").style.display = "none";
  document.getElementById("today-setup").style.display = "";
  document.getElementById("today-run").style.display = "none";
  document.getElementById("today-done").style.display = "none";
}
function openTodayDetail(id) {
  var ex = BY_ID[id];
  var box = document.getElementById("today-detail");
  box.innerHTML = '<div class="focus">' + detailHTML(ex, "browse") + '</div>';
  box.style.display = "";
  bindDetail(box, ex, null, openTodayDetail);
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* Today run (one at a time) */
var todayRun = null;
function startTodayRun() {
  var ids = getTodayPlan();
  if (!ids.length) return;
  todayRun = { ids: ids, i: 0, rated: {} };
  document.getElementById("today-setup").style.display = "none";
  document.getElementById("today-done").style.display = "none";
  document.getElementById("today-run").style.display = "";
  renderTodayRun();
}
function renderTodayRun() {
  var ex = BY_ID[todayRun.ids[todayRun.i]];
  document.getElementById("today-progress-line").textContent =
    "Exercise " + (todayRun.i + 1) + " of " + todayRun.ids.length + " — " + esc(ex.track);
  document.getElementById("today-progress-bar").style.width =
    Math.round(((todayRun.i + 1) / todayRun.ids.length) * 100) + "%";
  var panel = document.getElementById("today-focus-panel");
  panel.innerHTML = detailHTML(ex, "run");
  bindDetail(panel, ex, function (e, r) { todayRun.rated[e.id] = r; });
  panel.querySelectorAll("[data-next]").forEach(function (btn) {
    btn.addEventListener("click", function () { advanceTodayRun(1); });
  });
  document.getElementById("today-prev").disabled = todayRun.i === 0;
}
function advanceTodayRun(dir) {
  todayRun.i += dir;
  if (todayRun.i >= todayRun.ids.length) { finishTodayRun(); return; }
  if (todayRun.i < 0) todayRun.i = 0;
  renderTodayRun();
}
function finishTodayRun() {
  document.getElementById("today-run").style.display = "none";
  var done = document.getElementById("today-done");
  var counts = { rough: 0, getting: 0, solid: 0 };
  todayRun.ids.forEach(function (id) {
    var a = attempt(id);
    if (a && a.rating) counts[a.rating]++;
  });
  document.getElementById("today-summary").innerHTML =
    '<p>' + todayRun.ids.length + ' exercises. Rated this session — '
    + 'Solid: ' + counts.solid + ', Getting there: ' + counts.getting + ', Rough: ' + counts.rough + '.</p>'
    + '<p class="muted">Solid exercises graduate out of tomorrow\'s matched plan; Rough ones come back first.</p>';
  done.style.display = "";
  renderToday();
}

/* ---------- Library ---------- */
var libState = { q: "", track: "All", topic: "All", level: 0, topTier: false };
function renderLibrary() {
  var counts = {};
  LIBRARY.forEach(function (ex) { counts[ex.track] = (counts[ex.track] || 0) + 1; });
  var trackChips = document.getElementById("track-chips");
  trackChips.innerHTML = ['<button class="chip' + (libState.track === "All" ? " active" : "") + '" data-track="All">All (' + LIBRARY.length + ')</button>']
    .concat(TRACK_ORDER.map(function (t) {
      return '<button class="chip' + (libState.track === t ? " active" : "") + '" data-track="' + esc(t) + '">' + esc(t) + ' (' + (counts[t] || 0) + ')</button>';
    })).join("");
  trackChips.querySelectorAll("[data-track]").forEach(function (b) {
    b.addEventListener("click", function () {
      libState.track = b.dataset.track;
      libState.topic = "All";
      renderLibrary();
    });
  });
  var topics = [];
  LIBRARY.forEach(function (ex) {
    if ((libState.track === "All" || ex.track === libState.track) && topics.indexOf(ex.topic) === -1) topics.push(ex.topic);
  });
  topics.sort();
  var topicChips = document.getElementById("topic-chips");
  topicChips.innerHTML = '<button class="chip' + (libState.topic === "All" ? " active" : "") + '" data-topic="All">All topics</button>'
    + topics.map(function (t) {
        return '<button class="chip' + (libState.topic === t ? " active" : "") + '" data-topic="' + esc(t) + '">' + esc(t) + '</button>';
      }).join("");
  topicChips.querySelectorAll("[data-topic]").forEach(function (b) {
    b.addEventListener("click", function () { libState.topic = b.dataset.topic; renderLibrary(); });
  });
  document.querySelectorAll("#level-chips .chip").forEach(function (b) {
    b.classList.toggle("active", parseInt(b.dataset.level, 10) === libState.level);
    b.onclick = function () { libState.level = parseInt(b.dataset.level, 10); renderLibrary(); };
  });
  document.getElementById("lib-toptier").classList.toggle("active", libState.topTier);

  var q = libState.q.trim().toLowerCase();
  var list = LIBRARY.filter(function (ex) {
    if (libState.track !== "All" && ex.track !== libState.track) return false;
    if (libState.topic !== "All" && ex.topic !== libState.topic) return false;
    if (libState.level && ex.level !== libState.level) return false;
    if (libState.topTier && ex.level !== 3) return false;
    if (q) {
      var hay = (ex.title + " " + ex.topic + " " + ex.prompt + " " + (ex.story || "") + " " + (ex.solution || "") + " " + ex.tags.join(" ")).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });
  document.getElementById("lib-count").textContent = list.length + " of " + LIBRARY.length;
  var grid = document.getElementById("lib-grid");
  document.getElementById("lib-empty").style.display = list.length ? "none" : "";
  grid.innerHTML = list.map(function (ex) {
    var a = attempt(ex.id);
    return '<button class="card" data-open="' + esc(ex.id) + '"><div class="card-body">'
      + '<h4>' + esc(ex.title) + '</h4>'
      + '<p>' + esc(ex.track) + ' · ' + esc(ex.topic) + ' · ' + esc(LEVEL_LABEL[ex.level]) + ' · ' + esc(ex.minutes) + ' min</p>'
      + (ex.track === "Stories" && ex.story ? '<p>tell: ' + esc(ex.story) + '</p>' : '')
      + '<p>' + (ex.level === 3 ? '<span class="badge top">★ Top-tier</span>' : '')
      + ((ex.tags || []).indexOf("top-tier-set") !== -1 ? '<span class="badge top">★ top-tier set</span>' : '')
      + (ex.anchor === "Concept" ? '<span class="badge concept">Concept</span>' : '')
      + (ex.anchor === "Your work" ? '<span class="badge work">Your work</span>' : '')
      + (a && a.rating ? '<span class="badge ' + a.rating + '">' + esc(RATING_LABEL[a.rating]) + '</span>' : '')
      + '</p>'
      + (a && a.date ? '<p class="last-practiced">Last practiced ' + esc(a.date) + '</p>' : '')
      + '</div></button>';
  }).join("");
  grid.querySelectorAll("[data-open]").forEach(function (el) {
    el.addEventListener("click", function () { openLibDetail(el.dataset.open); });
  });
  document.getElementById("lib-detail").style.display = "none";
}
function openLibDetail(id) {
  var ex = BY_ID[id];
  var box = document.getElementById("lib-detail");
  box.innerHTML = '<div class="focus">' + detailHTML(ex, "browse") + '</div>';
  box.style.display = "";
  bindDetail(box, ex, null, openLibDetail);
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------- Random session ---------- */
var sessRun = null;
function poolFor(key) {
  if (key === "all") return LIBRARY.slice();
  if (key === "toptier") return LIBRARY.filter(function (e) { return e.level === 3; });
  if (key === "weak") return LIBRARY.filter(function (e) {
    var a = attempt(e.id);
    return a && (a.rating === "rough" || a.rating === "getting");
  });
  return LIBRARY.filter(function (e) { return e.track === key; });
}
function initSession() {
  var sel = document.getElementById("sess-pool");
  var opts = [["all", "All exercises (" + LIBRARY.length + ")"],
    ["toptier", "★ Top-tier only (" + LIBRARY.filter(function (e) { return e.level === 3; }).length + ")"],
    ["weak", "Weak spots (Rough / Getting there)"]];
  TRACK_ORDER.forEach(function (t) {
    opts.push([t, t + " (" + LIBRARY.filter(function (e) { return e.track === t; }).length + ")"]);
  });
  sel.innerHTML = opts.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join("");
}
function startSession() {
  var pool = poolFor(document.getElementById("sess-pool").value);
  var n = Math.max(1, Math.min(30, parseInt(document.getElementById("sess-count").value, 10) || 5));
  if (!pool.length) { alert("That pool is empty — nothing matches yet."); return; }
  var ids = shuffleByHash(pool, todayStr() + ":" + Date.now()).slice(0, n).map(function (e) { return e.id; });
  sessRun = { ids: ids, i: 0 };
  document.getElementById("session-setup").style.display = "none";
  document.getElementById("session-done").style.display = "none";
  document.getElementById("session-run").style.display = "";
  renderSessRun();
}
function renderSessRun() {
  var ex = BY_ID[sessRun.ids[sessRun.i]];
  document.getElementById("sess-progress-line").textContent =
    "Exercise " + (sessRun.i + 1) + " of " + sessRun.ids.length + " — " + esc(ex.track);
  document.getElementById("sess-progress-bar").style.width =
    Math.round(((sessRun.i + 1) / sessRun.ids.length) * 100) + "%";
  var panel = document.getElementById("sess-focus");
  panel.innerHTML = detailHTML(ex, "run");
  bindDetail(panel, ex);
  panel.querySelectorAll("[data-next]").forEach(function (btn) {
    btn.addEventListener("click", function () { advanceSess(1); });
  });
  document.getElementById("sess-prev").disabled = sessRun.i === 0;
}
function advanceSess(dir) {
  sessRun.i += dir;
  if (sessRun.i >= sessRun.ids.length) { finishSess(); return; }
  if (sessRun.i < 0) sessRun.i = 0;
  renderSessRun();
}
function finishSess() {
  document.getElementById("session-run").style.display = "none";
  var counts = { rough: 0, getting: 0, solid: 0, unrated: 0 };
  sessRun.ids.forEach(function (id) {
    var a = attempt(id);
    if (a && a.rating) counts[a.rating]++;
    else counts.unrated++;
  });
  document.getElementById("session-summary").innerHTML =
    '<p>' + sessRun.ids.length + ' exercises. Solid: ' + counts.solid
    + ', Getting there: ' + counts.getting + ', Rough: ' + counts.rough
    + ', unrated: ' + counts.unrated + '.</p>';
  document.getElementById("session-done").style.display = "";
}

/* ---------- Log ---------- */
function renderLog() {
  var attempts = state.attempts;
  var days = {};
  Object.keys(attempts).forEach(function (id) {
    var a = attempts[id];
    if (a && a.date) days[a.date] = true;
  });
  var streak = 0;
  var d = new Date();
  if (!days[todayStr(d)]) d.setDate(d.getDate() - 1); // allow today not done yet
  while (days[todayStr(d)]) { streak++; d.setDate(d.getDate() - 1); }
  var totalDays = Object.keys(days).length;
  document.getElementById("log-streak").innerHTML =
    '<p><b>' + streak + '-day streak</b> · ' + totalDays + ' day' + (totalDays === 1 ? '' : 's') + ' practiced · '
    + Object.keys(attempts).length + ' exercises attempted of ' + LIBRARY.length + '.</p>';

  var weak = Object.keys(attempts).filter(function (id) {
    return attempts[id].rating === "rough" || attempts[id].rating === "getting";
  }).map(function (id) { return BY_ID[id]; }).filter(Boolean);
  weak.sort(function (a, b) {
    var ra = attempts[a.id].rating, rb = attempts[b.id].rating;
    return (ra === "rough" ? 0 : 1) - (rb === "rough" ? 0 : 1);
  });
  var weakEl = document.getElementById("log-weak");
  weakEl.innerHTML = weak.length ? weak.map(function (ex) {
    var a = attempts[ex.id];
    return '<button class="weak-item" data-open="' + esc(ex.id) + '"><b>' + esc(ex.title) + '</b> — '
      + esc(ex.track) + ' · ' + esc(RATING_LABEL[a.rating]) + ' · ' + esc(a.date || "") + '</button>';
  }).join("") : '<p class="muted">No weak spots recorded — anything rated Rough or Getting there shows up here.</p>';
  weakEl.querySelectorAll("[data-open]").forEach(function (el) {
    el.addEventListener("click", function () { showView("library"); openLibDetail(el.dataset.open); });
  });

  var cov = document.getElementById("log-coverage");
  cov.innerHTML = '<div class="coverage">' + TRACK_ORDER.map(function (t) {
    var list = LIBRARY.filter(function (e) { return e.track === t; });
    var done = list.filter(function (e) { return attempts[e.id]; }).length;
    var solid = list.filter(function (e) { return attempts[e.id] && attempts[e.id].rating === "solid"; }).length;
    var pct = list.length ? Math.round((done / list.length) * 100) : 0;
    return '<div class="cov"><b>' + esc(t) + '</b>' + done + ' / ' + list.length + ' attempted (' + pct + '%)<br>'
      + solid + ' Solid</div>';
  }).join("") + '</div>';

  var rows = Object.keys(attempts).map(function (id) {
    return { id: id, a: attempts[id] };
  }).filter(function (r) { return r.a && (r.a.rating || r.a.date); })
    .sort(function (x, y) { return (y.a.date || "") < (x.a.date || "") ? -1 : 1; });
  var hist = document.getElementById("log-history");
  hist.innerHTML = rows.length
    ? '<table><tr><th>Date</th><th>Exercise</th><th>Rating</th><th>Note</th></tr>' + rows.map(function (r) {
        var ex = BY_ID[r.id];
        return '<tr><td>' + esc(r.a.date || "") + '</td><td>' + (ex ? esc(ex.title) : esc(r.id)) + '</td><td>'
          + (r.a.rating ? esc(RATING_LABEL[r.a.rating]) : "—") + '</td><td>' + esc(r.a.note || "") + '</td></tr>';
      }).join("") + '</table>'
    : '<p class="muted">No attempts yet. Rate an exercise after working it and it lands here.</p>';
}

/* ---------- wire up controls ---------- */
document.getElementById("lib-search").addEventListener("input", function (e) {
  libState.q = e.target.value;
  renderLibrary();
});
document.getElementById("lib-toptier").addEventListener("click", function () {
  libState.topTier = !libState.topTier;
  renderLibrary();
});
document.querySelectorAll("#today-focus .chip").forEach(function (b) {
  b.addEventListener("click", function () {
    todayFocus = b.dataset.focus;
    document.querySelectorAll("#today-focus .chip").forEach(function (x) {
      x.classList.toggle("active", x === b);
    });
    renderToday();
  });
});
document.getElementById("today-size").addEventListener("change", function (e) {
  todaySize = parseInt(e.target.value, 10);
  renderToday();
});
document.getElementById("today-reroll").addEventListener("click", function () {
  var key = todayStr();
  var saved = state.plans[key] || {};
  var roll = (saved.roll || 0) + 1;
  state.plans[key] = { focus: todayFocus, size: todaySize, ids: buildPlan(todayFocus, todaySize, key + ":" + roll), roll: roll };
  saveState();
  renderToday();
});
document.getElementById("today-start").addEventListener("click", startTodayRun);
document.getElementById("today-prev").addEventListener("click", function () { advanceTodayRun(-1); });
document.getElementById("today-quit").addEventListener("click", finishTodayRun);
document.getElementById("today-again").addEventListener("click", renderToday);
document.getElementById("sess-start").addEventListener("click", startSession);
document.getElementById("sess-prev").addEventListener("click", function () { advanceSess(-1); });
document.getElementById("sess-quit").addEventListener("click", finishSess);
document.getElementById("sess-again").addEventListener("click", function () {
  document.getElementById("session-done").style.display = "none";
  document.getElementById("session-setup").style.display = "";
});
document.getElementById("log-clear").addEventListener("click", function () {
  if (confirm("Clear the whole practice log? This can't be undone.")) {
    state.attempts = {};
    saveState();
    renderLog();
  }
});

/* ---------- boot ---------- */
loadData().then(function () {
  document.getElementById("loading").style.display = "none";
  document.getElementById("view-today").classList.add("active");
  initSession();
  renderToday();
  renderLibrary();
}).catch(function (err) {
  document.getElementById("loading").style.display = "none";
  document.getElementById("load-error").style.display = "";
});
