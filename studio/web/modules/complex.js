'use strict';
/* 개념 모듈: 13장 복소수와 복소함수. 주제: 복소수의 연산(13.1), 극형식과 거듭제곱근(13.2), 복소함수와 사상(13.3, 13.5–13.7), 해석함수와 Cauchy–Riemann 방정식(13.4).
   계산은 complex.js(복소수, 복소 수식, x·y 다항식)를 씁니다. 그림은 가로·세로 눈금이 같은 복소평면입니다. */

/* ── 복소평면 그리기 도구 ─────────────────────────── */
/** 가로·세로 눈금이 같은 평면 축을 그립니다. center, half: 보여 줄 중심과 반폭. */
function planeAxes(ctx, b, C, center, half, labels = ['Re', 'Im'], zoomable = true) {
  // Ctrl+휠 확대·끌어서 이동: 가로 범위(S.zoom.xr)에 맞춰 가로·세로를 같은 비율로 확대합니다.
  if (zoomable && S.zoom?.panel === S.drawingKey && S.zoom.xr) { const zx = S.zoom.xr; center = [(zx[0] + zx[1]) / 2, center[1]]; half = (zx[1] - zx[0]) / 2 * Math.min(b.w, b.h) / b.w; }
  const sc = Math.min(b.w, b.h) / (2 * half), xr = [center[0] - b.w / (2 * sc), center[0] + b.w / (2 * sc)], yr = [center[1] - b.h / (2 * sc), center[1] + b.h / (2 * sc)];
  const M = axes(ctx, b, xr, yr, C, {});
  ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(b.l, M.Y(0)); ctx.lineTo(b.l + b.w, M.Y(0)); ctx.moveTo(M.X(0), b.t); ctx.lineTo(M.X(0), b.t + b.h); ctx.stroke();
  panelText(ctx, labels[0], b.l + b.w - 6, Math.min(b.t + b.h - 20, Math.max(b.t + 2, M.Y(0) + 4)), C, 'right');
  panelText(ctx, labels[1], Math.min(b.l + b.w - 24, Math.max(b.l + 4, M.X(0) + 6)), b.t + 2, C, 'left');
  return { M, xr, yr };
}
/** a에서 b로 화살표(복소수 벡터)를 그리고 끝에 이름을 씁니다. */
function cArrow(ctx, M, C, a, z, color, label = '', width = 2.5, dash = null) {
  const x0 = M.X(a[0]), y0 = M.Y(a[1]), x1 = M.X(z[0]), y1 = M.Y(z[1]), ang = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), hd = Math.min(12, L * .35);
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(ang) * hd * .6, y1 - Math.sin(ang) * hd * .6); ctx.stroke(); ctx.setLineDash([]);
  if (L > 2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - hd * Math.cos(ang - .4), y1 - hd * Math.sin(ang - .4)); ctx.lineTo(x1 - hd * Math.cos(ang + .4), y1 - hd * Math.sin(ang + .4)); ctx.closePath(); ctx.fill(); }
  if (label) { ctx.font = `bold ${C.fs}px ${C.font}`; ctx.textAlign = Math.cos(ang) >= 0 ? 'left' : 'right'; ctx.textBaseline = 'middle'; ctx.fillText(label, x1 + (Math.cos(ang) >= 0 ? 8 : -8), y1 + (Math.sin(ang) > 0 ? 10 : -10)); }
  ctx.restore();
}
/** 원점 중심 반지름 r의 원(또는 호)입니다. */
function cCircle(ctx, M, r, color, dash = [5, 5], a0 = 0, a1 = 2 * PI, width = 1.5) {
  const R = Math.abs(M.X(r) - M.X(0));
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.arc(M.X(0), M.Y(0), R, -a0, -a1, a1 > a0); ctx.stroke(); ctx.restore();
}
/** 점들을 잇되 화면에서 크게 뛰는 곳(극·가지 자름)에서는 끊습니다. */
function cPath(ctx, M, pts, color, width, b) {
  ctx.save(); ctx.beginPath(); ctx.rect(b.l, b.t, b.w, b.h); ctx.clip();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.beginPath();
  const jump = .35 * Math.min(b.w, b.h); let prev = null;
  for (const p of pts) {
    if (!isFinite(p[0]) || !isFinite(p[1])) { prev = null; continue; }
    const X = Math.max(-1e4, Math.min(1e4, M.X(p[0]))), Y = Math.max(-1e4, Math.min(1e4, M.Y(p[1])));
    if (prev && Math.hypot(X - prev[0], Y - prev[1]) < jump) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
    prev = [X, Y];
  }
  ctx.stroke(); ctx.restore();
}
const hsl2rgb = (h, s, l) => { const k = n => (n + h * 12) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return [f(0), f(8), f(4)].map(v => Math.round(v * 255)); };
const constProbe = list => () => list.filter(([, v]) => isFinite(v));
/** 마우스 위치의 z(와 f(z)) 값 줄입니다. */
const planeProbe = F => (x, y) => { const z = [x, y], out = [`z = ${cText(z, 3)}`, `|z| = ${fmt(cabs(z), 3)}, arg z = ${fmt(carg(z), 3)}`];
  if (F) { const v = F.fn(z); out.push(isFinite(v[0]) && isFinite(v[1]) ? `f(z) = ${cText(v, 3)}` : 'f(z): 정의되지 않음', ...(isFinite(v[0]) ? [`u = ${fmt(v[0], 3)}, v = ${fmt(v[1], 3)}`] : [])); }
  return out; };

