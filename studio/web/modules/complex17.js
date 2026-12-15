'use strict';
/* 개념 모듈: 17장 등각사상. 주제: 1차 분수 변환(17.2–17.3), 등각성과 확대율(17.1). 17.4의 다른 함수에 의한 사상은 13장 '복소함수와 사상'에서 봅니다. */

/** z평면의 그림(격자 또는 원과 직선)을 점 목록으로 만듭니다. */
function mobiusObjects(kind, Rv) {
  const S = 240, out = [];
  if (kind === 'circles') {
    for (const [r, col] of [[.5, 'a'], [1, 'b'], [2, 'a']]) out.push({ col, pts: Array.from({ length: S + 1 }, (_, j) => [r * Math.cos(2 * PI * j / S), r * Math.sin(2 * PI * j / S)]) });
    for (const [p, q, col] of [[[-4, 0], [4, 0], 'c'], [[0, -4], [0, 4], 'c'], [[-4, 1], [4, 1], 'd']]) out.push({ col, pts: Array.from({ length: S + 1 }, (_, j) => [p[0] + (q[0] - p[0]) * j / S, p[1] + (q[1] - p[1]) * j / S]) });
  } else {
    for (let k = 0; k <= 8; k++) { const c = -Rv + 2 * Rv * k / 8; out.push({ col: 'a', pts: Array.from({ length: S + 1 }, (_, j) => [c, -Rv + 2 * Rv * j / S]) }); out.push({ col: 'b', pts: Array.from({ length: S + 1 }, (_, j) => [-Rv + 2 * Rv * j / S, c]) }); }
  }
  return out;
}
defineConcept({
  id: 'cmobius', ch: '17장', title: '1차 분수 변환 (Möbius 변환)',
  markup: String.raw`**1차 분수 변환**(Möbius 변환)은 다음 꼴의 사상입니다.

$$w = \frac{az + b}{cz + d},\qquad ad - bc \ne 0$$

$w' = \frac{ad - bc}{(cz + d)^2} \ne 0$이므로 $z = -d/c$를 뺀 모든 점에서 등각이고, **원과 직선을 원과 직선으로** 옮깁니다(직선은 반지름이 무한대인 원). 역변환도 1차 분수 변환 $z = \frac{dw - b}{-cw + a}$입니다.

**고정점**은 $w = z$, 즉 $cz^2 + (d - a)z - b = 0$의 해입니다. 세 점과 그 상을 정하면 변환이 하나로 정해집니다.

> 예: $w = \frac{z - i}{z + i}$는 위 반평면 $\mathrm{Im}\,z > 0$을 단위원판 $|w| < 1$로 옮깁니다(실수축 → 단위원).`,
  compute(cfg, R) {
    const [a, b, c, d] = ['ma', 'mb', 'mc', 'md'].map((k, i) => cConst(cfg[k], `계수 ${'abcd'[i]}`)), det = csub(cmul(a, d), cmul(b, c));
    if (cabs(det) < 1e-12) throw new Error('계수: ad − bc ≠ 0이어야 합니다(아니면 상수 함수).');
    const T = z => cdiv(cadd(cmul(a, z), b), cadd(cmul(c, z), d)), objs = mobiusObjects(cfg.mObj, 2);
    for (const o of objs) o.img = o.pts.map(T);
    const mags = objs.flatMap(o => o.img.map(cabs)).filter(isFinite).sort((x, y) => x - y), wHalf = Math.max(1, mags[Math.floor(mags.length * .85)] * 1.15);
    let fixed;
    if (cabs(c) < 1e-12) fixed = cabs(csub(d, a)) < 1e-12 ? [] : [cdiv(b, csub(d, a))];
    else { const B = csub(d, a), disc = csqrt(cadd(cmul(B, B), cmul([4, 0], cmul(c, b)))); fixed = [cdiv(cadd([-B[0], -B[1]], disc), cmul([2, 0], c)), cdiv(csub([-B[0], -B[1]], disc), cmul([2, 0], c))]; if (cabs(csub(fixed[0], fixed[1])) < 1e-9) fixed = [fixed[0]]; }
    const pole = cabs(c) < 1e-12 ? null : cdiv([-d[0], -d[1]], c);
    R.cmobius = { a, b, c, d, det, T, objs, wHalf, fixed, pole, kind: cfg.mObj };
  },
  panels: {
    cmobz(ctx, w, h, C, cfg, R) {
      const Q = R.cmobius, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], Q.kind === 'circles' ? 2.6 : 2.3, ['x', 'y']), cols = { a: C.hot, b: C.blue, c: C.green, d: C.muted };
      for (const o of Q.objs) cPath(ctx, M, o.pts, cols[o.col], 1.8, b);
      if (Q.pole) { dot(ctx, M.X(Q.pole[0]), M.Y(Q.pole[1]), C.ink, C, 5); panelText(ctx, `z = −d/c → ∞`, M.X(Q.pole[0]) + 8, M.Y(Q.pole[1]) + 4, C); }
      for (const f of Q.fixed) { ctx.save(); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(M.X(f[0]), M.Y(f[1]), 7, 0, 2 * PI); ctx.stroke(); ctx.restore(); }
      return { title: `z평면의 ${Q.kind === 'circles' ? '원 |z| = ½, 1, 2와 직선(실수축·허수축·Im z = 1)' : '격자'} (○: 고정점, ●: ∞로 가는 점)`, frame: { b, xr, yr }, probeXY: (x, y) => { const v = Q.T([x, y]); return [`z = ${cText([x, y], 3)}`, `w = ${isFinite(v[0]) ? cText(v, 3) : '∞'}`]; },
        legend: Q.kind === 'circles' ? [['--hot', '|z| = ½, 2'], ['--blue', '|z| = 1'], ['--green', '실수축·허수축'], ['--muted', 'Im z = 1']] : [['--hot', '세로줄'], ['--blue', '가로줄']], probe: x => [['|w|', cabs(Q.T([x, 0]))]] };
    },
    cmobw(ctx, w, h, C, cfg, R) {
      const Q = R.cmobius, full = box(w, h, C), gap = 50 + 20 * C.scale, zw = (full.w - gap) * .4, bz = { ...full, w: zw }, bw = { ...full, l: full.l + zw + gap, w: full.w - zw - gap };
      const Z = planeAxes(ctx, bz, C, [0, 0], Q.kind === 'circles' ? 2.6 : 2.3, ['x', 'y'], false), Wp = planeAxes(ctx, bw, C, [0, 0], Q.wHalf, ['u', 'v']), cols = { a: C.hot, b: C.blue, c: C.green, d: C.muted };
      for (const o of Q.objs) { cPath(ctx, Z.M, o.pts, cols[o.col], 1.3, bz); cPath(ctx, Wp.M, o.img, cols[o.col], 2, bw); }
      for (const f of Q.fixed) for (const [P, bb] of [[Z.M, bz], [Wp.M, bw]]) { ctx.save(); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.X(f[0]), P.Y(f[1]), 7, 0, 2 * PI); ctx.stroke(); ctx.restore(); }
      ctx.fillStyle = C.ink2; ctx.font = `bold ${C.fs}px ${C.font}`; ctx.textAlign = 'center'; ctx.fillText('w = (az+b)/(cz+d)', full.l + zw + gap / 2, full.t + full.h / 2 - 14); ctx.fillText('→', full.l + zw + gap / 2, full.t + full.h / 2 + 8);
      return { title: `원과 직선은 원과 직선으로 (오른쪽 w평면), 고정점 ${Q.fixed.length ? Q.fixed.map(f => cText(f, 3)).join(', ') : '없음'}`, frame: { b: bw, xr: Wp.xr, yr: Wp.yr }, probeXY: (x, y) => [`w = ${cText([x, y], 3)}`],
        legend: Q.kind === 'circles' ? [['--hot', '|z| = ½, 2의 상'], ['--blue', '|z| = 1의 상'], ['--green', '축의 상'], ['--muted', 'Im z = 1의 상']] : [['--hot', '세로줄의 상'], ['--blue', '가로줄의 상']], probe: x => [['|w|', Math.abs(x)]] };
    },
  },
  summary(cfg, R) {
    const Q = R.cmobius;
    return [['1차 분수 변환', `${m(`ad − bc = ${cText(Q.det, 3)} ≠ 0`)}. 고정점 ${Q.fixed.length ? Q.fixed.map(f => m(cText(f, 4))).join(', ') : '없음(평행 이동)'}${Q.pole ? `, ${m(`z = ${cText(Q.pole, 3)}`)}은 ∞로 갑니다` : ''}. 원과 직선이 원과 직선으로 옮겨집니다.`]];
  },
  items: {
    cmobius: { label: '1차 분수 변환', auto: true,
      problem: (cfg, R) => { const Q = R.cmobius; return `$w = \\frac{(${cExactTex(Q.a)})z + (${cExactTex(Q.b)})}{(${cExactTex(Q.c)})z + (${cExactTex(Q.d)})}$의 고정점과 역변환을 구하고, 단위원 $|z| = 1$과 실수축의 상을 설명하시오.`.replace(/\(1\)z/g, 'z').replace(/\(0\)z \+ /g, '').replace(/ \+ \(0\)/g, ''); },
      solution(cfg, R) {
        const Q = R.cmobius, im = t => Q.T(t), u1 = [0, 1, 2].map(k => im([Math.cos(2 * PI * k / 3), Math.sin(2 * PI * k / 3)])), r1 = [-1, 0, 1].map(x => im([x, 0]));
        const circ = pts => { if (pts.some(p => !isFinite(p[0]))) return '직선(∞를 지남)'; const [p1, p2, p3] = pts, ax = p2[0] - p1[0], ay = p2[1] - p1[1], bx = p3[0] - p1[0], by = p3[1] - p1[1], dd = 2 * (ax * by - ay * bx); if (Math.abs(dd) < 1e-9) return '직선'; const cx = p1[0] + (by * (ax * ax + ay * ay) - ay * (bx * bx + by * by)) / dd, cy = p1[1] + (ax * (bx * bx + by * by) - bx * (ax * ax + ay * ay)) / dd; return `중심 $${cText([cx, cy], 3, true)}$, 반지름 $${fmt(Math.hypot(p1[0] - cx, p1[1] - cy), 3)}$인 원`; };
        return [`고정점은 $w = z$, 즉 $cz^2 + (d - a)z - b = 0$의 해: ${Q.fixed.length ? Q.fixed.map(f => `$z = ${cRatTex(f)}$`).join(', ') : '없습니다'}.`,
          `역변환은 $z = \\frac{dw - b}{-cw + a}$입니다.`,
          `1차 분수 변환은 원과 직선을 원과 직선으로 옮기므로 세 점의 상으로 정해집니다. 단위원의 상: ${circ(u1)}. 실수축의 상: ${circ(r1)}.`];
      } },
  },
});
/** 교재의 대표 1차 분수 변환(값은 'a|b|c|d'): 고르면 네 계수가 함께 바뀝니다. */
const MOBIUS_PRESETS = [['1|-i|1|i', '(z − i)/(z + i): 위 반평면 → 단위원판'], ['0|1|1|0', '1/z: 반전'], ['1|1|-1|1', '(z + 1)/(−z + 1)'], ['2|0|0|1', '2z: 확대'], ['1|1|0|1', 'z + 1: 평행 이동'], ['1|-0.5|-0.5|1', '(z − ½)/(1 − ½z): 단위원판 → 단위원판']];
defineTopic({
  id: 'complexMobius', eq: 'complex', domain: 'cmobius',
  role: () => '계수 a, b, c, d',
  name: () => ['17장', '1차 분수 변환 (Möbius 변환)'],
  uses: () => ['cmobius'], params: () => ({}),
  // 계수를 하나씩 예제로 바꾸면 ad − bc = 0이 되기 쉬우므로 계수 칸에는 예제 목록을 두지 않고, 변환 전체를 고르는 목록을 a 칸 위에 둡니다.
  fields: () => [...['ma', 'mb', 'mc', 'md'].map((k, i) => ({ k, type: 'text', label: `계수 ${'abcd'[i]}`, preview: 'cnum', ...(i ? {} : { presets: MOBIUS_PRESETS, hint: '예제를 고르면 a, b, c, d가 함께 바뀝니다.' }) })),
    { k: 'mObj', type: 'seg', label: 'z평면의 그림', options: [['grid', '격자'], ['circles', '원과 직선']] }],
  stages: () => [
    { id: 'z', title: 'z평면', panel: 'cmobz', md: String.raw`$w = \frac{az + b}{cz + d}$ ($ad - bc \ne 0$). $z = -d/c$는 $\infty$로 갑니다.` },
    { id: 'w', title: '원과 직선의 상', panel: 'cmobw', md: String.raw`1차 분수 변환은 원과 직선을 원과 직선으로 옮기고, $w' = \frac{ad - bc}{(cz + d)^2} \ne 0$이어서 등각입니다.` },
  ],
});

