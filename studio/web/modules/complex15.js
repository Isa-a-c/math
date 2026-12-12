'use strict';
/* 개념 모듈: 15장 멱급수, Taylor 급수. 주제: 멱급수와 수렴반경(15.2), Taylor 급수(15.4).
   13·14장 모듈의 도구(planeAxes, cPath, cCircle, planeProbe, cFunction, cDerivN, zCoeffs …)를 씁니다. */

/* ── 공통 도구 ─────────────────────────────────── */
/** n에 대한 계수식 aₙ(n!, (2n)! 가능)을 함수로 바꿉니다. */
function coefFn(src) {
  const s = String(src).replace(/(\d*n|\([^()]*\))!/g, 'fact($1)').replace(/(?<![A-Za-z])n(?![A-Za-z])/g, 'x');   // 2n의 n도
  let c;
  try { c = compileC(s); } catch (e) { throw new Error(`계수 aₙ: ${e.message.replace(/'x'/g, "'n'")}`); }
  return n => c.fn([n, 0]);
}
/** 정수 구간의 막대그래프(음수 차수 포함). series: [[색, n → 값], …] */
function idxBars(ctx, b, C, n0, n1, series) {
  let peak = 1e-12;
  for (const [, v] of series) for (let n = n0; n <= n1; n++) { const y = v(n); if (isFinite(y)) peak = Math.max(peak, Math.abs(y)); }
  const xr = [n0 - .7, n1 + .7], yr = [-peak * 1.15, peak * 1.15], every = n1 - n0 > 24 ? 5 : n1 - n0 > 12 ? 2 : 1, ticks = [];
  for (let n = n0; n <= n1; n++) if (n % every === 0) ticks.push([n, String(n)]);
  const M = axes(ctx, b, xr, yr, C, { xTicks: ticks }), wd = Math.max(1.5, b.w / (n1 - n0 + 2) * .7 / series.length);
  for (let n = n0; n <= n1; n++) series.forEach(([col, v], i) => { const y = v(n); if (!isFinite(y)) return; const x = M.X(n) + (i - (series.length - 1) / 2) * wd; ctx.fillStyle = col; ctx.fillRect(x - wd / 2, Math.min(M.Y(y), M.Y(0)), wd, Math.abs(M.Y(y) - M.Y(0))); });
  return { xr, yr, M };
}
/** 수열의 끝이 늘어나는지(무한대로) 보고 극한을 어림합니다: {value, inf, approx} */
function seqLimit(vals) {
  const v = vals.filter(([, q]) => isFinite(q) && q > 0);
  if (v.length < 4) return null;
  const first = v[Math.floor(v.length / 3)][1], last = v.at(-1)[1], tail = v.slice(-6).map(p => p[1]);
  if (last > 1e8 || last / first > 1.25) return { value: Infinity, inf: true };
  if (last < 1e-8 || last / first < .6) return { value: 0, inf: false, zero: true };   // 0으로 줄어듦 (예: n!)
  const spread = (Math.max(...tail) - Math.min(...tail)) / Math.max(1e-300, last);
  if (spread <= 1e-6) return { value: last, inf: false, approx: false };
  // 천천히 다가가는 수열(vₖ ≈ L(1 + a/k))은 끝의 두 값으로 Richardson 외삽: L ≈ (k₂v₂ − k₁v₁)/(k₂ − k₁)
  const [k1, v1] = v.at(-2), [k2, v2] = v.at(-1), ext = (k2 * v2 - k1 * v1) / (k2 - k1);
  return { value: ext > 0 && Math.abs(ext - last) < .5 * last ? ext : last, inf: false, approx: true };
}
/** 연분수로 분모가 작은 분수를 찾아 TeX로(못 찾으면 소수). */
function ratTex(v, maxDen = 40320) {
  if (!isFinite(v)) return '\\infty';
  if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
  let h0 = 1, h1 = 0, k0 = 0, k1 = 1, x = Math.abs(v);
  for (let i = 0; i < 20; i++) {
    const a = Math.floor(x), h = a * h0 + h1, k = a * k0 + k1;
    if (k > maxDen) break;
    h1 = h0; h0 = h; k1 = k0; k0 = k;
    if (Math.abs(h / k - Math.abs(v)) < 1e-10 * Math.max(1, Math.abs(v))) return `${v < 0 ? '-' : ''}\\frac{${h}}{${k}}`;
    if (x - a < 1e-12) break;
    x = 1 / (x - a);
  }
  return fmt(v, 6).replace('−', '-');
}
/** 복소수를 분수(가능하면)로 TeX에: a + bi */
function cRatTex(c) {
  const a = Math.abs(c[0]) < 1e-12 ? 0 : c[0], b = Math.abs(c[1]) < 1e-12 ? 0 : c[1];
  if (!b) return ratTex(a);
  const bt = Math.abs(Math.abs(b) - 1) < 1e-12 ? 'i' : `${ratTex(Math.abs(b))}i`;
  return a ? `${ratTex(a)} ${b < 0 ? '-' : '+'} ${bt}` : `${b < 0 ? '-' : ''}${bt}`;
}