/* ── 13.1 복소수의 연산 ─────────────────────────── */
defineConcept({
  id: 'carith', ch: '13장', title: '복소수와 복소평면',
  markup: String.raw`복소수 $z = x + iy$ ($i^2 = -1$)는 **복소평면**의 점 $(x, y)$ 또는 원점에서 그 점까지의 화살표로 나타냅니다. $x = \mathrm{Re}\,z$를 실수부, $y = \mathrm{Im}\,z$를 허수부라 합니다.

$$z_1 + z_2 = (x_1 + x_2) + i(y_1 + y_2),\qquad z_1z_2 = (x_1x_2 - y_1y_2) + i(x_1y_2 + x_2y_1)$$

$$\frac{z_1}{z_2} = \frac{z_1\bar{z}_2}{z_2\bar{z}_2} = \frac{x_1x_2 + y_1y_2}{x_2^2 + y_2^2} + i\,\frac{x_2y_1 - x_1y_2}{x_2^2 + y_2^2}$$

> 덧셈은 화살표의 평행사변형 합입니다. 곱셈은 길이를 곱하고 각을 더하는 것(회전과 확대)이며, 이것은 극형식에서 분명해집니다. 켤레 $\bar{z} = x - iy$는 실수축에 대한 대칭입니다.`,
  compute(cfg, R) {
    const z1 = cConst(cfg.z1, '복소수 z₁'), z2 = cConst(cfg.z2, '복소수 z₂');
    if (!cabs(z2)) throw new Error('복소수 z₂: 0이면 나눌 수 없습니다.');
    const all = [z1, z2, cadd(z1, z2), csub(z1, z2), cmul(z1, z2), cdiv(z1, z2)];
    R.carith = { z1, z2, sum: all[2], diff: all[3], prod: all[4], quot: all[5], half: Math.max(1, ...all.map(cabs)) * 1.18 };
  },
  panels: {
    cpoint(ctx, w, h, C, cfg, R) {
      const A = R.carith, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], Math.max(cabs(A.z1), cabs(A.z2), 1) * 1.3);
      cArrow(ctx, M, C, [0, 0], cconj(A.z1), C.muted, 'z̄₁', 1.5, [5, 4]);
      cArrow(ctx, M, C, [0, 0], A.z1, C.hot, 'z₁'); cArrow(ctx, M, C, [0, 0], A.z2, C.blue, 'z₂');
      for (const z of [A.z1, A.z2]) dot(ctx, M.X(z[0]), M.Y(z[1]), C.ink, C, 3);
      return { title: `복소평면: z₁ = ${cText(A.z1)}, z₂ = ${cText(A.z2)} (점선: 켤레 z̄₁)`, frame: { b, xr, yr }, probeXY: planeProbe(typeof Q !== 'undefined' ? Q.F : null),
        legend: [['--hot', 'z₁'], ['--blue', 'z₂'], ['--muted', 'z̄₁', true]], probe: constProbe([['|z₁|', cabs(A.z1)], ['|z₂|', cabs(A.z2)]]) };
    },
    csum(ctx, w, h, C, cfg, R) {
      const A = R.carith, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], Math.max(cabs(A.sum), cabs(A.diff), cabs(A.z1), cabs(A.z2), 1) * 1.25);
      cArrow(ctx, M, C, A.z1, A.sum, C.blue, '', 1.5, [5, 4]); cArrow(ctx, M, C, A.z2, A.sum, C.hot, '', 1.5, [5, 4]);
      cArrow(ctx, M, C, [0, 0], A.z1, C.hot, 'z₁'); cArrow(ctx, M, C, [0, 0], A.z2, C.blue, 'z₂');
      cArrow(ctx, M, C, [0, 0], A.sum, C.green, 'z₁ + z₂', 3); cArrow(ctx, M, C, [0, 0], A.diff, C.muted, 'z₁ − z₂', 2, [3, 3]);
      return { title: `합과 차: z₁ + z₂ = ${cText(A.sum)}, z₁ − z₂ = ${cText(A.diff)} (평행사변형)`, frame: { b, xr, yr }, probeXY: planeProbe(typeof Q !== 'undefined' ? Q.F : null),
        legend: [['--green', 'z₁ + z₂'], ['--muted', 'z₁ − z₂', true], ['--hot', 'z₁'], ['--blue', 'z₂']], probe: constProbe([['Re(z₁+z₂)', A.sum[0]], ['Im(z₁+z₂)', A.sum[1]]]) };
    },
    cprod(ctx, w, h, C, cfg, R) {
      const A = R.carith, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], Math.max(cabs(A.prod), cabs(A.quot), cabs(A.z1), cabs(A.z2), 1) * 1.25);
      const t1 = carg(A.z1), t2 = carg(A.z2), rr = Math.max(cabs(A.prod), 1) * .22;
      cCircle(ctx, M, rr, C.hot, null, 0, t1, 2); cCircle(ctx, M, rr * 1.3, C.blue, null, 0, t2, 2); cCircle(ctx, M, rr * 1.6, C.green, null, 0, carg(A.prod), 2);
      cArrow(ctx, M, C, [0, 0], A.z1, C.hot, 'z₁'); cArrow(ctx, M, C, [0, 0], A.z2, C.blue, 'z₂');
      cArrow(ctx, M, C, [0, 0], A.prod, C.green, 'z₁z₂', 3); cArrow(ctx, M, C, [0, 0], A.quot, C.muted, 'z₁/z₂', 2, [3, 3]);
      return { title: `곱과 몫: |z₁z₂| = |z₁||z₂| = ${fmt(cabs(A.prod), 3)}, arg(z₁z₂) = arg z₁ + arg z₂ (호: 각)`, frame: { b, xr, yr }, probeXY: planeProbe(typeof Q !== 'undefined' ? Q.F : null),
        legend: [['--green', 'z₁z₂'], ['--muted', 'z₁/z₂', true], ['--hot', 'z₁'], ['--blue', 'z₂']], probe: constProbe([['Re(z₁z₂)', A.prod[0]], ['Im(z₁z₂)', A.prod[1]]]) };
    },
  },
  summary(cfg, R) {
    const A = R.carith;
    return [['복소수의 연산', `${m(`z₁ + z₂ = ${cText(A.sum)}`)}, ${m(`z₁z₂ = ${cText(A.prod)}`)}, ${m(`z₁/z₂ = ${cText(A.quot)}`)}. 곱하면 길이는 곱해지고(${fmt(cabs(A.z1), 3)} × ${fmt(cabs(A.z2), 3)} = ${fmt(cabs(A.prod), 3)}) 각은 더해집니다.`]];
  },
  items: {
    carith: { label: '복소수의 연산', auto: true,
      problem: (cfg, R) => { const A = R.carith; return `$z_1 = ${cExactTex(A.z1)}$, $z_2 = ${cExactTex(A.z2)}$일 때 $z_1 + z_2$, $z_1 - z_2$, $z_1z_2$, $z_1/z_2$, $\\bar{z}_1$를 구하고, 복소평면에 나타내시오.`; },
      solution(cfg, R) {
        const A = R.carith, [x2, y2] = A.z2, d = x2 * x2 + y2 * y2;
        return [`$z_1 + z_2 = ${cExactTex(A.sum)}$, $z_1 - z_2 = ${cExactTex(A.diff)}$입니다(실수부끼리, 허수부끼리 더하고 뺍니다).`,
          `$$z_1z_2 = (x_1x_2 - y_1y_2) + i(x_1y_2 + x_2y_1) = ${cExactTex(A.prod)}$$`,
          `분모의 켤레 $\\bar{z}_2 = ${cExactTex(cconj(A.z2))}$를 분자·분모에 곱하면 분모가 $|z_2|^2 = ${numTex(d)}$이 되어 $\\frac{z_1}{z_2} = ${cExactTex(A.quot)}$입니다.`,
          `$\\bar{z}_1 = ${cExactTex(cconj(A.z1))}$(실수축에 대한 대칭)이고, $|z_1z_2| = |z_1||z_2| = ${rootTex(cabs(A.z1))}\\cdot ${rootTex(cabs(A.z2))}$입니다.`];
      } },
  },
});
defineTopic({
  id: 'complexArith', eq: 'complex', domain: 'carith',
  role: () => '복소수 z₁, z₂ (예: 3+4i)',
  name: () => ['13장', '복소수의 연산과 복소평면'],
  uses: () => ['carith'], params: () => ({}),
  fields: () => [{ k: 'z1', type: 'text', label: '복소수 z₁', hint: '3+4i, -2i, 1.5처럼 씁니다.', presets: Z_PRESETS, preview: 'cnum' }, { k: 'z2', type: 'text', label: '복소수 z₂', presets: Z_PRESETS, preview: 'cnum' }],
  stages: () => [
    { id: 'plane', title: '복소평면', panel: 'cpoint', md: String.raw`$z = x + iy$를 점 $(x, y)$(또는 화살표)로 나타냅니다. $|z| = \sqrt{x^2 + y^2}$은 원점까지의 거리, $\bar{z} = x - iy$는 실수축 대칭입니다.` },
    { id: 'sum', title: '합과 차', panel: 'csum', md: String.raw`$z_1 \pm z_2 = (x_1 \pm x_2) + i(y_1 \pm y_2)$: 화살표의 평행사변형 합과 차입니다.` },
    { id: 'prod', title: '곱과 몫', panel: 'cprod', md: String.raw`$z_1z_2 = (x_1x_2 - y_1y_2) + i(x_1y_2 + x_2y_1)$, $\frac{z_1}{z_2} = \frac{z_1\bar{z}_2}{|z_2|^2}$. 길이는 곱하고(나누고) 각은 더합니다(뺍니다).` },
  ],
});

