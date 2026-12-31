/* Rookie Raccoons. No build step: edit this file and push. */
(function () {
  "use strict";
  var root = document.documentElement;
  var $ = function (s) { return document.querySelector(s); };
  var all = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DAY = 864e5;

  /* ---------- language ---------- */
  $("#lang").addEventListener("click", function () {
    root.lang = root.lang === "ro" ? "en" : "ro";
    try { localStorage.setItem("rr-lang", root.lang); } catch (e) {}
    countdown();
    hideTag();
  });

  /* ---------- dates ----------
     data-until hides an event the day after it ends. When the next one is known,
     change the dates and the text in index.html. */
  function date(s) { var p = s.split("-"); return new Date(+p[0], p[1] - 1, +p[2]); }
  var now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  all("[data-until]").forEach(function (el) { if (today > date(el.dataset.until)) el.hidden = true; });
  function countdown() {
    var el = $(".when"), out = $(".days");
    if (!el || el.hidden) return;
    var n = Math.round((date(el.dataset.from) - today) / DAY), ro = root.lang === "ro";
    if (n < 1) out.textContent = ro ? "Adică acum." : "That’s now.";
    else if (n === 1) out.textContent = ro ? "Adică mâine." : "That’s tomorrow.";
    else out.textContent = ro ? "Mai sunt " + n + (n % 100 > 0 && n % 100 < 20 ? " zile." : " de zile.") : "That’s " + n + " days away.";
  }
  countdown();

  /* the tail starts in September: 0 is 1 September, 1 is 31 August */
  var mark = $(".today"), m = (now.getMonth() + 4) % 12;
  var inMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  var part = (now.getDate() - .5) / inMonth;
  mark.style.setProperty("--u", (m + part) / 12);
  /* on phones the rings are as long as the text beside them */
  var rings = [1.9, .9, .9, 1, 1, .9, .42, .42, .42, .42, .42, .42], sum = function (l) { return l.reduce(function (a, b) { return a + b; }, 0); };
  mark.style.setProperty("--t", (sum(rings.slice(0, m)) + rings[m] * part) / sum(rings) * 100 + "%");
  mark.hidden = false;

  /* ---------- the robot gets built as you scroll ---------- */
  var figure = $(".figure"), steps = all(".step"), robot = null;
  /* robot.js and the model are fetched about a screen before they're needed */
  function fetchRobot() {
    var s = document.createElement("script"); s.src = "/assets/robot.js";
    s.onerror = function () { figure.classList.add("flat"); };
    s.onload = function () {
      try { robot = window.Robot(figure, matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { robot = null; }
      if (robot) robot.step(figure.dataset.step); else figure.classList.add("flat");
    };
    document.head.appendChild(s);
  }
  if ("IntersectionObserver" in window) {
    var near = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { near.disconnect(); fetchRobot(); } }, { rootMargin: "100% 0px" });
    /* the first screen comes first: nothing is fetched until the visitor moves */
    var begin = function () { ["scroll", "pointerdown", "keydown"].forEach(function (n) { removeEventListener(n, begin); }); near.observe(figure); };
    ["scroll", "pointerdown", "keydown"].forEach(function (n) { addEventListener(n, begin, { passive: true }); });
    if (scrollY > 0) begin();
    figure.dataset.step = 1; steps[0].classList.add("on");
    var narrow = matchMedia("(max-width: 559px), (max-width: 999px) and (min-height: 501px)");
    var watch = function () {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          figure.dataset.step = e.target.dataset.step;
          if (robot) robot.step(figure.dataset.step);
          steps.forEach(function (s) { s.classList.toggle("on", s === e.target); });
        });
      }, { rootMargin: narrow.matches ? "-62% 0px -36% 0px" : "-50% 0px -48% 0px" });
      steps.forEach(function (s) { io.observe(s); });
      return io;
    };
    var io = watch();
    narrow.addEventListener("change", function () { io.disconnect(); io = watch(); });
  }

  /* ---------- the pile ---------- */
  var I = "#04261f", F = "#115c3e", M = "#4ade80", P = "#ebf5f4";
  var TAU = Math.PI * 2;
  function xy(x, y) { return x.toFixed(1) + " " + y.toFixed(1); }
  function hole(x, y, r) { return "M" + xy(x - r, y) + "a" + r + " " + r + " 0 1 0 " + 2 * r + " 0a" + r + " " + r + " 0 1 0 " + -2 * r + " 0Z"; }
  function around(n, r, f, a) { var s = ""; for (var i = 0; i < n; i++) s += f(r * Math.cos(i / n * TAU + (a || 0)), r * Math.sin(i / n * TAU + (a || 0)), i); return s; }
  function dot(x, y, r, c) { return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="' + c + '"/>'; }
  function box(x, y, w, h, c, r) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (r || 0) + '" fill="' + c + '"/>'; }
  function path(d, c, extra) { return '<path fill-rule="evenodd" fill="' + c + '" d="' + d + '" ' + (extra || "") + "/>"; }
  /* thin line of page colour round each part, so two dark parts never melt together */
  var KEY = 'stroke="' + M + '" stroke-width="5" paint-order="stroke" stroke-linejoin="round"';
  function gear(r, n, t, holes, c) {
    var d = "";
    for (var i = 0; i < n; i++) [[-.3, r - t], [-.17, r], [.17, r], [.3, r - t]].forEach(function (q) {
      var a = (i + q[0]) / n * TAU; d += (d ? "L" : "M") + xy(q[1] * Math.cos(a), q[1] * Math.sin(a));
    });
    return path(d + "Z" + holes, c, KEY);
  }
  function channel(w) {
    var d = "M" + -w / 2 + " -23H" + w / 2 + "V23H" + -w / 2 + "Z", n = Math.round(w / 48);
    for (var i = 0; i < n; i++) {
      var x = -w / 2 + w / n * (i + .5); d += hole(x, 0, 10.5);
      [[-15, -14], [15, -14], [-15, 14], [15, 14]].forEach(function (q) { d += hole(x + q[0], q[1], 2.4); });
    }
    return d;
  }
  var hex = function (r) { var d = ""; for (var i = 0; i < 6; i++) d += (i ? "L" : "M") + xy(r * Math.cos(i / 6 * TAU), r * Math.sin(i / 6 * TAU)); return d + "Z"; };
  var BOLT = "M4 -20L-14 5H-3L-7 20L14 -7H2Z";

  /* s: shape the physics uses, a: drawing around 0,0, t: name and one line, English then Romanian */
  var KINDS = [
    { s: [60], n: 1, a: gear(62, 18, 9, hole(0, 0, 9) + around(6, 33, function (x, y) { return hole(x, y, 9); }), F), t: [["Gear", "Trades speed for strength, or the other way around."], ["Roată dințată", "Schimbă viteza în forță, sau invers."]] },
    { s: [35], n: 2, a: gear(37, 12, 8, hole(0, 0, 7) + around(4, 18, function (x, y) { return hole(x, y, 3.4); }), I), t: 0 },
    { s: [64], n: 2, a: '<circle r="64" fill="' + I + '" ' + KEY + "/>" + around(9, 51, function (x, y, i) { return '<ellipse cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" rx="17" ry="6.6" fill="' + P + '" transform="rotate(' + (i * 40 + 66) + " " + xy(x, y) + ')"/>'; }) + dot(0, 0, 35, F) + around(6, 22, function (x, y) { return dot(x, y, 5.5, P); }) + dot(0, 0, 8, I), t: [["Mecanum wheel", "The slanted rollers let the robot drive sideways."], ["Roată mecanum", "Rolele înclinate lasă robotul să meargă și în lateral."]] },
    { s: [230, 46], n: 2, a: path(channel(230), F, KEY), t: [["Aluminum channel", "The skeleton. Everything else gets bolted to it."], ["Profil de aluminiu", "Scheletul. De el prindem tot restul."]] },
    { s: [134, 46], n: 2, a: path(channel(134), I, KEY), t: 3 },
    { s: [148, 44], n: 2, a: "<g " + KEY + ">" + box(-74, -22, 92, 44, I, 5) + box(18, -22, 38, 44, P) + box(56, -6, 18, 12, I) + "</g>" + box(-62, -22, 7, 44, F) + box(26, -22, 4, 44, I) + box(42, -22, 4, 44, I), t: [["Motor", "A robot may have eight of these at most."], ["Motor", "Un robot are voie să aibă cel mult opt."]] },
    { s: [78, 56], n: 2, a: "<g " + KEY + ">" + box(-50, -16, 100, 11, F, 2) + box(-39, -28, 78, 56, I, 4) + "</g>" + path("M-30 -8H12V8H-30Z", F) + dot(20, 0, 14, P) + dot(20, 0, 4, I), t: [["Servo", "Turns to an exact angle and stays there. Good for claws."], ["Servo", "Se rotește la un unghi exact și rămâne acolo. Bun pentru gheare."]] },
    { s: [124, 60], n: 1, a: '<path d="M60 -10C84 -14 78 14 96 8" fill="none" stroke="' + I + '" stroke-width="6" stroke-linecap="round"/>' + '<g ' + KEY + ">" + box(-62, -30, 124, 60, I, 6) + "</g>" + box(-50, -19, 74, 38, P) + '<g transform="translate(-13 0) scale(.8)">' + path(BOLT, I) + "</g>", t: [["Battery", "12 volts. Nobody ever remembers to charge the spare."], ["Baterie", "12 volți. Pe cea de rezervă uită toată lumea s-o încarce."]] },
    { s: [132, 86], n: 1, a: "<g " + KEY + ">" + box(-66, -43, 132, 86, I, 8) + "</g>" + box(-56, -33, 112, 46, P, 4) + box(-48, -24, 26, 9, I) + box(-16, -24, 14, 9, I) + box(4, -24, 14, 9, I) + box(-48, -6, 44, 7, I) + dot(40, -3, 7, M) + [-54, -32, -10, 12, 34].map(function (x) { return box(x, 21, 15, 12, P); }).join(""), t: [["Control Hub", "The robot’s computer. Our Java code runs in here."], ["Control Hub", "Calculatorul robotului. Aici rulează codul nostru Java."]] },
    { s: "hex", r: 24, n: 3, a: path(hex(24) + hole(0, 0, 11), I, KEY), t: [["Nut", "Drop one and it rolls under the heaviest table."], ["Piuliță", "Dacă o scapi, se duce sub cea mai grea masă."]] },
    { s: [80, 22], n: 3, a: "<g " + KEY + ">" + box(-22, -6.5, 62, 13, P) + box(-40, -13, 19, 26, I, 3) + "</g>" + [-14, -5, 4, 13, 22, 31].map(function (x) { return box(x, -6.5, 3, 13, I); }).join(""), t: [["Bolt", "There are hundreds on a robot. One is always loose."], ["Șurub", "Pe un robot sunt sute. Unul e mereu slăbit."]] },
    { s: [172, 26], n: 1, a: "<g " + KEY + ">" + box(-12, -4.500, 98, 9, I) + box(-86, -14, 76, 28, P, 9) + "</g>" + box(-76, -6, 54, 4, I, 2) + box(-76, 3, 54, 4, I, 2), t: [["Screwdriver", "Probably the first tool you’ll pick up here."], ["Șurubelniță", "Probabil prima unealtă pe care o iei în mână aici."]] },
    { s: [56], n: 1, a: '<circle r="56" fill="' + P + '" ' + KEY + "/>" + path(hole(0, 0, 46) + hole(0, 0, 25), F) + around(3, 0, function (x, y, i) { return '<circle r="' + (30 + i * 5) + '" fill="none" stroke="' + I + '" stroke-width="1.5"/>'; }) + dot(0, 0, 10, I), t: [["Filament", "Plastic for the 3D printer. Most prints run overnight."], ["Filament", "Plastic pentru imprimanta 3D. Printăm mai ales noaptea."]] },
    { s: [118, 66], n: 1, a: path("M-38 -32H38C58 -32 66 8 60 28C56 42 42 38 34 24L28 14H-28L-34 24C-42 38 -56 42 -60 28C-66 8 -58 -32 -38 -32Z", I, KEY) + dot(-36, -12, 9, P) + dot(18, 2, 9, P) + dot(38, -20, 4, M) + dot(38, -6, 4, M) + dot(31, -13, 4, M) + dot(45, -13, 4, M) + path("M-24 -2h5v-5h6v5h5v6h-5v5h-6v-5h-5z", P), t: [["Gamepad", "Two drivers steer the robot with these for two minutes."], ["Gamepad", "Doi piloți conduc robotul cu ele timp de două minute."]] },
    { s: [27], n: 4, a: '<circle r="27" fill="' + P + '" ' + KEY + "/>" + dot(0, 0, 4.500, I) + around(6, 15, function (x, y) { return dot(x, y, 4, I); }, .3), t: [["Pollen", "This season’s game ball. Robots launch it into a hive."], ["Polen", "Bila din jocul de anul acesta. Roboții o aruncă într-un stup."]] },
    { s: "poly", v: [[-40, -40], [40, -40], [44, -28], [0, 56], [-44, -28]], n: 1, a: path("M-38 -30H38L0 56Z", P, KEY) + path("M-44 -30C-46 -48 46 -48 44 -30C44 -22 -44 -22 -44 -30Z", F, KEY) + dot(-12, -8, 8.500, I) + dot(13, 0, 7.500, I) + dot(-1, 24, 6, I), t: [["Pizza", "Not a robot part. Somebody put it down and forgot."], ["Pizza", "Nu e piesă de robot. A lăsat-o cineva acolo și a uitat."]] },
    { s: [46, 84], n: 1, a: "<g " + KEY + ">" + path("M-19 -42H19L23 -34V34L19 42H-19L-23 34V-34Z", P) + "</g>" + box(-23, -20, 46, 40, F) + '<g transform="scale(.8)">' + path(BOLT, M) + "</g>" + path("M-19 -42H19L23 -34H-23Z", I), t: [["Can", "Also not a robot part."], ["Doză", "Nici asta nu e piesă de robot."]] },
    { s: "poly", v: [[-40, -4], [-14, -40], [14, -40], [26, -20], [44, -12], [36, 22], [18, 34], [-20, 34], [-38, 18]], n: 1, a: path("M-44 -8C-30 0 -18 0 -8 -4C-16 -14 -14 -40 8 -40C26 -40 32 -22 24 -8C40 0 42 34 8 34H-10C-36 34 -44 14 -44 -8Z", P, KEY) + path("M25 -26L42 -20L26 -13Z", I) + dot(13, -26, 4, I) + path("M-18 8C-8 14 8 14 14 6C16 22 -10 28 -18 8Z", F), t: [["Rubber duck", "Programmers explain the bug to it. It works surprisingly often."], ["Rață de cauciuc", "Programatorii îi explică ce nu merge. Funcționează surprinzător de des."]] }
  ];

  var hero = $(".hero"), canvas = $("#parts"), tag = $("#tag"), raccoon = $(".raccoon"), eyes = $(".raccoon .eyes");
  if (!window.Matter || !canvas.getContext) return;
  var X = Matter, ctx = canvas.getContext("2d");
  var engine = X.Engine.create({ enableSleeping: true, positionIterations: 8 });
  engine.gravity.y = 1.15;
  var W, H, k, dpr, solid = [], words = [], parts = [], leaving = [], held = null, visible = true, quiet = 0, frame = 0, last = 0, spare = 0;

  var WORDS = all("#title,.who,.next,.when,.hero .btn,.hint");

  /* the head is solid, so parts land on it and slide off its ears. Corners in logo units. */
  var HEAD = [
    [[157, 219], [262, 252], [378, 318], [230, 440], [172, 486], [128, 420], [117, 340]],
    [[828, 219], [722, 252], [640, 318], [752, 440], [810, 486], [856, 420], [868, 340]],
    [[378, 318], [452, 268], [566, 258], [640, 318], [810, 486], [864, 555], [902, 621], [700, 760], [492, 811], [290, 760], [80, 621], [120, 555], [172, 486]]
  ];

  function image(kind) {
    var s = Math.ceil((typeof kind.s === "string" ? 130 : kind.s.length > 1 ? Math.max(kind.s[0], kind.s[1]) + 80 : kind.s[0] * 2 + 20));
    var px = Math.ceil(s * k * dpr), img = new Image();
    img.src = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px + '" viewBox="' + [-s / 2, -s / 2, s, s].join(" ") + '">' + kind.a + "</svg>");
    kind.img = img; kind.size = s;
    img.onload = wake;
  }

  function measure() {
    var r = hero.getBoundingClientRect();
    W = r.width; H = r.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    k = Math.max(W < 400 ? .53 : .6, Math.min(1.25, W / 1440));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    KINDS.forEach(image);
    X.Composite.remove(engine.world, solid);
    var o = { isStatic: true, friction: .5 }, q = raccoon.getBoundingClientRect(), z = q.width / 838;
    solid = [
      X.Bodies.rectangle(W / 2, H + 100, W * 3, 200, o),
      X.Bodies.rectangle(-100, H / 2 - 2000, 200, H + 6000, o),
      X.Bodies.rectangle(W + 100, H / 2 - 2000, 200, H + 6000, o)
    ].concat(HEAD.map(function (c) {
      var v = c.map(function (p) { return { x: q.left - r.left + (p[0] - 72) * z, y: q.top - r.top + (p[1] - 210) * z }; });
      var at = X.Vertices.centre(v), b = X.Bodies.fromVertices(at.x, at.y, [v], { isStatic: true, friction: .25 });
      b.head = true; return b;
    }));
    /* the words are solid too: parts fall past them once, then can't cover them */
    words = WORDS.filter(function (el) { return el.offsetWidth; }).map(function (el) {
      /* out to the screen edge, so nothing gets wedged beside a paragraph */
      var t = el.getBoundingClientRect(), one = W < 1000, h = 3000;
      var x0 = one || t.left < W / 2 ? -200 : t.left - r.left - 12, x1 = one || t.right > W * .8 ? W + 200 : t.right - r.left + 12;
      return X.Bodies.rectangle((x0 + x1) / 2, t.bottom - r.top + 14 - h / 2, x1 - x0, h, { isStatic: true, friction: .1, collisionFilter: { category: 2 } });
    });
    solid = solid.concat(words);
    X.Composite.add(engine.world, solid);
  }

  function drop(i, x, y) {
    var c = KINDS[i], o = { restitution: .18, friction: .55, frictionAir: .008, density: .0012, sleepThreshold: 40, angle: Math.random() * TAU, collisionFilter: { mask: 1 } }, b;
    if (c.s === "hex") b = X.Bodies.polygon(x, y, 6, c.r * k, o);
    else if (c.s === "poly") {
      var v = c.v.map(function (p) { return { x: p[0] * k, y: p[1] * k }; }), at = X.Vertices.centre(v);
      b = X.Bodies.fromVertices(x, y, [v], o); b.shift = at;
    }
    else if (c.s.length > 1) b = X.Bodies.rectangle(x, y, c.s[0] * k, c.s[1] * k, o);
    else b = X.Bodies.circle(x, y, c.s[0] * k, o);
    /* fromVertices ignores the angle option for the drawing offset, so set it afterwards */
    b.kind = i;
    X.Body.setAngularVelocity(b, (Math.random() - .5) * .16);
    X.Composite.add(engine.world, b); parts.push(b);
  }

  X.Events.on(engine, "afterUpdate", function () {
    /* a wedged part can tremble for ever: after 12 seconds without a visitor's touch, everything rests */
    if (++quiet > 720 && !held) parts.forEach(function (b) { X.Sleeping.set(b, true); });
    parts.slice().forEach(function (b) {
      if (b.landed || b.position.y < 0) return;
      if (words.some(function (w) { return X.Bounds.overlaps(b.bounds, w.bounds); })) {
        /* it came to rest behind the words: there is no room below, so it goes away.
           (Left there, the words would push it down and squash the pile.) */
        b.stuck = b.speed < .5 || b.isSleeping ? (b.stuck || 0) + 1 : 0;
        if (b.stuck > 10) { X.Composite.remove(engine.world, b); parts.splice(parts.indexOf(b), 1); b.left = 1; leaving.push(b); }
        return;
      }
      b.landed = true; b.collisionFilter.mask = 3; X.Sleeping.set(b, false);
    });
  });

  /* how many parts fit between the words, the head and the floor */
  function room() { return W < 701 ? 22 : H < 780 ? 30 : 40; }
  function bag() {
    var l = [];
    KINDS.forEach(function (c, i) { for (var j = 0; j < c.n; j++) if (W > 700 || j < 1) l.push(i); });
    for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; }
    return l;
  }
  function pour(list, gap) {
    /* only small things over the head, or they stack up into the headline */
    var small = function (i) { var c = KINDS[i]; return typeof c.s === "string" || Math.max.apply(0, c.s) <= 80; };
    var mid = W > 999 ? .2 : 0, from = parts.length ? Math.random() : .15, most = H < 780 ? 3 : 5;
    var over = parts.filter(function (b) { return Math.abs(b.position.x - W / 2) < W * .2 && b.position.y < H * .66; }).length;
    list.forEach(function (i, n) {
      var x = (n * .381966 + from) % 1;
      x = small(i) && over < most && x > .5 - mid && x < .5 + mid ? (over++, .4 + x * .2) : x < .5 ? .03 + x * (.94 - 2 * mid) : .97 - (1 - x) * (.94 - 2 * mid);
      drop(i, W * x, -90 - n * gap);
    });
    wake();
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    leaving = leaving.filter(function (b) { return (b.left -= .12) > 0; });
    parts.concat(leaving).forEach(function (b) {
      var c = KINDS[b.kind], s = c.size * k;
      if (!c.img.complete || b.position.y < -s) return;
      ctx.save(); ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
      if (b.left) ctx.scale(b.left, b.left);
      if (b.shift) ctx.translate(-b.shift.x, -b.shift.y);
      ctx.drawImage(c.img, -s / 2, -s / 2, s, s);
      ctx.restore();
    });
  }

  function step(t) {
    frame = 0;
    if (!visible) return;
    spare = Math.min(spare + (t - (last || t)), 50); last = t;
    while (spare >= 1000 / 60) { X.Engine.update(engine, 1000 / 60); spare -= 1000 / 60; }
    draw(); placeTag();
    var busy = held || leaving.length || parts.some(function (b) { return !b.isSleeping; });
    if (busy) frame = requestAnimationFrame(step); else last = 0;
  }
  function wake() {
    quiet = 0;
    if (calm && !held) { for (var i = 0; i < 500; i++) X.Engine.update(engine, 1000 / 60); leaving = []; draw(); return; }
    if (!frame && visible) { last = 0; frame = requestAnimationFrame(step); }
  }
  new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) wake(); }).observe(hero);

  /* ---------- the raccoon ---------- */
  function face(c, ms) { raccoon.classList.add(c); clearTimeout(face[c]); if (ms) face[c] = setTimeout(function () { raccoon.classList.remove(c); }, ms); }
  function look(x, y) {
    var r = raccoon.getBoundingClientRect(), dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height * .6), d = Math.hypot(dx, dy) || 1, f = Math.min(d / 260, 1);
    eyes.setAttribute("style", "transform:translate(" + (dx / d * 13 * f).toFixed(1) + "px," + (dy / d * 8 * f).toFixed(1) + "px)");
  }
  if (!calm) (function blink() {
    setTimeout(function () { if (visible && !held) face("blink", 130); blink(); }, 2600 + Math.random() * 4200);
  })();
  X.Events.on(engine, "collisionStart", function (e) {
    e.pairs.forEach(function (p) {
      var hit = p.bodyA.head ? p.bodyB : p.bodyB.head ? p.bodyA : null;
      if (hit && hit.speed > 9 && !calm) face("blink", 170);
    });
  });
  function shake() {
    if (!calm) { raccoon.classList.remove("shake"); void raccoon.getBoundingClientRect(); raccoon.classList.add("shake"); }
    face("blink", 420); hideTag();
    var r = raccoon.getBoundingClientRect(), h = hero.getBoundingClientRect(), cx = r.left - h.left + r.width / 2;
    parts.forEach(function (b) {
      var d = Math.abs(b.position.x - cx);
      if (d > r.width * .85) return;
      X.Sleeping.set(b, false);
      X.Body.setVelocity(b, { x: Math.sign(b.position.x - cx) * (3 + Math.random() * 7), y: -7 - Math.random() * 9 });
      X.Body.setAngularVelocity(b, (Math.random() - .5) * .4);
    });
    wake();
  }

  /* ---------- hands ---------- */
  var tagged = null, tagTimer;
  function showTag(b) {
    var t = KINDS[b.kind].t; if (typeof t === "number") t = KINDS[t].t;
    t = t[root.lang === "ro" ? 1 : 0];
    tag.textContent = ""; var n = document.createElement("b"); n.textContent = t[0]; tag.append(n, t[1]);
    tag.hidden = false; tagged = b; clearTimeout(tagTimer); placeTag();
  }
  function hideTag() { if (tag) { tag.hidden = true; tagged = null; } }
  function placeTag() {
    if (!tagged) return;
    var w = tag.offsetWidth, h = tag.offsetHeight, c = KINDS[tagged.kind], up = c.size * k * .42 + 10;
    var x = Math.max(10, Math.min(W - w - 10, tagged.position.x - w / 2)), y = tagged.position.y - up - h;
    if (y < 10) y = tagged.position.y + up;
    tag.style.transform = "translate(" + Math.round(x) + "px," + Math.round(Math.min(y, H - h - 10)) + "px)";
  }
  function at(e) { var r = hero.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function under(p) { var l = X.Query.point(parts, p); return l[l.length - 1]; }
  function onHead(p) { return X.Query.point(solid.filter(function (b) { return b.head; }), p).length; }
  function busyTarget(e) { return e.target.closest("a,button"); }

  var tap = null;
  hero.addEventListener("pointerdown", function (e) {
    if (busyTarget(e) || e.button) return;
    var p = at(e), b = under(p);
    tap = { p: p, b: b, head: !b && onHead(p), t: Date.now() };
    if (e.pointerType === "touch" || !b) return;
    e.preventDefault();
    grab(b, p);
  });
  function grab(b, p) {
    X.Sleeping.set(b, false);
    held = X.Constraint.create({ pointA: p, bodyB: b, pointB: { x: p.x - b.position.x, y: p.y - b.position.y }, length: 0, stiffness: .16, damping: .12 });
    held.angle = b.angle;
    X.Composite.add(engine.world, held);
    hero.style.cursor = "grabbing"; face("wide"); showTag(b); wake();
  }
  window.addEventListener("pointermove", function (e) {
    if (!visible) return;
    if (!calm) look(e.clientX, e.clientY);
    var p = at(e);
    /* the browser keeps up-and-down moves for scrolling, so what arrives here from a finger is sideways */
    if (e.pointerType === "touch" && !held) {
      if (tap && tap.b && Math.abs(p.x - tap.p.x) > 9) grab(tap.b, tap.p); else return;
    }
    if (held) { held.pointA = { x: Math.max(0, Math.min(W, p.x)), y: Math.max(0, Math.min(H, p.y)) }; return; }
    if (p.y < H && p.y > 0) hero.style.cursor = !busyTarget(e) && under(p) ? "grab" : onHead(p) ? "pointer" : "";
  });
  function letGo() {
    if (!held) return;
    var b = held.bodyB, v = b.velocity, s = Math.hypot(v.x, v.y);
    X.Composite.remove(engine.world, held); held = null;
    if (s > 34) X.Body.setVelocity(b, { x: v.x / s * 34, y: v.y / s * 34 });
    hero.style.cursor = ""; raccoon.classList.remove("wide");
    clearTimeout(tagTimer); tagTimer = setTimeout(hideTag, 3500);
  }
  window.addEventListener("pointerup", function (e) {
    var was = held; letGo();
    if (!tap || was) { tap = null; return; }
    var p = at(e), near = Math.hypot(p.x - tap.p.x, p.y - tap.p.y) < 12 && Date.now() - tap.t < 600;
    if (near && tap.b) {
      X.Sleeping.set(tap.b, false);
      X.Body.setVelocity(tap.b, { x: (Math.random() - .5) * 4, y: -9 });
      showTag(tap.b); look(e.clientX, e.clientY); tagTimer = setTimeout(hideTag, 4500); wake();
    } else if (near && tap.head) shake();
    tap = null;
  });
  window.addEventListener("pointercancel", function () { tap = null; letGo(); });
  window.addEventListener("blur", letGo);

  $("#more").addEventListener("click", function () {
    var l = bag().slice(0, W > 700 ? 7 : 4);
    pour(l, 70);
    /* keep the pile a pile: the oldest parts leave first */
    while (parts.length > room()) X.Composite.remove(engine.world, parts.shift());
  });

  /* ---------- go ---------- */
  function start() {
    parts.forEach(function (b) { X.Composite.remove(engine.world, b); }); parts = [];
    hideTag(); measure(); pour(bag().slice(0, room()), 62);
  }
  start();
  var wide = W, tall = H, wait;
  /* the hero and its words can change size too: fonts arriving, the other language */
  var sized = new ResizeObserver(function () {
    clearTimeout(wait);
    wait = setTimeout(function () {
      var r = hero.getBoundingClientRect();
      var same = Math.abs(r.width - wide) < 2, dy = r.height - tall;
      wide = r.width; tall = r.height;
      if (!same) return start();
      measure();
      parts.forEach(function (b) { X.Body.translate(b, { x: 0, y: dy }); X.Sleeping.set(b, false); });
      wake();
    }, 160);
  });
  [hero].concat(WORDS).forEach(function (el) { sized.observe(el); });
})();