/* ── 15.2 멱급수와 수렴반경 ─────────────────────── */
defineConcept({
  id: 'cseries', ch: '15장', title: '멱급수와 수렴반경',
  markup: String.raw`**멱급수** $\sum_{n=0}^{\infty} a_n(z - z_0)^n$은 중심 $z_0$인 원 $|z - z_0| < R$ 안에서 수렴하고 밖에서 발산합니다. $R$을 **수렴반경**이라 합니다.

$$R = \lim_{n \to \infty}\left|\frac{a_n}{a_{n+1}}\right|\ \ (\text{비 판정}),\qquad \frac{1}{R} = \lim_{n \to \infty}\sqrt[n]{|a_n|}\ \ (\text{Cauchy–Hadamard})$$

예: $\sum z^n$은 $R = 1$, $\sum \frac{z^n}{n!}$은 $R = \infty$, $\sum n!\,z^n$은 $R = 0$입니다.

> 원 위($|z - z_0| = R$)에서는 수렴할 수도 발산할 수도 있어 따로 따져야 합니다. 그래프의 색은 $|a_N(z - z_0)^N|$의 크기($N$이 클 때)로, 파랑인 원 안에서 항이 0으로 가고 주황인 밖에서 커집니다.`,
  compute(cfg, R) {
    const a = coefFn(cfg.an), z0 = cConst(cfg.sz0, '중심 z₀'), K = 60, vals = Array.from({ length: K + 2 }, (_, n) => a(n));
    if (vals.slice(1).every(v => !isFinite(v[0]))) throw new Error('계수 aₙ: n = 1, 2, …에서 값이 정의되지 않습니다.');
    const ratio = [], root = [];
    for (let n = 1; n <= K; n++) {
      const p = cabs(vals[n]), q = cabs(vals[n + 1]);
      if (p > 0 && q > 0 && isFinite(p) && isFinite(q)) ratio.push([n, p / q]);
      if (p > 0 && isFinite(p)) root.push([n, p ** (-1 / n)]);
    }
    const lr = seqLimit(ratio), lq = seqLimit(root), lim = lr ? { ...lr, how: 'ratio' } : lq ? { ...lq, how: 'root' } : { value: 0, inf: false, how: 'root' };
    R.cseries = { a, z0, vals, ratio, root, Rad: lim.value, inf: lim.inf, how: lim.how, approx: !!lim.approx };
  },
  panels: {
    csradius(ctx, w, h, C, cfg, R) {
      const Q = R.cseries, b = box(w, h, C), pts = [...Q.ratio, ...Q.root].map(p => p[1]).filter(isFinite), top = Math.min(Math.max(1, ...pts) * 1.1, Q.inf ? Math.max(...pts) * 1.1 : Math.max(Q.Rad * 3, 1));
      const xr = rangeX([0, 61], R), yr = rangeY([0, top], R), M = axes(ctx, b, xr, yr, C, {});
      const at = list => x => { const p = list.find(q => q[0] >= x); return p ? Math.min(p[1], top * 2) : NaN; };
      curve(ctx, at(Q.ratio), b, xr, M, C.blue, 2.5); curve(ctx, at(Q.root), b, xr, M, C.hot, 2.5);
      if (!Q.inf && isFinite(Q.Rad)) { ctx.save(); ctx.strokeStyle = C.green; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(b.l, M.Y(Q.Rad)); ctx.lineTo(b.l + b.w, M.Y(Q.Rad)); ctx.stroke(); ctx.restore(); }
      panelText(ctx, '가로축: n', b.l + b.w - 6, b.t + 2, C, 'right');
      return { title: `수렴반경 R ${Q.inf ? '= ∞ (수열이 끝없이 커짐)' : `${Q.approx ? '≈' : '='} ${fmt(Q.Rad, 4)}`}: |aₙ/aₙ₊₁|(파랑)과 |aₙ|^(−1/n)(주황)의 극한`, frame: { b, xr, yr },
        legend: [['--blue', '|aₙ / aₙ₊₁|'], ['--hot', '|aₙ|^(−1/n)'], ...(Q.inf ? [] : [['--green', 'R', true]])], probe: n => [['|aₙ/aₙ₊₁|', at(Q.ratio)(n)], ['|aₙ|^(−1/n)', at(Q.root)(n)]] };
    },
    csdisk(ctx, w, h, C, cfg, R) {
      const Q = R.cseries, Rv = Q.inf ? 3 : Math.max(Q.Rad, 1e-3), half = Math.max(Q.inf ? 3 : Rv * 1.6, .5), b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, Q.z0, half);
      const N = 40, aN = Q.vals[N], G = 120, Gh = Math.max(40, Math.round(G * b.h / b.w)), off = document.createElement('canvas'); off.width = G; off.height = Gh;
      const c2 = off.getContext('2d'), img = c2.createImageData(G, Gh);
      for (let j = 0; j < Gh; j++) for (let i = 0; i < G; i++) {
        const z = [xr[0] + (i + .5) / G * (xr[1] - xr[0]), yr[1] - (j + .5) / Gh * (yr[1] - yr[0])], d = cabs(csub(z, Q.z0)), k = 4 * (j * G + i);
        const lg = Q.inf ? -3 : Math.log10(cabs(aN) + 1e-300) + N * Math.log10(d + 1e-300), s = Math.max(-1, Math.min(1, lg / 3));
        const col = s < 0 ? mix([246, 246, 246], [31, 95, 208], -s) : mix([246, 246, 246], [207, 74, 18], s);
        img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
      }
      c2.putImageData(img, 0, 0); ctx.drawImage(off, b.l, b.t, b.w, b.h);
      planeAxes(ctx, b, C, Q.z0, half);
      if (!Q.inf) { ctx.save(); ctx.strokeStyle = C.ink; ctx.setLineDash([6, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(M.X(Q.z0[0]), M.Y(Q.z0[1]), Math.abs(M.X(Rv) - M.X(0)), 0, 2 * PI); ctx.stroke(); ctx.restore(); }
      dot(ctx, M.X(Q.z0[0]), M.Y(Q.z0[1]), C.ink, C, 4);
      return { title: Q.inf ? '모든 z에서 수렴 (R = ∞): 항 |a₄₀(z − z₀)⁴⁰|이 어디서나 작음' : `수렴 원 |z − z₀| ${Q.approx ? '≈' : '='} ${fmt(Q.Rad, 4)}: 파랑(안)은 항 → 0, 주황(밖)은 항이 커짐`, frame: { b, xr, yr }, probeXY: (x, y) => { const d = cabs(csub([x, y], Q.z0)); return [`z = ${cText([x, y], 3)}`, `|z − z₀| = ${fmt(d, 3)} ${Q.inf || d < Q.Rad ? '< R (수렴)' : '> R (발산)'}`]; },
        legend: [['--blue', '수렴(항 → 0)'], ['--hot', '발산'], ...(Q.inf ? [] : [['--ink', '|z − z₀| = R', true]])], probe: x => [['|z − z₀|', Math.abs(x - Q.z0[0])]] };
    },
  },
  summary(cfg, R) {
    const Q = R.cseries;
    return [['멱급수', `${m(`aₙ = ${cfg.an}`)}의 수렴반경 ${m(Q.inf ? 'R = ∞' : `R ${Q.approx ? '≈' : '='} ${fmt(Q.Rad, 4)}`)}(${Q.how === 'ratio' ? '비 판정' : '근 판정'}). ${Q.inf ? '모든 복소수에서 수렴합니다.' : Q.Rad < 1e-6 ? '중심에서만 수렴합니다.' : `원 |z − z₀| < ${fmt(Q.Rad, 4)} 안에서 수렴, 밖에서 발산합니다.`}`]];
  },
  items: {
    cseries: { label: '수렴반경', auto: true,
      problem: (cfg, R) => `멱급수 $\\sum_{n=0}^{\\infty} a_n${R.cseries.z0.some(Boolean) ? `(${zMinus(R.cseries.z0)})` : 'z'}^n$, $a_n = ${prettyC(String(cfg.an).replace(/(\d*n|\([^()]*\))!/g, '$1!'))}$의 수렴반경을 구하시오.`,
      solution(cfg, R) {
        const Q = R.cseries, out = [];
        out.push(Q.how === 'ratio' ? `비 판정: $R = \\lim_{n \\to \\infty}\\left|\\frac{a_n}{a_{n+1}}\\right|$을 씁니다. $n = 60$까지 계산하면 이 비가 ${Q.inf ? '끝없이 커지므로' : `$${fmt(Q.Rad, 4)}$에 가까워지므로`}`
          : `근 판정(Cauchy–Hadamard): $\\frac{1}{R} = \\lim_{n \\to \\infty}|a_n|^{1/n}$을 씁니다. $|a_n|^{-1/n}$을 $n = 60$까지 계산하면 ${Q.inf ? '끝없이 커지므로' : `$${fmt(Q.Rad, 4)}$에 가까워지므로`}`);
        out.push(Q.inf ? '$R = \\infty$: 모든 $z$에서 수렴합니다.' : `$R ${Q.approx ? '\\approx' : '='} ${Q.approx ? fmt(Q.Rad, 4) : ratTex(Q.Rad)}$입니다. $|z - z_0| < R$에서 수렴하고 $|z - z_0| > R$에서 발산하며, 원 위는 따로 따집니다.`);
        return out;
      } },
  },
});
const AN_PRESETS = [['1', '1 (기하급수)'], ['1/n!', '1/n! (eᶻ)'], ['n!', 'n! (R = 0)'], ['1/2^n', '1/2ⁿ (R = 2)'], ['n', 'n'], ['1/(n+1)', '1/(n+1)'], ['(-1)^n/(2n)!', '(−1)ⁿ/(2n)!'], ['n/3^n', 'n/3ⁿ (R = 3)']];
defineTopic({
  id: 'complexSeries', eq: 'complex', domain: 'cseries',
  role: () => '계수 aₙ와 중심 z₀',
  name: () => ['15장', '멱급수와 수렴반경'],
  uses: () => ['cseries'], params: () => ({}),
  fields: () => [{ k: 'an', type: 'text', label: '계수 aₙ (n의 식)', hint: 'n, n!, (2n)!, 2^n처럼 씁니다.', presets: AN_PRESETS }, { k: 'sz0', type: 'text', label: '중심 z₀', presets: Z_PRESETS, preview: 'cnum' }],
  stages: () => [
    { id: 'radius', title: '수렴반경 구하기', panel: 'csradius', md: String.raw`$R = \lim_{n \to \infty}|a_n/a_{n+1}|$ (비 판정) 또는 $1/R = \lim_{n \to \infty}|a_n|^{1/n}$ (Cauchy–Hadamard). 그래프는 $n$에 따른 두 수열입니다.` },
    { id: 'disk', title: '수렴 원', panel: 'csdisk', md: String.raw`멱급수는 $|z - z_0| < R$에서 수렴하고 $|z - z_0| > R$에서 발산합니다. 색은 항 $a_N(z - z_0)^N$의 크기입니다.` },
  ],
});

/* ── 15.4 Taylor 급수 ───────────────────────────── */
/** 중심 z₀의 Taylor 계수 c₀ … c_K: 원 |z − z₀| = ρ 위의 Cauchy 공식(사다리꼴 512점). */
function taylorCoeffs(fn, z0, rho, K) {
  const N = 512, fs = Array.from({ length: N }, (_, j) => fn(cadd(z0, [rho * Math.cos(2 * PI * j / N), rho * Math.sin(2 * PI * j / N)])));
  if (fs.some(v => !isFinite(v[0]) || !isFinite(v[1]))) return null;
  return Array.from({ length: K + 1 }, (_, k) => { let s = [0, 0]; for (let j = 0; j < N; j++) s = cadd(s, cmul(fs[j], [Math.cos(-2 * PI * j * k / N), Math.sin(-2 * PI * j * k / N)])); return [s[0] / N / rho ** k, s[1] / N / rho ** k]; });
}
/** 급수의 항을 글(TeX)로: 실수 계수는 부호와 분수, 복소 계수는 (a + bi). */
function seriesTermsTex(coef, N, d) {
  const out = [];
  for (let n = 0; n <= N; n++) {
    const c = coef[n]; if (!c || cabs(c) < 1e-10) continue;
    const mono = n ? `${d}${n > 1 ? `^{${n}}` : ''}` : '';
    if (Math.abs(c[1]) < 1e-12) { const a = Math.abs(c[0]); out.push([c[0] < 0 ? '-' : '+', (mono && Math.abs(a - 1) < 1e-12 ? '' : ratTex(a)) + mono]); }
    else out.push(['+', `(${cRatTex(c)})${mono}`]);
  }
  return out.length ? out.map(([s, t], i) => i ? ` ${s} ${t}` : s === '-' ? `-${t}` : t).join('') : '0';
}
const T_KNOWN = { 'exp(z)': ['\\frac{1}{n!}', 'e^z = \\sum \\frac{z^n}{n!}'], 'e^z': ['\\frac{1}{n!}', 'e^z = \\sum \\frac{z^n}{n!}'], 'sin(z)': [null, '\\sin z = z - \\frac{z^3}{3!} + \\frac{z^5}{5!} - \\cdots'], 'cos(z)': [null, '\\cos z = 1 - \\frac{z^2}{2!} + \\frac{z^4}{4!} - \\cdots'], '1/(1-z)': ['1', '\\frac{1}{1-z} = \\sum z^n'], 'Ln(1+z)': [null, '\\mathrm{Ln}(1+z) = z - \\frac{z^2}{2} + \\frac{z^3}{3} - \\cdots'] };
defineConcept({
  id: 'ctaylor', ch: '15장', title: 'Taylor 급수',
  markup: String.raw`$f$가 $z_0$을 중심으로 하는 원판 $|z - z_0| < R$에서 해석적이면 $f$는 그 안에서 **Taylor 급수**로 나타납니다.

$$f(z) = \sum_{n=0}^{\infty} a_n(z - z_0)^n,\qquad a_n = \frac{f^{(n)}(z_0)}{n!} = \frac{1}{2\pi i}\oint_C \frac{f(z)}{(z - z_0)^{n+1}}\,dz$$

수렴반경은 $z_0$에서 가장 가까운 **특이점까지의 거리**입니다. 그래서 실수에서는 매끈한 $\frac{1}{1+x^2}$도 $x = 0$ 중심 급수는 $|x| < 1$에서만 수렴합니다(특이점 $\pm i$).

> $e^z = \sum \frac{z^n}{n!}$, $\sin z$, $\cos z$는 모든 $z$에서 수렴하고, $\frac{1}{1-z} = \sum z^n$은 $|z| < 1$에서 수렴합니다.`,
  compute(cfg, R) {
    const F = cFunction({ ...cfg, cR: '1' }), z0 = cConst(cfg.sz0, '중심 z₀'), N = Math.max(1, Math.min(30, Math.round(Number(cfg.sN) || 8)));
    if (!isFinite(F.fn(z0)[0])) throw new Error('중심 z₀에서 f가 정의되지 않습니다. 다른 중심을 고르십시오.');
    // 수렴반경 어림: 두 칸 비 √|aₖ/aₖ₊₂|(짝·홀 항만 있는 급수에도), 안 되면 근 판정. 차수 k0 … k1만 봅니다.
    // 원의 반지름 rh로 크기를 맞춘 |aₖ|rhᵏ가 가장 큰 값의 1e-10배보다 큰 계수만 씁니다(반올림 오차가 낀 작은 계수는 버림).
    const est = (cc, k0, k1, rh) => { const sc = k => cabs(cc[k] ?? [0, 0]) * rh ** k, mx = Math.max(...cc.map((_, k) => sc(k))), ok = k => sc(k) > 1e-10 * mx, q = [], r = []; for (let k = k0; k <= k1; k++) { if (ok(k) && ok(k + 2)) q.push([k, Math.sqrt(cabs(cc[k]) / cabs(cc[k + 2]))]); if (ok(k)) r.push([k, cabs(cc[k]) ** (-1 / k)]); } if (!q.length && !r.length) return { value: Infinity, inf: true }; const l = seqLimit(q) ?? seqLimit(r); return l && !l.zero ? l : null; };
    // 1) 반지름 0.5의 원으로 낮은 차수(4 … 16)를 구해 어림합니다. 원이 특이점을 넘으면(어림 R < ρ) 원을 줄여 다시.
    let rho = .5, c = taylorCoeffs(F.fn, z0, rho, 40);
    for (let t = 0; t < 8 && !c; t++) { rho /= 2; c = taylorCoeffs(F.fn, z0, rho, 40); }
    if (!c) throw new Error('중심 근처에서 f가 정의되지 않습니다.');
    let lim = est(c, 4, 16, rho);
    for (let t = 0; t < 6 && lim && !lim.inf && lim.value < rho * 1.2; t++) { rho = Math.max(lim.value / 2, 1e-3); const cc = taylorCoeffs(F.fn, z0, rho, 40); if (!cc) break; c = cc; lim = est(c, 4, 16, rho); }
    let Rf = !lim || lim.inf ? Infinity : lim.value;
    // 2) 수렴반경의 0.6배(최대 5)인 원으로 다시 구해 정확한 계수와 수렴반경(차수 8 … 30)을 얻습니다. 무한대 판정은 유지합니다.
    const rhoF = isFinite(Rf) ? Math.min(.6 * Rf, 5) : 2, cF = taylorCoeffs(F.fn, z0, rhoF, 40);
    if (cF) { c = cF; if (isFinite(Rf)) { const l2 = est(c, 6, 30, rhoF); if (l2 && !l2.inf) Rf = l2.value; } }
    const exactC = zCoeffs(F) ? Array.from({ length: 41 }, (_, k) => { const d = cDerivN(F, z0, k); return [d[0] / cFact(k), d[1] / cFact(k)]; }) : null;
    const coef = exactC ?? c, S = (z, n) => { let s = [0, 0], p = [1, 0]; const d = csub(z, z0); for (let k = 0; k <= n; k++) { s = cadd(s, cmul(coef[k], p)); p = cmul(p, d); } return s; };
    R.ctaylor = { F, z0, N, coef, Rad: zCoeffs(F) ? Infinity : Rf, S, exact: !!exactC };
  },
  panels: {
    ctcoef(ctx, w, h, C, cfg, R) {
      const Q = R.ctaylor, b = box(w, h, C), n1 = Math.max(10, Q.N + 4);
      const { xr, yr } = idxBars(ctx, b, C, 0, n1, [[C.blue, n => n <= Q.N ? Q.coef[n][0] : NaN], [C.hot, n => n <= Q.N ? Q.coef[n][1] : NaN]]);
      return { title: `Taylor 계수 aₙ = f⁽ⁿ⁾(z₀)/n! (n = 0 … ${Q.N}, 파랑 실수부·주황 허수부)`, frame: { b, xr, yr },
        legend: [['--blue', 'Re aₙ'], ['--hot', 'Im aₙ']], probe: n => { const k = Math.round(n); return k >= 0 && k <= 40 ? [['Re aₙ', Q.coef[k][0]], ['Im aₙ', Q.coef[k][1]]] : []; }, snap: n => Math.max(0, Math.min(Q.N, Math.round(n))) };
    },
    ctreal(ctx, w, h, C, cfg, R) {
      const Q = R.ctaylor, span = isFinite(Q.Rad) ? Math.min(Q.Rad * 1.6, 6) : 4, xr = rangeX([Q.z0[0] - span, Q.z0[0] + span], R), b = box(w, h, C);
      const fr = x => Q.F.fn([x, Q.z0[1]])[0], sr = n => x => Q.S([x, Q.z0[1]], n)[0];
      let lo = Infinity, hi = -Infinity; for (let i = 0; i <= 200; i++) { const y = fr(xr[0] + i / 200 * (xr[1] - xr[0])); if (isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } }
      if (!isFinite(lo)) { lo = -1; hi = 1; }
      const pad = Math.max(.5, (hi - lo) * .4), yr = rangeY([lo - pad, hi + pad], R), M = axes(ctx, b, xr, yr, C, { band: isFinite(Q.Rad) ? [Q.z0[0] - Q.Rad, Q.z0[0] + Q.Rad] : null });
      [1, 2, 3].filter(n => n < Q.N).forEach((n, i) => curve(ctx, sr(n), b, xr, M, C.muted, 1.2, [], [3, 3]));
      curve(ctx, fr, b, xr, M, C.ink, 2.5); curve(ctx, sr(Q.N), b, xr, M, C.blue, 3);
      return { title: `Im z = ${fmt(Q.z0[1], 3)}인 가로줄 위의 Re f와 부분합 S${Q.N}${isFinite(Q.Rad) ? ` (회색 띠: 수렴 범위 |x − x₀| < ${fmt(Q.Rad, 3)})` : ' (모든 x에서 수렴)'}`, frame: { b, xr, yr },
        legend: [['--ink', 'Re f'], ['--blue', `Re S${Q.N}`], ['--muted', 'S₁, S₂, S₃', true]], probe: x => [['Re f', fr(x)], [`Re S${Q.N}`, sr(Q.N)(x)]] };
    },
    ctdisk(ctx, w, h, C, cfg, R) {
      const Q = R.ctaylor, half = isFinite(Q.Rad) ? Q.Rad * 1.6 : 3, b = box(w, h, C), { M, xr, yr } = planeAxes(ctx, b, C, Q.z0, half);
      const G = 110, Gh = Math.max(40, Math.round(G * b.h / b.w)), off = document.createElement('canvas'); off.width = G; off.height = Gh;
      const c2 = off.getContext('2d'), img = c2.createImageData(G, Gh);
      for (let j = 0; j < Gh; j++) for (let i = 0; i < G; i++) {
        const z = [xr[0] + (i + .5) / G * (xr[1] - xr[0]), yr[1] - (j + .5) / Gh * (yr[1] - yr[0])], e = cabs(csub(Q.F.fn(z), Q.S(z, Q.N))), k = 4 * (j * G + i);
        const s = isFinite(e) ? Math.max(-1, Math.min(1, (Math.log10(e + 1e-16) + 2) / 3)) : 1, col = s < 0 ? mix([246, 246, 246], [31, 95, 208], -s) : mix([246, 246, 246], [207, 74, 18], s);
        img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
      }
      c2.putImageData(img, 0, 0); ctx.drawImage(off, b.l, b.t, b.w, b.h); planeAxes(ctx, b, C, Q.z0, half);
      if (isFinite(Q.Rad)) { ctx.save(); ctx.strokeStyle = C.ink; ctx.setLineDash([6, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(M.X(Q.z0[0]), M.Y(Q.z0[1]), Math.abs(M.X(Q.Rad) - M.X(0)), 0, 2 * PI); ctx.stroke(); ctx.restore(); }
      return { title: `오차 |f − S${Q.N}|: 파랑 작음(0.01 이하), 주황 큼${isFinite(Q.Rad) ? ` — 점선 원 |z − z₀| = ${fmt(Q.Rad, 3)} 안에서만 수렴` : ''}`, frame: { b, xr, yr }, probeXY: (x, y) => [`z = ${cText([x, y], 3)}`, `|f − S${Q.N}| = ${fmt(cabs(csub(Q.F.fn([x, y]), Q.S([x, y], Q.N))), 4)}`],
        legend: [['--blue', '오차 작음'], ['--hot', '오차 큼']], probe: x => [['|f − S|', cabs(csub(Q.F.fn([x, Q.z0[1]]), Q.S([x, Q.z0[1]], Q.N)))]] };
    },
  },
  summary(cfg, R) {
    const Q = R.ctaylor;
    return [['Taylor 급수', `${m(`f(z) = ${Q.F.src}`)}의 ${m(`z₀ = ${cText(Q.z0, 3)}`)} 중심 급수: 수렴반경 ${m(isFinite(Q.Rad) ? `R ≈ ${fmt(Q.Rad, 4)}` : 'R = ∞')}${isFinite(Q.Rad) ? ' (가장 가까운 특이점까지의 거리)' : ' (모든 z에서 수렴)'}.`]];
  },
  items: {
    ctaylor: { label: 'Taylor 급수', auto: true,
      problem: (cfg, R) => `$f(z) = ${prettyC(R.ctaylor.F.src)}$를 $z_0 = ${cExactTex(R.ctaylor.z0)}$ 중심의 Taylor 급수로 나타내고(처음 몇 항) 수렴반경을 구하시오.`,
      solution(cfg, R) {
        const Q = R.ctaylor, k = T_KNOWN[String(Q.F.src).replace(/\s+/g, '')], at0 = !Q.z0.some(Boolean), d = Q.z0.some(Boolean) ? `(${zMinus(Q.z0)})` : 'z', out = [];
        out.push('$a_n = \\frac{f^{(n)}(z_0)}{n!}$입니다.');
        if (k && at0) out.push(`잘 알려진 급수: $${k[1]}$.`);
        const deg = Q.exact ? Q.coef.reduce((m0, c, k) => cabs(c) > 1e-10 ? k : m0, 0) : Infinity, upto = Math.min(Q.N, 7);
        out.push(`$$f(z) = ${seriesTermsTex(Q.coef, upto, d)}${deg <= upto ? '' : ' + \\cdots'}$$`);
        out.push(isFinite(Q.Rad) ? `수렴반경은 $z_0$에서 가장 가까운 특이점까지의 거리로 $R \\approx ${fmt(Q.Rad, 4)}$입니다.` : `$f$가 모든 곳에서 해석적(전해석 함수)이므로 $R = \\infty$입니다.`);
        return out;
      } },
  },
});
defineTopic({
  id: 'complexTaylor', eq: 'complex', domain: 'ctaylor',
  role: () => 'f(z)와 중심 z₀',
  name: () => ['15장', 'Taylor 급수와 수렴반경'],
  uses: () => ['ctaylor'], params: () => ({}),
  fields: () => [{ k: 'fz', type: 'text', label: 'f(z)', hint: FZ_HINT, presets: [['exp(z)', 'eᶻ'], ['sin(z)', 'sin z'], ['cos(z)', 'cos z'], ['1/(1-z)', '1/(1 − z)'], ['1/(1+z^2)', '1/(1 + z²) (특이점 ±i)'], ['Ln(1+z)', 'Ln(1 + z)'], ['z^3 - 2z', 'z³ − 2z (다항식)']], preview: 'cfun' },
    { k: 'sz0', type: 'text', label: '중심 z₀', presets: Z_PRESETS, preview: 'cnum' }, { k: 'sN', type: 'range', label: '항의 개수 N', min: 1, max: 30 }],
  stages: () => [
    { id: 'coef', title: 'Taylor 계수', panel: 'ctcoef', md: String.raw`$a_n = \frac{f^{(n)}(z_0)}{n!} = \frac{1}{2\pi i}\oint_C \frac{f(z)}{(z - z_0)^{n+1}}dz$` },
    { id: 'partial', title: '부분합', panel: 'ctreal', md: String.raw`$S_N(z) = \sum_{n=0}^{N} a_n(z - z_0)^n$이 수렴 원 안에서만 $f$에 다가갑니다.` },
    { id: 'disk', title: '수렴 원과 특이점', panel: 'ctdisk', md: String.raw`수렴반경 $R$은 $z_0$에서 가장 가까운 특이점까지의 거리입니다. 색은 오차 $|f - S_N|$입니다.` },
  ],
});
