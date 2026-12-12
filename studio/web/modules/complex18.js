'use strict';
/* 개념 모듈: 18장 복소해석과 포텐셜 이론. 주제: 복소 포텐셜(정전기장·흐름·열, 18.1–18.4), Poisson 적분 공식과 평균값 성질(18.5–18.6). */

/** 계수를 분수 또는 p/(qπ) 꼴(가능하면)로 TeX에 씁니다. */
const coefPiTex = v => { const r = ratTex(v, 200); if (!/\./.test(r)) return r; const fr = fracOf(v * PI); if (fr) { const [p, q] = fr; return `${p < 0 ? '-' : ''}\\frac{${Math.abs(p)}}{${q === 1 ? '' : q}\\pi}`; } return fmt(v, 4).replace('−', '-'); };
const PHYS = {
  elec: { name: '정전기장', phi: '전위 Φ (등전위선)', psi: '전기력선 Ψ', vec: '전기장 E', note: '등전위선 Φ = c와 전기력선 Ψ = c가 직각으로 만납니다.' },
  flow: { name: '유체 흐름', phi: '속도 포텐셜 Φ', psi: '유선 Ψ (흐르는 길)', vec: '속도 V = conj F′', note: '유체는 유선 Ψ = c를 따라 흐르고, 속도는 V = \\overline{F′(z)}입니다.' },
  heat: { name: '정상 상태 열', phi: '온도 Φ (등온선)', psi: '열흐름선 Ψ', vec: '열흐름', note: '열은 등온선 Φ = c에 수직인 열흐름선 Ψ = c를 따라 흐릅니다.' },
};
const POT_KNOWN = {
  'z': ['x', 'y', '균일한 흐름(오른쪽으로)'], 'Ln(z)': ['\\ln r', '\\theta', '원점의 샘(source)·선전하'], '-i*Ln(z)': ['\\theta', '-\\ln r', '원점 둘레의 소용돌이(vortex)'],
  'z+1/z': ['x + \\frac{x}{x^2 + y^2}', 'y - \\frac{y}{x^2 + y^2}', '원기둥(|z| = 1)을 돌아가는 흐름'], '1/z': ['\\frac{x}{x^2 + y^2}', '-\\frac{y}{x^2 + y^2}', '쌍극자'], 'z^2': ['x^2 - y^2', '2xy', '모서리(직각 벽) 흐름'],
};
defineConcept({
  id: 'cpot', ch: '18장', title: '복소 포텐셜',
  markup: String.raw`2차원 정전기장, 비압축성 흐름, 정상 상태 열전도의 **포텐셜** $\Phi$는 라플라스 방정식 $\nabla^2\Phi = 0$을 따르는 조화함수입니다. 켤레 조화함수 $\Psi$와 묶은 해석함수를 **복소 포텐셜**이라 합니다.

$$F(z) = \Phi(x, y) + i\Psi(x, y)$$

$\Phi = c$(등전위선·등온선)와 $\Psi = c$(전기력선·유선·열흐름선)는 직각으로 만납니다. 흐름에서는 속도가 $V = \overline{F'(z)}$입니다.

- $F = z$: 균일한 흐름, $F = \mathrm{Ln}\,z$: 샘(선전하), $F = -i\,\mathrm{Ln}\,z$: 소용돌이
- $F = z + \frac{1}{z}$: 원기둥을 돌아가는 흐름 ($|z| = 1$이 유선 $\Psi = 0$)

> 복잡한 영역의 문제는 등각사상으로 간단한 영역(띠, 반평면)으로 옮겨 풀고 되돌립니다(18.2).`,
  compute(cfg, R) {
    const F = cFunction({ ...cfg, fz: cfg.pF, cR: cfg.pR }), Rr = F.R, n = 100, xs = Array.from({ length: n + 1 }, (_, i) => -Rr + 2 * Rr * i / n);
    const P = xs.map(x => xs.map(y => F.fn([x, y])[0])), Q = xs.map(x => xs.map(y => F.fn([x, y])[1]));
    const lv = M => { const f = M.flat().filter(isFinite).sort((a, b) => a - b), lo = f[Math.floor(f.length * .04)] ?? -1, hi = f[Math.floor(f.length * .96)] ?? 1; return Array.from({ length: 15 }, (_, k) => lo + (hi - lo) * (k + .5) / 15); };
    const lp = lv(P), lq = lv(Q);
    R.cpot = { F, phys: PHYS[cfg.pPhys] ?? PHYS.flow, segP: lp.map(L => contourSegs(P, xs, xs, L)), segQ: lq.map(L => contourSegs(Q, xs, xs, L)) };
  },
  panels: {
    cpcont(ctx, w, h, C, cfg, R) {
      const Q = R.cpot, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], Q.F.R, ['x', 'y']);
      ctx.save(); ctx.beginPath(); ctx.rect(b.l, b.t, b.w, b.h); ctx.clip();
      for (const [segs, col, wd] of [[Q.segP, C.hot, 1.4], [Q.segQ, C.blue, 2]]) { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath(); for (const L of segs) for (const [p, q] of L) { if (Math.hypot(M.X(p[0]) - M.X(q[0]), M.Y(p[1]) - M.Y(q[1])) > 40) continue; ctx.moveTo(M.X(p[0]), M.Y(p[1])); ctx.lineTo(M.X(q[0]), M.Y(q[1])); } ctx.stroke(); }
      ctx.restore();
      return { title: `${Q.phys.name}: F(z) = ${Q.F.src} — 주황 ${Q.phys.phi}, 파랑 ${Q.phys.psi} (직각으로 만남)`, frame: { b, xr, yr }, probeXY: (x, y) => { const v = Q.F.fn([x, y]); return [`z = ${cText([x, y], 3)}`, `Φ = ${fmt(v[0], 4)}, Ψ = ${fmt(v[1], 4)}`]; },
        legend: [['--hot', Q.phys.phi], ['--blue', Q.phys.psi]], probe: x => [['Φ(x, 0)', Q.F.fn([x, 0])[0]], ['Ψ(x, 0)', Q.F.fn([x, 0])[1]]].filter(([, v]) => isFinite(v)) };
    },
    cpvec(ctx, w, h, C, cfg, R) {
      const Q = R.cpot, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], Q.F.R, ['x', 'y']);
      ctx.save(); ctx.beginPath(); ctx.rect(b.l, b.t, b.w, b.h); ctx.clip(); ctx.strokeStyle = C.blue; ctx.globalAlpha = .35; ctx.lineWidth = 1.2; ctx.beginPath();
      for (const L of Q.segQ) for (const [p, q] of L) { if (Math.hypot(M.X(p[0]) - M.X(q[0]), M.Y(p[1]) - M.Y(q[1])) > 40) continue; ctx.moveTo(M.X(p[0]), M.Y(p[1])); ctx.lineTo(M.X(q[0]), M.Y(q[1])); }
      ctx.stroke(); ctx.globalAlpha = 1; ctx.restore();
      const G = 15, cell = 2 * Q.F.R / G, sp = Math.abs(M.X(cell) - M.X(0)) * .42, vals = [];
      for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { const z = [-Q.F.R + cell * (i + .5), -Q.F.R + cell * (j + .5)], v = cconj(cDeriv(Q.F.fn, z)); if (isFinite(v[0]) && isFinite(v[1])) vals.push([z, v]); }
      const mags = vals.map(([, v]) => cabs(v)).sort((a, b) => a - b), ref = mags[Math.floor(mags.length * .8)] || 1;
      for (const [z, v] of vals) { const a = cabs(v); if (!a) continue; const len = sp * Math.min(1.4, a / ref), u = [v[0] / a, v[1] / a], tip = [z[0] + u[0] * len / (Math.abs(M.X(1) - M.X(0))), z[1] + u[1] * len / (Math.abs(M.X(1) - M.X(0)))]; cArrow(ctx, M, C, z, tip, C.hot, '', 1.6); }
      return { title: `${Q.phys.vec} 방향(화살표, 길이 ∝ 세기)과 ${Q.phys.psi}`, frame: { b, xr, yr }, probeXY: (x, y) => { const v = cconj(cDeriv(Q.F.fn, [x, y])); return [`z = ${cText([x, y], 3)}`, `${Q.phys.vec.split(' ')[0]} = ${cText(v, 3)}, 세기 ${fmt(cabs(v), 3)}`]; },
        legend: [['--hot', Q.phys.vec], ['--blue', Q.phys.psi, true]], probe: x => [['|F′(x)|', cabs(cDeriv(Q.F.fn, [x, 1e-9]))]].filter(([, v]) => isFinite(v)) };
    },
  },
  summary(cfg, R) {
    const Q = R.cpot, k = POT_KNOWN[String(Q.F.src).replace(/\s+/g, '')];
    return [['복소 포텐셜', `${m(`F(z) = ${Q.F.src}`)}${k ? `: ${k[2]}` : ''}. ${Q.phys.note.replace(/\\overline\{F′\(z\)\}/, 'conj F′(z)')}`]];
  },
  items: {
    cpot: { label: '복소 포텐셜', auto: true,
      problem: (cfg, R) => `복소 포텐셜 $F(z) = ${prettyC(R.cpot.F.src)}$에 대해 $\\Phi = \\mathrm{Re}\\,F$, $\\Psi = \\mathrm{Im}\\,F$를 구하고, ${R.cpot.phys.name}으로 보았을 때 $\\Phi = c$와 $\\Psi = c$의 뜻을 설명하시오.`,
      solution(cfg, R) {
        const Q = R.cpot, k = POT_KNOWN[String(Q.F.src).replace(/\s+/g, '')], out = [];
        if (Q.F.poly) { const { u, v } = polyUV(Q.F.poly); out.push(`$z = x + iy$를 넣으면 $\\Phi = ${polyTexXY(u)}$, $\\Psi = ${polyTexXY(v)}$입니다.`); }
        else if (k) out.push(`$\\Phi = ${k[0]}$, $\\Psi = ${k[1]}$입니다 ($z = re^{i\\theta}$). ${k[2]}을 나타냅니다.`);
        else out.push('$\\Phi$, $\\Psi$를 그래프의 등고선으로 봅니다.');
        out.push(`$F$가 해석적이므로 $\\Phi$, $\\Psi$는 조화함수($\\nabla^2\\Phi = \\nabla^2\\Psi = 0$)이고, $\\Phi = c$와 $\\Psi = c$는 직각으로 만납니다.`);
        out.push({ elec: '$\\Phi = c$는 등전위선, $\\Psi = c$는 전기력선입니다.', flow: '$\\Psi = c$는 유선(유체가 흐르는 길)이고 속도는 $V = \\overline{F\'(z)}$입니다.', heat: '$\\Phi = c$는 등온선, $\\Psi = c$는 열이 흐르는 선입니다.' }[cfg.pPhys] ?? '');
        return out;
      } },
  },
});
defineTopic({
  id: 'complexPotential', eq: 'complex', domain: 'cpot',
  role: () => '복소 포텐셜 F(z)',
  name: () => ['18장', '복소 포텐셜 (정전기장·흐름·열)'],
  uses: () => ['cpot'], params: () => ({}),
  fields: () => [{ k: 'pF', type: 'text', label: '복소 포텐셜 F(z)', hint: FZ_HINT, presets: [['z', 'z (균일한 흐름)'], ['Ln(z)', 'Ln z (샘·선전하)'], ['-i*Ln(z)', '−i Ln z (소용돌이)'], ['z+1/z', 'z + 1/z (원기둥 둘레 흐름)'], ['1/z', '1/z (쌍극자)'], ['z^2', 'z² (모서리 흐름)'], ['Ln((z-1)/(z+1))', 'Ln((z−1)/(z+1)) (두 선전하)']], preview: 'cfun' },
    { k: 'pPhys', type: 'seg', label: '해석', options: [['elec', '정전기장'], ['flow', '유체 흐름'], ['heat', '열']] }, { k: 'pR', type: 'text', label: '보는 범위 R (|x|, |y| ≤ R)' }],
  stages: () => [
    { id: 'lines', title: '등전위선과 유선', panel: 'cpcont', md: String.raw`$F = \Phi + i\Psi$. $\Phi = c$와 $\Psi = c$는 직각으로 만나는 두 곡선족입니다.` },
    { id: 'field', title: '벡터장', panel: 'cpvec', md: String.raw`흐름의 속도(또는 전기장의 방향)는 $V = \overline{F'(z)}$로 구합니다. 화살표는 유선을 따라갑니다.` },
  ],
});

