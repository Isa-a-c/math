'use strict';
/* 복소수 계산과 복소 수식(13장). 복소수는 [실수부, 허수부] 배열입니다.
   수식: z, i, x(= Re z), y(= Im z), pi, e, + − × ÷ ^, 곱하기 생략(2z, 3i), exp sin cos tan sinh cosh tanh Ln(log, ln) sqrt conj abs Re Im Arg.
   다항식 부분은 x, y의 다항식(복소 계수)으로도 계산해 u, v와 편도함수를 정확히 씁니다(cpoly). */
const cadd = (a, b) => [a[0] + b[0], a[1] + b[1]];
const csub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const cdiv = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
const cabs = a => Math.hypot(a[0], a[1]);
const carg = a => Math.atan2(a[1] || 0, a[0]);   // −0은 0으로: Arg(−1) = π (주값 −π < Arg ≤ π)
const cexp = a => { const r = Math.exp(a[0]); return [r * Math.cos(a[1]), r * Math.sin(a[1])]; };
const clog = a => [Math.log(cabs(a)), carg(a)];
const cconj = a => [a[0], -a[1]];
const ccos = a => [Math.cos(a[0]) * Math.cosh(a[1]), -Math.sin(a[0]) * Math.sinh(a[1])];
const csin = a => [Math.sin(a[0]) * Math.cosh(a[1]), Math.cos(a[0]) * Math.sinh(a[1])];
const csinh = a => [Math.sinh(a[0]) * Math.cos(a[1]), Math.cosh(a[0]) * Math.sin(a[1])];
const ccosh = a => [Math.cosh(a[0]) * Math.cos(a[1]), Math.sinh(a[0]) * Math.sin(a[1])];
const csqrt = a => { const r = cabs(a); if (!r) return [0, 0]; const re = Math.sqrt((r + a[0]) / 2), im = Math.sqrt(Math.max(0, (r - a[0]) / 2)); return [re, a[1] < 0 ? -im : im]; };
/** aᵇ. 지수가 정수이면 곱셈으로(원점에서도 정의), 아니면 주값 exp(b Ln a)입니다. */
function cpow(a, b) {
  if (b[1] === 0 && Number.isInteger(b[0]) && Math.abs(b[0]) <= 64) {
    let n = Math.abs(b[0]), r = [1, 0], p = a;
    while (n) { if (n & 1) r = cmul(r, p); p = cmul(p, p); n >>= 1; }
    return b[0] < 0 ? cdiv([1, 0], r) : r;
  }
  if (!a[0] && !a[1]) return b[0] > 0 ? [0, 0] : [NaN, NaN];
  return cexp(cmul(b, clog(a)));
}
const C_FUN = {
  exp: cexp, sin: csin, cos: ccos, tan: a => cdiv(csin(a), ccos(a)), sinh: csinh, cosh: ccosh, tanh: a => cdiv(csinh(a), ccosh(a)),
  fact: a => { const n = Math.round(a[0]); if (n < 0 || n > 170) return [NaN, NaN]; let r = 1; for (let k = 2; k <= n; k++) r *= k; return [r, 0]; },
  ln: clog, log: clog, Ln: clog, sqrt: csqrt, conj: cconj, abs: a => [cabs(a), 0], Re: a => [a[0], 0], Im: a => [a[1], 0], Arg: a => [carg(a), 0], arg: a => [carg(a), 0],
};

