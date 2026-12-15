'use strict';
/* 개념 모듈: 14장 복소적분. 주제: 복소 선적분과 경로(14.1), Cauchy 적분정리·적분공식과 도함수(14.2–14.4).
   계산은 complex.js와 13장 모듈의 도구(planeAxes, cArrow, cCircle, cPath, cFunction, knownOf, zPolyTex)를 씁니다. */

/* ── 공통: 해석적 다항식의 z 계수, 도함수, 원적분 ─────── */
/** f가 z의 다항식(해석적)이면 계수 [c₀, c₁, …](복소수), 아니면 null. */
function zCoeffs(F) {
  if (!F.poly) return null;
  const { u, v } = polyUV(F.poly), e1 = CP.add(CP.d(u, 0), CP.d(v, 1), -1), e2 = CP.add(CP.d(u, 1), CP.d(v, 0));
  if (!CP.zero(e1) || !CP.zero(e2)) return null;
  const c = [];
  for (const [k, val] of Object.entries(F.poly)) { const [a, b] = k.split(',').map(Number); if (!b) c[a] = val; }
  for (let k = 0; k < c.length; k++) c[k] ??= [0, 0];
  return c;
}
/** z − c를 글(TeX)로: c = 0이면 z, 음의 실수면 z + |c|, 복소수면 z − (c). */
const zMinus = c => { const t = cExactTex(c); return t === '0' ? 'z' : t.includes(' ') ? `z - (${t})` : t.startsWith('-') ? `z + ${t.slice(1)}` : `z - ${t}`; };
/** k·πi를 글(TeX)로: k가 실수면 kπi, 복소수면 (k)πi. */
const piITex = k => { const t = cExactTex(k); return t === '0' ? '0' : Math.abs(k[1]) < 1e-12 ? `${t === '1' ? '' : t === '-1' ? '-' : t}\\pi i` : `(${t})\\pi i`; };
const cFact = n => { let r = 1; for (let k = 2; k <= n; k++) r *= k; return r; };
/** f⁽ⁿ⁾(z₀): 다항식이면 정확히, 아니면 작은 원 위의 Cauchy 공식(사다리꼴 256점)으로. */
function cDerivN(F, z0, n) {
  const c = zCoeffs(F);
  if (c) { let s = [0, 0]; for (let k = n; k < c.length; k++) s = cadd(s, cmul(c[k], cmul([cFact(k) / cFact(k - n), 0], cpow(z0, [k - n, 0])))); return s; }
  const rho = .05 * Math.max(1, cabs(z0)), N = 256; let s = [0, 0];
  for (let j = 0; j < N; j++) { const e = [Math.cos(2 * PI * j / N), Math.sin(2 * PI * j / N)], z = cadd(z0, [rho * e[0], rho * e[1]]); s = cadd(s, cdiv(F.fn(z), cpow([rho * e[0], rho * e[1]], [n, 0]))); }
  return [s[0] / N * cFact(n), s[1] / N * cFact(n)];
}
/** 원 |z − a| = r를 반시계로 한 바퀴 도는 ∮ g dz (사다리꼴 N점: 해석적이면 매우 정확). */
function circleIntegral(g, a, r, N = 2048) {
  let s = [0, 0];
  for (let j = 0; j < N; j++) { const t = 2 * PI * j / N, e = [Math.cos(t), Math.sin(t)], z = cadd(a, [r * e[0], r * e[1]]), dz = [-r * e[1], r * e[0]]; s = cadd(s, cmul(g(z), dz)); }
  return [s[0] * 2 * PI / N, s[1] * 2 * PI / N];
}
/** 해석적 다항식의 원시함수 F(z) = Σ cₖ z^(k+1)/(k+1)의 값입니다. */
const polyAnti = (c, z) => c.reduce((s, ck, k) => cadd(s, cmul(ck, cmul([1 / (k + 1), 0], cpow(z, [k + 1, 0])))), [0, 0]);
/** 원시함수를 글(TeX)로 씁니다. */
const antiTex = c => zPolyTex(Object.fromEntries(c.map((ck, k) => [`${k + 1},0`, [ck[0] / (k + 1), ck[1] / (k + 1)]])));

