/* roadmap.js - the mountain. The stops come from GET /api/roadmap, in trail order.
   type:  lesson | quiz | challenge | boss | project | summit
   state: completed | current | available | locked */

(async function () {
  var W = 1288, H = 854;           // size of the scene grid
  var START = { x: 300, y: 788 };  // where the trail begins (not a clickable stop)
  // Places on the mountain, from Base Camp up. The last one is the summit.
  var PLACES = [[483,767], [777,742], [1058,720], [1031,602], [723,573], [416,567],
                [203,460], [416,400], [777,390], [991,320], [830,203], [644,112]];

  var intro = document.getElementById("rmIntro");
  var scene = document.querySelector(".rm-scroll");
  var data;
  try { data = await api.get("/roadmap"); } catch (e) { intro.textContent = e.message; return; }
  if (!data.path) {
    scene.hidden = true;
    intro.innerHTML = "There is no " + api.escapeHtml(data.language) + ' path yet, it is coming soon. You can choose another language in <a class="link-text" href="profile.html">your profile</a>.';
    return;
  }
  intro.textContent = data.path.title + " · " + data.stepsDone + " of " + data.stepsTotal + " steps done"
    + (data.nextStep ? " · Next: " + data.nextStep : "");

  var plain = function (text) { return String(text || "").replace(/`|\*\*/g, ""); };
  var summitPlace = PLACES[PLACES.length - 1];
  var nodes = data.stops.slice(0, PLACES.length - 1).map(function (stop, i) {
    var quizDone = stop.type === "quiz" && stop.grade !== null;
    return {
      id: "stop-" + i, type: stop.type, state: stop.state, title: stop.title, minutes: stop.minutes, href: stop.href,
      label: stop.title + (quizDone ? " · " + stop.grade + "%" : ""),
      desc: quizDone ? "Your best score is " + stop.grade + "%. You can retake it any time." : plain(stop.text),
      lockMsg: stop.after ? "Finish “" + stop.after + "” and the steps before it first." : "",
      x: PLACES[i][0], y: PLACES[i][1]
    };
  });
  var finished = Boolean(data.certificate);
  nodes.push({
    id: "summit", type: "summit", state: finished ? "completed" : "locked",
    label: "SUMMIT · Certificate", title: "The Summit",
    desc: finished ? "You finished every step on the trail. Your certificate is ready." : "Finish every step on the trail to earn your certificate.",
    cta: "View certificate", href: "lesson.html?certificate=1",
    lockMsg: data.stepsTotal - data.stepsDone + " steps left, including the lessons and challenges between the stops.",
    x: summitPlace[0], y: summitPlace[1]
  });

  var TYPE   = { lesson: "LESSON", quiz: "QUIZ", challenge: "CHALLENGE", boss: "BOSS FIGHT", project: "PROJECT", summit: "SUMMIT" };
  var STATUS = { completed: "COMPLETED", current: "IN PROGRESS", available: "READY", locked: "LOCKED" };
  var ICON   = { completed: "check", current: "flag", available: "play_arrow", locked: "" };
  var CTA    = { completed: "Review", current: "Continue climbing", available: "Start", locked: "Locked" };

  var layer = document.getElementById("rmNodes");
  var pop = {
    box: document.getElementById("rmPopover"),
    kicker: document.getElementById("rmKicker"),
    title: document.getElementById("rmTitle"),
    text: document.getElementById("rmText"),
    cta: document.getElementById("rmCta")
  };
  var tip = {
    box: document.getElementById("rmTip"),
    title: document.getElementById("rmTipTitle"),
    text: document.getElementById("rmTipText")
  };

  /* ---------- Trail ---------- */
  // Points = start + every node. We draw a smooth curve through them.
  var pts = [START].concat(nodes);
  var cur = 0;
  nodes.forEach(function (n, i) { if (n.state === "current" || n.state === "completed") cur = i + 1; });

  function segment(i) {
    var p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1];
    var p3 = pts[Math.min(i + 2, pts.length - 1)];
    var c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
    var c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
    return " C " + [c1x, c1y, c2x, c2y, p2.x, p2.y].map(Math.round).join(" ");
  }
  function build(from, to) {
    var d = "M " + pts[from].x + " " + pts[from].y;
    for (var i = from; i < to; i++) d += segment(i);
    return d;
  }
  var done = build(0, cur);                    // solid: already climbed
  var todo = build(cur, pts.length - 1);       // dotted: still ahead
  document.getElementById("rmTrailDone").setAttribute("d", done);
  document.getElementById("rmTrailGlow").setAttribute("d", done);
  document.getElementById("rmTrailTodo").setAttribute("d", todo);

  /* ---------- Helpers ---------- */
  function icon(name, extra) {
    var s = document.createElement("span");
    s.className = "material-symbols-outlined " + (extra || "");
    s.setAttribute("aria-hidden", "true");
    s.textContent = name;
    return s;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  /* ---------- Popover and locked tooltip ---------- */
  var buttons = {};

  function showPopover(n) {
    var kicker = TYPE[n.type];
    if (n.minutes) kicker += " · " + n.minutes + " MIN";
    if (n.type !== "summit") kicker += " · " + STATUS[n.state];
    pop.kicker.textContent = kicker;
    pop.title.textContent = n.title;
    pop.text.textContent = n.desc;

    var locked = n.state === "locked";
    pop.cta.textContent = locked ? "Locked" : (n.cta || CTA[n.state]);
    if (locked) {
      pop.cta.removeAttribute("href");
      pop.cta.setAttribute("aria-disabled", "true");
    } else {
      pop.cta.setAttribute("href", n.href || "#");
      pop.cta.removeAttribute("aria-disabled");
    }

    Object.keys(buttons).forEach(function (id) {
      buttons[id].classList.toggle("selected", id === n.id);
    });
  }

  function showTip(n) {
    tip.title.textContent = "Locked · " + n.title;
    tip.text.textContent = n.lockMsg || "Finish the earlier steps on the trail to unlock this.";
  }

  /* ---------- Nodes ---------- */
  nodes.forEach(function (n) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "rm-node " + n.type + " " + n.state;
    b.style.left = (n.x / W * 100) + "%";
    b.style.top = (n.y / H * 100) + "%";
    b.setAttribute("aria-label", n.label + ", " + STATUS[n.state].toLowerCase());

    if (n.type === "boss") {
      b.appendChild(icon("shield", "shield" + (n.state === "locked" ? "" : " filled")));
      if (n.state === "completed") b.appendChild(icon("check", "boss-check"));
    } else if (n.type === "summit") {
      b.appendChild(icon("flag", "summit-flag filled"));
    } else {
      var name = n.icon || ICON[n.state];
      if (name) b.appendChild(icon(name, n.state === "current" ? "filled" : ""));
    }

    if (n.state === "current") b.appendChild(el("span", "rm-here", "You're here"));
    b.appendChild(el("span", "rm-label", n.label));

    b.addEventListener("click", function () { showPopover(n); if (n.state === "locked") showTip(n); });
    if (n.state === "locked") {
      b.addEventListener("mouseenter", function () { showTip(n); });
      b.addEventListener("focus", function () { showTip(n); });
    }

    buttons[n.id] = b;
    layer.appendChild(b);
  });

  /* Start with the current stage in the popover and the first locked step in the tooltip */
  var currentNode = nodes.filter(function (n) { return n.state === "current"; })[0] || nodes[nodes.length - 1];
  var firstLocked = nodes.filter(function (n) { return n.state === "locked" && n.type !== "summit"; })[0];
  showPopover(currentNode);
  if (firstLocked) showTip(firstLocked); else tip.box.hidden = true;
})();