/* ── x, y의 다항식(복소 계수): {'a,b': [re, im]} = Σ c·xᵃyᵇ ── */
const CP = {
  c: v => ({ '0,0': v }),
  add(p, q, s = 1) { const r = { ...p }; for (const [k, v] of Object.entries(q)) r[k] = cadd(r[k] ?? [0, 0], [s * v[0], s * v[1]]); return CP.trim(r); },
  mul(p, q) { const r = {}; for (const [k1, v1] of Object.entries(p)) for (const [k2, v2] of Object.entries(q)) { const [a1, b1] = k1.split(',').map(Number), [a2, b2] = k2.split(',').map(Number), k = `${a1 + a2},${b1 + b2}`; r[k] = cadd(r[k] ?? [0, 0], cmul(v1, v2)); } return CP.trim(r); },
  pow(p, n) { let r = CP.c([1, 0]); for (let k = 0; k < n; k++) r = CP.mul(r, p); return r; },
  map(p, f) { const r = {}; for (const [k, v] of Object.entries(p)) r[k] = f(v); return CP.trim(r); },
  trim(p) { const r = {}; for (const [k, v] of Object.entries(p)) { const w = [Math.abs(v[0]) < 1e-12 ? 0 : v[0], Math.abs(v[1]) < 1e-12 ? 0 : v[1]]; if (w[0] || w[1]) r[k] = w; } return r; },
  /** ∂/∂x(var 0) 또는 ∂/∂y(var 1) */
  d(p, v) { const r = {}; for (const [k, c] of Object.entries(p)) { const e = k.split(',').map(Number); if (!e[v]) continue; const n = e[v]; e[v]--; r[e.join(',')] = [c[0] * n, c[1] * n]; } return CP.trim(r); },
  zero: p => !Object.keys(p).length,
  isConst: p => Object.keys(p).every(k => k === '0,0'),
};
/** 실수 계수 다항식을 수식(TeX)으로 씁니다. 차수 높은 항부터. */
function polyTexXY(p, part = 0) {
  const terms = Object.entries(p).map(([k, v]) => [k.split(',').map(Number), v[part]]).filter(([, c]) => Math.abs(c) > 1e-12)
    .sort((A, B) => (B[0][0] + B[0][1]) - (A[0][0] + A[0][1]) || B[0][0] - A[0][0]);
  if (!terms.length) return '0';
  return terms.map(([[a, b], c], i) => {
    const mono = `${a ? `x${a > 1 ? `^${a}` : ''}` : ''}${b ? `y${b > 1 ? `^${b}` : ''}` : ''}`, ac = Math.abs(c);
    const num = mono && Math.abs(ac - 1) < 1e-12 ? '' : numTex(ac);
    return `${i ? (c < 0 ? ' - ' : ' + ') : (c < 0 ? '-' : '')}${num}${mono}`;
  }).join('');
}
/** 짧은 분수(분모 ≤ 12)는 \frac로, 아니면 소수로 씁니다. */
function numTex(v) {
  for (let q = 1; q <= 12; q++) { const p = Math.round(v * q); if (Math.abs(p / q - v) < 1e-10) return q === 1 ? String(p) : `\\frac{${p}}{${q}}`; }
  return fmt(v, 4).replace('−', '-');
}
/** 실수부 다항식·허수부 다항식을 x, y 다항식 {u, v}로 나눕니다. */
const polyUV = p => ({ u: CP.map(p, c => [c[0], 0]), v: CP.map(p, c => [c[1], 0]) });