/* ── 13.2 극형식, 거듭제곱, 거듭제곱근 ─────────────── */
defineConcept({
  id: 'croot', ch: '13장', title: '극형식, 거듭제곱과 거듭제곱근',
  markup: String.raw`$x = r\cos\theta$, $y = r\sin\theta$로 놓으면 **극형식** $z = r(\cos\theta + i\sin\theta)$를 얻습니다. $r = |z|$는 절댓값, $\theta = \arg z$는 편각이며 $2\pi$의 정수배만큼 다른 값이 모두 편각입니다($-\pi < \theta \le \pi$인 값이 주값 $\mathrm{Arg}\,z$).

$$z_1z_2 = r_1r_2[\cos(\theta_1 + \theta_2) + i\sin(\theta_1 + \theta_2)],\qquad z^n = r^n(\cos n\theta + i\sin n\theta)\ \ (\text{De Moivre})$$

$w^n = z$의 해, 즉 $z$의 $n$제곱근은 $n$개입니다.

$$z^{1/n} = r^{1/n}\left(\cos\frac{\theta + 2k\pi}{n} + i\sin\frac{\theta + 2k\pi}{n}\right),\quad k = 0, 1, \ldots, n-1$$

> $n$제곱근들은 반지름 $r^{1/n}$인 원 위에 같은 간격으로 놓인 정$n$각형의 꼭짓점입니다.`,
  compute(cfg, R) {
    const z = cConst(cfg.zr, '복소수 z'), n = Math.max(2, Math.min(12, Math.round(Number(cfg.nRoot) || 2)));
    if (!cabs(z)) throw new Error('복소수 z: 0이 아닌 수를 쓰십시오.');
    const r = cabs(z), t = carg(z), roots = Array.from({ length: n }, (_, k) => { const a = (t + 2 * k * PI) / n, s = r ** (1 / n); return [s * Math.cos(a), s * Math.sin(a)]; });
    const powers = Array.from({ length: n + 1 }, (_, k) => cpow(z, [k, 0]));
    R.croot = { z, n, r, t, roots, powers };
  },
  panels: {
    cpolar(ctx, w, h, C, cfg, R) {
      const Q = R.croot, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], Q.r * 1.3);
      cCircle(ctx, M, Q.r, C.muted); cCircle(ctx, M, Q.r * .3, C.green, null, 0, Q.t, 2.5);
      ctx.save(); ctx.strokeStyle = C.muted; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(M.X(Q.z[0]), M.Y(Q.z[1])); ctx.lineTo(M.X(Q.z[0]), M.Y(0)); ctx.stroke(); ctx.restore();
      cArrow(ctx, M, C, [0, 0], Q.z, C.hot, `z (r = ${fmt(Q.r, 3)})`);
      panelText(ctx, `θ = ${fmt(Q.t, 3)}`, M.X(Q.r * .32 * Math.cos(Q.t / 2)) + 4, M.Y(Q.r * .32 * Math.sin(Q.t / 2)) - 8, C);
      return { title: `극형식: z = ${cText(Q.z)} = ${fmt(Q.r, 3)}(cos ${fmt(Q.t, 3)} + i sin ${fmt(Q.t, 3)})`, frame: { b, xr, yr }, probeXY: planeProbe(typeof Q !== 'undefined' ? Q.F : null),
        legend: [['--hot', 'z'], ['--green', 'θ = Arg z'], ['--muted', '|z| = r 인 원', true]], probe: constProbe([['r', Q.r], ['θ', Q.t]]) };
    },
    cpower(ctx, w, h, C, cfg, R) {
      const Q = R.croot, b = box(w, h, C), top = Math.max(...Q.powers.map(cabs)), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], top * 1.25);
      cPath(ctx, M, Q.powers, C.muted, 1.5, b);
      Q.powers.forEach((p, k) => { if (k) { dot(ctx, M.X(p[0]), M.Y(p[1]), k === 1 ? C.hot : k === Q.n ? C.green : C.blue, C, 4); panelText(ctx, k === 1 ? 'z' : `z${'⁰¹²³⁴⁵⁶⁷⁸⁹'[k] ?? '^' + k}`, M.X(p[0]) + 6, M.Y(p[1]) - 18, C); } });
      cArrow(ctx, M, C, [0, 0], Q.powers[Q.n], C.green, '', 2.5);
      return { title: `거듭제곱 z, z², …, zⁿ (n = ${Q.n}): 길이 rᵏ, 각 kθ (De Moivre)`, frame: { b, xr, yr }, probeXY: planeProbe(typeof Q !== 'undefined' ? Q.F : null),
        legend: [['--hot', 'z'], ['--blue', 'zᵏ'], ['--green', `z${Q.n}`]], probe: constProbe([[`|z^${Q.n}|`, cabs(Q.powers[Q.n])], [`arg`, carg(Q.powers[Q.n])]]) };
    },
    croots(ctx, w, h, C, cfg, R) {
      const Q = R.croot, s = Q.r ** (1 / Q.n), b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], Math.max(s, Q.r) * 1.25);
      cCircle(ctx, M, s, C.muted);
      cPath(ctx, M, [...Q.roots, Q.roots[0]], C.blue, 2, b);
      Q.roots.forEach((p, k) => { dot(ctx, M.X(p[0]), M.Y(p[1]), k ? C.blue : C.green, C, 5); panelText(ctx, `w${'₀₁₂₃₄₅₆₇₈₉'[k] ?? k}`, M.X(p[0]) + 7, M.Y(p[1]) - 18, C); });
      cArrow(ctx, M, C, [0, 0], Q.z, C.hot, 'z', 1.8, [5, 4]);
      return { title: `${Q.n}제곱근: 반지름 ${fmt(s, 3)}인 원 위의 정${Q.n}각형 (w₀ = 주값)`, frame: { b, xr, yr }, probeXY: planeProbe(typeof Q !== 'undefined' ? Q.F : null),
        legend: [['--green', 'w₀'], ['--blue', 'w₁, …'], ['--hot', 'z', true]], probe: constProbe(Q.roots.slice(0, 4).map((p, k) => [`Re w${k}`, p[0]])) };
    },
  },
  summary(cfg, R) {
    const Q = R.croot;
    return [['극형식과 거듭제곱근', `${m(`z = ${cText(Q.z)}`)}의 ${m(`r = ${fmt(Q.r, 4)}`)}, ${m(`Arg z = ${fmt(Q.t, 4)}`)}. ${Q.n}제곱근 ${Q.n}개는 반지름 ${m(fmt(Q.r ** (1 / Q.n), 4))}인 원 위에 ${m(`2π/${Q.n}`)} 간격으로 놓입니다.`]];
  },
  items: {
    croot: { label: '극형식과 거듭제곱근', auto: true,
      problem: (cfg, R) => { const Q = R.croot; return `$z = ${cExactTex(Q.z)}$를 극형식으로 나타내고, $z^{${Q.n}}$과 $z$의 ${Q.n}제곱근을 모두 구하시오.`; },
      solution(cfg, R) {
        const Q = R.croot, rt = rootTex(Q.r), tt = angleTex(Q.t), zn = Q.powers[Q.n];
        return [`$r = |z| = ${rt}$, $\\theta = \\mathrm{Arg}\\,z = ${tt}$이므로 $z = ${rt}\\left(\\cos ${tt} + i\\sin ${tt}\\right)$입니다.`,
          `De Moivre 공식으로 $z^{${Q.n}} = r^{${Q.n}}(\\cos ${Q.n}\\theta + i\\sin ${Q.n}\\theta) = ${cExactTex(zn)}$입니다.`,
          `$${Q.n}$제곱근은 $r^{1/${Q.n}}\\left(\\cos\\frac{\\theta + 2k\\pi}{${Q.n}} + i\\sin\\frac{\\theta + 2k\\pi}{${Q.n}}\\right)$, $k = 0, \\ldots, ${Q.n - 1}$입니다.`,
          `$$${Q.roots.map((p, k) => `w_{${k}} \\approx ${cText(p, 4, true)}`).join(',\\quad ')}$$`,
          `이 점들은 반지름 $${fmt(Q.r ** (1 / Q.n), 4)}$인 원 위의 정${Q.n}각형 꼭짓점입니다.`];
      } },
  },
});
defineTopic({
  id: 'complexRoots', eq: 'complex', domain: 'croot',
  role: () => '복소수 z (예: 1+i)',
  name: () => ['13장', '극형식, 거듭제곱과 거듭제곱근'],
  uses: () => ['croot'], params: () => ({}),
  fields: () => [{ k: 'zr', type: 'text', label: '복소수 z', hint: '1+i, -8, 16i처럼 씁니다.', presets: Z_PRESETS, preview: 'cnum' }, { k: 'nRoot', type: 'range', label: '차수 n', min: 2, max: 12 }],
  stages: () => [
    { id: 'polar', title: '극형식', panel: 'cpolar', md: String.raw`$z = r(\cos\theta + i\sin\theta)$, $r = |z|$, $\theta = \arg z$ ($-\pi < \mathrm{Arg}\,z \le \pi$)` },
    { id: 'power', title: '거듭제곱', panel: 'cpower', md: String.raw`$z^n = r^n(\cos n\theta + i\sin n\theta)$ (De Moivre): 거듭할 때마다 길이는 $r$배, 각은 $\theta$만큼 돕니다.` },
    { id: 'roots', title: '거듭제곱근', panel: 'croots', md: String.raw`$w^n = z$의 해 $n$개: $w_k = r^{1/n}\left(\cos\frac{\theta + 2k\pi}{n} + i\sin\frac{\theta + 2k\pi}{n}\right)$, $k = 0, \ldots, n-1$` },
  ],
});

