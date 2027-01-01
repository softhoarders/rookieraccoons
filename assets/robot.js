/* The robot. assets/robot.bin holds every part of its 3D model: each shape once, then a list of where it goes.
   Each frame is drawn twice over: first flat colours plus which part and which way it faces,
   then a pass that puts an ink line wherever those change. No library, no build step.
   window.Robot(figure) returns { step(1..4) }, or nothing if the browser can't draw it. */
window.Robot = function (box, calm) {
  "use strict";
  if (!window.WebGL2RenderingContext || !window.DecompressionStream) return null;
  var canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  canvas.tabIndex = 0;
  [["role", "slider"], ["aria-valuemin", 0], ["aria-valuemax", 359], ["aria-valuenow", 0]].forEach(function (a) { canvas.setAttribute(a[0], a[1]); });

  var RIGS = 15, BALL = 11, FOLDER = 12, WHEEL = .052;
  var VS = "#version 300 es\nprecision highp float;precision highp int;" +
    "layout(location=0) in vec3 p;layout(location=1) in float along;layout(location=2) in vec3 n;" +
    "layout(location=3) in vec4 a;layout(location=4) in vec4 b;layout(location=5) in vec4 c;layout(location=6) in vec3 apart;layout(location=7) in vec4 k;layout(location=8) in vec2 f;" +
    "uniform vec3 lo,size;uniform mat4 rig[" + RIGS + "],cam;uniform float ex,metal,parts,shade;uniform vec3 turn;uniform vec3 pal[27];" +
    "out vec3 vn;out vec3 q;out float len;flat out vec3 c0,c1,c2;flat out vec3 id;" +
    "void main(){vec3 l=lo+p*size;q=p;len=along;mat3 r=mat3(a.x,b.x,c.x,a.y,b.y,c.y,a.z,b.z,c.z);vec3 at=vec3(a.w,b.w,c.w),w=r*l,m=normalize(r*n);" +
    "float s=k.w<.5?0.:k.w<1.5?turn.x:k.w<2.5?turn.y:turn.z;if(s!=0.){float u=cos(s),v=sin(s);mat3 y=mat3(u,0,-v,0,1,0,v,0,u);w=y*w;m=y*m;}" +
    "int g=int(k.x+.5);vec4 z=rig[g]*vec4(w+at,1.);z.xyz+=apart*ex;vn=mat3(rig[g])*m;" +
    /* parts are coloured from the floor up; electronics wait for the software step */
    "float t=k.z>.5?parts:clamp(metal*1.7-clamp(z.z,0.,.4)*1.75,0.,1.);int j=int(k.y+.5)*3;" +
    "c0=mix(pal[0],pal[j],t);c1=mix(pal[0],pal[j+1],t);c2=mix(pal[0],pal[j+2],t);id=vec3(f.y,f.x,t);" +
    "if(shade>0.){z.xy+=vec2(-.22,.14)*max(z.z,0.);z.z=-.003;}gl_Position=cam*z;}";
  var FS = "#version 300 es\nprecision highp float;in vec3 vn;in vec3 q;in float len;flat in vec3 c0,c1,c2;flat in vec3 id;" +
    "uniform float shade,grow,pulse,seen;uniform vec3 light,floorc,pal[27];uniform sampler2D art;layout(location=0) out vec4 col;layout(location=1) out vec4 geo;" +
    "void main(){if(shade>0.){col=vec4(floorc,1.);geo=vec4(.5,.5,0.,0.);return;}" +
    "vec3 n=normalize(vn);if(!gl_FrontFacing&&id.y<3.5)n=n;float d=dot(n,light);vec3 c=d>.42?c0:d>-.12?c1:c2;float soft=id.y>.5&&id.y<1.5?1.:0.;" +
    "if(id.y>3.5&&id.y<4.5){if(len>grow)discard;float e=fract(len*3.-pulse);c=pulse>0.&&e>.86?pal[1]:c;soft=1.;}" + /* cable */
    "if(id.y>1.5&&id.y<2.5){vec3 v=abs(normalize(q-.5));float h=min(min(length(v-vec3(0,0,1)),length(v-vec3(0,1,0))),min(length(v-vec3(1,0,0)),length(v-.577)));if(h<.24)c=pal[12];soft=1.;}" + /* ball */
    "if(id.y>2.5&&id.y<3.5&&seen>0.){vec4 s=texture(art,vec2(q.x,(1.-q.z)*.7273));if(abs(n.y)>.5&&q.y<.5)c=mix(c,s.rgb,s.a*seen);}" + /* folder */
    "if(id.y>4.5&&seen>0.){vec2 u=id.y>5.5?vec2((.5-q.y)*1.407+.5,(.041+q.z*.062-.055)/.048):vec2(n.y<0.?q.x:1.-q.x,q.z);bool on=id.y>5.5?n.x<-.5:abs(n.y)>.5;" +
    "if(on&&u.y>.02&&u.y<.98&&u.x>0.&&u.x<1.){vec4 s=texture(art,vec2(u.x,.7273+(1.-u.y)*.2727));c=mix(c,s.rgb,s.a*seen);}}" + /* number plates */
    "col=vec4(c,1.);geo=vec4(n.xy*.5+.5,id.x/255.,soft>0.?1.:.5);}";
  var QS = "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}";
  var ES = "#version 300 es\nprecision highp float;uniform sampler2D col,geo,dep;uniform vec2 px;uniform float wide;uniform vec3 ink,key;uniform vec2 nf;out vec4 o;" +
    "float z(vec2 u){float d=texture(dep,u).r*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x));}vec3 nn(vec4 g){vec2 a=g.xy*2.-1.;return vec3(a,0.);}" +
    "void main(){vec2 u=gl_FragCoord.xy*px;vec4 g=texture(geo,u);vec3 c=texture(col,u).rgb;float zc=z(u),e=0.,dark=dot(c,vec3(.3,.6,.1)),bg=g.w<.1?1.:0.;" +
    "for(int i=0;i<4;i++){vec2 d=(i==0?vec2(1,0):i==1?vec2(0,1):i==2?vec2(.7,.7):vec2(.7,-.7))*wide*px;vec4 a=texture(geo,u+d),b=texture(geo,u-d);" +
    "float h=0.;if(abs(a.z-g.z)>.002||abs(b.z-g.z)>.002)h=1.;else if(g.w>.1){float za=z(u+d),zb=z(u-d);if(abs(za+zb-2.*zc)>(g.w>.9?.016:.0045))h=1.;" +
    "else if(g.w<.9&&max(length(a.xy-g.xy),length(b.xy-g.xy))>.27)h=.8;}" +
    "e=max(e,h);dark=max(dark,max(dot(texture(col,u+d).rgb,vec3(.3,.6,.1)),dot(texture(col,u-d).rgb,vec3(.3,.6,.1))));}" +
    "o=vec4(mix(c,dark<.27?key:ink,e),1.);}";

  function program(v, f) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) { var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    var u = {}; p.at = function (n) { return n in u ? u[n] : u[n] = gl.getUniformLocation(p, n); }; return p;
  }
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }
  /* paper, then light, middle and shade of every material */
  var PAL = ["#ebf5f4 #ebf5f4 #ebf5f4", "#fbfffd #e2f2ea #b9ddcb", "#d3eade #b9ddcb #9ccdb4", "#a9d4bf #8dc3a8 #6fa98d", "#1d4a3d #0a3128 #04261f", "#3a6d5a #2b5a49 #1a4437", "#4ade80 #4ade80 #2fb765", "#1a7350 #115c3e #0b4730", "#ebf5f4 #ebf5f4 #ebf5f4"].join(" ").split(" ").map(rgb);
  var PAPER = rgb("#ebf5f4"), FLOOR = rgb("#cfe5dc");

  /* small matrices, column by column */
  function mul(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) for (var i = 0, s = 0; i < 4; i++) { s += a[i * 4 + r] * b[c * 4 + i]; o[c * 4 + r] = s; } return o; }
  function move(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); }
  function turnY(t) { var c = Math.cos(t), s = Math.sin(t); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }
  function turnZ(t) { var c = Math.cos(t), s = Math.sin(t); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  function size(s) { return new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]); }
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function part(t, a, b) { return ease((t - a) / (b - a)); }

  var data, meshes = [], vao = [], paint, lines, art, fb, tex = {}, W = 0, H = 0, ready = false;
  function load(buf) {
    var n = new DataView(buf).getUint32(0, true); data = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    var at = 4 + n, vb = gl.createBuffer(), ib = gl.createBuffer(), nb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, at, data.nv * 12), gl.STATIC_DRAW);
    var I = new Float32Array(data.inst.length * 21);
    data.inst.forEach(function (d, i) { var o = i * 21; I.set(d[7], o); I.set(d[6], o + 12); I.set([d[1], d[2], d[3], d[4], d[5], i % 253 + 2], o + 15); });
    gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, I, gl.STATIC_DRAW);
    for (var i = 0; i < data.inst.length;) {
      var m = data.inst[i][0], e = i; while (e < data.inst.length && data.inst[e][0] === m) e++;
      var h = data.mesh[m], v = gl.createVertexArray(), V = h[0] * 12, N = i * 84; gl.bindVertexArray(v);
      if (!vao.length) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, at + data.nv * 12, data.ni * 2), gl.STATIC_DRAW); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 12, V); gl.vertexAttribPointer(1, 1, gl.UNSIGNED_SHORT, true, 12, V + 6); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 12, V + 8);
      gl.bindBuffer(gl.ARRAY_BUFFER, nb);
      [[3, 4, 0], [4, 4, 16], [5, 4, 32], [6, 3, 48], [7, 4, 60], [8, 2, 76]].forEach(function (q) { gl.vertexAttribPointer(q[0], q[1], gl.FLOAT, false, 84, N + q[2]); gl.vertexAttribDivisor(q[0], 1); });
      for (var q = 0; q < 9; q++) gl.enableVertexAttribArray(q);
      vao.push(v); meshes.push({ n: h[1], at: h[2] * 2, lo: h[3], s: h[4], c: e - i }); i = e;
    }
    gl.bindVertexArray(null);
    paint = program(VS, FS); lines = program(QS, ES); fb = gl.createFramebuffer(); art = gl.createTexture(); artwork();
  }
  /* the folder's cover, and under it the number for the robot's plates */
  function artwork() {
    var c = document.createElement("canvas"), x = c.getContext("2d"), g = new Image(); c.width = 512; c.height = 704;
    function put() {
      x.clearRect(0, 0, 512, 704);
      if (g.width) { x.drawImage(g, 76, 60, 360, 262); }
      x.fillStyle = "#ebf5f4"; x.font = '400 132px "Protest Strike",sans-serif'; x.textAlign = "center"; x.fillText("38345", 256, 455); x.font = '400 158px "Protest Strike",sans-serif'; x.fillText("38345", 256, 666);
      gl.bindTexture(gl.TEXTURE_2D, art); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); wake();
    }
    put(); g.onload = put; g.src = "/assets/raccoon.svg"; document.fonts.load('400 40px "Protest Strike"').then(put);
  }
  function resize() {
    var r = canvas.getBoundingClientRect(), q = window.devicePixelRatio || 1,
      d = Math.max(q > 2 ? q : Math.min(q, 2), 1, Math.min(Math.max(2, q * 1.5), Math.sqrt(3.4e6 / (r.width * r.height || 1)))); /* finer than the screen, so the lines come out smooth */
    var w = Math.round(r.width * d), h = Math.round(r.height * d); if (!w || (w === W && h === H)) return !!w;
    W = canvas.width = w; H = canvas.height = h; canvas.unit = d;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    [["col", gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.COLOR_ATTACHMENT0], ["geo", gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.COLOR_ATTACHMENT1], ["dep", gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.DEPTH_ATTACHMENT]].forEach(function (t) {
      if (tex[t[0]]) gl.deleteTexture(tex[t[0]]);
      var x = tex[t[0]] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, t[1], w, h, 0, t[2], t[3], null);
      [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST); });
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE); });
      gl.framebufferTexture2D(gl.FRAMEBUFFER, t[4], gl.TEXTURE_2D, x, 0);
    });
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); return true;
  }

  /* ---------- what moves ---------- */
  var S = { step: 1, apart: 1, metal: 0, parts: 0, wires: 0, book: 0, show: 0, home: 1, spin: 0 }, SHOW = 7.8;
  var GOAL = { 1: [1, 0, 0, 0, 0], 2: [0, 1, 1, 1, 0], 3: [0, 1, 1, 1, 0], 4: [0, 1, 1, 1, 1] }, KEYS = ["apart", "metal", "parts", "wires", "book"], TIME = [1.1, 1.1, .5, 1.1, .7];
  function toward(v, g, d) { return v < g ? Math.min(g, v + d) : Math.max(g, v - d); }
  /* one lap: back up, drive onto the ball, swallow it, aim, shoot, then a step to each side, which is what mecanum wheels are for */
  var FLOOR_BALL = .32, R_BALL = .036, TOUCH = 2.42, FIRE = 4.45, PUSH = .13, AIM = 1.25;
  /* the shot, in the turret's own plane: [forward, up]. OUT is where the ball leaves the front roller, IN the middle of the raised cell */
  var OUT = [.119, .284], IN = [.402, .356], AIR = .45, FLY = [(IN[0] - OUT[0]) / AIR, 0, 2.89], LAND = FIRE + PUSH + AIR; FLY[1] = (IN[1] - OUT[1]) / AIR + FLY[2] * AIR / 2;
  var BEND = [OUT[0] - .03 * FLY[0] / FLY[1], .254];
  function mix(a, b, k) { return a + (b - a) * k; }
  function lap(t) {
    var x = -.03 * part(t, 0, 1.2) + .12 * part(t, 1.3, 3) - .09 * part(t, 6.4, 7.8);
    return { x: x * S.home, y: (.05 * part(t, 5.5, 6.4) - .05 * part(t, 6.7, 7.7)) * S.home, run: part(t, .3, 1.1) * (1 - part(t, 4.9, 6.2)), yaw: AIM * (part(t, 3.2, 4.25) - part(t, 5.3, 6.6)) * S.home };
  }
  /* the hive stands still on the floor, one beam with a cell at each end. A single ball isn't heavy enough to tip it, so it only dips */
  var HIVE = .47, PIVOT = .279, TILT = Math.PI / 6;
  function hive(t) {
    var k = (t ? part(t, .5, 1.1) * (1 - part(t, 6.6, 7.3)) : 0) * S.home, s = Math.max(0, t - LAND);
    return { k: k, dip: TILT - (s ? .27 * Math.exp(-3.4 * s) * Math.abs(Math.sin(8.5 * s)) : 0), at: mul(mul(move(.07 + Math.cos(AIM) * HIVE, Math.sin(AIM) * HIVE, 0), turnZ(AIM)), size(k)) };
  }
  /* the ball. It waits on the floor, goes in under the rollers and up into the gap in front of the flywheel, where it stays while the turret aims.
     Then it rolls round the front roller, flies one clean arc and drops into the raised cell. Its size never changes in sight */
  function ball(t, L, body, cell) {
    if (!S.wires || !S.show) return null;
    if (t < TOUCH) { var g = part(t, .4, .8) * S.home; return mul(move(FLOOR_BALL, 0, R_BALL * g), size(g)); }
    if (t < TOUCH + .3) {
      /* it stays on the floor and squeezes under the roller (axle 60 mm up, 30 mm radius) without cutting into it */
      var k = (t - TOUCH) / .3, x = mix(FLOOR_BALL - lap(TOUCH).x, .14, k), dx = Math.max(0, x - .195), r = Math.min(R_BALL, (dx * dx + .0027) / .18) * (1 - part(k, .75, 1));
      return mul(body, mul(mul(move(x, 0, r), size(r / R_BALL * S.home)), turnY(k * 2.5)));
    }
    if (t < 2.75 || t > 7.3) return null;
    if (t >= LAND) return mul(cell, mul(move(-.099, 0, .0335), size(1)));
    var up = part(t, 2.75, 3.1), s = t - FIRE, d = .0565, z = .254 - .035 * (1 - up), roll = 0, f = s - PUSH;
    if (f >= 0) { d = OUT[0] + FLY[0] * f; z = OUT[1] + FLY[1] * f - FLY[2] * f * f / 2; roll = 1.2 + f * 9; }
    else if (s > 0) {
      /* from standing still to flying speed, round the roller: the end of this curve points along the start of the arc */
      var u = s * s / PUSH / PUSH, v = 1 - u; d = v * v * d + 2 * u * v * BEND[0] + u * u * OUT[0]; z = v * v * z + 2 * u * v * BEND[1] + u * u * OUT[1]; roll = 1.2 * u;
    }
    return mul(mul(mul(body, move(-.02, 0, 0)), turnZ(L.yaw)), mul(mul(move(d, 0, z), size(up * S.home)), turnY(-roll)));
  }
  function advance(dt) {
    var g = GOAL[S.step], busy = false;
    KEYS.forEach(function (k, i) { if (g[i] > S[k] && (k === "metal" ? S.apart > .45 : k === "parts" ? S.metal < .8 : k === "wires" ? S.metal < 1 : k === "book" ? S.show < SHOW - .7 : S.wires > 0) && !calm) { busy = true; return; } var v = toward(S[k], g[i], calm ? 1 : dt / (k === "wires" && !g[i] ? .4 : TIME[i])); if (v !== S[k]) { S[k] = v; busy = true; } });
    /* scrolled back up in the middle of the lap: drive home first */
    if (S.home < 1 || (S.step < 3 && S.show > 0 && S.show < SHOW)) { S.home = Math.max(0, S.home - dt / .5); if (!S.home) { S.show = 0; S.home = 1; } return true; }
    if (S.step >= 3 && !calm) { if (S.wires === 1 && S.show < SHOW && (S.step === 4 || S.show || !S.book)) {
      /* someone who scrolls straight to the last step doesn't wait for the lap; one already under way finishes quickly */
      S.show = S.step === 4 && !S.show ? SHOW : Math.min(SHOW, S.show + dt * (S.step === 4 ? 3 : 1)); busy = true;
    } }
    else if (S.step < 3 && S.show) { S.show = 0; busy = true; }
    var run = S.show && S.show < SHOW ? lap(S.show).run : 0; S.spin += run * dt * 9; return busy;
  }
  var view = { az: -.93, el: .36, by: 0, vel: 0 };
  function scene() {
    var L = lap(S.show), R = [], P = data.rig, body = move(L.x, L.y, 0), h = hive(S.show), cell = mul(mul(h.at, move(0, 0, PIVOT)), turnY(h.dip));
    function at(i) { return move(P[i][0], P[i][1], P[i][2]); }
    function from(i, j) { return move(P[i][0] - P[j][0], P[i][1] - P[j][1], P[i][2] - P[j][2]); }
    R[0] = body; R[1] = mul(body, at(1)); R[2] = mul(mul(body, at(2)), turnZ(L.yaw)); R[3] = mul(R[2], from(3, 2));
    R[4] = mul(mul(R[3], from(4, 3)), turnY(S.spin * 1.6)); R[5] = mul(mul(body, at(5)), turnY(S.spin)); R[6] = mul(mul(body, at(6)), turnY(S.spin));
    /* front left, front right, rear left, rear right: going sideways, neighbours turn against each other */
    for (var i = 7; i < 11; i++) R[i] = mul(mul(body, at(i)), turnY((L.x + (i === 7 || i === 10 ? -1 : 1) * L.y) / WHEEL));
    R[BALL] = ball(S.show, L, body, cell) || size(0); R[13] = h.at; R[14] = cell;
    var k = ease(S.book); R[FOLDER] = mul(mul(move(.262, -.062, .16 * (1 - k)), turnZ(.62)), size(.8 * k));
    return { R: R, a: (L.x - L.y) / WHEEL, b: (L.x + L.y) / WHEEL };
  }
  function camera() {
    var az = view.az + view.by, el = view.el, f = [Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)], a = W / H, fov = .3, ap = ease(S.apart), bk = ease(S.book), away = 1 - Math.pow((1 + Math.cos(view.by)) / 2, 3), /* seen from elsewhere, the arm and its shadow need more room */
      play = part(S.show, 0, .8) * (1 - part(S.show, 6.6, 7.7)) * S.home, open = 1 + .3 * ap + .13 * away * (1 - ap) + bk * (.085 + .04 * away + .17 * Math.abs(Math.sin(view.by))) + play * (mix(.42, .24, part(a, 1.1, 1.5)) + .34 * (1 - Math.pow((1 + Math.cos(view.by)) / 2, 8)));
    var dist = Math.max(.276, .325 / a) * open / Math.tan(fov / 2) , s = -.012 + .012 * ap + .03 * bk, L = lap(S.show), c = [-Math.sin(az) * s + mix(L.x * .6, .054, play) + play * .37 * HIVE * Math.cos(AIM), Math.cos(az) * s + L.y * .6 + play * .37 * HIVE * Math.sin(AIM), .168 + .03 * ap + .012 * play], n = dist - .7, fr = dist + .8;
    var r = [-Math.sin(az), Math.cos(az), 0], u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
    var e = [c[0] + f[0] * dist, c[1] + f[1] * dist, c[2] + f[2] * dist]; function d(p) { return -(p[0] * e[0] + p[1] * e[1] + p[2] * e[2]); }
    var V = new Float32Array([r[0], u[0], f[0], 0, r[1], u[1], f[1], 0, r[2], u[2], f[2], 0, d(r), d(u), d(f), 1]), t = 1 / Math.tan(fov / 2);
    var Q = new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (n + fr) / (n - fr), -1, 0, 0, 2 * n * fr / (n - fr), 0]);
    var l = [.35 * f[0] - .45 * r[0] + .82 * u[0], .35 * f[1] - .45 * r[1] + .82 * u[1], .35 * f[2] - .45 * r[2] + .82 * u[2]];
    return { m: mul(Q, V), n: n, f: fr, l: l };
  }
  function draw() {
    if (!resize()) return;
    var s = scene(), c = camera(), p = paint, R = new Float32Array(RIGS * 16); s.R.forEach(function (m, i) { R.set(m, i * 16); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST);
    gl.clearBufferfv(gl.COLOR, 0, PAPER.concat(1)); gl.clearBufferfv(gl.COLOR, 1, [.5, .5, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
    gl.useProgram(p); gl.uniformMatrix4fv(p.at("rig[0]"), false, R); gl.uniformMatrix4fv(p.at("cam"), false, c.m); gl.uniform3fv(p.at("pal[0]"), [].concat.apply([], PAL));
    gl.uniform1f(p.at("ex"), ease(S.apart)); gl.uniform1f(p.at("metal"), S.metal); gl.uniform1f(p.at("parts"), S.parts); gl.uniform1f(p.at("grow"), S.wires ? S.wires : -1); gl.uniform1f(p.at("pulse"), S.show && S.show < SHOW ? S.show * 1.5 : 0); gl.uniform1f(p.at("seen"), S.book);
    gl.uniform3f(p.at("turn"), s.a, S.spin * 1.3, s.b); gl.uniform3fv(p.at("light"), c.l);
    var m = ease(S.metal); gl.uniform3fv(p.at("floorc"), PAPER.map(function (v, i) { return v + (FLOOR[i] - v) * m; }));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, art); gl.uniform1i(p.at("art"), 0);
    for (var k = m > 0 ? 1 : 0; k >= 0; k--) { gl.uniform1f(p.at("shade"), k); meshes.forEach(function (h, i) { gl.bindVertexArray(vao[i]); gl.uniform3fv(p.at("lo"), h.lo); gl.uniform3fv(p.at("size"), h.s); gl.drawElementsInstanced(gl.TRIANGLES, h.n, gl.UNSIGNED_SHORT, h.at, h.c); }); }
    gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.useProgram(lines);
    ["col", "geo", "dep"].forEach(function (n, i) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.uniform1i(lines.at(n), i); });
    gl.uniform2f(lines.at("px"), 1 / W, 1 / H); gl.uniform1f(lines.at("wide"), Math.max(1, canvas.unit * Math.min(.62, W / canvas.unit / 1100))); gl.uniform3fv(lines.at("ink"), rgb("#04261f")); gl.uniform3fv(lines.at("key"), rgb("#7fb79d")); gl.uniform2f(lines.at("nf"), c.n, c.f);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  var frame = 0, last = 0, seen = false;
  function tick(t) { frame = 0; if (!seen || !ready) return; var busy = advance(Math.min(.05, last ? (t - last) / 1000 : 0)); if (!last) busy = true; last = t; draw(); if (busy) frame = requestAnimationFrame(tick); else last = 0; }
  canvas.addEventListener("webglcontextlost", function () { ready = false; canvas.remove(); box.classList.remove("live", "held"); box.classList.add("flat"); });
  function wake() { if (!frame && seen && ready) { last = 0; frame = requestAnimationFrame(tick); } }

  /* drag it, or use the arrow keys, to see the other sides */
  var from = null, SIDE = Math.PI;
  function turnTo(v) { view.by = v; var d = Math.round(-v * 180 / SIDE); canvas.setAttribute("aria-valuenow", ((d % 360) + 360) % 360); wake(); }
  canvas.addEventListener("pointerdown", function (e) { if (e.button) return; from = [e.clientX, view.by]; canvas.setPointerCapture(e.pointerId); box.classList.add("held"); });
  canvas.addEventListener("pointermove", function (e) { if (from) turnTo(from[1] - (e.clientX - from[0]) / canvas.clientWidth * 4.4); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (n) { canvas.addEventListener(n, function () { from = null; box.classList.remove("held"); }); });
  canvas.addEventListener("keydown", function (e) { var d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); turnTo(view.by + d * .2); } });

  function name() { canvas.setAttribute("aria-label", document.documentElement.lang === "ro" ? "Robot 3D. Trage de el sau folosește săgețile ca să-l întorci." : "3D robot. Drag it or use the arrow keys to turn it."); }
  name(); new MutationObserver(name).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  var api = { step: function (n) { S.step = +n; wake(); }, state: S, view: view, wake: wake, draw: draw, canvas: canvas };
  fetch("/assets/robot.bin").then(function (r) { if (!r.ok) throw 0; return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); }).then(function (b) {
    load(b); box.insertBefore(canvas, box.firstChild); box.classList.add("live"); ready = true;
    new IntersectionObserver(function (e) { seen = e[0].isIntersecting; wake(); }).observe(canvas); new ResizeObserver(wake).observe(canvas);
  }).catch(function (e) { api.error = e; canvas.remove(); box.classList.add("flat"); });
  return api;
};
