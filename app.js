/* DE Practice Tool — static backup. Browser-only, no server, no code execution.
   Data: data/*.json (7 track files + generator.json). State: localStorage only. */
"use strict";

var TRACK_FILES = ["sql", "python", "spark", "modeling", "design", "stories", "dsa"];
var TRACK_ORDER = ["SQL", "Python", "Spark & Pipelines", "Modeling", "System Design", "Stories", "DSA"];
var LS_KEY = "de-practice-v1";
var LEVEL_LABEL = { 1: "Basics", 2: "Core", 3: "Top-tier" };
var RATING_LABEL = { rough: "Rough", getting: "Getting there", solid: "Solid" };

var LIBRARY = [];          // all exercises (233)
var BY_ID = {};
var RESUME = [];           // 14 resume bullets, separate from the 233 exercises
var RESUME_BY_ID = {};
var CONCEPTS = [];
var CONCEPT_BY_ID = {};
var CONCEPT_GROUPS = [];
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
/* Rough spoken length at a measured interview pace (~135 wpm), as in the Muse version. */
function spokenMinutes(sections) {
  var words = (sections || []).reduce(function (acc, sec) { return acc.concat(sec.paragraphs || []); }, [])
    .join(" ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 135));
}
function spokenSeconds(paragraphs) {
  var words = (paragraphs || []).join(" ").split(/\s+/).filter(Boolean).length;
  return Math.max(5, Math.round(words / 135 * 60 / 5) * 5);
}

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
  jobs.push(fetch("data/resume.json").then(function (r) {
    if (!r.ok) throw new Error("data/resume.json");
    return r.json();
  }));
  jobs.push(fetch("data/concepts.json").then(function (r) {
    if (!r.ok) throw new Error("data/concepts.json");
    return r.json();
  }));
  return Promise.all(jobs).then(function (results) {
    COMMON = results[TRACK_FILES.length];
    RESUME = results[TRACK_FILES.length + 1].bullets || [];
    RESUME.forEach(function (b) { RESUME_BY_ID[b.id] = b; });
    CONCEPT_GROUPS = results[TRACK_FILES.length + 2].groups || [];
    CONCEPTS = results[TRACK_FILES.length + 2].concepts || [];
    CONCEPTS.forEach(function (c) { CONCEPT_BY_ID[c.id] = c; });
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
  if (name === "resume") renderResume();
  if (name === "concepts") renderConcepts();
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
    + (ex.track === "Stories" ? '<p>Tell it out loud first — about two minutes, Situation → Task → Action → Result. Then reveal the sample STAR answer and compare: same story, check your numbers and your ending. The reveal has three lengths — high-level (under a minute), standard, and really deep — plus the technical reference, the SQL/code behind the story, underneath.</p>' : '')
    + (ex.kind === "design-drill" ? '<p>Design drill — hypothetical interview prompt, not production experience. The reveal has three lengths — high-level (under a minute), the standard script, and a really deep version written out in full — plus the technical reference underneath.</p>' : '')
    + (ex.highLevel && ex.track !== "Stories" && ex.kind !== "design-drill" ? '<p>This is your real work — answer it like you\'d say it in the room. The reveal has three lengths — high-level (under a minute), the standard script, and a really deep version written out in full — plus the technical reference: the actual queries/code visualized underneath.</p>' : '');
  if (ex.context) {
    h += '<h4>Schema / context</h4><pre class="context">' + esc(ex.context) + '</pre>';
  }
  if (ex.track === "Stories") {
    h += '<p class="muted">No auto-run for stories — self-grade against the sample STAR answer, or tell it in chat / by voice for a real grade.</p>';
  }
  if (ex.anchor === "Concept") {
    h += '<div class="callout blue">Concept — learn, don\'t claim. Study the reasoning here; don\'t present this as a system you\'ve operated in production. The script marks that boundary for you.</div>';
  }
  h += conceptChipsHTML(ex.id);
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

/* ---------- three-length reveal pieces (Stories, real-work, Resume) ---------- */
function lengthToggleHTML(length, highLabel, standardLabel, longLabel) {
  return '<div class="length-toggle" role="group" aria-label="Answer length">'
    + [["high", highLabel], ["standard", standardLabel], ["long", longLabel]].map(function (pair) {
        return '<button type="button" data-length="' + pair[0] + '" aria-pressed="' + (length === pair[0]) + '"'
          + (length === pair[0] ? ' class="active"' : '') + '>' + esc(pair[1]) + '</button>';
      }).join("")
    + '</div>';
}
function highLevelHTML(paragraphs) {
  return '<div class="high-level"><h4>Say this — then stop and let them probe</h4>'
    + (paragraphs || []).map(function (para) { return '<p>' + esc(para) + '</p>'; }).join("") + '</div>';
}
function sectionsHTML(sections) {
  return (sections || []).map(function (sec) {
    return '<h4>' + esc(sec.heading.toUpperCase()) + '</h4>'
      + (sec.paragraphs || []).map(function (para) { return '<p>' + esc(para) + '</p>'; }).join("")
      + (sec.bullets && sec.bullets.length
          ? '<ul>' + sec.bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join("") + '</ul>' : '');
  }).join("");
}
function techHTML(tech) {
  if (!tech || !tech.length) return "";
  return '<div class="tech-ref"><h4>Technical reference — what it actually looks like</h4>'
    + '<p class="muted">The queries and code behind this, reconstructed as a reference pattern from the real work — read them, point at them while you explain, and adapt names to what you actually ran rather than claiming this exact code verbatim.</p>'
    + tech.map(function (ref) {
        return '<section class="tech-block"><h4 class="tech-title">' + esc(ref.title) + '</h4>'
          + '<p class="tech-lang">' + esc(ref.lang) + '</p>'
          + '<pre class="tech-code">' + esc(ref.code) + '</pre>'
          + '<ul>' + (ref.explain || []).map(function (line) { return '<li>' + esc(line) + '</li>'; }).join("") + '</ul></section>';
      }).join("") + '</div>';
}
function detailsHTML(details) {
  if (!details) return "";
  var groups = [
    ["Numbers — say them exactly like this", details.numbers],
    ["Names — fields, types, tools", details.names],
    ["Steps — in this order", details.steps]
  ];
  return '<div class="detail-sheet"><h4>Memorize this — exact details</h4>'
    + '<p class="detail-title">' + esc(details.title) + '</p>'
    + '<p class="muted">Read it until it\'s internalized: the numbers, the names, the step order, and the exact answer when they probe for detail.</p>'
    + groups.map(function (g) {
        return '<h4>' + esc(g[0].toUpperCase()) + '</h4><ul>'
          + (g[1] || []).map(function (item) { return '<li>' + esc(item) + '</li>'; }).join("") + '</ul>';
      }).join("")
    + '<h4>If they probe for detail — say this</h4>'
    + (details.probes || []).map(function (probe) {
        return '<p class="probe-q">“' + esc(probe.q) + '”</p><p>' + esc(probe.a) + '</p>';
      }).join("") + '</div>';
}

function scriptHTML(ex, length) {
  length = length || "standard";
  if (ex.track === "Stories" && ex.storySections) {
    var sh = '<div class="script star"><h4>' + esc(("Sample answer — the full STAR story · " + (ex.story || "")).toUpperCase()) + '</h4>'
      + lengthToggleHTML(length,
          "High-level · ~" + spokenSeconds(ex.highLevel) + "s",
          "Standard · ~" + spokenMinutes(ex.storySections) + " min",
          "Really deep · ~" + spokenMinutes(ex.longSections) + " min")
      + '<p class="muted">' + (length === "high"
          ? "The elevator telling — under a minute, no detail unless they ask. Say it, then stop."
          : length === "standard"
            ? "The standard telling — about two minutes, Situation → Task → Action → Result."
            : "The full telling for when they want depth — diagnosis, rejected alternatives, measurement, what came next. Same story, same numbers.") + '</p>'
      + (length === "high" ? highLevelHTML(ex.highLevel)
          : sectionsHTML(length === "standard" ? ex.storySections : ex.longSections))
      + techHTML(ex.tech)
      + detailsHTML(ex.details);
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
  var isRealWork = !!(ex.highLevel && ex.longSections);
  var h = '<div class="script"><h4>' + (ex.kind === "design-drill" ? 'Design drill script — say it like this (hypothetical, not claimed experience)' : 'Interview script — say it like this' + (s.bespoke ? ' <span class="muted">(from your real work)</span>' : '')) + '</h4>';
  if (ex.kind === "design-drill" && ex.verify) h += '<div class="callout"><b>Honesty boundary — say it in the room</b> ' + esc(ex.verify) + '</div>';
  if (isRealWork) {
    h += lengthToggleHTML(length,
        "High-level · ~" + spokenSeconds(ex.highLevel) + "s",
        "Standard script",
        "Really deep · ~" + spokenMinutes(ex.longSections) + " min")
      + '<p class="muted">' + (length === "high"
          ? "The elevator telling — under a minute, no detail unless they ask. Say it, then stop."
          : length === "standard"
            ? "The standard interview script, with the answer code in it."
            : "The full telling written out — diagnosis, alternatives, measurement — with the queries visualized below.") + '</p>';
    if (length === "high") h += highLevelHTML(ex.highLevel);
    else if (length === "long") h += sectionsHTML(ex.longSections);
  }
  if (!isRealWork || length === "standard") {
    h += '<h4>Open with this</h4><blockquote>' + esc(s.open) + '</blockquote>'
      + '<h4>Talk through it like this</h4>' + s.talk.map(function (para) { return '<p>' + esc(para) + '</p>'; }).join("")
      + '<h4>The answer</h4><pre class="solution">' + esc(ex.solution) + '</pre>'
      + '<h4>Call these out unprompted</h4><ul>' + ex.checks.map(function (c) { return '<li>' + esc(sentence(c)) + '</li>'; }).join("") + '</ul>';
    if (fu.length) {
      h += '<h4>If they push</h4><ul>' + fu.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join("") + '</ul>';
    }
    if (ex.followUp) {
      h += '<p class="muted">Interviewer follow-up from the prompt: ' + esc(ex.followUp) + '</p>';
    }
    if (s.close) h += '<h4>Close</h4><blockquote>' + esc(s.close) + '</blockquote>';
  }
  if (isRealWork) h += techHTML(ex.tech) + detailsHTML(ex.details);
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
      if (show && !box.innerHTML) box.innerHTML = scriptHTML(ex, container._length || "standard");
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
      if (!ev.target.closest) return;
      var lenBtn = ev.target.closest("[data-length]");
      if (lenBtn && container._detailEx) {
        container._length = lenBtn.dataset.length;
        var box = container.querySelector('[data-script-box="' + container._detailEx.id + '"]');
        if (box) box.innerHTML = scriptHTML(container._detailEx, container._length);
        return;
      }
      var chip = ev.target.closest("[data-concept-open]");
      if (chip) { openConceptOverlay(chip.dataset.conceptOpen, "Back"); return; }
      var btn = ev.target.closest("[data-same-story]");
      if (!btn) return;
      var targetId = btn.dataset.sameStory;
      if (!BY_ID[targetId]) return;
      container._length = "standard";
      if (container._onOpenExercise) container._onOpenExercise(targetId);
      else { showView("library"); openLibDetail(targetId); }
    });
  }
  container._detailEx = ex;
  container._length = "standard";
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
  var resumeEl = document.getElementById("today-resume");
  if (resumeEl && RESUME.length) {
    var solidBullets = RESUME.filter(function (b) { var a = attempt(b.id); return a && a.rating === "solid"; }).length;
    var nextBullet = RESUME.filter(function (b) { var a = attempt(b.id); return !a || a.rating !== "solid"; })[0];
    resumeEl.innerHTML = '<span class="resume-entry-kicker">Resume deep-dive · ' + solidBullets + '/' + RESUME.length + ' bullets solid</span>'
      + '<span class="resume-entry-title">Every bullet on the resume, with the full story, the code, and the hardest probes behind it.</span>'
      + '<span class="muted">' + (nextBullet ? "Next to drill: " + esc(nextBullet.title) + " →" : "All bullets solid. Re-drill one to keep it sharp →") + '</span>';
  }
  var conceptsEl = document.getElementById("today-concepts");
  if (conceptsEl && CONCEPTS.length) {
    var solidConcepts = CONCEPTS.filter(function (c) { var a = attempt(c.id); return a && a.rating === "solid"; }).length;
    var nextConcept = CONCEPTS.filter(function (c) { var a = attempt(c.id); return !a || a.rating !== "solid"; })[0];
    conceptsEl.innerHTML = '<span class="resume-entry-kicker">Concepts \u00b7 ' + solidConcepts + '/' + CONCEPTS.length + ' solid</span>'
      + '<span class="resume-entry-title">The ideas under the stories \u2014 broadcast joins, skew, watermarks, grain \u2014 in plain English, with the probe they\'ll ask.</span>'
      + '<span class="muted">' + (nextConcept ? "Next to learn: " + esc(nextConcept.title) + " \u2192" : "All concepts solid. Re-drill one to keep it sharp \u2192") + '</span>';
  }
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
      var hay = (ex.title + " " + ex.topic + " " + ex.prompt + " " + (ex.story || "") + " " + (ex.solution || "") + " " + (ex.highLevel || []).join(" ") + " " + ex.tags.join(" ")).toLowerCase();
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
  var exerciseAttempted = Object.keys(attempts).filter(function (id) { return BY_ID[id]; }).length;
  var resumeSolid = RESUME.filter(function (b) { return attempts[b.id] && attempts[b.id].rating === "solid"; }).length;
  var resumeDrilled = RESUME.filter(function (b) { return attempts[b.id] && attempts[b.id].rating; }).length;
  var conceptSolid = CONCEPTS.filter(function (c) { return attempts[c.id] && attempts[c.id].rating === "solid"; }).length;
  var conceptDrilled = CONCEPTS.filter(function (c) { return attempts[c.id] && attempts[c.id].rating; }).length;
  document.getElementById("log-streak").innerHTML =
    '<p><b>' + streak + '-day streak</b> · ' + totalDays + ' day' + (totalDays === 1 ? '' : 's') + ' practiced · '
    + exerciseAttempted + ' exercises attempted of ' + LIBRARY.length + '.</p>'
    + '<p class="muted">Resume bullets: ' + resumeSolid + '/' + RESUME.length + ' solid · ' + resumeDrilled + ' drilled.</p>'
    + '<p class="muted">concepts: ' + conceptSolid + '/' + CONCEPTS.length + ' solid · ' + conceptDrilled + ' drilled</p>';

  var weak = Object.keys(attempts).filter(function (id) {
    return attempts[id].rating === "rough" || attempts[id].rating === "getting";
  }).map(function (id) { return BY_ID[id] || CONCEPT_BY_ID[id]; }).filter(Boolean);
  weak.sort(function (a, b) {
    var ra = attempts[a.id].rating, rb = attempts[b.id].rating;
    return (ra === "rough" ? 0 : 1) - (rb === "rough" ? 0 : 1);
  });
  var weakEl = document.getElementById("log-weak");
  weakEl.innerHTML = weak.length ? weak.map(function (ex) {
    var a = attempts[ex.id];
    return '<button class="weak-item" data-open="' + esc(ex.id) + '"><b>' + esc(ex.title) + '</b> — '
      + esc(ex.track || ex.group || 'Concept') + ' · ' + esc(RATING_LABEL[a.rating]) + ' · ' + esc(a.date || "") + '</button>';
  }).join("") : '<p class="muted">No weak spots recorded — anything rated Rough or Getting there shows up here.</p>';
  weakEl.querySelectorAll("[data-open]").forEach(function (el) {
    el.addEventListener("click", function () {
      if (CONCEPT_BY_ID[el.dataset.open]) openConceptOverlay(el.dataset.open, "Back");
      else { showView("library"); openLibDetail(el.dataset.open); }
    });
  });

  var cov = document.getElementById("log-coverage");
  cov.innerHTML = '<div class="coverage">' + '<div class="cov"><b>Resume bullets</b>'
    + resumeDrilled + ' / ' + RESUME.length + ' drilled<br>' + resumeSolid + ' Solid</div>'
    + '<div class="cov"><b>Concepts</b>' + conceptDrilled + ' / ' + CONCEPTS.length + ' drilled<br>' + conceptSolid + ' Solid</div>'
    + TRACK_ORDER.map(function (t) {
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
        var bullet = RESUME_BY_ID[r.id];
        var concept = CONCEPT_BY_ID[r.id];
        var title = ex ? ex.title : (bullet ? "Resume: " + bullet.title : (concept ? "Concept: " + concept.title : r.id));
        var titleHTML = concept ? '<button type="button" class="linklike" data-history-concept="' + esc(concept.id) + '">' + esc(title) + '</button>' : esc(title);
        return '<tr><td>' + esc(r.a.date || "") + '</td><td>' + titleHTML + '</td><td>'
          + (r.a.rating ? esc(RATING_LABEL[r.a.rating]) : "—") + '</td><td>' + esc(r.a.note || "") + '</td></tr>';
      }).join("") + '</table>'
    : '<p class="muted">No attempts yet. Rate an exercise after working it and it lands here.</p>';
  hist.querySelectorAll("[data-history-concept]").forEach(function (el) {
    el.addEventListener("click", function () { openConceptOverlay(el.dataset.historyConcept, "Back"); });
  });
}


/* ---------- Resume deep-dive ---------- */
var resumeFilter = "all";
var resumeOpenId = null;
var resumeLength = "standard";
var resumeRevealed = false;

function resumeProgress(id) { return attempt(id) || {}; }
function renderResume() {
  var listEl = document.getElementById("resume-list");
  var detailEl = document.getElementById("resume-detail");
  if (!listEl) return;
  if (resumeOpenId && RESUME_BY_ID[resumeOpenId]) {
    listEl.style.display = "none";
    detailEl.style.display = "";
    renderResumeDetail(RESUME_BY_ID[resumeOpenId]);
    return;
  }
  detailEl.style.display = "none";
  listEl.style.display = "";
  var solidCount = RESUME.filter(function (b) { return resumeProgress(b.id).rating === "solid"; }).length;
  var verifyCount = RESUME.filter(function (b) { return b.readiness === "verify"; }).length;
  var visible = RESUME.filter(function (b) {
    if (resumeFilter === "work") return resumeProgress(b.id).rating !== "solid";
    if (resumeFilter === "verify") return b.readiness === "verify";
    return true;
  });
  var roles = [];
  visible.forEach(function (b) { if (roles.indexOf(b.role) === -1) roles.push(b.role); });
  var h = '<h2>Resume deep-dive</h2>'
    + '<p class="muted">Every bullet across all three resume versions — ' + RESUME.length + ' unique bullets, separate from the 233 exercises. Open one and you get the bullet verbatim, the story at three lengths — high-level (under a minute), standard, really deep — the technical reference, the memorize-this sheet, and the hardest probes an interviewer can make on it. Say it out loud, then rate it. Bullets marked <strong>needs your specifics</strong> have bracketed slots only you can fill — fill them before claiming those numbers.</p>'
    + '<p class="muted">' + solidCount + ' / ' + RESUME.length + ' bullets solid · ' + verifyCount + ' need your specifics · '
    + Math.round((solidCount / RESUME.length) * 100) + '%</p>'
    + '<div class="progress" role="progressbar" aria-valuenow="' + solidCount + '" aria-valuemin="0" aria-valuemax="' + RESUME.length + '" aria-label="' + solidCount + ' of ' + RESUME.length + ' resume bullets solid"><div style="width:' + (solidCount / RESUME.length * 100) + '%"></div></div>'
    + '<button type="button" class="drill-card" id="resume-drill"><span class="resume-entry-kicker">Random bullet drill</span>'
    + '<span class="resume-entry-title">“Walk me through this bullet.”</span>'
    + '<span class="muted">Weighted toward rough and never-tried bullets. Read the bullet, say the story out loud before you scroll to the reveal.</span>'
    + '<span class="drill-cta">Drill one →</span></button>'
    + '<div class="controls" role="group" aria-label="Filter resume bullets">'
    + [["all", "All bullets"], ["work", "Not solid yet"], ["verify", "Needs specifics"]].map(function (pair) {
        return '<button type="button" class="chip' + (resumeFilter === pair[0] ? " active" : "") + '" data-resume-filter="' + pair[0] + '" aria-pressed="' + (resumeFilter === pair[0]) + '">' + pair[1] + '</button>';
      }).join("") + '</div>';
  if (!visible.length) {
    h += '<p class="muted">Nothing here — every bullet is solid. Drill one at random to keep it sharp.</p>';
  }
  roles.forEach(function (role) {
    h += '<h3>' + esc(role) + '</h3><div class="resume-list">';
    visible.filter(function (b) { return b.role === role; }).forEach(function (b) {
      var a = resumeProgress(b.id);
      h += '<button type="button" class="resume-card" data-resume-open="' + esc(b.id) + '">'
        + '<span class="resume-card-title">' + esc(b.title) + '</span>'
        + '<span class="resume-card-bullet">“' + esc(b.bullet) + '”</span>'
        + '<span class="resume-card-meta">'
        + (b.readiness === "deep"
            ? '<span class="ready">ready to deep-dive</span>'
            : '<span class="needs">needs your specifics</span>')
        + ' · ' + esc(b.appearsIn)
        + (a.rating ? ' · <span class="badge ' + a.rating + '">' + esc(RATING_LABEL[a.rating]) + '</span>' : '')
        + '</span></button>';
    });
    h += '</div>';
  });
  listEl.innerHTML = h;
  listEl.querySelectorAll("[data-resume-filter]").forEach(function (btn) {
    btn.addEventListener("click", function () { resumeFilter = btn.dataset.resumeFilter; renderResume(); });
  });
  listEl.querySelectorAll("[data-resume-open]").forEach(function (btn) {
    btn.addEventListener("click", function () { openResumeDetail(btn.dataset.resumeOpen); });
  });
  var drill = document.getElementById("resume-drill");
  if (drill) drill.addEventListener("click", drillRandomBullet);
}
function drillRandomBullet() {
  var pool = RESUME.filter(function (b) { return resumeProgress(b.id).rating !== "solid"; });
  var pickFrom = pool.length ? pool : RESUME;
  var weighted = [];
  pickFrom.forEach(function (b) {
    var r = resumeProgress(b.id).rating;
    var w = r === "rough" ? 4 : r === "getting" ? 3 : r === "solid" ? 1 : 2;
    for (var i = 0; i < w; i++) weighted.push(b);
  });
  var pick = weighted[Math.floor(Math.random() * weighted.length)];
  if (pick) openResumeDetail(pick.id);
}
function openResumeDetail(id) {
  resumeOpenId = id;
  resumeLength = "standard";
  resumeRevealed = false;
  renderResume();
  document.getElementById("view-resume").scrollIntoView({ behavior: "smooth", block: "start" });
}
function resumeRevealHTML(b) {
  return lengthToggleHTML(resumeLength,
      "High-level · ~" + spokenSeconds(b.highLevel) + "s",
      "Standard · ~" + spokenMinutes(b.standard) + " min",
      "Really deep · ~" + spokenMinutes(b.long) + " min")
    + '<p class="muted">' + (resumeLength === "high"
        ? "The elevator telling — under a minute, no detail unless they ask. Say it, then stop."
        : resumeLength === "standard"
          ? "The two-minute telling. Stop there and let them probe."
          : "The full-depth telling: diagnosis, alternatives, measurement, failure modes.") + '</p>'
    + (resumeLength === "high" ? highLevelHTML(b.highLevel)
        : sectionsHTML(resumeLength === "standard" ? b.standard : b.long))
    + techHTML(b.tech)
    + detailsHTML(b.details)
    + '<div class="danger"><h4>Hardest probes on this bullet</h4>'
    + (b.danger || []).map(function (d) {
        return '<p class="probe-q">“' + esc(d.q) + '”</p><p>' + esc(d.a) + '</p>';
      }).join("") + '</div>'
    + '<h4>Drill the same material</h4><div class="detail-actions">'
    + (b.related || []).map(function (r) {
        return '<button type="button" data-related="' + esc(r.id) + '">' + esc(r.label) + ' →</button>';
      }).join("") + '</div>';
}
function renderResumeDetail(b) {
  var el = document.getElementById("resume-detail");
  var a = resumeProgress(b.id);
  var h = '<div class="focus">'
    + '<button type="button" id="resume-back">← Resume bullets</button>'
    + '<p class="muted">' + esc(b.role) + ' · ' + esc(b.appearsIn) + '</p>'
    + '<h3>' + esc(b.title) + '</h3>'
    + '<p>' + (b.readiness === "deep"
        ? '<span class="ready">READY TO DEEP-DIVE</span>'
        : '<span class="needs">NEEDS YOUR SPECIFICS — FILL THE BRACKETED SLOTS</span>')
    + (a.rating ? ' <span class="badge ' + a.rating + '">' + esc(RATING_LABEL[a.rating]) + (a.date ? " · " + esc(a.date) : "") + '</span>' : '')
    + '</p>'
    + '<blockquote class="bullet-quote"><span class="resume-entry-kicker">The bullet, verbatim — “Walk me through this”</span>'
    + '<span class="bullet-text">“' + esc(b.bullet) + '”</span></blockquote>';
  if (b.variants && b.variants.length) {
    h += '<details class="variants"><summary>Other resume wordings of this bullet</summary><ul>'
      + b.variants.map(function (v) { return '<li>' + esc(v) + '</li>'; }).join("") + '</ul></details>';
  }
  if (b.verify) h += '<div class="callout"><strong>Before you claim it:</strong> ' + esc(b.verify) + '</div>';
  h += conceptChipsHTML(b.id);
  if (!resumeRevealed) {
    h += '<div class="detail-actions"><button type="button" class="primary" id="resume-reveal">I said it out loud — reveal the deep-dive</button></div>';
  } else {
    h += '<div id="resume-reveal-box">' + resumeRevealHTML(b) + '</div>';
  }
  h += '<h4>How did that go?</h4><div class="rate-row" role="group" aria-label="Rate this bullet drill">'
    + ["rough", "getting", "solid"].map(function (r) {
        return '<button type="button" data-resume-rate="' + r + '"' + (a.rating === r ? ' class="rated-' + r + '"' : "") + '>' + RATING_LABEL[r] + '</button>';
      }).join("") + '</div>'
    + '<p id="resume-logged" class="muted" role="status"></p>'
    + '<h4>Your specifics — baselines, names, examples to fill the slots</h4>'
    + '<textarea class="pnote" id="resume-specifics" placeholder="The exact baseline, source name, or example only you know…">' + esc(a.note || "") + '</textarea>'
    + '<div class="detail-actions"><button type="button" class="primary" id="resume-save-specifics">Save specifics</button>'
    + '<span class="muted" id="resume-specifics-status"></span></div>'
    + '</div>';
  el.innerHTML = h;
  el.querySelectorAll("[data-concept-open]").forEach(function (btn) {
    btn.addEventListener("click", function () { openConceptOverlay(btn.dataset.conceptOpen, "Back"); });
  });
  document.getElementById("resume-back").addEventListener("click", function () {
    resumeOpenId = null;
    renderResume();
  });
  var revealBtn = document.getElementById("resume-reveal");
  if (revealBtn) revealBtn.addEventListener("click", function () {
    resumeRevealed = true;
    renderResumeDetail(b);
  });
  el.querySelectorAll("[data-length]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      resumeLength = btn.dataset.length;
      document.getElementById("resume-reveal-box").innerHTML = resumeRevealHTML(b);
      bindResumeReveal(b);
    });
  });
  bindResumeReveal(b);
  el.querySelectorAll("[data-resume-rate]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var att = state.attempts[b.id] = state.attempts[b.id] || {};
      att.rating = btn.dataset.resumeRate;
      att.date = todayStr();
      saveState();
      el.querySelectorAll("[data-resume-rate]").forEach(function (x) {
        x.className = x.dataset.resumeRate === att.rating ? "rated-" + att.rating : "";
      });
      document.getElementById("resume-logged").textContent = "Logged as " + RATING_LABEL[att.rating] + ".";
    });
  });
  document.getElementById("resume-save-specifics").addEventListener("click", function () {
    var att = state.attempts[b.id] = state.attempts[b.id] || {};
    att.note = document.getElementById("resume-specifics").value;
    saveState();
    document.getElementById("resume-specifics-status").textContent = "Saved in this browser.";
  });
}
function bindResumeReveal(b) {
  var el = document.getElementById("resume-detail");
  el.querySelectorAll("[data-length]").forEach(function (btn) {
    btn.onclick = function () {
      resumeLength = btn.dataset.length;
      document.getElementById("resume-reveal-box").innerHTML = resumeRevealHTML(b);
      bindResumeReveal(b);
    };
  });
  el.querySelectorAll("[data-related]").forEach(function (btn) {
    btn.onclick = function () {
      showView("library");
      openLibDetail(btn.dataset.related);
    };
  });
}