/* ── 14.1 복소 선적분 ───────────────────────────── */
/** 경로: 선분 z_A → z_B와 꺾인 경로 z_A → (Re z_B + i Im z_A) → z_B. 각 점 [z, 누적 적분]. */
function linePaths(F, zA, zB, M = 1200) {
  const corner = [zB[0], zA[1]];
  const walk = pieces => {
    const pts = [[zA, [0, 0]]]; let acc = [0, 0], prevG = null;
    for (const [p, q] of pieces) {
      const dz = csub(q, p);
      for (let j = 0; j <= M; j++) {
        const z = cadd(p, [dz[0] * j / M, dz[1] * j / M]), g = cmul(F.fn(z), dz);
        if (!isFinite(g[0]) || !isFinite(g[1])) throw new Error('경로 위에서 f(z)가 정의되지 않습니다. 끝점이나 f를 바꾸십시오.');
        if (j && prevG) acc = cadd(acc, [(g[0] + prevG[0]) / 2 / M, (g[1] + prevG[1]) / 2 / M]);
        prevG = g; if (j) pts.push([z, acc]);
      }
    }
    return pts;
  };
  const straight = walk([[zA, zB]]), bent = walk([[zA, corner], [corner, zB]]);
  return { corner, straight, bent, I1: straight.at(-1)[1], I2: bent.at(-1)[1] };
}
defineConcept({
  id: 'cline', ch: '14장', title: '복소 선적분',
  markup: String.raw`복소평면의 곡선 $C: z(t) = x(t) + iy(t)$ ($a \le t \le b$) 위에서 $f(z)$의 **복소 선적분**은 다음과 같습니다.

$$\int_C f(z)\,dz = \int_a^b f(z(t))\,\dot{z}(t)\,dt,\qquad \dot{z} = \frac{dz}{dt}$$

$f$가 단순연결 영역에서 해석적이면 원시함수 $F' = f$가 있어서 적분이 **경로와 무관**합니다.

$$\int_{z_0}^{z_1} f(z)\,dz = F(z_1) - F(z_0)$$

> 해석적이 아닌 함수는 경로에 따라 값이 달라집니다. 예를 들어 $\int \bar{z}\,dz$는 선분과 꺾인 경로에서 다릅니다. 그래프는 적분을 조금씩 더해 가는 값(누적 적분)이 $w$평면에 그리는 궤적입니다. 두 궤적의 끝이 같으면 경로와 무관한 것입니다.`,
  compute(cfg, R) {
    const F = cFunction({ ...cfg, cR: '1' }), zA = cConst(cfg.zA, '시작점 z_A'), zB = cConst(cfg.zB, '끝점 z_B');
    if (cabs(csub(zA, zB)) < 1e-12) throw new Error('끝점 z_B: 시작점과 다른 점을 쓰십시오.');
    const P = linePaths(F, zA, zB), c = zCoeffs(F), exact = c ? csub(polyAnti(c, zB), polyAnti(c, zA)) : null;
    const known = knownOf(F.src), anti = known?.anti;
    R.cline = { F, zA, zB, ...P, c, exact, same: cabs(csub(P.I1, P.I2)) < 1e-5 * Math.max(1, cabs(P.I1)), anti };
  },
  panels: {
    cpath(ctx, w, h, C, cfg, R) {
      const Q = R.cline, pts = [Q.zA, Q.zB, Q.corner], cx = [(Math.min(...pts.map(p => p[0])) + Math.max(...pts.map(p => p[0]))) / 2, (Math.min(...pts.map(p => p[1])) + Math.max(...pts.map(p => p[1]))) / 2];
      const half = Math.max(1, ...pts.map(p => cabs(csub(p, cx)))) * 1.35, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, cx, half);
      cArrow(ctx, M, C, Q.zA, Q.zB, C.blue, '', 2.5); cArrow(ctx, M, C, Q.zA, Q.corner, C.hot, '', 2.5, [6, 4]); cArrow(ctx, M, C, Q.corner, Q.zB, C.hot, '', 2.5, [6, 4]);
      for (const [p, t] of [[Q.zA, 'z_A'], [Q.zB, 'z_B']]) { dot(ctx, M.X(p[0]), M.Y(p[1]), C.ink, C, 4); panelText(ctx, `${t} = ${cText(p, 3)}`, M.X(p[0]) + 8, M.Y(p[1]) + 4, C); }
      return { title: `경로: 선분 C₁(파랑)과 꺾인 경로 C₂(주황), z_A = ${cText(Q.zA, 3)} → z_B = ${cText(Q.zB, 3)}`, frame: { b, xr, yr }, probeXY: planeProbe(Q.F),
        legend: [['--blue', 'C₁: 선분 z(t) = z_A + t(z_B − z_A)'], ['--hot', 'C₂: 가로 → 세로', true]], probe: x => [['Re f(x)', Q.F.fn([x, 0])[0]]] };
    },
    cint(ctx, w, h, C, cfg, R) {
      const Q = R.cline, all = [...Q.straight, ...Q.bent].map(p => p[1]), lo = [Math.min(0, ...all.map(p => p[0])), Math.min(0, ...all.map(p => p[1]))], hi = [Math.max(0, ...all.map(p => p[0])), Math.max(0, ...all.map(p => p[1]))];
      const cx = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2], half = Math.max(.5, (hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2) * 1.3, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, cx, half);
      cPath(ctx, M, Q.straight.map(p => p[1]), C.blue, 3, b); cPath(ctx, M, Q.bent.map(p => p[1]), C.hot, 2.5, b);
      dot(ctx, M.X(Q.I1[0]), M.Y(Q.I1[1]), C.blue, C, 6); dot(ctx, M.X(Q.I2[0]), M.Y(Q.I2[1]), C.hot, C, 4);
      dot(ctx, M.X(0), M.Y(0), C.ink, C, 3);
      return { title: `누적 적분 ∫ f dz의 궤적: C₁ → ${cText(Q.I1, 4)}, C₂ → ${cText(Q.I2, 4)} (${Q.same ? '같음: 경로와 무관' : '다름: 경로에 따라 달라짐'})`, frame: { b, xr, yr },
        probeXY: (x, y) => [`∫ = ${cText([x, y], 3)}`], legend: [['--blue', '∫ over C₁'], ['--hot', '∫ over C₂']], probe: constProbe([['Re ∫C₁', Q.I1[0]], ['Re ∫C₂', Q.I2[0]]]) };
    },
  },
  summary(cfg, R) {
    const Q = R.cline;
    return [['복소 선적분', `${m(`∫ ${Q.F.src} dz`)}: 선분 ${m(cText(Q.I1, 4))}, 꺾인 경로 ${m(cText(Q.I2, 4))}. ${Q.same ? '두 값이 같아 경로와 무관합니다(해석함수의 원시함수).' : '두 값이 달라 경로에 따라 달라집니다(해석적이 아님).'}`]];
  },
  items: {
    cline: { label: '복소 선적분', auto: true,
      problem: (cfg, R) => { const Q = R.cline; return `$\\int_C ${prettyC(Q.F.src)}\\,dz$를 (a) $z_A = ${cExactTex(Q.zA)}$에서 $z_B = ${cExactTex(Q.zB)}$까지의 선분, (b) $z_A$에서 $${cExactTex(Q.corner)}$을 거쳐 $z_B$까지 가로·세로로 꺾인 경로에서 각각 구하고 비교하시오.`; },
      solution(cfg, R) {
        const Q = R.cline, d = csub(Q.zB, Q.zA), out = [];
        out.push(`(a) 선분은 $z(t) = ${cExactTex(Q.zA)} + (${cExactTex(d)})t$, $0 \\le t \\le 1$, $\\dot{z} = ${cExactTex(d)}$이므로 $\\int_C f\\,dz = \\int_0^1 f(z(t))\\,\\dot{z}\\,dt$입니다.`);
        if (Q.exact) {
          out.push(`$f$는 해석적인 다항식이고 원시함수가 $F(z) = ${antiTex(Q.c)}$이므로 $\\int_C f\\,dz = F(z_B) - F(z_A) = ${cExactTex(Q.exact)}$입니다.`);
          out.push('(b) 적분이 경로와 무관하므로 꺾인 경로에서도 같은 값입니다.');
        } else {
          out.push(`수치로 계산하면 (a) $\\approx ${cText(Q.I1, 4, true)}$, (b) $\\approx ${cText(Q.I2, 4, true)}$입니다.`);
          out.push(Q.same ? (Q.anti ? `두 값이 같습니다. $f$는 해석적이고 원시함수 $F(z) = ${Q.anti}$가 있어 경로와 무관합니다.` : '두 값이 같습니다. $f$가 경로 사이의 영역에서 해석적이어서 경로와 무관합니다.')
            : '두 값이 다릅니다. $f$가 해석적이 아니어서(또는 두 경로 사이에 특이점이 있어서) 적분이 경로에 따라 달라집니다.');
        }
        return out;
      } },
  },
});
defineTopic({
  id: 'complexLine', eq: 'complex', domain: 'cline',
  role: () => '피적분함수 f(z)와 끝점',
  name: () => ['14장', '복소 선적분과 경로'],
  uses: () => ['cline'], params: () => ({}),
  fields: () => [{ k: 'fz', type: 'text', label: '피적분함수 f(z)', hint: FZ_HINT, presets: FZ_PRESETS, preview: 'cfun' },
    { k: 'zA', type: 'text', label: '시작점 z_A', presets: Z_PRESETS, preview: 'cnum' }, { k: 'zB', type: 'text', label: '끝점 z_B', presets: Z_PRESETS, preview: 'cnum' }],
  stages: () => [
    { id: 'path', title: '경로와 매개변수', panel: 'cpath', md: String.raw`곡선을 $z(t)$로 나타내고 $\int_C f(z)\,dz = \int_a^b f(z(t))\dot{z}(t)\,dt$로 계산합니다. 같은 두 점을 잇는 두 경로 $C_1$(선분), $C_2$(꺾인 경로)를 비교합니다.` },
    { id: 'value', title: '적분값과 경로 무관성', panel: 'cint', md: String.raw`해석함수는 $\int_{z_A}^{z_B} f\,dz = F(z_B) - F(z_A)$ ($F' = f$)로 경로와 무관합니다. 그래프는 두 경로의 누적 적분이 그리는 궤적입니다.` },
  ],
});