/* ── 복소함수 공통: f(z)를 읽고 영역을 정함 ─────────── */
function cFunction(cfg) {
  let c;
  try { c = compileC(cfg.fz); } catch (e) { throw new Error(`복소함수 f(z): ${e.message}`); }
  const R0 = positive(cfg, 'cR', '보는 범위 R', 1);
  if (!(R0 > 0)) throw new Error('보는 범위 R: 양수여야 합니다.');
  return { ...c, src: String(cfg.fz).trim(), R: R0 };
}
/** 잘 알려진 함수의 u, v와 도함수(교재 13.5–13.7). 식을 공백 없이 비교합니다. */
const KNOWN_FUNCS = {
  'exp(z)': { u: 'e^x\\cos y', v: 'e^x\\sin y', d: 'e^z', anti: 'e^z', note: '주기 $2\\pi i$: 가로줄 $y = c$는 반직선으로, 세로줄 $x = c$는 원으로 옮겨집니다.' },
  'e^z': { u: 'e^x\\cos y', v: 'e^x\\sin y', d: 'e^z', anti: 'e^z', note: '주기 $2\\pi i$: 가로줄 $y = c$는 반직선으로, 세로줄 $x = c$는 원으로 옮겨집니다.' },
  'sin(z)': { u: '\\sin x\\cosh y', v: '\\cos x\\sinh y', d: '\\cos z', anti: '-\\cos z', note: '실수축에서는 실수 사인이지만 허수 방향으로는 $\\cosh y$로 커지므로 유계가 아닙니다.' },
  'cos(z)': { u: '\\cos x\\cosh y', v: '-\\sin x\\sinh y', d: '-\\sin z', anti: '\\sin z', note: '실수축에서는 실수 코사인이지만 허수 방향으로는 유계가 아닙니다.' },
  'sinh(z)': { u: '\\sinh x\\cos y', v: '\\cosh x\\sin y', d: '\\cosh z', anti: '\\cosh z', note: '$\\sinh z = -i\\sin(iz)$입니다.' },
  'cosh(z)': { u: '\\cosh x\\cos y', v: '\\sinh x\\sin y', d: '\\sinh z', anti: '\\sinh z', note: '$\\cosh z = \\cos(iz)$입니다.' },
  '1/z': { u: '\\frac{x}{x^2 + y^2}', v: '-\\frac{y}{x^2 + y^2}', d: '-\\frac{1}{z^2}', anti: '\\mathrm{Ln}\\,z', note: '원점에서 정의되지 않고, 원과 직선을 원과 직선으로 옮깁니다(반전).' },
  'Ln(z)': { u: '\\ln\\sqrt{x^2 + y^2}', v: '\\mathrm{Arg}\\,z', d: '\\frac{1}{z}', note: '$e^z$의 역함수(주값)입니다. 음의 실수축에서 허수부가 $2\\pi$만큼 뛰므로(가지 자름) 그곳에서는 해석적이지 않습니다.' },
};
KNOWN_FUNCS['ln(z)'] = KNOWN_FUNCS['log(z)'] = KNOWN_FUNCS['Ln(z)']; KNOWN_FUNCS['e^(z)'] = KNOWN_FUNCS['e^z'];
const knownOf = src => KNOWN_FUNCS[String(src).replace(/\s+/g, '')];
/** f′(z) 수치값(중심 차분). */
const cDeriv = (fn, z, h = 1e-5) => cdiv(csub(fn(cadd(z, [h, 0])), fn(csub(z, [h, 0]))), [2 * h, 0]);
/** x 다항식(복소 계수, y = 0에서 읽은 것)을 z의 다항식으로 씁니다. */
function zPolyTex(p) {
  const terms = Object.entries(p).map(([k, c]) => [Number(k.split(',')[0]), c]).filter(([k]) => true).sort((a, b) => b[0] - a[0]);
  if (!terms.length) return '0';
  return terms.map(([k, c], i) => {
    const mono = k ? `z${k > 1 ? `^{${k}}` : ''}` : '', re = Math.abs(c[0]) > 1e-12, im = Math.abs(c[1]) > 1e-12;
    let coef, neg = false;
    if (re && im) { neg = c[0] < 0; coef = `(${cExactTex(neg ? [-c[0], -c[1]] : c)})`; }
    else if (re) { neg = c[0] < 0; coef = mono && Math.abs(Math.abs(c[0]) - 1) < 1e-12 ? '' : numTex(Math.abs(c[0])); }
    else { neg = c[1] < 0; coef = `${Math.abs(Math.abs(c[1]) - 1) < 1e-12 ? '' : numTex(Math.abs(c[1]))}i`; }
    return `${i ? (neg ? ' - ' : ' + ') : (neg ? '-' : '')}${coef}${mono}`;
  }).join('');
}

