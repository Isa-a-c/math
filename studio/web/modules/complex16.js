'use strict';
/* 개념 모듈: 16장 Laurent 급수, 유수 적분. 주제: Laurent 급수와 특이점(16.1–16.2), 유수 적분(16.3), 실적분(16.4). */

/* ── 공통: 극 찾기, 유수, 값의 글 ─────────────────── */
/** 사각형 [c ± half] 안의 극(1/f의 영점)을 찾습니다. keep(z)로 걸러 냅니다. */
function findPoles(fn, center, half, keep = () => true) {
  const G = 36, g = z => { const v = fn(z); return isFinite(v[0]) && isFinite(v[1]) ? cdiv([1, 0], v) : [0, 0]; }, found = [];
  for (let i = 0; i <= G; i++) for (let j = 0; j <= G; j++) {
    let z = [center[0] - half + 2 * half * (i + .37) / (G + 1), center[1] - half + 2 * half * (j + .41) / (G + 1)];
    for (let it = 0; it < 50; it++) {
      const gz = g(z), h = 1e-6 * Math.max(1, cabs(z)), d = cdiv(csub(g(cadd(z, [h, 0])), g(csub(z, [h, 0]))), [2 * h, 0]);
      if (cabs(gz) < 1e-13) break;
      if (!cabs(d) || !isFinite(d[0])) { z = [NaN, NaN]; break; }
      const step = cdiv(gz, d); z = csub(z, step);
      if (cabs(step) < 1e-13 * Math.max(1, cabs(z))) break;
    }
    if (!isFinite(z[0]) || Math.abs(z[0] - center[0]) > half || Math.abs(z[1] - center[1]) > half) continue;
    const f1 = fn(cadd(z, [1e-7, 0]));
    if (!(cabs(g(z)) < 1e-8) || (isFinite(f1[0]) && cabs(f1) < 1e4)) continue;
    const zr = z.map(v => Math.abs(v) < 1e-9 ? 0 : Math.round(v * 1e9) / 1e9);
    if (keep(zr) && !found.some(p => cabs(csub(p, zr)) < 1e-5)) found.push(zr);
    if (found.length > 12) break;
  }
  return found;
}
/** 극 p의 유수(작은 원 위 적분)와 차수(|f|가 줄어드는 빠르기). */
function residueAt(fn, p, others = []) {
  const near = Math.min(1, ...others.filter(q => cabs(csub(q, p)) > 1e-9).map(q => cabs(csub(q, p)) / 3)), rho = Math.min(.05 * Math.max(1, cabs(p)), near);
  const v = circleIntegral(fn, p, rho, 512), res = [v[1] / (2 * PI), -v[0] / (2 * PI)];   // v/(2πi)
  const d1 = 1e-3 * rho, d2 = 1e-4 * rho, m = Math.round(Math.log(cabs(fn(cadd(p, [d2, d2]))) / cabs(fn(cadd(p, [d1, d1])))) / Math.log(10));
  return { p, res: res.map(x => Math.abs(x) < 1e-11 ? 0 : x), order: Math.max(1, Math.min(9, m || 1)) };
}
/** 분모 maxDen 이하의 분수 [p, q]로 나타나면 그것을, 아니면 null. */
function fracOf(v, maxDen = 200) { for (let d = 1; d <= maxDen; d++) { const q = Math.round(v * d); if (q && Math.abs(q / d - v) < 1e-9 * Math.max(1, Math.abs(v))) return [q, d]; } return null; }
/** 실수 값을 (p/q)π 또는 pπ/(q√k) 꼴(가능하면)로 TeX에 씁니다. */
function valTex(I) {
  if (Math.abs(I) < 1e-10) return '0';
  for (const [k, s] of [[1, ''], [2, '\\sqrt{2}'], [3, '\\sqrt{3}'], [5, '\\sqrt{5}'], [6, '\\sqrt{6}'], [7, '\\sqrt{7}']]) {
    const fr = fracOf(I * Math.sqrt(k) / PI);
    if (!fr) continue;
    const [q, d] = fr, sg = q < 0 ? '-' : '', num = `${Math.abs(q) === 1 ? '' : Math.abs(q)}\\pi`, den = `${d === 1 ? '' : d}${s}`;
    return den ? `${sg}\\frac{${num}}{${den}}` : `${sg}${num}`;
  }
  return fmt(I, 6).replace('−', '-');
}