/* ── 14.2–14.4 Cauchy 적분정리와 적분공식 ─────────── */
defineConcept({
  id: 'ccauchy', ch: '14장', title: 'Cauchy 적분정리와 적분공식',
  markup: String.raw`**Cauchy 적분정리.** $f$가 단순연결 영역 $D$에서 해석적이면 $D$ 안의 모든 단순 닫힌 경로 $C$에 대해 $\oint_C f(z)\,dz = 0$입니다.

**Cauchy 적분공식.** $z_0$이 $C$ 안에 있고 $f$가 $C$와 그 안에서 해석적이면

$$\oint_C \frac{f(z)}{z - z_0}\,dz = 2\pi i\,f(z_0),\qquad \oint_C \frac{f(z)}{(z - z_0)^{n+1}}\,dz = \frac{2\pi i}{n!}f^{(n)}(z_0)$$

입니다(경로는 반시계 방향). $z_0$이 $C$ 밖에 있으면 피적분함수가 $C$ 안에서 해석적이므로 적분은 $0$입니다.

> 경로를 연속적으로 바꿔도 특이점을 넘지 않는 한 적분값은 그대로입니다(경로의 변형). 그래프는 원의 반지름을 바꿀 때 적분값이 어떻게 되는지 보여 줍니다. 원이 $z_0$을 지나 안으로 들이는 순간 값이 $0$에서 $\frac{2\pi i}{n!}f^{(n)}(z_0)$으로 뜁니다.`,
  compute(cfg, R) {
    const F = cFunction({ ...cfg, cR: '1' }), a = cConst(cfg.ca, '원의 중심 a'), r = positive(cfg, 'crad', '원의 반지름 r', 1), mode = String(cfg.cOrder ?? '0');
    if (!(r > 0)) throw new Error('원의 반지름 r: 양수여야 합니다.');
    const z0 = cConst(cfg.cz0, '점 z₀'), n = mode === 'thm' ? -1 : Number(mode);
    const g = n < 0 ? F.fn : z => cdiv(F.fn(z), cpow(csub(z, z0), [n + 1, 0]));
    const d0 = cabs(csub(z0, a));
    if (n >= 0 && Math.abs(d0 - r) < 1e-3 * r) throw new Error('점 z₀이 원 위에 있습니다. 반지름이나 z₀을 바꾸십시오.');
    const val = circleIntegral(g, a, r);
    if (!isFinite(val[0]) || !isFinite(val[1])) throw new Error('원 위에서 피적분함수가 정의되지 않습니다. 반지름이나 중심을 바꾸십시오.');
    const inside = n >= 0 && d0 < r, dn = n >= 0 ? cDerivN(F, z0, n) : null;
    const formula = n < 0 ? [0, 0] : inside ? cmul([0, 2 * PI / cFact(n)], dn) : [0, 0];
    const agree = cabs(csub(val, formula)) < 1e-6 * Math.max(1, cabs(formula));
    // 반지름에 따른 적분값(경로의 변형): 원 위를 지나는 반지름은 건너뜀
    const rmax = Math.max(r, d0) * 2 + .5, rs = Array.from({ length: 161 }, (_, i) => .02 + (rmax - .02) * i / 160);
    // 원이 특이점 가까이 지나면 사다리꼴 합이 수렴하지 않으므로(512점과 256점이 다름) 그 반지름은 비웁니다.
    const curve = rs.map(q => { if (n >= 0 && Math.abs(q - d0) < .015 * rmax) return [q, [NaN, NaN]]; const v = circleIntegral(g, a, q, 512), v2 = circleIntegral(g, a, q, 256); return [q, cabs(csub(v, v2)) < 1e-4 * (1 + cabs(v)) ? v : [NaN, NaN]]; });
    R.ccauchy = { F, a, r, z0, n, d0, val, inside, dn, formula, agree, curve, rmax };
  },
  panels: {
    ccontour(ctx, w, h, C, cfg, R) {
      const Q = R.ccauchy, half = Math.max(Q.r, cabs(csub(Q.z0, Q.a)) + .3, 1) * 1.35, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, Q.a, half);
      ctx.save(); ctx.fillStyle = 'rgba(31,95,208,.08)'; ctx.beginPath(); ctx.arc(M.X(Q.a[0]), M.Y(Q.a[1]), Math.abs(M.X(Q.r) - M.X(0)), 0, 2 * PI); ctx.fill(); ctx.restore();
      ctx.save(); ctx.strokeStyle = C.blue; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(M.X(Q.a[0]), M.Y(Q.a[1]), Math.abs(M.X(Q.r) - M.X(0)), 0, 2 * PI); ctx.stroke(); ctx.restore();
      for (const t of [0, PI / 2, PI, 3 * PI / 2]) { const p = cadd(Q.a, [Q.r * Math.cos(t), Q.r * Math.sin(t)]), q = cadd(Q.a, [Q.r * Math.cos(t + .15), Q.r * Math.sin(t + .15)]); cArrow(ctx, M, C, p, q, C.blue, '', 2.5); }
      if (Q.n >= 0) { dot(ctx, M.X(Q.z0[0]), M.Y(Q.z0[1]), Q.inside ? C.hot : C.muted, C, 6); panelText(ctx, `z₀ = ${cText(Q.z0, 3)} (${Q.inside ? 'C 안' : 'C 밖'})`, M.X(Q.z0[0]) + 9, M.Y(Q.z0[1]) + 4, C); }
      return { title: `경로 C: |z − ${cText(Q.a, 3)}| = ${fmt(Q.r, 3)} (반시계), ∮ = ${cText(Q.val, 4)}`, frame: { b, xr, yr }, probeXY: planeProbe(Q.F),
        legend: [['--blue', '경로 C'], ...(Q.n >= 0 ? [[Q.inside ? '--hot' : '--muted', 'z₀']] : [])], probe: constProbe([['Re ∮', Q.val[0]], ['Im ∮', Q.val[1]]]) };
    },
    cradius(ctx, w, h, C, cfg, R) {
      const Q = R.ccauchy, b = box(w, h, C), vals = Q.curve.flatMap(([, v]) => v).filter(isFinite), lo = Math.min(0, ...vals), hi = Math.max(0, ...vals), pad = Math.max(.5, .15 * (hi - lo));
      const xr = rangeX([0, Q.rmax], R), yr = rangeY([lo - pad, hi + pad], R), M2 = axes(ctx, b, xr, yr, C, {});
      const at = (q, k) => { const i = Math.round((q - Q.curve[0][0]) / (Q.curve[1][0] - Q.curve[0][0])); return Q.curve[Math.max(0, Math.min(Q.curve.length - 1, i))][1][k]; };
      curve(ctx, q => at(q, 0), b, xr, M2, C.hot, 2.5); curve(ctx, q => at(q, 1), b, xr, M2, C.blue, 2.5);
      vline(ctx, M2.X(Q.r), b, C.ink, [5, 4]);
      if (Q.n >= 0) vline(ctx, M2.X(Q.d0), b, C.green, [2, 3]);
      panelText(ctx, '가로축: 원의 반지름', b.l + b.w - 6, b.t + 2, C, 'right');
      return { title: `반지름에 따른 ∮ (중심 ${cText(Q.a, 3)}): ${Q.n >= 0 ? `초록 점선 |z₀ − a| = ${fmt(Q.d0, 3)}에서 값이 뜀` : '특이점을 지날 때만 값이 바뀜'}, 검은 점선 = 지금 반지름`, frame: { b, xr, yr },
        legend: [['--hot', 'Re ∮'], ['--blue', 'Im ∮'], ...(Q.n >= 0 ? [['--green', '|z₀ − a|', true]] : [])], probe: q => [['Re ∮', at(q, 0)], ['Im ∮', at(q, 1)]] };
    },
  },
  summary(cfg, R) {
    const Q = R.ccauchy;
    if (Q.n < 0) return [['Cauchy 적분정리', `${m(`∮ ${Q.F.src} dz = ${cText(Q.val, 4)}`)}. ${cabs(Q.val) < 1e-6 ? '0이므로 f가 C 안에서 해석적인 것과 맞습니다.' : '0이 아니므로 C 안에 f의 특이점이 있습니다(16장 유수).'}`]];
    return [['Cauchy 적분공식', `z₀가 C ${Q.inside ? '안' : '밖'}에 있어 공식 값은 ${m(cText(Q.formula, 4))}, 수치 적분은 ${m(cText(Q.val, 4))}${Q.agree ? '로 같습니다.' : '로 다릅니다: f가 C 안에서 해석적이지 않습니다.'}`]];
  },
  items: {
    ccauchy: { label: 'Cauchy 적분', auto: true,
      problem(cfg, R) {
        const Q = R.ccauchy, f = prettyC(Q.F.src), C0 = `$C: |${zMinus(Q.a)}| = ${numTex(Q.r)}$ (반시계 방향)`;
        if (Q.n < 0) return `${C0}일 때 $\\oint_C ${f}\\,dz$를 구하시오.`;
        const den = Q.n ? `(${zMinus(Q.z0)})^{${Q.n + 1}}` : zMinus(Q.z0);
        return `${C0}일 때 $\\oint_C \\frac{${f}}{${den}}\\,dz$를 구하시오.`;
      },
      solution(cfg, R) {
        const Q = R.ccauchy, out = [];
        if (Q.n < 0) {
          out.push(cabs(Q.val) < 1e-6 ? `$f(z) = ${prettyC(Q.F.src)}$는 $C$와 그 안에서 해석적이므로 Cauchy 적분정리에 의해 $\\oint_C f\\,dz = 0$입니다.`
            : `$f$가 $C$ 안에서 해석적이지 않아(특이점) 적분정리를 쓸 수 없습니다. 수치로 계산하면 $\\oint_C f\\,dz \\approx ${cText(Q.val, 4, true)}$입니다(16장 유수 정리로 구합니다).`);
          return out;
        }
        const d = Q.n ? `f^{(${Q.n})}(z_0)` : 'f(z_0)', ft = Q.n ? `\\frac{2\\pi i}{${cFact(Q.n)}}` : '2\\pi i';
        out.push(`$z_0 = ${cExactTex(Q.z0)}$와 중심 사이 거리 $|z_0 - a| = ${fmt(Q.d0, 4)}$${Q.inside ? '가 반지름보다 작아 $z_0$은 $C$ 안에' : '가 반지름보다 커 $z_0$은 $C$ 밖에'} 있습니다.`);
        if (Q.inside) {
          out.push(`$f(z) = ${prettyC(Q.F.src)}$에 Cauchy 적분공식을 쓰면 $\\oint_C \\frac{f(z)}{(z - z_0)^{${Q.n + 1}}}dz = ${ft}${d}$입니다.`);
          out.push(`$${d} = ${zCoeffs(Q.F) ? cExactTex(Q.dn) : `\\approx ${cText(Q.dn, 4, true)}`}$이므로 적분값은 $${zCoeffs(Q.F) ? piITex(cmul([2 / cFact(Q.n), 0], Q.dn)) : `\\approx ${cText(Q.formula, 4, true)}`}$입니다.`);
        } else out.push('피적분함수가 $C$와 그 안에서 해석적이므로 Cauchy 적분정리에 의해 적분은 $0$입니다.');
        if (!Q.agree) out.push(`(주의) 수치 적분은 $\\approx ${cText(Q.val, 4, true)}$로 공식 값과 다릅니다. $f$ 자체가 $C$ 안에 특이점을 가져 공식의 조건이 맞지 않습니다.`);
        return out;
      } },
  },
});
defineTopic({
  id: 'complexCauchy', eq: 'complex', domain: 'ccauchy',
  role: () => 'f(z)와 원 경로 C',
  name: p => ['14장', 'Cauchy 적분정리와 적분공식'],
  uses: () => ['ccauchy'], params: () => ({}),
  fields: () => [{ k: 'fz', type: 'text', label: 'f(z)', hint: FZ_HINT, presets: FZ_PRESETS, preview: 'cfun' },
    { k: 'cOrder', type: 'seg', label: '적분', options: [['thm', '∮ f dz'], ['0', '∮ f/(z−z₀)'], ['1', '∮ f/(z−z₀)²'], ['2', '∮ f/(z−z₀)³']] },
    { k: 'cz0', type: 'text', label: '점 z₀', presets: [['i', 'i'], ['0', '0'], ['1', '1'], ['1+i', '1 + i'], ['-0.5i', '−0.5i'], ['3', '3 (원 밖)']], preview: 'cnum' },
    { k: 'ca', type: 'text', label: '원의 중심 a', presets: Z_PRESETS, preview: 'cnum' }, { k: 'crad', type: 'text', label: '원의 반지름 r' }],
  stages: () => [
    { id: 'contour', title: '경로와 점 z₀', panel: 'ccontour', md: String.raw`원 $C: |z - a| = r$를 반시계로 돕니다. $f$가 $C$와 그 안에서 해석적이면 $\oint_C f\,dz = 0$ (Cauchy 적분정리), $z_0$이 $C$ 안에 있으면 $\oint_C \frac{f(z)}{(z - z_0)^{n+1}}dz = \frac{2\pi i}{n!}f^{(n)}(z_0)$입니다.` },
    { id: 'deform', title: '경로의 변형', panel: 'cradius', md: String.raw`반지름을 바꿔도 특이점을 넘지 않으면 적분값은 그대로입니다. 원이 $z_0$을 안에 들이는 순간 값이 $0$에서 $\frac{2\pi i}{n!}f^{(n)}(z_0)$으로 바뀝니다.` },
  ],
});