/* ── 13.3, 13.5–13.7 복소함수와 사상 ─────────────── */
defineConcept({
  id: 'cmap', ch: '13장', title: '복소함수와 사상',
  markup: String.raw`복소함수 $w = f(z) = u(x, y) + iv(x, y)$는 $z$평면의 점을 $w$평면의 점으로 옮기는 **사상**으로 볼 수 있습니다. $z$평면의 격자가 $w$평면에서 어떤 모양이 되는지 보면 함수의 성질이 드러납니다.

$$w = z^2:\ u = x^2 - y^2,\ v = 2xy\qquad w = e^z = e^x(\cos y + i\sin y)$$

지수함수는 주기가 $2\pi i$이고, $\sin z = \frac{e^{iz} - e^{-iz}}{2i}$, $\cos z = \frac{e^{iz} + e^{-iz}}{2}$는 허수 방향으로 유계가 아닙니다. 로그 $\mathrm{Ln}\,z = \ln|z| + i\,\mathrm{Arg}\,z$는 $e^z$의 역함수(주값)이며, 일반 거듭제곱은 $z^c = e^{c\,\mathrm{Ln}\,z}$입니다.

> 해석함수는 $f'(z) \ne 0$인 점에서 **등각**입니다: 격자의 가로줄과 세로줄이 $w$평면에서도 직각으로 만납니다. $f' = 0$인 점(예: $z^2$의 원점)에서는 각이 커집니다. 오른쪽 위상 색칠에서는 색이 편각 $\arg f$, 밝기 띠가 크기 $|f|$입니다.`,
  compute(cfg, R) {
    const F = cFunction(cfg), Rr = F.R, polar = cfg.cGrid === 'polar', N = 9, S = 160, lines = [];
    if (polar) {
      for (let k = 1; k <= 6; k++) { const r = Rr * k / 6; lines.push({ kind: 'a', pts: Array.from({ length: S + 1 }, (_, j) => [r * Math.cos(2 * PI * j / S), r * Math.sin(2 * PI * j / S)]) }); }
      for (let k = 0; k < 12; k++) { const a = k * PI / 6; lines.push({ kind: 'b', pts: Array.from({ length: S + 1 }, (_, j) => [Rr * j / S * Math.cos(a), Rr * j / S * Math.sin(a)]) }); }
    } else {
      for (let k = 0; k < N; k++) { const c = -Rr + 2 * Rr * k / (N - 1); lines.push({ kind: 'a', pts: Array.from({ length: S + 1 }, (_, j) => [c, -Rr + 2 * Rr * j / S]) }); lines.push({ kind: 'b', pts: Array.from({ length: S + 1 }, (_, j) => [-Rr + 2 * Rr * j / S, c]) }); }
    }
    for (const L of lines) L.img = L.pts.map(F.fn);
    const mags = lines.flatMap(L => L.img.map(cabs)).filter(isFinite).sort((a, b) => a - b);
    if (!mags.length) throw new Error('복소함수 f(z): 범위 안에서 값이 정의되지 않습니다.');
    const wHalf = Math.max(1e-6, mags[Math.floor(mags.length * .9)] * 1.15);
    // f′ = 0인 점(등각이 아닌 점)을 격자에서 찾고 Newton 법으로 다듬습니다.
    const crit = [];
    for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) {
      let z = [-Rr + 2 * Rr * i / 20, -Rr + 2 * Rr * j / 20];
      for (let it = 0; it < 30; it++) { const d = cDeriv(F.fn, z), dd = cdiv(csub(cDeriv(F.fn, cadd(z, [1e-4, 0])), cDeriv(F.fn, csub(z, [1e-4, 0]))), [2e-4, 0]); if (!isFinite(d[0]) || !cabs(dd)) break; const step = cdiv(d, dd); z = csub(z, step); if (cabs(step) < 1e-12) break; }
      const d = cDeriv(F.fn, z);
      if (isFinite(d[0]) && cabs(d) < 1e-6 && Math.abs(z[0]) <= Rr && Math.abs(z[1]) <= Rr && !crit.some(c => cabs(csub(c, z)) < 1e-4)) crit.push(z.map(v => Math.abs(v) < 1e-9 ? 0 : v));
    }
    R.cmap = { F, lines, wHalf, polar, crit: crit.slice(0, 6) };
  },
  panels: {
    cgrid(ctx, w, h, C, cfg, R) {
      const Q = R.cmap, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], Q.F.R * 1.1, ['x', 'y']);
      for (const L of Q.lines) cPath(ctx, M, L.pts, L.kind === 'a' ? C.hot : C.blue, 1.6, b);
      return { title: `z평면의 ${Q.polar ? '극 격자 (원 |z| = c, 반직선 arg z = c)' : '직교 격자 (세로줄 x = c, 가로줄 y = c)'}, |x|, |y| ≤ ${fmt(Q.F.R, 3)}`, frame: { b, xr, yr }, probeXY: planeProbe(typeof Q !== 'undefined' ? Q.F : null),
        legend: [['--hot', Q.polar ? '원 |z| = c' : '세로줄 x = c'], ['--blue', Q.polar ? '반직선 arg z = c' : '가로줄 y = c']], probe: x => [['Re f(x)', Q.F.fn([x, 0])[0]], ['Im f(x)', Q.F.fn([x, 0])[1]]] };
    },
    cmap(ctx, w, h, C, cfg, R) {
      const Q = R.cmap, full = box(w, h, C), gap = 50 + 20 * C.scale, zw = (full.w - gap) * .4;
      const bz = { ...full, w: zw }, bw = { ...full, l: full.l + zw + gap, w: full.w - zw - gap };
      const Z = planeAxes(ctx, bz, C, [0, 0], Q.F.R * 1.1, ['x', 'y'], false), W = planeAxes(ctx, bw, C, [0, 0], Q.wHalf, ['u', 'v']);
      for (const L of Q.lines) { cPath(ctx, Z.M, L.pts, L.kind === 'a' ? C.hot : C.blue, 1.3, bz); cPath(ctx, W.M, L.img, L.kind === 'a' ? C.hot : C.blue, 1.8, bw); }
      for (const c of Q.crit) dot(ctx, Z.M.X(c[0]), Z.M.Y(c[1]), C.green, C, 5);
      ctx.fillStyle = C.ink2; ctx.font = `bold ${C.fs}px ${C.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('w = f(z)', full.l + zw + gap / 2, full.t + full.h / 2 - 14); ctx.fillText('→', full.l + zw + gap / 2, full.t + full.h / 2 + 8);
      return { title: `사상 w = ${Q.F.src}: 왼쪽 z평면의 격자 → 오른쪽 w평면${Q.crit.length ? ' (초록 점: f′ = 0, 등각이 아닌 점)' : ''}`, frame: { b: bw, xr: W.xr, yr: W.yr }, probeXY: (x, y) => [`w = ${cText([x, y], 3)}`, `|w| = ${fmt(Math.hypot(x, y), 3)}`],
        legend: [['--hot', Q.polar ? '원 |z| = c의 상' : '세로줄 x = c의 상'], ['--blue', Q.polar ? '반직선의 상' : '가로줄 y = c의 상']], probe: x => [['|f(x)|', cabs(Q.F.fn([x, 0]))]] };
    },
    cdomain(ctx, w, h, C, cfg, R) {
      const Q = R.cmap, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], Q.F.R, ['x', 'y']);
      const dkey = `${b.w}x${b.h}|${xr}|${yr}`;
      if (!Q.dmap || Q.dmapKey !== dkey) {
        const G = 180, Gh = Math.max(40, Math.round(G * b.h / b.w)), off = document.createElement('canvas'); off.width = G; off.height = Gh;
        const c2 = off.getContext('2d'), img = c2.createImageData(G, Gh);
        for (let j = 0; j < Gh; j++) for (let i = 0; i < G; i++) {
          const z = [xr[0] + (i + .5) / G * (xr[1] - xr[0]), yr[1] - (j + .5) / Gh * (yr[1] - yr[0])], v = Q.F.fn(z), k = 4 * (j * G + i);
          if (!isFinite(v[0]) || !isFinite(v[1])) { img.data[k] = img.data[k + 1] = img.data[k + 2] = 255; img.data[k + 3] = 255; continue; }
          const hue = (carg(v) / (2 * PI) + 1) % 1, lm = Math.log2(cabs(v) + 1e-300), band = lm - Math.floor(lm);
          const rgbv = hsl2rgb(hue, .75, .38 + .24 * band);
          img.data[k] = rgbv[0]; img.data[k + 1] = rgbv[1]; img.data[k + 2] = rgbv[2]; img.data[k + 3] = 255;
        }
        c2.putImageData(img, 0, 0); Q.dmap = off; Q.dmapKey = dkey;
      }
      ctx.drawImage(Q.dmap, b.l, b.t, b.w, b.h);
      planeAxes(ctx, { ...b }, C, [0, 0], Q.F.R, ['x', 'y']);   // 색 위에 축만 다시
      ctx.globalAlpha = 1;
      return { title: `위상 색칠 f(z) = ${Q.F.src}: 색 = arg f (빨강 0, 초록 2π/3, 파랑 4π/3), 밝기 띠 = |f|가 2배 될 때마다`, frame: { b, xr, yr }, probeXY: planeProbe(typeof Q !== 'undefined' ? Q.F : null),
        legend: [['--hot', 'arg f ≈ 0'], ['--green', 'arg f ≈ 2π/3'], ['--blue', 'arg f ≈ −2π/3']], probe: x => [['|f(x)|', cabs(Q.F.fn([x, 0]))], ['arg f(x)', carg(Q.F.fn([x, 0]))]] };
    },
  },
  summary(cfg, R) {
    const Q = R.cmap;
    return [['복소함수와 사상', `${m(`w = ${Q.F.src}`)}: ${Q.crit.length ? `${m("f′(z) = 0")}인 점 ${Q.crit.map(c => m(cText(c, 3))).join(', ')}에서는 격자의 각이 보존되지 않고, 나머지 점에서는 가로줄과 세로줄의 상이 직각으로 만납니다(등각).` : '범위 안에 f′ = 0인 점이 없어, 해석적인 곳에서는 격자의 상이 직각으로 만납니다(등각).'}`]];
  },
  items: {
    cmap: { label: '복소함수와 사상', auto: true,
      problem: (cfg, R) => `$w = f(z) = ${prettyC(R.cmap.F.src)}$에 대해 $u = \\mathrm{Re}\\,f$, $v = \\mathrm{Im}\\,f$를 구하고, $|x|, |y| \\le ${fmt(R.cmap.F.R, 3)}$의 ${R.cmap.polar ? '원 $|z| = c$와 반직선 $\\arg z = c$' : '세로줄 $x = c$와 가로줄 $y = c$'}가 $w$평면에서 어떤 모양이 되는지 설명하시오.`,
      solution(cfg, R) {
        const Q = R.cmap, F = Q.F, k = knownOf(F.src), out = [];
        if (F.poly) { const { u, v } = polyUV(F.poly); out.push(`$z = x + iy$를 넣어 정리하면 $u = ${polyTexXY(u)}$, $v = ${polyTexXY(v, 0)}$입니다.`); }
        else if (k) out.push(`$u = ${k.u}$, $v = ${k.v}$입니다.`);
        else out.push('이 함수는 $u$, $v$를 다항식으로 정리하지 않고 그래프로 봅니다.');
        out.push(`몇 점에서의 값: ${[[1, 0], [0, 1], [1, 1]].map(z => `$f(${cText(z, 0, true)}) ${Number.isFinite(F.fn(z)[0]) ? `\\approx ${cText(F.fn(z), 4, true)}` : '\\text{(정의되지 않음)}'}$`).join(', ')}.`);
        if (k) out.push(k.note);
        out.push(Q.crit.length ? `$f'(z) = 0$인 점 ${Q.crit.map(c => `$z = ${cText(c, 3, true)}$`).join(', ')}에서는 격자의 각이 보존되지 않습니다. 그 밖의 해석적인 점에서는 가로줄과 세로줄의 상이 직각으로 만납니다(등각사상).` : '범위 안에 $f\'(z) = 0$인 점이 없어, 해석적인 곳에서는 격자의 가로줄과 세로줄의 상이 직각으로 만납니다(등각사상).');
        return out;
      } },
  },
});
/** 복소 수식을 글(TeX)로 보여 줍니다. */
const prettyC = src => { try { return prettyExpr(String(src).replace(/\bLn\b/g, 'ln')); } catch { return String(src); } };
const FZ_HINT = 'z, i, x(= Re z), y(= Im z)와 exp sin cos Ln sqrt conj로 씁니다. 2z, iz처럼 곱하기를 생략해도 됩니다.';
/** 예제 고르기: 교재에 나오는 복소함수 */
const FZ_PRESETS = [['z^2', 'z²'], ['z^3', 'z³'], ['1/z', '1/z'], ['exp(z)', 'eᶻ'], ['sin(z)', 'sin z'], ['cos(z)', 'cos z'], ['Ln(z)', 'Ln z'], ['(z-1)/(z+1)', '(z − 1)/(z + 1)'], ['z + 1/z', 'z + 1/z (Joukowski)'], ['conj(z)', 'z̄ (해석적 아님)'], ['x^2 + iy^2', 'x² + iy² (해석적 아님)']];
const Z_PRESETS = [['3+4i', '3 + 4i'], ['1+i', '1 + i'], ['1-2i', '1 − 2i'], ['-1', '−1'], ['i', 'i'], ['-8', '−8'], ['16i', '16i'], ['sqrt(3)+i', '√3 + i']];
defineTopic({
  id: 'complexMap', eq: 'complex', domain: 'cmap',
  role: () => '복소함수 w = f(z)',
  name: p => ['13장', '복소함수와 사상 (지수·삼각·로그 함수)'],
  uses: () => ['cmap'], params: () => ({}),
  fields: () => [{ k: 'fz', type: 'text', label: '복소함수 f(z)', hint: FZ_HINT, presets: FZ_PRESETS, preview: 'cfun' }, { k: 'cR', type: 'text', label: '보는 범위 R (|x|, |y| ≤ R)' },
    { k: 'cGrid', type: 'seg', label: '격자', options: [['rect', '직교 (x, y = c)'], ['polar', '극 (|z|, arg z = c)']] }],
  stages: () => [
    { id: 'grid', title: 'z평면의 격자', panel: 'cgrid', md: String.raw`$z = x + iy$ 평면의 격자(세로줄 $x = c$, 가로줄 $y = c$ 또는 원 $|z| = c$, 반직선 $\arg z = c$)를 준비합니다.` },
    { id: 'map', title: 'w = f(z)로 옮긴 모양', panel: 'cmap', md: String.raw`$w = f(z) = u(x, y) + iv(x, y)$로 격자를 옮깁니다. 해석함수는 $f'(z) \ne 0$인 곳에서 각을 보존합니다(등각).` },
    { id: 'color', title: '위상 색칠', panel: 'cdomain', md: String.raw`$z$평면의 각 점을 $f(z)$의 편각(색)과 크기(밝기)로 칠합니다. 영점은 모든 색이 모이는 점, 극은 밝기 띠가 몰리는 점입니다.` },
  ],
});