/* ── 16.1–16.2 Laurent 급수와 특이점 ─────────────── */
defineConcept({
  id: 'claurent', ch: '16장', title: 'Laurent 급수와 특이점',
  markup: String.raw`$f$가 원환 $r_1 < |z - z_0| < r_2$에서 해석적이면 음의 거듭제곱까지 포함한 **Laurent 급수**로 나타납니다.

$$f(z) = \sum_{n=0}^{\infty} a_n(z - z_0)^n + \sum_{n=1}^{\infty}\frac{b_n}{(z - z_0)^n},\qquad c_n = \frac{1}{2\pi i}\oint_C \frac{f(z)}{(z - z_0)^{n+1}}\,dz$$

음의 거듭제곱 부분을 **주요부**라 하며, $z_0$이 고립 특이점일 때 주요부로 특이점을 나눕니다.

- 주요부가 없음: 없앨 수 있는 특이점(또는 해석적인 점)
- 주요부가 $b_m/(z - z_0)^m$에서 끝남: $m$차 **극**
- 주요부가 끝없이 이어짐: **진성 특이점** (예: $e^{1/z}$의 $z = 0$)

> $b_1 = c_{-1}$을 **유수** $\mathrm{Res}_{z = z_0} f$라 합니다. 그래프의 막대는 $n = -10, \ldots, 10$의 $c_n$이고, 왼쪽(음의 $n$)이 주요부입니다.`,
  compute(cfg, R) {
    const F = cFunction({ ...cfg, cR: '1' }), z0 = cConst(cfg.lz0, '중심 z₀'), rho = positive(cfg, 'lrho', '원의 반지름 ρ', 1);
    if (!(rho > 0)) throw new Error('원의 반지름 ρ: 양수여야 합니다.');
    const N = 1024, fs = Array.from({ length: N }, (_, j) => F.fn(cadd(z0, [rho * Math.cos(2 * PI * j / N), rho * Math.sin(2 * PI * j / N)])));
    if (fs.some(v => !isFinite(v[0]) || !isFinite(v[1]))) throw new Error('원 |z − z₀| = ρ 위에 특이점이 있습니다. ρ를 바꾸십시오.');
    const c = {};
    for (let n = -14; n <= 14; n++) { let s = [0, 0]; for (let j = 0; j < N; j++) s = cadd(s, cmul(fs[j], [Math.cos(-2 * PI * j * n / N), Math.sin(-2 * PI * j * n / N)])); c[n] = [s[0] / N * rho ** -n, s[1] / N * rho ** -n].map(v => Math.abs(v) < 1e-10 * Math.max(1, rho ** -n) ? 0 : v); }
    const big = Math.max(1e-12, ...Object.values(c).map(cabs)), nz = n => cabs(c[n]) > 1e-8 * big;
    let m = 0; for (let n = 1; n <= 14; n++) if (nz(-n)) m = n;
    const kind = m === 0 ? 'removable' : m <= 10 ? 'pole' : 'essential';
    const others = findPoles(F.fn, z0, rho * 1.5).filter(p => cabs(csub(p, z0)) > 1e-6);
    R.claurent = { F, z0, rho, c, m, kind, res: c[-1], others, inner: others.filter(p => cabs(csub(p, z0)) < rho) };
  },
  panels: {
    clplane(ctx, w, h, C, cfg, R) {
      const Q = R.claurent, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, Q.z0, Q.rho * 1.7);
      ctx.save(); ctx.strokeStyle = C.blue; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(M.X(Q.z0[0]), M.Y(Q.z0[1]), Math.abs(M.X(Q.rho) - M.X(0)), 0, 2 * PI); ctx.stroke(); ctx.restore();
      dot(ctx, M.X(Q.z0[0]), M.Y(Q.z0[1]), Q.kind === 'removable' ? C.green : C.hot, C, 6);
      for (const p of Q.others) { ctx.save(); ctx.strokeStyle = C.hot; ctx.lineWidth = 2.5; const X = M.X(p[0]), Y = M.Y(p[1]); ctx.beginPath(); ctx.moveTo(X - 6, Y - 6); ctx.lineTo(X + 6, Y + 6); ctx.moveTo(X + 6, Y - 6); ctx.lineTo(X - 6, Y + 6); ctx.stroke(); ctx.restore(); }
      const kindText = { removable: '주요부 없음(해석적 또는 없앨 수 있는 특이점)', pole: `${Q.m}차 극`, essential: '진성 특이점' }[Q.kind];
      return { title: `z₀ = ${cText(Q.z0, 3)}: ${kindText}, 원 |z − z₀| = ${fmt(Q.rho, 3)}에서 계수 계산${Q.inner.length ? ` (원 안에 다른 특이점 ${Q.inner.length}개: 원환 급수)` : ''}`, frame: { b, xr, yr }, probeXY: planeProbe(Q.F),
        legend: [['--blue', '|z − z₀| = ρ'], [Q.kind === 'removable' ? '--green' : '--hot', 'z₀'], ...(Q.others.length ? [['--hot', '× 다른 특이점']] : [])], probe: constProbe([['Re Res', Q.res[0]], ['Im Res', Q.res[1]]]) };
    },
    clcoef(ctx, w, h, C, cfg, R) {
      const Q = R.claurent, b = box(w, h, C), { xr, yr, M } = idxBars(ctx, b, C, -10, 10, [[C.blue, n => Q.c[n][0]], [C.hot, n => Q.c[n][1]]]);
      vline(ctx, M.X(-.5), b, C.ink, [4, 4]);
      panelText(ctx, '← 주요부 (음의 거듭제곱)', b.l + 6, b.t + 2, C);
      return { title: `Laurent 계수 cₙ (n = −10 … 10): 유수 c₋₁ = ${cText(Q.res, 4)}`, frame: { b, xr, yr },
        legend: [['--blue', 'Re cₙ'], ['--hot', 'Im cₙ']], probe: n => { const k = Math.round(n); return Q.c[k] ? [['Re cₙ', Q.c[k][0]], ['Im cₙ', Q.c[k][1]]] : []; }, snap: n => Math.max(-10, Math.min(10, Math.round(n))) };
    },
  },
  summary(cfg, R) {
    const Q = R.claurent;
    return [['Laurent 급수', `${m(`f(z) = ${Q.F.src}`)}, ${m(`z₀ = ${cText(Q.z0, 3)}`)}: ${{ removable: '주요부가 없습니다.', pole: `주요부가 ${m(`(z − z₀)^−${Q.m}`)}에서 끝나 ${Q.m}차 극입니다.`, essential: '주요부가 끝없이 이어져 진성 특이점입니다.' }[Q.kind]} 유수 ${m(`c₋₁ = ${cText(Q.res, 4)}`)}.`]];
  },
  items: {
    claurent: { label: 'Laurent 급수', auto: true,
      problem: (cfg, R) => `$f(z) = ${prettyC(R.claurent.F.src)}$의 $z_0 = ${cExactTex(R.claurent.z0)}$ 중심 Laurent 급수(원 $|${zMinus(R.claurent.z0)}| = ${numTex(R.claurent.rho)}$를 포함하는 원환)를 구하고, $z_0$이 어떤 점인지와 유수를 구하시오.`,
      solution(cfg, R) {
        const Q = R.claurent, d = Q.z0.some(Boolean) ? `(${zMinus(Q.z0)})` : 'z', terms = [];
        for (let n = -Math.min(Q.m || 0, 6); n <= 3; n++) { const c = Q.c[n]; if (cabs(c) < 1e-10) continue; const real = Math.abs(c[1]) < 1e-12, coef = real ? ratTex(Math.abs(c[0])) : `(${cRatTex(c)})`, sgn = real && c[0] < 0 ? '-' : '+'; terms.push([sgn, n < 0 ? `\\frac{${coef}}{${d}${n < -1 ? `^{${-n}}` : ''}}` : `${n && coef === '1' ? '' : coef}${n ? `${d}${n > 1 ? `^{${n}}` : ''}` : ''}`]); }
        const series = terms.map(([s, t], i) => i ? ` ${s} ${t}` : s === '-' ? `-${t}` : t).join('') || '0';
        const out = ['계수는 $c_n = \\frac{1}{2\\pi i}\\oint_C \\frac{f(z)}{(z - z_0)^{n+1}}dz$로 구합니다.', `$$f(z) = ${Q.kind === 'essential' ? '\\cdots + ' : ''}${series} + \\cdots$$`];
        out.push({ removable: '주요부가 없으므로 $z_0$은 해석적인 점이거나 없앨 수 있는 특이점입니다.', pole: `주요부가 $${d}^{-${Q.m}}$ 항에서 끝나므로 $z_0$은 ${Q.m}차 극입니다.`, essential: '주요부가 끝없이 이어지므로 $z_0$은 진성 특이점입니다.' }[Q.kind]);
        out.push(`유수는 $\\mathrm{Res}_{z = z_0} f = c_{-1} = ${cRatTex(Q.res)}$입니다.`);
        if (Q.inner.length) out.push(`(주의) 원 안에 다른 특이점 ${Q.inner.map(p => `$${cText(p, 3, true)}$`).join(', ')}이 있어, 이 급수는 그 바깥 원환에서의 Laurent 급수입니다.`);
        return out;
      } },
  },
});
defineTopic({
  id: 'complexLaurent', eq: 'complex', domain: 'claurent',
  role: () => 'f(z), 중심 z₀, 원의 반지름 ρ',
  name: () => ['16장', 'Laurent 급수와 특이점'],
  uses: () => ['claurent'], params: () => ({}),
  fields: () => [{ k: 'fz', type: 'text', label: 'f(z)', hint: FZ_HINT, presets: [['1/(z^2*(1-z))', '1/(z²(1 − z))'], ['sin(z)/z', 'sin z / z (없앨 수 있음)'], ['exp(1/z)', 'e^(1/z) (진성)'], ['1/(z^2+1)', '1/(z² + 1)'], ['cos(z)/z^3', 'cos z / z³'], ['exp(z)/(z-1)^2', 'eᶻ/(z − 1)²']], preview: 'cfun' },
    { k: 'lz0', type: 'text', label: '중심 z₀', presets: Z_PRESETS, preview: 'cnum' }, { k: 'lrho', type: 'text', label: '원의 반지름 ρ (원환 안)' }],
  stages: () => [
    { id: 'plane', title: '중심과 원환', panel: 'clplane', md: String.raw`중심 $z_0$과 반지름 $\rho$인 원 $C$에서 $c_n = \frac{1}{2\pi i}\oint_C \frac{f(z)}{(z - z_0)^{n+1}}dz$를 계산합니다. 원이 들어 있는 원환에서의 급수입니다.` },
    { id: 'coef', title: '계수와 주요부', panel: 'clcoef', md: String.raw`음의 차수 계수(주요부)가 없으면 없앨 수 있는 특이점, $c_{-m}$에서 끝나면 $m$차 극, 끝없이 이어지면 진성 특이점입니다. $c_{-1}$이 유수입니다.` },
  ],
});