/* ── 18.5–18.6 Poisson 적분 공식, 평균값 성질 ───────── */
defineConcept({
  id: 'cpoisson', ch: '18장', title: 'Poisson 적분 공식과 조화함수의 성질',
  markup: String.raw`단위원판에서 경계값 $\Phi(1, \phi) = f(\phi)$가 주어지면 원판 안의 조화함수(포텐셜)는 **Poisson 적분 공식**으로 정해집니다.

$$\Phi(r, \theta) = \frac{1}{2\pi}\int_0^{2\pi}\frac{1 - r^2}{1 - 2r\cos(\theta - \phi) + r^2}f(\phi)\,d\phi = a_0 + \sum_{n=1}^{\infty} r^n(a_n\cos n\theta + b_n\sin n\theta)$$

여기서 $a_n$, $b_n$은 $f$의 Fourier 계수입니다(11장).

**평균값 성질:** 원의 중심에서의 값은 원 위 값의 평균입니다: $\Phi(0) = \frac{1}{2\pi}\int_0^{2\pi} f(\phi)\,d\phi = a_0$. **최대값 원리:** 조화함수의 최대·최솟값은 경계에서만 나옵니다.

> 그래프 ①은 원판 안의 $\Phi$(색), ②는 반지름별 원 위의 값입니다. 안으로 갈수록 $r^n$ 때문에 높은 차수가 사라져 매끈해집니다.`,
  compute(cfg, R) {
    let c; try { c = compile(String(cfg.pb).replace(/\bphi\b/g, 'x').replace(/\btheta\b/g, 'x')); } catch (e) { throw new Error(`경계값 f(φ): ${e.message}`); }
    const f = x => c.fn(x, { L: PI }), M = 2048, Nn = 40, a = new Float64Array(Nn + 1), bb = new Float64Array(Nn + 1);
    const vs = Array.from({ length: M }, (_, j) => f(2 * PI * (j + .5) / M));
    if (vs.some(v => !isFinite(v))) throw new Error('경계값 f(φ): 0 ≤ φ < 2π에서 값이 정의되지 않는 점이 있습니다.');
    for (let n = 0; n <= Nn; n++) { let sa = 0, sb = 0; for (let j = 0; j < M; j++) { const t = 2 * PI * (j + .5) / M; sa += vs[j] * Math.cos(n * t); sb += vs[j] * Math.sin(n * t); } a[n] = sa / M * (n ? 2 : 1); bb[n] = sb / M * 2; }
    const Phi = (r, t) => { let s = a[0], p = 1; for (let n = 1; n <= Nn; n++) { p *= r; s += p * (a[n] * Math.cos(n * t) + bb[n] * Math.sin(n * t)); } return s; };
    const lo = Math.min(...vs), hi = Math.max(...vs);
    R.cpoisson = { f, a, b: bb, Phi, lo, hi, mean: a[0] };
  },
  panels: {
    cpdisk(ctx, w, h, C, cfg, R) {
      const Q = R.cpoisson, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [0, 0], 1.15, ['x', 'y']);
      const G = 110, off = document.createElement('canvas'); off.width = G; off.height = G; const c2 = off.getContext('2d'), img = c2.createImageData(G, G), mid = (Q.lo + Q.hi) / 2, sc = (Q.hi - Q.lo) / 2 || 1;
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = (i + .5) / G * 2 - 1, y = 1 - (j + .5) / G * 2, r = Math.hypot(x, y), k = 4 * (j * G + i); if (r > 1) continue; const s = Math.max(-1, Math.min(1, (Q.Phi(r, Math.atan2(y, x)) - mid) / sc)), col = s < 0 ? mix([246, 246, 246], [31, 95, 208], -s) : mix([246, 246, 246], [207, 74, 18], s); img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255; }
      c2.putImageData(img, 0, 0); const r1 = Math.abs(M.X(1) - M.X(0)); ctx.drawImage(off, M.X(-1), M.Y(1), 2 * r1, 2 * r1);
      ctx.save(); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(M.X(0), M.Y(0), r1, 0, 2 * PI); ctx.stroke(); ctx.restore();
      dot(ctx, M.X(0), M.Y(0), C.ink, C, 4); panelText(ctx, `Φ(0) = ${fmt(Q.mean, 4)}`, M.X(0) + 8, M.Y(0) + 4, C);
      return { title: `원판 안의 포텐셜 Φ(r, θ) (주황 높음·파랑 낮음), 중심값 = 경계값의 평균 ${fmt(Q.mean, 4)}`, frame: { b, xr, yr }, probeXY: (x, y) => { const r = Math.hypot(x, y); return [`z = ${cText([x, y], 3)}`, r <= 1 ? `Φ = ${fmt(Q.Phi(r, Math.atan2(y, x)), 4)}` : '원판 밖']; },
        legend: [['--hot', 'Φ 높음'], ['--blue', 'Φ 낮음']], probe: x => [['Φ(x, 0)', Math.abs(x) <= 1 ? Q.Phi(Math.abs(x), x < 0 ? PI : 0) : NaN]] };
    },
    cpprof(ctx, w, h, C, cfg, R) {
      const Q = R.cpoisson, b = box(w, h, C), xr = rangeX([0, 2 * PI], R), pad = Math.max(.1, (Q.hi - Q.lo) * .15), yr = rangeY([Q.lo - pad, Q.hi + pad], R), M = axes(ctx, b, xr, yr, C, { xTicks: piTicks(xr, PI, PI / 2) });
      const rs = [[1, C.ink], [.75, C.hot], [.5, C.green], [.25, C.blue]];
      curve(ctx, Q.f, b, xr, M, C.muted, 1.5, [], [6, 5]);
      for (const [r, col] of rs) curve(ctx, t => r === 1 ? Q.f(t) : Q.Phi(r, t), b, xr, M, col, r === 1 ? 2.5 : 2);
      ctx.save(); ctx.strokeStyle = C.ink2; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(b.l, M.Y(Q.mean)); ctx.lineTo(b.l + b.w, M.Y(Q.mean)); ctx.stroke(); ctx.restore();
      panelText(ctx, '가로축: 각 θ', b.l + b.w - 6, b.t + 2, C, 'right');
      return { title: `반지름별 원 위의 Φ: r = 1(경계 f), ¾, ½, ¼ — 안으로 갈수록 평균 ${fmt(Q.mean, 3)}(점선)으로 매끈해짐`, frame: { b, xr, yr },
        legend: [['--ink', 'r = 1 (경계)'], ['--hot', 'r = ¾'], ['--green', 'r = ½'], ['--blue', 'r = ¼'], ['--ink2', '평균 Φ(0)', true]], probe: t => rs.map(([r]) => [`r=${r}`, r === 1 ? Q.f(t) : Q.Phi(r, t)]) };
    },
  },
  summary(cfg, R) {
    const Q = R.cpoisson;
    return [['Poisson 적분', `중심값 ${m(`Φ(0) = ${fmt(Q.mean, 4)}`)} = 경계값의 평균(평균값 성질). 원판 안의 Φ는 경계의 최솟값 ${m(fmt(Q.lo, 3))}과 최댓값 ${m(fmt(Q.hi, 3))} 사이에 있습니다(최대값 원리).`]];
  },
  items: {
    cpoisson: { label: 'Poisson 적분', auto: true,
      problem: (cfg) => `단위원판의 경계에서 포텐셜이 $\\Phi(1, \\phi) = ${prettyExpr(String(cfg.pb).replace(/\bphi\b/g, 'x')).replace(/x/g, '\\phi')}$ ($0 \\le \\phi < 2\\pi$)일 때 원판 안의 포텐셜 $\\Phi(r, \\theta)$를 급수로 구하고, 중심에서의 값을 구하시오.`,
      solution(cfg, R) {
        const Q = R.cpoisson, terms = [];
        for (let n = 1; n <= 7 && terms.length < 4; n++) { if (Math.abs(Q.a[n]) > 1e-8) terms.push(`${coefPiTex(Q.a[n])}r^{${n}}\\cos ${n}\\theta`); if (Math.abs(Q.b[n]) > 1e-8) terms.push(`${coefPiTex(Q.b[n])}r^{${n}}\\sin ${n}\\theta`); }
        return ['Poisson 적분 공식은 경계값의 Fourier 급수에 $r^n$을 곱한 것과 같습니다: $\\Phi(r, \\theta) = a_0 + \\sum r^n(a_n\\cos n\\theta + b_n\\sin n\\theta)$.',
          `$a_0 = \\frac{1}{2\\pi}\\int_0^{2\\pi} f\\,d\\phi \\approx ${fmt(Q.mean, 4).replace('−', '-')}$이고, $$\\Phi(r, \\theta) \\approx ${fmt(Q.mean, 4).replace('−', '-')} + ${terms.join(' + ').replace(/\+ -/g, '- ') || '0'} + \\cdots$$`,
          `평균값 성질에 의해 중심의 값은 $\\Phi(0) = a_0 \\approx ${fmt(Q.mean, 4).replace('−', '-')}$로 경계값의 평균입니다. 최대값 원리에 의해 원판 안의 값은 경계의 최솟값과 최댓값 사이에 있습니다.`];
      } },
  },
});
defineTopic({
  id: 'complexPoisson', eq: 'complex', domain: 'cpoisson',
  role: () => '원판 경계의 포텐셜 f(φ)',
  name: () => ['18장', 'Poisson 적분 공식과 평균값 성질'],
  uses: () => ['cpoisson'], params: () => ({}),
  fields: () => [{ k: 'pb', type: 'text', label: '경계값 f(φ), 0 ≤ φ < 2π', hint: 'phi(또는 x)로 씁니다. 예: phi < pi ? 1 : 0, cos(phi), sin(phi)^3', presets: [['phi < pi ? 1 : 0', '위 반원 1, 아래 0'], ['cos(phi)', 'cos φ'], ['sin(phi)^3', 'sin³φ'], ['abs(phi - pi)', '|φ − π|'], ['cos(2*phi) + 1', '1 + cos 2φ']] }],
  stages: () => [
    { id: 'disk', title: '원판 안의 포텐셜', panel: 'cpdisk', md: String.raw`$\Phi(r, \theta) = \frac{1}{2\pi}\int_0^{2\pi}\frac{1 - r^2}{1 - 2r\cos(\theta - \phi) + r^2}f(\phi)\,d\phi$` },
    { id: 'profile', title: '평균값 성질', panel: 'cpprof', md: String.raw`$\Phi(0) = \frac{1}{2\pi}\int_0^{2\pi} f\,d\phi$ (평균값 성질). 조화함수의 최대·최솟값은 경계에서 나옵니다(최대값 원리).` },
  ],
});