/* ---------- Concepts ---------- */
var conceptState = { q: "", group: "All", status: "all" };
var conceptOpenId = null;
var conceptProbeRevealed = false;
var conceptOverlayStack = [];

function conceptsFor(id) {
  return CONCEPTS.filter(function (c) {
    return (c.drills || []).some(function (d) { return d.id === id; })
      || (c.bullets || []).some(function (b) { return b.id === id; });
  });
}
function conceptChipsHTML(id) {
  var list = conceptsFor(id);
  if (!list.length) return "";
  return '<div class="concept-chips"><h4>Concepts behind this — learn the idea, not just the story</h4>'
    + '<div class="detail-actions">'
    + list.map(function (c) {
        return '<button type="button" data-concept-open="' + esc(c.id) + '">' + esc(c.title) + ' →</button>';
      }).join("") + '</div></div>';
}
function conceptStatus(c) {
  var a = attempt(c.id);
  return a && a.rating ? a.rating : "never";
}
function renderConcepts() {
  var listEl = document.getElementById("concepts-list");
  var detailEl = document.getElementById("concepts-detail");
  if (!listEl) return;
  if (conceptOpenId && CONCEPT_BY_ID[conceptOpenId]) {
    listEl.style.display = "none";
    detailEl.style.display = "";
    detailEl.innerHTML = conceptDetailHTML(CONCEPT_BY_ID[conceptOpenId], "Concepts");
    bindConceptDetail(detailEl, CONCEPT_BY_ID[conceptOpenId], function () {
      conceptOpenId = null;
      renderConcepts();
    });
    return;
  }
  detailEl.style.display = "none";
  listEl.style.display = "";
  var solidCount = CONCEPTS.filter(function (c) { return conceptStatus(c) === "solid"; }).length;
  var q = conceptState.q.trim().toLowerCase();
  var visible = CONCEPTS.filter(function (c) {
    if (conceptState.group !== "All" && c.group !== conceptState.group) return false;
    if (conceptState.status !== "all" && conceptStatus(c) !== conceptState.status) return false;
    if (q) {
      var hay = (c.title + " " + c.group + " " + c.plain + " " + c.sayIt).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });
  var h = '<h2>Concepts</h2>'
    + '<p class="muted">The ideas underneath the stories. Stories teach you to tell it; this teaches the concept, so when they probe — “why broadcast? when does that break?” — you have the mechanism, not just the anecdote. Plain English first, then how it works, a small example, when it breaks, the probe they\'ll ask, and links back to your story and drills. Deep cards are structured like a textbook chapter: intuition first, anchored to your real story, then mechanism, a memorizable rehearsal spine, tradeoffs, a whiteboard sequence, and probes last — learn in that order, one idea at a time. Cards marked <strong>learn it, don\'t claim it</strong> aren\'t in your recorded work — know them, don\'t pretend you built them.</p>'
    + '<p class="muted">' + solidCount + ' / ' + CONCEPTS.length + ' concepts solid · '
    + (CONCEPTS.length ? Math.round((solidCount / CONCEPTS.length) * 100) : 0) + '%</p>'
    + '<div class="progress" role="progressbar" aria-valuenow="' + solidCount + '" aria-valuemin="0" aria-valuemax="' + CONCEPTS.length + '" aria-label="' + solidCount + ' of ' + CONCEPTS.length + ' concepts solid"><div style="width:' + (CONCEPTS.length ? solidCount / CONCEPTS.length * 100 : 0) + '%"></div></div>'
    + '<button type="button" class="drill-card" id="concept-drill"><span class="resume-entry-kicker">Random concept drill</span>'
    + '<span class="resume-entry-title">“Explain broadcast joins. When do they break?”</span>'
    + '<span class="muted">Weighted toward rough and never-tried concepts. Say the plain-English version out loud before you read the card.</span>'
    + '<span class="drill-cta">Drill one →</span></button>'
    + '<div class="controls"><input type="search" id="concept-search" placeholder="Search concepts… (e.g. broadcast, skew, watermark)" aria-label="Search concepts" value="' + esc(conceptState.q) + '"></div>'
    + '<div class="controls" role="group" aria-label="Filter concepts by group"><div class="chips">'
    + '<button type="button" class="chip' + (conceptState.group === "All" ? " active" : "") + '" data-concept-group="All">All ' + CONCEPTS.length + '</button>'
    + CONCEPT_GROUPS.map(function (g) {
        var n = CONCEPTS.filter(function (c) { return c.group === g; }).length;
        return '<button type="button" class="chip' + (conceptState.group === g ? " active" : "") + '" data-concept-group="' + esc(g) + '">' + esc(g) + ' ' + n + '</button>';
      }).join("") + '</div></div>'
    + '<div class="controls"><label for="concept-status">Status</label>'
    + '<select id="concept-status" aria-label="Filter concepts by status">'
    + [["all", "All"], ["never", "Never"], ["rough", "Rough"], ["getting", "Getting there"], ["solid", "Solid"]].map(function (pair) {
        return '<option value="' + pair[0] + '"' + (conceptState.status === pair[0] ? " selected" : "") + '>' + pair[1] + '</option>';
      }).join("") + '</select>'
    + '<span class="muted">' + visible.length + ' of ' + CONCEPTS.length + '</span></div>';
  if (!visible.length) {
    h += '<p class="muted">Nothing matches. Clear the search or pick another group.</p>';
  }
  CONCEPT_GROUPS.forEach(function (g) {
    var rows = visible.filter(function (c) { return c.group === g; });
    if (!rows.length) return;
    var gSolid = rows.filter(function (c) { return conceptStatus(c) === "solid"; }).length;
    h += '<h3>' + esc(g) + ' <span class="muted">' + gSolid + '/' + rows.length + ' solid</span></h3><div class="resume-list">';
    rows.forEach(function (c) {
      var a = attempt(c.id) || {};
      var st = conceptStatus(c);
      var badge = st === "never" ? "never" : st === "solid" ? "✓ solid" : RATING_LABEL[st].toLowerCase();
      if (a.count && a.count > 1) badge += " ×" + a.count;
      h += '<button type="button" class="resume-card" data-concept-card="' + esc(c.id) + '">'
        + '<span class="resume-card-title">' + esc(c.title) + '</span>'
        + '<span class="resume-card-bullet concept-plain-clamp">' + esc(c.plain) + '</span>'
        + '<span class="resume-card-meta">'
        + (c.workNote ? '<span class="ready">considered in your work — batch chosen; Kappa design is practice</span>' : c.inYourWork ? '<span class="ready">in your work — story linked</span>' : '<span class="needs">learn it, don\'t claim it</span>')
        + ' · <span class="badge ' + (st === "never" ? "" : st) + '">' + esc(badge) + '</span>'
        + '</span></button>';
    });
    h += '</div>';
  });
  listEl.innerHTML = h;
  var search = document.getElementById("concept-search");
  search.addEventListener("input", function () {
    conceptState.q = search.value;
    var pos = search.selectionStart;
    renderConcepts();
    var again = document.getElementById("concept-search");
    if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (e) {} }
  });
  listEl.querySelectorAll("[data-concept-group]").forEach(function (btn) {
    btn.addEventListener("click", function () { conceptState.group = btn.dataset.conceptGroup; renderConcepts(); });
  });
  document.getElementById("concept-status").addEventListener("change", function (e) {
    conceptState.status = e.target.value;
    renderConcepts();
  });
  listEl.querySelectorAll("[data-concept-card]").forEach(function (btn) {
    btn.addEventListener("click", function () { openConceptDetail(btn.dataset.conceptCard); });
  });
  document.getElementById("concept-drill").addEventListener("click", drillRandomConcept);
}
function drillRandomConcept() {
  var pool = CONCEPTS.filter(function (c) { return conceptStatus(c) !== "solid"; });
  var pickFrom = pool.length ? pool : CONCEPTS;
  var weighted = [];
  pickFrom.forEach(function (c) {
    var st = conceptStatus(c);
    var w = st === "rough" ? 4 : st === "getting" ? 3 : st === "solid" ? 1 : 2;
    for (var i = 0; i < w; i++) weighted.push(c);
  });
  var pick = weighted[Math.floor(Math.random() * weighted.length)];
  if (pick) openConceptDetail(pick.id);
}
function openConceptDetail(id) {
  conceptOpenId = id;
  conceptProbeRevealed = false;
  renderConcepts();
  document.getElementById("view-concepts").scrollIntoView({ behavior: "smooth", block: "start" });
}
function conceptDetailHTML(c, backLabel) {
  var a = attempt(c.id) || {};
  var h = '<div class="focus concept-detail">'
    + '<button type="button" data-concept-back>← ' + esc(backLabel) + '</button>'
    + '<p class="muted">' + esc(c.group.toUpperCase()) + ' · '
    + (c.workNote ? esc(c.workNote) : c.inYourWork ? 'IN YOUR WORK — STORY LINKED BELOW' : 'CONCEPT — LEARN IT, DON\'T CLAIM IT') + '</p>'
    + '<h3>' + esc(c.title) + '</h3>';
  if (a.rating) {
    h += '<p class="muted">last: ' + esc(RATING_LABEL[a.rating].toLowerCase())
      + (a.count ? ' · ' + a.count + ' attempt' + (a.count === 1 ? '' : 's') : '') + '</p>';
  }
  h += '<h4>IN PLAIN ENGLISH — SAY THIS FIRST</h4><p>' + esc(c.plain) + '</p>';
  if ((c.rehearsal || []).length) {
    h += '<div class="callout blue"><strong>HOW TO LEARN THIS CHAPTER — IN ORDER, ONE IDEA AT A TIME</strong><ol>'
      + '<li>Intuition first: the plain-English box above. If you can say that sentence, you have the idea; everything below is depth on it.</li>'
      + '<li>Anchor to your real story linked at the bottom — the decision you actually made — before the hypothetical version.</li>'
      + '<li>Mechanism: how it works + the worked example. Read slowly; each term is defined where it first appears.</li>'
      + '<li>Memorize the rehearsal spine — five exact lines, in order. That\'s the interview skeleton.</li>'
      + '<li>Tradeoffs: compare every option on every dimension until you can say what flips the decision.</li>'
      + '<li>Whiteboard: draw it in the given order, from memory, talking while you draw.</li>'
      + '<li>Probes last: answer each out loud before revealing. Rate yourself honestly; revisit Rough ones.</li>'
      + '</ol></div>';
  }
  h += '<h4>HOW IT WORKS</h4>'
    + (c.explain || []).map(function (para) { return '<p>' + esc(para) + '</p>'; }).join("")
    + '<div class="callout blue"><strong>MENTAL MODEL</strong> ' + esc(c.mentalModel) + '</div>'
    + '<h4>SEE IT — SMALL EXAMPLE</h4>'
    + '<p class="tech-lang">' + esc(c.example.lang) + '</p>'
    + '<pre class="tech-code">' + esc(c.example.code) + '</pre>'
    + '<ul>' + (c.example.walkthrough || []).map(function (line) { return '<li>' + esc(line) + '</li>'; }).join("") + '</ul>'
    + ((c.rehearsal || []).length
        ? '<h4>REHEARSAL SPINE — MEMORIZE THESE LINES, IN ORDER</h4>'
          + c.rehearsal.map(function (r) { return '<p class="probe-q">' + esc(r.label) + '</p><p>' + esc(r.script) + '</p>'; }).join("")
        : '')
    + ((c.tradeoffs || []).length
        ? '<h4>TRADEOFFS — COMPARE ON EVERY DIMENSION</h4>'
          + c.tradeoffs.map(function (t) {
              return '<p class="probe-q">' + esc(t.dimension) + '</p><ul>'
                + (t.options || []).map(function (o) { return '<li><strong>' + esc(o.name) + ':</strong> ' + esc(o.verdict) + '</li>'; }).join("")
                + '</ul>';
            }).join("")
        : '')
    + ((c.whiteboard || []).length
        ? '<h4>WHITEBOARD WALKTHROUGH — DRAW IN THIS ORDER</h4><ol>'
          + c.whiteboard.map(function (w) { return '<li>' + esc(String(w).replace(/^\d+\.\s*/, "")) + '</li>'; }).join("")
          + '</ol>'
        : '')
    + '<div class="use-breaks"><div><h4>USE IT WHEN</h4><ul>'
    + (c.useWhen || []).map(function (line) { return '<li>' + esc(line) + '</li>'; }).join("")
    + '</ul></div><div><h4>IT BREAKS WHEN</h4><ul>'
    + (c.breaksWhen || []).map(function (line) { return '<li>' + esc(line) + '</li>'; }).join("")
    + '</ul></div></div>'
    + '<h4>SAY IT IN THE INTERVIEW — ~30 SECONDS</h4>'
    + '<div class="high-level"><p>' + esc(c.sayIt) + '</p></div>'
    + '<h4>THE PROBE THEY\'LL ASK</h4>'
    + '<div class="detail-actions"><button type="button" class="primary" data-probe-toggle>'
    + (conceptProbeRevealed ? 'Hide answers' : 'I answered out loud — reveal') + '</button></div>'
    + (c.probes || []).map(function (probe) {
        return '<p class="probe-q">“' + esc(probe.q) + '”</p>'
          + (conceptProbeRevealed ? '<p>' + esc(probe.a) + '</p>' : '');
      }).join("")
    + (conceptProbeRevealed ? '' : '<p class="muted">Answer each one out loud first, then reveal and compare.</p>');
  var bullets = c.bullets || [], drills = c.drills || [];
  if (bullets.length || drills.length) {
    h += '<h4>' + (c.inYourWork ? 'YOUR STORY + DRILLS FOR THIS CONCEPT' : 'DRILL IT — AND KNOW IT\'S NOT YOUR STORY YET') + '</h4>'
      + '<div class="detail-actions">'
      + bullets.map(function (b) {
          return '<button type="button" data-concept-bullet="' + esc(b.id) + '">Resume: ' + esc(b.label) + ' →</button>';
        }).join("")
      + drills.map(function (d) {
          return '<button type="button" data-concept-drill-link="' + esc(d.id) + '">' + esc(d.label) + ' →</button>';
        }).join("") + '</div>';
  }
  if ((c.related || []).length) {
    h += '<h4>READ NEXT</h4><div class="detail-actions">'
      + c.related.filter(function (id) { return CONCEPT_BY_ID[id]; }).map(function (id) {
          return '<button type="button" data-concept-related="' + esc(id) + '">' + esc(CONCEPT_BY_ID[id].title) + ' →</button>';
        }).join("") + '</div>';
  }
  h += '<h4>HOW WELL DO YOU KNOW THIS ONE?</h4>'
    + '<div class="rate-row" role="group" aria-label="Rate this concept">'
    + ["rough", "getting", "solid"].map(function (r) {
        return '<button type="button" data-concept-rate="' + r + '"' + (a.rating === r ? ' class="rated-' + r + '"' : "") + '>' + RATING_LABEL[r] + '</button>';
      }).join("") + '</div>'
    + '<p class="muted" data-concept-logged role="status"></p>'
    + '<h4>PRACTICE NOTE — what tripped you up on this concept</h4>'
    + '<textarea class="pnote" data-concept-note placeholder="The part you couldn\'t explain cleanly…">' + esc(a.note || "") + '</textarea>'
    + '<div class="detail-actions"><button type="button" class="primary" data-concept-save-note>Save note</button>'
    + '<span class="muted" data-concept-note-status></span></div>';
  if (a.history && a.history.length) {
    h += '<h4>History</h4><ul>' + a.history.slice(-8).reverse().map(function (entry) {
      return '<li>' + esc(RATING_LABEL[entry.rating] || entry.rating) + ' · ' + esc(entry.date || "") + '</li>';
    }).join("") + '</ul>';
  }
  return h + '</div>';
}
function bindConceptDetail(container, c, onBack) {
  var back = container.querySelector("[data-concept-back]");
  if (back) back.addEventListener("click", onBack);
  var toggle = container.querySelector("[data-probe-toggle]");
  if (toggle) toggle.addEventListener("click", function () {
    conceptProbeRevealed = !conceptProbeRevealed;
    rerenderConcept(container, c, onBack);
  });
  container.querySelectorAll("[data-concept-related]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      conceptProbeRevealed = false;
      var next = CONCEPT_BY_ID[btn.dataset.conceptRelated];
      if (!next) return;
      if (container.id === "concept-overlay") {
        conceptOverlayStack.push(c.id);
        renderConceptOverlay(next);
      } else {
        conceptOpenId = next.id;
        renderConcepts();
      }
    });
  });
  container.querySelectorAll("[data-concept-drill-link]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      closeConceptOverlay();
      showView("library");
      openLibDetail(btn.dataset.conceptDrillLink);
    });
  });
  container.querySelectorAll("[data-concept-bullet]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      closeConceptOverlay();
      showView("resume");
      openResumeDetail(btn.dataset.conceptBullet);
    });
  });
  container.querySelectorAll("[data-concept-rate]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var att = state.attempts[c.id] = state.attempts[c.id] || {};
      att.rating = btn.dataset.conceptRate;
      att.date = todayStr();
      att.count = (att.count || 0) + 1;
      att.history = att.history || [];
      att.history.push({ rating: att.rating, date: att.date });
      saveState();
      container.querySelectorAll("[data-concept-rate]").forEach(function (x) {
        x.className = x.dataset.conceptRate === att.rating ? "rated-" + att.rating : "";
      });
      var logged = container.querySelector("[data-concept-logged]");
      if (logged) logged.textContent = "Logged as " + RATING_LABEL[att.rating] + ".";
    });
  });
  var saveNote = container.querySelector("[data-concept-save-note]");
  if (saveNote) saveNote.addEventListener("click", function () {
    var att = state.attempts[c.id] = state.attempts[c.id] || {};
    att.note = container.querySelector("[data-concept-note]").value;
    saveState();
    var status = container.querySelector("[data-concept-note-status]");
    if (status) status.textContent = "Saved in this browser.";
  });
}
function rerenderConcept(container, c, onBack) {
  if (container.id === "concept-overlay") { renderConceptOverlay(c); return; }
  container.innerHTML = conceptDetailHTML(c, "Concepts");
  bindConceptDetail(container, c, onBack);
}
function renderConceptOverlay(c) {
  var overlay = document.getElementById("concept-overlay");
  overlay.innerHTML = conceptDetailHTML(c, "Back");
  overlay.style.display = "";
  document.body.classList.add("overlay-open");
  bindConceptDetail(overlay, c, function () {
    if (conceptOverlayStack.length) {
      var prev = CONCEPT_BY_ID[conceptOverlayStack.pop()];
      conceptProbeRevealed = false;
      if (prev) { renderConceptOverlay(prev); return; }
    }
    closeConceptOverlay();
  });
  overlay.scrollTop = 0;
}
function openConceptOverlay(id, backLabel) {
  var c = CONCEPT_BY_ID[id];
  if (!c) return;
  conceptProbeRevealed = false;
  conceptOverlayStack = [];
  renderConceptOverlay(c);
}
function closeConceptOverlay() {
  var overlay = document.getElementById("concept-overlay");
  if (overlay) { overlay.style.display = "none"; overlay.innerHTML = ""; }
  document.body.classList.remove("overlay-open");
  conceptOverlayStack = [];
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
var todayConceptsBtn = document.getElementById("today-concepts");
if (todayConceptsBtn) todayConceptsBtn.addEventListener("click", function () { conceptOpenId = null; showView("concepts"); });
var todayResumeBtn = document.getElementById("today-resume");
if (todayResumeBtn) todayResumeBtn.addEventListener("click", function () { resumeOpenId = null; showView("resume"); });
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
  renderResume();
  renderConcepts();
}).catch(function (err) {
  document.getElementById("loading").style.display = "none";
  document.getElementById("load-error").style.display = "";
});