/* ── 16.3 유수 적분 ─────────────────────────────── */
defineConcept({
  id: 'cresidue', ch: '16장', title: '유수 적분',
  markup: String.raw`**유수 정리.** $f$가 단순 닫힌 경로 $C$ 안의 유한 개 특이점 $z_1, \ldots, z_k$를 빼고 $C$와 그 안에서 해석적이면

$$\oint_C f(z)\,dz = 2\pi i\sum_{j=1}^{k}\mathrm{Res}_{z = z_j} f(z)$$

입니다. 유수는 극의 차수에 따라 다음처럼 구합니다.

$$\text{단순 극: } \mathrm{Res}_{z = z_0} f = \lim_{z \to z_0}(z - z_0)f(z) = \frac{p(z_0)}{q'(z_0)}\ \ (f = p/q),\qquad m\text{차 극: } \frac{1}{(m-1)!}\lim_{z \to z_0}\frac{d^{m-1}}{dz^{m-1}}\left[(z - z_0)^mf(z)\right]$$

> 그래프 ②는 유수들을 화살표로 이어 붙인 것입니다. 끝점(합)이 $\frac{1}{2\pi i}\oint_C f\,dz$와 같습니다.`,
  compute(cfg, R) {
    const F = cFunction({ ...cfg, cR: '1' }), a = cConst(cfg.ca, '원의 중심 a'), r = positive(cfg, 'crad', '원의 반지름 r', 1);
    if (!(r > 0)) throw new Error('원의 반지름 r: 양수여야 합니다.');
    const val = circleIntegral(F.fn, a, r);
    if (!isFinite(val[0]) || !isFinite(val[1])) throw new Error('경로 C 위에 특이점이 있습니다. 반지름이나 중심을 바꾸십시오.');
    const poles = findPoles(F.fn, a, r * 1.6), inside = poles.filter(p => cabs(csub(p, a)) < r);
    if (poles.some(p => Math.abs(cabs(csub(p, a)) - r) < 1e-3 * r)) throw new Error('경로 C 위에 극이 있습니다. 반지름을 바꾸십시오.');
    const res = inside.map(p => residueAt(F.fn, p, poles)), sum = res.reduce((s, q) => cadd(s, q.res), [0, 0]);
    const total = [val[1] / (2 * PI), -val[0] / (2 * PI)];
    R.cresidue = { F, a, r, val, poles, res, sum, total, agree: cabs(csub(sum, total)) < 1e-6 * Math.max(1, cabs(total)) };
  },
  panels: {
    crplane(ctx, w, h, C, cfg, R) {
      const Q = R.cresidue, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, Q.a, Q.r * 1.7);
      ctx.save(); ctx.fillStyle = 'rgba(31,95,208,.07)'; ctx.strokeStyle = C.blue; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(M.X(Q.a[0]), M.Y(Q.a[1]), Math.abs(M.X(Q.r) - M.X(0)), 0, 2 * PI); ctx.fill(); ctx.stroke(); ctx.restore();
      for (const p of Q.poles) {
        const inn = cabs(csub(p, Q.a)) < Q.r, X = M.X(p[0]), Y = M.Y(p[1]), rq = Q.res.find(q => cabs(csub(q.p, p)) < 1e-9);
        ctx.save(); ctx.strokeStyle = inn ? C.hot : C.muted; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(X - 6, Y - 6); ctx.lineTo(X + 6, Y + 6); ctx.moveTo(X + 6, Y - 6); ctx.lineTo(X - 6, Y + 6); ctx.stroke(); ctx.restore();
        panelText(ctx, inn && rq ? `Res = ${cText(rq.res, 3)} (${rq.order}차)` : '밖', X + 9, Y + 2, C);
      }
      return { title: `경로 C: |z − ${cText(Q.a, 3)}| = ${fmt(Q.r, 3)}, 안의 극 ${Q.res.length}개 → ∮ f dz = 2πi·ΣRes = ${cText(Q.val, 4)}`, frame: { b, xr, yr }, probeXY: planeProbe(Q.F),
        legend: [['--blue', '경로 C'], ['--hot', '× C 안의 극'], ['--muted', '× C 밖의 극']], probe: constProbe([['Re ∮', Q.val[0]], ['Im ∮', Q.val[1]]]) };
    },
    crsum(ctx, w, h, C, cfg, R) {
      const Q = R.cresidue, pts = [[0, 0]]; for (const q of Q.res) pts.push(cadd(pts.at(-1), q.res));
      const allp = [...pts, Q.total], lo = [Math.min(...allp.map(p => p[0])), Math.min(...allp.map(p => p[1]))], hi = [Math.max(...allp.map(p => p[0])), Math.max(...allp.map(p => p[1]))];
      const b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2], Math.max(.5, (hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2) * 1.4);
      const cols = [C.hot, C.blue, C.green, C.muted];
      Q.res.forEach((q, i) => cArrow(ctx, M, C, pts[i], pts[i + 1], cols[i % 4], `Res(${cText(q.p, 2)})`, 2.5));
      dot(ctx, M.X(Q.total[0]), M.Y(Q.total[1]), C.ink, C, 5); panelText(ctx, '∮/(2πi)', M.X(Q.total[0]) + 8, M.Y(Q.total[1]) - 20, C);
      return { title: `유수의 합 ΣRes = ${cText(Q.sum, 4)}, 수치 적분 ∮f dz/(2πi) = ${cText(Q.total, 4)} (${Q.agree ? '같음' : '다름: 극이 아닌 특이점이 있음'})`, frame: { b, xr, yr }, probeXY: (x, y) => [`${cText([x, y], 3)}`],
        legend: [['--hot', '유수(이어 붙임)'], ['--ink', '∮f dz/(2πi)']], probe: constProbe([['Re ΣRes', Q.sum[0]], ['Im ΣRes', Q.sum[1]]]) };
    },
  },
  summary(cfg, R) {
    const Q = R.cresidue;
    return [['유수 적분', `C 안의 극 ${Q.res.length}개, ${m(`ΣRes = ${cText(Q.sum, 4)}`)}이므로 ${m(`∮ f dz = 2πi·ΣRes = ${cText(Q.val, 4)}`)}.${Q.agree ? '' : ' (유수 합과 수치 적분이 달라 극이 아닌 특이점이 있습니다.)'}`]];
  },
  items: {
    cresidue: { label: '유수 적분', auto: true,
      problem: (cfg, R) => `$C: |${zMinus(R.cresidue.a)}| = ${numTex(R.cresidue.r)}$ (반시계 방향)일 때 유수 정리로 $\\oint_C ${prettyC(R.cresidue.F.src)}\\,dz$를 구하시오.`,
      solution(cfg, R) {
        const Q = R.cresidue, out = [];
        out.push(Q.poles.length ? `특이점은 ${Q.poles.map(p => `$z = ${cRatTex(p)}$`).join(', ')}이고, 이 중 $C$ 안에 있는 것은 ${Q.res.length ? Q.res.map(q => `$${cRatTex(q.p)}$`).join(', ') : '없습니다'}${Q.res.length ? '입니다' : ''}.` : '$C$ 근처에 극이 없습니다.');
        for (const q of Q.res) out.push(`$z = ${cRatTex(q.p)}$는 ${q.order}차 극이고 $\\mathrm{Res} = ${cRatTex(q.res)}$입니다${q.order === 1 ? ' ($\\lim (z - z_0)f(z)$)' : ''}.`);
        const v = cmul([0, 2], Q.sum);
        out.push(`$$\\oint_C f\\,dz = 2\\pi i\\sum\\mathrm{Res} = 2\\pi i\\left(${cRatTex(Q.sum)}\\right) = ${Math.abs(v[1]) < 1e-12 ? valTex(v[0] * PI) : `(${cRatTex(v)})\\pi`}$$`);
        if (!Q.agree) out.push(`(주의) 수치 적분 $\\approx ${cText(Q.val, 4, true)}$과 다릅니다. $C$ 안에 극이 아닌 특이점(진성 특이점, 가지 자름)이 있습니다.`);
        return out;
      } },
  },
});
defineTopic({
  id: 'complexResidue', eq: 'complex', domain: 'cresidue',
  role: () => 'f(z)와 원 경로 C',
  name: () => ['16장', '유수 정리와 유수 적분'],
  uses: () => ['cresidue'], params: () => ({}),
  fields: () => [{ k: 'fz', type: 'text', label: 'f(z)', hint: FZ_HINT, presets: [['1/(z^2+1)', '1/(z² + 1)'], ['(z+1)/(z^2-2z)', '(z + 1)/(z² − 2z)'], ['exp(z)/(z^2-1)', 'eᶻ/(z² − 1)'], ['1/(z^4-1)', '1/(z⁴ − 1)'], ['tan(z)', 'tan z'], ['1/(z*(z-1)^2)', '1/(z(z − 1)²)']], preview: 'cfun' },
    { k: 'ca', type: 'text', label: '원의 중심 a', presets: Z_PRESETS, preview: 'cnum' }, { k: 'crad', type: 'text', label: '원의 반지름 r' }],
  stages: () => [
    { id: 'poles', title: '극과 유수', panel: 'crplane', md: String.raw`$C$ 안의 극을 찾고 유수를 구합니다. 단순 극은 $\mathrm{Res} = \lim_{z \to z_0}(z - z_0)f(z)$입니다.` },
    { id: 'sum', title: '유수 정리', panel: 'crsum', md: String.raw`$\oint_C f(z)\,dz = 2\pi i\sum\mathrm{Res}_{z = z_j} f(z)$` },
  ],
});