/* ── 17.1 등각성과 확대율 ─────────────────────────── */
defineConcept({
  id: 'cconf', ch: '17장', title: '등각사상: 각의 보존과 확대율',
  markup: String.raw`해석함수 $w = f(z)$는 $f'(z_0) \ne 0$인 점 $z_0$에서 **등각**입니다: $z_0$에서 만나는 두 곡선 사이의 각이 크기와 방향 그대로 $w$평면에서도 유지됩니다.

$z_0$ 근처의 작은 모양은 $f'(z_0)$배가 됩니다: **확대율** $|f'(z_0)|$배로 커지고 **회전** $\arg f'(z_0)$만큼 돕니다.

$$f(z_0 + \Delta z) \approx f(z_0) + f'(z_0)\,\Delta z$$

> $f'(z_0) = 0$인 임계점에서는 등각이 아닙니다. 예를 들어 $w = z^2$의 $z_0 = 0$에서는 각이 2배가 됩니다($f^{(k)}(z_0)$이 처음 0이 아닌 $k$에 대해 $k$배).`,
  compute(cfg, R) {
    const F = cFunction({ ...cfg, cR: '1' }), z0 = cConst(cfg.cf0, '점 z₀'), w0 = F.fn(z0);
    if (!isFinite(w0[0])) throw new Error('점 z₀에서 f가 정의되지 않습니다.');
    const d = cDeriv(F.fn, z0), s = .3 * Math.max(.2, Math.min(1, cabs(z0) || 1)), S = 60;
    let k = 1; if (cabs(d) < 1e-6) { for (k = 2; k <= 6; k++) if (cabs(cDerivN(F, z0, k)) > 1e-6) break; }
    const grid = []; for (let i = -2; i <= 2; i++) { grid.push({ col: 'a', pts: Array.from({ length: S + 1 }, (_, j) => cadd(z0, [i * s / 2, -s + 2 * s * j / S])) }); grid.push({ col: 'b', pts: Array.from({ length: S + 1 }, (_, j) => cadd(z0, [-s + 2 * s * j / S, i * s / 2])) }); }
    const rays = [0, PI / 4].map(t => Array.from({ length: S + 1 }, (_, j) => cadd(z0, [s * 1.4 * j / S * Math.cos(t), s * 1.4 * j / S * Math.sin(t)])));
    for (const g of grid) g.img = g.pts.map(F.fn);
    const rimg = rays.map(r => r.map(F.fn));
    R.cconf = { F, z0, w0, d, k, s, grid, rays, rimg };
  },
  panels: {
    cconfz(ctx, w, h, C, cfg, R) {
      const Q = R.cconf, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, Q.z0, Q.s * 2, ['x', 'y']);
      for (const g of Q.grid) cPath(ctx, M, g.pts, g.col === 'a' ? C.hot : C.blue, 1.5, b);
      cPath(ctx, M, Q.rays[0], C.green, 3, b); cPath(ctx, M, Q.rays[1], C.ink, 3, b); dot(ctx, M.X(Q.z0[0]), M.Y(Q.z0[1]), C.ink, C, 4);
      return { title: `z₀ = ${cText(Q.z0, 3)} 근처: 작은 격자와 각 45°로 만나는 두 반직선`, frame: { b, xr, yr }, probeXY: planeProbe(Q.F),
        legend: [['--green', '반직선 (각 0)'], ['--ink', '반직선 (각 45°)'], ['--hot', '세로줄'], ['--blue', '가로줄']], probe: x => [['Re f(x)', Q.F.fn([x, Q.z0[1]])[0]]] };
    },
    cconfw(ctx, w, h, C, cfg, R) {
      const Q = R.cconf, pts = [...Q.grid.flatMap(g => g.img), ...Q.rimg.flat()].filter(p => isFinite(p[0])), half = Math.max(1e-6, ...pts.map(p => cabs(csub(p, Q.w0)))) * 1.15;
      const b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, Q.w0, half, ['u', 'v']);
      for (const g of Q.grid) cPath(ctx, M, g.img, g.col === 'a' ? C.hot : C.blue, 1.5, b);
      cPath(ctx, M, Q.rimg[0], C.green, 3, b); cPath(ctx, M, Q.rimg[1], C.ink, 3, b); dot(ctx, M.X(Q.w0[0]), M.Y(Q.w0[1]), C.ink, C, 4);
      return { title: Q.k === 1 ? `상: 각은 45° 그대로, 확대율 |f′(z₀)| = ${fmt(cabs(Q.d), 4)}, 회전 arg f′(z₀) = ${fmt(carg(Q.d), 4)}` : `f′(z₀) = 0 (임계점): 각이 ${Q.k}배(45° → ${45 * Q.k}°)가 되어 등각이 아님`, frame: { b, xr, yr }, probeXY: (x, y) => [`w = ${cText([x, y], 3)}`],
        legend: [['--green', '반직선 0의 상'], ['--ink', '반직선 45°의 상'], ['--hot', '세로줄의 상'], ['--blue', '가로줄의 상']], probe: x => [['Re', x]] };
    },
  },
  summary(cfg, R) {
    const Q = R.cconf;
    return [['등각사상', Q.k === 1 ? `${m(`f′(z₀) = ${cText(Q.d, 4)}`)} ≠ 0이므로 등각입니다. 작은 모양이 ${m(fmt(cabs(Q.d), 4))}배로 커지고 ${m(fmt(carg(Q.d), 4))} 라디안 돕니다.` : `${m('f′(z₀) = 0')}인 임계점이라 각이 ${Q.k}배가 됩니다.`]];
  },
  items: {
    cconf: { label: '등각성과 확대율', auto: true,
      problem: (cfg, R) => `$w = ${prettyC(R.cconf.F.src)}$가 $z_0 = ${cExactTex(R.cconf.z0)}$에서 등각인지 판정하고, 확대율과 회전각을 구하시오.`,
      solution(cfg, R) {
        const Q = R.cconf, c = zCoeffs(Q.F), dTex = c ? cRatTex(cDerivN(Q.F, Q.z0, 1)) : `\\approx ${cText(Q.d, 4, true)}`;
        return Q.k === 1 ? [`$f'(z_0) = ${dTex}$이고 $0$이 아니므로 $z_0$에서 등각입니다.`, `확대율은 $|f'(z_0)| = ${fmt(cabs(Q.d), 4)}$, 회전각은 $\\arg f'(z_0) = ${fmt(carg(Q.d), 4)}$입니다. $z_0$ 근처의 작은 모양이 이만큼 커지고 돕니다.`]
          : [`$f'(z_0) = 0$이므로 $z_0$은 임계점이고 등각이 아닙니다.`, `처음으로 0이 아닌 도함수가 $f^{(${Q.k})}(z_0)$이므로 $z_0$에서 만나는 곡선 사이의 각은 ${Q.k}배가 됩니다.`];
      } },
  },
});
defineTopic({
  id: 'complexConformal', eq: 'complex', domain: 'cconf',
  role: () => 'f(z)와 점 z₀',
  name: () => ['17장', '등각사상: 각의 보존과 확대율'],
  uses: () => ['cconf'], params: () => ({}),
  fields: () => [{ k: 'fz', type: 'text', label: 'f(z)', hint: FZ_HINT, presets: FZ_PRESETS, preview: 'cfun' }, { k: 'cf0', type: 'text', label: '점 z₀', presets: Z_PRESETS, preview: 'cnum' }],
  stages: () => [
    { id: 'z', title: 'z₀ 근처의 모양', panel: 'cconfz', md: String.raw`$z_0$에서 만나는 두 곡선(반직선)과 작은 격자를 준비합니다.` },
    { id: 'w', title: '상: 각과 확대율', panel: 'cconfw', md: String.raw`$f'(z_0) \ne 0$이면 각이 보존되고 작은 모양은 $|f'(z_0)|$배로 커지며 $\arg f'(z_0)$만큼 돕니다.` },
  ],
});