/* ── 13.4 해석함수와 Cauchy–Riemann 방정식 ─────────── */
/** 행렬 값 g[i][j]의 등고선(선분 모음). 마칭 스퀘어. */
function contourSegs(g, xs, ys, level) {
  const segs = [], n = xs.length, mlen = ys.length;
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j + 1 < mlen; j++) {
    const v = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]];
    if (v.some(x => !isFinite(x))) continue;
    const P4 = [[xs[i], ys[j]], [xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]], pts = [];
    for (let e = 0; e < 4; e++) { const a = v[e] - level, c = v[(e + 1) % 4] - level; if ((a < 0) !== (c < 0)) { const t = a / (a - c), p = P4[e], q = P4[(e + 1) % 4]; pts.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); } }
    if (pts.length === 2) segs.push(pts); else if (pts.length === 4) { segs.push([pts[0], pts[1]]); segs.push([pts[2], pts[3]]); }
  }
  return segs;
}
defineConcept({
  id: 'ccr', ch: '13장', title: '해석함수와 Cauchy–Riemann 방정식',
  markup: String.raw`$f(z) = u(x, y) + iv(x, y)$가 한 점의 근방에서 미분 가능하면 그 점에서 **해석적**이라고 합니다. $f'(z) = \lim_{\Delta z \to 0}\frac{f(z + \Delta z) - f(z)}{\Delta z}$가 $\Delta z$가 다가오는 방향과 상관없어야 하므로 다음 **Cauchy–Riemann 방정식**이 필요합니다.

$$u_x = v_y,\qquad u_y = -v_x$$

반대로 $u, v$의 편도함수가 연속이고 이 방정식을 만족하면 $f$는 해석적이며 $f'(z) = u_x + iv_x$입니다.

> 해석함수의 $u$, $v$는 라플라스 방정식 $\nabla^2u = 0$, $\nabla^2v = 0$을 만족하고(조화함수), 등고선 $u = c$와 $v = c$는 직각으로 만납니다. $\bar{z} = x - iy$나 $|z|^2$은 연속이지만 해석적이지 않습니다.`,
  compute(cfg, R) {
    const F = cFunction(cfg), Rr = F.R, n = 90, xs = Array.from({ length: n + 1 }, (_, i) => -Rr + 2 * Rr * i / n), ys = xs;
    const U = xs.map(x => ys.map(y => F.fn([x, y])[0])), V = xs.map(x => ys.map(y => F.fn([x, y])[1]));
    // CR 잔차: 다항식이면 정확한 식, 아니면 수치 미분
    let e1 = null, e2 = null, exact = null;
    if (F.poly) { const { u, v } = polyUV(F.poly); e1 = CP.add(CP.d(u, 0), CP.d(v, 1), -1); e2 = CP.add(CP.d(u, 1), CP.d(v, 0)); exact = { u, v, ux: CP.d(u, 0), uy: CP.d(u, 1), vx: CP.d(v, 0), vy: CP.d(v, 1) }; }
    const evalP = (p, x, y) => Object.entries(p).reduce((s, [k, c]) => { const [a, bb] = k.split(',').map(Number); return s + c[0] * x ** a * y ** bb; }, 0);
    const hh = 1e-5 * Math.max(1, Rr), res = (x, y) => {
      if (e1) return Math.abs(evalP(e1, x, y)) + Math.abs(evalP(e2, x, y));
      const f = z => F.fn(z), ux = (f([x + hh, y])[0] - f([x - hh, y])[0]) / (2 * hh), uy = (f([x, y + hh])[0] - f([x, y - hh])[0]) / (2 * hh), vx = (f([x + hh, y])[1] - f([x - hh, y])[1]) / (2 * hh), vy = (f([x, y + hh])[1] - f([x, y - hh])[1]) / (2 * hh);
      return (Math.abs(ux - vy) + Math.abs(uy + vx)) / (1e-9 + Math.abs(ux) + Math.abs(uy) + Math.abs(vx) + Math.abs(vy));
    };
    const m2 = 60, RES = Array.from({ length: m2 }, (_, i) => Array.from({ length: m2 }, (_, j) => res(-Rr + 2 * Rr * (i + .5) / m2, Rr - 2 * Rr * (j + .5) / m2)));
    const finite = RES.flat().filter(isFinite), worst = Math.max(0, ...finite), share = finite.filter(v => v < 1e-6).length / Math.max(1, finite.length);
    const analytic = e1 ? CP.zero(e1) && CP.zero(e2) : worst < 1e-4;
    const flat = [...U.flat(), ...V.flat()].filter(isFinite).sort((a, b) => a - b), lo = flat[Math.floor(flat.length * .05)] ?? -1, hi = flat[Math.floor(flat.length * .95)] ?? 1;
    const levels = Array.from({ length: 11 }, (_, k) => lo + (hi - lo) * (k + .5) / 11);
    R.ccr = { F, xs, ys, U, V, RES, worst, share, analytic, exact, e1, e2, levels, segU: levels.map(L => contourSegs(U, xs, ys, L)), segV: levels.map(L => contourSegs(V, xs, ys, L)) };
  },
  panels: {
    cuv(ctx, w, h, C, cfg, R) {
      const Q = R.ccr, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], Q.F.R, ['x', 'y']);
      ctx.save(); ctx.beginPath(); ctx.rect(b.l, b.t, b.w, b.h); ctx.clip();
      for (const [segs, col] of [[Q.segU, C.hot], [Q.segV, C.blue]]) { ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath(); for (const L of segs) for (const [p, q] of L) { ctx.moveTo(M.X(p[0]), M.Y(p[1])); ctx.lineTo(M.X(q[0]), M.Y(q[1])); } ctx.stroke(); }
      ctx.restore();
      return { title: `f(z) = ${Q.F.src}: 등고선 u = c(주황)와 v = c(파랑)${Q.analytic ? ' — 해석적이면 직각으로 만남' : ''}`, frame: { b, xr, yr }, probeXY: planeProbe(typeof Q !== 'undefined' ? Q.F : null),
        legend: [['--hot', 'u = Re f = c'], ['--blue', 'v = Im f = c']], probe: x => [['u(x, 0)', Q.F.fn([x, 0])[0]], ['v(x, 0)', Q.F.fn([x, 0])[1]]] };
    },
    ccr(ctx, w, h, C, cfg, R) {
      const Q = R.ccr, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], Q.F.R, ['x', 'y']);
      const m2 = Q.RES.length, off = document.createElement('canvas'); off.width = m2; off.height = m2;
      const c2 = off.getContext('2d'), img = c2.createImageData(m2, m2), scale = Q.e1 ? Math.max(1e-9, Q.worst) : 1;
      for (let j = 0; j < m2; j++) for (let i = 0; i < m2; i++) {
        const v = Q.RES[i][j], s = isFinite(v) ? Math.min(1, v / scale) : 0, rgbv = v < 1e-6 ? [228, 244, 236] : mix([253, 236, 220], [207, 74, 18], Math.sqrt(s)), k = 4 * (j * m2 + i);
        img.data[k] = rgbv[0]; img.data[k + 1] = rgbv[1]; img.data[k + 2] = rgbv[2]; img.data[k + 3] = 255;
      }
      c2.putImageData(img, 0, 0);
      const sq = { l: M.X(-Q.F.R), t: M.Y(Q.F.R), w: M.X(Q.F.R) - M.X(-Q.F.R), h: M.Y(-Q.F.R) - M.Y(Q.F.R) };
      ctx.imageSmoothingEnabled = false; ctx.drawImage(off, sq.l, sq.t, sq.w, sq.h); ctx.imageSmoothingEnabled = true;
      planeAxes(ctx, b, C, [0, 0], Q.F.R, ['x', 'y']);
      return { title: Q.analytic ? `Cauchy–Riemann 방정식: 모든 점에서 성립 (초록) → ${Q.F.src}는 해석적` : `Cauchy–Riemann 방정식: 초록인 곳에서만 성립, 주황일수록 크게 어긋남 → 해석적이 아님`, frame: { b, xr, yr }, probeXY: planeProbe(typeof Q !== 'undefined' ? Q.F : null),
        legend: [['--green', 'u_x = v_y, u_y = −v_x 성립'], ['--hot', '어긋남']], probe: x => [['u(x, 0)', Q.F.fn([x, 0])[0]], ['v(x, 0)', Q.F.fn([x, 0])[1]]] };
    },
  },
  summary(cfg, R) {
    const Q = R.ccr;
    return [['Cauchy–Riemann', Q.analytic ? `${m(`f(z) = ${Q.F.src}`)}는 범위 안에서 ${m('u_x = v_y')}, ${m('u_y = −v_x')}를 만족하므로 해석적입니다. 등고선 u = c와 v = c가 직각으로 만납니다.`
      : `${m(`f(z) = ${Q.F.src}`)}는 Cauchy–Riemann 방정식을 ${Q.share > .001 ? '일부 점에서만' : '거의 어디에서도'} 만족하지 않아 해석적이 아닙니다.`]];
  },
  items: {
    ccr: { label: 'Cauchy–Riemann 방정식', auto: true,
      problem: (cfg, R) => `$f(z) = ${prettyC(R.ccr.F.src)}$를 $u + iv$로 나누고, Cauchy–Riemann 방정식으로 해석적인지 판정하시오. 해석적이면 $f'(z)$를 구하시오.`,
      solution(cfg, R) {
        const Q = R.ccr, F = Q.F, k = knownOf(F.src), out = [];
        if (Q.exact) {
          const X = Q.exact;
          out.push(`$z = x + iy$를 넣으면 $u = ${polyTexXY(X.u)}$, $v = ${polyTexXY(X.v)}$입니다.`);
          out.push(`$$u_x = ${polyTexXY(X.ux)},\\quad v_y = ${polyTexXY(X.vy)},\\quad u_y = ${polyTexXY(X.uy)},\\quad v_x = ${polyTexXY(X.vx)}$$`);
          if (Q.analytic) {
            const fp = {}; for (const [kk, c] of Object.entries(CP.add(X.ux, CP.map(X.vx, c2 => [0, c2[0]])))) { const [a, bb] = kk.split(',').map(Number); if (!bb) fp[`${a},0`] = c; }
            out.push(`모든 점에서 $u_x = v_y$, $u_y = -v_x$이고 편도함수가 연속이므로 $f$는 해석적입니다. $f'(z) = u_x + iv_x = ${zPolyTex(fp)}$입니다.`);
          } else out.push(`$u_x - v_y = ${polyTexXY(Q.e1)}$, $u_y + v_x = ${polyTexXY(Q.e2)}$가 동시에 0인 점에서만 방정식이 성립합니다. 그런 점들이 열린 영역을 이루지 않으므로 $f$는 어디에서도 해석적이지 않습니다.`);
        } else if (k) {
          out.push(`$u = ${k.u}$, $v = ${k.v}$입니다. 편미분하면 $u_x = v_y$, $u_y = -v_x$가 ${Q.analytic ? '정의역의 모든 점에서' : '대부분의 점에서'} 성립합니다.`);
          out.push(`${Q.analytic ? '따라서 해석적이고' : '해석적인 곳에서'} $f'(z) = ${k.d}$입니다. ${k.note}`);
        } else {
          const z0 = [1, 1], d = cDeriv(F.fn, z0);
          out.push(`이 함수는 $u$, $v$를 식으로 정리하지 않고 수치 미분으로 검사했습니다. 범위 안의 상대 오차 최대 ${fmt(Q.worst, 3)}${Q.analytic ? '로 Cauchy–Riemann 방정식이 성립하므로 해석적입니다' : '로 방정식이 성립하지 않으므로 해석적이 아닙니다'}.`);
          if (Q.analytic && isFinite(d[0])) out.push(`예를 들어 $f'(1 + i) \\approx ${cText(d, 4, true)}$입니다.`);
        }
        return out;
      } },
  },
});
defineTopic({
  id: 'complexCR', eq: 'complex', domain: 'ccr',
  role: () => '복소함수 f(z) = u + iv',
  name: () => ['13장', '해석함수와 Cauchy–Riemann 방정식'],
  uses: () => ['ccr'], params: () => ({}),
  fields: () => [{ k: 'fz', type: 'text', label: '복소함수 f(z)', hint: FZ_HINT, presets: FZ_PRESETS, preview: 'cfun' }, { k: 'cR', type: 'text', label: '보는 범위 R (|x|, |y| ≤ R)' }],
  stages: () => [
    { id: 'uv', title: 'u와 v로 나누기', panel: 'cuv', md: String.raw`$z = x + iy$를 넣어 $f = u(x, y) + iv(x, y)$로 나눕니다. 그래프는 등고선 $u = c$, $v = c$입니다.` },
    { id: 'cr', title: 'Cauchy–Riemann 검사', panel: 'ccr', md: String.raw`$u_x = v_y$, $u_y = -v_x$가 한 영역에서 성립하면(편도함수 연속) 해석적이고 $f'(z) = u_x + iv_x$입니다.` },
  ],
});