/* ── 16.4 실적분 ───────────────────────────────── */
defineConcept({
  id: 'creal', ch: '16장', title: '유수로 구하는 실적분',
  markup: String.raw`**유형 1.** $\int_0^{2\pi} F(\cos\theta, \sin\theta)\,d\theta$: $z = e^{i\theta}$로 놓으면 $\cos\theta = \frac{1}{2}(z + \frac{1}{z})$, $\sin\theta = \frac{1}{2i}(z - \frac{1}{z})$, $d\theta = \frac{dz}{iz}$이고 적분은 단위원 위의 $\oint$가 됩니다.

$$\int_0^{2\pi} F\,d\theta = 2\pi i\sum_{|z_j| < 1}\mathrm{Res}\,\frac{F}{iz}$$

**유형 2.** $\int_{-\infty}^{\infty} f(x)\,dx$ ($f$는 유리함수, 분모의 차수가 분자보다 2 이상 크고 실수 극이 없음): 위 반원 경로를 쓰면 반원 부분이 0으로 가서

$$\int_{-\infty}^{\infty} f(x)\,dx = 2\pi i\sum_{\mathrm{Im}\,z_j > 0}\mathrm{Res}\,f(z)$$

> 그래프 ①은 경로와 그 안의 극, ②는 피적분함수와 넓이(적분값)입니다.`,
  compute(cfg, R) {
    const trig = cfg.rtype === 'trig', src = String(trig ? cfg.rtrig : cfg.rf);
    let c; try { c = compileC(src.replace(/\bx\b/g, 'z')); } catch (e) { throw new Error(`${trig ? 'F(θ)' : 'f(x)'}: ${e.message}`); }
    const realF = x => c.fn([x, 0])[0];
    let I, g, poles, keepIn, Rc = 1;
    if (trig) {
      g = z => cdiv(c.fn(cmul([0, -1], clog(z))), cmul([0, 1], z));   // F(θ = −i Ln z)/(iz)
      let s = 0; const N = 4096; for (let j = 0; j < N; j++) s += realF(2 * PI * j / N); I = s * 2 * PI / N;
      poles = findPoles(g, [0, 0], 1.6, p => cabs(p) > 1e-9); keepIn = p => cabs(p) < 1 - 1e-9;
    } else {
      g = c.fn;
      if (!(Math.abs(realF(1e4)) * 1e4 < 1e-1 * Math.max(1e-9, Math.abs(realF(1)) + 1))) throw new Error('f(x): |x|가 클 때 1/x²보다 빨리 0으로 가야 합니다(분모의 차수가 분자보다 2 이상 커야 함).');
      let s = 0; const N = 8000; for (let j = 0; j < N; j++) { const t = -PI / 2 + PI * (j + .5) / N, x = Math.tan(t), v = realF(x) / Math.cos(t) ** 2; if (!isFinite(v)) throw new Error('f(x): 실수축 위에 극이 있습니다.'); s += v; } I = s * PI / N;
      poles = findPoles(g, [0, 3], 6, p => Math.abs(p[1]) > 1e-9); keepIn = p => p[1] > 0;
      Rc = Math.max(1, ...poles.map(cabs)) * 1.4;
    }
    const inside = poles.filter(keepIn), res = inside.map(p => residueAt(g, p, poles)), sum = res.reduce((s, q) => cadd(s, q.res), [0, 0]), byRes = -2 * PI * sum[1];
    R.creal = { trig, src, realF, I, poles, res, sum, byRes, Rc, agree: Math.abs(byRes - I) < 1e-6 * Math.max(1, Math.abs(I)) };
  },
  panels: {
    cxcontour(ctx, w, h, C, cfg, R) {
      const Q = R.creal, b = box(w, h, C), half = Q.trig ? 1.7 : Q.Rc * 1.15, { M, xr, yr } = planeAxes(ctx, b, C, [0, Q.trig ? 0 : half * .55], half);
      ctx.save(); ctx.strokeStyle = C.blue; ctx.lineWidth = 2.5; ctx.beginPath();
      if (Q.trig) ctx.arc(M.X(0), M.Y(0), Math.abs(M.X(1) - M.X(0)), 0, 2 * PI);
      else { const rr = Math.abs(M.X(Q.Rc) - M.X(0)); ctx.moveTo(M.X(-Q.Rc), M.Y(0)); ctx.lineTo(M.X(Q.Rc), M.Y(0)); ctx.arc(M.X(0), M.Y(0), rr, 0, PI, true); }
      ctx.stroke(); ctx.restore();
      for (const p of Q.poles) { const inn = Q.res.some(q => cabs(csub(q.p, p)) < 1e-9), X = M.X(p[0]), Y = M.Y(p[1]); ctx.save(); ctx.strokeStyle = inn ? C.hot : C.muted; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(X - 6, Y - 6); ctx.lineTo(X + 6, Y + 6); ctx.moveTo(X + 6, Y - 6); ctx.lineTo(X - 6, Y + 6); ctx.stroke(); ctx.restore(); panelText(ctx, cText(p, 3), X + 9, Y + 2, C); }
      return { title: Q.trig ? '단위원 |z| = 1 위의 적분: 원 안의 극(주황)만 셈' : '위 반원 경로: 위 반평면의 극(주황)만 셈 (반지름 → ∞)', frame: { b, xr, yr }, probeXY: (x, y) => [`z = ${cText([x, y], 3)}`],
        legend: [['--blue', '경로'], ['--hot', '× 안의 극'], ['--muted', '× 밖의 극']], probe: constProbe([['적분값', Q.I]]) };
    },
    cxgraph(ctx, w, h, C, cfg, R) {
      const Q = R.creal, span = Q.trig ? [0, 2 * PI] : [-Math.max(5, Q.Rc * 3), Math.max(5, Q.Rc * 3)], xr = rangeX(span, R), b = box(w, h, C);
      let lo = 0, hi = 0; for (let i = 0; i <= 400; i++) { const y = Q.realF(xr[0] + i / 400 * (xr[1] - xr[0])); lo = Math.min(lo, y); hi = Math.max(hi, y); }   // drawArea와 같은 범위
      const pad = Math.max(.08, .12 * (hi - lo)); drawArea(ctx, b, C, xr, Q.trig ? PI : 1, Q.realF, []);
      return { title: `${Q.trig ? '∫₀^2π F dθ' : '∫₋∞^∞ f dx'} = ${fmt(Q.I, 6)} (수치), 유수로 ${fmt(Q.byRes, 6)}${Q.agree ? ' — 같음' : ' — 다름'}`, frame: { b, xr, yr: [lo - pad, hi + pad] },
        legend: [['--ink2', Q.trig ? 'F(θ)' : 'f(x)']], probe: x => [[Q.trig ? 'F(θ)' : 'f(x)', Q.realF(x)]] };
    },
  },
  summary(cfg, R) {
    const Q = R.creal;
    return [['실적분', `${m(Q.trig ? `∫₀^2π ${Q.src} dθ` : `∫₋∞^∞ ${Q.src} dx`)} = ${m(fmt(Q.byRes, 6))} (안의 극 ${Q.res.length}개의 유수 합 × 2πi). 수치 적분 ${m(fmt(Q.I, 6))}${Q.agree ? '과 같습니다.' : '과 다릅니다.'}`]];
  },
  items: {
    creal: { label: '유수로 실적분', auto: true,
      problem: (cfg, R) => { const Q = R.creal, f = prettyC(Q.src); return Q.trig ? `유수 정리로 $\\int_0^{2\\pi} ${f.replace(/x/g, '\\theta')}\\,d\\theta$를 구하시오.` : `유수 정리로 $\\int_{-\\infty}^{\\infty} ${f}\\,dx$를 구하시오.`; },
      solution(cfg, R) {
        const Q = R.creal, out = [];
        out.push(Q.trig ? '$z = e^{i\\theta}$로 놓으면 $\\cos\\theta = \\frac{1}{2}(z + 1/z)$, $\\sin\\theta = \\frac{1}{2i}(z - 1/z)$, $d\\theta = \\frac{dz}{iz}$이므로 적분은 단위원 위의 $\\oint \\frac{F}{iz}dz$입니다.'
          : '분모의 차수가 분자보다 2 이상 크므로 위 반원 경로를 쓰면 반원 부분이 $0$으로 가고, 적분은 위 반평면 극의 유수 합의 $2\\pi i$배입니다.');
        out.push(Q.res.length ? `${Q.trig ? '단위원 안' : '위 반평면'}의 극: ${Q.res.map(q => `$z = ${cRatTex(q.p)}$ ($\\mathrm{Res} = ${cRatTex(q.res)}$)`).join(', ')}.` : '안에 극이 없습니다.');
        out.push(`$$${Q.trig ? '\\int_0^{2\\pi} F\\,d\\theta' : '\\int_{-\\infty}^{\\infty} f\\,dx'} = 2\\pi i\\sum\\mathrm{Res} = ${valTex(Q.byRes)}${/pi/.test(valTex(Q.byRes)) ? ` \\approx ${fmt(Q.byRes, 6).replace('−', '-')}` : ''}$$`);
        if (!Q.agree) out.push(`(주의) 수치 적분 $\\approx ${fmt(Q.I, 6).replace('−', '-')}$과 다릅니다. 조건(실수 극 없음, 차수)이 맞는지 확인하십시오.`);
        return out;
      } },
  },
});
defineTopic({
  id: 'complexReal', eq: 'complex', domain: 'creal',
  role: () => '실적분의 피적분함수',
  name: p => ['16장', '유수로 구하는 실적분'],
  uses: () => ['creal'], params: () => ({}),
  fields: () => [{ k: 'rtype', type: 'seg', label: '적분 유형', options: [['inf', '∫₋∞^∞ f(x) dx'], ['trig', '∫₀^2π F(θ) dθ']] },
    { k: 'rf', type: 'text', label: 'f(x) (유형 2)', hint: 'x의 유리함수. 예: 1/(1+x^2), 1/(x^4+1)', presets: [['1/(1+x^2)', '1/(1 + x²)'], ['1/(x^4+1)', '1/(x⁴ + 1)'], ['1/(x^2+1)^2', '1/(x² + 1)²'], ['x^2/(x^4+1)', 'x²/(x⁴ + 1)'], ['1/(x^2+2x+2)', '1/(x² + 2x + 2)']] },
    { k: 'rtrig', type: 'text', label: 'F(θ) (유형 1, θ는 x로)', hint: 'cos x, sin x의 식. 예: 1/(2+cos(x))', presets: [['1/(2+cos(x))', '1/(2 + cos θ)'], ['1/(5-4*sin(x))', '1/(5 − 4 sin θ)'], ['cos(x)^2', 'cos²θ'], ['1/(1+0.5*cos(x))', '1/(1 + ½cos θ)']] }],
  stages: () => [
    { id: 'contour', title: '경로와 극', panel: 'cxcontour', md: String.raw`유형 1은 단위원(원 안의 극), 유형 2는 위 반원(위 반평면의 극)을 경로로 씁니다.` },
    { id: 'value', title: '적분값', panel: 'cxgraph', md: String.raw`$\int = 2\pi i\sum\mathrm{Res}$. 그래프는 실수 피적분함수와 넓이(수치 적분)이며 유수로 구한 값과 비교합니다.` },
  ],
});