/** 복소 수식을 해석합니다. 결과: {fn: z → [re, im], usesZ, poly(다항식이면 x, y 다항식, 아니면 null)}. */
function compileC(src) {
  const s = String(src).replace(/−/g, '-').replace(/[·×]/g, '*').replace(/÷/g, '/').replace(/²/g, '^2').replace(/³/g, '^3').replace(/π/g, 'pi').trim();
  if (!s) throw new Error('식을 입력하십시오.');
  const toks = s.match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|[A-Za-z]+|[-+*/^(),]|\S/g) ?? [];
  let i = 0, usesZ = false;
  const peek = () => toks[i], take = () => toks[i++];
  const isPrimaryStart = t => t !== undefined && (/^[\d.]/.test(t) || /^[A-Za-z]/.test(t) || t === '(');
  // 노드: {f: z → 복소수, p: 다항식 또는 null}
  const K = v => ({ f: () => v, p: CP.c(v) });
  function expr() {
    let a = term();
    while (peek() === '+' || peek() === '-') { const op = take(), b = term(), fa = a.f, fb = b.f; a = { f: op === '+' ? z => cadd(fa(z), fb(z)) : z => csub(fa(z), fb(z)), p: a.p && b.p ? CP.add(a.p, b.p, op === '+' ? 1 : -1) : null }; }
    return a;
  }
  function term() {
    let a = unary();
    for (;;) {
      const t = peek();
      if (t === '*' || t === '/') { take(); const b = unary(), fa = a.f, fb = b.f; a = t === '*' ? { f: z => cmul(fa(z), fb(z)), p: a.p && b.p ? CP.mul(a.p, b.p) : null } : { f: z => cdiv(fa(z), fb(z)), p: a.p && b.p && CP.isConst(b.p) && (b.p['0,0'] ?? [0, 0]).some(Boolean) ? CP.mul(a.p, CP.c(cdiv([1, 0], b.p['0,0']))) : null }; }
      else if (isPrimaryStart(t)) { const b = power(), fa = a.f, fb = b.f; a = { f: z => cmul(fa(z), fb(z)), p: a.p && b.p ? CP.mul(a.p, b.p) : null }; }   // 2z, 3i, 2(z+1)
      else return a;
    }
  }
  function unary() {
    if (peek() === '-') { take(); const a = unary(), fa = a.f; return { f: z => { const v = fa(z); return [-v[0], -v[1]]; }, p: a.p ? CP.map(a.p, c => [-c[0], -c[1]]) : null }; }
    if (peek() === '+') { take(); return unary(); }
    return power();
  }
  function power() {
    const a = primary();
    if (peek() !== '^') return a;
    take();
    const b = unary(), fa = a.f, fb = b.f;
    let p = null;
    if (a.p && b.p && CP.isConst(b.p)) { const e = b.p['0,0'] ?? [0, 0]; if (!e[1] && Number.isInteger(e[0]) && e[0] >= 0 && e[0] <= 12) p = CP.pow(a.p, e[0]); }
    return { f: z => cpow(fa(z), fb(z)), p };
  }
  function primary() {
    const t = take();
    if (t === undefined) throw new Error('식이 끝나지 않았습니다.');
    if (t === '(') { const a = expr(); if (take() !== ')') throw new Error('괄호가 맞지 않습니다.'); return a; }
    if (/^[\d.]/.test(t)) { const v = Number(t); if (!isFinite(v)) throw new Error(`숫자 '${t}'를 읽을 수 없습니다.`); return K([v, 0]); }
    if (/^[A-Za-z]+$/.test(t)) {
      // iz, xy, zz처럼 붙여 쓴 한 글자 변수는 곱으로 나눕니다.
      if (t.length > 1 && /^[zixyj]+$/.test(t)) { toks.splice(i - 1, 1, ...t.split('')); i--; return primary(); }
      if (t === 'z') { usesZ = true; return { f: z => z, p: { '1,0': [1, 0], '0,1': [0, 1] } }; }
      if (t === 'x') { usesZ = true; return { f: z => [z[0], 0], p: { '1,0': [1, 0] } }; }
      if (t === 'y') { usesZ = true; return { f: z => [z[1], 0], p: { '0,1': [1, 0] } }; }
      if (t === 'i' || t === 'j') return K([0, 1]);
      if (t === 'pi') return K([PI, 0]);
      if (t === 'e') return K([Math.E, 0]);
      const fnName = Object.keys(C_FUN).find(k => k === t || k.toLowerCase() === t.toLowerCase());
      if (fnName) {
        let a;
        if (peek() === '(') { take(); a = expr(); if (take() !== ')') throw new Error('괄호가 맞지 않습니다.'); } else a = power();   // sin z처럼 괄호 없이도
        const g = C_FUN[fnName], fa = a.f;
        let p = null;
        if (a.p && fnName === 'conj') p = conjPoly(a.p);
        else if (a.p && fnName === 'Re') p = CP.map(a.p, c => [c[0], 0]);
        else if (a.p && fnName === 'Im') p = CP.map(a.p, c => [c[1], 0]);
        return { f: z => g(fa(z)), p };
      }
      throw new Error(`알 수 없는 글자 '${t}' (z, i, x, y와 exp, sin, cos, Ln, sqrt, conj, abs, Re, Im을 씁니다)`);
    }
    throw new Error(`'${t}'를 읽을 수 없습니다.`);
  }
  const node = expr();
  if (i < toks.length) throw new Error(toks[i] === ')' ? '괄호가 맞지 않습니다.' : `'${toks[i]}' 앞에서 식이 끝났습니다.`);
  return { fn: node.f, usesZ, poly: node.p };
}
/** conj(p): x, y는 실수이므로 계수만 켤레입니다. */
const conjPoly = p => CP.map(p, c => [c[0], -c[1]]);
/** z가 없는 복소 상수(예: 3+4i)를 읽습니다. */
function cConst(src, label) {
  let c;
  try { c = compileC(src); } catch (e) { throw new Error(`${label}: ${e.message}`); }
  if (c.usesZ) throw new Error(`${label}: z 없이 수를 쓰십시오(예: 3+4i).`);
  const v = c.fn([0, 0]);
  if (!isFinite(v[0]) || !isFinite(v[1])) throw new Error(`${label}: 값이 정의되지 않습니다.`);
  return v;
}
/** 복소수를 a + bi 글로 씁니다(d자리). tex면 −를 -로 씁니다. */
function cText(v, d = 4, tex = false) {
  const [a, b] = v.map(x => Math.abs(x) < .5 * 10 ** -d ? 0 : x), sgn = s => tex ? s.replace('−', '-') : s;
  if (!b) return sgn(fmt(a, d));
  const bi = Math.abs(b) === 1 ? 'i' : `${fmt(Math.abs(b), d)}i`;
  if (!a) return sgn(`${b < 0 ? '−' : ''}${bi}`);
  return sgn(`${fmt(a, d)} ${b < 0 ? '−' : '+'} ${bi}`);
}
/** 정수 성분이면 분수까지 정확히(a/b + c/d i), 아니면 소수로 씁니다(TeX). */
function cExactTex(v) {
  const part = x => numTex(Math.abs(x));
  const [a, b] = v.map(x => Math.abs(x) < 1e-12 ? 0 : x);
  if (!b) return `${a < 0 ? '-' : ''}${part(a)}`;
  const bi = Math.abs(Math.abs(b) - 1) < 1e-12 ? 'i' : `${part(b)}i`;
  if (!a) return `${b < 0 ? '-' : ''}${bi}`;
  return `${a < 0 ? '-' : ''}${part(a)} ${b < 0 ? '-' : '+'} ${bi}`;
}
/** 각을 π의 분수로(가능하면) 씁니다(TeX). */
function angleTex(t) {
  if (Math.abs(t) < 1e-12) return '0';
  for (const q of [1, 2, 3, 4, 6, 8, 12]) { const p = Math.round(t / PI * q); if (Math.abs(p / q * PI - t) < 1e-9) { const s = p < 0 ? '-' : '', a = Math.abs(p); return q === 1 ? `${s}${a > 1 ? a : ''}\\pi` : `${s}\\frac{${a > 1 ? a : ''}\\pi}{${q}}`; } }
  return fmt(t, 4).replace('−', '-');
}
/** 길이를 √(정수)로(가능하면) 씁니다(TeX). */
function rootTex(r) {
  const n = Math.round(r * r);
  if (Math.abs(n - r * r) > 1e-9) return fmt(r, 4);
  const k = Math.round(Math.sqrt(n));
  if (k * k === n) return String(k);
  let out = 1, rest = n; for (let f = 2; f * f <= rest; f++) while (rest % (f * f) === 0) { out *= f; rest /= f * f; }
  return `${out > 1 ? out : ''}\\sqrt{${rest}}`;
}
