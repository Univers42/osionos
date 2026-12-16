function cc(t) {
  const e = Object.values(t).filter((r) => typeof r == "number");
  return Object.entries(t).filter(([r, o]) => e.indexOf(+r) === -1).map(([r, o]) => o);
}
function Tf(t, e = "|") {
  return t.map((n) => ug(n)).join(e);
}
function uc(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class M_ {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function cu(t) {
  return new M_(t);
}
function O_(t) {
  return t == null;
}
function uu(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function z_(t, e) {
  const n = t / e, r = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - r) < o ? 0 : n - r;
}
function go(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function ig(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function gr(t) {
  return ig(t._zod.def) ?? t._zod.def.shape;
}
function sg(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const r = n();
      return go(this, e, r), r;
    },
    enumerable: !0,
    configurable: !0
  });
}
function ag(t, e, n) {
  e in t ? go(t, e, n) : t[e] = n;
}
function co(t, e, n, r) {
  const o = gr(e);
  for (const i of n) {
    const a = Object.getOwnPropertyDescriptor(o, i);
    a.enumerable && (a.get ? sg(t, i, () => {
      const l = e._zod.def.shape[i];
      return r ? r(l, i) : l;
    }) : ag(t, i, r ? r(a.value, i) : a.value));
  }
}
function L_(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const r = Object.getOwnPropertyDescriptor(e, n);
    r.enumerable && (r.get ? sg(t, n, () => e[n]) : ag(t, n, r.value));
  }
}
function wn(...t) {
  const e = {};
  for (const n of t) {
    const r = Object.getOwnPropertyDescriptors(n);
    Object.assign(e, r);
  }
  return Object.defineProperties({}, e);
}
function R_(t) {
  return JSON.stringify(t);
}
function F_(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const lg = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function Js(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const D_ = /* @__PURE__ */ cu(() => {
  if (Kn.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function Ji(t) {
  if (Js(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(Js(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function cg(t) {
  return Ji(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const N_ = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function No(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function Kr(t, e, n) {
  const r = new t._zod.constr(e ?? t._zod.def);
  return (!e || n?.parent) && (r._zod.parent = t), r;
}
function Pe(t) {
  const e = t;
  if (!e)
    return {};
  if (typeof e == "string")
    return { error: () => e };
  if (e?.message !== void 0) {
    if (e?.error !== void 0)
      throw new Error("Cannot specify both `message` and `error` params");
    e.error = e.message;
  }
  return delete e.message, typeof e.error == "string" ? { ...e, error: () => e.error } : e;
}
function ug(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function B_(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const dg = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, j_ = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function U_(t, e) {
  const n = t._zod.def, r = n.checks;
  if (r && r.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const i = {};
  return co(i, t, ya(t, e)), Kr(t, wn(n, { shape: i, checks: [] }));
}
function ya(t, e) {
  const n = gr(t), r = [];
  for (const o of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    e[o] && r.push(o);
  }
  return r;
}
function H_(t, e) {
  const n = t._zod.def, r = n.checks;
  if (r && r.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const i = new Set(ya(t, e)), a = {};
  return co(a, t, Reflect.ownKeys(gr(t)).filter((l) => !i.has(l))), Kr(t, wn(n, { shape: a, checks: [] }));
}
function W_(t, e) {
  if (!Ji(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const o = gr(t);
    for (const i of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(o, i) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return Kr(t, wn(t._zod.def, { shape: fg(t, e) }));
}
function fg(t, e) {
  const n = {};
  return co(n, t, Reflect.ownKeys(gr(t))), L_(n, e), n;
}
function Z_(t, e) {
  if (!Ji(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return Kr(t, wn(t._zod.def, { shape: fg(t, e) }));
}
function K_(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  co(n, t, Reflect.ownKeys(gr(t))), co(n, e, Reflect.ownKeys(gr(e)));
  const r = wn(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return Kr(t, r);
}
function Cf(t, e, n, r = "partial") {
  const i = e._zod.def.checks;
  if (i && i.length > 0)
    throw new Error(`.${r}() cannot be used on object schemas containing refinements`);
  const l = n ? new Set(ya(e, n)) : void 0, c = {};
  return co(c, e, Reflect.ownKeys(gr(e)), t && ((u, f) => l && !l.has(f) ? u : new t({ type: "optional", innerType: u }))), Kr(e, wn(e._zod.def, { shape: c, checks: [] }));
}
function J_(t, e, n) {
  const r = n ? new Set(ya(e, n)) : void 0, o = {};
  return co(o, e, Reflect.ownKeys(gr(e)), (i, a) => (
    // overwrite with non-optional
    r && !r.has(a) ? i : new t({ type: "nonoptional", innerType: i })
  )), Kr(e, wn(e._zod.def, { shape: o }));
}
function Bn(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function V_(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function ba(t, e) {
  return e.map((n) => {
    var r;
    return (r = n).path ?? (r.path = []), n.path.unshift(t), n;
  });
}
function vi(t) {
  return typeof t == "string" ? t : t?.message;
}
function Af(t, e, n) {
  var r;
  for (let o = e; o < t.length; o++)
    (r = t[o]).schema ?? (r.schema = n);
}
function Qo(t, e, n) {
  var r;
  const o = t.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (r = t).schema ?? (r.schema = t.inst) : t.schema = t.inst);
  const i = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, a = t.message ? t.message : vi(t.inst?._zod.def?.error?.(t)) ?? vi(i?.(t)) ?? vi(e?.error?.(t)) ?? vi(n.customError?.(t)) ?? vi(n.localeError?.(t)) ?? "Invalid input", l = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (l[c] = t[c]);
  return l.path ?? (l.path = []), l.message = a, e?.reportInput && (l.input = t.input), l;
}
const G_ = /[\uD800-\uDBFF]/;
function du(t) {
  const e = t.length;
  if (!G_.test(t))
    return e;
  let n = e;
  for (let r = 0; r < e - 1; r++)
    (t.charCodeAt(r) & 64512) === 55296 && (t.charCodeAt(r + 1) & 64512) === 56320 && (n--, r++);
  return n;
}
function fu(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function q_(t) {
  const e = typeof t;
  switch (e) {
    case "number":
      return Number.isNaN(t) ? "nan" : "number";
    case "object": {
      if (t === null)
        return "null";
      if (Array.isArray(t))
        return "array";
      const n = t;
      if (n && Object.getPrototypeOf(n) !== Object.prototype && "constructor" in n && n.constructor)
        return n.constructor.name;
    }
  }
  return e;
}
function Vi(...t) {
  const [e, n, r] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: r
  } : { ...e };
}
function Y_(t, e) {
  for (const n in e) {
    const r = Object.getOwnPropertyDescriptor(e, n);
    r.get ? Object.defineProperty(t, n, { ...r, enumerable: !1 }) : X_(t, n, r.value);
  }
}
function Br(t, e, n, r = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: r, value: n }), n;
}
function hg(t, e, n) {
  return Br(t, e, n, !1);
}
function pg(t, e) {
  for (const n in t) {
    const r = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return Br(this, n, r(this));
      },
      set(o) {
        Br(this, n, o);
      }
    });
  }
  return e;
}
function X_(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : Br(this, e, n.bind(this));
    },
    set(r) {
      Br(this, e, r);
    }
  });
}
function Q_(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let yl, Ir = !1;
const $_ = {
  configurable: !0,
  get() {
    Ir = !0;
  }
};
function pt(t, e, n) {
  const r = Object.getPrototypeOf(t._zod);
  if (e in r && yl !== t._zod) {
    yl = void 0;
    return;
  }
  yl = t._zod, Object.defineProperty(r, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, $_);
      const o = Ir;
      Ir = !1;
      try {
        const i = n(this);
        return Ir ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: i }), Ir = Ir || o, i;
      } catch (i) {
        throw delete this[e], Ir = Ir || o, i;
      }
    },
    set(o) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o });
    }
  });
}
function ey(t, e, n, r) {
  const o = Q_(t, e);
  o && Object.defineProperty(o, e, {
    configurable: !0,
    get() {
      const i = { configurable: !0, writable: !0, enumerable: r, value: void 0 };
      return Object.defineProperty(this, e, i), i.value = n(this), Object.defineProperty(this, e, i), i.value;
    },
    set(i) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, enumerable: r, value: i });
    }
  });
}
const ty = "~constantCatch";
function ny(t) {
  const e = () => t;
  return e[ty] = !0, e;
}
var Pf;
const bl = { value: void 0, enumerable: !1 };
let If = "captureStackTrace" in Error ? Error : null;
function ry(t) {
  const e = If;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return If = null, new t();
      }
      try {
        return new t();
      } finally {
        e.stackTraceLimit = n;
      }
    }
  }
  return new t();
}
function ie(t, e, n, r) {
  const o = {};
  function i(h) {
    this.def = h, this.constr = d, this.traits = /* @__PURE__ */ new Set();
  }
  i.prototype = o;
  const a = n, l = a && /* @__PURE__ */ new WeakSet();
  function c(h, g) {
    if (h._zod) {
      if (h._zod.traits.has(t))
        return;
    } else {
      bl.value = new i(g);
      try {
        Object.defineProperty(h, "_zod", bl);
      } finally {
        bl.value = void 0;
      }
    }
    if (h._zod.traits.add(t), e(h, g), l) {
      const w = Object.getPrototypeOf(h), b = h._zod.constr.prototype;
      let k = w;
      for (; k && k !== b; )
        k = Object.getPrototypeOf(k);
      const P = k ?? w;
      l.has(P) || (l.add(P), Y_(P, a));
    }
    const v = d.prototype;
    for (const w in v)
      Object.prototype.hasOwnProperty.call(v, w) && (w in h || (h[w] = v[w].bind(h)));
  }
  const u = r?.Parent ?? Object;
  class f extends u {
  }
  Object.defineProperty(f, "name", { value: t });
  function d(h) {
    const g = r?.Parent ? ry(f) : this;
    c(g, h);
    const v = g._zod.deferred;
    if (v) {
      for (const b of v)
        b();
      g._zod.deferred = void 0;
    }
    const w = globalThis.__zod_globalConfig?.postProcessor;
    return w && w(g), g;
  }
  return Object.defineProperty(d, "init", { value: c }), Object.defineProperty(d, Symbol.hasInstance, {
    value: (h) => r?.Parent && h instanceof r.Parent ? !0 : h?._zod?.traits?.has(t)
  }), Object.defineProperty(d, "name", { value: t }), d;
}
class no extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class gg extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(Pf = globalThis).__zod_globalConfig ?? (Pf.__zod_globalConfig = {});
const Kn = globalThis.__zod_globalConfig;
function _r(t) {
  return t && Object.assign(Kn, t), Kn;
}
function oy() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, uc, 2)), t.message;
}
function iy(t) {
  this._zod.message = t;
}
const sy = {
  get: oy,
  set: iy,
  enumerable: !0,
  configurable: !0
}, wl = { value: void 0, enumerable: !1 }, Mf = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), ay = (t, e) => {
  t.name = "$ZodError", wl.value = e, Object.defineProperty(t, "issues", wl), wl.value = void 0, Object.defineProperty(t, "message", sy);
  const n = Object.getPrototypeOf(t);
  Mf.has(n) || (Mf.add(n), Object.defineProperty(n, "toString", {
    configurable: !0,
    enumerable: !1,
    get() {
      const r = () => this.message;
      return Object.defineProperty(this, "toString", { value: r, configurable: !0, writable: !0 }), r;
    },
    set(r) {
      Object.defineProperty(this, "toString", { value: r, configurable: !0, writable: !0 });
    }
  }));
}, ly = ie("$ZodError", ay);
function cy(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function uy(t, e = (n) => n.message) {
  const n = {}, r = [];
  for (const o of t.issues)
    o.path.length > 0 ? cy(n, o.path[0], () => []).push(e(o)) : r.push(e(o));
  return { formErrors: r, fieldErrors: n };
}
function dy(t, e = (n) => n.message) {
  const n = { _errors: [] }, r = (o, i = []) => {
    for (const a of o.issues)
      if (a.code === "invalid_union" && a.errors.length)
        a.errors.map((l) => r({ issues: l }, [...i, ...a.path]));
      else if (a.code === "invalid_key")
        r({ issues: a.issues }, [...i, ...a.path]);
      else if (a.code === "invalid_element")
        r({ issues: a.issues }, [...i, ...a.path]);
      else {
        const l = [...i, ...a.path];
        if (l.length === 0)
          n._errors.push(e(a));
        else {
          let c = n, u = 0;
          for (; u < l.length; ) {
            const f = l[u], d = u === l.length - 1;
            if (f === "_errors") {
              d && c._errors.push(e(a)), u++;
              continue;
            }
            Object.prototype.hasOwnProperty.call(c, f) || Object.defineProperty(c, f, {
              value: { _errors: [] },
              enumerable: !0,
              writable: !0,
              configurable: !0
            });
            const h = c[f];
            d && h._errors.push(e(a)), c = h, u++;
          }
        }
      }
  };
  return r(t), n;
}
function wa(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const hu = (t) => {
  const e = (n, r, o, i) => {
    const a = o ? { ...o, async: !1 } : { async: !1 }, l = n._zod.run({ value: r, issues: [] }, a);
    if (l instanceof Promise)
      throw new no();
    if (l.issues.length) {
      const c = new (i?.Err ?? t)(l.issues.map((u) => Qo(u, a, _r())));
      throw lg(c, i?.callee ?? e), c;
    }
    return l.value;
  };
  return e;
}, pu = (t) => {
  const e = async (n, r, o, i) => {
    const a = o ? { ...o, async: !0 } : { async: !0 };
    let l = n._zod.run({ value: r, issues: [] }, a);
    if (l instanceof Promise && (l = await l), l.issues.length) {
      const c = new (i?.Err ?? t)(l.issues.map((u) => Qo(u, a, _r())));
      throw lg(c, i?.callee ?? e), c;
    }
    return l.value;
  };
  return e;
}, gu = (t) => (e, n, r) => {
  const o = r ? { ...r, async: !1 } : { async: !1 }, i = e._zod.run({ value: n, issues: [] }, o);
  if (i instanceof Promise)
    throw new no();
  return i.issues.length ? vg(t, i.issues, o) : { success: !0, data: i.value };
};
function vg(t, e, n) {
  let r;
  return {
    success: !1,
    get error() {
      return r || (r = new t(e.map((o) => Qo(o, n, _r()))), e = void 0, n = void 0), r;
    },
    set error(o) {
      r = o, e = void 0, n = void 0;
    }
  };
}
const vu = (t) => async (e, n, r) => {
  const o = r ? { ...r, async: !0 } : { async: !0 };
  let i = e._zod.run({ value: n, issues: [] }, o);
  return i instanceof Promise && (i = await i), i.issues.length ? vg(t, i.issues, o) : { success: !0, data: i.value };
}, fy = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), hy = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), py = ((t, e, n) => {
  const r = t._zod.bag.validator;
  if (r !== void 0) {
    if (r(e) !== fy)
      return !0;
    if (r.definite === !0 && n === void 0)
      return !1;
  }
  return gy(t, e, n);
});
function gy(t, e, n) {
  const r = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = t._zod.bag.fallbackRun;
  let i;
  if (o ? (r[hy] = !0, i = o({ value: e, issues: [] }, r)) : i = t._zod.run({ value: e, issues: [] }, r), i instanceof Promise)
    throw new no();
  return i.issues.length === 0;
}
const vy = async (t, e, n) => {
  const r = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = t._zod.run({ value: e, issues: [] }, r);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, my = (t) => {
  const e = hu(t), n = (r, o, i, a) => {
    const l = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return e(r, o, l, wa(n, a));
  };
  return n;
}, _y = (t) => {
  const e = hu(t), n = (r, o, i, a) => e(r, o, i, wa(n, a));
  return n;
}, yy = (t) => {
  const e = pu(t), n = async (r, o, i, a) => {
    const l = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return await e(r, o, l, wa(n, a));
  };
  return n;
}, by = (t) => {
  const e = pu(t), n = async (r, o, i, a) => await e(r, o, i, wa(n, a));
  return n;
}, wy = (t) => (e, n, r) => {
  const o = r ? { ...r, direction: "backward" } : { direction: "backward" };
  return gu(t)(e, n, o);
}, ky = (t) => (e, n, r) => gu(t)(e, n, r), Sy = (t) => async (e, n, r) => {
  const o = r ? { ...r, direction: "backward" } : { direction: "backward" };
  return vu(t)(e, n, o);
}, xy = (t) => async (e, n, r) => vu(t)(e, n, r), Ey = /^[cC][0-9a-z]{6,}$/, Ty = /^[0-9a-z]+$/, Cy = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, Ay = /^[0-9a-vA-V]{20}$/, Py = /^[A-Za-z0-9]{27}$/, Iy = /^[a-zA-Z0-9_-]{21}$/;
function My(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const Oy = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, zy = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, Of = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, Ly = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, Ry = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function Fy() {
  return new RegExp(Ry, "u");
}
const Dy = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, Ny = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, By = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, jy = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, Uy = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, Hy = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, Wy = /^https?$/, Zy = /^\+[1-9]\d{6,14}$/, mg = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function Ky(t) {
  return new RegExp(`^${t}$`);
}
const Jy = /* @__PURE__ */ Ky(mg);
function dc(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function Vy(t) {
  return new RegExp(`^${dc(t)}$`);
}
function Gy(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${dc({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, r = t.local ? `${n}|${dc({ precision: t.precision })}` : n;
  return new RegExp(`^${mg}T(?:${r})$`);
}
const qy = /^[\s\S]{0,}$/, Yy = /^-?\d+(?:\.\d+)?$/, Xy = /^(?:true|false)$/i, Qy = /^[^A-Z]*$/, $y = /^[^a-z]*$/, mn = /* @__PURE__ */ ie("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), mu = (t) => {
  const e = t.value;
  return !O_(e) && e.length !== void 0;
}, Vs = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, _g = /* @__PURE__ */ ie("$ZodCheckLessThan", (t, e) => {
  mn.init(t, e);
  const n = Vs[typeof e.value];
  t._zod.check = (r) => {
    (e.inclusive ? r.value <= e.value : r.value < e.value) || r.issues.push({
      origin: Vs[typeof r.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: r.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), yg = /* @__PURE__ */ ie("$ZodCheckGreaterThan", (t, e) => {
  mn.init(t, e);
  const n = Vs[typeof e.value];
  t._zod.check = (r) => {
    (e.inclusive ? r.value >= e.value : r.value > e.value) || r.issues.push({
      origin: Vs[typeof r.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: r.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), eb = /* @__PURE__ */ ie("$ZodCheckMultipleOf", (t, e) => {
  mn.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : z_(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), tb = /* @__PURE__ */ ie("$ZodCheckNumberFormat", (t, e) => {
  mn.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), r = n ? "int" : "number", [o, i] = dg[e.format];
  t._zod.check = (a) => {
    const l = a.value;
    if (n) {
      if (!Number.isInteger(l)) {
        a.issues.push({
          expected: r,
          format: e.format,
          code: "invalid_type",
          continue: !1,
          input: l,
          inst: t
        });
        return;
      }
      if (!Number.isSafeInteger(l)) {
        l > 0 ? a.issues.push({
          input: l,
          code: "too_big",
          maximum: Number.MAX_SAFE_INTEGER,
          note: "Integers must be within the safe integer range.",
          inst: t,
          origin: r,
          inclusive: !0,
          continue: !e.abort
        }) : a.issues.push({
          input: l,
          code: "too_small",
          minimum: Number.MIN_SAFE_INTEGER,
          note: "Integers must be within the safe integer range.",
          inst: t,
          origin: r,
          inclusive: !0,
          continue: !e.abort
        });
        return;
      }
    }
    l < o && a.issues.push({
      origin: "number",
      input: l,
      code: "too_small",
      minimum: o,
      inclusive: !0,
      inst: t,
      continue: !e.abort
    }), l > i && a.issues.push({
      origin: "number",
      input: l,
      code: "too_big",
      maximum: i,
      inclusive: !0,
      inst: t,
      continue: !e.abort
    });
  };
}), nb = /* @__PURE__ */ ie("$ZodCheckMaxLength", (t, e) => {
  var n;
  mn.init(t, e), (n = t._zod.def).when ?? (n.when = mu), t._zod.check = (r) => {
    const o = r.value, i = o.length;
    if ((typeof o == "string" && i > e.maximum ? du(o) : i) <= e.maximum)
      return;
    const l = fu(o);
    r.issues.push({
      origin: l,
      code: "too_big",
      maximum: e.maximum,
      inclusive: !0,
      input: o,
      inst: t,
      continue: !e.abort
    });
  };
}), rb = /* @__PURE__ */ ie("$ZodCheckMinLength", (t, e) => {
  var n;
  mn.init(t, e), (n = t._zod.def).when ?? (n.when = mu), t._zod.check = (r) => {
    const o = r.value, i = o.length;
    if ((typeof o == "string" && i >= e.minimum && i < e.minimum * 2 ? du(o) : i) >= e.minimum)
      return;
    const l = fu(o);
    r.issues.push({
      origin: l,
      code: "too_small",
      minimum: e.minimum,
      inclusive: !0,
      input: o,
      inst: t,
      continue: !e.abort
    });
  };
}), ob = /* @__PURE__ */ ie("$ZodCheckLengthEquals", (t, e) => {
  var n;
  mn.init(t, e), (n = t._zod.def).when ?? (n.when = mu), t._zod.check = (r) => {
    const o = r.value, i = o.length, a = typeof o == "string" && i >= e.length && i <= e.length * 2 ? du(o) : i;
    if (a === e.length)
      return;
    const l = fu(o), c = a > e.length;
    r.issues.push({
      origin: l,
      ...c ? { code: "too_big", maximum: e.length } : { code: "too_small", minimum: e.length },
      inclusive: !0,
      exact: !0,
      input: r.value,
      inst: t,
      continue: !e.abort
    });
  };
}), ka = /* @__PURE__ */ ie("$ZodCheckStringFormat", (t, e) => {
  var n, r;
  mn.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (o) => {
    e.pattern.lastIndex = 0, !e.pattern.test(o.value) && o.issues.push({
      origin: "string",
      code: "invalid_format",
      format: e.format,
      input: o.value,
      ...e.pattern ? { pattern: e.pattern.toString() } : {},
      inst: t,
      continue: !e.abort
    });
  }) : (r = t._zod).check ?? (r.check = () => {
  });
}), ib = /* @__PURE__ */ ie("$ZodCheckRegex", (t, e) => {
  ka.init(t, e), t._zod.check = (n) => {
    e.pattern.lastIndex = 0, !e.pattern.test(n.value) && n.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: n.value,
      pattern: e.pattern.toString(),
      inst: t,
      continue: !e.abort
    });
  };
}), sb = /* @__PURE__ */ ie("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = Qy), ka.init(t, e);
}), ab = /* @__PURE__ */ ie("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = $y), ka.init(t, e);
}), lb = /* @__PURE__ */ ie("$ZodCheckIncludes", (t, e) => {
  mn.init(t, e);
  const n = No(e.includes), r = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
  e.pattern = r, t._zod.check = (o) => {
    o.value.includes(e.includes, e.position) || o.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: e.includes,
      input: o.value,
      inst: t,
      continue: !e.abort
    });
  };
}), cb = /* @__PURE__ */ ie("$ZodCheckStartsWith", (t, e) => {
  mn.init(t, e);
  const n = new RegExp(`^${No(e.prefix)}.*`);
  e.pattern ?? (e.pattern = n), t._zod.check = (r) => {
    r.value.startsWith(e.prefix) || r.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: e.prefix,
      input: r.value,
      inst: t,
      continue: !e.abort
    });
  };
}), ub = /* @__PURE__ */ ie("$ZodCheckEndsWith", (t, e) => {
  mn.init(t, e);
  const n = new RegExp(`.*${No(e.suffix)}$`);
  e.pattern ?? (e.pattern = n), t._zod.check = (r) => {
    r.value.endsWith(e.suffix) || r.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: e.suffix,
      input: r.value,
      inst: t,
      continue: !e.abort
    });
  };
}), db = /* @__PURE__ */ ie("$ZodCheckOverwrite", (t, e) => {
  mn.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class fb {
  constructor(e = [], n = {}) {
    this.content = [], this.indent = 0, this.args = e, this.closed = n;
  }
  // the compiler catches a child's throw and keeps writing into this doc, so the indent has to unwind with it
  indented(e) {
    this.indent += 1;
    try {
      e(this);
    } finally {
      this.indent -= 1;
    }
  }
  write(e) {
    if (typeof e == "function") {
      e(this, { execution: "sync" }), e(this, { execution: "async" });
      return;
    }
    const r = e.split(`
`).filter((a) => a), o = Math.min(...r.map((a) => a.length - a.trimStart().length)), i = r.map((a) => a.slice(o)).map((a) => " ".repeat(this.indent * 2) + a);
    for (const a of i)
      this.content.push(a);
  }
  compile() {
    const e = Function, n = this?.content ?? [""];
    return new e(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {
${n.join(`
`)}
};`)(...Object.values(this.closed));
  }
}
const hb = {
  major: 4,
  minor: 6,
  patch: 4
}, Et = /* @__PURE__ */ ie("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = hb;
  const r = t._zod.def.checks, o = t._zod.traits.has("$ZodCheck") ? [t, ...r ?? []] : r?.length ? [...r] : [];
  for (const i of o)
    for (const a of i._zod.onattach)
      a(t);
  if (o.length === 0)
    (n = t._zod).deferred ?? (n.deferred = []), t._zod.deferred?.push(() => {
      t._zod.run = t._zod.parse;
    });
  else {
    const i = (l, c, u) => {
      if (l.memo)
        return l;
      let f = Bn(l), d;
      for (const h of c) {
        if (h._zod.def.when) {
          if (V_(l) || !h._zod.def.when(l))
            continue;
        } else if (f)
          continue;
        const g = l.issues.length, v = h._zod.check(l);
        if (v instanceof Promise && u?.async === !1)
          throw new no();
        if (d || v instanceof Promise)
          d = (d ?? Promise.resolve()).then(async () => {
            await v, l.issues.length !== g && (Af(l.issues, g, t), f || (f = Bn(l, g)));
          });
        else {
          if (l.issues.length === g)
            continue;
          Af(l.issues, g, t), f || (f = Bn(l, g));
        }
      }
      return d ? d.then(() => l) : l;
    }, a = (l, c, u) => {
      if (Bn(l))
        return l.aborted = !0, l;
      const f = i(c, o, u);
      if (f instanceof Promise) {
        if (u.async === !1)
          throw new no();
        return f.then((d) => t._zod.parse(d, u));
      }
      return t._zod.parse(f, u);
    };
    t._zod.run = (l, c) => {
      if (c.skipChecks)
        return t._zod.parse(l, c);
      if (c.direction === "backward") {
        const f = t._zod.parse({ value: l.value, issues: [] }, { ...c, skipChecks: !0 });
        return f instanceof Promise ? f.then((d) => a(d, l, c)) : a(f, l, c);
      }
      const u = t._zod.parse(l, c);
      if (u instanceof Promise) {
        if (c.async === !1)
          throw new no();
        return u.then((f) => i(f, o, c));
      }
      return i(u, o, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return hg(this, "~standard", wg(this));
  },
  set "~standard"(t) {
    Br(this, "~standard", t);
  }
}), bg = (t, e) => t.issues.length ? { issues: t.issues.map((n) => Qo(n, e, _r())) } : { value: t.value };
async function pb(t, e) {
  const n = { async: !0 };
  return bg(await t._zod.run({ value: e, issues: [] }, n), n);
}
function wg(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const r = t._zod.run({ value: e, issues: [] }, n);
        if (!(r instanceof Promise))
          return bg(r, n);
      } catch {
      }
      return pb(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const _u = /* @__PURE__ */ ie("$ZodString", (t, e) => {
  Et.init(t, e), t._zod.pattern = e.pattern ?? qy, t._zod.parse = (n, r) => {
    if (e.coerce)
      try {
        n.value = String(n.value);
      } catch {
      }
    return typeof n.value == "string" || n.issues.push({
      expected: "string",
      code: "invalid_type",
      input: n.value,
      inst: t
    }), n;
  };
}), Tt = /* @__PURE__ */ ie("$ZodStringFormat", (t, e) => {
  ka.init(t, e), _u.init(t, e);
}), gb = /* @__PURE__ */ ie("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = zy), Tt.init(t, e);
}), vb = /* @__PURE__ */ ie("$ZodUUID", (t, e) => {
  if (e.version) {
    const r = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    }[e.version];
    if (r === void 0)
      throw new Error(`Invalid UUID version: "${e.version}"`);
    e.pattern ?? (e.pattern = Of(r));
  } else
    e.pattern ?? (e.pattern = Of());
  Tt.init(t, e);
}), mb = /* @__PURE__ */ ie("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = Ly), Tt.init(t, e);
}), kg = 1, Gs = 2;
function Sg(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function _b(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? Sg(t) || Gs : yb(t, e);
}
function yb(t, e) {
  if (!e.normalize && e.protocol?.source === Wy.source && !/^https?:\/\//i.test(t))
    return kg;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? Gs;
    }
    return new URL(t);
  } catch {
    return Gs;
  }
}
const bb = /[\t\n\r]/g;
function zf(t) {
  return t.replace(bb, "");
}
function wb(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function kb(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const Sb = /* @__PURE__ */ ie("$ZodURL", (t, e) => {
  Tt.init(t, e), t._zod.check = (n) => {
    try {
      const r = n.value.trim(), o = _b(r, e);
      if (o === kg) {
        n.issues.push({
          code: "invalid_format",
          format: "url",
          note: "Invalid URL format",
          input: n.value,
          inst: t,
          continue: !e.abort
        });
        return;
      }
      if (o === Gs) {
        n.issues.push({
          code: "invalid_format",
          format: "url",
          input: n.value,
          inst: t,
          continue: !e.abort
        });
        return;
      }
      if (o === !0) {
        n.value = zf(r);
        return;
      }
      e.hostname && !wb(o, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !kb(o, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? o.href : zf(r);
      return;
    } catch {
      n.issues.push({
        code: "invalid_format",
        format: "url",
        input: n.value,
        inst: t,
        continue: !e.abort
      });
    }
  };
}), xb = /* @__PURE__ */ ie("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = Fy()), Tt.init(t, e);
}), Eb = /* @__PURE__ */ ie("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? Iy : My(e.length)), Tt.init(t, e);
}), Tb = /* @__PURE__ */ ie("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = Ey), Tt.init(t, e);
}), Cb = /* @__PURE__ */ ie("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = Ty), Tt.init(t, e);
}), Ab = /* @__PURE__ */ ie("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = Cy), Tt.init(t, e);
}), Pb = /* @__PURE__ */ ie("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = Ay), Tt.init(t, e);
}), Ib = /* @__PURE__ */ ie("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = Py), Tt.init(t, e);
}), Mb = /* @__PURE__ */ ie("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = Gy(e)), Tt.init(t, e);
}), Ob = /* @__PURE__ */ ie("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = Jy), Tt.init(t, e);
}), zb = /* @__PURE__ */ ie("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = Vy(e)), Tt.init(t, e);
}), Lb = /* @__PURE__ */ ie("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = Oy), Tt.init(t, e);
}), Rb = /* @__PURE__ */ ie("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = Dy), Tt.init(t, e);
}), Fb = /^[0-9a-fA-F:.]+$/;
function xg(t) {
  return Fb.test(t) ? Sg(`http://[${t}]`) : !1;
}
const Db = /* @__PURE__ */ ie("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = Ny), Tt.init(t, e), t._zod.check = (n) => {
    xg(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Nb = /* @__PURE__ */ ie("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = By), Tt.init(t, e);
});
function Bb(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, r] = e;
  if (!r)
    return !1;
  const o = Number(r);
  return `${o}` !== r || o < 0 || o > 128 ? !1 : xg(n);
}
const jb = /* @__PURE__ */ ie("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = jy), Tt.init(t, e), t._zod.check = (n) => {
    Bb(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function Eg(t) {
  if (t === "")
    return !0;
  if (/\s/.test(t) || t.length % 4 !== 0)
    return !1;
  try {
    return atob(t), !0;
  } catch {
    return !1;
  }
}
const Tg = /^[0-9a-zA-Z+/]*={0,2}$/, Ub = /* @__PURE__ */ ie("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = Tg), Tt.init(t, e), t._zod.check = (n) => {
    Eg(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), yu = /^[A-Za-z0-9_-]*$/;
function Hb(t) {
  if (!yu.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (r) => r === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return Eg(n);
}
const Wb = /* @__PURE__ */ ie("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = yu), Tt.init(t, e), t._zod.check = (n) => {
    Hb(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Zb = /* @__PURE__ */ ie("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = Zy), Tt.init(t, e);
});
function Kb(t, e = null) {
  try {
    const n = t.split(".");
    if (n.length !== 3)
      return !1;
    const [r] = n;
    if (!r)
      return !1;
    const o = JSON.parse(atob(r));
    return !("typ" in o && o?.typ !== "JWT" || !o.alg || e && (!("alg" in o) || o.alg !== e));
  } catch {
    return !1;
  }
}
const Jb = /* @__PURE__ */ ie("$ZodJWT", (t, e) => {
  Tt.init(t, e), t._zod.check = (n) => {
    Kb(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Cg = /* @__PURE__ */ ie("$ZodNumber", (t, e) => {
  Et.init(t, e), t._zod.pattern = Yy, t._zod.parse = (n, r) => {
    if (e.coerce)
      try {
        n.value = Number(n.value);
      } catch {
      }
    const o = n.value;
    if (typeof o == "number" && !Number.isNaN(o) && Number.isFinite(o))
      return n;
    const i = typeof o == "number" ? Number.isNaN(o) ? "NaN" : Number.isFinite(o) ? void 0 : String(o) : void 0;
    return n.issues.push({
      expected: "number",
      code: "invalid_type",
      input: o,
      inst: t,
      ...i ? { received: i } : {}
    }), n;
  };
}), Vb = /* @__PURE__ */ ie("$ZodNumberFormat", (t, e) => {
  tb.init(t, e), Cg.init(t, e);
}), Gb = /* @__PURE__ */ ie("$ZodBoolean", (t, e) => {
  Et.init(t, e), t._zod.pattern = Xy, t._zod.parse = (n, r) => {
    if (e.coerce)
      try {
        n.value = !!n.value;
      } catch {
      }
    const o = n.value;
    return typeof o == "boolean" || n.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input: o,
      inst: t
    }), n;
  };
}), qb = /* @__PURE__ */ ie("$ZodUnknown", (t, e) => {
  Et.init(t, e), t._zod.parse = (n) => n;
}), Yb = /* @__PURE__ */ ie("$ZodNever", (t, e) => {
  Et.init(t, e), t._zod.parse = (n, r) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function Lf(t, e, n) {
  t.issues.length && e.issues.push(...ba(n, t.issues)), e.value[n] = t.value;
}
const Xb = /* @__PURE__ */ ie("$ZodArray", (t, e) => {
  Et.init(t, e);
  const n = Kn.memoizer;
  n?.attach(t), t._zod.parse = (r, o) => {
    const i = r.value;
    if (!Array.isArray(i))
      return r.issues.push({
        expected: "array",
        code: "invalid_type",
        input: i,
        inst: t
      }), r;
    r.value = n ? n.alloc(t, r, Array(i.length), o) : Array(i.length);
    const a = [], l = o?.abortEarly;
    for (let c = 0; c < i.length; c++) {
      const u = i[c], f = e.element._zod.run({
        value: u,
        issues: []
      }, o);
      if (f instanceof Promise)
        a.push(f.then((d) => Lf(d, r, c)));
      else if (Lf(f, r, c), l && f.issues.length !== 0 && Bn(f))
        break;
    }
    return a.length ? Promise.all(a).then(() => r) : r;
  };
});
function qs(t, e, n, r, o, i) {
  const a = n in r, l = i === "optional";
  if (!(!a && l && o === "optional")) {
    if (t.issues.length) {
      if (o !== void 0 && l && !a)
        return;
      e.issues.push(...ba(n, t.issues));
    }
    if (!a && o === void 0) {
      t.issues.length || e.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: void 0,
        path: [n]
      });
      return;
    }
    t.value === void 0 ? (a || o === "defaulted" && !l) && (e.value[n] = void 0) : e.value[n] = t.value;
  }
}
const Qb = [];
function Ag(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), r = n.length ? n : Qb, o = r.length ? [...e, ...r] : e;
  for (const a of o)
    if (!t.shape?.[a]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(a)}": expected a Zod schema`);
  const i = B_(t.shape);
  return {
    ...t,
    allKeys: o,
    symbolKeys: r,
    // string-only: handleCatchall matches it against `for...in`, which never yields a symbol
    keySet: new Set(e),
    numKeys: e.length,
    optionalKeys: new Set(i)
  };
}
function Pg(t, e, n, r, o, i, a) {
  const l = [], c = o.keySet, u = o.catchall._zod, f = u.def.type, d = u.optin, h = u.optout;
  let g = 0;
  for (const v in e) {
    if (a && n.issues.length !== g) {
      if (Bn(n, g))
        break;
      g = n.issues.length;
    }
    if (c.has(v))
      continue;
    if (v === "__proto__") {
      f === "never" && l.push(v);
      continue;
    }
    if (f === "never") {
      l.push(v);
      continue;
    }
    const w = u.run({ value: e[v], issues: [] }, r);
    w instanceof Promise ? t.push(w.then((b) => qs(b, n, v, e, d, h))) : qs(w, n, v, e, d, h);
  }
  return l.length && n.issues.push({
    code: "unrecognized_keys",
    keys: l,
    input: e,
    inst: i,
    // Describes the shape of the input, not the validity of the parsed value, so it never aborts. The parse still fails; the schema's own checks just get to run first, and an enclosing intersection can reconcile the key against a sibling operand.
    continue: !0
  }), t.length ? Promise.all(t).then(() => n) : n;
}
const $b = /* @__PURE__ */ ie("$ZodObject", (t, e) => {
  Et.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), r = n?.get ? n.get.raw : e.shape ?? {};
  if (r) {
    const u = () => {
      const f = { ...r };
      return Object.defineProperty(e, "shape", { value: f }), u.raw = f, f;
    };
    u.raw = r, Object.defineProperty(e, "shape", { get: u });
  }
  const o = cu(() => Ag(e));
  pt(t, "propValues", (u) => {
    const f = u.def.shape, d = {};
    for (const h in f) {
      const g = f[h]._zod;
      if (g.values) {
        Object.prototype.hasOwnProperty.call(d, h) || go(d, h, /* @__PURE__ */ new Set());
        for (const v of g.values)
          d[h].add(v);
        g.optin !== void 0 && d[h].add(void 0);
      }
    }
    return d;
  });
  const i = Js, a = e.catchall;
  let l;
  const c = Kn.memoizer;
  c?.attach(t), t._zod.parse = (u, f) => {
    l ?? (l = o.value);
    const d = u.value;
    if (!i(d))
      return u.issues.push({
        expected: "object",
        code: "invalid_type",
        input: d,
        inst: t
      }), u;
    u.value = c ? c.alloc(t, u, {}, f) : {};
    const h = [], g = l.shape, v = f?.abortEarly;
    let w = u.issues.length;
    for (const b of l.allKeys) {
      if (v && u.issues.length !== w) {
        if (Bn(u, w))
          break;
        w = u.issues.length;
      }
      if (b === "__proto__")
        continue;
      const k = g[b], P = k._zod.optin, x = k._zod.optout, E = k._zod.run({ value: d[b], issues: [] }, f);
      E instanceof Promise ? h.push(E.then((S) => qs(S, u, b, d, P, x))) : qs(E, u, b, d, P, x);
    }
    return a ? Pg(h, d, u, f, o.value, t, v === !0) : h.length ? Promise.all(h).then(() => u) : u;
  };
}), ew = /* @__PURE__ */ ie("$ZodObjectJIT", (t, e) => {
  $b.init(t, e);
  const n = t._zod.parse, r = cu(() => Ag(e)), o = Kn.memoizer, i = (g) => {
    const v = r.value, w = v.symbolKeys, b = new fb(["payload", "ctx"], { shape: g, inst: t, memo: o, syms: w }), k = (S) => `shape[${S}]._zod.run({ value: input[${S}], issues: [] }, ctx)`, P = (S, T) => `
          let ${S}_ab = false;
          for (let i = 0; i < ${S}.issues.length; i++) {
            const iss = ${S}.issues[i];
            iss.path = iss.path ? [${T}, ...iss.path] : [${T}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${S}_ab = true;
          }
          if (${S}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    b.write("const input = payload.value;");
    const x = /* @__PURE__ */ Object.create(null);
    let E = 0;
    for (const S of v.allKeys)
      x[S] = `key_${E++}`;
    b.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const S of v.allKeys) {
      if (S === "__proto__")
        continue;
      const T = x[S], M = typeof S == "symbol" ? `syms[${w.indexOf(S)}]` : R_(S), B = `${M} in input`, N = g[S], D = N?._zod?.optin, W = D !== void 0, se = N?._zod?.optout === "optional";
      if (b.write(`const ${T} = ${k(M)};`), W && se) {
        const X = D === "optional" ? `${T}_present` : `${T}.value !== undefined || ${T}_present`;
        b.write(`
        const ${T}_present = ${B};
        if (!${T}.issues.length || ${T}_present) {
          if (${T}.issues.length) {${P(T, M)}
          }

          if (${X}) {
            newResult[${M}] = ${T}.value;
          }
        }

      `);
      } else W ? (b.write(`
        if (${T}.issues.length) {${P(T, M)}
        }
      `), D === "defaulted" ? b.write(`newResult[${M}] = ${T}.value;`) : b.write(`
        if (${T}.value !== undefined || ${B}) {
          newResult[${M}] = ${T}.value;
        }
      `)) : b.write(`
        const ${T}_present = ${B};
        if (${T}.issues.length) {${P(T, M)}
        }
        if (!${T}_present && !${T}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${M}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${T}_present) {
          newResult[${M}] = ${T}.value;
        }

      `);
    }
    return b.write("payload.value = newResult;"), b.write("return payload;"), b.compile();
  };
  let a;
  const l = Js, c = !Kn.jitless, f = c && D_.value, d = e.catchall;
  let h;
  t._zod.parse = (g, v) => {
    h ?? (h = r.value);
    const w = g.value;
    return l(w) ? c && f && v?.async === !1 && v.jitless !== !0 ? (a || (a = i(e.shape)), g = a(g, v), d ? Pg([], w, g, v, h, t, v?.abortEarly === !0) : g) : n(g, v) : (g.issues.push({
      expected: "object",
      code: "invalid_type",
      input: w,
      inst: t
    }), g);
  };
});
function Rf(t, e, n, r) {
  for (const i of t)
    if (i.issues.length === 0)
      return e.value = i.value, e;
  const o = t.filter((i) => !Bn(i));
  return o.length === 1 ? (e.value = o[0].value, o[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((i) => i.issues.map((a) => Qo(a, r, _r())))
  }), e);
}
const tw = /* @__PURE__ */ ie("$ZodUnion", (t, e) => {
  Et.init(t, e), pt(t, "optin", (r) => r.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : r.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), pt(t, "optout", (r) => r.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), pt(t, "values", (r) => {
    if (r.def.options.every((o) => o._zod.values))
      return new Set(r.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), pt(t, "pattern", (r) => {
    if (r.def.options.every((o) => o._zod.pattern)) {
      const o = r.def.options.map((i) => i._zod.pattern);
      return new RegExp(`^(${o.map((i) => uu(i.source)).join("|")})$`);
    }
  });
  const n = e.options.length === 1 ? e.options[0]._zod.run : null;
  t._zod.parse = (r, o) => {
    if (n)
      return n(r, o);
    let i = !1;
    const a = [];
    for (const l of e.options) {
      const c = l._zod.run({
        value: r.value,
        issues: []
      }, o);
      if (c instanceof Promise)
        a.push(c), i = !0;
      else {
        if (c.issues.length === 0)
          return c;
        a.push(c);
      }
    }
    return i ? Promise.all(a).then((l) => Rf(l, r, t, o)) : Rf(a, r, t, o);
  };
}), nw = /* @__PURE__ */ ie("$ZodIntersection", (t, e) => {
  Et.init(t, e), t._zod.parse = (n, r) => {
    const o = n.value, i = e.left._zod.run({ value: o, issues: [] }, r), a = e.right._zod.run({ value: o, issues: [] }, r);
    return i instanceof Promise || a instanceof Promise ? Promise.all([i, a]).then(([c, u]) => Ff(n, c, u)) : Ff(n, i, a);
  };
});
function fc(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (Ji(t) && Ji(e)) {
    const n = Object.keys(e), r = Object.keys(t).filter((i) => n.indexOf(i) !== -1), o = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const i of r) {
      if (i === "__proto__")
        continue;
      const a = fc(t[i], e[i]);
      if (!a.valid)
        return {
          valid: !1,
          mergeErrorPath: [i, ...a.mergeErrorPath]
        };
      o[i] = a.data;
    }
    return { valid: !0, data: o };
  }
  if (Array.isArray(t) && Array.isArray(e)) {
    if (t.length !== e.length)
      return { valid: !1, mergeErrorPath: [] };
    const n = [];
    for (let r = 0; r < t.length; r++) {
      const o = t[r], i = e[r], a = fc(o, i);
      if (!a.valid)
        return {
          valid: !1,
          mergeErrorPath: [r, ...a.mergeErrorPath]
        };
      n.push(a.data);
    }
    return { valid: !0, data: n };
  }
  return { valid: !1, mergeErrorPath: [] };
}
function Ff(t, e, n) {
  const r = /* @__PURE__ */ new Map();
  let o;
  const i = /* @__PURE__ */ new Map(), a = (u, f) => {
    let d;
    if (u.code === "unrecognized_keys" && !u.path?.length)
      o ?? (o = u), d = u.keys;
    else if (u.code === "invalid_key" && u.origin === "record" && u.path?.length === 1) {
      const h = String(u.path[0]);
      i.has(h) || i.set(h, u), d = [h];
    } else
      return !1;
    for (const h of d)
      r.has(h) || r.set(h, {}), r.get(h)[f] = !0;
    return !0;
  };
  for (const u of e.issues)
    a(u, "l") || t.issues.push(u);
  for (const u of n.issues)
    a(u, "r") || t.issues.push(u);
  const l = [...r].filter(([, u]) => u.l && u.r).map(([u]) => u);
  if (l.length) {
    const u = o ? l.filter((f) => o.keys.includes(f)) : [];
    u.length && t.issues.push({ ...o, keys: u });
    for (const f of l)
      !u.includes(f) && i.has(f) && t.issues.push(i.get(f));
  }
  const c = fc(e.value, n.value);
  if (!c.valid) {
    if (Bn(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const rw = /* @__PURE__ */ ie("$ZodTuple", (t, e) => {
  Et.init(t, e);
  const n = e.items, r = Kn.memoizer;
  r?.attach(t), t._zod.parse = (o, i) => {
    const a = o.value;
    if (!Array.isArray(a))
      return o.issues.push({
        input: a,
        inst: t,
        expected: "tuple",
        code: "invalid_type"
      }), o;
    o.value = r ? r.alloc(t, o, [], i) : [];
    const l = [], c = Df(n, "optin"), u = Df(n, "optout");
    if (!e.rest) {
      if (a.length < c)
        return o.issues.push({
          code: "too_small",
          minimum: c,
          inclusive: !0,
          input: a,
          inst: t,
          origin: "array"
        }), o;
      a.length > n.length && o.issues.push({
        code: "too_big",
        maximum: n.length,
        inclusive: !0,
        input: a,
        inst: t,
        origin: "array"
      });
    }
    const f = new Array(n.length), d = e.rest ? i?.abortEarly : void 0;
    let h = !1;
    for (let g = 0; g < n.length; g++) {
      const v = n[g]._zod.run({ value: a[g], issues: [] }, i);
      v instanceof Promise ? l.push(v.then((w) => {
        f[g] = w;
      })) : (f[g] = v, d && !h && v.issues.length && (h = Bn(v)));
    }
    if (e.rest && !h) {
      let g = n.length - 1;
      const v = a.slice(n.length);
      let w = o.issues.length;
      for (const b of v) {
        if (d && o.issues.length !== w) {
          if (Bn(o, w))
            break;
          w = o.issues.length;
        }
        g++;
        const k = e.rest._zod.run({ value: b, issues: [] }, i);
        k instanceof Promise ? l.push(k.then((P) => Nf(P, o, g))) : Nf(k, o, g);
      }
    }
    return l.length ? Promise.all(l).then(() => Bf(f, o, n, a, u)) : Bf(f, o, n, a, u);
  };
});
function Df(t, e) {
  for (let n = t.length - 1; n >= 0; n--)
    if (!(e === "optin" ? t[n]._zod.optin !== void 0 : t[n]._zod.optout === "optional"))
      return n + 1;
  return 0;
}
function Nf(t, e, n) {
  t.issues.length && e.issues.push(...ba(n, t.issues)), e.value[n] = t.value;
}
function Bf(t, e, n, r, o) {
  for (let i = 0; i < n.length; i++) {
    const a = t[i], l = i < r.length;
    if (!l && i >= o && n[i]._zod.optin === "optional") {
      e.value.length = i;
      break;
    }
    if (a.issues.length) {
      if (!l && i >= o) {
        e.value.length = i;
        break;
      }
      e.issues.push(...ba(i, a.issues));
    }
    e.value[i] = a.value;
  }
  for (let i = e.value.length - 1; i >= r.length && (n[i]._zod.optout === "optional" && e.value[i] === void 0); i--)
    e.value.length = i;
  return e;
}
const ow = /* @__PURE__ */ ie("$ZodEnum", (t, e) => {
  Et.init(t, e);
  const n = cc(e.entries), r = new Set(n);
  t._zod.values = r, pt(t, "pattern", (o) => {
    const i = cc(o.def.entries).filter((a) => N_.has(typeof a));
    return new RegExp(i.length ? `^(${i.map((a) => No(a.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (o, i) => {
    const a = o.value;
    return r.has(a) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: a,
      inst: t
    }), o;
  };
}), iw = /* @__PURE__ */ ie("$ZodLiteral", (t, e) => {
  Et.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, pt(t, "pattern", (r) => {
    const o = r.def.values;
    return new RegExp(o.length ? `^(${o.map((i) => typeof i == "string" ? No(i) : i ? No(i.toString()) : String(i)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (r, o) => {
    const i = r.value;
    return n.has(i) || r.issues.push({
      code: "invalid_value",
      values: e.values,
      input: i,
      inst: t
    }), r;
  };
}), sw = /* @__PURE__ */ ie("$ZodTransform", (t, e) => {
  Et.init(t, e), t._zod.optin = "optional", Kn.memoizer?.guard(t), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      throw new gg(t.constructor.name);
    const o = e.transform(n.value, n);
    if (r.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((a) => (n.value = a, n));
    if (o instanceof Promise)
      throw new no();
    return n.value = o, n;
  };
});
function jf(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const Ig = /* @__PURE__ */ ie("$ZodOptional", (t, e) => {
  Et.init(t, e), pt(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", pt(t, "values", (n) => {
    const r = n.def.innerType._zod.values;
    return r ? /* @__PURE__ */ new Set([...r, void 0]) : void 0;
  }), pt(t, "pattern", (n) => {
    const r = n.def.innerType._zod.pattern;
    return r ? new RegExp(`^(${uu(r.source)})?$`) : void 0;
  }), t._zod.parse = (n, r) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const o = e.innerType._zod.run({ value: n.value, issues: [] }, r);
      return o instanceof Promise ? o.then((i) => jf(n, i)) : jf(n, o);
    }
    return e.innerType._zod.run(n, r);
  };
}), aw = /* @__PURE__ */ ie("$ZodExactOptional", (t, e) => {
  Ig.init(t, e), pt(t, "values", (n) => n.def.innerType._zod.values), pt(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, r) => e.innerType._zod.run(n, r);
}), lw = /* @__PURE__ */ ie("$ZodNullable", (t, e) => {
  Et.init(t, e), pt(t, "optin", (n) => n.def.innerType._zod.optin), pt(t, "optout", (n) => n.def.innerType._zod.optout), pt(t, "pattern", (n) => {
    const r = n.def.innerType._zod.pattern;
    return r ? new RegExp(`^(${uu(r.source)}|null)$`) : void 0;
  }), pt(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, r) => n.value === null ? n : e.innerType._zod.run(n, r);
}), cw = /* @__PURE__ */ ie("$ZodDefault", (t, e) => {
  Et.init(t, e), t._zod.optin = "defaulted", pt(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      return e.innerType._zod.run(n, r);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const o = e.innerType._zod.run(n, r);
    return o instanceof Promise ? o.then((i) => Uf(i, e)) : Uf(o, e);
  };
});
function Uf(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const uw = /* @__PURE__ */ ie("$ZodPrefault", (t, e) => {
  Et.init(t, e), t._zod.optin = "defaulted", pt(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, r) => (r.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, r));
}), dw = /* @__PURE__ */ ie("$ZodNonOptional", (t, e) => {
  Et.init(t, e), pt(t, "values", (n) => {
    const r = n.def.innerType._zod.values;
    return r ? new Set([...r].filter((o) => o !== void 0)) : void 0;
  }), t._zod.parse = (n, r) => {
    const o = e.innerType._zod.run(n, r);
    return o instanceof Promise ? o.then((i) => Hf(i, t)) : Hf(o, t);
  };
});
function Hf(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function Wf(t, e, n, r) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((o) => Qo(o, r, _r()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const fw = /* @__PURE__ */ ie("$ZodCatch", (t, e) => {
  Et.init(t, e), pt(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), pt(t, "optout", (n) => n.def.innerType._zod.optout), pt(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      return e.innerType._zod.run(n, r);
    const o = e.innerType._zod.run({ value: n.value, issues: [] }, r);
    return o instanceof Promise ? o.then((i) => Wf(n, i, e, r)) : Wf(n, o, e, r);
  };
}), hw = /* @__PURE__ */ ie("$ZodPipe", (t, e) => {
  Et.init(t, e), pt(t, "values", (n) => n.def.in._zod.values), pt(t, "optin", (n) => n.def.in._zod.optin), pt(t, "optout", (n) => n.def.out._zod.optout), pt(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, r) => {
    if (r.direction === "backward") {
      const i = e.out._zod.run(n, r);
      return i instanceof Promise ? i.then((a) => bs(a, e.in, r)) : bs(i, e.in, r);
    }
    const o = e.in._zod.run(n, r);
    return o instanceof Promise ? o.then((i) => bs(i, e.out, r)) : bs(o, e.out, r);
  };
});
function bs(t, e, n) {
  return t.issues.some((r) => r.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const pw = /* @__PURE__ */ ie("$ZodReadonly", (t, e) => {
  Et.init(t, e), pt(t, "propValues", (n) => n.def.innerType._zod.propValues), pt(t, "values", (n) => n.def.innerType._zod.values), pt(t, "optin", (n) => n.def.innerType?._zod?.optin), pt(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      return e.innerType._zod.run(n, r);
    const o = e.innerType._zod.run(n, r);
    return o instanceof Promise ? o.then(Zf) : Zf(o);
  };
});
function Zf(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const gw = /* @__PURE__ */ ie("$ZodCustom", (t, e) => {
  mn.init(t, e), Et.init(t, e), t._zod.parse = (n, r) => n, t._zod.check = (n) => {
    const r = n.value, o = e.fn(r);
    if (o instanceof Promise)
      return o.then((i) => Kf(i, n, r, t));
    Kf(o, n, r, t);
  };
});
function Kf(t, e, n, r) {
  if (!t) {
    const o = {
      code: "custom",
      input: n,
      inst: r,
      // incorporates params.error into issue reporting
      path: [...r._zod.def.path ?? []],
      // incorporates params.error into issue reporting
      continue: !r._zod.def.abort
      // params: inst._zod.def.params,
    };
    r._zod.def.params && (o.params = r._zod.def.params), e.issues.push(Vi(o));
  }
}
class vw extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const hc = "~memo", Jf = [];
function Mg(t) {
  return t !== null && typeof t == "object";
}
function kl(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const Og = /* @__PURE__ */ new WeakMap(), ki = 0, Ds = 1, Di = 2;
function Ns(t, e, n) {
  const r = Og.get(t);
  if (r !== void 0)
    return r ? Di : ki;
  if (e.has(t))
    return Di;
  e.add(t);
  let o = ki;
  const i = (f) => {
    if (o !== Di && f?._zod) {
      const d = Ns(f, e);
      d > o && (o = d);
    }
  }, a = (f, d) => {
    let h = ki;
    for (const g of Reflect.ownKeys(f)) {
      const v = Object.getOwnPropertyDescriptor(f, g);
      if (!v.enumerable)
        continue;
      const w = v.get ? Ds : v.value?._zod ? Ns(v.value, e) : ki;
      w > h && (h = w);
    }
    return h;
  }, l = (f) => {
    f > o && (o = f);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const f = ig(c);
      l(f ? a(f) : Ds), i(c.catchall);
      break;
    }
    case "array":
      i(c.element);
      break;
    case "tuple":
      for (const f of c.items)
        i(f);
      i(c.rest);
      break;
    case "record":
    case "map":
      i(c.keyType), i(c.valueType);
      break;
    case "set":
      i(c.valueType);
      break;
    case "union":
      for (const f of c.options)
        i(f);
      break;
    case "intersection":
      i(c.left), i(c.right);
      break;
    case "optional":
    case "nullable":
    case "default":
    case "prefault":
    case "catch":
    case "readonly":
    case "nonoptional":
    case "promise":
    case "success":
      i(c.innerType);
      break;
    case "pipe":
      i(c.in), i(c.out);
      break;
    case "function":
      i(c.input), i(c.output);
      break;
    // `$ZodLazy` caches its inner on the def, so a resolved edge is followed exactly
    case "lazy": {
      const f = c._cachedInner ?? void 0;
      l(f ? Ns(f, e) : Ds);
      break;
    }
    // a leaf by choice: `parts` are regex fragments, not data positions
    case "template_literal":
    // leaves
    case "string":
    case "number":
    case "int":
    case "boolean":
    case "bigint":
    case "symbol":
    case "undefined":
    case "null":
    case "void":
    case "never":
    case "any":
    case "unknown":
    case "date":
    case "nan":
    case "enum":
    case "literal":
    case "file":
    case "transform":
    case "custom":
      break;
    default:
      for (const f in c) {
        const d = Object.getOwnPropertyDescriptor(c, f);
        if (!d || d.get)
          continue;
        const h = d.value;
        if (!(!h || typeof h != "object")) {
          if (h._zod)
            i(h);
          else if (Array.isArray(h))
            for (const g of h)
              i(g);
        }
      }
  }
  return e.delete(t), mw(t, o);
}
function mw(t, e) {
  return e !== Ds && Og.set(t, e === Di), e;
}
function _w(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let ws;
const ks = [], yw = {
  alloc(t, e, n) {
    const r = ws;
    if (!r)
      return n;
    ws = void 0;
    const o = { value: n, issues: null };
    return r.set(e.value, o), ks.push(o), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, r = (o, i) => {
        if (i.direction !== "backward" && ww(i, o.value))
          throw new vw();
        return n(o, i);
      };
      t._zod.parse = r, t._zod.run === n && (t._zod.run = r);
    });
  },
  attach(t) {
    var e;
    let n, r = !1, o, i;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const a = t._zod.parse, l = (c, u) => {
        if (n === void 0) {
          const k = Ns(t, /* @__PURE__ */ new Set());
          if (k === ki)
            return t._zod.parse = a, t._zod.run === l && (t._zod.run = a), a(c, u);
          k === Di || r ? n = !0 : r = !0;
        }
        const f = c.value;
        if (!Mg(f))
          return a(c, u);
        let d = u[hc];
        d || (d = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, u[hc] = d);
        let h;
        o === u ? h = i : (h = _w(d, t), o = u, i = h);
        const g = h.get(f);
        if (g)
          return c.value = g.value, g.issues ? g.issues.length && c.issues.push(...kl(g.issues)) : (c.memo = !0, d.backEdges ?? (d.backEdges = /* @__PURE__ */ new WeakSet()), d.backEdges.add(g.value)), c;
        ws = h;
        const v = ks.length, w = a(c, u);
        ws = void 0;
        const b = ks.length > v ? ks.pop() : void 0;
        return w instanceof Promise ? w.then((k) => (b && (b.issues = k.issues.length ? kl(k.issues) : Jf), k)) : (b && (b.issues = w.issues.length ? kl(w.issues) : Jf), w);
      };
      t._zod.parse = l, t._zod.run === a && (t._zod.run = l);
    });
  }
};
function bw() {
  return yw;
}
function ww(t, e) {
  const n = t[hc]?.backEdges;
  return n !== void 0 && Mg(e) && n.has(e);
}
const kw = () => {
  const t = {
    string: { unit: "characters", verb: "to have" },
    file: { unit: "bytes", verb: "to have" },
    array: { unit: "items", verb: "to have" },
    set: { unit: "items", verb: "to have" },
    map: { unit: "entries", verb: "to have" }
  };
  function e(i) {
    return t[i] ?? null;
  }
  const n = {
    regex: "input",
    email: "email address",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO datetime",
    date: "ISO date",
    time: "ISO time",
    duration: "ISO duration",
    ipv4: "IPv4 address",
    ipv6: "IPv6 address",
    mac: "MAC address",
    cidrv4: "IPv4 range",
    cidrv6: "IPv6 range",
    base64: "base64-encoded string",
    base64url: "base64url-encoded string",
    json_string: "JSON string",
    e164: "E.164 number",
    currency_code: "currency code",
    credit_card: "credit card number",
    iban: "IBAN",
    jwt: "JWT",
    template_literal: "input"
  }, r = {
    // Compatibility: "nan" -> "NaN" for display
    nan: "NaN"
    // All other type names omitted - they fall back to raw values via ?? operator
  };
  function o(i, a) {
    return i === "number" && typeof a == "number" && !Number.isFinite(a) ? String(a) : r[i] ?? i;
  }
  return (i) => {
    switch (i.code) {
      case "invalid_type": {
        const a = o(i.expected), l = q_(i.input), c = o(l, i.input);
        return `Invalid input: expected ${a}, received ${c}`;
      }
      case "invalid_value":
        return i.values.length === 1 ? `Invalid input: expected ${ug(i.values[0])}` : `Invalid option: expected one of ${Tf(i.values, "|")}`;
      case "too_big": {
        const a = i.exact ? "exactly " : i.inclusive ? "<=" : "<", l = e(i.origin);
        return l ? `Too big: expected ${i.origin ?? "value"} to have ${a}${i.maximum.toString()} ${l.unit ?? "elements"}` : `Too big: expected ${i.origin ?? "value"} to be ${a}${i.maximum.toString()}`;
      }
      case "too_small": {
        const a = i.exact ? "exactly " : i.inclusive ? ">=" : ">", l = e(i.origin);
        return l ? `Too small: expected ${i.origin} to have ${a}${i.minimum.toString()} ${l.unit}` : `Too small: expected ${i.origin} to be ${a}${i.minimum.toString()}`;
      }
      case "invalid_format": {
        const a = i;
        return a.format === "starts_with" ? `Invalid string: must start with "${a.prefix}"` : a.format === "ends_with" ? `Invalid string: must end with "${a.suffix}"` : a.format === "includes" ? `Invalid string: must include "${a.includes}"` : a.format === "regex" ? `Invalid string: must match pattern ${a.pattern}` : `Invalid ${n[a.format] ?? i.format}`;
      }
      case "not_multiple_of":
        return `Invalid number: must be a multiple of ${i.divisor}`;
      case "unrecognized_keys":
        return `Unrecognized key${i.keys.length > 1 ? "s" : ""}: ${Tf(i.keys, ", ")}`;
      case "invalid_key":
        return `Invalid key in ${i.origin}`;
      case "invalid_union":
        return i.options && Array.isArray(i.options) && i.options.length > 0 ? `Invalid discriminator value. Expected ${i.options.map((l) => `'${l}'`).join(" | ")}` : i.inclusive === !1 ? "Invalid input: more than one option matched" : "Invalid input";
      case "invalid_element":
        return `Invalid value in ${i.origin}`;
      default:
        return "Invalid input";
    }
  };
};
function Sw() {
  return {
    localeError: kw()
  };
}
var Vf;
class xw {
  constructor() {
    this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map();
  }
  add(e, ...n) {
    const r = n[0];
    return this._map.set(e, r), r && typeof r == "object" && "id" in r && this._idmap.set(r.id, e), this;
  }
  clear() {
    return this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map(), this;
  }
  remove(e) {
    const n = this._map.get(e);
    return n && typeof n == "object" && "id" in n && this._idmap.delete(n.id), this._map.delete(e), this;
  }
  get(e) {
    const n = e._zod.parent;
    if (n) {
      const r = { ...this.get(n) ?? {} };
      delete r.id;
      const o = { ...r, ...this._map.get(e) };
      return Object.keys(o).length ? o : void 0;
    }
    return this._map.get(e);
  }
  has(e) {
    return this._map.has(e);
  }
}
function Ew() {
  return new xw();
}
(Vf = globalThis).__zod_globalRegistry ?? (Vf.__zod_globalRegistry = Ew());
const Si = globalThis.__zod_globalRegistry;
function bu(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function Tw(t, e) {
  return new t(bu({ type: "string", ...Pe(e) }));
}
// @__NO_SIDE_EFFECTS__
function Cw(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Aw(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Pw(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Iw(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Mw(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ow(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function zw(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Lw(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Rw(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Fw(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Dw(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Nw(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Bw(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function jw(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Uw(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Hw(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ww(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Zw(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Kw(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Jw(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Vw(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Gw(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function qw(t, e) {
  return new t({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Yw(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Xw(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Qw(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function $w(t, e) {
  return new t(bu({ type: "number", checks: [], ...Pe(e) }));
}
// @__NO_SIDE_EFFECTS__
function e2(t, e) {
  return new t(bu({ type: "number", coerce: !0, checks: [], ...Pe(e) }));
}
// @__NO_SIDE_EFFECTS__
function t2(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function n2(t, e) {
  return new t({
    type: "boolean",
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function r2(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function o2(t, e) {
  return new t({
    type: "never",
    ...Pe(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Gf(t, e) {
  return new _g({
    check: "less_than",
    ...Pe(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Sl(t, e) {
  return new _g({
    check: "less_than",
    ...Pe(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function qf(t, e) {
  return new yg({
    check: "greater_than",
    ...Pe(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function xl(t, e) {
  return new yg({
    check: "greater_than",
    ...Pe(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Yf(t, e) {
  return new eb({
    check: "multiple_of",
    ...Pe(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function zg(t, e) {
  return new nb({
    check: "max_length",
    ...Pe(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ys(t, e) {
  return new rb({
    check: "min_length",
    ...Pe(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Lg(t, e) {
  return new ob({
    check: "length_equals",
    ...Pe(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function i2(t, e) {
  return new ib({
    check: "string_format",
    format: "regex",
    ...Pe(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function s2(t) {
  return new sb({
    check: "string_format",
    format: "lowercase",
    ...Pe(t)
  });
}
// @__NO_SIDE_EFFECTS__
function a2(t) {
  return new ab({
    check: "string_format",
    format: "uppercase",
    ...Pe(t)
  });
}
// @__NO_SIDE_EFFECTS__
function l2(t, e) {
  return new lb({
    check: "string_format",
    format: "includes",
    ...Pe(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function c2(t, e) {
  return new cb({
    check: "string_format",
    format: "starts_with",
    ...Pe(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function u2(t, e) {
  return new ub({
    check: "string_format",
    format: "ends_with",
    ...Pe(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function $o(t) {
  return new db({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function d2(t) {
  return /* @__PURE__ */ $o((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function f2() {
  return /* @__PURE__ */ $o((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function h2() {
  return /* @__PURE__ */ $o((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function p2() {
  return /* @__PURE__ */ $o((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function g2() {
  return /* @__PURE__ */ $o((t) => F_(t));
}
// @__NO_SIDE_EFFECTS__
function v2(t, e, n) {
  return new t({
    type: "array",
    element: e,
    // get element() {
    //   return element;
    // },
    ...Pe(n)
  });
}
// @__NO_SIDE_EFFECTS__
function m2(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...Pe(n)
  });
}
// @__NO_SIDE_EFFECTS__
function _2(t, e) {
  const n = /* @__PURE__ */ y2((r) => (r.addIssue = (o) => {
    if (typeof o == "string")
      r.issues.push(Vi(o, r.value, n._zod.def));
    else {
      const i = o;
      i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = r.value), i.inst ?? (i.inst = n), i.continue ?? (i.continue = !n._zod.def.abort), r.issues.push(Vi(i));
    }
  }, t(r.value, r)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function y2(t, e) {
  const n = new mn({
    check: "custom",
    ...Pe(e)
  });
  return n._zod.check = t, n;
}
function Ni(t, ...e) {
  for (const n of e)
    for (const r of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, r) && go(t, r, n[r]);
  return t;
}
function Rg(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? Si,
    target: e,
    unrepresentable: t?.unrepresentable ?? "throw",
    override: t?.override ?? (() => {
    }),
    io: t?.io ?? "output",
    counter: 0,
    seen: /* @__PURE__ */ new Map(),
    sharedDefsExtractedFor: void 0,
    sharedEmitDoneFor: void 0,
    cycles: t?.cycles ?? "ref",
    reused: t?.reused ?? "inline",
    intersections: [],
    deferred: [],
    external: t?.external ?? void 0
  };
}
function jr(t, e, n, r, o) {
  const i = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: r.path, message: o }) : e.unrepresentable;
  if (i === "any")
    return !1;
  if (i === void 0 || i === "throw")
    throw new Error(o);
  return Object.assign(n, i), !0;
}
function Jt(t, e, n = { path: [], schemaPath: [] }) {
  var r;
  const o = t._zod.def, i = e.seen.get(t);
  if (i)
    return i.count++, n.schemaPath.includes(t) && (i.cycle = n.path), i.schema;
  const a = { schema: {}, count: 1, cycle: void 0, path: n.path };
  e.seen.set(t, a), e.sharedDefsExtractedFor = void 0, e.sharedEmitDoneFor = void 0;
  const l = t._zod.toJSONSchema?.();
  if (l)
    a.schema = l;
  else {
    const f = {
      ...n,
      schemaPath: [...n.schemaPath, t],
      path: n.path
    };
    if (t._zod.processJSONSchema)
      t._zod.processJSONSchema(e, a.schema, f);
    else {
      const h = a.schema, g = e.processors[o.type];
      if (!g)
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${o.type}`);
      g(t, e, h, f);
    }
    const d = t._zod.parent;
    d && (a.ref || (a.ref = d), Jt(d, e, f), e.seen.get(d).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && Ni(a.schema, c), e.io === "input" && ln(t) && (delete a.schema.examples, delete a.schema.default), e.io === "input" && "_prefault" in a.schema && ((r = a.schema).default ?? (r.default = a.schema._prefault)), delete a.schema._prefault, e.seen.get(t).schema;
}
function Xf(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Fg(t, e) {
  const n = t.seen.get(e);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  if (t.external && t.sharedDefsExtractedFor === t.external)
    return;
  const r = /* @__PURE__ */ new Map();
  for (const a of t.seen.entries()) {
    const l = t.metadataRegistry.get(a[0])?.id;
    if (l) {
      const c = r.get(l);
      if (c && c !== a[0])
        throw new Error(`Duplicate schema id "${l}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      r.set(l, a[0]);
    }
  }
  const o = (a) => {
    const l = t.target === "draft-2020-12" ? "$defs" : "definitions";
    if (t.external) {
      const d = t.external.registry.get(a[0])?.id, h = t.external.uri ?? ((v) => v);
      if (d)
        return { ref: h(d) };
      const g = a[1].defId ?? a[1].schema.id ?? `schema${t.counter++}`;
      return a[1].defId = g, { defId: g, ref: `${h("__shared")}#/${l}/${Xf(g)}` };
    }
    const c = "#", u = `${c}/${l}/`;
    if (a[1] === n && !a[1].schema.id)
      return { ref: c };
    const f = a[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: f, ref: u + Xf(f) };
  }, i = (a) => {
    if (a[1].schema.$ref)
      return;
    const l = a[1], { ref: c, defId: u } = o(a);
    l.def = { ...l.schema }, u && (l.defId = u);
    const f = l.schema;
    for (const d in f)
      delete f[d];
    f.$ref = c;
  };
  if (t.cycles === "throw")
    for (const a of t.seen.entries()) {
      const l = a[1];
      if (l.cycle)
        throw new Error(`Cycle detected: #/${l.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
    }
  for (const a of t.seen.entries()) {
    const l = a[1];
    if (e === a[0]) {
      i(a);
      continue;
    }
    if (t.external) {
      const u = t.external.registry.get(a[0])?.id;
      if (e !== a[0] && u) {
        i(a);
        continue;
      }
    }
    if (t.metadataRegistry.get(a[0])?.id) {
      i(a);
      continue;
    }
    if (l.cycle) {
      i(a);
      continue;
    }
    l.count > 1 && t.reused === "ref" && i(a);
  }
  t.external && (t.sharedDefsExtractedFor = t.external);
}
function Dg(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const r of e) {
    if (!r || typeof r != "object")
      return;
    Dg(r);
    const o = Object.keys(r);
    if (o.length !== 1 || o[0] !== "type")
      return;
    const i = r.type;
    for (const a of Array.isArray(i) ? i : [i]) {
      if (typeof a != "string")
        return;
      n.includes(a) || n.push(a);
    }
  }
  delete t.anyOf, t.type = n.length === 1 ? n[0] : n;
}
const Ng = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Qf = ["oneOf", "anyOf"];
function $f(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function pc(t) {
  const e = [];
  for (const i of t) {
    if (typeof i != "object" || i.type !== "object")
      return null;
    for (const a in i)
      if (!Ng.has(a))
        return null;
    e.push(i);
  }
  const n = {}, r = /* @__PURE__ */ new Set();
  for (const i of e) {
    for (const a in i.properties) {
      if (Object.prototype.hasOwnProperty.call(n, a))
        continue;
      const l = [];
      for (const u of e) {
        const f = u.properties?.[a] ?? $f(u);
        f != null && (l.some((d) => JSON.stringify(d) === JSON.stringify(f)) || l.push(f));
      }
      const c = l.length === 1 ? l[0] : pc(l) ?? { allOf: l };
      go(n, a, c);
    }
    for (const a of i.required ?? [])
      r.add(a);
  }
  const o = { type: "object", properties: n };
  if (r.size && (o.required = [...r]), e.every((i) => i.additionalProperties === !1))
    o.additionalProperties = !1;
  else {
    const i = [];
    for (const a of e) {
      const l = $f(a);
      l && !i.some((c) => JSON.stringify(c) === JSON.stringify(l)) && i.push(l);
    }
    i.length === 1 ? o.additionalProperties = i[0] : i.length > 1 && (o.additionalProperties = { allOf: i });
  }
  return o;
}
function b2(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const o of Ng)
    if (o in t)
      return;
  const n = e.filter((o) => Qf.some((i) => Array.isArray(o[i])));
  let r = null;
  if (!n.length)
    r = pc(e);
  else {
    const o = n[0], i = Qf.find((c) => Array.isArray(o[c]));
    if (Object.keys(o).length !== 1)
      return;
    const a = e.filter((c) => c !== o), l = o[i].map((c) => pc([...a, c]));
    if (l.some((c) => !c))
      return;
    r = { [i]: l };
  }
  r && (delete t.allOf, Ni(t, r));
}
function Bg(t, e) {
  const n = t.seen.get(e);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const r = (l) => {
    const c = t.seen.get(l);
    if (c.ref === null)
      return;
    const u = c.def ?? c.schema, f = { ...u }, d = c.ref;
    if (c.ref = null, d) {
      r(d);
      const g = t.seen.get(d), v = g.schema;
      if (v.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (u.allOf = u.allOf ?? [], u.allOf.push(v)) : Ni(u, v), Ni(u, f), l._zod.parent === d)
        for (const b in u)
          b === "$ref" || b === "allOf" || b in f || delete u[b];
      if (v.$ref && g.def)
        for (const b in u)
          b === "$ref" || b === "allOf" || b in g.def && JSON.stringify(u[b]) === JSON.stringify(g.def[b]) && delete u[b];
    }
    const h = l._zod.parent;
    if (h && h !== d) {
      r(h);
      const g = t.seen.get(h);
      if (g?.schema.$ref && (u.$ref = g.schema.$ref, g.def))
        for (const v in u)
          v === "$ref" || v === "allOf" || v in g.def && JSON.stringify(u[v]) === JSON.stringify(g.def[v]) && delete u[v];
    }
    t.override({
      zodSchema: l,
      jsonSchema: u,
      path: c.path ?? []
    });
  };
  if (!t.external || t.sharedEmitDoneFor !== t.external) {
    for (const l of [...t.seen.entries()].reverse())
      r(l[0]);
    if (t.target !== "openapi-3.0")
      for (const l of t.seen.entries())
        Dg(l[1].def ?? l[1].schema);
    for (const l of t.deferred)
      l();
    if (t.intersections.length) {
      const l = /* @__PURE__ */ new Map();
      for (const c of t.seen.values())
        for (const u of [c.schema, c.def]) {
          const f = u?.allOf;
          if (!Array.isArray(f))
            continue;
          const d = l.get(f);
          d ? d.push(u) : l.set(f, [u]);
        }
      for (const c of t.intersections)
        for (const u of l.get(c) ?? [])
          b2(u);
    }
  }
  const o = {};
  if (t.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const l = t.external.registry.get(e)?.id;
    if (!l)
      throw new Error("Schema is missing an `id` property");
    o.$id = t.external.uri(l);
  }
  Ni(o, n.defId ? n.schema : n.def ?? n.schema);
  const i = t.metadataRegistry.get(e)?.id;
  i !== void 0 && o.id === i && delete o.id;
  const a = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const l of t.seen.entries()) {
      const c = l[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, go(a, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(a).length > 0 && (t.target === "draft-2020-12" ? o.$defs = a : o.definitions = a);
  try {
    const l = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(l, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: Xs(e, "input", t.processors),
          output: Xs(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), l;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function ln(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const r = t._zod.def;
  if (r.type === "transform")
    return !0;
  if (r.type === "array")
    return ln(r.element, n);
  if (r.type === "set")
    return ln(r.valueType, n);
  if (r.type === "lazy")
    return ln(r.getter(), n);
  if (r.type === "promise" || r.type === "optional" || r.type === "nonoptional" || r.type === "nullable" || r.type === "readonly" || r.type === "default" || r.type === "prefault" || r.type === "catch")
    return ln(r.innerType, n);
  if (r.type === "intersection")
    return ln(r.left, n) || ln(r.right, n);
  if (r.type === "record" || r.type === "map")
    return ln(r.keyType, n) || ln(r.valueType, n);
  if (r.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : ln(r.in, n) || ln(r.out, n);
  if (r.type === "object") {
    for (const o in r.shape)
      if (ln(r.shape[o], n))
        return !0;
    return !1;
  }
  if (r.type === "union") {
    for (const o of r.options)
      if (ln(o, n))
        return !0;
    return !1;
  }
  if (r.type === "tuple") {
    for (const o of r.items)
      if (ln(o, n))
        return !0;
    return !!(r.rest && ln(r.rest, n));
  }
  return !1;
}
const w2 = (t, e = {}) => (n) => {
  const r = Rg({ ...n, processors: e });
  return Jt(t, r), Fg(r, t), Bg(r, t);
}, Xs = (t, e, n = {}) => (r) => {
  const { libraryOptions: o, target: i } = r ?? {}, a = Rg({ ...o ?? {}, target: i, io: e, processors: n });
  return Jt(t, a), Fg(a, t), Bg(a, t);
}, Bo = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, jo = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, eh = (t, e) => {
  Bo(t, "minimum", e), jo(t, "maximum", e);
}, jg = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, Ug = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, Hg = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, Wg = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, th = (t, e) => Bo(t, "minimum", e.minimum), nh = (t, e) => jo(t, "maximum", e.maximum), rh = (t) => (e, n) => {
  Wg(e, n.format);
  const [r, o] = t[n.format];
  Bo(e, "minimum", r), jo(e, "maximum", o);
}, k2 = {
  greater_than: (t, e) => Bo(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => jo(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => jg(t, e.value),
  number_format: rh(dg),
  bigint_format: rh(j_),
  min_length: th,
  max_length: nh,
  length_equals: (t, e) => eh(t, e.length),
  min_size: th,
  max_size: nh,
  size_equals: (t, e) => eh(t, e.size),
  string_format: (t, e) => {
    Wg(t, e.format), e.pattern && Ug(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => Hg(t, e.mime)
};
function jn(t) {
  const e = {}, n = t._zod.def, r = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const i of r)
    k2[i._zod.def.check]?.(e, i._zod.def);
  const o = t._zod.bag;
  o.minimum !== void 0 && Bo(e, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && Bo(e, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && jo(e, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && jo(e, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && jg(e, o.multipleOf), o.format !== void 0 && (e.format ?? (e.format = o.format), o.format.includes("int") && (e.isInt = !0)), o.mime && Hg(e, o.mime);
  for (const i of o.patterns ?? [])
    Ug(e, i);
  return e;
}
const S2 = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, x2 = /* @__PURE__ */ new Map([
  [Tg, Uy],
  [yu, Hy]
]), E2 = (t) => x2.get(t) ?? t, T2 = (t, e, n, r) => {
  const o = n;
  o.type = "string";
  const { minimum: i, maximum: a, format: l, patterns: c, contentEncoding: u, laxFormat: f } = jn(t);
  if (typeof i == "number" && (o.minLength = i), typeof a == "number" && (o.maxLength = a), l && (o.format = S2[l] ?? l, o.format === "" && delete o.format, (l === "time" || f) && delete o.format), u && (o.contentEncoding = u), c && c.size > 0) {
    const d = [...c].map(E2);
    d.length === 1 ? o.pattern = d[0].source : d.length > 1 && (o.allOf = [
      ...d.map((h) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: h.source
      }))
    ]);
  }
}, C2 = (t, e, n, r) => {
  const o = n, { minimum: i, maximum: a, multipleOf: l, exclusiveMaximum: c, exclusiveMinimum: u, isInt: f } = jn(t);
  o.type = f ? "integer" : "number";
  const d = typeof u == "number" && u >= (i ?? Number.NEGATIVE_INFINITY), h = typeof c == "number" && c <= (a ?? Number.POSITIVE_INFINITY), g = e.target === "draft-04" || e.target === "openapi-3.0";
  if (d ? g ? (o.minimum = u, o.exclusiveMinimum = !0) : o.exclusiveMinimum = u : typeof i == "number" && (o.minimum = i), h ? g ? (o.maximum = c, o.exclusiveMaximum = !0) : o.exclusiveMaximum = c : typeof a == "number" && (o.maximum = a), l) {
    const v = /* @__PURE__ */ new Set();
    for (const k of l)
      Number.isFinite(k) && k !== 0 ? v.add(Math.abs(k)) : jr(t, e, o, r, `A multipleOf divisor of ${k} cannot be represented in JSON Schema`);
    const [w, ...b] = v;
    w !== void 0 && (o.multipleOf = w), b.length && (o.allOf = [...o.allOf ?? [], ...b.map((k) => ({ multipleOf: k }))]);
  }
}, A2 = (t, e, n, r) => {
  n.type = "boolean";
}, P2 = (t, e, n, r) => {
  n.not = {};
}, I2 = (t, e, n, r) => {
}, M2 = (t, e, n, r) => {
  const o = t._zod.def, i = cc(o.entries);
  if (i.length === 0) {
    n.not = {};
    return;
  }
  i.every((a) => typeof a == "number") && (n.type = "number"), i.every((a) => typeof a == "string") && (n.type = "string"), n.enum = i;
}, O2 = (t, e, n, r) => {
  const o = t._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const i = [];
  for (const a of o.values)
    if (a === void 0) {
      if (jr(t, e, n, r, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof a == "bigint") {
      if (jr(t, e, n, r, "BigInt literals cannot be represented in JSON Schema"))
        return;
      i.push(Number(a));
    } else
      i.push(a);
  if (i.length !== 0) if (i.length === 1) {
    const a = i[0];
    n.type = a === null ? "null" : typeof a, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [a] : n.const = a;
  } else
    i.every((a) => typeof a == "number") && (n.type = "number"), i.every((a) => typeof a == "string") && (n.type = "string"), i.every((a) => typeof a == "boolean") && (n.type = "boolean"), i.every((a) => a === null) && (n.type = "null"), n.enum = i;
}, z2 = (t, e, n, r) => {
  jr(t, e, n, r, "Custom types cannot be represented in JSON Schema");
}, L2 = (t, e, n, r) => {
  jr(t, e, n, r, "Transforms cannot be represented in JSON Schema");
}, R2 = (t, e, n, r) => {
  const o = n, i = t._zod.def, { minimum: a, maximum: l } = jn(t);
  typeof a == "number" && (o.minItems = a), typeof l == "number" && (o.maxItems = l), o.type = "array", o.items = Jt(i.element, e, {
    ...r,
    path: [...r.path, "items"]
  });
};
function Qs(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? Qs(e.out) : e.type === "catch" ? Qs(e.innerType) : t._zod.optin;
}
const F2 = (t, e, n, r) => {
  const o = n, i = t._zod.def, a = i.shape;
  if (Object.getOwnPropertySymbols(a).length && jr(t, e, o, r, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const u in a)
    go(o.properties, u, Jt(a[u], e, {
      ...r,
      path: [...r.path, "properties", u]
    }));
  const c = [];
  for (const u of Object.keys(a)) {
    const f = i.shape[u];
    (e.io === "input" ? Qs(f) === void 0 : f._zod.optout === void 0) && c.push(u);
  }
  c.length > 0 && (o.required = c), i.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : i.catchall ? i.catchall && (o.additionalProperties = Jt(i.catchall, e, {
    ...r,
    path: [...r.path, "additionalProperties"]
  })) : e.io === "output" && (o.additionalProperties = !1);
}, D2 = (t, e, n, r) => {
  const o = t._zod.def, i = o.inclusive === !1, a = o.options.map((l, c) => Jt(l, e, {
    ...r,
    path: [...r.path, i ? "oneOf" : "anyOf", c]
  }));
  i ? n.oneOf = a : n.anyOf = a;
}, N2 = (t, e, n, r) => {
  const o = t._zod.def, i = Jt(o.left, e, {
    ...r,
    path: [...r.path, "allOf", 0]
  }), a = Jt(o.right, e, {
    ...r,
    path: [...r.path, "allOf", 1]
  }), l = (u) => "allOf" in u && Object.keys(u).length === 1, c = [
    ...l(i) ? i.allOf : [i],
    ...l(a) ? a.allOf : [a]
  ];
  n.allOf = c, e.intersections.push(c);
}, B2 = (t, e, n, r) => {
  const o = n, i = t._zod.def;
  o.type = "array";
  const a = e.target === "draft-2020-12" ? "prefixItems" : "items", l = e.target === "draft-2020-12" || e.target === "openapi-3.0" ? "items" : "additionalItems", c = i.items.map((w, b) => Jt(w, e, {
    ...r,
    path: [...r.path, a, b]
  })), u = i.rest ? Jt(i.rest, e, {
    ...r,
    path: [...r.path, l, ...e.target === "openapi-3.0" ? [i.items.length] : []]
  }) : null;
  let f = i.items.length;
  for (; f > 0; ) {
    const w = i.items[f - 1];
    if (!(e.io === "input" ? Qs(w) !== void 0 : w._zod.optout === "optional"))
      break;
    f--;
  }
  const d = i.items.length, h = !i.rest;
  e.target === "draft-2020-12" ? (o.prefixItems = c, h ? o.items = !1 : u && (o.items = u), f > 0 && (o.minItems = f), h && (o.maxItems = d)) : e.target === "openapi-3.0" ? (o.items = {
    anyOf: c
  }, u && o.items.anyOf.push(u), f > 0 && (o.minItems = f), h && (o.maxItems = d)) : (o.items = c, h ? o.additionalItems = !1 : u && (o.additionalItems = u), f > 0 && (o.minItems = f), h && (o.maxItems = d));
  const { minimum: g, maximum: v } = jn(t);
  typeof g == "number" && (o.minItems = g), typeof v == "number" && (o.maxItems = v);
}, j2 = (t, e, n, r) => {
  const o = t._zod.def, i = Jt(o.innerType, e, r), a = e.seen.get(t);
  e.target === "openapi-3.0" ? (a.ref = o.innerType, n.nullable = !0) : n.anyOf = [i, { type: "null" }];
}, U2 = (t, e, n, r) => {
  const o = t._zod.def;
  Jt(o.innerType, e, r);
  const i = e.seen.get(t);
  i.ref = o.innerType;
}, wu = /* @__PURE__ */ Symbol();
function Zg(t, e, n, r, o) {
  let i = !1;
  const a = JSON.stringify(t, (l, c) => typeof c != "bigint" ? c : (i = !0, null));
  return i ? (jr(e, n, r, o, "BigInt defaults cannot be represented in JSON Schema"), wu) : JSON.parse(a);
}
const H2 = (t, e, n, r) => {
  const o = t._zod.def;
  Jt(o.innerType, e, r);
  const i = e.seen.get(t);
  i.ref = o.innerType;
  const a = Zg(o.defaultValue, t, e, n, r);
  a !== wu && (n.default = a);
}, W2 = (t, e, n, r) => {
  const o = t._zod.def;
  Jt(o.innerType, e, r);
  const i = e.seen.get(t);
  if (i.ref = o.innerType, e.io !== "input")
    return;
  const a = Zg(o.defaultValue, t, e, n, r);
  a !== wu && (n._prefault = a);
}, Z2 = (t, e, n, r) => {
  const o = t._zod.def;
  Jt(o.innerType, e, r);
  const i = e.seen.get(t);
  i.ref = o.innerType;
  let a;
  try {
    a = o.catchValue(void 0);
  } catch {
    jr(t, e, n, r, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = a;
}, K2 = (t, e, n, r) => {
  const o = t._zod.def, i = o.in._zod.traits.has("$ZodTransform"), a = e.io === "input" ? i ? o.out : o.in : o.out;
  Jt(a, e, r);
  const l = e.seen.get(t);
  l.ref = a;
}, J2 = (t, e, n, r) => {
  const o = t._zod.def;
  Jt(o.innerType, e, r);
  const i = e.seen.get(t);
  i.ref = o.innerType, n.readOnly = !0;
}, Kg = (t, e, n, r) => {
  const o = t._zod.def;
  Jt(o.innerType, e, r);
  const i = e.seen.get(t);
  i.ref = o.innerType;
}, oh = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function Ss(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    enumerable: !1,
    get() {
      const r = n(this);
      return Object.defineProperty(this, e, { value: r, configurable: !0, writable: !0 }), r;
    },
    set(r) {
      Object.defineProperty(this, e, { value: r, configurable: !0, writable: !0 });
    }
  });
}
const V2 = (t, e) => {
  ly.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  oh.has(n) || (oh.add(n), Ss(n, "format", (r) => (o) => dy(r, o)), Ss(n, "flatten", (r) => (o) => uy(r, o)), Ss(n, "addIssue", (r) => (o) => {
    r.issues.push(o), r.message = JSON.stringify(r.issues, uc, 2);
  }), Ss(n, "addIssues", (r) => (o) => {
    r.issues.push(...o), r.message = JSON.stringify(r.issues, uc, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, Fn = /* @__PURE__ */ ie("ZodError", V2, void 0, {
  Parent: Error
}), G2 = /* @__PURE__ */ hu(Fn), q2 = /* @__PURE__ */ pu(Fn), Y2 = /* @__PURE__ */ gu(Fn), X2 = /* @__PURE__ */ vu(Fn), Q2 = /* @__PURE__ */ my(Fn), $2 = /* @__PURE__ */ _y(Fn), ek = /* @__PURE__ */ yy(Fn), tk = /* @__PURE__ */ by(Fn), nk = /* @__PURE__ */ wy(Fn), rk = /* @__PURE__ */ ky(Fn), ok = /* @__PURE__ */ Sy(Fn), ik = /* @__PURE__ */ xy(Fn);
function sk() {
  Kn.localeError || _r(Sw());
}
function Sa() {
  Kn.memoizer || _r({ memoizer: bw() });
}
const Pt = /* @__PURE__ */ ie("ZodType", (t, e) => (sk(), Et.init(t, e), t.def = e, t.type = e.type, t), {
  check(...t) {
    const e = this.def;
    return this.clone(wn(e, {
      checks: [
        ...e.checks ?? [],
        ...t.map((n) => typeof n == "function" ? { _zod: { check: n, def: { check: "custom" }, onattach: [] } } : n)
      ]
    }), { parent: !0 });
  },
  with(...t) {
    return this.check(...t);
  },
  clone(t, e) {
    return Kr(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(o3(t, e));
  },
  superRefine(t, e) {
    return this.check(i3(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ $o(t));
  },
  optional() {
    return ah(this);
  },
  exactOptional() {
    return Kk(this);
  },
  nullable() {
    return lh(this);
  },
  nullish() {
    return ah(lh(this));
  },
  nonoptional(t) {
    return Xk(this, t);
  },
  array() {
    return fr(this);
  },
  or(t) {
    return Nk([this, t]);
  },
  and(t) {
    return jk(this, t);
  },
  transform(t) {
    return ch(this, Zk(t));
  },
  default(t) {
    return Gk(this, t);
  },
  prefault(t) {
    return Yk(this, t);
  },
  catch(t) {
    return $k(this, t);
  },
  pipe(t) {
    return ch(this, t);
  },
  readonly() {
    return n3(this);
  },
  describe(t) {
    const e = this.clone();
    return Si.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return Si.get(this);
    const e = this.clone();
    return Si.add(e, t[0]), e;
  },
  isOptional() {
    return this.safeParse(void 0).success;
  },
  isNullable() {
    return this.safeParse(null).success;
  },
  apply(t, ...e) {
    return e.length === 0 ? t(this) : t(this, ...e);
  },
  // Overrides core's `~standard` to add `jsonSchema`. Must stay a prototype entry: redefining it per instance demotes instances to dictionary mode.
  get "~standard"() {
    return hg(this, "~standard", {
      ...wg(this),
      jsonSchema: {
        input: Xs(this, "input"),
        output: Xs(this, "output")
      }
    });
  },
  set "~standard"(t) {
    Br(this, "~standard", t);
  },
  parse: function t(e, n) {
    return G2(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await q2(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return Y2(this, t, e);
  },
  async safeParseAsync(t, e) {
    return X2(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    Br(this, "spa", t);
  },
  validate(t, e) {
    return py(this, t, e);
  },
  validateAsync(t, e) {
    return vy(this, t, e);
  },
  encode: function t(e, n) {
    return Q2(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return $2(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await ek(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await tk(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return nk(this, t, e);
  },
  safeDecode(t, e) {
    return rk(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return ok(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return ik(this, t, e);
  },
  toJSONSchema(t) {
    return w2(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return Si.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), Jg = /* @__PURE__ */ ie(
  "_ZodString",
  (t, e) => {
    _u.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => T2(t, n, r);
  },
  /* @__PURE__ */ pg({
    format: (t) => jn(t).format ?? null,
    minLength: (t) => jn(t).minimum ?? null,
    maxLength: (t) => jn(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ i2(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ l2(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ c2(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ u2(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ Ys(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ zg(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ Lg(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ Ys(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ s2(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ a2(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ f2());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ d2(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ h2());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ p2());
    },
    slugify() {
      return this.check(/* @__PURE__ */ g2());
    }
  })
), ak = /* @__PURE__ */ ie("ZodString", (t, e) => {
  _u.init(t, e), Jg.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ Cw(fk, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ zw(pk, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ Gw(Pk, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ Lw(gk, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ Aw(hk, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ Pw(xs, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ Iw(xs, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ Mw(xs, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ Ow(xs, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ Rw(vk, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ Fw(mk, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ Dw(_k, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ Nw(yk, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ Kw(Tk, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ Jw(Ck, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ Bw(bk, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ jw(wk, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ Uw(kk, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ Hw(Sk, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ Ww(xk, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ Zw(Ek, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ Vw(Ak, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ qw(lk, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ Yw(ck, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ Xw(uk, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ Qw(dk, t));
  }
});
function vt(t) {
  return /* @__PURE__ */ Tw(ak, t);
}
const It = /* @__PURE__ */ ie("ZodStringFormat", (t, e) => {
  Tt.init(t, e), Jg.init(t, e);
}), lk = /* @__PURE__ */ ie("ZodISODateTime", (t, e) => {
  Mb.init(t, e), It.init(t, e);
}), ck = /* @__PURE__ */ ie("ZodISODate", (t, e) => {
  Ob.init(t, e), It.init(t, e);
}), uk = /* @__PURE__ */ ie("ZodISOTime", (t, e) => {
  zb.init(t, e), It.init(t, e);
}), dk = /* @__PURE__ */ ie("ZodISODuration", (t, e) => {
  Lb.init(t, e), It.init(t, e);
}), fk = /* @__PURE__ */ ie("ZodEmail", (t, e) => {
  mb.init(t, e), It.init(t, e);
}), hk = /* @__PURE__ */ ie("ZodGUID", (t, e) => {
  gb.init(t, e), It.init(t, e);
}), xs = /* @__PURE__ */ ie("ZodUUID", (t, e) => {
  vb.init(t, e), It.init(t, e);
}), pk = /* @__PURE__ */ ie("ZodURL", (t, e) => {
  Sb.init(t, e), It.init(t, e);
}), gk = /* @__PURE__ */ ie("ZodEmoji", (t, e) => {
  xb.init(t, e), It.init(t, e);
}), vk = /* @__PURE__ */ ie("ZodNanoID", (t, e) => {
  Eb.init(t, e), It.init(t, e);
}), mk = /* @__PURE__ */ ie("ZodCUID", (t, e) => {
  Tb.init(t, e), It.init(t, e);
}), _k = /* @__PURE__ */ ie("ZodCUID2", (t, e) => {
  Cb.init(t, e), It.init(t, e);
}), yk = /* @__PURE__ */ ie("ZodULID", (t, e) => {
  Ab.init(t, e), It.init(t, e);
}), bk = /* @__PURE__ */ ie("ZodXID", (t, e) => {
  Pb.init(t, e), It.init(t, e);
}), wk = /* @__PURE__ */ ie("ZodKSUID", (t, e) => {
  Ib.init(t, e), It.init(t, e);
}), kk = /* @__PURE__ */ ie("ZodIPv4", (t, e) => {
  Rb.init(t, e), It.init(t, e);
}), Sk = /* @__PURE__ */ ie("ZodIPv6", (t, e) => {
  Db.init(t, e), It.init(t, e);
}), xk = /* @__PURE__ */ ie("ZodCIDRv4", (t, e) => {
  Nb.init(t, e), It.init(t, e);
}), Ek = /* @__PURE__ */ ie("ZodCIDRv6", (t, e) => {
  jb.init(t, e), It.init(t, e);
}), Tk = /* @__PURE__ */ ie("ZodBase64", (t, e) => {
  Ub.init(t, e), It.init(t, e);
}), Ck = /* @__PURE__ */ ie("ZodBase64URL", (t, e) => {
  Wb.init(t, e), It.init(t, e);
}), Ak = /* @__PURE__ */ ie("ZodE164", (t, e) => {
  Zb.init(t, e), It.init(t, e);
}), Pk = /* @__PURE__ */ ie("ZodJWT", (t, e) => {
  Jb.init(t, e), It.init(t, e);
}), ku = /* @__PURE__ */ ie(
  "ZodNumber",
  (t, e) => {
    Cg.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => C2(t, n, r, o), t.isFinite = !0;
  },
  /* @__PURE__ */ pg({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = jn(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = jn(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = jn(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => jn(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ qf(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ xl(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ xl(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ Gf(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ Sl(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ Sl(t, e));
    },
    int(t) {
      return this.check(ih(t));
    },
    safe(t) {
      return this.check(ih(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ qf(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ xl(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ Gf(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ Sl(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ Yf(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ Yf(t, e));
    },
    finite() {
      return this;
    }
  })
);
function zr(t) {
  return /* @__PURE__ */ $w(ku, t);
}
const Ik = /* @__PURE__ */ ie("ZodNumberFormat", (t, e) => {
  Vb.init(t, e), ku.init(t, e);
});
function ih(t) {
  return /* @__PURE__ */ t2(Ik, t);
}
const Mk = /* @__PURE__ */ ie("ZodBoolean", (t, e) => {
  Gb.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => A2(t, n, r);
});
function ar(t) {
  return /* @__PURE__ */ n2(Mk, t);
}
const Ok = /* @__PURE__ */ ie("ZodUnknown", (t, e) => {
  qb.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => I2();
});
function sh() {
  return /* @__PURE__ */ r2(Ok);
}
const zk = /* @__PURE__ */ ie("ZodNever", (t, e) => {
  Yb.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => P2(t, n, r);
});
function Lk(t) {
  return /* @__PURE__ */ o2(zk, t);
}
const Rk = /* @__PURE__ */ ie("ZodArray", (t, e) => {
  Sa(), Xb.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => R2(t, n, r, o), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ Ys(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ Ys(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ zg(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ Lg(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function fr(t, e) {
  return /* @__PURE__ */ v2(Rk, t, e);
}
const Fk = /* @__PURE__ */ ie("ZodObject", (t, e) => {
  Sa(), ew.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => F2(t, n, r, o), ey(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return hn(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(wn(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(wn(this._zod.def, { catchall: sh() }));
  },
  loose() {
    return this.clone(wn(this._zod.def, { catchall: sh() }));
  },
  strict() {
    return this.clone(wn(this._zod.def, { catchall: Lk() }));
  },
  strip() {
    return this.clone(wn(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return W_(this, t);
  },
  safeExtend(t) {
    return Z_(this, t);
  },
  merge(t) {
    return K_(this, t);
  },
  pick(t) {
    return U_(this, t);
  },
  omit(t) {
    return H_(this, t);
  },
  partial(...t) {
    return Cf(Su, this, t[0]);
  },
  exactPartial(...t) {
    return Cf(qg, this, t[0], "exactPartial");
  },
  required(...t) {
    return J_(Yg, this, t[0]);
  }
});
function on(t, e) {
  const n = {
    type: "object",
    shape: t ?? {},
    ...Pe(e)
  };
  return new Fk(n);
}
const Dk = /* @__PURE__ */ ie("ZodUnion", (t, e) => {
  tw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => D2(t, n, r, o), t.options = e.options;
});
function Nk(t, e) {
  return new Dk({
    type: "union",
    options: t,
    ...Pe(e)
  });
}
const Bk = /* @__PURE__ */ ie("ZodIntersection", (t, e) => {
  nw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => N2(t, n, r, o);
});
function jk(t, e) {
  return new Bk({
    type: "intersection",
    left: t,
    right: e
  });
}
const Uk = /* @__PURE__ */ ie("ZodTuple", (t, e) => {
  Sa(), rw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => B2(t, n, r, o);
}, {
  rest(t) {
    return this.clone({
      ...this._zod.def,
      rest: t
    });
  },
  partial() {
    const t = this._zod.def;
    if (t.checks?.length)
      throw new Error(".partial() cannot be used on tuple schemas containing refinements");
    return this.clone({
      ...t,
      items: t.items.map((e) => new Su({ type: "optional", innerType: e }))
    });
  }
});
function Vg(t, e, n) {
  const r = e instanceof Et, o = r ? n : e, i = r ? e : null;
  return new Uk({
    type: "tuple",
    items: t,
    rest: i,
    ...Pe(o)
  });
}
const gc = /* @__PURE__ */ ie("ZodEnum", (t, e) => {
  ow.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (r, o, i) => M2(t, r, o), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (r, o) => {
    const i = {};
    for (const a of r)
      if (n.has(a))
        i[a] = e.entries[a];
      else
        throw new Error(`Key ${a} not found in enum`);
    return new gc({
      ...e,
      checks: [],
      ...Pe(o),
      entries: i
    });
  }, t.exclude = (r, o) => {
    const i = { ...e.entries };
    for (const a of r)
      if (n.has(a))
        delete i[a];
      else
        throw new Error(`Key ${a} not found in enum`);
    return new gc({
      ...e,
      checks: [],
      ...Pe(o),
      entries: i
    });
  };
});
function hn(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((r) => [r, r])) : t;
  return new gc({
    type: "enum",
    entries: n,
    ...Pe(e)
  });
}
const Hk = /* @__PURE__ */ ie("ZodLiteral", (t, e) => {
  iw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => O2(t, n, r, o), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function Gg(t, e) {
  return new Hk({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...Pe(e)
  });
}
const Wk = /* @__PURE__ */ ie("ZodTransform", (t, e) => {
  Sa(), sw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => L2(t, n, r, o), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      throw new gg(t.constructor.name);
    n.addIssue = (i) => {
      if (typeof i == "string")
        n.issues.push(Vi(i, n.value, e));
      else {
        const a = i;
        a.fatal && (a.continue = !1), a.code ?? (a.code = "custom"), "input" in a || (a.input = n.value), a.inst ?? (a.inst = t), n.issues.push(Vi(a));
      }
    };
    const o = e.transform(n.value, n);
    return o instanceof Promise ? o.then((i) => (n.value = i, n)) : (n.value = o, n);
  };
});
function Zk(t) {
  return new Wk({
    type: "transform",
    transform: t
  });
}
const Su = /* @__PURE__ */ ie("ZodOptional", (t, e) => {
  Ig.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => Kg(t, n, r, o), t.unwrap = () => t._zod.def.innerType;
});
function ah(t) {
  return new Su({
    type: "optional",
    innerType: t
  });
}
const qg = /* @__PURE__ */ ie("ZodExactOptional", (t, e) => {
  aw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => Kg(t, n, r, o), t.unwrap = () => t._zod.def.innerType;
});
function Kk(t) {
  return new qg({
    type: "optional",
    innerType: t
  });
}
const Jk = /* @__PURE__ */ ie("ZodNullable", (t, e) => {
  lw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => j2(t, n, r, o), t.unwrap = () => t._zod.def.innerType;
});
function lh(t) {
  return new Jk({
    type: "nullable",
    innerType: t
  });
}
const Vk = /* @__PURE__ */ ie("ZodDefault", (t, e) => {
  cw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => H2(t, n, r, o), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function Gk(t, e) {
  return new Vk({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : cg(e);
    }
  });
}
const qk = /* @__PURE__ */ ie("ZodPrefault", (t, e) => {
  uw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => W2(t, n, r, o), t.unwrap = () => t._zod.def.innerType;
});
function Yk(t, e) {
  return new qk({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : cg(e);
    }
  });
}
const Yg = /* @__PURE__ */ ie("ZodNonOptional", (t, e) => {
  dw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => U2(t, n, r, o), t.unwrap = () => t._zod.def.innerType;
});
function Xk(t, e) {
  return new Yg({
    type: "nonoptional",
    innerType: t,
    ...Pe(e)
  });
}
const Qk = /* @__PURE__ */ ie("ZodCatch", (t, e) => {
  fw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => Z2(t, n, r, o), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function $k(t, e) {
  return new Qk({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : ny(e)
  });
}
const e3 = /* @__PURE__ */ ie("ZodPipe", (t, e) => {
  hw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => K2(t, n, r, o), t.in = e.in, t.out = e.out;
});
function ch(t, e) {
  return new e3({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const t3 = /* @__PURE__ */ ie("ZodReadonly", (t, e) => {
  pw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => J2(t, n, r, o), t.unwrap = () => t._zod.def.innerType;
});
function n3(t) {
  return new t3({
    type: "readonly",
    innerType: t
  });
}
const r3 = /* @__PURE__ */ ie("ZodCustom", (t, e) => {
  gw.init(t, e), Pt.init(t, e), t._zod.processJSONSchema = (n, r, o) => z2(t, n, r, o);
});
function o3(t, e = {}) {
  return /* @__PURE__ */ m2(r3, t, e);
}
function i3(t, e) {
  return /* @__PURE__ */ _2(t, e);
}
function s3(t) {
  return /* @__PURE__ */ e2(ku, t);
}
function a3() {
  _r({ jitless: !0 });
}
a3();
let xu = {};
const l3 = () => (xu.PUBLIC_API_URL ?? "").replace(/\/$/, ""), c3 = () => null, u3 = () => xu.PUBLIC_REALTIME_WS_URL ?? "", d3 = () => xu.PUBLIC_REALTIME_TOKEN ?? "", Xg = l3;
class Lt extends Error {
  status;
  code;
  constructor(e, n, r) {
    super(r), this.name = "ApiClientError", this.status = e, this.code = n;
  }
}
const f3 = (t) => t instanceof Lt && t.status === 409;
async function Eu(t, e) {
  const n = c3(), r = async () => {
    let i = {};
    if (n)
      try {
        i = { authorization: `Bearer ${await n.current()}` };
      } catch (a) {
        throw new Lt(401, "unauthorized", a.message);
      }
    return fetch(`${Xg()}${t}`, {
      ...e,
      headers: { ...e.headers, ...i }
    });
  }, o = await r();
  return o.status !== 401 || !n ? o : (n.drop(), r());
}
async function h3(t) {
  return t.headers.get("content-type")?.includes("json") ? await t.json().catch(() => null) : null;
}
async function yr(t, e = {}, n = "This action is turned off here") {
  const r = await Eu(t, {
    ...e,
    headers: {
      ...e.body === void 0 ? {} : { "content-type": "application/json" },
      ...e.headers
    }
  });
  if (r.status === 204) return;
  if (!r.ok) {
    const i = await h3(r), a = r.status === 403 ? n : `request failed with ${r.status}`;
    throw new Lt(
      r.status,
      i?.error?.code ?? "http_error",
      i?.error?.message ?? a
    );
  }
  const o = await r.text();
  return o === "" ? null : JSON.parse(o);
}
const p3 = (t, e) => {
  const n = new URLSearchParams();
  t !== void 0 && n.set("limit", String(t)), e !== void 0 && n.set("cursor", e);
  const r = n.size === 0 ? "" : `?${n.toString()}`;
  return yr(`/v1/boards${r}`);
};
async function g3(t, e) {
  const n = await Eu(`/v1/boards/${t}/thumbnail`, {
    method: "PUT",
    headers: { "content-type": "image/png" },
    body: e
  });
  if (!n.ok)
    throw new Lt(
      n.status,
      "thumbnail_failed",
      `thumbnail upload failed with ${n.status}`
    );
}
const v3 = (t, e) => `${Xg()}/v1/boards/${t}/thumbnail?v=${encodeURIComponent(e)}`;
async function m3(t, e) {
  const n = await Eu(`/v1/boards/${t}/thumbnail?v=${encodeURIComponent(e)}`, {});
  return n.ok ? n.blob() : null;
}
const Qg = () => yr("/v1/share"), $g = () => yr("/v1/share/tunnel", { method: "POST" }), ev = () => yr("/v1/share/tunnel", { method: "DELETE" }), _3 = (t, e) => yr("/v1/boards", { method: "POST", body: JSON.stringify({ title: t, slug: e }) }), y3 = (t, e = {}) => yr(`/v1/boards/${t}${e.tombstones ? "?include=tombstones" : ""}`), b3 = (t) => yr(`/v1/boards/${t}`, { method: "DELETE" }, "Deleting boards is turned off here"), w3 = (t, e) => yr(`/v1/boards/${t}/elements`, {
  method: "PATCH",
  body: JSON.stringify(e)
}), k3 = (t, e, n) => yr(`/v1/boards/${t}`, {
  method: "PUT",
  headers: { "if-match": `"${n}"` },
  body: JSON.stringify(e)
}), S3 = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  ApiClientError: Lt,
  createBoard: _3,
  deleteBoard: b3,
  getBoard: y3,
  getShareInfo: Qg,
  isConflict: f3,
  listBoards: p3,
  patchElements: w3,
  putThumbnail: g3,
  replaceBoard: k3,
  startTunnel: $g,
  stopTunnel: ev,
  thumbnailBlob: m3,
  thumbnailUrl: v3
}, Symbol.toStringTag, { value: "Module" })), x3 = 1, Uo = 2e4, $s = 1e4, lr = 128, El = 1e4, E3 = 64, T3 = 0.5, C3 = 4, tv = 64, Tu = 200, A3 = 4096, P3 = 100, I3 = 24, M3 = 32, Ho = 6 * 1024 * 1024, O3 = 512 * 1024, z3 = [
  "rectangle",
  "diamond",
  "ellipse",
  "line",
  "arrow",
  "freedraw",
  "text",
  "image",
  "frame",
  "embed",
  "stickynote",
  "figure"
], L3 = ["hachure", "cross-hatch", "solid", "zigzag"], R3 = ["solid", "dashed", "dotted"], F3 = [
  "none",
  "arrow",
  "triangle",
  "triangle_outline",
  "circle",
  "circle_outline",
  "diamond",
  "diamond_outline",
  "bar",
  "cardinality_one",
  "cardinality_many",
  "cardinality_one_or_many",
  "cardinality_exactly_one",
  "cardinality_zero_or_one",
  "cardinality_zero_or_many"
], D3 = [
  "dot",
  "crowfoot_one",
  "crowfoot_many",
  "crowfoot_one_or_many"
], vc = [...F3, ...D3], N3 = ["left", "center", "right"], B3 = ["top", "middle", "bottom"], uh = ["inside", "orbit"], j3 = [
  "polygon",
  "star",
  "parallelogram",
  "trapezoid",
  "cylinder",
  "document"
], xt = zr().refine((t) => Number.isFinite(t), {
  message: "must be a finite number"
}), Co = xt.refine((t) => Number.isInteger(t), {
  message: "must be an integer"
}), dh = vt().min(1).max(tv), mc = Vg([xt, xt]), fh = xt.min(-10).max(10), hh = Vg([fh, fh]), U3 = on({
  index: Co.min(1).max($s),
  start: mc,
  end: mc
}), H3 = vt().max(Ho).regex(/^data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/]*={0,2}$/, {
  message: "must be a base64 data:image URL"
}), W3 = on({
  kind: hn(j3),
  sides: Co.min(3).max(12).optional(),
  ratio: xt.min(0.05).max(0.95).optional()
}), nv = on({
  id: vt().min(1).max(lr),
  type: hn(z3),
  x: xt,
  y: xt,
  width: xt,
  height: xt,
  angle: xt,
  strokeColor: dh,
  backgroundColor: dh,
  fillStyle: hn(L3),
  strokeWidth: xt.min(0).max(100),
  strokeStyle: hn(R3),
  roughness: xt.min(0).max(10),
  opacity: xt.min(0).max(100),
  roundness: xt.nullable(),
  // An explicit corner radius from the in-place handle. Optional and undefaulted for the
  // same reason as the text fields below: every rounded shape saved before this existed
  // uses the adaptive corner, and stamping a value onto them on the way through the server
  // would change how every one of them looks.
  cornerRadius: xt.min(0).max(1e5).optional(),
  seed: xt,
  points: fr(mc).max($s).optional(),
  // A line closed on its first point, filled like a shape (Excalidraw's `polygon`,
  // `packages/element/src/types.ts@1118751f:382`). Optional and undefaulted: a line
  // saved before this existed carries none, and absent must read as `false` — the open
  // polyline it always was.
  polygon: ar().optional(),
  startBinding: vt().max(lr).nullable().optional(),
  endBinding: vt().max(lr).nullable().optional(),
  // Where each bound end sits on its shape, and how. Optional and undefaulted: an arrow
  // saved before anchors existed carries neither, which the engine reads as the centre in
  // orbit — exactly how every such arrow was always drawn.
  startFixedPoint: hh.optional(),
  endFixedPoint: hh.optional(),
  startBindMode: hn(uh).optional(),
  endBindMode: hn(uh).optional(),
  startArrowhead: hn(vc).optional(),
  endArrowhead: hn(vc).optional(),
  // An elbow arrow, routed round its shapes in horizontal and vertical runs (Excalidraw's
  // `elbowed`, `packages/element/src/types.ts@1118751f:394-408`). Optional and
  // undefaulted: an arrow saved before these existed is a sharp or curved one, and stays
  // one. `fixedSegments` are the segments its route keeps, `null` the oracle's none;
  // `startIsSpecial`/`endIsSpecial` mark the extra corner a kept route puts beside an end.
  elbowed: ar().optional(),
  fixedSegments: fr(U3).max($s).nullable().optional(),
  startIsSpecial: ar().nullable().optional(),
  endIsSpecial: ar().nullable().optional(),
  text: vt().max(El).optional(),
  // The text model, all optional and undefaulted like the alignments below: a text saved
  // before them carries none, and the engine reads absent as what it always drew — `text`
  // is the source, the system font, a line height of 1.25, a label wrapped in its shape.
  // `originalText` is the source before wrapping (`text` stays what is drawn); `fontFamily`
  // is Excalidraw's numeric id; `lineHeight` a multiple of the font size; `wrap: false`
  // keeps a label's hard lines and widens its shape instead.
  originalText: vt().max(El).optional(),
  fontFamily: Co.min(1).max(E3).optional(),
  lineHeight: xt.min(T3).max(C3).optional(),
  wrap: ar().optional(),
  fontSize: xt.min(1).max(1e3).optional(),
  // Optional rather than defaulted, and the distinction is load-bearing: absent means
  // nobody chose, which the engine resolves through the element's role — free text reads
  // from the left, a label centres in its shape. Giving either a `.default()` here would
  // stamp a value onto every element that passes through the server and silently
  // re-align every label saved before these fields existed.
  textAlign: hn(N3).optional(),
  verticalAlign: hn(B3).optional(),
  // `false` for a column dragged out with the text tool, which keeps its width and wraps
  // inside it. Optional and undefaulted for the same reason as the alignments: every text
  // saved before this field existed sized itself to its glyphs, and stamping `true` onto
  // them on the way through the server would write a choice nobody made.
  autoResize: ar().optional(),
  // Only a label's: how far along its arrow's drawn path it sits, as a **fraction of that
  // path's length** (Excalidraw's `labelPosition`,
  // `packages/element/src/types.ts@1118751f:290`). A fraction and not a world-unit offset,
  // so a label stays where it was put when the arrow is lengthened.
  //
  // Any finite number, **not** bounded to [0, 1], because the engine reads it clamped
  // (`isFiniteNumber(x) ? clamp(x, 0, 1) : null`, `restore.ts@1118751f:573-575`) and so
  // should the boundary. Refusing one here would throw a whole board away over a float
  // overshoot — and a drag genuinely produces `0.2500000018`, so an overshoot is a value
  // this schema has to carry, not a value to reject. `finite` still turns away the NaN and
  // the infinities, which are the ones that cannot be read as a position at all. Absent —
  // every label saved before this existed — is the middle, where it was always drawn.
  labelPosition: xt.optional(),
  containerId: vt().max(lr).nullable().optional(),
  boundTextId: vt().max(lr).nullable().optional(),
  // The groups this element is in, **innermost first**. The array *is* the nesting:
  // there is no group entity and no parent pointer, just ids that several elements
  // share. Mirrors the engine's `group_ids`; see `docs/reference/groups.md`.
  groupIds: fr(vt().max(lr)).max(M3).optional(),
  // The pre-array spelling, still accepted so boards saved before groups could nest keep
  // loading. The engine folds it into `groupIds` on the way in and writes only the array
  // back, so a document is in the old shape at most once.
  groupId: vt().max(lr).nullable().optional(),
  locked: ar().optional(),
  // The frame an element belongs to, and a frame's label. Missing here, both were
  // stripped on the way in: after a reload nothing was inside any frame, so moving a
  // frame left its contents behind, and every frame had lost its name.
  frameId: vt().max(lr).nullable().optional(),
  name: vt().max(El).nullable().optional(),
  // A frame's place on the presentation path (`docs/reference/presentation.md`). Optional
  // and undefaulted: a frame nobody placed carries none, and is presented after the placed
  // ones in the order it was made — how every frame was presented before the path existed.
  pathStep: Co.min(0).max(Uo).optional(),
  // The picture an image element shows. Without it here zod stripped it on the way in,
  // so every image saved as an empty frame and came back after a reload as the grey
  // placeholder.
  dataUrl: H3.optional(),
  // The page an embed shows — a video, a document. The same story as `dataUrl`: absent
  // from this schema, it was stripped, and every embed came back from the server as an
  // empty box, for whoever opened the board next. Bounded and nothing more: the engine
  // re-checks it against its list of providers before anything is framed
  // (`scene/embed.rs`), so this is not where a page is let in.
  embedUrl: vt().max(A3).nullable().optional(),
  // The sticky note's model, all optional and undefaulted like the text fields above: every
  // element saved before the note was native carries none, and must come back byte for byte.
  // `baseHeight` is the height the user set, which a note grows above to fit its label and
  // never shrinks below; `created` is when a note was drawn (its footer's date), `null` when
  // unknown as the oracle writes it; `baseFontSize` is the size a note's label was given, the
  // ceiling the auto-fit shrinks below.
  baseHeight: xt.min(0).max(1e6).optional(),
  created: xt.nullable().optional(),
  baseFontSize: xt.min(1).max(1e3).nullable().optional(),
  // A figure's parameters — its kind, and the sides/ratio that shape it. Optional and
  // undefaulted like the type-specific models above: absent on every element that is not
  // a figure, and the engine's own resolved_sides/resolved_ratio give a kind-specific
  // default to a figure whose sides/ratio is absent too.
  figure: W3.optional(),
  // Dynamic size (`docs/reference/dynamic-size.md`): 1/zoom for an element drawn zoomed
  // out. The engine clamps it to [0.1, 10], which keeps a key's width and font size inside
  // the limits above. Declared, or the schema would strip it and a saved drawing would
  // come back drawn at the wrong scale.
  sizeScale: xt.min(0.1).max(10).optional(),
  // The reconciliation stamp. `version` counts edits, `versionNonce` is random
  // per edit and breaks ties between concurrent writers.
  version: Co.min(1),
  versionNonce: Co,
  updated: xt,
  isDeleted: ar()
}), Z3 = on({
  minX: zr(),
  minY: zr(),
  maxX: zr(),
  maxY: zr()
});
function Cu(t) {
  const e = t.width < 0 ? t.x + t.width : t.x, n = t.height < 0 ? t.y + t.height : t.y;
  return {
    minX: e,
    minY: n,
    maxX: e + Math.abs(t.width),
    maxY: n + Math.abs(t.height)
  };
}
function K3(t) {
  let e = null;
  for (const n of t) {
    if (n.isDeleted) continue;
    const r = Cu(n);
    e = e === null ? r : {
      minX: Math.min(e.minX, r.minX),
      minY: Math.min(e.minY, r.minY),
      maxX: Math.max(e.maxX, r.maxX),
      maxY: Math.max(e.maxY, r.maxY)
    };
  }
  return e;
}
const J3 = vt().regex(/^[a-z0-9]{6,32}$/, "must be 6-32 lowercase alphanumeric characters"), rv = on({
  type: Gg("osidraw"),
  version: zr().int().min(1).max(x3),
  elements: fr(nv).max(Uo)
});
on({
  title: vt().trim().min(1).max(Tu)
});
rv.extend({
  title: vt().trim().min(1).max(Tu).optional()
});
on({
  elements: fr(nv).max(Uo),
  order: fr(vt().max(lr)).max(Uo).optional()
});
on({
  limit: s3().int().min(1).max(P3).default(I3),
  cursor: vt().max(256).optional()
});
on({
  include: Gg("tombstones").optional()
});
const ov = on({
  slug: J3,
  title: vt(),
  elementCount: zr().int().min(0),
  bounds: Z3.nullable(),
  rev: zr().int().min(0),
  createdAt: vt(),
  updatedAt: vt(),
  /**
   * When the board's picture was last stored; null until one is. Optional on the read
   * side because an API older than the thumbnail routes does not send it.
   */
  thumbnailAt: vt().nullable().optional()
});
on({
  boards: fr(ov),
  /** Absent when there is no further page. */
  nextCursor: vt().nullable()
});
ov.extend({
  scene: rv
});
on({
  error: on({
    code: vt(),
    message: vt()
  })
});
function V3(t, e) {
  return t.version !== e.version ? t.version - e.version : t.versionNonce !== e.versionNonce ? t.versionNonce - e.versionNonce : t.updated - e.updated;
}
function G3(t, e) {
  return V3(t, e) > 0;
}
function iv(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const i of t) n.set(i.id, i);
  let r = 0, o = 0;
  for (const i of e) {
    const a = n.get(i.id);
    a === void 0 || G3(i, a) ? (n.set(i.id, i), r += 1) : o += 1;
  }
  return { elements: [...n.values()], applied: r, rejected: o };
}
function sv(t, e) {
  const n = /* @__PURE__ */ new Map();
  e.forEach((i, a) => {
    n.has(i) || n.set(i, a);
  });
  const r = [], o = [];
  for (const i of t)
    n.has(i.id) ? r.push(i) : o.push(i);
  return r.sort((i, a) => (n.get(i.id) ?? 0) - (n.get(a.id) ?? 0)), [...r, ...o];
}
hn(["host", "guest", "internet"]);
const q3 = hn(["off", "starting", "on", "failed", "unavailable"]), Y3 = hn(["wired", "wifi", "unknown"]), X3 = on({
  origin: vt().url(),
  over: Y3
});
on({
  /**
   * Origins on the local network, best first: the computer's DNS name when the network
   * has one — `http://c2r19s1.42madrid.com:5273` — then its addresses, each with the
   * network it goes over.
   */
  lan: fr(X3),
  /** The public origin through the tunnel, while it is on, or null. */
  public: vt().url().nullable(),
  /** The internet link: off, starting, on, failed (with why), or not offered here. */
  tunnel: on({ state: q3, message: vt().optional() }),
  /** Whether the asker may open and close the internet link: this computer only. */
  canManage: ar()
});
function av(t) {
  const e = t.trim().toLowerCase();
  if (e.startsWith("[")) return e.slice(1, e.indexOf("]"));
  const n = e.lastIndexOf(":");
  return n > 0 && e.indexOf(":") === n ? e.slice(0, n) : e;
}
function Q3(t) {
  const e = av(t);
  return e === "localhost" || e.endsWith(".localhost") || e === "::1" || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(e);
}
function $3(t) {
  const e = av(t);
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(e) || e.includes(":");
}
const Bi = (t) => t;
class Au {
  held = /* @__PURE__ */ new Map();
  /** Starts over, from what the other side is known to have. */
  reset(e) {
    this.held.clear(), this.note(e);
  }
  /**
   * The other side now has these, as they are. A copy without its picture changes
   * nothing: the other side keeps the one it had. A tombstone keeps none.
   */
  note(e) {
    for (const n of e.map(Bi))
      n.isDeleted ? this.held.delete(n.id) : n.dataUrl !== void 0 && this.held.set(n.id, n.dataUrl);
  }
  /** `elements`, each without a picture the other side already has. */
  strip(e) {
    return e.map((n) => {
      const { id: r, isDeleted: o, dataUrl: i } = Bi(n);
      if (o || i === void 0 || this.held.get(r) !== i) return n;
      const a = { ...n };
      return delete a.dataUrl, a;
    });
  }
}
function lv(t, e) {
  return t.map((n) => {
    const { id: r, type: o, isDeleted: i, dataUrl: a } = Bi(n);
    if (o !== "image" || i || a !== void 0) return n;
    const l = e(r), c = l && !Bi(l).isDeleted ? Bi(l).dataUrl : void 0;
    return c === void 0 ? n : { ...n, dataUrl: c };
  });
}
const e5 = "Untitled";
function t5(t) {
  return (t.get("title") ?? "").replaceAll(/\s+/g, " ").trim().slice(0, Tu).trim() || e5;
}
const n5 = 3;
async function r5(t, e, n) {
  try {
    return await t.getBoard(e, { tombstones: !0 });
  } catch (o) {
    if (!(o instanceof Lt && o.status === 404)) throw o;
  }
  if ((await t.createBoard(n(), e)).slug !== e)
    throw new Lt(
      502,
      "slug_ignored",
      "The whiteboard service could not create this board."
    );
  return t.getBoard(e, { tombstones: !0 });
}
async function o5(t, e, n, r) {
  const o = n.elements;
  for (let i = 1; ; i += 1) {
    const a = await r5(t, e, r), l = new Map(a.scene.elements.map((d) => [d.id, d])), c = iv(a.scene.elements, o), u = lv(c.elements, (d) => l.get(d)), f = n.order === void 0 ? u : sv(u, n.order);
    try {
      const d = await t.replaceBoard(e, { ...a.scene, elements: f }, a.rev), { scene: h, ...g } = d;
      return { ...g, applied: c.applied, rejected: c.rejected };
    } catch (d) {
      if (!(d instanceof Lt && d.status === 409) || i >= n5) throw d;
    }
  }
}
const Tl = async () => {
  throw new Lt(501, "not_hosted", "A hosted board has no gallery.");
};
function cv(t, e) {
  return {
    list: Tl,
    create: (n) => t.createBoard(n),
    get: (n, r) => t.getBoard(n, r),
    patchElements: (n, r) => o5(t, n, r, e),
    replace: (n, r, o) => t.replaceBoard(n, r, o),
    remove: Tl,
    putThumbnail: (n, r) => t.putThumbnail(n, r),
    thumbnail: Tl
  };
}
({
  ...cv(S3, () => t5(new URLSearchParams(location.search)))
});
const i5 = ":root,.hydrawn-board{--ink: var(--hydrawn-ink, #1e1e1e);--muted: var(--hydrawn-muted, #6b7280);--line: var(--hydrawn-line, #e5e7eb);--accent: var(--hydrawn-accent, #6965db);--accent-subtle: var(--hydrawn-accent-subtle, #eef0ff);--surface: var(--hydrawn-surface, #ffffff);--canvas: var(--hydrawn-canvas, #f8f9fb);--fg-strong: var(--hydrawn-fg-strong, #111827);--bg: var(--hydrawn-bg, #f3f4f6);--bg-hover: var(--hydrawn-bg-hover, #edeef0);--danger: var(--hydrawn-danger, #e03131);--shadow-sm: 0 1px 4px rgba(0, 0, 0, .06);--shadow-md: 0 4px 16px rgba(0, 0, 0, .1);--shadow-lg: 0 8px 30px rgba(0, 0, 0, .14);--radius: var(--hydrawn-radius, 10px);--transition: .15s ease;color-scheme:light;font-family:var( --hydrawn-font, \"Inter\", ui-sans-serif, system-ui, -apple-system, \"Segoe UI\", Roboto, Helvetica, Arial, sans-serif )}:root.dark,.hydrawn-board.dark{--ink: var(--hydrawn-ink, #e8eaed);--muted: var(--hydrawn-muted, #9ca3af);--line: var(--hydrawn-line, #3a3a3a);--accent: var(--hydrawn-accent, #848ce9);--accent-subtle: var(--hydrawn-accent-subtle, rgba(132, 140, 233, .14));--surface: var(--hydrawn-surface, #232329);--canvas: var(--hydrawn-canvas, #191919);--fg-strong: var(--hydrawn-fg-strong, #f0f0f0);--bg: var(--hydrawn-bg, #2a2a30);--bg-hover: var(--hydrawn-bg-hover, #33333a);--danger: var(--hydrawn-danger, #ff6b6b);--shadow-sm: 0 1px 4px rgba(0, 0, 0, .25);--shadow-md: 0 4px 16px rgba(0, 0, 0, .35);--shadow-lg: 0 8px 30px rgba(0, 0, 0, .45);color-scheme:dark}*{box-sizing:border-box}.hydrawn-board{height:100%;color:var(--ink)}a{color:inherit;text-decoration:none}button{font:inherit;cursor:pointer;border:1px solid var(--line);background:var(--surface);border-radius:var(--radius);padding:.45rem .8rem;transition:background var(--transition),border-color var(--transition),color var(--transition),box-shadow var(--transition)}button:hover:not(:disabled):not(:where(.draw-chrome *)){border-color:var(--accent)}button:disabled{cursor:not-allowed;opacity:.55}input{font:inherit;padding:.45rem .65rem;border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);color:var(--ink);transition:background var(--transition),border-color var(--transition),color var(--transition)}input:focus-visible,button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}::selection{background:var(--accent-subtle);color:var(--fg-strong)}.present-bar.svelte-w0iqgw{position:absolute;bottom:20px;left:50%;transform:translate(-50%);display:flex;align-items:center;gap:6px;padding:6px 10px;z-index:90;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow-md);border-radius:var(--radius);backdrop-filter:blur(12px);transition:opacity .25s ease}.present-bar.faded.svelte-w0iqgw{opacity:0;pointer-events:none}.present-bar.svelte-w0iqgw button:where(.svelte-w0iqgw){height:30px;min-width:30px;padding:0 10px;border-radius:6px;font-size:14px;font-weight:600;color:var(--ink)}.present-bar.svelte-w0iqgw button:where(.svelte-w0iqgw):hover{background:var(--bg-hover)}.counter.svelte-w0iqgw{min-width:52px;text-align:center;font-family:ui-monospace,SFMono-Regular,monospace;font-size:12px;color:var(--fg-strong)}.rule.svelte-w0iqgw{width:1px;height:18px;background:var(--line)}.exit.svelte-w0iqgw{color:var(--danger, #e03131)}.path-panel.svelte-p9f1tl{position:absolute;top:64px;right:12px;z-index:60;width:248px;max-height:calc(100% - 140px);display:flex;flex-direction:column;gap:8px;padding:10px;overflow:auto;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow-md);border-radius:var(--radius);color:var(--ink)}header.svelte-p9f1tl{display:flex;align-items:center;justify-content:space-between}h2.svelte-p9f1tl{margin:0;font-size:13px;font-weight:600}.hint.svelte-p9f1tl,.empty.svelte-p9f1tl{margin:0;font-size:12px;color:var(--fg-muted, #868e96)}ol.svelte-p9f1tl{display:flex;flex-direction:column;gap:2px;margin:0;padding:0;list-style:none}li.svelte-p9f1tl{display:flex;align-items:center;gap:2px;border-radius:6px;border-top:2px solid transparent}li.dragging.svelte-p9f1tl{opacity:.4}li.over.svelte-p9f1tl{border-top-color:var(--accent, #6965db)}button.svelte-p9f1tl{height:28px;border-radius:6px;color:var(--ink)}button.svelte-p9f1tl:hover:not(:disabled){background:var(--bg-hover)}button.svelte-p9f1tl:disabled{opacity:.35}.stop.svelte-p9f1tl{flex:1;min-width:0;display:flex;align-items:center;gap:8px;padding:0 6px;text-align:left;cursor:grab}.step.svelte-p9f1tl{flex:none;width:20px;height:20px;display:grid;place-items:center;border-radius:50%;background:var(--accent, #6965db);color:#fff;font-size:11px;font-weight:700}.name.svelte-p9f1tl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}.nudge.svelte-p9f1tl,.close.svelte-p9f1tl{width:24px;flex:none;font-size:14px}.present.svelte-p9f1tl{font-weight:600;background:var(--accent, #6965db);color:#fff}.present.svelte-p9f1tl:hover{background:var(--accent-strong, #5b57d1)}.follow-notice.svelte-jp7p2p{position:absolute;top:64px;left:50%;transform:translate(-50%);display:flex;align-items:center;gap:10px;padding:8px 14px;z-index:95;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow-md);border-radius:var(--radius);backdrop-filter:blur(12px);font-size:13px;color:var(--ink)}.follow-notice.svelte-jp7p2p button:where(.svelte-jp7p2p){padding:4px 10px;border-radius:6px;background:var(--accent);color:#fff;font-size:12px;font-weight:600}.follow-notice.svelte-jp7p2p button:where(.svelte-jp7p2p):hover{filter:brightness(1.08)}.strip.svelte-1i6wobf{position:absolute;display:flex;gap:3px;padding:4px;border-radius:10px;z-index:25;transform:translate(-50%,calc(-100% - 8px));pointer-events:auto}.strip.below.svelte-1i6wobf{transform:none}button.svelte-1i6wobf{width:28px;height:28px;display:grid;place-items:center;border-radius:6px;color:var(--ink);transition:background var(--transition),color var(--transition)}button.svelte-1i6wobf:hover{background:var(--bg-hover)}button[aria-pressed=true].svelte-1i6wobf{background:var(--accent-subtle);color:var(--accent)}button.svelte-1i6wobf:active{transform:scale(.92)}.modal-backdrop.svelte-1ntpgaa{position:fixed;inset:0;background:#00000073;display:grid;place-items:center;z-index:100;backdrop-filter:blur(3px)}.modal-card.svelte-1ntpgaa{background:var(--surface);border:1px solid var(--line);border-radius:.75rem;padding:1.25rem;width:min(34rem,calc(100vw - 2rem));box-shadow:0 16px 48px #0000003d}.modal-header.svelte-1ntpgaa{display:flex;align-items:center;justify-content:space-between;margin-bottom:.875rem}h3.svelte-1ntpgaa{margin:0;font-size:1rem}.close-btn.svelte-1ntpgaa{border:none;background:none;cursor:pointer;font-size:.875rem;color:var(--muted)}input.svelte-1ntpgaa{width:100%;box-sizing:border-box;padding:.5rem .625rem;border:1px solid var(--line);border-radius:.5rem;background:var(--surface);color:var(--text);font-size:.875rem}input[aria-invalid=true].svelte-1ntpgaa{border-color:#e03131}.hint.svelte-1ntpgaa,.resolved.svelte-1ntpgaa,.error-msg.svelte-1ntpgaa{margin:.625rem 0 0;font-size:.75rem;line-height:1.5;color:var(--muted)}.error-msg.svelte-1ntpgaa{color:#e03131}.resolved.svelte-1ntpgaa code:where(.svelte-1ntpgaa){overflow-wrap:anywhere}.actions.svelte-1ntpgaa{display:flex;justify-content:flex-end;gap:.5rem;margin-top:1rem}.actions.svelte-1ntpgaa button:where(.svelte-1ntpgaa){padding:.4375rem .875rem;border-radius:.5rem;border:1px solid var(--line);background:var(--surface);color:var(--text);font-size:.8125rem;cursor:pointer}.btn-primary.svelte-1ntpgaa{background:var(--accent);border-color:var(--accent);color:#fff}.btn-primary.svelte-1ntpgaa:disabled{opacity:.5;cursor:not-allowed}.draw-header.svelte-m0ny3x{position:absolute;top:12px;left:14px;right:14px;height:44px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;z-index:30}.menu-anchor.svelte-m0ny3x{position:relative;display:flex;align-items:center;flex:0 0 auto}.left-group.svelte-m0ny3x,.right-group.svelte-m0ny3x{display:flex;align-items:center;gap:8px;pointer-events:auto}.left-group.svelte-m0ny3x{min-width:0}.menu-btn.svelte-m0ny3x,.help-btn.svelte-m0ny3x{height:38px;min-width:38px;padding:0 10px;border-radius:var(--radius);border:1px solid var(--line);background:var(--surface);color:var(--ink);display:grid;place-items:center;cursor:pointer;box-shadow:var(--shadow-sm);backdrop-filter:blur(8px);transition:all var(--transition)}.menu-btn.svelte-m0ny3x:hover,.help-btn.svelte-m0ny3x:hover{background:var(--bg-hover);border-color:var(--accent)}.board-title-btn.svelte-m0ny3x{background:transparent;border:1px solid transparent;border-radius:6px;padding:3px 6px;cursor:pointer;display:flex;align-items:center;min-width:0;transition:border-color var(--transition),background var(--transition)}.board-title-btn.svelte-m0ny3x:hover{background:var(--bg);border-color:var(--line)}.board-title.svelte-m0ny3x{font-size:13px;font-weight:600;color:var(--ink);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.title-input.svelte-m0ny3x{font-size:13px;font-weight:600;max-width:180px;padding:3px 6px;height:28px}.chips.svelte-m0ny3x{display:flex;align-items:center;gap:8px;flex:0 0 auto}.chips.folded.svelte-m0ny3x{position:absolute;visibility:hidden;pointer-events:none}.save-status.svelte-m0ny3x{font-size:11px;color:var(--muted);background:var(--surface);border:1px solid var(--line);padding:3px 8px;border-radius:6px;box-shadow:var(--shadow-sm);display:flex;align-items:center;gap:6px;backdrop-filter:blur(8px);white-space:nowrap}.save-status.trouble.svelte-m0ny3x{color:var(--danger)}.folded-status.svelte-m0ny3x{padding:3px 8px}.folded-words.svelte-m0ny3x{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.dot-offline.svelte-m0ny3x{width:6px;height:6px;border-radius:50%;background:var(--danger)}.dot-quiet.svelte-m0ny3x{width:6px;height:6px;border-radius:50%;background:var(--muted)}.dot-pulse.svelte-m0ny3x{width:6px;height:6px;border-radius:50%;background:var(--accent);animation:svelte-m0ny3x-pulse 1s infinite alternate}@keyframes svelte-m0ny3x-pulse{0%{opacity:.3;transform:scale(.8)}to{opacity:1;transform:scale(1.2)}}.share-btn.svelte-m0ny3x{height:38px;display:flex;align-items:center;gap:6px;padding:0 14px;border-radius:var(--radius);border:none;background:var(--accent);color:#fff;font-size:13px;font-weight:600;cursor:pointer;box-shadow:var(--shadow-sm);transition:all var(--transition)}.share-btn.svelte-m0ny3x:hover{filter:brightness(1.08);transform:translateY(-1px);box-shadow:var(--shadow-md)}.share-btn.svelte-m0ny3x:active{transform:translateY(0)}.help-btn.svelte-m0ny3x{font-size:14px;font-weight:700;width:38px}svg.svelte-2ekyp5{width:1rem;height:1rem;display:block;flex:0 0 auto}.dropdown-menu.svelte-kt8pna{position:absolute;top:100%;left:0;margin-top:6px;min-width:232px;max-width:20rem;z-index:110}.dropdown-menu-container.svelte-kt8pna{display:flex;flex-direction:column;gap:1px;padding:2px;box-sizing:border-box;background:var(--surface);border:1px solid var(--line);border-radius:10px;box-shadow:var(--shadow-md);overflow-y:auto;max-height:calc(100dvh - 6rem)}.dropdown-menu-item.svelte-kt8pna,.dropdown-menu-item-bare.svelte-kt8pna{display:flex;align-items:center;column-gap:.625rem;padding:0 .5rem;height:2rem;font-size:.875rem;font-weight:400;font-family:inherit;color:var(--fg-strong);width:100%;box-sizing:border-box}.dropdown-menu-item.svelte-kt8pna{background:transparent;border:none;border-radius:6px;cursor:pointer;text-align:left;text-decoration:none;flex:1 0 auto}.dropdown-menu-item.svelte-kt8pna:hover,.dropdown-menu-item.svelte-kt8pna:focus-visible{background:var(--bg);outline:none}.dropdown-menu-item.svelte-kt8pna:active{box-shadow:0 0 0 1px var(--accent)}.dropdown-menu-item__text.svelte-kt8pna{flex:1 1 auto;text-overflow:ellipsis;overflow:hidden;white-space:nowrap}.dropdown-menu-item__shortcut.svelte-kt8pna{margin-inline-start:auto;opacity:.5;font-size:.75rem;white-space:nowrap}.dropdown-menu-item-bare.svelte-kt8pna{justify-content:space-between}.dropdown-menu-separator.svelte-kt8pna{height:1px;background:var(--line);margin:6px 0;flex:0 0 auto}.RadioGroup.svelte-kt8pna{display:flex;flex-direction:row;align-items:center;gap:2px;padding:3px;border-radius:10px;background:var(--surface);border:1px solid var(--line)}.RadioGroup__choice.svelte-kt8pna{display:flex;align-items:center;justify-content:center;min-width:20px;height:24px;padding:0 .375rem;border:none;border-radius:8px;background:transparent;color:var(--accent);cursor:pointer}.RadioGroup__choice.active.svelte-kt8pna{background:var(--accent);color:#fff}.RadioGroup__choice.svelte-kt8pna:not(.active):hover{background:var(--bg)}.dropdown-menu-item-custom.svelte-kt8pna{margin-top:.5rem;padding:0 .5rem .25rem}.build-stamp.svelte-kt8pna{padding:4px 12px 6px;font-size:11px;font-family:ui-monospace,monospace;color:var(--muted);user-select:text}.menu-section-label.svelte-kt8pna{font-size:.75rem;font-weight:600;color:var(--muted);margin-bottom:.375rem}.swatches.svelte-kt8pna{display:flex;gap:6px}.swatch.svelte-kt8pna{width:1.35rem;height:1.35rem;padding:0;border-radius:5px;border:1px solid var(--line);background:var(--swatch-color);cursor:pointer}.swatch.active.svelte-kt8pna{box-shadow:0 0 0 2px var(--accent)}.switch.svelte-kt8pna{position:relative;width:32px;height:18px;padding:0;border:1px solid var(--line);border-radius:999px;background:var(--bg);cursor:pointer;flex:0 0 auto;transition:background var(--transition, .12s)}.switch.on.svelte-kt8pna{background:var(--accent);border-color:var(--accent)}.knob.svelte-kt8pna{position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:var(--surface);transition:transform var(--transition, .12s)}.switch.on.svelte-kt8pna .knob:where(.svelte-kt8pna){transform:translate(14px)}.RadioGroup__choice.text.svelte-kt8pna{font-size:.75rem;font-weight:600;font-family:inherit}.bar.svelte-581t0h{position:absolute;top:var(--chrome-toolbar-top, 14px);left:50%;transform:translate(-50%);display:flex;align-items:center;gap:3px;padding:5px;border-radius:12px;z-index:20;box-shadow:var(--shadow-md);transition:box-shadow var(--transition)}button.svelte-581t0h{position:relative;width:36px;height:36px;display:grid;place-items:center;border-radius:8px;color:var(--ink);transition:background var(--transition),color var(--transition),transform .1s ease}button.svelte-581t0h:active{transform:scale(.92)}button.svelte-581t0h:hover:not(.active){background:var(--bg-hover)}button.active.svelte-581t0h{color:var(--accent);background:var(--accent-subtle);font-weight:600}.hotkey-badge.svelte-581t0h{position:absolute;right:3px;bottom:2px;font-size:9px;font-weight:700;opacity:.55;pointer-events:none;line-height:1;font-family:ui-monospace,SFMono-Regular,monospace}button.active.svelte-581t0h .hotkey-badge:where(.svelte-581t0h){opacity:.9;color:var(--accent)}.rule.svelte-581t0h{width:1px;height:22px;margin:0 3px;background:var(--line)}.more.svelte-581t0h{position:relative;display:flex}.caret.svelte-581t0h{position:absolute;right:3px;bottom:3px;width:0;height:0;border-left:4px solid transparent;border-top:4px solid currentColor;opacity:.5}.trigger.active.svelte-581t0h .caret:where(.svelte-581t0h){opacity:.9}.menu.svelte-581t0h{position:absolute;top:calc(100% + 8px);right:0;min-width:232px;padding:4px;border-radius:10px;box-shadow:var(--shadow-md);display:flex;flex-direction:column;gap:1px;z-index:30}.menu-item.svelte-581t0h{width:100%;height:2rem;display:flex;align-items:center;gap:.625rem;padding:0 .5rem;border-radius:6px;font-size:.875rem;color:var(--ink);text-align:left}.menu-item.svelte-581t0h:hover,.menu-item.svelte-581t0h:focus-visible{background:var(--bg-hover)}.menu-item.on.svelte-581t0h{color:var(--accent);background:var(--accent-subtle)}.name.svelte-581t0h{flex:1 1 auto}kbd.svelte-581t0h{font-family:ui-monospace,SFMono-Regular,monospace;font-size:.6875rem;opacity:.55;pointer-events:none}.github.svelte-pye6zx{position:absolute;right:22px;bottom:64px;z-index:5;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;color:var(--muted, #868e96);opacity:.55;transition:opacity .15s ease,background-color .15s ease}.github.svelte-pye6zx:hover,.github.svelte-pye6zx:focus-visible{opacity:1;color:var(--ink, #1e1e1e);background:var(--bg-hover, rgb(0 0 0 / 6%))}.github.svelte-pye6zx:focus-visible{outline:2px solid var(--accent);outline-offset:2px}@media(prefers-reduced-motion:reduce){.github.svelte-pye6zx{transition:none}}.welcome.svelte-b6bgm0{position:absolute;inset:0;z-index:1;pointer-events:none;font-family:Excalifont,Comic Sans MS,cursive;color:#b8b8b8;user-select:none}.dark .welcome.svelte-b6bgm0{color:#7a7a7a}.hint.svelte-b6bgm0{position:absolute;display:flex;gap:.5rem;font-size:1rem;line-height:1.3}.hint--menu.svelte-b6bgm0{top:60px;left:26px;align-items:flex-end;width:320px}.hint--toolbar.svelte-b6bgm0{top:74px;left:50%;transform:translate(-50%);align-items:baseline}.hint--toolbar.svelte-b6bgm0 span:where(.svelte-b6bgm0){width:120px;position:relative;top:-.5rem;text-align:right}.hint--help.svelte-b6bgm0{top:60px;right:14px;align-items:flex-end}.hint--help.svelte-b6bgm0 svg:where(.svelte-b6bgm0){transform:scaleX(-1)}.center.svelte-b6bgm0{position:absolute;inset:1rem;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.25rem;text-align:center}.wordmark.svelte-b6bgm0{margin:0;font-size:2.25rem}.tips.svelte-b6bgm0{margin:0;padding:0;list-style:none;font-size:1.125rem;line-height:1.7}@media(max-height:780px){.hint.svelte-b6bgm0{display:none}}@media(max-width:1024px){.hint--menu.svelte-b6bgm0,.hint--help.svelte-b6bgm0{display:none}}.mobile-bar-row.svelte-1copy3z{display:flex;align-items:center;justify-content:center;gap:4px;max-width:100%;padding:4px;border-radius:12px;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow-md);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}.tool.svelte-1copy3z{width:36px;height:36px;display:grid;place-items:center;border-radius:8px;color:var(--ink);flex:0 0 auto}.tool.active.svelte-1copy3z{color:var(--accent);background:var(--accent-subtle)}.pop.svelte-1copy3z{position:relative;display:flex}.menu.svelte-1copy3z{position:absolute;bottom:calc(100% + 8px);left:50%;transform:translate(-50%);min-width:9.5rem;max-width:min(15rem,calc(100vw - 1.5rem));max-height:min(60vh,22rem);overflow-y:auto;padding:4px;border-radius:10px;z-index:40;display:flex;flex-direction:column;gap:1px}.pop.svelte-1copy3z:last-child .menu:where(.svelte-1copy3z){left:auto;right:0;transform:none}.menu-item.svelte-1copy3z{width:100%;min-height:2rem;display:flex;align-items:center;gap:.625rem;padding:0 .5rem;border-radius:6px;font-size:.875rem;color:var(--ink);text-align:left}.menu-item.on.svelte-1copy3z{color:var(--accent);background:var(--accent-subtle)}.name.svelte-1copy3z{flex:1 1 auto}.row.svelte-17mw19x{display:grid;gap:6px;margin-bottom:12px}span.svelte-17mw19x{font-size:11px;font-weight:600;color:var(--muted)}.swatches.svelte-vo5ba4{display:flex;align-items:center;gap:8px;flex-wrap:nowrap}.swatches.compact.svelte-vo5ba4{gap:0}.picks.svelte-vo5ba4{display:flex;align-items:center;justify-content:space-between;flex:1 1 auto;gap:4px}.dot.svelte-vo5ba4{width:1.375rem;height:1.375rem;flex:0 0 auto;padding:0;border-radius:4px;border:1px solid var(--line);cursor:pointer}.dot.on.svelte-vo5ba4{box-shadow:0 0 0 1px var(--surface),0 0 0 3px var(--accent)}.transparent.svelte-vo5ba4{background:repeating-conic-gradient(silver 0% 25%,#fff 0% 50%) 50% / 8px 8px}.mixed.svelte-vo5ba4{background:linear-gradient(to top right,var(--surface) calc(50% - 1px),var(--muted) calc(50% - 1px),var(--muted) calc(50% + 1px),var(--surface) calc(50% + 1px))}.divider.svelte-vo5ba4{width:1px;height:1rem;flex:0 0 auto;background:var(--line)}.picker.svelte-vo5ba4{position:fixed;inset:auto;margin:0;color:inherit;overflow:visible;width:13.5rem;padding:12px;border-radius:10px;box-shadow:var(--shadow-md);outline:none}.heading.svelte-vo5ba4{margin:10px 0 6px;font-size:11px;font-weight:600;color:var(--muted)}.heading.svelte-vo5ba4:first-child{margin-top:0}.grid.svelte-vo5ba4{display:grid;grid-template-columns:repeat(5,1.875rem);justify-content:space-between;row-gap:6px}.cell.svelte-vo5ba4{position:relative;width:1.875rem;height:1.875rem;padding:0;border-radius:6px;border:1px solid var(--line);cursor:pointer}.cell.active.svelte-vo5ba4{box-shadow:0 0 0 1px var(--surface),0 0 0 3px var(--accent)}.hotkey.svelte-vo5ba4{position:absolute;right:2px;bottom:1px;font-size:9px;line-height:1;color:#1e1e1e;opacity:.6}.none.svelte-vo5ba4{font-size:11px;color:var(--muted)}.hex.svelte-vo5ba4{display:flex;align-items:center;gap:6px;height:30px;padding:0 8px;border:1px solid var(--line);border-radius:6px;background:var(--surface)}.hex.error.svelte-vo5ba4{border-color:#e03131}.hex.svelte-vo5ba4 span:where(.svelte-vo5ba4){color:var(--muted)}.hex.svelte-vo5ba4 input:where(.svelte-vo5ba4){flex:1;min-width:0;border:0;padding:0;background:transparent;color:var(--fg-strong);font:inherit;outline:none}.dropper.svelte-vo5ba4{display:grid;place-items:center;width:24px;height:24px;padding:0;border:0;border-radius:4px;background:transparent;color:var(--fg-strong);cursor:pointer}.dropper.svelte-vo5ba4:hover{background:var(--bg)}.message.svelte-vo5ba4{margin-top:4px;font-size:11px;color:#e03131}.fonts.svelte-mrzf0o{display:flex;align-items:center;gap:8px}.picks.svelte-mrzf0o{display:flex;flex:1 1 auto;gap:4px}.picks.svelte-mrzf0o button:where(.svelte-mrzf0o),.trigger.svelte-mrzf0o{flex:1;height:30px;display:grid;place-items:center;padding:0;border-radius:6px;border:1px solid var(--line);background:var(--surface);color:var(--ink);cursor:pointer}.trigger.svelte-mrzf0o{flex:0 0 30px}.fonts.compact.svelte-mrzf0o .trigger:where(.svelte-mrzf0o){flex:0 0 32px;width:32px;height:32px}.picks.svelte-mrzf0o button.on:where(.svelte-mrzf0o),.trigger.on.svelte-mrzf0o{color:var(--accent);background:var(--accent-subtle)}.divider.svelte-mrzf0o{width:1px;height:1rem;flex:0 0 auto;background:var(--line)}.picker.svelte-mrzf0o{position:fixed;inset:auto;margin:0;color:inherit;overflow:visible;width:15rem;padding:8px;border-radius:10px;box-shadow:var(--shadow-md);outline:none}.search.svelte-mrzf0o{width:100%;box-sizing:border-box;height:30px;padding:0 8px;margin-bottom:6px;border:1px solid var(--line);border-radius:6px;background:var(--surface);color:var(--fg-strong);font:inherit;outline:none}.list.svelte-mrzf0o{max-height:16rem;overflow-y:auto}.heading.svelte-mrzf0o{margin:6px 4px 4px;font-size:11px;font-weight:600;color:var(--muted)}.item.svelte-mrzf0o{display:flex;align-items:center;gap:8px;width:100%;height:32px;padding:0 8px;border:0;border-radius:6px;background:transparent;color:var(--fg-strong);text-align:left;cursor:pointer}.item[data-hovered=true].svelte-mrzf0o{background:var(--bg)}.item.chosen.svelte-mrzf0o{color:var(--accent);background:var(--accent-subtle)}.name.svelte-mrzf0o{flex:1;font-size:14px}.badge.svelte-mrzf0o{padding:1px 6px;border-radius:8px;font-size:10px;color:var(--muted);background:var(--bg)}.none.svelte-mrzf0o{padding:8px;font-size:12px;color:var(--muted)}.seg.svelte-z07owh{display:flex;gap:4px}button.svelte-z07owh{flex:1;height:30px;border-radius:6px;font-size:12px;border:1px solid var(--line);background:var(--surface)}button.on.svelte-z07owh{color:var(--accent);background:var(--accent-subtle)}.choice.svelte-1ncc7rn{display:flex;gap:4px}button.svelte-1ncc7rn{flex:1;height:30px;display:grid;place-items:center;border-radius:6px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}button.on.svelte-1ncc7rn{color:var(--accent);background:var(--accent-subtle)}.icons.svelte-p241vi{display:flex;gap:4px}button.svelte-p241vi{flex:1;height:30px;display:grid;place-items:center;border-radius:6px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}.arrowheads.svelte-16slo78{display:grid;gap:4px}.heads.svelte-16slo78{display:flex;gap:2px;padding:2px;background:var(--bg);border-radius:8px}.heads.svelte-16slo78 button:where(.svelte-16slo78){flex:1 1 22px;min-width:22px;height:26px;border-radius:6px;background:transparent;color:var(--fg-strong);font-size:13px;line-height:1}.heads.svelte-16slo78 button.on:where(.svelte-16slo78){background:var(--accent);color:#fff}.flip.svelte-16slo78{display:inline-block;transform:scaleX(-1)}.font-size.svelte-16slo78{display:grid;gap:4px}.font-size.svelte-16slo78 input:where(.svelte-16slo78){height:28px;padding:0 8px;border:1px solid var(--line);border-radius:6px;background:var(--surface);color:var(--fg-strong);font:inherit;font-size:12px}input[type=range].svelte-16slo78{width:100%;accent-color:var(--accent)}.mobile-strip-row.svelte-usmj63{display:flex;align-items:center;justify-content:safe center;gap:6px;max-width:100%;padding:4px;border-radius:12px;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow-md);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);overflow-x:auto;scrollbar-width:none}.slot.svelte-usmj63{display:flex;flex:0 0 auto}.tool.svelte-usmj63{width:32px;height:32px;display:grid;place-items:center;border-radius:8px;color:var(--ink)}.tool.on.svelte-usmj63{color:var(--accent);background:var(--accent-subtle)}.gap.svelte-usmj63{width:1px;height:20px;background:var(--line);flex:0 0 auto}.sheet.svelte-usmj63{position:absolute;bottom:calc(100% + 8px);left:50%;transform:translate(-50%);width:min(20rem,calc(100vw - 1.5rem));max-height:min(55vh,24rem);overflow-y:auto;padding:12px;border-radius:12px;z-index:40}.sheet.svelte-usmj63 .row:last-child{margin-bottom:0}.sheet-action.svelte-usmj63{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 10px;border:1px solid var(--line);border-radius:6px;background:var(--surface);color:var(--ink);font-size:12px}.panel.svelte-7vx1xp{position:absolute;top:var(--chrome-panel-top, 66px);left:14px;width:fit-content;padding:8px;border-radius:12px;max-height:calc(100% - 120px);overflow-y:auto;z-index:15;box-shadow:var(--shadow-md)}.column.svelte-7vx1xp{display:flex;flex-direction:column;align-items:center;gap:8px}.item.svelte-7vx1xp{display:flex;justify-content:center;align-items:center;min-height:32px}.tool.svelte-7vx1xp{width:32px;height:32px;display:grid;place-items:center;border-radius:8px;color:var(--ink)}.tool.svelte-7vx1xp:hover{background:var(--bg-hover)}.tool.on.svelte-7vx1xp{color:var(--accent);background:var(--accent-subtle)}.popover.svelte-7vx1xp{position:fixed;inset:auto;margin:0;color:inherit;overflow:visible;width:13rem;max-width:calc(100vw - 90px);max-height:calc(100dvh - 120px);overflow-y:auto;padding:12px;border-radius:10px;box-shadow:var(--shadow-md);outline:none;z-index:40}.panel.svelte-iipx5j{position:absolute;top:var(--chrome-panel-top, 66px);left:14px;width:216px;padding:14px;border-radius:12px;max-height:calc(100% - 120px);overflow-y:auto;z-index:15;box-shadow:var(--shadow-md);transition:opacity .15s ease}.title.svelte-iipx5j{font-size:12px;font-weight:700;margin-bottom:14px;color:var(--fg-strong)}input[type=range].svelte-iipx5j{width:100%;accent-color:var(--accent)}.arrowheads.svelte-iipx5j,.font-size.svelte-iipx5j{display:grid;gap:4px}.font-size.svelte-iipx5j input:where(.svelte-iipx5j){height:28px;padding:0 8px;border:1px solid var(--line);border-radius:6px;background:var(--surface);color:var(--fg-strong);font:inherit;font-size:12px}.heads.svelte-iipx5j{display:flex;flex-wrap:wrap;gap:2px;padding:2px;background:var(--bg);border-radius:8px}.heads.svelte-iipx5j button:where(.svelte-iipx5j){flex:1 1 22px;min-width:22px;height:26px;padding:0;border:none;border-radius:6px;background:transparent;color:var(--fg-strong);font-size:13px;line-height:1;cursor:pointer}.heads.svelte-iipx5j button:where(.svelte-iipx5j):hover{background:var(--surface)}.heads.svelte-iipx5j button.on:where(.svelte-iipx5j){background:var(--accent);color:#fff}.polygon-toggle.svelte-iipx5j{width:30px;height:30px;display:grid;place-items:center;border-radius:6px;border:1px solid var(--line);background:var(--surface);color:var(--ink);cursor:pointer}.polygon-toggle.on.svelte-iipx5j{color:var(--accent);background:var(--accent-subtle)}.flip.svelte-iipx5j{display:inline-block;transform:scaleX(-1)}.preset-row.svelte-iipx5j{display:flex;flex-wrap:wrap;gap:4px}.preset-chip.svelte-iipx5j{display:flex;align-items:center;height:26px;padding:0 8px;border-radius:13px;border:1px solid var(--line);background:var(--surface);color:var(--fg-strong);font-size:11px;font-family:inherit;cursor:pointer;max-width:120px}.preset-chip.svelte-iipx5j:hover{background:var(--bg)}.preset-chip.svelte-iipx5j>button:where(.svelte-iipx5j){background:none;border:none;color:inherit;font:inherit;padding:0;cursor:pointer;text-overflow:ellipsis;overflow:hidden;white-space:nowrap;max-width:70px}.preset-chip--user.svelte-iipx5j{padding-inline-end:2px;gap:2px}.preset-chip__action.svelte-iipx5j{color:var(--muted);font-size:10px;line-height:1;padding:2px 3px;border-radius:8px}.preset-chip__action.svelte-iipx5j:hover{background:var(--bg);color:var(--fg-strong)}.preset-chip--add.svelte-iipx5j{font-weight:700;color:var(--accent);justify-content:center;width:26px;padding:0}.preset-rename.svelte-iipx5j{height:26px;width:90px;padding:0 6px;border-radius:13px;border:1px solid var(--accent);font-size:11px;font-family:inherit;color:var(--ink);background:var(--surface)}.bar.svelte-xka6y8{position:absolute;bottom:14px;left:14px;display:flex;align-items:center;gap:3px;padding:4px 6px;border-radius:var(--radius);z-index:20;box-shadow:var(--shadow-sm);backdrop-filter:blur(8px)}.zoom-actions.svelte-xka6y8{display:contents}button.svelte-xka6y8{height:30px;min-width:30px;display:grid;place-items:center;padding:0 4px;border-radius:6px;font-size:12px;font-weight:600;color:var(--ink);transition:background var(--transition),transform .1s ease}button.svelte-xka6y8:hover{background:var(--bg-hover)}button.svelte-xka6y8:active{transform:scale(.94)}.pct.svelte-xka6y8{min-width:44px;color:var(--fg-strong);font-family:ui-monospace,SFMono-Regular,monospace;font-size:11px}.rule.svelte-xka6y8{width:1px;height:18px;margin:0 3px;background:var(--line)}.back.svelte-xka6y8{display:flex;gap:4px;padding:0 8px;color:var(--accent);font-weight:700}textarea.svelte-1do0wcm{position:absolute;display:inline-block;min-height:1em;backface-visibility:hidden;margin:0;padding:0;border:0;outline:0;resize:none;background:transparent;overflow:hidden;z-index:12;word-break:normal;white-space:pre;overflow-wrap:break-word;box-sizing:content-box}textarea.wrap.svelte-1do0wcm{white-space:pre-wrap;word-break:break-word}textarea.boxed.svelte-1do0wcm{outline-style:dashed;outline-color:color-mix(in srgb,var(--accent) 50%,transparent)}input.svelte-q6jil4{position:absolute;margin:0;padding:0 2px;border:0;outline:2px solid var(--accent);background:var(--surface);border-radius:2px;font-family:inherit;line-height:1;z-index:12}@font-face{font-family:Virgil;src:url(/fonts/Virgil/Virgil-Regular.woff2) format(\"woff2\");font-display:swap}@font-face{font-family:Excalifont;src:url(/fonts/Excalifont/Excalifont-Regular-be310b9bcd4f1a43f571c46df7809174.woff2) format(\"woff2\");font-display:swap;unicode-range:U+100-130,U+132-137,U+139-149,U+14c-151,U+154-17e,U+192,U+1fc-1ff,U+218-21b,U+237,U+1e80-1e85,U+1ef2-1ef3,U+2113}@font-face{font-family:Excalifont;src:url(/fonts/Excalifont/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2) format(\"woff2\");font-display:swap;unicode-range:U+20-7e,U+a0-a3,U+a5-a6,U+a8-ab,U+ad-b1,U+b4,U+b6-b8,U+ba-ff,U+131,U+152-153,U+2bc,U+2c6,U+2da,U+2dc,U+304,U+308,U+2013-2014,U+2018-201a,U+201c-201e,U+2020,U+2022,U+2024-2026,U+2030,U+2039-203a,U+20ac,U+2122,U+2212}@font-face{font-family:Cascadia;src:url(/fonts/Cascadia/CascadiaCode-Regular.woff2) format(\"woff2\");font-display:swap}@font-face{font-family:Nunito;src:url(/fonts/Nunito/Nunito-Regular-XRXI3I6Li01BKofiOc5wtlZ2di8HDIkhdTo3j6zbXWjgevT5.woff2) format(\"woff2\");font-weight:500;font-display:swap;unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}@font-face{font-family:Nunito;src:url(/fonts/Nunito/Nunito-Regular-XRXI3I6Li01BKofiOc5wtlZ2di8HDIkhdTQ3j6zbXWjgeg.woff2) format(\"woff2\");font-weight:500;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:Lilita One;src:url(/fonts/Lilita/Lilita-Regular-i7dPIFZ9Zz-WBtRtedDbYE98RXi4EwSsbg.woff2) format(\"woff2\");font-display:swap;unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}@font-face{font-family:Lilita One;src:url(/fonts/Lilita/Lilita-Regular-i7dPIFZ9Zz-WBtRtedDbYEF8RXi4EwQ.woff2) format(\"woff2\");font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:Comic Shanns;src:url(/fonts/ComicShanns/ComicShanns-Regular-279a7b317d12eb88de06167bd672b4b4.woff2) format(\"woff2\");font-display:swap;unicode-range:U+20-7e,U+a1-a6,U+a8,U+ab-ac,U+af-b1,U+b4,U+b8,U+bb-bc,U+bf-cf,U+d1-d7,U+d9-de,U+e0-ef,U+f1-f7,U+f9-ff,U+131,U+152-153,U+2c6,U+2da,U+2dc,U+2013-2014,U+2018-201a,U+201c-201d,U+2020-2022,U+2026,U+2039-203a,U+2044,U+20ac,U+2191,U+2193,U+2212}@font-face{font-family:Comic Shanns;src:url(/fonts/ComicShanns/ComicShanns-Regular-fcb0fc02dcbee4c9846b3e2508668039.woff2) format(\"woff2\");font-display:swap;unicode-range:U+100-10f,U+112-125,U+128-130,U+134-137,U+139-13c,U+141-148,U+14c-151,U+154-161,U+164-165,U+168-17f,U+1bf,U+1f7,U+218-21b,U+237,U+1e80-1e85,U+1ef2-1ef3,U+a75b}.modal-backdrop.svelte-1mfmrr5{position:fixed;inset:0;background:#00000073;display:grid;place-items:center;z-index:100;backdrop-filter:blur(4px)}.modal-card.svelte-1mfmrr5{background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:16px;padding:24px;width:480px;max-width:92vw;box-shadow:var(--shadow-lg)}.modal-card.svelte-1mfmrr5:focus{outline:none}.modal-header.svelte-1mfmrr5{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px}.modal-header.svelte-1mfmrr5 h3:where(.svelte-1mfmrr5){margin:0;font-size:18px;font-weight:700;color:var(--fg-strong)}.close-btn.svelte-1mfmrr5{border:none;background:transparent;font-size:16px;cursor:pointer;color:var(--muted);padding:6px 10px;border-radius:6px;transition:background var(--transition)}.close-btn.svelte-1mfmrr5:hover{background:var(--bg-hover)}.options-section.svelte-1mfmrr5{background:var(--bg);border-radius:10px;padding:14px;margin-bottom:20px;display:flex;flex-direction:column;gap:12px}.option-row.svelte-1mfmrr5{display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:500}.scale-chips.svelte-1mfmrr5{display:flex;gap:6px}.scale-chip.svelte-1mfmrr5{padding:4px 12px;border-radius:6px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font-size:12px;font-weight:600;cursor:pointer;transition:all var(--transition)}.scale-chip.active.svelte-1mfmrr5{background:var(--accent);color:#fff;border-color:var(--accent)}.actions-grid.svelte-1mfmrr5{display:grid;grid-template-columns:1fr;gap:10px}.action-card.svelte-1mfmrr5{display:flex;align-items:center;gap:14px;padding:12px 16px;border-radius:12px;border:1px solid var(--line);background:var(--surface);cursor:pointer;text-align:left;transition:all var(--transition)}.action-card.svelte-1mfmrr5:hover{border-color:var(--accent);transform:translateY(-1px);box-shadow:var(--shadow-sm);background:var(--bg)}.card-icon.svelte-1mfmrr5{width:44px;height:44px;border-radius:10px;background:var(--accent-subtle);color:var(--accent);display:grid;place-items:center;font-size:12px;font-weight:800;flex-shrink:0}.card-icon.svg-badge.svelte-1mfmrr5{background:#2f9e4424;color:#2f9e44}.card-icon.json-badge.svelte-1mfmrr5{background:#f08c0024;color:#f08c00}.card-text.svelte-1mfmrr5{display:flex;flex-direction:column}.card-text.svelte-1mfmrr5 strong:where(.svelte-1mfmrr5){font-size:14px;color:var(--fg-strong)}.card-text.svelte-1mfmrr5 span:where(.svelte-1mfmrr5){font-size:12px;color:var(--muted);margin-top:2px}.action-card.primary.svelte-1mfmrr5{border-color:var(--accent)}.modal-backdrop.svelte-13194n8{position:fixed;inset:0;background:#00000073;display:grid;place-items:center;z-index:100;backdrop-filter:blur(3px)}.modal-card.svelte-13194n8{background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:14px;padding:24px;width:960px;max-width:94vw;box-shadow:var(--shadow-lg)}.modal-header.svelte-13194n8{display:flex;justify-content:space-between;align-items:center}.modal-header.svelte-13194n8 h3:where(.svelte-13194n8){margin:0;font-size:18px;font-weight:700}.close-btn.svelte-13194n8{border:none;background:transparent;font-size:16px;cursor:pointer;color:var(--muted);padding:4px 8px;border-radius:6px}.description.svelte-13194n8{margin:8px 0 16px;font-size:13px;color:var(--muted)}.panels.svelte-13194n8{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}.panel.svelte-13194n8{display:flex;flex-direction:column;gap:6px;min-width:0}.panel-title.svelte-13194n8{font-size:12px;font-weight:600;color:var(--muted)}textarea.svelte-13194n8,.preview.svelte-13194n8{height:360px;box-sizing:border-box;border-radius:8px;border:1px solid var(--line);background:var(--bg)}textarea.svelte-13194n8{width:100%;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;padding:10px 12px;color:var(--ink);resize:none}.preview.svelte-13194n8{position:relative;overflow:hidden}.preview.svelte-13194n8 canvas{pointer-events:none}.preview.failed.svelte-13194n8 canvas{opacity:.25}.error.svelte-13194n8{position:absolute;inset:auto 0 0;margin:0;padding:10px 12px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;white-space:pre-wrap;color:var(--danger);background:var(--surface);border-top:1px solid var(--line);max-height:50%;overflow:auto}.actions.svelte-13194n8{display:flex;justify-content:flex-end;align-items:center;gap:12px;margin-top:16px}.hint.svelte-13194n8{font-size:12px;color:var(--muted)}.btn-primary.svelte-13194n8{padding:8px 16px;background:var(--accent);color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer}.btn-primary.svelte-13194n8:disabled{opacity:.5;cursor:default}.modal-backdrop.svelte-1pio9t0{position:fixed;inset:0;background:#00000073;display:grid;place-items:center;z-index:100;backdrop-filter:blur(3px)}.modal-card.svelte-1pio9t0{background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:14px;padding:24px;width:480px;max-width:92vw;box-shadow:var(--shadow-lg)}.modal-card.svelte-1pio9t0:focus{outline:none}.modal-header.svelte-1pio9t0{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px}.modal-header.svelte-1pio9t0 h3:where(.svelte-1pio9t0){margin:0;font-size:18px;font-weight:700}.close-btn.svelte-1pio9t0{border:none;background:transparent;font-size:16px;cursor:pointer;color:var(--muted);padding:4px 8px;border-radius:6px}.hint.svelte-1pio9t0{margin:0 0 14px;font-size:12px;color:var(--muted)}.template-list.svelte-1pio9t0{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none;max-height:60vh;overflow-y:auto}.template-row.svelte-1pio9t0{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);text-align:left;cursor:pointer}.template-row.svelte-1pio9t0:hover:not(:disabled),.template-row.svelte-1pio9t0:focus-visible{border-color:var(--accent);outline:none}.template-row.svelte-1pio9t0:disabled{cursor:default;opacity:.6}.template-preview.svelte-1pio9t0{flex:0 0 auto;display:block;width:96px;aspect-ratio:8 / 5;border-radius:8px;background:#fff;border:1px solid var(--line);overflow:hidden}.template-preview.svelte-1pio9t0 img:where(.svelte-1pio9t0){width:100%;height:100%;object-fit:cover;display:block}.template-text.svelte-1pio9t0{flex:1 1 auto;display:flex;flex-direction:column;gap:2px;min-width:0}.template-name.svelte-1pio9t0{font-size:13px;font-weight:600}.template-description.svelte-1pio9t0{font-size:12px;color:var(--muted);text-overflow:ellipsis;overflow:hidden;white-space:nowrap}.template-status.svelte-1pio9t0{flex:0 0 auto;font-size:12px;color:var(--muted)}.error-msg.svelte-1pio9t0{color:var(--danger);font-size:12px;margin:10px 0 0}.actions.svelte-1pio9t0{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}.btn-cancel.svelte-1pio9t0{padding:8px 16px;border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:8px;font-size:13px;cursor:pointer}.cursor-glyph.svelte-2l0luy{flex:none;overflow:visible}.fields.svelte-hj32iy{display:flex;flex-direction:column;gap:14px;text-align:left;container-type:inline-size}.field.svelte-hj32iy{display:flex;flex-direction:column;gap:6px;min-width:0}.legend.svelte-hj32iy{font-size:11px;font-weight:600;letter-spacing:.02em;color:var(--muted)}input.svelte-hj32iy{width:100%;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:inherit;font-size:14px}input.svelte-hj32iy::placeholder{color:var(--muted)}input.svelte-hj32iy:focus-visible{outline:2px solid var(--accent);outline-offset:1px;background:var(--surface)}button.svelte-hj32iy:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.swatches.svelte-hj32iy{display:grid;grid-template-columns:repeat(12,22px);justify-content:space-between;gap:8px 0}@container (max-width: 325px){.swatches.svelte-hj32iy{grid-template-columns:repeat(6,22px)}}.swatch.svelte-hj32iy{width:22px;height:22px;padding:0;border:none;border-radius:50%;background:var(--swatch);transition:transform var(--transition)}.swatch.svelte-hj32iy:hover:not(.selected){transform:scale(1.12)}.swatch.selected.svelte-hj32iy{box-shadow:0 0 0 2px var(--surface),0 0 0 4px var(--swatch)}.shapes.svelte-hj32iy{display:grid;grid-template-columns:repeat(8,1fr);gap:2px;padding:2px;border-radius:9px;background:var(--bg)}.shape.svelte-hj32iy{display:grid;place-items:center;height:36px;padding:0;border:none;border-radius:7px;background:transparent}.shape.svelte-hj32iy:hover:not(.selected){background:var(--bg-hover)}.shape.selected.svelte-hj32iy{background:var(--surface);box-shadow:var(--shadow-sm),inset 0 0 0 1.5px var(--accent)}@media(prefers-reduced-motion:reduce){.swatch.svelte-hj32iy{transition:none}}.peer-item.svelte-oxusin{display:flex;align-items:center;gap:10px;font-size:13px;padding:4px 6px;border-radius:8px}.avatar.svelte-oxusin{width:26px;height:26px;border-radius:50%;color:#fff;font-size:11px;font-weight:700;display:grid;place-items:center;flex-shrink:0}.name.svelte-oxusin{color:var(--ink);font-weight:500;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.you.svelte-oxusin{color:var(--muted);font-weight:400}.text-btn.svelte-oxusin{border:none;background:none;padding:0;color:var(--accent);font:inherit;font-weight:600;cursor:pointer;text-decoration:underline}.peer-item.svelte-oxusin .edit:where(.svelte-oxusin){margin-left:auto;flex:none;font-size:12px}.me-edit.svelte-oxusin{display:flex;flex-direction:column;gap:12px;margin:2px 0 6px;padding:14px;border:1px solid var(--line);border-radius:12px;background:var(--surface)}.ask.svelte-oxusin{margin:0;font-size:12px;color:var(--muted)}.me-actions.svelte-oxusin{display:flex;justify-content:flex-end;align-items:center;gap:12px}.me-actions.svelte-oxusin .text-btn:where(.svelte-oxusin){font-size:12px}.save-btn.svelte-oxusin{padding:6px 14px;border:none;border-radius:8px;background:var(--accent);color:#fff;font-size:12px;font-weight:600;cursor:pointer}.modal-backdrop.svelte-1yy77wg{position:fixed;inset:0;background:#00000073;display:grid;place-items:center;z-index:100;backdrop-filter:blur(4px)}.modal-card.svelte-1yy77wg{background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:16px;padding:24px;width:460px;max-width:90vw;max-height:calc(100dvh - 32px);overflow-y:auto;box-shadow:var(--shadow-lg)}.modal-card.svelte-1yy77wg:focus{outline:none}.modal-header.svelte-1yy77wg{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}.title-with-status.svelte-1yy77wg{display:flex;align-items:center;gap:10px}.modal-header.svelte-1yy77wg h3:where(.svelte-1yy77wg){margin:0;font-size:18px;font-weight:700;color:var(--fg-strong)}.live-pill.svelte-1yy77wg{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:700;color:#2f9e44;background:#2f9e441f;padding:2px 8px;border-radius:999px}.live-pill--connecting.svelte-1yy77wg{color:#f08c00;background:#f08c001f}.live-pill--connecting.svelte-1yy77wg .pulse-dot:where(.svelte-1yy77wg){background:#f08c00}.live-pill--offline.svelte-1yy77wg{color:var(--muted);background:#8080801f}.live-pill--offline.svelte-1yy77wg .pulse-dot:where(.svelte-1yy77wg){background:var(--muted);animation:none}.pulse-dot.svelte-1yy77wg{width:6px;height:6px;border-radius:50%;background:#2f9e44;animation:svelte-1yy77wg-pulse 1.2s infinite alternate}@keyframes svelte-1yy77wg-pulse{0%{opacity:.4}to{opacity:1}}.close-btn.svelte-1yy77wg{border:none;background:transparent;font-size:16px;cursor:pointer;color:var(--muted);padding:6px 10px;border-radius:6px;transition:background var(--transition)}.close-btn.svelte-1yy77wg:hover{background:var(--bg-hover)}.link-row.svelte-1yy77wg{margin-bottom:14px}.link-label.svelte-1yy77wg{display:flex;flex-direction:column;gap:2px;margin-bottom:6px}.link-title.svelte-1yy77wg{font-size:13px;font-weight:600;color:var(--fg-strong)}.link-hint.svelte-1yy77wg{font-size:12px;color:var(--muted)}.copy-failed.svelte-1yy77wg{margin:6px 0 0;font-size:12px;color:#e03131}.link-box.svelte-1yy77wg{display:flex;gap:8px}.link-box.svelte-1yy77wg input:where(.svelte-1yy77wg){flex:1;padding:8px 12px;border-radius:var(--radius);border:1px solid var(--line);background:var(--bg);color:var(--ink);font-size:13px}.copy-btn.svelte-1yy77wg{padding:8px 16px;background:var(--accent);color:#fff;border:none;border-radius:var(--radius);font-weight:600;font-size:13px;cursor:pointer;white-space:nowrap;transition:all var(--transition)}.copy-btn.svelte-1yy77wg:hover{filter:brightness(1.08)}.peers-header.svelte-1yy77wg{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.peers-section.svelte-1yy77wg h4:where(.svelte-1yy77wg){margin:0;font-size:13px;font-weight:600;color:var(--muted)}.count-badge.svelte-1yy77wg{font-size:11px;color:var(--muted)}.peers-list.svelte-1yy77wg{display:flex;flex-direction:column;gap:8px;max-height:150px;overflow-y:auto;padding:2px}.peers-list.svelte-1yy77wg:has(.me-edit){max-height:none}.peer-item.svelte-1yy77wg{display:flex;align-items:center;gap:10px;font-size:13px;padding:4px 6px;border-radius:8px}.avatar.svelte-1yy77wg{width:26px;height:26px;border-radius:50%;color:#fff;font-size:11px;font-weight:700;display:grid;place-items:center;flex-shrink:0}.name.svelte-1yy77wg{color:var(--ink);font-weight:500;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lead.svelte-1yy77wg{font-size:13px;color:var(--ink);margin:0 0 14px;line-height:1.45}.link-row--primary.svelte-1yy77wg .link-box:where(.svelte-1yy77wg) input:where(.svelte-1yy77wg){font-size:14px;font-weight:600}.qr-btn.svelte-1yy77wg{padding:8px 10px;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:var(--radius);font-weight:600;font-size:12px;cursor:pointer}.qr-btn[aria-pressed=true].svelte-1yy77wg{border-color:var(--accent);color:var(--accent)}.qr.svelte-1yy77wg{margin-top:10px;display:flex;align-items:center;gap:12px;font-size:12px;color:var(--muted)}.qr.svelte-1yy77wg img:where(.svelte-1yy77wg){width:148px;height:148px;background:#fff;border-radius:8px;padding:6px;image-rendering:pixelated}details.more.svelte-1yy77wg,details.help.svelte-1yy77wg{margin:0 0 14px;font-size:13px}details.svelte-1yy77wg summary:where(.svelte-1yy77wg){cursor:pointer;color:var(--muted);font-weight:600;margin-bottom:8px}details.help.svelte-1yy77wg ol:where(.svelte-1yy77wg){margin:0 0 8px;padding-left:18px;color:var(--ink);line-height:1.5}details.help.svelte-1yy77wg p:where(.svelte-1yy77wg){margin:0;color:var(--muted);line-height:1.45}.internet.svelte-1yy77wg{border-top:1px solid var(--line);padding-top:12px;margin:4px 0 14px;font-size:13px;color:var(--ink)}.internet.svelte-1yy77wg p:where(.svelte-1yy77wg){margin:0 0 8px;line-height:1.45}.internet-btn.svelte-1yy77wg{padding:8px 14px;background:var(--bg);color:var(--accent);border:1px solid var(--accent);border-radius:var(--radius);font-weight:600;font-size:13px;cursor:pointer}.internet-btn.svelte-1yy77wg:disabled{opacity:.6;cursor:progress}.text-btn.svelte-1yy77wg{border:none;background:none;padding:0;color:var(--accent);font:inherit;font-weight:600;cursor:pointer;text-decoration:underline}.tunnel-error.svelte-1yy77wg{color:#e03131}.modal-backdrop.svelte-bx7zyl{position:fixed;inset:0;background:#00000052;display:grid;place-items:center;padding:16px;z-index:100;backdrop-filter:blur(6px)}.modal-card.svelte-bx7zyl{background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:16px;width:min(880px,100%);box-shadow:var(--shadow-lg);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;overflow:hidden}.modal-card.svelte-bx7zyl:focus{outline:none}.modal-header.svelte-bx7zyl{display:flex;align-items:center;gap:12px;padding:16px 16px 16px 24px;border-bottom:1px solid var(--line)}.modal-header.svelte-bx7zyl h3:where(.svelte-bx7zyl){margin:0 auto 0 0;font-size:16px;font-weight:700;letter-spacing:-.01em;white-space:nowrap}.filter.svelte-bx7zyl{width:min(200px,40%);min-width:0;padding:6px 10px;border:1px solid transparent;border-radius:8px;background:var(--bg);color:var(--ink);font-size:13px}.filter.svelte-bx7zyl::placeholder{color:var(--muted)}.filter.svelte-bx7zyl:focus-visible{outline:2px solid var(--accent);outline-offset:1px;background:var(--surface)}.close-btn.svelte-bx7zyl{flex:none;display:grid;place-items:center;width:28px;height:28px;padding:0;border:none;border-radius:50%;background:var(--bg);color:var(--muted)}.close-btn.svelte-bx7zyl:hover{background:var(--bg-hover);color:var(--ink)}.shortcuts-grid.svelte-bx7zyl{columns:2 300px;column-gap:32px;padding:20px 24px 24px;overflow-y:auto;min-height:0}.shortcut-section.svelte-bx7zyl{break-inside:avoid;margin:0 0 20px}.shortcut-section.svelte-bx7zyl:last-child{margin-bottom:0}.shortcut-section.svelte-bx7zyl h4:where(.svelte-bx7zyl){margin:0 0 6px;font-size:11px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}ul.svelte-bx7zyl{list-style:none;padding:0;margin:0}li.svelte-bx7zyl{display:flex;justify-content:space-between;align-items:center;gap:16px;min-height:32px;padding:4px 0;font-size:13px;border-bottom:1px solid color-mix(in srgb,var(--line) 60%,transparent)}li.svelte-bx7zyl:last-child{border-bottom:none}.desc.svelte-bx7zyl{color:var(--ink);min-width:0}.keys.svelte-bx7zyl{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:4px 0;flex:0 1 auto;max-width:62%;font:inherit}.chord.svelte-bx7zyl{display:inline-flex;align-items:center;gap:3px;white-space:nowrap}.or.svelte-bx7zyl,.plus.svelte-bx7zyl{color:var(--muted);font-size:11px;white-space:pre}.chord.svelte-bx7zyl kbd:where(.svelte-bx7zyl){display:inline-grid;place-items:center;min-width:22px;height:22px;padding:0 6px;border-radius:6px;background:var(--bg);border:1px solid var(--line);border-bottom-width:2px;font-family:inherit;font-size:11px;font-weight:600;line-height:1;color:var(--fg-strong)}.none.svelte-bx7zyl{margin:24px 0;text-align:center;font-size:13px;color:var(--muted)}.modal-backdrop.svelte-j8xpog{position:fixed;inset:0;background:#00000073;display:grid;place-items:start center;padding-top:12vh;z-index:100;backdrop-filter:blur(3px)}.palette-card.svelte-j8xpog{background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:14px;width:560px;max-width:92vw;max-height:70vh;display:flex;flex-direction:column;box-shadow:var(--shadow-lg);overflow:hidden}.palette-input.svelte-j8xpog{border:none;border-bottom:1px solid var(--line);padding:.875rem 1rem;font-size:.9375rem;font-family:inherit;color:var(--ink);background:transparent;outline:none}.palette-list.svelte-j8xpog{overflow-y:auto;padding:.375rem}.palette-group-label.svelte-j8xpog{padding:.5rem .625rem .25rem;font-size:.6875rem;font-weight:700;color:var(--accent);text-transform:uppercase;letter-spacing:.5px}.palette-item.svelte-j8xpog{display:flex;align-items:center;column-gap:.625rem;width:100%;box-sizing:border-box;padding:0 .625rem;height:2rem;font-size:.875rem;font-family:inherit;color:var(--fg-strong);background:transparent;border:none;border-radius:6px;cursor:pointer;text-align:left}.palette-item.active.svelte-j8xpog{background:var(--bg)}.palette-item__label.svelte-j8xpog{flex:1 1 auto;text-overflow:ellipsis;overflow:hidden;white-space:nowrap}.palette-item__shortcut.svelte-j8xpog{margin-inline-start:auto;opacity:.5;font-size:.75rem;white-space:nowrap;font-family:inherit}.palette-empty.svelte-j8xpog{padding:.75rem;font-size:.8125rem;color:var(--muted);text-align:center}.extremity.svelte-unjnvy{padding:6px 8px}.cap.svelte-unjnvy{padding:0 4px 4px;font-size:11px;font-weight:600;color:var(--muted)}.kinds.svelte-unjnvy{display:flex;flex-wrap:wrap;gap:4px}.kinds.svelte-unjnvy button:where(.svelte-unjnvy){width:32px;height:32px;border:1px solid var(--line);border-radius:6px;font-size:14px}.kinds.svelte-unjnvy button.on:where(.svelte-unjnvy){border-color:var(--accent);color:var(--accent);background:var(--accent-subtle)}.away.svelte-29u958{position:absolute;inset:0;z-index:4;cursor:default;background:transparent;border-radius:0}.menu.svelte-29u958{position:absolute;z-index:5;width:14rem;border-radius:8px;padding:4px 0}.menu.svelte-29u958>button:where(.svelte-29u958){display:flex;height:32px;width:100%;align-items:center;justify-content:space-between;gap:1.5rem;padding:0 12px;font-size:13px;text-align:left;border-radius:0}.menu.svelte-29u958>button:where(.svelte-29u958):hover{background:var(--bg-hover)}.danger.svelte-29u958{color:var(--danger)}.hint.svelte-29u958{font-size:11px;color:var(--muted)}.rule.svelte-29u958{height:1px;margin:4px 0;background:var(--line)}.modal-backdrop.svelte-hbajpj{position:fixed;inset:0;background:#00000073;display:grid;place-items:center;z-index:100;backdrop-filter:blur(3px)}.modal-card.svelte-hbajpj{background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:.75rem;padding:1.25rem;width:min(30rem,calc(100vw - 2rem));max-height:calc(100dvh - 2rem);overflow:auto;box-sizing:border-box;box-shadow:0 16px 48px #0000003d}.modal-card.svelte-hbajpj:focus{outline:none}.modal-header.svelte-hbajpj{display:flex;align-items:center;justify-content:space-between;margin-bottom:.875rem}h3.svelte-hbajpj{margin:0;font-size:1rem}.close-btn.svelte-hbajpj{border:none;background:none;cursor:pointer;font-size:.875rem;color:var(--muted)}.preview.svelte-hbajpj{position:relative;display:grid;place-items:center;height:13rem;border:1px solid var(--line);border-radius:.5rem;background:var(--bg);overflow:hidden}.preview.svelte-hbajpj img:where(.svelte-hbajpj){max-width:100%;max-height:100%;object-fit:contain}.working.svelte-hbajpj{position:absolute;inset:auto .75rem .75rem;display:flex;align-items:center;gap:.5rem}progress.svelte-hbajpj{flex:1;accent-color:var(--accent)}.stats.svelte-hbajpj,.warning.svelte-hbajpj,.error.svelte-hbajpj{margin:.5rem 0 0;font-size:.75rem;line-height:1.5}.stats.svelte-hbajpj{color:var(--muted);font-variant-numeric:tabular-nums}.warning.svelte-hbajpj{color:var(--text)}.error.svelte-hbajpj{color:var(--danger, #e03131)}.controls.svelte-hbajpj{display:flex;flex-direction:column;gap:.625rem;margin-top:.875rem;font-size:.8125rem}.slider.svelte-hbajpj{display:grid;grid-template-columns:5.5rem auto 1fr auto;align-items:center;gap:.5rem}.slider.off.svelte-hbajpj{opacity:.5}.slider.svelte-hbajpj input:where(.svelte-hbajpj){width:100%;accent-color:var(--accent)}.end.svelte-hbajpj{font-size:.6875rem;color:var(--muted)}fieldset.svelte-hbajpj{display:flex;gap:1rem;margin:0;padding:0;border:none}legend.svelte-hbajpj{float:left;width:5.5rem;padding:0}fieldset.svelte-hbajpj label:where(.svelte-hbajpj),.check.svelte-hbajpj{display:flex;align-items:center;gap:.375rem}.actions.svelte-hbajpj{display:flex;justify-content:flex-end;gap:.5rem;margin-top:1rem}.actions.svelte-hbajpj button:where(.svelte-hbajpj),.small.svelte-hbajpj{padding:.4375rem .875rem;border-radius:.5rem;border:1px solid var(--line);background:var(--surface);color:var(--text);font-size:.8125rem;cursor:pointer}.small.svelte-hbajpj{padding:.25rem .625rem;font-size:.75rem}.btn-primary.svelte-hbajpj{background:var(--accent);border-color:var(--accent);color:#fff}.btn-primary.svelte-hbajpj:disabled,.small.svelte-hbajpj:disabled{opacity:.5;cursor:not-allowed}.confirm-backdrop.svelte-1cd1e52{position:fixed;inset:0;z-index:110;display:grid;place-items:center;padding:1rem;background:color-mix(in srgb,var(--canvas, #fff) 45%,transparent);backdrop-filter:blur(5px)}.confirm-card.svelte-1cd1e52{width:min(22rem,100%);padding:1.25rem 1.25rem 1rem;border:1px solid var(--line);border-radius:.875rem;background:var(--surface);color:var(--text);box-shadow:0 1px 2px #00000014,0 18px 48px #0000002e;outline:none}h3.svelte-1cd1e52{margin:0 0 .375rem;font-size:.9375rem;font-weight:600}p.svelte-1cd1e52{margin:0;font-size:.8125rem;line-height:1.5;color:var(--muted)}.actions.svelte-1cd1e52{display:flex;justify-content:flex-end;gap:.5rem;margin-top:1.125rem}.actions.svelte-1cd1e52 button:where(.svelte-1cd1e52){min-width:5rem;padding:.4375rem .875rem;border:1px solid var(--line);border-radius:.5rem;background:var(--surface);color:var(--text);font:inherit;font-size:.8125rem;cursor:pointer}.actions.svelte-1cd1e52 button:where(.svelte-1cd1e52):hover{background:color-mix(in srgb,var(--text) 6%,var(--surface))}.actions.svelte-1cd1e52 button:where(.svelte-1cd1e52):focus-visible{outline:2px solid var(--accent);outline-offset:2px}.actions.svelte-1cd1e52 .danger:where(.svelte-1cd1e52){border-color:#e03131;background:#e03131;color:#fff}.actions.svelte-1cd1e52 .danger:where(.svelte-1cd1e52):hover{border-color:#c92a2a;background:#c92a2a}.peer-cursors-layer.svelte-ccrpkz{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:10}.cursor-wrapper.svelte-ccrpkz{position:absolute;top:0;left:0;display:flex;align-items:flex-start;will-change:transform}.cursor-wrapper.svelte-ccrpkz .cursor-glyph{filter:drop-shadow(0 1px 2px rgba(0,0,0,.28))}.crowded.svelte-ccrpkz .cursor-glyph{filter:none}.crowded.svelte-ccrpkz .cursor-tag:where(.svelte-ccrpkz){box-shadow:none}.cursor-tag.svelte-ccrpkz{margin-left:4px;margin-top:12px;padding:2px 8px;border-radius:999px;color:#fff;font-size:11px;font-weight:600;line-height:16px;letter-spacing:.01em;white-space:nowrap;box-shadow:0 1px 3px #00000038}.cursor-badge.svelte-1lvla1p{display:inline-flex;align-items:flex-start;min-width:0}.cursor-badge.svelte-1lvla1p .cursor-glyph{filter:drop-shadow(0 1px 2px rgba(0,0,0,.28))}.tag.svelte-1lvla1p{margin:12px 0 0 4px;padding:2px 8px;border-radius:999px;color:#fff;font-size:11px;font-weight:600;line-height:16px;letter-spacing:.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;box-shadow:0 1px 3px #00000038}.collab-profile.svelte-186sr5o{position:absolute;right:16px;bottom:16px;z-index:90;font-size:13px;color:var(--ink)}.collab-profile.phone.svelte-186sr5o{top:60px;right:10px;bottom:auto}.chip.svelte-186sr5o,.card.svelte-186sr5o{background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow-md)}.chip.svelte-186sr5o{display:flex;align-items:center;gap:7px;max-width:200px;height:36px;padding:0 12px 0 10px;border-radius:var(--radius);color:inherit;font-size:12px;font-weight:600}.chip[hidden].svelte-186sr5o{display:none}.chip.svelte-186sr5o:hover{background:var(--bg-hover);border-color:var(--line)}.chip-name.svelte-186sr5o{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.card.svelte-186sr5o{display:flex;flex-direction:column;gap:14px;width:min(280px,calc(100vw - 32px));padding:16px;border-radius:14px;box-shadow:var(--shadow-lg)}.card-head.svelte-186sr5o{display:flex;align-items:center;justify-content:space-between;gap:8px}.card-title.svelte-186sr5o{font-size:13px;font-weight:700;color:var(--fg-strong)}button.svelte-186sr5o:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.actions.svelte-186sr5o{display:flex;justify-content:flex-end;gap:8px}.actions.svelte-186sr5o button:where(.svelte-186sr5o){padding:6px 14px;border-radius:8px;font-size:12px;font-weight:600;color:inherit}.actions.svelte-186sr5o .quiet:where(.svelte-186sr5o){border-color:transparent;background:transparent}.actions.svelte-186sr5o .quiet:where(.svelte-186sr5o):hover{background:var(--bg-hover)}.actions.svelte-186sr5o .primary:where(.svelte-186sr5o){border-color:transparent;background:var(--accent);color:#fff}.actions.svelte-186sr5o .primary:where(.svelte-186sr5o):hover{filter:brightness(1.06)}.invite-backdrop.svelte-1ge5mrm{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:16px;overflow-y:auto;background:color-mix(in srgb,var(--canvas) 45%,transparent);backdrop-filter:blur(5px);animation:svelte-1ge5mrm-invite-fade .18s ease-out}.invite-card.svelte-1ge5mrm{width:min(380px,100%);padding:24px;display:flex;flex-direction:column;gap:16px;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:18px;box-shadow:var(--shadow-lg);text-align:center;animation:svelte-1ge5mrm-invite-rise .22s cubic-bezier(.2,.9,.3,1)}.stage.svelte-1ge5mrm{display:grid;place-items:center;height:84px;padding:0 16px 10px;border-radius:12px;background:color-mix(in srgb,var(--you) 12%,var(--surface));transition:background var(--transition);overflow:hidden}h2.svelte-1ge5mrm{margin:4px 0 0;font-size:20px;font-weight:700;letter-spacing:-.01em;color:var(--fg-strong)}.lead.svelte-1ge5mrm{margin:-8px 0 0;font-size:13px;line-height:1.5;color:var(--muted);overflow-wrap:anywhere}.lead.svelte-1ge5mrm strong:where(.svelte-1ge5mrm){color:var(--ink);font-weight:600}.join.svelte-1ge5mrm{margin-top:4px;padding:10px 16px;border:none;border-radius:10px;background:var(--accent);color:#fff;font-size:14px;font-weight:600}.join.svelte-1ge5mrm:hover{filter:brightness(1.06)}.join.svelte-1ge5mrm:active{filter:brightness(.96)}.join[aria-disabled=true].svelte-1ge5mrm{opacity:.5;cursor:default;filter:none}.join.svelte-1ge5mrm:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.note.svelte-1ge5mrm{margin:-6px 0 0;font-size:11px;line-height:1.4;color:var(--muted)}@keyframes svelte-1ge5mrm-invite-fade{0%{opacity:0}}@keyframes svelte-1ge5mrm-invite-rise{0%{opacity:0;transform:translateY(8px) scale(.98)}}@media(prefers-reduced-motion:reduce){.invite-backdrop.svelte-1ge5mrm,.invite-card.svelte-1ge5mrm{animation:none}.stage.svelte-1ge5mrm{transition:none}}.draw-chrome{position:relative;width:100%;height:100%;overflow:hidden;user-select:none}:where(.draw-chrome) button:not(html){font:inherit;cursor:pointer;border:none;background:transparent;padding:0;border-radius:var(--radius);color:inherit;transition:background var(--transition),transform var(--transition),color var(--transition)}.draw-chrome button:disabled{opacity:.45;cursor:not-allowed}.draw-panel{background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow-md);border-radius:var(--radius);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);transition:background var(--transition),border-color var(--transition),box-shadow var(--transition)}:root.dark .draw-panel,.hydrawn-board.dark .draw-panel{background:#232329e0;border-color:#ffffff14;box-shadow:0 8px 32px #00000073}:root:not(.dark) .draw-panel,.hydrawn-board:not(.dark) .draw-panel{background:#ffffffeb;border-color:#00000014;box-shadow:0 4px 20px #00000014}.draw-chrome button.exit-zen-mode{position:absolute;bottom:14px;right:14px;z-index:20;padding:6px 10px;border-radius:var(--radius);border:1px solid var(--line);background:var(--surface);color:var(--muted);font-size:11px;font-weight:600;box-shadow:var(--shadow-sm);backdrop-filter:blur(8px);transition:background var(--transition),color var(--transition)}.draw-chrome button.exit-zen-mode:hover{background:var(--bg-hover);color:var(--ink);border-color:var(--line)}.draw-chrome.toolbar-row{--chrome-toolbar-top: 66px;--chrome-panel-top: 122px}.draw-chrome.phone .mobile-dock{position:absolute;left:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;gap:6px;padding-top:6px;padding-left:max(12px,env(safe-area-inset-left));padding-right:max(12px,env(safe-area-inset-right));padding-bottom:calc(6px + env(safe-area-inset-bottom));z-index:20;pointer-events:none}.draw-chrome.phone .mobile-dock>*{pointer-events:auto}.draw-chrome.phone .draw-header{top:max(8px,env(safe-area-inset-top));left:max(8px,env(safe-area-inset-left));right:max(8px,env(safe-area-inset-right));height:40px;gap:8px}.draw-chrome.phone .draw-header .board-title,.draw-chrome.phone .draw-header .title-input{max-width:26vw}.draw-chrome.phone .draw-header .save-status{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.draw-chrome.phone .draw-header .share-btn{padding:0 10px}.draw-chrome.phone .draw-header .share-btn span{display:none}.draw-chrome.phone .exit-zen-mode{bottom:calc(7.5rem + env(safe-area-inset-bottom));right:max(8px,env(safe-area-inset-right))}.draw-chrome.phone .image-notice{bottom:calc(9rem + env(safe-area-inset-bottom))}.draw-chrome.phone .modal-card{max-height:calc(100dvh - 2rem);overflow-y:auto}.draw-chrome.phone .palette-card{max-height:calc(88dvh - 2rem);overflow-y:auto}.draw-backdrop{position:fixed;inset:0;background:#0006;display:grid;place-items:center;z-index:100;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}@keyframes fadeIn{0%{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:translateY(0)}}@keyframes popIn{0%{opacity:0;transform:scale(.96)}to{opacity:1;transform:scale(1)}}.fade-in{animation:fadeIn .18s cubic-bezier(.16,1,.3,1) forwards}.pop-in{animation:popIn .18s cubic-bezier(.16,1,.3,1) forwards}.canvas-host{position:absolute;inset:0}.eraser-trail-canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:10;overflow:visible}.present-dim{position:absolute;background:#0009;pointer-events:none;z-index:5}.path-badge{position:absolute;z-index:6;min-width:22px;height:22px;padding:0 6px;box-sizing:border-box;display:grid;place-items:center;transform:translate(6px,6px);border-radius:11px;background:var(--accent, #6965db);color:#fff;font:700 12px/1 system-ui,sans-serif;pointer-events:none}.present-blank{position:absolute;inset:0;z-index:95;background:#000}.present-blank.white{background:#fff}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.image-notice{position:absolute;left:50%;bottom:5rem;transform:translate(-50%);margin:0;padding:.5rem .875rem;max-width:min(32rem,calc(100% - 2rem));border-radius:.5rem;background:var(--surface);border:1px solid var(--line);box-shadow:0 4px 16px #0000001f;font-size:.8125rem;color:var(--text);pointer-events:none}.embed-frame{position:absolute;z-index:1;overflow:hidden;border-radius:.25rem;background:var(--surface);pointer-events:none}.embed-frame iframe{display:block;border:0;pointer-events:none}.embed-frame.active iframe{pointer-events:auto}.embed-frame.active{outline:calc(2px / var(--embed-scale, 1)) solid var(--accent)}.embed-hint{position:absolute;z-index:2;transform:translate(-50%,-50%);padding:.375rem .75rem;border-radius:999px;background:var(--surface);color:var(--text);font-size:.8125rem;box-shadow:0 1px 4px #0003;pointer-events:none;white-space:nowrap}.board.svelte-1r9kye7{display:flex;flex-direction:column;height:100%;width:100%;overflow:hidden;background:var(--bg)}.surface.svelte-1r9kye7{flex:1 1 auto;height:100%;width:100%;position:relative}.loading-state.svelte-1r9kye7{display:grid;place-items:center;height:100%;color:var(--muted);font-size:14px}.loading-state.engine-failed.svelte-1r9kye7{gap:.75rem;color:var(--ink)}\n", s5 = 1, a5 = 2, uv = 4, l5 = 8, c5 = 16, u5 = 1, d5 = 4, f5 = 8, h5 = 16, p5 = 1, g5 = 2, Dt = /* @__PURE__ */ Symbol("uninitialized"), v5 = "http://www.w3.org/1999/xhtml", m5 = "@attach", dv = !1;
var xa = Array.isArray, _5 = Array.prototype.indexOf, ea = Array.prototype.includes, Ea = Array.from, fv = Object.defineProperty, Oo = Object.getOwnPropertyDescriptor, hv = Object.getOwnPropertyDescriptors, y5 = Object.prototype, b5 = Array.prototype, Pu = Object.getPrototypeOf, ph = Object.isExtensible;
const Gi = () => {
};
function w5(t) {
  for (var e = 0; e < t.length; e++)
    t[e]();
}
function pv() {
  var t, e, n = new Promise((r, o) => {
    t = r, e = o;
  });
  return { promise: n, resolve: t, reject: e };
}
function k5(t, e) {
  if (Array.isArray(t))
    return t;
  if (!(Symbol.iterator in t))
    return Array.from(t);
  const n = [];
  for (const r of t)
    if (n.push(r), n.length === e) break;
  return n;
}
const Vt = 2, Wo = 4, Ta = 8, Iu = 1 << 24, Un = 16, Ln = 32, vr = 64, _c = 128, Mu = 256, zn = 512, Kt = 1024, Bt = 2048, Zn = 4096, dn = 8192, vn = 16384, ei = 32768, ta = 1 << 25, uo = 65536, na = 1 << 17, S5 = 1 << 18, ti = 1 << 19, x5 = 1 << 20, Qn = 1 << 25, fo = 65536, ra = 1 << 21, zo = 1 << 22, Rr = 1 << 23, hr = /* @__PURE__ */ Symbol("$state"), gv = /* @__PURE__ */ Symbol("component"), E5 = /* @__PURE__ */ Symbol("legacy props"), T5 = /* @__PURE__ */ Symbol(""), vv = /* @__PURE__ */ Symbol("attributes"), yc = /* @__PURE__ */ Symbol("class"), bc = /* @__PURE__ */ Symbol("style"), wc = /* @__PURE__ */ Symbol("text"), Bs = /* @__PURE__ */ Symbol("form reset"), ns = new class extends Error {
  name = "StaleReactionError";
  message = "The reaction that called `getAbortSignal()` was re-run or destroyed";
}(), Ca = (
  // We gotta write it like this because after downleveling the pure comment may end up in the wrong location
  !!globalThis.document?.contentType && /* @__PURE__ */ globalThis.document.contentType.includes("xml")
);
function C5() {
  console.warn("https://svelte.dev/e/derived_inert");
}
function A5() {
  console.warn("https://svelte.dev/e/select_multiple_invalid_value");
}
function P5() {
  console.warn("https://svelte.dev/e/svelte_boundary_reset_noop");
}
function mv(t) {
  return t === this.v;
}
function _v(t, e) {
  return t != t ? e == e : t !== e || t !== null && typeof t == "object" || typeof t == "function";
}
function yv(t) {
  return !_v(t, this.v);
}
function Ou(t) {
  throw new Error("https://svelte.dev/e/lifecycle_outside_component");
}
function I5() {
  throw new Error("https://svelte.dev/e/missing_context");
}
function M5() {
  throw new Error("https://svelte.dev/e/async_derived_orphan");
}
function O5(t, e, n) {
  throw new Error("https://svelte.dev/e/each_key_duplicate");
}
function z5(t) {
  throw new Error("https://svelte.dev/e/effect_in_teardown");
}
function L5() {
  throw new Error("https://svelte.dev/e/effect_in_unowned_derived");
}
function R5(t) {
  throw new Error("https://svelte.dev/e/effect_orphan");
}
function F5() {
  throw new Error("https://svelte.dev/e/effect_update_depth_exceeded");
}
function D5(t) {
  throw new Error("https://svelte.dev/e/props_invalid_value");
}
function N5() {
  throw new Error("https://svelte.dev/e/state_descriptors_fixed");
}
function B5() {
  throw new Error("https://svelte.dev/e/state_prototype_fixed");
}
function j5() {
  throw new Error("https://svelte.dev/e/state_unsafe_mutation");
}
function U5() {
  throw new Error("https://svelte.dev/e/svelte_boundary_reset_onerror");
}
let H5 = !1;
function W5(t, e, n) {
  const r = {};
  return [
    () => (n(r) || I5(), t(r)),
    (o) => e(r, o),
    () => n(r)
  ];
}
function Z5(t) {
  let e = t.p;
  for (; e !== null && e.c === null; )
    e = e.p;
  return e?.c ?? null;
}
function zu(t, e) {
  return t === null && Ou(), t.c ??= new Map(Z5(t) || void 0);
}
let jt = null;
function Zo(t) {
  jt = t;
}
function K5() {
  return (
    /** @type {[() => T, (context: T) => T, () => boolean]} */
    W5(J5, V5, G5)
  );
}
function J5(t) {
  return (
    /** @type {T} */
    zu(jt).get(t)
  );
}
function V5(t, e) {
  return zu(jt).set(t, e), e;
}
function G5(t) {
  return zu(jt).has(t);
}
function Ve(t, e = !1, n) {
  jt = {
    p: jt,
    i: !1,
    c: null,
    e: null,
    s: t,
    x: null,
    r: (
      /** @type {Effect} */
      nt
    ),
    l: null
  };
}
function Ge(t) {
  var e = (
    /** @type {ComponentContext} */
    jt
  ), n = e.e;
  if (n !== null) {
    e.e = null;
    for (var r of n)
      Bv(r);
  }
  return t !== void 0 && (e.x = t), e.i = !0, jt = e.p, Lu(t);
}
function Lu(t = {}) {
  return fv(t, gv, { value: !0 }), t;
}
function bv() {
  return !0;
}
let $r = [];
function wv() {
  var t = $r;
  $r = [], w5(t);
}
function Mn(t) {
  if ($r.length === 0 && !ji) {
    var e = $r;
    queueMicrotask(() => {
      e === $r && wv();
    });
  }
  $r.push(t);
}
function q5() {
  for (; $r.length > 0; )
    wv();
}
const Y5 = -7169;
function zt(t, e) {
  t.f = t.f & Y5 | e;
}
function Ru(t) {
  (t.f & zn) !== 0 || t.deps === null ? zt(t, Kt) : zt(t, Zn);
}
function kv(t) {
  if (t !== null)
    for (const e of t)
      (e.f & Vt) === 0 || (e.f & fo) === 0 || (e.f ^= fo, kv(
        /** @type {Derived} */
        e.deps
      ));
}
function Sv(t, e, n) {
  (t.f & Bt) !== 0 ? e.add(t) : (t.f & Zn) !== 0 && n.add(t), kv(t.deps), zt(t, Kt);
}
let Es = !1;
function X5(t) {
  var e = Es;
  try {
    return Es = !1, [t(), Es];
  } finally {
    Es = e;
  }
}
function Fu(t, e) {
  if (e) {
    const n = document.body;
    t.autofocus = !0, Mn(() => {
      document.activeElement === n && t.focus();
    });
  }
}
let gh = !1;
function Q5() {
  gh || (gh = !0, document.addEventListener(
    "reset",
    (t) => {
      Promise.resolve().then(() => {
        if (!t.defaultPrevented)
          for (
            const e of
            /**@type {HTMLFormElement} */
            t.target.elements
          )
            e[Bs]?.();
      });
    },
    // In the capture phase to guarantee we get noticed of it (no possibility of stopPropagation)
    { capture: !0 }
  ));
}
function ni(t) {
  var e = ot, n = nt;
  Rn(null), tr(null);
  try {
    return t();
  } finally {
    Rn(e), tr(n);
  }
}
function Du(t, e, n, r = n) {
  t.addEventListener(e, () => ni(n));
  const o = (
    /** @type {any} */
    t[Bs]
  );
  o ? t[Bs] = () => {
    o(), r(!0);
  } : t[Bs] = () => r(!0), Q5();
}
function xv(t, e, n, r) {
  const o = qi;
  var i = t.filter((g) => !g.settled), a = e.map(o);
  if (n.length === 0 && i.length === 0) {
    r(a);
    return;
  }
  var l = (
    /** @type {Effect} */
    nt
  ), c = $5(), u = i.length === 1 ? i[0].promise : i.length > 1 ? Promise.all(i.map((g) => g.promise)) : null;
  function f(g) {
    if ((l.f & vn) === 0) {
      c();
      try {
        r([...a, ...g]);
      } catch (v) {
        qn(v, l);
      }
      oa();
    }
  }
  var d = Ev();
  if (n.length === 0) {
    u.then(() => f([])).finally(d);
    return;
  }
  function h() {
    Promise.all(n.map((g) => /* @__PURE__ */ eS(g))).then(f).catch((g) => qn(g, l)).finally(d);
  }
  u ? u.then(() => {
    c(), h(), oa();
  }) : h();
}
function $5() {
  var t = (
    /** @type {Effect} */
    nt
  ), e = ot, n = jt, r = (
    /** @type {Batch} */
    Qe
  );
  return function(i = !0) {
    tr(t), Rn(e), Zo(n), i && (t.f & vn) === 0 && (r?.activate(), r?.apply());
  };
}
function oa(t = !0) {
  tr(null), Rn(null), Zo(null), t && Qe?.deactivate();
}
function Ev() {
  var t = (
    /** @type {Effect} */
    nt
  ), e = t.b, n = (
    /** @type {Batch} */
    Qe
  ), r = !!e?.is_rendered();
  return e?.update_pending_count(1, n), n.increment(r, t), () => {
    e?.update_pending_count(-1, n), n.decrement(r, t);
  };
}
// @__NO_SIDE_EFFECTS__
function qi(t) {
  var e = Vt | Bt;
  return nt !== null && (nt.f |= ti), {
    ctx: jt,
    deps: null,
    effects: null,
    equals: mv,
    f: e,
    fn: t,
    reactions: null,
    rv: 0,
    v: (
      /** @type {V} */
      Dt
    ),
    wv: 0,
    parent: nt,
    ac: null
  };
}
const xi = /* @__PURE__ */ Symbol("obsolete");
// @__NO_SIDE_EFFECTS__
function eS(t, e, n) {
  let r = (
    /** @type {Effect | null} */
    nt
  );
  r === null && M5();
  var o = (
    /** @type {Promise<V>} */
    /** @type {unknown} */
    void 0
  ), i = ho(
    /** @type {V} */
    Dt
  ), a = !ot, l = /* @__PURE__ */ new Set();
  return gS(() => {
    var c = (
      /** @type {Effect} */
      nt
    ), u = pv();
    o = u.promise;
    try {
      Promise.resolve(t()).then(u.resolve, (g) => {
        g !== ns && u.reject(g);
      }).finally(oa);
    } catch (g) {
      u.reject(g), oa();
    }
    var f = (
      /** @type {Batch} */
      Qe
    );
    if (a) {
      if ((c.f & ei) !== 0)
        var d = Ev();
      if (
        // boundary can be null if the async derived is inside an $effect.root not connected to the component render tree
        r.b?.is_rendered()
      )
        f.async_deriveds.get(c)?.reject(xi);
      else
        for (const g of l.values())
          g.reject(xi);
      l.add(u), f.async_deriveds.set(c, u);
    }
    const h = (g, v = void 0) => {
      d?.(), l.delete(u), v !== xi && (f.activate(), v ? (i.f |= Rr, Ko(i, v)) : ((i.f & Rr) !== 0 && (i.f ^= Rr), Ko(i, g)), f.deactivate());
    };
    u.promise.then(h, (g) => h(null, g || "unknown"));
  }), Aa(() => {
    for (const c of l)
      c.reject(xi);
  }), new Promise((c) => {
    function u(f) {
      function d() {
        f === o ? c(i) : u(o);
      }
      f.then(d, d);
    }
    u(o);
  });
}
// @__NO_SIDE_EFFECTS__
function Y(t) {
  const e = /* @__PURE__ */ qi(t);
  return Kv(e), e;
}
// @__NO_SIDE_EFFECTS__
function Tv(t) {
  const e = /* @__PURE__ */ qi(t);
  return e.equals = yv, e;
}
function tS(t) {
  var e = t.effects;
  if (e !== null) {
    t.effects = null;
    for (var n = 0; n < e.length; n += 1)
      Yt(
        /** @type {Effect} */
        e[n]
      );
  }
}
function Nu(t) {
  var e, n = nt, r = t.parent;
  if (!mr && r !== null && t.v !== Dt && // if it was never evaluated before, it's guaranteed to fail downstream, so we try to execute instead
  (r.f & (vn | dn)) !== 0)
    return C5(), t.v;
  tr(r);
  try {
    t.f &= ~fo, tS(t), e = qv(t);
  } finally {
    tr(n);
  }
  return e;
}
function Cv(t) {
  var e = Nu(t);
  if (!t.equals(e) && (t.wv = Vv(), (!Qe?.is_fork || t.deps === null) && (Qe !== null ? (Qe.capture(t, e, !0), kc?.capture(t, e, !0)) : t.v = e, t.deps === null))) {
    zt(t, Kt);
    return;
  }
  mr || (Hn !== null ? (Hu() || Qe?.is_fork) && Hn.set(t, e) : Ru(t));
}
function nS(t) {
  if (t.effects !== null)
    for (const e of t.effects)
      (e.teardown || e.ac) && (e.teardown?.(), e.ac !== null && ni(() => {
        e.ac.abort(ns), e.ac = null;
      }), e.fn !== null && (e.teardown = Gi), Yi(e, 0), Wu(e));
}
function Av(t) {
  if (t.effects !== null)
    for (const e of t.effects)
      e.teardown && e.fn !== null && Jo(e);
}
let Cl = null, ko = null, Qe = null, kc = null, Hn = null, Sc = null, ji = !1, Al = !1, Ao = null, js = null;
var vh = 0;
let rS = 1;
class Ur {
  id = rS++;
  /** True as soon as `#process` was called */
  #t = !1;
  linked = !0;
  /** @type {Batch | null} */
  #s = null;
  /** @type {Batch | null} */
  #e = null;
  /** @type {Map<Effect, ReturnType<typeof deferred<any>>>} */
  async_deriveds = /* @__PURE__ */ new Map();
  /**
   * The current values of any signals that are updated in this batch.
   * Tuple format: [value, is_derived] (note: is_derived is false for deriveds, too, if they were overridden via assignment)
   * They keys of this map are identical to `this.#previous`
   * @type {Map<Value, [any, boolean]>}
   */
  current = /* @__PURE__ */ new Map();
  /**
   * The values of any signals (sources and deriveds) that are updated in this batch _before_ those updates took place.
   * They keys of this map are identical to `this.#current`
   * @type {Map<Value, any>}
   */
  previous = /* @__PURE__ */ new Map();
  /**
   * When the batch is committed (and the DOM is updated), we need to remove old branches
   * and append new ones by calling the functions added inside (if/each/key/etc) blocks
   * @type {Set<(batch: Batch) => void>}
   */
  #l = /* @__PURE__ */ new Set();
  /**
   * If a fork is discarded, we need to destroy any effects that are no longer needed
   * @type {Set<(batch: Batch) => void>}
   */
  #r = /* @__PURE__ */ new Set();
  /**
   * The number of async effects that are currently in flight
   */
  #i = 0;
  /**
   * Async effects that are currently in flight, _not_ inside a pending boundary
   * @type {Map<Effect, number>}
   */
  #n = /* @__PURE__ */ new Map();
  /**
   * A deferred that resolves when the batch is committed, used with `settled()`
   * TODO replace with Promise.withResolvers once supported widely enough
   * @type {{ promise: Promise<void>, resolve: (value?: any) => void, reject: (reason: unknown) => void } | null}
   */
  #a = null;
  /**
   * The root effects that need to be flushed
   * @type {Effect[]}
   */
  #o = [];
  /**
   * Effects created while this batch was active.
   * @type {Effect[]}
   */
  #g = [];
  /**
   * Deferred effects (which run after async work has completed) that are DIRTY
   * @type {Set<Effect>}
   */
  #c = /* @__PURE__ */ new Set();
  /**
   * Deferred effects that are MAYBE_DIRTY
   * @type {Set<Effect>}
   */
  #u = /* @__PURE__ */ new Set();
  /**
   * A map of branches that still exist, but will be destroyed when this batch
   * is committed — we skip over these during `process`.
   * The value contains child effects that were dirty/maybe_dirty before being reset,
   * so they can be rescheduled if the branch survives.
   * @type {Map<Effect, { d: Effect[], m: Effect[] }>}
   */
  #f = /* @__PURE__ */ new Map();
  /**
   * Inverse of #skipped_branches which we need to tell prior batches to unskip them when committing
   * @type {Set<Effect>}
   */
  #v = /* @__PURE__ */ new Set();
  is_fork = !1;
  #d = !1;
  constructor() {
    ko === null ? Cl = ko = this : (ko.#e = this, this.#s = ko), ko = this;
  }
  #y() {
    if (this.is_fork) return !0;
    for (const r of this.#n.keys()) {
      for (var e = r, n = !1; e.parent !== null; ) {
        if (this.#f.has(e)) {
          n = !0;
          break;
        }
        e = e.parent;
      }
      if (!n)
        return !0;
    }
    return !1;
  }
  /**
   * Add an effect to the #skipped_branches map and reset its children
   * @param {Effect} effect
   */
  skip_effect(e) {
    this.#f.has(e) || this.#f.set(e, { d: [], m: [] }), this.#v.delete(e);
  }
  /**
   * Remove an effect from the #skipped_branches map and reschedule
   * any tracked dirty/maybe_dirty child effects
   * @param {Effect} effect
   * @param {(e: Effect) => void} callback
   */
  unskip_effect(e, n = (r) => this.schedule(r)) {
    var r = this.#f.get(e);
    if (r) {
      this.#f.delete(e);
      for (var o of r.d)
        zt(o, Bt), n(o);
      for (o of r.m)
        zt(o, Zn), n(o);
    }
    this.#v.add(e);
  }
  #m() {
    this.#t = !0, vh++ > 1e3 && (this.#p(), iS());
    for (const c of this.#c)
      this.#u.delete(c), zt(c, Bt), this.schedule(c);
    for (const c of this.#u)
      zt(c, Zn), this.schedule(c);
    const e = this.#o;
    this.#o = [], this.apply();
    var n = Ao = [], r = [], o = js = [];
    for (const c of e)
      try {
        this.#w(c, n, r);
      } catch (u) {
        throw Mv(c), this.#y() || this.discard(), u;
      }
    if (Qe = null, o.length > 0) {
      var i = Ur.ensure();
      for (const c of o)
        i.schedule(c);
    }
    if (Ao = null, js = null, this.#y()) {
      this.#h(r), this.#h(n);
      for (const [c, u] of this.#f)
        Iv(c, u);
      o.length > 0 && /** @type {unknown} */
      Qe.#m();
      return;
    }
    const a = this.#b();
    if (a) {
      this.#h(r), this.#h(n), a.#k(this);
      return;
    }
    this.#c.clear(), this.#u.clear();
    for (const c of this.#l) c(this);
    this.#l.clear(), kc = this, mh(r), mh(n), kc = null, this.#a?.resolve();
    var l = (
      /** @type {Batch | null} */
      /** @type {unknown} */
      Qe
    );
    if (this.#i === 0 && (this.#o.length === 0 || l !== null) && this.#p(), this.#o.length > 0)
      if (l !== null) {
        const c = l;
        c.#o.push(...this.#o.filter((u) => !c.#o.includes(u)));
      } else
        l = this;
    l !== null && ($n.clear(), l.#m());
  }
  /**
   * Traverse the effect tree, executing effects or stashing
   * them for later execution as appropriate
   * @param {Effect} root
   * @param {Effect[]} effects
   * @param {Effect[]} render_effects
   */
  #w(e, n, r) {
    e.f ^= Kt;
    for (var o = e.first; o !== null; ) {
      var i = o.f, a = (i & (Ln | vr)) !== 0, l = a && (i & Kt) !== 0, c = l || (i & dn) !== 0 || this.#f.has(o);
      if (!c && o.fn !== null) {
        a ? o.f ^= Kt : (i & Wo) !== 0 ? n.push(o) : is(o) && ((i & Un) !== 0 && this.#u.add(o), Jo(o));
        var u = o.first;
        if (u !== null) {
          o = u;
          continue;
        }
      }
      for (; o !== null; ) {
        var f = o.next;
        if (f !== null) {
          o = f;
          break;
        }
        o = o.parent;
      }
    }
  }
  #b() {
    for (var e = this.#s; e !== null; ) {
      if (!e.is_fork) {
        for (const [n, [, r]] of this.current)
          if (e.current.has(n) && !r)
            return e;
      }
      e = e.#s;
    }
    return null;
  }
  /**
   * @param {Batch} batch
   */
  #k(e) {
    for (const [r, o] of e.current)
      !this.previous.has(r) && e.previous.has(r) && this.previous.set(r, e.previous.get(r)), this.current.set(r, o);
    for (const [r, o] of e.async_deriveds) {
      const i = this.async_deriveds.get(r);
      i && o.promise.then(i.resolve).catch(i.reject);
    }
    e.async_deriveds.clear(), this.transfer_effects(e.#c, e.#u);
    const n = (r) => {
      var o = r.reactions;
      if (o !== null && !((r.f & Vt) !== 0 && (r.f & (Bt | Zn)) === 0))
        for (const l of o) {
          var i = l.f;
          if ((i & Vt) !== 0)
            n(
              /** @type {Derived} */
              l
            );
          else {
            var a = (
              /** @type {Effect} */
              l
            );
            i & (zo | Un) && !this.async_deriveds.has(a) && (this.#u.delete(a), zt(a, Bt), this.schedule(a));
          }
        }
    };
    for (const r of this.current.keys())
      n(r);
    this.oncommit(() => e.discard()), e.#p(), Qe = this, this.#m();
  }
  /**
   * @param {Effect[]} effects
   */
  #h(e) {
    for (var n = 0; n < e.length; n += 1)
      Sv(e[n], this.#c, this.#u);
  }
  /**
   * Associate a change to a given source with the current
   * batch, noting its previous and current values
   * @param {Value} source
   * @param {any} value
   * @param {boolean} [is_derived]
   */
  capture(e, n, r = !1) {
    e.v !== Dt && !this.previous.has(e) && this.previous.set(e, e.v), (e.f & Rr) === 0 && (this.current.set(e, [n, r]), Hn?.set(e, n)), this.is_fork || (e.v = n);
  }
  activate() {
    Qe = this;
  }
  deactivate() {
    Qe = null, Hn = null;
  }
  flush() {
    try {
      Al = !0, Qe = this, this.#m();
    } finally {
      vh = 0, Sc = null, Ao = null, js = null, Al = !1, Qe = null, Hn = null, $n.clear();
    }
  }
  discard() {
    for (const e of this.#r) e(this);
    this.#r.clear();
    for (const e of this.async_deriveds.values())
      e.reject(xi);
    this.#p(), this.#a?.resolve();
  }
  /**
   * @param {Effect} effect
   */
  register_created_effect(e) {
    this.#g.push(e);
  }
  #_() {
    for (let d = Cl; d !== null; d = d.#e) {
      var e = d.id < this.id, n = [];
      for (const [h, [g, v]] of this.current) {
        if (d.current.has(h)) {
          var r = (
            /** @type {[any, boolean]} */
            d.current.get(h)[0]
          );
          if (e && g !== r)
            d.current.set(h, [g, v]);
          else
            continue;
        }
        n.push(h);
      }
      if (e)
        for (const [h, g] of this.async_deriveds) {
          const v = d.async_deriveds.get(h);
          v && g.promise.then(v.resolve).catch(v.reject);
        }
      var o = [...d.current.keys()].filter(
        (h) => !/** @type {[any, boolean]} */
        d.current.get(h)[1]
      );
      if (!(!d.#t || o.length === 0)) {
        var i = o.filter((h) => !this.current.has(h));
        if (i.length === 0)
          e && d.discard();
        else if (n.length > 0) {
          if (e)
            for (const h of this.#v)
              d.unskip_effect(h, (g) => {
                (g.f & (Un | zo)) !== 0 ? d.schedule(g) : d.#h([g]);
              });
          d.activate();
          var a = /* @__PURE__ */ new Set(), l = /* @__PURE__ */ new Map();
          for (var c of n)
            Pv(c, i, a, l);
          l = /* @__PURE__ */ new Map();
          var u = [...d.current].filter(([h, g]) => {
            const v = this.current.get(h);
            return v ? v[0] !== g[0] || v[1] !== g[1] : !0;
          }).map(([h]) => h);
          if (u.length > 0)
            for (const h of this.#g)
              (h.f & (vn | dn | na)) === 0 && Bu(h, u, l) && ((h.f & (zo | Un)) !== 0 ? (zt(h, Bt), d.schedule(h)) : d.#c.add(h));
          if (d.#o.length > 0 && !d.#d) {
            d.apply();
            for (var f of d.#o)
              d.#w(f, [], []);
            d.#o = [];
          }
          d.deactivate();
        }
      }
    }
  }
  /**
   * @param {boolean} blocking
   * @param {Effect} effect
   */
  increment(e, n) {
    if (this.#i += 1, e) {
      let r = this.#n.get(n) ?? 0;
      this.#n.set(n, r + 1);
    }
  }
  /**
   * @param {boolean} blocking
   * @param {Effect} effect
   */
  decrement(e, n) {
    if (this.#i -= 1, e) {
      let r = this.#n.get(n) ?? 0;
      r === 1 ? this.#n.delete(n) : this.#n.set(n, r - 1);
    }
    this.#d || (this.#d = !0, Mn(() => {
      this.#d = !1, this.linked && this.flush();
    }));
  }
  /**
   * @param {Set<Effect>} dirty_effects
   * @param {Set<Effect>} maybe_dirty_effects
   */
  transfer_effects(e, n) {
    for (const r of e)
      this.#c.add(r);
    for (const r of n)
      this.#u.add(r);
    e.clear(), n.clear();
  }
  /** @param {(batch: Batch) => void} fn */
  oncommit(e) {
    this.#l.add(e);
  }
  /** @param {(batch: Batch) => void} fn */
  ondiscard(e) {
    this.#r.add(e);
  }
  settled() {
    return (this.#a ??= pv()).promise;
  }
  static ensure() {
    if (Qe === null) {
      const e = Qe = new Ur();
      !Al && !ji && Mn(() => {
        e.#t || e.flush();
      });
    }
    return Qe;
  }
  apply() {
    {
      Hn = null;
      return;
    }
  }
  /**
   *
   * @param {Effect} effect
   */
  schedule(e) {
    if (Sc = e, e.b?.is_pending && (e.f & (Wo | Ta | Iu)) !== 0 && (e.f & ei) === 0) {
      e.b.defer_effect(e);
      return;
    }
    for (var n = e; n.parent !== null; ) {
      n = n.parent;
      var r = n.f;
      if (Ao !== null && n === nt && (ot === null || (ot.f & Vt) === 0))
        return;
      if ((r & (vr | Ln)) !== 0) {
        if ((r & Kt) === 0)
          return;
        n.f ^= Kt;
      }
    }
    this.#o.push(n);
  }
  #p() {
    if (this.linked) {
      var e = this.#s, n = this.#e;
      e === null ? Cl = n : e.#e = n, n === null ? ko = e : n.#s = e, this.linked = !1;
    }
  }
}
function oS(t) {
  var e = ji;
  ji = !0;
  try {
    for (var n; ; ) {
      if (q5(), Qe === null)
        return (
          /** @type {T} */
          n
        );
      Qe.flush();
    }
  } finally {
    ji = e;
  }
}
function iS() {
  try {
    F5();
  } catch (t) {
    qn(t, Sc);
  }
}
let ur = null;
function mh(t) {
  var e = t.length;
  if (e !== 0) {
    for (var n = 0; n < e; ) {
      var r = t[n++];
      if ((r.f & (vn | dn)) === 0 && is(r) && (ur = /* @__PURE__ */ new Set(), Jo(r), r.deps === null && r.first === null && r.nodes === null && r.teardown === null && r.ac === null && Hv(r), ur?.size > 0)) {
        $n.clear();
        for (const o of ur) {
          if ((o.f & (vn | dn)) !== 0) continue;
          const i = [o];
          let a = o.parent;
          for (; a !== null; )
            ur.has(a) && (ur.delete(a), i.push(a)), a = a.parent;
          for (let l = i.length - 1; l >= 0; l--) {
            const c = i[l];
            (c.f & (vn | dn)) === 0 && Jo(c);
          }
        }
        ur.clear();
      }
    }
    ur = null;
  }
}
function Pv(t, e, n, r) {
  if (!n.has(t) && (n.add(t), t.reactions !== null))
    for (const o of t.reactions) {
      const i = o.f;
      (i & Vt) !== 0 ? Pv(
        /** @type {Derived} */
        o,
        e,
        n,
        r
      ) : (i & (zo | Un)) !== 0 && (i & Bt) === 0 && Bu(o, e, r) && (zt(o, Bt), ju(
        /** @type {Effect} */
        o
      ));
    }
}
function Bu(t, e, n) {
  const r = n.get(t);
  if (r !== void 0) return r;
  if (t.deps !== null)
    for (const o of t.deps) {
      if (ea.call(e, o))
        return !0;
      if ((o.f & Vt) !== 0 && Bu(
        /** @type {Derived} */
        o,
        e,
        n
      ))
        return n.set(
          /** @type {Derived} */
          o,
          !0
        ), !0;
    }
  return n.set(t, !1), !1;
}
function ju(t) {
  Qe.schedule(t);
}
function Iv(t, e) {
  if (!((t.f & Ln) !== 0 && (t.f & Kt) !== 0)) {
    (t.f & Bt) !== 0 ? e.d.push(t) : (t.f & Zn) !== 0 && e.m.push(t), zt(t, Kt);
    for (var n = t.first; n !== null; )
      Iv(n, e), n = n.next;
  }
}
function Mv(t) {
  zt(t, Kt);
  for (var e = t.first; e !== null; )
    Mv(e), e = e.next;
}
let ia = /* @__PURE__ */ new Set();
const $n = /* @__PURE__ */ new Map();
let Ov = !1;
function ho(t, e) {
  var n = {
    f: 0,
    // TODO ideally we could skip this altogether, but it causes type errors
    v: t,
    reactions: null,
    equals: mv,
    rv: 0,
    wv: 0
  };
  return n;
}
// @__NO_SIDE_EFFECTS__
function F(t, e) {
  const n = ho(t);
  return Kv(n), n;
}
// @__NO_SIDE_EFFECTS__
function sS(t, e = !1, n = !0) {
  const r = ho(t);
  return e || (r.equals = yv), r;
}
function m(t, e, n = !1) {
  ot !== null && // since we are untracking the function inside `$inspect.with` we need to add this check
  // to ensure we error if state is set inside an inspect effect
  (!Wn || (ot.f & na) !== 0) && bv() && (ot.f & (Vt | Un | zo | na)) !== 0 && (er === null || !er.has(t)) && j5();
  let r = n ? rt(e) : e;
  return Ko(t, r, js);
}
function Ko(t, e, n = null) {
  if (!t.equals(e)) {
    mr ? $n.set(t, e) : $n.has(t) || $n.set(t, t.v);
    var r = Ur.ensure();
    if (r.capture(t, e), (t.f & Vt) !== 0) {
      const o = (
        /** @type {Derived} */
        t
      );
      (t.f & Bt) !== 0 && Nu(o), Hn === null && Ru(o);
    }
    t.wv = Vv(), zv(t, Bt, n), nt !== null && (nt.f & Kt) !== 0 && (nt.f & (Ln | vr)) === 0 && (An === null ? _S([t]) : An.push(t)), !r.is_fork && ia.size > 0 && !Ov && aS();
  }
  return e;
}
function aS() {
  Ov = !1;
  for (const t of ia) {
    (t.f & Kt) !== 0 && zt(t, Zn);
    let e;
    try {
      e = is(t);
    } catch {
      e = !0;
    }
    e && Jo(t);
  }
  ia.clear();
}
function Ui(t) {
  m(t, t.v + 1);
}
function zv(t, e, n) {
  var r = t.reactions;
  if (r !== null)
    for (var o = r.length, i = 0; i < o; i++) {
      var a = r[i], l = a.f, c = (l & Bt) === 0;
      if (c && zt(a, e), (l & na) !== 0)
        ia.add(
          /** @type {Effect} */
          a
        );
      else if ((l & Vt) !== 0) {
        var u = (
          /** @type {Derived} */
          a
        );
        Hn?.delete(u), (l & fo) === 0 && (l & zn && (nt === null || (nt.f & ra) === 0) && (a.f |= fo), zv(u, Zn, n));
      } else if (c) {
        var f = (
          /** @type {Effect} */
          a
        );
        (l & Un) !== 0 && ur !== null && ur.add(f), n !== null ? n.push(f) : ju(f);
      }
    }
}
function rt(t) {
  if (typeof t != "object" || t === null || hr in t || gv in t)
    return t;
  const e = Pu(t);
  if (e !== y5 && e !== b5)
    return t;
  var n = /* @__PURE__ */ new Map(), r = xa(t), o = /* @__PURE__ */ F(0), i = oo, a = (l) => {
    if (oo === i)
      return l();
    var c = ot, u = oo;
    Rn(null), bh(i);
    var f = l();
    return Rn(c), bh(u), f;
  };
  return r && n.set("length", /* @__PURE__ */ F(
    /** @type {any[]} */
    t.length
  )), new Proxy(
    /** @type {any} */
    t,
    {
      defineProperty(l, c, u) {
        (!("value" in u) || u.configurable === !1 || u.enumerable === !1 || u.writable === !1) && N5();
        var f = n.get(c);
        return f === void 0 ? a(() => {
          var d = /* @__PURE__ */ F(u.value);
          return n.set(c, d), d;
        }) : m(f, u.value, !0), !0;
      },
      deleteProperty(l, c) {
        var u = n.get(c);
        if (u === void 0) {
          if (c in l) {
            const f = a(() => /* @__PURE__ */ F(Dt));
            n.set(c, f), Ui(o);
          }
        } else
          m(u, Dt), Ui(o);
        return !0;
      },
      get(l, c, u) {
        if (c === hr)
          return t;
        var f = n.get(c), d = c in l;
        if (f === void 0 && (!d || Oo(l, c)?.writable) && (f = a(() => {
          var g = rt(d ? l[c] : Dt), v = /* @__PURE__ */ F(g);
          return v;
        }), n.set(c, f)), f !== void 0) {
          var h = s(f);
          return h === Dt ? void 0 : h;
        }
        return Reflect.get(l, c, u);
      },
      getOwnPropertyDescriptor(l, c) {
        var u = Reflect.getOwnPropertyDescriptor(l, c);
        if (u && "value" in u) {
          var f = n.get(c);
          f && (u.value = s(f));
        } else if (u === void 0) {
          var d = n.get(c), h = d?.v;
          if (d !== void 0 && h !== Dt)
            return {
              enumerable: !0,
              configurable: !0,
              value: h,
              writable: !0
            };
        }
        return u;
      },
      has(l, c) {
        if (c === hr)
          return !0;
        var u = n.get(c), f = u !== void 0 && u.v !== Dt || Reflect.has(l, c);
        if (u !== void 0 || nt !== null && (!f || Oo(l, c)?.writable)) {
          u === void 0 && (u = a(() => {
            var h = f ? rt(l[c]) : Dt, g = /* @__PURE__ */ F(h);
            return g;
          }), n.set(c, u));
          var d = s(u);
          if (d === Dt)
            return !1;
        }
        return f;
      },
      set(l, c, u, f) {
        var d = n.get(c), h = c in l;
        if (r && c === "length")
          for (var g = u; g < /** @type {Source<number>} */
          d.v; g += 1) {
            var v = n.get(g + "");
            v !== void 0 ? m(v, Dt) : g in l && (v = a(() => /* @__PURE__ */ F(Dt)), n.set(g + "", v));
          }
        if (d === void 0)
          (!h || Oo(l, c)?.writable) && (d = a(() => /* @__PURE__ */ F(void 0)), m(d, rt(u)), n.set(c, d));
        else {
          h = d.v !== Dt;
          var w = a(() => rt(u));
          m(d, w);
        }
        var b = Reflect.getOwnPropertyDescriptor(l, c);
        if (b?.set && b.set.call(f, u), !h) {
          if (r && typeof c == "string") {
            var k = (
              /** @type {Source<number>} */
              n.get("length")
            ), P = Number(c);
            Number.isInteger(P) && P >= k.v && m(k, P + 1);
          }
          Ui(o);
        }
        return !0;
      },
      ownKeys(l) {
        s(o);
        var c = Reflect.ownKeys(l).filter((d) => {
          var h = n.get(d);
          return h === void 0 || h.v !== Dt;
        });
        for (var [u, f] of n)
          f.v !== Dt && !(u in l) && c.push(u);
        return c;
      },
      setPrototypeOf() {
        B5();
      }
    }
  );
}
function _h(t) {
  try {
    if (t !== null && typeof t == "object" && hr in t)
      return t[hr];
  } catch {
  }
  return t;
}
function Uu(t, e) {
  return Object.is(_h(t), _h(e));
}
var sn, Lv, Rv, Fv, Dv;
function lS() {
  if (sn === void 0) {
    sn = window, Lv = document, Rv = /Firefox/.test(navigator.userAgent);
    var t = Element.prototype, e = Node.prototype, n = Text.prototype;
    Fv = Oo(e, "firstChild").get, Dv = Oo(e, "nextSibling").get, ph(t) && (t[yc] = void 0, t[vv] = null, t[bc] = void 0, t.__e = void 0), ph(n) && (n[wc] = void 0);
  }
}
function pr(t = "") {
  return document.createTextNode(t);
}
// @__NO_SIDE_EFFECTS__
function po(t) {
  return (
    /** @type {TemplateNode | null} */
    Fv.call(t)
  );
}
// @__NO_SIDE_EFFECTS__
function rs(t) {
  return (
    /** @type {TemplateNode | null} */
    Dv.call(t)
  );
}
function I(t, e) {
  return /* @__PURE__ */ po(t);
}
function Fe(t, e = !1) {
  {
    var n = /* @__PURE__ */ po(t);
    return n instanceof Comment && n.data === "" ? /* @__PURE__ */ rs(n) : n;
  }
}
function le(t, e = !1) {
  return /* @__PURE__ */ po(t);
}
function y(t, e = 1, n = !1) {
  let r = t;
  for (; e--; )
    r = /** @type {TemplateNode} */
    /* @__PURE__ */ rs(r);
  return r;
}
function cS(t) {
  t.textContent = "";
}
function Nv() {
  return !1;
}
function uS(t, e, n) {
  return (
    /** @type {T extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[T] : Element} */
    n ? document.createElement(t, { is: n }) : document.createElement(t)
  );
}
function dS(t) {
  var e = nt;
  if (e === null)
    return ot.f |= Rr, t;
  if ((e.f & ei) === 0 && (e.f & Wo) === 0)
    throw t;
  qn(t, e);
}
function qn(t, e) {
  if (!(e !== null && (e.f & vn) !== 0)) {
    for (; e !== null; ) {
      if ((e.f & _c) !== 0 && (e.f & (vn | ta)) === 0) {
        if ((e.f & ei) === 0)
          throw t;
        try {
          e.b.error(t);
          return;
        } catch (n) {
          t = n;
        }
      }
      e = e.parent;
    }
    throw t;
  }
}
function fS(t) {
  nt === null && (ot === null && R5(), L5()), mr && z5();
}
function hS(t, e) {
  var n = e.last;
  n === null ? e.last = e.first = t : (n.next = t, t.prev = n, e.last = t);
}
function nr(t, e) {
  var n = nt;
  n !== null && (n.f & dn) !== 0 && (t |= dn);
  var r = {
    ctx: jt,
    deps: null,
    nodes: null,
    f: t | Bt | zn,
    first: null,
    fn: e,
    last: null,
    next: null,
    parent: n,
    b: n && n.b,
    prev: null,
    teardown: null,
    wv: 0,
    ac: null
  };
  Qe?.register_created_effect(r);
  var o = r;
  if ((t & Wo) !== 0)
    Ao !== null ? Ao.push(r) : Ur.ensure().schedule(r);
  else if (e !== null) {
    try {
      Jo(r);
    } catch (a) {
      throw Yt(r), a;
    }
    o.deps === null && o.teardown === null && o.nodes === null && o.first === o.last && // either `null`, or a singular child
    (o.f & ti) === 0 && (o = o.first, (t & Un) !== 0 && (t & uo) !== 0 && o !== null && (o.f |= uo));
  }
  if (o !== null && (o.parent = n, n !== null && hS(o, n), ot !== null && (ot.f & Vt) !== 0 && (t & vr) === 0)) {
    var i = (
      /** @type {Derived} */
      ot
    );
    (i.effects ??= []).push(o);
  }
  return r;
}
function Hu() {
  return ot !== null && !Wn;
}
function Aa(t) {
  const e = nr(Ta, null);
  return zt(e, Kt), e.teardown = t, e;
}
function ht(t) {
  fS();
  var e = (
    /** @type {Effect} */
    nt.f
  ), n = !ot && (e & Ln) !== 0 && jt !== null && !jt.i;
  if (n) {
    var r = (
      /** @type {ComponentContext} */
      jt
    );
    (r.e ??= []).push(t);
  } else
    return Bv(t);
}
function Bv(t) {
  return nr(Wo | x5, t);
}
function pS(t) {
  Ur.ensure();
  const e = nr(vr | ti, t);
  return (n = {}) => new Promise((r) => {
    n.outro ? ro(e, () => {
      Yt(e), r(void 0);
    }) : (Yt(e), r(void 0));
  });
}
function Pa(t) {
  return nr(Wo, t);
}
function gS(t) {
  return nr(zo | ti, t);
}
function ri(t, e = 0) {
  return nr(Ta | e, t);
}
function V(t, e = [], n = [], r = []) {
  xv(r, e, n, (o) => {
    nr(Ta, () => {
      t(...o.map(s));
    });
  });
}
function os(t, e = 0) {
  var n = nr(Un | e, t);
  return n;
}
function jv(t, e = 0) {
  var n = nr(Iu | e, t);
  return n;
}
function pn(t) {
  return nr(Ln | ti, t);
}
function Uv(t) {
  var e = t.teardown;
  if (e !== null) {
    const n = mr, r = ot;
    yh(!0), Rn(null);
    try {
      e.call(null);
    } catch (o) {
      qn(o, t.parent);
    } finally {
      yh(n), Rn(r);
    }
  }
}
function Wu(t, e = !1) {
  var n = t.first;
  for (t.first = t.last = null; n !== null; ) {
    const o = n.ac;
    o !== null && ni(() => {
      o.abort(ns);
    });
    var r = n.next;
    (n.f & vr) !== 0 ? n.parent = null : Yt(n, e), n = r;
  }
}
function vS(t) {
  for (var e = t.first; e !== null; ) {
    var n = e.next;
    (e.f & Ln) === 0 && Yt(e), e = n;
  }
}
function Yt(t, e = !0) {
  var n = !1;
  (e || (t.f & S5) !== 0) && t.nodes !== null && t.nodes.end !== null && (mS(
    t.nodes.start,
    /** @type {TemplateNode} */
    t.nodes.end
  ), n = !0), t.f |= ta, Wu(t, e && !n), Yi(t, 0);
  var r = t.nodes && t.nodes.t;
  if (r !== null)
    for (const i of r)
      i.stop();
  Uv(t), t.f ^= ta, t.f |= vn;
  var o = t.parent;
  o !== null && o.first !== null && Hv(t), t.next = t.prev = t.teardown = t.ctx = t.deps = t.fn = t.nodes = t.ac = t.b = null;
}
function mS(t, e) {
  for (; t !== null; ) {
    var n = t === e ? null : /* @__PURE__ */ rs(t);
    t.remove(), t = n;
  }
}
function Hv(t) {
  var e = t.parent, n = t.prev, r = t.next;
  n !== null && (n.next = r), r !== null && (r.prev = n), e !== null && (e.first === t && (e.first = r), e.last === t && (e.last = n));
}
function ro(t, e, n = !0) {
  var r = [];
  t.f |= Mu, Wv(t, r, !0);
  var o = () => {
    n && Yt(t), e && e();
  }, i = r.length;
  if (i > 0) {
    var a = () => --i || o();
    for (var l of r)
      l.out(a);
  } else
    o();
}
function Wv(t, e, n) {
  if ((t.f & dn) === 0) {
    t.f ^= dn;
    var r = t.nodes && t.nodes.t;
    if (r !== null)
      for (const l of r)
        (l.is_global || n) && e.push(l);
    for (var o = t.first; o !== null; ) {
      var i = o.next;
      if ((o.f & vr) === 0) {
        var a = (o.f & uo) !== 0 || // If this is a branch effect without a block effect parent,
        // it means the parent block effect was pruned. In that case,
        // transparency information was transferred to the branch effect.
        (o.f & Ln) !== 0 && (t.f & Un) !== 0;
        Wv(o, e, a ? n : !1);
      }
      o = i;
    }
  }
}
function sa(t) {
  t.f &= ~Mu, Zv(t, !0);
}
function Zv(t, e) {
  if ((t.f & Mu) === 0 && (t.f & dn) !== 0) {
    t.f ^= dn, (t.f & Kt) === 0 && (zt(t, Bt), Ur.ensure().schedule(t));
    for (var n = t.first; n !== null; ) {
      var r = n.next, o = (n.f & uo) !== 0 || (n.f & Ln) !== 0;
      Zv(n, o ? e : !1), n = r;
    }
    var i = t.nodes && t.nodes.t;
    if (i !== null)
      for (const a of i)
        (a.is_global || e) && a.in();
  }
}
function Zu(t, e) {
  if (t.nodes)
    for (var n = t.nodes.start, r = t.nodes.end; n !== null; ) {
      var o = n === r ? null : /* @__PURE__ */ rs(n);
      e.append(n), n = o;
    }
}
let Us = !1, mr = !1;
function yh(t) {
  mr = t;
}
let ot = null, Wn = !1;
function Rn(t) {
  ot = t;
}
let nt = null;
function tr(t) {
  nt = t;
}
let er = null;
function Kv(t) {
  ot !== null && (er ??= /* @__PURE__ */ new Set()).add(t);
}
let gn = null, bn = 0, An = null;
function _S(t) {
  An = t;
}
let Jv = 1, eo = 0, oo = eo;
function bh(t) {
  oo = t;
}
function Vv() {
  return ++Jv;
}
function is(t) {
  var e = t.f;
  if ((e & Bt) !== 0)
    return !0;
  if (e & Vt && (t.f &= ~fo), (e & Zn) !== 0) {
    for (var n = (
      /** @type {Value[]} */
      t.deps
    ), r = n.length, o = 0; o < r; o++) {
      var i = n[o];
      if (is(
        /** @type {Derived} */
        i
      ) && Cv(
        /** @type {Derived} */
        i
      ), i.wv > t.wv)
        return !0;
    }
    (e & zn) !== 0 && // During time traveling we don't want to reset the status so that
    // traversal of the graph in the other batches still happens
    Hn === null && zt(t, Kt);
  }
  return !1;
}
function Gv(t, e, n = !0) {
  var r = t.reactions;
  if (r !== null && !(er !== null && er.has(t)))
    for (var o = 0; o < r.length; o++) {
      var i = r[o];
      (i.f & Vt) !== 0 ? Gv(
        /** @type {Derived} */
        i,
        e,
        !1
      ) : e === i && (n ? zt(i, Bt) : (i.f & Kt) !== 0 && zt(i, Zn), ju(
        /** @type {Effect} */
        i
      ));
    }
}
function qv(t) {
  var e = gn, n = bn, r = An, o = ot, i = er, a = jt, l = Wn, c = oo, u = t.f;
  gn = /** @type {null | Value[]} */
  null, bn = 0, An = null, ot = (u & (Ln | vr)) === 0 ? t : null, er = null, Zo(t.ctx), Wn = !1, oo = ++eo, t.ac !== null && (ni(() => {
    t.ac.abort(ns);
  }), t.ac = null);
  try {
    t.f |= ra;
    var f = (
      /** @type {Function} */
      t.fn
    ), d = f();
    t.f |= ei;
    var h = wh(t);
    if (bv() && An !== null && !Wn && h !== null && (t.f & (Vt | Zn | Bt)) === 0)
      for (var g = 0; g < /** @type {Source[]} */
      An.length; g++)
        Gv(
          An[g],
          /** @type {Effect} */
          t
        );
    if (o !== null && o !== t) {
      if (eo++, o.deps !== null)
        for (let v = 0; v < n; v += 1)
          o.deps[v].rv = eo;
      if (e !== null)
        for (const v of e)
          v.rv = eo;
      An !== null && (r === null ? r = An : r.push(.../** @type {Source[]} */
      An));
    }
    return (t.f & Rr) !== 0 && (t.f ^= Rr), d;
  } catch (v) {
    return wh(t), dS(v);
  } finally {
    t.f ^= ra, gn = e, bn = n, An = r, ot = o, er = i, Zo(a), Wn = l, oo = c;
  }
}
function wh(t) {
  var e = t.deps, n = Qe?.is_fork;
  if (gn !== null) {
    var r;
    if (n || Yi(t, bn), e !== null && bn > 0)
      for (e.length = bn + gn.length, r = 0; r < gn.length; r++)
        e[bn + r] = gn[r];
    else
      t.deps = e = gn;
    if (Hu() && (t.f & zn) !== 0)
      for (r = bn; r < e.length; r++)
        (e[r].reactions ??= []).push(t);
  } else !n && e !== null && bn < e.length && (Yi(t, bn), e.length = bn);
  return e;
}
function yS(t, e) {
  let n = e.reactions;
  if (n !== null) {
    var r = _5.call(n, t);
    if (r !== -1) {
      var o = n.length - 1;
      o === 0 ? n = e.reactions = null : (n[r] = n[o], n.pop());
    }
  }
  if (n === null && (e.f & Vt) !== 0 && // Destroying a child effect while updating a parent effect can cause a dependency to appear
  // to be unused, when in fact it is used by the currently-updating parent. Checking `new_deps`
  // allows us to skip the expensive work of disconnecting and immediately reconnecting it
  (gn === null || !ea.call(gn, e))) {
    var i = (
      /** @type {Derived} */
      e
    );
    (i.f & zn) !== 0 && (i.f ^= zn, i.f &= ~fo), i.v !== Dt && Ru(i), i.ac !== null && ni(() => {
      i.ac.abort(ns), i.ac = null, zt(i, Bt);
    }), nS(i), Yi(i, 0);
  }
}
function Yi(t, e) {
  var n = t.deps;
  if (n !== null)
    for (var r = e; r < n.length; r++)
      yS(t, n[r]);
}
function Jo(t) {
  var e = t.f;
  if ((e & vn) === 0) {
    zt(t, Kt);
    var n = nt, r = Us;
    nt = t, Us = (e & (Ln | vr)) === 0;
    try {
      (e & (Un | Iu)) !== 0 ? vS(t) : Wu(t), Uv(t);
      var o = qv(t);
      t.teardown = typeof o == "function" ? o : null, t.wv = Jv;
      var i;
      dv && H5 && (t.f & Bt) !== 0 && t.deps;
    } finally {
      Us = r, nt = n;
    }
  }
}
async function Hr() {
  await Promise.resolve(), oS();
}
function s(t) {
  var e = t.f, n = (e & Vt) !== 0;
  if (ot !== null && !Wn) {
    var r = nt !== null && (nt.f & vn) !== 0;
    if (!r && (er === null || !er.has(t))) {
      var o = ot.deps;
      if ((ot.f & ra) !== 0)
        t.rv < eo && (t.rv = eo, gn === null && o !== null && o[bn] === t ? bn++ : gn === null ? gn = [t] : gn.push(t));
      else {
        ot.deps ??= [], ea.call(ot.deps, t) || ot.deps.push(t);
        var i = t.reactions;
        i === null ? t.reactions = [ot] : ea.call(i, ot) || i.push(ot);
      }
    }
  }
  if (mr && $n.has(t))
    return $n.get(t);
  if (n) {
    var a = (
      /** @type {Derived} */
      t
    );
    if (mr) {
      var l = a.v;
      return ((a.f & Kt) === 0 && a.reactions !== null || Xv(a)) && (l = Nu(a)), $n.set(a, l), l;
    }
    var c = (a.f & zn) === 0 && !Wn && ot !== null && (Us || (ot.f & zn) !== 0), u = (a.f & ei) === 0;
    is(a) && (c && (a.f |= zn), Cv(a)), c && !u && (Av(a), Yv(a));
  }
  if (Hn?.has(t))
    return Hn.get(t);
  if ((t.f & Rr) !== 0)
    throw t.v;
  return t.v;
}
function Yv(t) {
  if (t.f |= zn, t.deps !== null)
    for (const e of t.deps)
      (e.reactions ??= []).push(t), (e.f & Vt) !== 0 && (e.f & zn) === 0 && (Av(
        /** @type {Derived} */
        e
      ), Yv(
        /** @type {Derived} */
        e
      ));
}
function Xv(t) {
  if (t.v === Dt) return !0;
  if (t.deps === null) return !1;
  for (const e of t.deps)
    if ($n.has(e) || (e.f & Vt) !== 0 && Xv(
      /** @type {Derived} */
      e
    ))
      return !0;
  return !1;
}
function rn(t) {
  var e = Wn;
  try {
    return Wn = !0, t();
  } finally {
    Wn = e;
  }
}
function bS(t) {
  if (!(typeof t != "object" || !t || t instanceof EventTarget)) {
    if (hr in t)
      xc(t);
    else if (!Array.isArray(t))
      for (let e in t) {
        const n = t[e];
        typeof n == "object" && n && hr in n && xc(n);
      }
  }
}
function xc(t, e = /* @__PURE__ */ new Set()) {
  if (typeof t == "object" && t !== null && // We don't want to traverse DOM elements
  !(t instanceof EventTarget) && !e.has(t)) {
    e.add(t), t instanceof Date && t.getTime();
    for (let r in t)
      try {
        xc(t[r], e);
      } catch {
      }
    const n = Pu(t);
    if (n !== Object.prototype && n !== Array.prototype && n !== Map.prototype && n !== Set.prototype && n !== Date.prototype) {
      const r = hv(n);
      for (let o in r) {
        const i = r[o].get;
        if (i)
          try {
            i.call(t);
          } catch {
          }
      }
    }
  }
}
const Ei = /* @__PURE__ */ Symbol("events"), Qv = /* @__PURE__ */ new Set(), Ec = /* @__PURE__ */ new Set();
function $v(t, e, n, r = {}) {
  function o(i) {
    if (r.capture || Tc.call(e, i), !i.cancelBubble)
      return ni(() => n?.call(this, i));
  }
  return t.startsWith("pointer") || t.startsWith("touch") || t === "wheel" ? Mn(() => {
    e.addEventListener(t, o, r);
  }) : e.addEventListener(t, o, r), o;
}
function Je(t, e, n, r, o) {
  var i = { capture: r, passive: o }, a = $v(t, e, n, i);
  (e === document.body || // @ts-ignore
  e === window || // @ts-ignore
  e === document || // Firefox has quirky behavior, it can happen that we still get "canplay" events when the element is already removed
  e instanceof HTMLMediaElement) && Aa(() => {
    e.removeEventListener(t, a, i);
  });
}
function O(t, e, n) {
  (e[Ei] ??= {})[t] = n;
}
function $e(t) {
  for (var e = 0; e < t.length; e++)
    Qv.add(t[e]);
  for (var n of Ec)
    n(t);
}
let Pl = null, Il = !1;
function Tc(t) {
  var e = this, n = (
    /** @type {Node} */
    e.ownerDocument
  ), r = t.type, o = t.composedPath?.() || [], i = (
    /** @type {null | Element} */
    o[0] || t.target
  );
  Pl = t, Il || (Il = !0, setTimeout(() => {
    Il = !1, Pl = null;
  }));
  var a = 0, l = Pl === t && t[Ei];
  if (l) {
    var c = o.indexOf(l);
    if (c !== -1 && (e === document || e === /** @type {any} */
    window)) {
      t[Ei] = e;
      return;
    }
    var u = o.indexOf(e);
    if (u === -1)
      return;
    c <= u && (a = c);
  }
  if (i = /** @type {Element} */
  o[a] || t.target, i !== e) {
    fv(t, "currentTarget", {
      configurable: !0,
      get() {
        return i || n;
      }
    });
    var f = ot, d = nt;
    Rn(null), tr(null);
    try {
      for (var h, g = []; i !== null && i !== e; ) {
        try {
          var v = i[Ei]?.[r];
          v != null && (!/** @type {any} */
          i.disabled || // DOM could've been updated already by the time this is reached, so we check this as well
          // -> the target could not have been disabled because it emits the event in the first place
          t.target === i) && v.call(i, t);
        } catch (w) {
          h ? g.push(w) : h = w;
        }
        if (t.cancelBubble) break;
        a++, i = a < o.length ? (
          /** @type {Element} */
          o[a]
        ) : null;
      }
      if (h) {
        for (let w of g)
          queueMicrotask(() => {
            throw w;
          });
        throw h;
      }
    } finally {
      t[Ei] = e, delete t.currentTarget, Rn(f), tr(d);
    }
  }
}
const wS = (
  // We gotta write it like this because after downleveling the pure comment may end up in the wrong location
  globalThis?.window?.trustedTypes && /* @__PURE__ */ globalThis.window.trustedTypes.createPolicy("svelte-trusted-html", {
    /** @param {string} html */
    createHTML: (t) => t
  })
);
function kS(t) {
  return (
    /** @type {string} */
    wS?.createHTML(t) ?? t
  );
}
function em(t) {
  var e = uS("template");
  return e.innerHTML = kS(t.replaceAll("<!>", "<!---->")), e.content;
}
function Xi(t, e) {
  var n = (
    /** @type {Effect} */
    nt
  );
  n.nodes === null && (n.nodes = { start: t, end: e, a: null, t: null });
}
// @__NO_SIDE_EFFECTS__
function L(t, e) {
  var n = (e & p5) !== 0, r = (e & g5) !== 0, o, i = !t.startsWith("<!>");
  return () => {
    o === void 0 && (o = em(i ? t : "<!>" + t), n || (o = /** @type {TemplateNode} */
    /* @__PURE__ */ po(o)));
    var a = (
      /** @type {TemplateNode} */
      r || Rv ? document.importNode(o, !0) : o.cloneNode(!0)
    );
    if (n) {
      var l = (
        /** @type {TemplateNode} */
        /* @__PURE__ */ po(a)
      ), c = (
        /** @type {TemplateNode} */
        a.lastChild
      );
      Xi(l, c);
    } else
      Xi(a, a);
    return a;
  };
}
// @__NO_SIDE_EFFECTS__
function SS(t, e, n = "svg") {
  var r = !t.startsWith("<!>"), o = `<${n}>${r ? t : "<!>" + t}</${n}>`, i;
  return () => {
    if (!i) {
      var a = (
        /** @type {DocumentFragment} */
        em(o)
      ), l = (
        /** @type {Element} */
        /* @__PURE__ */ po(a)
      );
      i = /** @type {Element} */
      /* @__PURE__ */ po(l);
    }
    var c = (
      /** @type {TemplateNode} */
      i.cloneNode(!0)
    );
    return Xi(c, c), c;
  };
}
// @__NO_SIDE_EFFECTS__
function Sn(t, e) {
  return /* @__PURE__ */ SS(t, e, "svg");
}
function kh(t = "") {
  {
    var e = pr(t + "");
    return Xi(e, e), e;
  }
}
function un() {
  var t = document.createDocumentFragment(), e = document.createComment(""), n = pr();
  return t.append(e, n), Xi(e, n), t;
}
function A(t, e) {
  t !== null && t.before(
    /** @type {Node} */
    e
  );
}
function xS(t) {
  return t.endsWith("capture") && t !== "gotpointercapture" && t !== "lostpointercapture";
}
const ES = [
  "beforeinput",
  "click",
  "change",
  "dblclick",
  "contextmenu",
  "focusin",
  "focusout",
  "input",
  "keydown",
  "keyup",
  "mousedown",
  "mousemove",
  "mouseout",
  "mouseover",
  "mouseup",
  "pointerdown",
  "pointermove",
  "pointerout",
  "pointerover",
  "pointerup",
  "touchend",
  "touchmove",
  "touchstart"
];
function TS(t) {
  return ES.includes(t);
}
const CS = {
  // no `class: 'className'` because we handle that separately
  formnovalidate: "formNoValidate",
  ismap: "isMap",
  nomodule: "noModule",
  playsinline: "playsInline",
  readonly: "readOnly",
  defaultvalue: "defaultValue",
  defaultchecked: "defaultChecked",
  srcobject: "srcObject",
  novalidate: "noValidate",
  allowfullscreen: "allowFullscreen",
  disablepictureinpicture: "disablePictureInPicture",
  disableremoteplayback: "disableRemotePlayback"
};
function AS(t) {
  return t = t.toLowerCase(), CS[t] ?? t;
}
const PS = ["touchstart", "touchmove"];
function IS(t) {
  return PS.includes(t);
}
function MS(t) {
  let e = 0, n = ho(0), r;
  return () => {
    Hu() && (s(n), ri(() => (e === 0 && (r = rn(() => t(() => Ui(n)))), e += 1, () => {
      Mn(() => {
        e -= 1, e === 0 && (r?.(), r = void 0, Ui(n));
      });
    })));
  };
}
var OS = uo | ti;
function zS(t, e, n, r) {
  new LS(t, e, n, r);
}
class LS {
  /** @type {Boundary | null} */
  parent;
  is_pending = !1;
  /**
   * API-level transformError transform function. Transforms errors before they reach the `failed` snippet.
   * Inherited from parent boundary, or defaults to identity.
   * @type {(error: unknown) => unknown}
   */
  transform_error;
  /** @type {TemplateNode} */
  #t;
  /** @type {TemplateNode | null} */
  #s = null;
  /** @type {BoundaryProps} */
  #e;
  /** @type {((anchor: Node) => void)} */
  #l;
  /** @type {Effect} */
  #r;
  /** @type {Effect | null} */
  #i = null;
  /** @type {Effect | null} */
  #n = null;
  /** @type {Effect | null} */
  #a = null;
  /** @type {DocumentFragment | null} */
  #o = null;
  #g = 0;
  #c = 0;
  #u = !1;
  /** @type {Set<Effect>} */
  #f = /* @__PURE__ */ new Set();
  /** @type {Set<Effect>} */
  #v = /* @__PURE__ */ new Set();
  /**
   * A source containing the number of pending async deriveds/expressions.
   * Only created if `$effect.pending()` is used inside the boundary,
   * otherwise updating the source results in needless `Batch.ensure()`
   * calls followed by no-op flushes
   * @type {Source<number> | null}
   */
  #d = null;
  #y = MS(() => (this.#d = ho(this.#g), () => {
    this.#d = null;
  }));
  /**
   * @param {TemplateNode} node
   * @param {BoundaryProps} props
   * @param {((anchor: Node) => void)} children
   * @param {((error: unknown) => unknown) | undefined} [transform_error]
   */
  constructor(e, n, r, o) {
    this.#t = e, this.#e = n, this.#l = (i) => {
      var a = (
        /** @type {Effect} */
        nt
      );
      a.b = this, a.f |= _c, r(i);
    }, this.parent = /** @type {Effect} */
    nt.b, this.transform_error = o ?? this.parent?.transform_error ?? ((i) => i), this.#r = os(() => {
      this.#h();
    }, OS);
  }
  #m() {
    try {
      this.#i = pn(() => this.#l(this.#t));
    } catch (e) {
      this.error(e);
    }
  }
  /**
   * @param {unknown} error The deserialized error from the server's hydration comment
   */
  #w(e) {
    const n = this.#e.failed, { reset: r, invoke_onerror: o } = this.#b(e);
    Mn(o), n && (this.#a = pn(() => {
      n(
        this.#t,
        () => e,
        () => r
      );
    }));
  }
  /**
   * Creates the `reset` function for a failed boundary, along with a function
   * that invokes `onerror` with it (if provided)
   * @param {unknown} error
   * @returns {{ reset: () => void, invoke_onerror: () => void }}
   */
  #b(e) {
    var n = !1, r = !1;
    const o = () => {
      if (n) {
        P5();
        return;
      }
      n = !0, r && U5(), this.#a !== null && ro(this.#a, () => {
        this.#a = null;
      }), this.#p(() => {
        this.#h();
      });
    };
    return { reset: o, invoke_onerror: () => {
      try {
        r = !0, this.#e.onerror?.(e, o), r = !1;
      } catch (a) {
        qn(a, this.#r && this.#r.parent);
      }
    } };
  }
  #k() {
    const e = this.#e.pending;
    e && (this.is_pending = !0, this.#n = pn(() => e(this.#t)), Mn(() => {
      var n = this.#o = document.createDocumentFragment(), r = pr(), o = !1;
      if (n.append(r), this.#i = this.#p(() => {
        try {
          return pn(() => this.#l(r));
        } catch (i) {
          try {
            this.error(i), o = !0;
          } catch (a) {
            qn(a, this.#r.parent);
          }
          return null;
        }
      }), this.#i === null) {
        this.#o = null, o && this.#_(
          /** @type {Batch} */
          Qe
        );
        return;
      }
      this.#c === 0 && (this.#t.before(n), this.#o = null, ro(
        /** @type {Effect} */
        this.#n,
        () => {
          this.#n = null;
        }
      ), this.#_(
        /** @type {Batch} */
        Qe
      ));
    }));
  }
  #h() {
    try {
      if (this.is_pending = this.has_pending_snippet(), this.#c = 0, this.#g = 0, this.#i = pn(() => {
        this.#l(this.#t);
      }), this.#c > 0) {
        var e = this.#o = document.createDocumentFragment();
        Zu(this.#i, e);
        const n = (
          /** @type {(anchor: Node) => void} */
          this.#e.pending
        );
        this.#n = pn(() => n(this.#t));
      } else
        this.#_(
          /** @type {Batch} */
          Qe
        );
    } catch (n) {
      this.error(n);
    }
  }
  /**
   * @param {Batch} batch
   */
  #_(e) {
    this.is_pending = !1, e.transfer_effects(this.#f, this.#v);
  }
  /**
   * Defer an effect inside a pending boundary until the boundary resolves
   * @param {Effect} effect
   */
  defer_effect(e) {
    Sv(e, this.#f, this.#v);
  }
  /**
   * Returns `false` if the effect exists inside a boundary whose pending snippet is shown
   * @returns {boolean}
   */
  is_rendered() {
    return !this.is_pending && (!this.parent || this.parent.is_rendered());
  }
  has_pending_snippet() {
    return !!this.#e.pending;
  }
  /**
   * @template T
   * @param {() => T} fn
   */
  #p(e) {
    var n = nt, r = ot, o = jt;
    tr(this.#r), Rn(this.#r), Zo(this.#r.ctx);
    try {
      return Ur.ensure(), e();
    } finally {
      tr(n), Rn(r), Zo(o);
    }
  }
  /**
   * Updates the pending count associated with the currently visible pending snippet,
   * if any, such that we can replace the snippet with content once work is done
   * @param {1 | -1} d
   * @param {Batch} batch
   */
  #S(e, n) {
    if (!this.has_pending_snippet()) {
      this.parent && this.parent.#S(e, n);
      return;
    }
    this.#c += e, this.#c === 0 && (this.#_(n), this.#n && ro(this.#n, () => {
      this.#n = null;
    }), this.#o && (this.#t.before(this.#o), this.#o = null));
  }
  /**
   * Update the source that powers `$effect.pending()` inside this boundary,
   * and controls when the current `pending` snippet (if any) is removed.
   * Do not call from inside the class
   * @param {1 | -1} d
   * @param {Batch} batch
   */
  update_pending_count(e, n) {
    this.#S(e, n), this.#g += e, !(!this.#d || this.#u) && (this.#u = !0, Mn(() => {
      this.#u = !1, this.#d && Ko(this.#d, this.#g);
    }));
  }
  get_effect_pending() {
    return this.#y(), s(
      /** @type {Source<number>} */
      this.#d
    );
  }
  /** @param {unknown} error */
  error(e) {
    if (!this.#e.onerror && !this.#e.failed)
      throw e;
    Qe?.is_fork ? (this.#i && Qe.skip_effect(this.#i), this.#n && Qe.skip_effect(this.#n), this.#a && Qe.skip_effect(this.#a), Qe.oncommit(() => {
      this.#x(e);
    })) : this.#x(e);
  }
  /**
   * @param {unknown} error
   */
  #x(e) {
    this.#i && (Yt(this.#i), this.#i = null), this.#n && (Yt(this.#n), this.#n = null), this.#a && (Yt(this.#a), this.#a = null);
    let n = this.#e.failed;
    const r = (o) => {
      const { reset: i, invoke_onerror: a } = this.#b(o);
      a(), n && (this.#a = this.#p(() => {
        try {
          return pn(() => {
            var l = (
              /** @type {Effect} */
              nt
            );
            l.b = this, l.f |= _c, n(
              this.#t,
              () => o,
              () => i
            );
          });
        } catch (l) {
          return qn(
            l,
            /** @type {Effect} */
            this.#r.parent
          ), null;
        }
      }));
    };
    Mn(() => {
      var o;
      try {
        o = this.transform_error(e);
      } catch (i) {
        qn(i, this.#r && this.#r.parent);
        return;
      }
      o !== null && typeof o == "object" && typeof /** @type {any} */
      o.then == "function" ? o.then(
        r,
        /** @param {unknown} e */
        (i) => qn(i, this.#r && this.#r.parent)
      ) : r(o);
    });
  }
}
function ce(t, e) {
  var n = e == null ? "" : typeof e == "object" ? `${e}` : e;
  n !== /** @type {any} */
  (t[wc] ??= t.nodeValue) && (t[wc] = n, t.nodeValue = `${n}`);
}
function RS(t, e) {
  return FS(t, e);
}
const Ts = /* @__PURE__ */ new Map();
function FS(t, { target: e, anchor: n, props: r = {}, events: o, context: i, intro: a = !0, transformError: l }) {
  lS();
  var c = void 0, u = pS(() => {
    var f = n ?? e.appendChild(pr());
    zS(
      /** @type {TemplateNode} */
      f,
      {
        pending: () => {
        }
      },
      (g) => {
        Ve({});
        var v = (
          /** @type {ComponentContext} */
          jt
        );
        i && (v.c = i), o && (r.$$events = o), c = t(g, r) || Lu(), Ge();
      },
      l
    );
    var d = /* @__PURE__ */ new Set(), h = (g) => {
      for (var v = 0; v < g.length; v++) {
        var w = g[v];
        if (!d.has(w)) {
          d.add(w);
          var b = IS(w);
          for (const x of [e, document]) {
            var k = Ts.get(x);
            k === void 0 && (k = /* @__PURE__ */ new Map(), Ts.set(x, k));
            var P = k.get(w);
            P === void 0 ? (x.addEventListener(w, Tc, { passive: b }), k.set(w, 1)) : k.set(w, P + 1);
          }
        }
      }
    };
    return h(Ea(Qv)), Ec.add(h), () => {
      for (var g of d)
        for (const b of [e, document]) {
          var v = (
            /** @type {Map<string, number>} */
            Ts.get(b)
          ), w = (
            /** @type {number} */
            v.get(g)
          );
          --w == 0 ? (b.removeEventListener(g, Tc), v.delete(g), v.size === 0 && Ts.delete(b)) : v.set(g, w);
        }
      Ec.delete(h), f !== n && f.parentNode?.removeChild(f);
    };
  });
  return Cc.set(c, u), c;
}
let Cc = /* @__PURE__ */ new WeakMap();
function DS(t, e) {
  const n = Cc.get(t);
  return n ? (Cc.delete(t), n(e)) : Promise.resolve();
}
class Ku {
  /** @type {TemplateNode} */
  anchor;
  /** @type {Map<Batch, Key>} */
  #t = /* @__PURE__ */ new Map();
  /**
   * Map of keys to effects that are currently rendered in the DOM.
   * These effects are visible and actively part of the document tree.
   * Example:
   * ```
   * {#if condition}
   * 	foo
   * {:else}
   * 	bar
   * {/if}
   * ```
   * Can result in the entries `true->Effect` and `false->Effect`
   * @type {Map<Key, Effect>}
   */
  #s = /* @__PURE__ */ new Map();
  /**
   * Similar to #onscreen with respect to the keys, but contains branches that are not yet
   * in the DOM, because their insertion is deferred.
   * @type {Map<Key, Branch>}
   */
  #e = /* @__PURE__ */ new Map();
  /**
   * Keys of effects that are currently outroing
   * @type {Set<Key>}
   */
  #l = /* @__PURE__ */ new Set();
  /**
   * Whether to pause (i.e. outro) on change, or destroy immediately.
   * This is necessary for `<svelte:element>`
   */
  #r = !0;
  /**
   * @param {TemplateNode} anchor
   * @param {boolean} transition
   */
  constructor(e, n = !0) {
    this.anchor = e, this.#r = n;
  }
  /**
   * @param {Batch} batch
   */
  #i = (e) => {
    if (this.#t.has(e)) {
      var n = (
        /** @type {Key} */
        this.#t.get(e)
      ), r = this.#s.get(n);
      if (r)
        sa(r), this.#l.delete(n);
      else {
        var o = this.#e.get(n);
        o && (sa(o.effect), this.#s.set(n, o.effect), this.#e.delete(n), o.fragment.lastChild.remove(), this.anchor.before(o.fragment), r = o.effect);
      }
      for (const [i, a] of this.#t) {
        if (this.#t.delete(i), i === e)
          break;
        const l = this.#e.get(a);
        l && (Yt(l.effect), this.#e.delete(a));
      }
      for (const [i, a] of this.#s) {
        if (i === n || this.#l.has(i)) continue;
        const l = () => {
          if (Array.from(this.#t.values()).includes(i)) {
            var u = document.createDocumentFragment();
            Zu(a, u), u.append(pr()), this.#e.set(i, { effect: a, fragment: u });
          } else
            Yt(a);
          this.#l.delete(i), this.#s.delete(i);
        };
        this.#r || !r ? (this.#l.add(i), ro(a, l, !1)) : l();
      }
    }
  };
  /**
   * @param {Batch} batch
   */
  #n = (e) => {
    this.#t.delete(e);
    const n = Array.from(this.#t.values());
    for (const [r, o] of this.#e)
      n.includes(r) || (Yt(o.effect), this.#e.delete(r));
  };
  /**
   *
   * @param {any} key
   * @param {null | ((target: TemplateNode) => void)} fn
   */
  ensure(e, n) {
    var r = (
      /** @type {Batch} */
      Qe
    ), o = Nv();
    if (n && !this.#s.has(e) && !this.#e.has(e))
      if (o) {
        var i = document.createDocumentFragment(), a = pr();
        i.append(a), this.#e.set(e, {
          effect: pn(() => n(a)),
          fragment: i
        });
      } else
        this.#s.set(
          e,
          pn(() => n(this.anchor))
        );
    if (this.#t.set(r, e), o) {
      for (const [l, c] of this.#s)
        l === e ? r.unskip_effect(c) : r.skip_effect(c);
      for (const [l, c] of this.#e)
        l === e ? r.unskip_effect(c.effect) : r.skip_effect(c.effect);
      r.oncommit(this.#i), r.ondiscard(this.#n);
    } else
      this.#i(r);
  }
}
function tm(t, e, ...n) {
  var r = new Ku(t);
  os(() => {
    const o = e() ?? null;
    r.ensure(o, o && ((i) => o(i, ...n)));
  }, uo);
}
function Ut(t) {
  jt === null && Ou(), ht(() => {
    const e = rn(t);
    if (typeof e == "function") return (
      /** @type {() => void} */
      e
    );
  });
}
function oi(t) {
  jt === null && Ou(), Ut(() => () => rn(t));
}
function j(t, e, n = !1) {
  var r = new Ku(t), o = n ? uo : 0;
  function i(a, l) {
    r.ensure(a, l);
  }
  os(() => {
    var a = !1;
    e((l, c = 0) => {
      a = !0, i(c, l);
    }), a || i(-1, null);
  }, o);
}
const NS = /* @__PURE__ */ Symbol("NaN");
function Sh(t, e, n) {
  var r = new Ku(t);
  os(() => {
    var o = e();
    o !== o && (o = /** @type {any} */
    NS), r.ensure(o, n);
  });
}
function Lo(t, e) {
  return e;
}
function BS(t, e, n) {
  for (var r = [], o = e.length, i, a = e.length, l = 0; l < o; l++) {
    let d = e[l];
    ro(
      d,
      () => {
        if (i) {
          if (i.pending.delete(d), i.done.add(d), i.pending.size === 0) {
            var h = (
              /** @type {Set<EachOutroGroup>} */
              t.outrogroups
            );
            Ac(t, Ea(i.done)), h.delete(i), h.size === 0 && (t.outrogroups = null);
          }
        } else
          a -= 1;
      },
      !1
    );
  }
  if (a === 0) {
    var c = r.length === 0 && n !== null && t.pending.size === 0;
    if (c) {
      var u = (
        /** @type {Element} */
        n
      ), f = (
        /** @type {Element} */
        u.parentNode
      );
      cS(f), f.append(u), t.items.clear();
    }
    Ac(t, e, !c);
  } else
    i = {
      pending: new Set(e),
      done: /* @__PURE__ */ new Set()
    }, (t.outrogroups ??= /* @__PURE__ */ new Set()).add(i);
}
function Ac(t, e, n = !0) {
  var r;
  if (t.pending.size > 0) {
    r = /* @__PURE__ */ new Set();
    for (const a of t.pending.values())
      for (const l of a)
        r.add(
          /** @type {EachItem} */
          t.items.get(l).e
        );
  }
  for (var o = 0; o < e.length; o++) {
    var i = e[o];
    if (r?.has(i)) {
      i.f |= Qn;
      const a = document.createDocumentFragment();
      Zu(i, a);
    } else
      Yt(e[o], n);
  }
}
var xh;
function De(t, e, n, r, o, i = null) {
  var a = t, l = /* @__PURE__ */ new Map(), c = (e & uv) !== 0;
  if (c) {
    var u = (
      /** @type {Element} */
      t
    );
    a = u.appendChild(pr());
  }
  var f = null, d = /* @__PURE__ */ Tv(() => {
    var x = n();
    return (
      /** @type {V[]} */
      xa(x) ? x : x == null ? [] : Ea(x)
    );
  }), h, g = /* @__PURE__ */ new Map(), v = !0;
  function w(x) {
    (P.effect.f & vn) === 0 && (P.pending.delete(x), P.fallback = f, jS(P, h, a, e, r), f !== null && (h.length === 0 ? (f.f & Qn) === 0 ? sa(f) : (f.f ^= Qn, Ti(f, null, a)) : ro(f, () => {
      f = null;
    })));
  }
  function b(x) {
    P.pending.delete(x);
  }
  var k = os(() => {
    h = /** @type {V[]} */
    s(d);
    for (var x = h.length, E = /* @__PURE__ */ new Set(), S = (
      /** @type {Batch} */
      Qe
    ), T = Nv(), M = 0; M < x; M += 1) {
      var B = h[M], N = r(B, M), D = v ? null : l.get(N);
      D ? (D.v && Ko(D.v, B), D.i && Ko(D.i, M), T && S.unskip_effect(D.e)) : (D = US(
        l,
        v ? a : xh ??= pr(),
        B,
        N,
        M,
        o,
        e,
        n
      ), v || (D.e.f |= Qn), l.set(N, D)), E.add(N);
    }
    if (x === 0 && i && !f && (v ? f = pn(() => i(a)) : (f = pn(() => i(xh ??= pr())), f.f |= Qn)), x > E.size && O5(), !v)
      if (g.set(S, E), T) {
        for (const [W, se] of l)
          E.has(W) || S.skip_effect(se.e);
        S.oncommit(w), S.ondiscard(b);
      } else
        w(S);
    s(d);
  }), P = { effect: k, items: l, pending: g, outrogroups: null, fallback: f };
  v = !1;
}
function mi(t) {
  for (; t !== null && (t.f & Ln) === 0; )
    t = t.next;
  return t;
}
function jS(t, e, n, r, o) {
  var i = (r & l5) !== 0, a = e.length, l = t.items, c = mi(t.effect.first), u, f = null, d, h = [], g = [], v, w, b, k;
  if (i)
    for (k = 0; k < a; k += 1)
      v = e[k], w = o(v, k), b = /** @type {EachItem} */
      l.get(w).e, (b.f & Qn) === 0 && (b.nodes?.a?.measure(), (d ??= /* @__PURE__ */ new Set()).add(b));
  for (k = 0; k < a; k += 1) {
    if (v = e[k], w = o(v, k), b = /** @type {EachItem} */
    l.get(w).e, t.outrogroups !== null)
      for (const D of t.outrogroups)
        D.pending.delete(b), D.done.delete(b);
    if ((b.f & dn) !== 0 && (sa(b), i && (b.nodes?.a?.unfix(), (d ??= /* @__PURE__ */ new Set()).delete(b))), (b.f & Qn) !== 0)
      if (b.f ^= Qn, b === c)
        Ti(b, null, n);
      else {
        var P = f ? f.next : c;
        b === t.effect.last && (t.effect.last = b.prev), b.prev && (b.prev.next = b.next), b.next && (b.next.prev = b.prev), Ar(t, f, b), Ar(t, b, P), Ti(b, P, n), f = b, h = [], g = [], c = mi(f.next);
        continue;
      }
    if (b !== c) {
      if (u !== void 0 && u.has(b)) {
        if (h.length < g.length) {
          var x = g[0], E;
          f = x.prev;
          var S = h[0], T = h[h.length - 1];
          for (E = 0; E < h.length; E += 1)
            Ti(h[E], x, n);
          for (E = 0; E < g.length; E += 1)
            u.delete(g[E]);
          Ar(t, S.prev, T.next), Ar(t, f, S), Ar(t, T, x), c = x, f = T, k -= 1, h = [], g = [];
        } else
          u.delete(b), Ti(b, c, n), Ar(t, b.prev, b.next), Ar(t, b, f === null ? t.effect.first : f.next), Ar(t, f, b), f = b;
        continue;
      }
      for (h = [], g = []; c !== null && c !== b; )
        (u ??= /* @__PURE__ */ new Set()).add(c), g.push(c), c = mi(c.next);
      if (c === null)
        continue;
    }
    (b.f & Qn) === 0 && h.push(b), f = b, c = mi(b.next);
  }
  if (t.outrogroups !== null) {
    for (const D of t.outrogroups)
      D.pending.size === 0 && (Ac(t, Ea(D.done)), t.outrogroups?.delete(D));
    t.outrogroups.size === 0 && (t.outrogroups = null);
  }
  if (c !== null || u !== void 0) {
    var M = [];
    if (u !== void 0)
      for (b of u)
        (b.f & dn) === 0 && M.push(b);
    for (; c !== null; )
      (c.f & dn) === 0 && c !== t.fallback && M.push(c), c = mi(c.next);
    var B = M.length;
    if (B > 0) {
      var N = (r & uv) !== 0 && a === 0 ? n : null;
      if (i) {
        for (k = 0; k < B; k += 1)
          M[k].nodes?.a?.measure();
        for (k = 0; k < B; k += 1)
          M[k].nodes?.a?.fix();
      }
      BS(t, M, N);
    }
  }
  i && Mn(() => {
    if (d !== void 0)
      for (b of d)
        b.nodes?.a?.apply();
  });
}
function US(t, e, n, r, o, i, a, l) {
  var c = (a & s5) !== 0 ? (a & c5) === 0 ? /* @__PURE__ */ sS(n, !1, !1) : ho(n) : null, u = (a & a5) !== 0 ? ho(o) : null;
  return {
    v: c,
    i: u,
    e: pn(() => (i(e, c ?? n, u ?? o, l), () => {
      t.delete(r);
    }))
  };
}
function Ti(t, e, n) {
  if (t.nodes)
    for (var r = t.nodes.start, o = t.nodes.end, i = e && (e.f & Qn) === 0 ? (
      /** @type {EffectNodes} */
      e.nodes.start
    ) : n; r !== null; ) {
      var a = (
        /** @type {TemplateNode} */
        /* @__PURE__ */ rs(r)
      );
      if (i.before(r), r === o)
        return;
      r = a;
    }
}
function Ar(t, e, n) {
  e === null ? t.effect.first = n : e.next = n, n === null ? t.effect.last = e : n.prev = e;
}
function HS(t, e, n) {
  Pa(() => {
    var r = rn(() => e(t, n?.()) || {});
    if (n && r?.update) {
      var o = !1, i = (
        /** @type {any} */
        {}
      );
      ri(() => {
        var a = n();
        bS(a), o && _v(i, a) && (i = a, r.update(a));
      }), o = !0;
    }
    if (r?.destroy)
      return () => (
        /** @type {Function} */
        r.destroy()
      );
  });
}
function WS(t, e) {
  var n = void 0, r;
  jv(() => {
    n !== (n = e()) && (r && (Yt(r), r = null), n && (r = pn(() => {
      Pa(() => (
        /** @type {(node: Element) => void} */
        n(t)
      ));
    })));
  });
}
function nm(t) {
  var e, n, r = "";
  if (typeof t == "string" || typeof t == "number") r += t;
  else if (typeof t == "object") if (Array.isArray(t)) {
    var o = t.length;
    for (e = 0; e < o; e++) t[e] && (n = nm(t[e])) && (r && (r += " "), r += n);
  } else for (n in t) t[n] && (r && (r += " "), r += n);
  return r;
}
function ZS() {
  for (var t, e, n = 0, r = "", o = arguments.length; n < o; n++) (t = arguments[n]) && (e = nm(t)) && (r && (r += " "), r += e);
  return r;
}
function rm(t) {
  return typeof t == "object" ? ZS(t) : t ?? "";
}
const Eh = [...` 	
\r\f \v\uFEFF`];
function KS(t, e, n) {
  var r = t == null ? "" : "" + t;
  if (e && (r = r ? r + " " + e : e), n) {
    for (var o of Object.keys(n))
      if (n[o])
        r = r ? r + " " + o : o;
      else if (r.length)
        for (var i = o.length, a = 0; (a = r.indexOf(o, a)) >= 0; ) {
          var l = a + i;
          (a === 0 || Eh.includes(r[a - 1])) && (l === r.length || Eh.includes(r[l])) ? r = (a === 0 ? "" : r.substring(0, a)) + r.substring(l + 1) : a = l;
        }
  }
  return r === "" ? null : r;
}
function Th(t, e = !1) {
  var n = e ? " !important;" : ";", r = "";
  for (var o of Object.keys(t)) {
    var i = t[o];
    i != null && i !== "" && (r += " " + o + ": " + i + n);
  }
  return r;
}
function Ml(t) {
  return t[0] !== "-" || t[1] !== "-" ? t.toLowerCase() : t;
}
function JS(t, e) {
  if (e) {
    var n = "", r, o;
    if (Array.isArray(e) ? (r = e[0], o = e[1]) : r = e, t) {
      t = String(t).replaceAll(/\/\*.*?\*\//g, "").trim();
      var i = !1, a = 0, l = !1, c = [];
      r && c.push(...Object.keys(r).map(Ml)), o && c.push(...Object.keys(o).map(Ml));
      var u = 0, f = -1;
      const w = t.length;
      for (var d = 0; d < w; d++) {
        var h = t[d];
        if (l ? h === "/" && t[d - 1] === "*" && (l = !1) : i ? i === h && (i = !1) : h === "/" && t[d + 1] === "*" ? l = !0 : h === '"' || h === "'" ? i = h : h === "(" ? a++ : h === ")" && a--, !l && i === !1 && a === 0) {
          if (h === ":" && f === -1)
            f = d;
          else if (h === ";" || d === w - 1) {
            if (f !== -1) {
              var g = Ml(t.substring(u, f).trim());
              if (!c.includes(g)) {
                h !== ";" && d++;
                var v = t.substring(u, d).trim();
                n += " " + v + ";";
              }
            }
            u = d + 1, f = -1;
          }
        }
      }
    }
    return r && (n += Th(r)), o && (n += Th(o, !0)), n = n.trim(), n === "" ? null : n;
  }
  return t == null ? null : String(t);
}
function xe(t, e, n, r, o, i) {
  var a = (
    /** @type {any} */
    t[yc]
  );
  if (a !== n || a === void 0) {
    var l = KS(n, r, i);
    l == null ? t.removeAttribute("class") : e ? t.className = l : t.setAttribute("class", l), t[yc] = n;
  } else if (i && o !== i)
    for (var c in i) {
      var u = !!i[c];
      (o == null || u !== !!o[c]) && t.classList.toggle(c, u);
    }
  return i;
}
function Ol(t, e = {}, n, r) {
  for (var o in n) {
    var i = n[o];
    e[o] !== i && (n[o] == null ? t.style.removeProperty(o) : t.style.setProperty(o, i, r));
  }
}
function it(t, e, n, r) {
  var o = (
    /** @type {any} */
    t[bc]
  );
  if (o !== e) {
    var i = JS(e, r);
    i == null ? t.removeAttribute("style") : t.style.cssText = i, t[bc] = e;
  } else r && (Array.isArray(r) ? (Ol(t, n?.[0], r[0]), Ol(t, n?.[1], r[1], "important")) : Ol(t, n, r));
  return r;
}
function om(t, e) {
  e ? t.hasAttribute("selected") || t.setAttribute("selected", "") : t.removeAttribute("selected");
}
function Ch(t, e) {
  var n = !("__defaultValue" in t);
  !n && t.__defaultValue === e || (t.__defaultValue = e, im(t, !n || "__value" in t));
}
function im(t, e) {
  var n = t.__defaultValue, r = t.multiple, o = r ? n ?? [] : null;
  if (!(r && !xa(o))) {
    var i = t.selectedIndex, a = e && r ? new Set(t.selectedOptions) : null;
    for (var l of t.options) {
      var c = Ic(l);
      om(
        l,
        r ? (
          /** @type {any[]} */
          o.includes(c)
        ) : Uu(c, n)
      );
    }
    if (e)
      if (a !== null)
        for (l of t.options) {
          var u = a.has(l);
          l.selected !== u && (l.selected = u);
        }
      else t.selectedIndex !== i && (t.selectedIndex = i);
  }
}
function Pc(t, e, n = !1) {
  if (t.multiple) {
    if (e == null)
      return;
    if (!xa(e))
      return A5();
    for (var r of t.options)
      r.selected = e.includes(Ic(r));
    return;
  }
  for (r of t.options) {
    var o = Ic(r);
    if (Uu(o, e)) {
      r.selected = !0;
      return;
    }
  }
  (!n || e !== void 0) && (t.selectedIndex = -1);
}
function VS(t) {
  var e = new MutationObserver((n) => {
    n.every(GS) || ("__defaultValue" in t && im(t, !1), "__value" in t && Pc(t, t.__value));
  });
  e.observe(t, {
    // Listen to option element changes
    childList: !0,
    subtree: !0,
    // because of <optgroup>
    // Listen to option element value attribute changes
    // (doesn't get notified of select value changes,
    // because that property is not reflected as an attribute)
    attributes: !0,
    attributeFilter: ["value"]
  }), Aa(() => {
    e.disconnect();
  });
}
function Ic(t) {
  return "__value" in t ? t.__value : t.value;
}
function GS(t) {
  if (
    /** @type {Element} */
    t.target.closest("selectedcontent") !== null
  )
    return !0;
  if (t.type === "childList") {
    var e = [...t.addedNodes, ...t.removedNodes];
    return e.length > 0 && e.every((n) => n.nodeName === "SELECTEDCONTENT");
  }
  return !1;
}
const _i = /* @__PURE__ */ Symbol("class"), yi = /* @__PURE__ */ Symbol("style"), sm = /* @__PURE__ */ Symbol("is custom element"), am = /* @__PURE__ */ Symbol("is html"), qS = Ca ? "input" : "INPUT", YS = Ca ? "option" : "OPTION", lm = Ca ? "select" : "SELECT", XS = Ca ? "progress" : "PROGRESS";
function kn(t, e) {
  var n = Ju(t);
  n.value === (n.value = // treat null and undefined the same for the initial value
  e ?? void 0) || // @ts-expect-error
  // `progress` elements always need their value set when it's `0`
  t.value === e && (e !== 0 || t.nodeName !== XS) || (t.value = e ?? "");
}
function R(t, e, n, r) {
  var o = Ju(t);
  o[e] !== (o[e] = n) && (e === "loading" && (t[T5] = n), n == null ? t.removeAttribute(e) : typeof n != "string" && cm(t).has(e) ? t[e] = n : t.setAttribute(e, n));
}
function QS(t, e, n, r, o = !1, i = !1) {
  var a = Ju(t), l = a[sm], c = !a[am], u = e || {}, f = t.nodeName === YS, d = t.nodeName === lm;
  for (var h in e)
    !(h in n) && h[0] + h[1] !== "$$" && (n[h] = null);
  n.class ? n.class = rm(n.class) : (r || n[_i]) && (n.class = null), n[yi] && (n.style ??= null);
  var g = cm(t);
  if (t.nodeName === qS && "type" in n && ("value" in n || "__value" in n)) {
    var v = n.type;
    (v !== u.type || v === void 0 && t.hasAttribute("type")) && (u.type = v, R(t, "type", v));
  }
  for (const S in n) {
    let T = n[S];
    if (f && S === "value" && T == null) {
      t.value = t.__value = "", u[S] = T;
      continue;
    }
    if (S === "class") {
      var w = t.namespaceURI === "http://www.w3.org/1999/xhtml";
      xe(t, w, T, r, e?.[_i], n[_i]), u[S] = T, u[_i] = n[_i];
      continue;
    }
    if (S === "style") {
      it(t, T, e?.[yi], n[yi]), u[S] = T, u[yi] = n[yi];
      continue;
    }
    var b = u[S];
    if (!(T === b && !(T === void 0 && t.hasAttribute(S)))) {
      u[S] = T;
      var k = S[0] + S[1];
      if (k !== "$$")
        if (k === "on") {
          const M = {}, B = "$$" + S;
          let N = S.slice(2);
          var P = TS(N);
          if (xS(N) && (N = N.slice(0, -7), M.capture = !0), !P && b) {
            if (T != null) continue;
            t.removeEventListener(N, u[B], M), u[B] = null;
          }
          if (P)
            O(N, t, T), $e([N]);
          else if (T != null) {
            let D = function(W) {
              u[S].call(this, W);
            };
            u[B] = $v(N, t, D, M);
          }
        } else if (S === "style")
          R(t, S, T);
        else if (S === "autofocus")
          Fu(
            /** @type {HTMLElement} */
            t,
            !!T
          );
        else if (!l && (S === "__value" || S === "value" && T != null))
          t.value = t.__value = T;
        else if (S === "selected" && f)
          om(
            /** @type {HTMLOptionElement} */
            t,
            T
          );
        else {
          var x = S;
          c || (x = AS(x));
          var E = x === "defaultValue" || x === "defaultChecked";
          if (d && x === "defaultValue") continue;
          if (T == null && !l && !E)
            if (a[S] = null, x === "value" || x === "checked") {
              let M = (
                /** @type {HTMLInputElement} */
                t
              );
              const B = e === void 0;
              if (x === "value") {
                let N = M.defaultValue;
                M.removeAttribute(x), M.defaultValue = N, M.value = M.__value = B ? N : null;
              } else {
                let N = M.defaultChecked;
                M.removeAttribute(x), M.defaultChecked = N, M.checked = B ? N : !1;
              }
            } else
              t.removeAttribute(S);
          else E || (l || typeof T != "string") && g.has(x) ? (t[x] = T, x in a && (a[x] = Dt)) : typeof T != "function" && R(t, x, T);
        }
    }
  }
  return u;
}
function Mc(t, e, n = [], r = [], o = [], i, a = !1, l = !1) {
  xv(o, n, r, (c) => {
    var u = void 0, f = {}, d = t.nodeName === lm, h = !1;
    if (jv(() => {
      var v = e(...c.map(s)), w = QS(
        t,
        u,
        v,
        i,
        a,
        l
      );
      if (h && d) {
        var b = (
          /** @type {HTMLSelectElement} */
          t
        );
        "defaultValue" in v && Ch(b, v.defaultValue), "value" in v && Pc(b, v.value);
      }
      for (let P of Object.getOwnPropertySymbols(f))
        v[P] || Yt(f[P]);
      for (let P of Object.getOwnPropertySymbols(v)) {
        var k = v[P];
        P.description === m5 && (!u || k !== u[P]) && (f[P] && Yt(f[P]), f[P] = pn(() => WS(t, () => k))), w[P] = k;
      }
      u = w;
    }), d) {
      var g = (
        /** @type {HTMLSelectElement} */
        t
      );
      Pa(() => {
        var v = (
          /** @type {Record<string | symbol, any>} */
          u
        );
        "defaultValue" in v && Ch(g, v.defaultValue), Pc(g, v.value, !0), VS(g);
      });
    }
    h = !0;
  });
}
function Ju(t) {
  return (
    /** @type {Record<string | symbol, unknown>} **/
    /** @type {any} */
    t[vv] ??= {
      [sm]: t.nodeName.includes("-"),
      [am]: t.namespaceURI === v5
    }
  );
}
var Ah = /* @__PURE__ */ new Map();
function cm(t) {
  var e = t.getAttribute("is") || t.nodeName, n = Ah.get(e);
  if (n) return n;
  Ah.set(e, n = /* @__PURE__ */ new Set());
  for (var r, o = t, i = Element.prototype; i !== o; ) {
    r = hv(o);
    for (var a in r)
      r[a].set && // better safe than sorry, we don't want spread attributes to mess with HTML content
      a !== "innerHTML" && a !== "textContent" && a !== "innerText" && n.add(a);
    o = Pu(o);
  }
  return n;
}
function vo(t, e, n = e) {
  var r = /* @__PURE__ */ new WeakSet();
  Du(t, "input", async (o) => {
    var i = o ? t.defaultValue : t.value;
    if (i = Ll(t) ? Rl(i) : i, n(i), Qe !== null && r.add(Qe), await Hr(), i !== (i = e())) {
      var a = t.selectionStart, l = t.selectionEnd, c = t.value.length;
      if (t.value = i ?? "", l !== null) {
        var u = t.value.length;
        a === l && l === c && u > c ? (t.selectionStart = u, t.selectionEnd = u) : (t.selectionStart = a, t.selectionEnd = Math.min(l, u));
      }
    }
  }), // If we are hydrating and the value has since changed,
  // then use the updated value from the input instead.
  // If defaultValue is set, then value == defaultValue
  // TODO Svelte 6: remove input.value check and set to empty string?
  rn(e) == null && t.value && (n(Ll(t) ? Rl(t.value) : t.value), Qe !== null && r.add(Qe)), ri(() => {
    var o = e();
    if (t === document.activeElement) {
      var i = (
        /** @type {Batch} */
        Qe
      );
      if (r.has(i))
        return;
    }
    Ll(t) && o === Rl(t.value) || t.type === "date" && !o && !t.value || o !== t.value && (t.value = o ?? "");
  });
}
const zl = /* @__PURE__ */ new Set();
function Ph(t, e, n, r, o = r) {
  var i = n.getAttribute("type") === "checkbox", a = t;
  if (e !== null)
    for (var l of e)
      a = a[l] ??= [];
  a.push(n), Du(
    n,
    "change",
    () => {
      var c = n.__value;
      i && (c = $S(a, c, n.checked)), o(c);
    },
    // TODO better default value handling
    () => o(i ? [] : null)
  ), ri(() => {
    var c = r();
    i ? (c = c || [], n.checked = c.includes(n.__value)) : n.checked = Uu(n.__value, c);
  }), Aa(() => {
    var c = a.indexOf(n);
    c !== -1 && a.splice(c, 1);
  }), zl.has(a) || (zl.add(a), Mn(() => {
    a.sort((c, u) => c.compareDocumentPosition(u) === 4 ? -1 : 1), zl.delete(a);
  })), Mn(() => {
  });
}
function Hs(t, e, n = e) {
  Du(t, "change", (r) => {
    var o = r ? t.defaultChecked : t.checked;
    n(o);
  }), // If we are hydrating and the value has since changed,
  // then use the update value from the input instead.
  // If defaultChecked is set, then checked == defaultChecked
  rn(e) == null && n(t.checked), ri(() => {
    var r = e();
    t.checked = !!r;
  });
}
function $S(t, e, n) {
  for (var r = /* @__PURE__ */ new Set(), o = 0; o < t.length; o += 1)
    t[o].checked && r.add(t[o].__value);
  return n || r.delete(e), Array.from(r);
}
function Ll(t) {
  var e = t.type;
  return e === "number" || e === "range";
}
function Rl(t) {
  return t === "" ? null : +t;
}
function Fl(t, e) {
  return t === e || t?.[hr] === e;
}
function Ze(t = Lu(), e, n, r) {
  var o = (
    /** @type {ComponentContext} */
    jt.r
  ), i = (
    /** @type {Effect} */
    nt
  );
  return Pa(() => {
    var a, l;
    return ri(() => {
      a = l, l = [], rn(() => {
        Fl(n(...l), t) || (e(t, ...l), a && Fl(n(...a), t) && e(null, ...a));
      });
    }), () => {
      let c = i;
      for (; c !== o && c.parent !== null && c.parent.f & ta; )
        c = c.parent;
      const u = () => {
        l && Fl(n(...l), t) && e(null, ...l);
      }, f = c.teardown;
      c.teardown = () => {
        u(), f?.();
      };
    };
  }), t;
}
function he(t, e, n, r) {
  var o = !0, i = (n & f5) !== 0, a = (n & h5) !== 0, l = (
    /** @type {V} */
    r
  ), c = !0, u = (
    /** @type {Derived<V> | undefined} */
    void 0
  ), f = () => a && o ? (u ??= /* @__PURE__ */ qi(
    /** @type {() => V} */
    r
  ), s(u)) : (c && (c = !1, l = a ? rn(
    /** @type {() => V} */
    r
  ) : (
    /** @type {V} */
    r
  )), l);
  let d;
  if (i) {
    var h = hr in t || E5 in t;
    d = Oo(t, e)?.set ?? (h && e in t ? (E) => t[e] = E : void 0);
  }
  var g, v = !1;
  i ? [g, v] = X5(() => (
    /** @type {V} */
    t[e]
  )) : g = /** @type {V} */
  t[e], g === void 0 && r !== void 0 && (g = f(), d && (D5(), d(g)));
  var w;
  if (w = () => {
    var E = (
      /** @type {V} */
      t[e]
    );
    return E === void 0 ? f() : (c = !0, E);
  }, (n & d5) === 0)
    return w;
  if (d) {
    var b = t.$$legacy;
    return (
      /** @type {() => V} */
      (function(E, S) {
        return arguments.length > 0 ? ((!S || b || v) && d(S ? w() : E), E) : w();
      })
    );
  }
  var k = !1, P = ((n & u5) !== 0 ? qi : Tv)(() => (k = !1, w()));
  i && s(P);
  var x = (
    /** @type {Effect} */
    nt
  );
  return (
    /** @type {() => V} */
    (function(E, S) {
      if (arguments.length > 0) {
        const T = S ? s(P) : i ? rt(E) : E;
        return m(P, T), k = !0, l !== void 0 && (l = T), E;
      }
      return mr && k || (x.f & vn) !== 0 ? P.v : s(P);
    })
  );
}
let Oc = class {
  __destroy_into_raw() {
    const e = this.__wbg_ptr;
    return this.__wbg_ptr = 0, Ih.unregister(this), e;
  }
  free() {
    const e = this.__destroy_into_raw();
    _.__wbg_drawengine_free(e, 0);
  }
  /**
   * Choose a tool the way a keyboard shortcut does, with the toggle tools' return trip.
   *
   * Separate from `setTool` because a toolbar button must not toggle: it shows the
   * tool as active, so switching away on a second click would contradict the screen.
   * @param {string} tool
   */
  activateTool(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_activateTool(this.__wbg_ptr, n, r);
  }
  /**
   * @param {string} mode
   */
  alignSelection(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_alignSelection(this.__wbg_ptr, n, r);
  }
  /**
   * Merges a peer's elements into the scene by id, last-writer-wins.
   *
   * Use this for anything arriving over the wire. `pasteJson` mints new ids, which
   * is right for a paste and catastrophic for a merge. Optional `order` (live ids)
   * rewrites z-order after the element merge.
   * @param {string} json
   * @returns {boolean}
   */
  applyRemotePatch(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    return _.drawengine_applyRemotePatch(this.__wbg_ptr, n, r) !== 0;
  }
  /**
   * @param {string} json
   */
  applyStyleJson(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_applyStyleJson(this.__wbg_ptr, n, r);
  }
  beginConversion() {
    _.drawengine_beginConversion(this.__wbg_ptr);
  }
  /**
   * @param {number} sx
   * @param {number} sy
   */
  beginPan(e, n) {
    _.drawengine_beginPan(this.__wbg_ptr, e, n);
  }
  /**
   * @param {number} sx
   * @param {number} sy
   * @param {boolean} additive
   * @param {boolean} duplicate
   */
  beginPointer(e, n, r, o) {
    _.drawengine_beginPointer(this.__wbg_ptr, e, n, r, o);
  }
  /**
   * Starts a right-button pan session, or declines it. See
   * [`DrawEngine::begin_secondary_pan`]; `pointers_down` is the host's count of
   * pointers on the canvas, the one thing the engine cannot know for itself.
   *
   * The answer is the discriminant of `SecondaryPanStart`, which also carries the
   * `preventDefault` decision: the host is not to have that rule of its own.
   * @param {number} sx
   * @param {number} sy
   * @param {number} pointers_down
   * @returns {number}
   */
  beginSecondaryPan(e, n, r) {
    return _.drawengine_beginSecondaryPan(this.__wbg_ptr, e, n, r);
  }
  /**
   * "Bind text to the container": a free text and one empty shape selected.
   */
  bindText() {
    _.drawengine_bindText(this.__wbg_ptr);
  }
  /**
   * @returns {string}
   */
  cameraJson() {
    let e, n;
    try {
      const r = _.drawengine_cameraJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * Where the camera is headed: an eased move's end while one runs, else the camera.
   * @returns {string}
   */
  cameraTargetJson() {
    let e, n;
    try {
      const r = _.drawengine_cameraTargetJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * Whether align would move anything: two units, and no frame selected.
   * @returns {boolean}
   */
  canAlign() {
    return _.drawengine_canAlign(this.__wbg_ptr) !== 0;
  }
  /**
   * @returns {boolean}
   */
  canConvertSelection() {
    return _.drawengine_canConvertSelection(this.__wbg_ptr) !== 0;
  }
  /**
   * Whether distribute would move anything: three units, and no frame selected.
   * @returns {boolean}
   */
  canDistribute() {
    return _.drawengine_canDistribute(this.__wbg_ptr) !== 0;
  }
  /**
   * Whether "Unlock all" is on offer: nothing selected, something locked.
   * @returns {boolean}
   */
  canUnlockAll() {
    return _.drawengine_canUnlockAll(this.__wbg_ptr) !== 0;
  }
  cancelPointer() {
    _.drawengine_cancelPointer(this.__wbg_ptr);
  }
  clearSelection() {
    _.drawengine_clearSelection(this.__wbg_ptr);
  }
  clear() {
    _.drawengine_clear(this.__wbg_ptr);
  }
  /**
   * One clipboard copy: whether the host may make it, what to write it as, of what, and
   * the vector payload.
   *
   * The host's two booleans are the only thing it contributes, and they are facts about
   * the browser rather than decisions: `probablySupportsClipboardWriteText` is
   * `"clipboard" in navigator && "writeText" in navigator.clipboard` and
   * `probablySupportsClipboardBlob` adds `"write" in navigator.clipboard &&
   * "ClipboardItem" in window && "toBlob" in HTMLCanvasElement.prototype`
   * (`clipboard.ts@1118751f:65-72`). The oracle reads the same two at its own
   * `predicate` (`actionClipboard.tsx@1118751f:186-188, 247-249`) — except that it
   * reads them off `navigator` itself, which the engine cannot see.
   *
   * There is deliberately **no `selectionOnly`**, and the oracle has none either: both
   * actions pass the literal `true` to `prepareElementsForExport`
   * (`actionClipboard.tsx@1118751f:139, 212`). The scope is the engine's alone
   * (`data/index.ts@1118751f:48-96`), and the payload is the same string a file export
   * of that scope produces, so a host cannot ask for a narrower or a different one.
   *
   * **One call, one scope, one format.** Not both payloads at once: a copy is one
   * format, and a call that built each from a scope of its own would be two element-list
   * decisions where the oracle has one (`prepareElementsForExport` is called once per
   * action, `actionClipboard.tsx@1118751f:136-140` and `:209-213`).
   *
   * `blob` is the raster payload and `text` the vector one; whichever this format is not
   * stays `undefined`. `scope` is `"selection"` or `"scene"` — the oracle's toast word
   * (`actionClipboard.tsx@1118751f:165-167, 225-227`), taken from the scope rather than
   * from the front's own selection count, which is not the same number: a selection of
   * ids that are not on the board is not a selection
   * (`packages/element/src/selection.ts@1118751f:141-143`).
   *
   * `null` for a format this build does not have, which is the boundary's answer rather
   * than a default: an unknown name is a caller's mistake and is worth seeing.
   * @param {string} format
   * @param {boolean} can_write_blob
   * @param {boolean} can_write_text
   * @returns {any}
   */
  clipboardCopy(e, n, r) {
    const o = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), i = Se;
    return _.drawengine_clipboardCopy(this.__wbg_ptr, o, i, n, r);
  }
  /**
   * `[[colour, count], …]` over the live board, for the picker's most-used colours.
   * @param {boolean} background
   * @returns {string}
   */
  colorCountsJson(e) {
    let n, r;
    try {
      const o = _.drawengine_colorCountsJson(this.__wbg_ptr, e);
      return n = o[0], r = o[1], Re(o[0], o[1]);
    } finally {
      _.__wbindgen_free(n, r, 1);
    }
  }
  /**
   * Ends the edit with `text`, as one step. `viaKeyboard` (Escape, Ctrl/Cmd+Enter)
   * leaves the text — or a label's shape — selected.
   * @param {string} text
   * @param {boolean} via_keyboard
   */
  commitTextEdit(e, n) {
    const r = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), o = Se;
    _.drawengine_commitTextEdit(this.__wbg_ptr, r, o, n);
  }
  /**
   * Whether a `contextmenu` belongs to a right-button session and must not open the
   * menu. See [`DrawEngine::consumes_context_menu`].
   * @returns {boolean}
   */
  consumesContextMenu() {
    return _.drawengine_consumesContextMenu(this.__wbg_ptr) !== 0;
  }
  /**
   * @returns {boolean}
   */
  contentInView() {
    return _.drawengine_contentInView(this.__wbg_ptr) !== 0;
  }
  /**
   * Switches the selection to `to` when it names a type, else a step round:
   * forward for Tab, back for Shift+Tab. Whether anything changed.
   * @param {string | null | undefined} to
   * @param {boolean} forward
   * @returns {boolean}
   */
  convertSelection(e, n) {
    var r = We(e) ? 0 : Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), o = Se;
    return _.drawengine_convertSelection(this.__wbg_ptr, r, o, n) !== 0;
  }
  /**
   * @returns {string | undefined}
   */
  copySelection() {
    const e = _.drawengine_copySelection(this.__wbg_ptr);
    let n;
    return e[0] !== 0 && (n = Re(e[0], e[1]), _.__wbindgen_free(e[0], e[1] * 1, 1)), n;
  }
  /**
   * @returns {boolean}
   */
  copyStyles() {
    return _.drawengine_copyStyles(this.__wbg_ptr) !== 0;
  }
  /**
   * @returns {string | undefined}
   */
  cutSelection() {
    const e = _.drawengine_cutSelection(this.__wbg_ptr);
    let n;
    return e[0] !== 0 && (n = Re(e[0], e[1]), _.__wbindgen_free(e[0], e[1] * 1, 1)), n;
  }
  /**
   * Everything the engine knows about itself, in one call.
   *
   * The scene, geometry, hit testing and selection all live in WASM and none of it is
   * reachable from the DOM, so without this anyone debugging from outside is reduced
   * to inferring state from pixels. This is what `tools/editor-inspector` reads.
   *
   * Merges two sources that cannot be merged anywhere else: the engine's own state,
   * which is runtime-agnostic and knows nothing about clocks, and the render timings,
   * which only exist here because a frame is only visible from the frame loop.
   *
   * `try_borrow` like the rest of the re-entrant surface — a snapshot taken while a
   * frame is in flight returns nothing rather than panicking, and a panic in WASM
   * aborts the instance for the rest of the session.
   * @returns {string}
   */
  debugSnapshotJson() {
    let e, n;
    try {
      const r = _.drawengine_debugSnapshotJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  deleteSelection() {
    _.drawengine_deleteSelection(this.__wbg_ptr);
  }
  destroy() {
    _.drawengine_destroy(this.__wbg_ptr);
  }
  /**
   * @param {string} axis
   */
  distributeSelection(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_distributeSelection(this.__wbg_ptr, n, r);
  }
  /**
   * Ctrl+D: a copy ten units down and right, Excalidraw's `DEFAULT_GRID_SIZE / 2`
   * (`packages/excalidraw/actions/actionDuplicateSelection.tsx@1118751f:78-79`).
   */
  duplicateSelection() {
    _.drawengine_duplicateSelection(this.__wbg_ptr);
  }
  /**
   * Returns whether dynamic size is currently enabled.
   * @returns {boolean}
   */
  dynamicSize() {
    return _.drawengine_dynamicSize(this.__wbg_ptr) !== 0;
  }
  /**
   * @returns {boolean}
   */
  editSelectedText() {
    return _.drawengine_editSelectedText(this.__wbg_ptr) !== 0;
  }
  /**
   * The group that has been stepped into, if any.
   * @returns {string | undefined}
   */
  editingGroupId() {
    const e = _.drawengine_editingGroupId(this.__wbg_ptr);
    let n;
    return e[0] !== 0 && (n = Re(e[0], e[1]), _.__wbindgen_free(e[0], e[1] * 1, 1)), n;
  }
  /**
   * The embeds on screen and where their frames go, as JSON.
   *
   * Screen pixels, because the host positions real `<iframe>` elements over the
   * canvas and the camera is the engine's. A host doing this conversion itself would
   * drift away from the rectangle drawn under it as soon as anyone panned.
   * @returns {string}
   */
  embedFrames() {
    let e, n;
    try {
      const r = _.drawengine_embedFrames(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  endConversion() {
    _.drawengine_endConversion(this.__wbg_ptr);
  }
  /**
   * The pointer left the canvas. See `DrawEngine::end_hover`.
   */
  endHover() {
    _.drawengine_endHover(this.__wbg_ptr);
  }
  endPointer() {
    _.drawengine_endPointer(this.__wbg_ptr);
  }
  /**
   * Ends a right-button pan session and answers what the host owes the menu — the
   * discriminant of `SecondaryPanEnd`. See [`DrawEngine::end_secondary_pan`].
   * @returns {number}
   */
  endSecondaryPan() {
    return _.drawengine_endSecondaryPan(this.__wbg_ptr);
  }
  /**
   * @returns {string}
   */
  exportJson() {
    let e, n;
    try {
      const r = _.drawengine_exportJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * The scene as a PNG, at `scale`, with or without the background, of the selection
   * when `selection_only` says so.
   *
   * A promise, because the canvas is encoded by the browser and `toBlob` is
   * asynchronous — `export.ts@1118751f:198-203` hands back a canvas and the app
   * converts it itself. A `None` scale is 1, and the padding is the oracle's default
   * rather than the SVG path's own.
   *
   * The two are folded into one [`crate::export::ExportOptions`] here rather than passed
   * on separately, so the same struct is what a second format will be asked. `frame_labels`
   * is not a parameter yet: its one consumer is the painter, which reads it off the
   * frame, and the format that would let a person choose it is 4.5's.
   *
   * `selection_only` is the host's whole contribution, and it is the oracle's
   * `exportSelectionOnly` — the dialog's checkbox. It does not say *what* to export: an
   * empty selection with it set is still the scene, and one selected frame is a frame
   * export, because [`crate::export::export_scope`] decides both
   * (`data/index.ts@1118751f:48-96`).
   *
   * `dark_mode` is the dialog's "Dark mode" switch, the oracle's `exportWithDarkMode`
   * (`ImageExportDialog.tsx@1118751f:249-262`), and it puts every colour this picture is
   * painted with through one filter — the canvas path's own
   * `applyDarkModeFilter(element.strokeColor, renderConfig.theme === THEME.DARK)`
   * (`renderElement.ts@1118751f:447-450`) and its `bootstrapCanvas` background
   * (`renderer/helpers.ts@1118751f:115-119`). False by default
   * (`appState.ts@1118751f:72`), which is what makes an export the drawing as shown.
   * @param {number | null} [scale]
   * @param {boolean | null} [transparent]
   * @param {boolean | null} [selection_only]
   * @param {boolean | null} [dark_mode]
   * @returns {Promise<any> | undefined}
   */
  exportPng(e, n, r, o) {
    return _.drawengine_exportPng(this.__wbg_ptr, !We(e), We(e) ? 0 : e, We(n) ? 16777215 : n ? 1 : 0, We(r) ? 16777215 : r ? 1 : 0, We(o) ? 16777215 : o ? 1 : 0);
  }
  /**
   * The scene as an SVG, of the selection when `selection_only` says so.
   *
   * The padding is no longer a parameter and that is the whole change: it was a bare
   * `f64` the host chose, disagreeing with the PNG path's oracle 10 by 6px per side
   * (§2 does not allow the front to pick a margin). It now comes from
   * [`crate::export::ExportOptions`], and a host that wants the old 16 has to say so in
   * engine terms — there is nowhere in this signature left to pass it by accident.
   *
   * `transparent` and `dark_mode` are the same two booleans the PNG binding takes, and
   * the same dialog's two switches (`ImageExportDialog.tsx@1118751f:232-262`). **The SVG
   * had neither before this**: it always wrote its paper `<rect>`, whatever the person
   * had unticked, which is half of what `shortkey.md:450` asks for. The colour of that
   * paper is not a parameter at all — it is the engine's own theme, which is the oracle's
   * arrangement too (`viewBackgroundColor` is app state, read by the export).
   *
   * `transparent` is the switch, not the state, so it is inverted on the way in exactly
   * as the PNG binding inverts it: what the host means is "no background", and
   * `ExportOptions::background` is `exportBackground` (`appState.ts@1118751f:69`).
   * @param {boolean | null} [selection_only]
   * @param {boolean | null} [transparent]
   * @param {boolean | null} [dark_mode]
   * @returns {string | undefined}
   */
  exportSvg(e, n, r) {
    const o = _.drawengine_exportSvg(this.__wbg_ptr, We(e) ? 16777215 : e ? 1 : 0, We(n) ? 16777215 : n ? 1 : 0, We(r) ? 16777215 : r ? 1 : 0);
    let i;
    return o[0] !== 0 && (i = Re(o[0], o[1]), _.__wbindgen_free(o[0], o[1] * 1, 1)), i;
  }
  /**
   * The whole scene as a thumbnail PNG: longest side at most 480 px, no scene embedded.
   *
   * The scale is [`crate::export::fit_thumbnail`]'s, so the host passes only the dark
   * switch and does no size arithmetic. Same return as `exportPng`: `undefined` where
   * no canvas could be made, a promise of a `Blob` or `null` otherwise.
   * @param {boolean | null} [dark_mode]
   * @returns {Promise<any> | undefined}
   */
  exportThumbnail(e) {
    return _.drawengine_exportThumbnail(this.__wbg_ptr, We(e) ? 16777215 : e ? 1 : 0);
  }
  /**
   * Ends a path being placed, keeping what has been placed so far.
   *
   * Enter's binding and Escape's. Not a discard — see [`DrawEngine::finish_linear`].
   */
  finishLinear() {
    _.drawengine_finishLinear(this.__wbg_ptr);
  }
  /**
   * @param {number | null} [padding]
   */
  fit(e) {
    _.drawengine_fit(this.__wbg_ptr, !We(e), We(e) ? 0 : e);
  }
  /**
   * @param {string} axis
   */
  flipSelection(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_flipSelection(this.__wbg_ptr, n, r);
  }
  /**
   * Escape while creating.
   */
  flowchartCancel() {
    _.drawengine_flowchartCancel(this.__wbg_ptr);
  }
  /**
   * Releasing Ctrl/Cmd: commits the pending cluster as one step of history.
   */
  flowchartCommit() {
    _.drawengine_flowchartCommit(this.__wbg_ptr);
  }
  /**
   * Ctrl/Cmd+Arrow: preview a cluster of new nodes off the selected flowchart node.
   * @param {string} direction
   */
  flowchartCreate(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_flowchartCreate(this.__wbg_ptr, n, r);
  }
  /**
   * Alt+Arrow: selects the connected node in that direction. Returns its id, or `null`.
   * @param {string} direction
   * @returns {string | undefined}
   */
  flowchartNavigate(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se, o = _.drawengine_flowchartNavigate(this.__wbg_ptr, n, r);
    let i;
    return o[0] !== 0 && (i = Re(o[0], o[1]), _.__wbindgen_free(o[0], o[1] * 1, 1)), i;
  }
  /**
   * Alt released: ends the exploration.
   */
  flowchartNavigationEnd() {
    _.drawengine_flowchartNavigationEnd(this.__wbg_ptr);
  }
  /**
   * While Ctrl/Cmd is held, 1/2/3 as `"rectangle"` / `"diamond"` / `"ellipse"`.
   * @param {string} shape
   */
  flowchartSetShape(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_flowchartSetShape(this.__wbg_ptr, n, r);
  }
  /**
   * The CSS font family a text is drawn with: the family `id`'s stack, or — absent,
   * or an id the engine does not draw with — the system stack of a text with none.
   *
   * The host needs it so its editing overlay renders in the same face; a textarea in
   * a different font shifts the text visibly the moment an edit is committed.
   * @param {number | null} [id]
   * @returns {string}
   */
  fontFamily(e) {
    let n, r;
    try {
      const o = _.drawengine_fontFamily(this.__wbg_ptr, We(e) ? 16777215 : e);
      return n = o[0], r = o[1], Re(o[0], o[1]);
    } finally {
      _.__wbindgen_free(n, r, 1);
    }
  }
  /**
   * Tells the engine a font face has finished loading: texts in a family are
   * measured again and laid out anew, without an edit — nothing is stamped, saved or
   * undoable (`DrawEngine::fonts_loaded`).
   */
  fontsLoaded() {
    _.drawengine_fontsLoaded(this.__wbg_ptr);
  }
  /**
   * The elements this engine's gesture in progress is changing, as they are right now,
   * as a JSON array — `[]` between gestures. What the host streams to peers while a
   * shape is being drawn, moved or resized.
   * @returns {string}
   */
  gestureElementsJson() {
    let e, n;
    try {
      const r = _.drawengine_gestureElementsJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * The selected text's family id — `0` for the system stack — or the next text's.
   * @returns {number}
   */
  getFontFamily() {
    return _.drawengine_getFontFamily(this.__wbg_ptr);
  }
  /**
   * @returns {number}
   */
  getFontSize() {
    return _.drawengine_getFontSize(this.__wbg_ptr);
  }
  /**
   * @returns {string}
   */
  getGridJson() {
    let e, n;
    try {
      const r = _.drawengine_getGridJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * @returns {string}
   */
  getNextFigureJson() {
    let e, n;
    try {
      const r = _.drawengine_getNextFigureJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * @returns {string}
   */
  getNextStyleJson() {
    let e, n;
    try {
      const r = _.drawengine_getNextStyleJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * @returns {boolean}
   */
  getObjectsSnap() {
    return _.drawengine_getObjectsSnap(this.__wbg_ptr) !== 0;
  }
  /**
   * @returns {string}
   */
  getSelectedElementsJson() {
    let e, n;
    try {
      const r = _.drawengine_getSelectedElementsJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * @returns {string}
   */
  getSelectionJson() {
    let e, n;
    try {
      const r = _.drawengine_getSelectionJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * @returns {string}
   */
  getTextAlign() {
    let e, n;
    try {
      const r = _.drawengine_getTextAlign(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * @returns {boolean}
   */
  getToolLocked() {
    return _.drawengine_getToolLocked(this.__wbg_ptr) !== 0;
  }
  /**
   * @returns {string}
   */
  getTool() {
    let e, n;
    try {
      const r = _.drawengine_getTool(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * @returns {string}
   */
  getVerticalAlign() {
    let e, n;
    try {
      const r = _.drawengine_getVerticalAlign(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  groupSelection() {
    _.drawengine_groupSelection(this.__wbg_ptr);
  }
  /**
   * @param {number} sx
   * @param {number} sy
   */
  handleDoubleClick(e, n) {
    _.drawengine_handleDoubleClick(this.__wbg_ptr, e, n);
  }
  /**
   * @param {number} sx
   * @param {number} sy
   * @param {number} tolerance
   * @returns {string | undefined}
   */
  hitTest(e, n, r) {
    const o = _.drawengine_hitTest(this.__wbg_ptr, e, n, r);
    let i;
    return o[0] !== 0 && (i = Re(o[0], o[1]), _.__wbindgen_free(o[0], o[1] * 1, 1)), i;
  }
  /**
   * Whether `(sx, sy)` lands inside the padded common bounding box of the current
   * selection, with nothing itself under it — a right-click there opens the element
   * menu on the existing selection instead of the board's
   * ([`DrawEngine::hits_selection_box`]).
   * @param {number} sx
   * @param {number} sy
   * @returns {boolean}
   */
  hitsSelectionBox(e, n) {
    return _.drawengine_hitsSelectionBox(this.__wbg_ptr, e, n) !== 0;
  }
  /**
   * The cursor to show for the pointer at `(sx, sy)`, as a [`crate::HoverCursor`] code.
   *
   * A `u8` rather than a string: this is called on every pointer move, and returning
   * a `String` would allocate in Rust and again in JS, hundreds of times a second,
   * almost always to say the same thing as last time.
   *
   * `try_borrow` rather than `borrow`, like the rest of the re-entrant surface — a
   * pointer event that arrives while the engine is mid-frame must not panic, because a
   * panic aborts the WASM instance and the canvas never recovers. A missed cursor
   * update is invisible; the next mouse move fixes it.
   * @param {number} sx
   * @param {number} sy
   * @returns {number}
   */
  hoverCursor(e, n) {
    return _.drawengine_hoverCursor(this.__wbg_ptr, e, n);
  }
  /**
   * A pointer move with no button held. See `DrawEngine::hover_pointer`.
   * @param {number} sx
   * @param {number} sy
   */
  hoverPointer(e, n) {
    _.drawengine_hoverPointer(this.__wbg_ptr, e, n);
  }
  /**
   * Track B: the command palette's "Add rectangle / diamond / ellipse" — a default-sized
   * shape centred at the **screen** point `(sx, sy)`, selected, one step of history
   * (`DrawEngine::insert_default_shape`). `undefined` for any kind the palette does not
   * offer.
   * @param {string} kind
   * @param {number} sx
   * @param {number} sy
   * @returns {string | undefined}
   */
  insertDefaultShape(e, n, r) {
    const o = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), i = Se, a = _.drawengine_insertDefaultShape(this.__wbg_ptr, o, i, n, r);
    let l;
    return a[0] !== 0 && (l = Re(a[0], a[1]), _.__wbindgen_free(a[0], a[1] * 1, 1)), l;
  }
  /**
   * Put an embed on the board. `raw_url` is whatever the person pasted.
   *
   * Whether the host may be framed at all, and what the pasted page rewrites to, are
   * the engine's to decide — a host that resolved links itself could frame something
   * the rules would have refused. Returns the new element's id, or `undefined`.
   * @param {string} raw_url
   * @param {number} sx
   * @param {number} sy
   * @returns {string | undefined}
   */
  insertEmbed(e, n, r) {
    const o = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), i = Se, a = _.drawengine_insertEmbed(this.__wbg_ptr, o, i, n, r);
    let l;
    return a[0] !== 0 && (l = Re(a[0], a[1]), _.__wbindgen_free(a[0], a[1] * 1, 1)), l;
  }
  /**
   * Put a decoded image on the board.
   *
   * The host decodes the file — only a browser can — and having done so already knows
   * the natural size. Everything after that is arithmetic and happens in the engine,
   * so two frontends dropping the same file in the same place produce the same
   * element. Returns the new element's id, or `undefined` if the image could not be
   * measured.
   * @param {string} data_url
   * @param {number} natural_width
   * @param {number} natural_height
   * @param {number} sx
   * @param {number} sy
   * @returns {string | undefined}
   */
  insertImage(e, n, r, o, i) {
    const a = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), l = Se, c = _.drawengine_insertImage(this.__wbg_ptr, a, l, n, r, o, i);
    let u;
    return c[0] !== 0 && (u = Re(c[0], c[1]), _.__wbindgen_free(c[0], c[1] * 1, 1)), u;
  }
  /**
   * [`DrawEngine::insert_json`]: a scene made elsewhere, placed with its labels laid out.
   * @param {string} json
   * @param {number | null} [x]
   * @param {number | null} [y]
   * @returns {boolean}
   */
  insertJson(e, n, r) {
    const o = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), i = Se;
    return _.drawengine_insertJson(this.__wbg_ptr, o, i, !We(n), We(n) ? 0 : n, !We(r), We(r) ? 0 : r) !== 0;
  }
  /**
   * @returns {boolean}
   */
  isCreatingFlowchart() {
    return _.drawengine_isCreatingFlowchart(this.__wbg_ptr) !== 0;
  }
  /**
   * Whether a line or arrow is being placed point by point right now.
   *
   * The host needs this every pointer move, because a path is the one thing in the
   * engine that follows the cursor with **no button held** — so while it is true the
   * canvas has to keep forwarding moves it would otherwise drop.
   *
   * `try_borrow` for the same reason [`Self::hover_cursor`] uses it: this is on the
   * pointer-move path, and a panic there aborts the WASM instance for good.
   * @returns {boolean}
   */
  linearInProgress() {
    return _.drawengine_linearInProgress(this.__wbg_ptr) !== 0;
  }
  /**
   * @param {string} json
   * @returns {boolean}
   */
  loadScene(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    return _.drawengine_loadScene(this.__wbg_ptr, n, r) !== 0;
  }
  /**
   * The size of a run of text, in world units, using the font the canvas draws with.
   *
   * Exposed so the host's editing overlay can size itself from the same measurement
   * the element gets, instead of estimating. It had its own guess —
   * `maxLineLength * fontSize * 0.65` — so the textarea, the painted glyphs and the
   * element's own box were three different widths.
   *
   * `family` is an Excalidraw family id; absent, or one the engine does not draw
   * with, measures in the system stack a text with no family is drawn in.
   *
   * Returns `[width, height]`.
   * @param {string} text
   * @param {number} font_size
   * @param {number | null} [family]
   * @returns {Float64Array}
   */
  measureText(e, n, r) {
    const o = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), i = Se, a = _.drawengine_measureText(this.__wbg_ptr, o, i, n, We(r) ? 16777215 : r);
    var l = Vu(a[0], a[1]).slice();
    return _.__wbindgen_free(a[0], a[1] * 8, 8), l;
  }
  /**
   * @param {number} sx
   * @param {number} sy
   * @param {boolean} square
   * @param {boolean} invert_snap
   */
  movePointer(e, n, r, o) {
    _.drawengine_movePointer(this.__wbg_ptr, e, n, r, o);
  }
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(e) {
    const n = _.drawengine_new(e);
    if (n[2])
      throw f9(n[1]);
    return this.__wbg_ptr = n[0], Ih.register(this, this.__wbg_ptr, this), this;
  }
  /**
   * @param {number} dx
   * @param {number} dy
   */
  nudgeSelection(e, n) {
    _.drawengine_nudgeSelection(this.__wbg_ptr, e, n);
  }
  /**
   * How far one arrow key moves the selection — see `engine/arrange.rs`.
   * @param {boolean} shift
   * @returns {number}
   */
  nudgeStep(e) {
    return _.drawengine_nudgeStep(this.__wbg_ptr, e);
  }
  /**
   * Move by a screenful. `pages_x`/`pages_y` are counts, so -1 is one page back.
   * @param {number} pages_x
   * @param {number} pages_y
   */
  pageBy(e, n) {
    _.drawengine_pageBy(this.__wbg_ptr, e, n);
  }
  /**
   * How the last frames were served: `{redraws, scrolls, reuses}`, then reset.
   *
   * A diagnostic, not an API. The static layer is either being reused or it is not,
   * and from outside the engine those two look identical until something is measured
   * against the wrong assumption.
   * @returns {string}
   */
  paintStatsJson() {
    let e, n;
    try {
      const r = _.drawengine_paintStatsJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * Timings for the most recent frame, as JSON.
   *
   * Exists because a frame measured from outside is just the rAF interval — the
   * display cadence plus everything else on the page — which cannot tell our paint
   * apart from the browser's own work. Three separate guesses at a slow frame were
   * wrong before this existed.
   * @returns {string}
   */
  paintStats() {
    let e, n;
    try {
      const r = _.drawengine_paintStats(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * @param {number} dx
   * @param {number} dy
   */
  panBy(e, n) {
    _.drawengine_panBy(this.__wbg_ptr, e, n);
  }
  /**
   * @param {string | null} [json]
   * @param {number | null} [x]
   * @param {number | null} [y]
   * @returns {boolean}
   */
  pasteJson(e, n, r) {
    var o = We(e) ? 0 : Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), i = Se;
    return _.drawengine_pasteJson(this.__wbg_ptr, o, i, !We(n), We(n) ? 0 : n, !We(r), We(r) ? 0 : r) !== 0;
  }
  pasteStyles() {
    _.drawengine_pasteStyles(this.__wbg_ptr);
  }
  /**
   * [`DrawEngine::paste_text`]: plain text as text elements, one per line, centred on
   * the **world** point `(x, y)` — what the host hands `pasteJson` too. The other branch
   * of a paste: a clipboard that is not this app's own element JSON is text.
   * @param {string} text
   * @param {number | null} [x]
   * @param {number | null} [y]
   * @returns {boolean}
   */
  pasteText(e, n, r) {
    const o = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), i = Se;
    return _.drawengine_pasteText(this.__wbg_ptr, o, i, !We(n), We(n) ? 0 : n, !We(r), We(r) ? 0 : r) !== 0;
  }
  /**
   * The id of the peer holding what is under `(sx, sy)`, if someone does — so a click
   * on something in use can say who is using it.
   * @param {number} sx
   * @param {number} sy
   * @returns {string | undefined}
   */
  peerAt(e, n) {
    const r = _.drawengine_peerAt(this.__wbg_ptr, e, n);
    let o;
    return r[0] !== 0 && (o = Re(r[0], r[1]), _.__wbindgen_free(r[0], r[1] * 1, 1)), o;
  }
  /**
   * Where a peer's laser pointer is, in world units, and whether they are pressing it:
   * their trail is drawn here in their colour, as it is on their screen.
   *
   * On the clock read now, not the last frame's: an idle board paints no frames, and a
   * point stamped with a stale time would be old enough to have faded on arrival.
   * @param {string} id
   * @param {string} color
   * @param {number} x
   * @param {number} y
   * @param {boolean} down
   */
  peerLaser(e, n, r, o, i) {
    const a = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), l = Se, c = Oe(n, _.__wbindgen_malloc, _.__wbindgen_realloc), u = Se;
    _.drawengine_peerLaser(this.__wbg_ptr, a, l, c, u, r, o, i);
  }
  /**
   * The pending cluster, for a host that wants to show it outside the canvas painter
   * (the shape-chooser strip's position, an inspector, a test).
   * @returns {string}
   */
  pendingFlowchartElementsJson() {
    let e, n;
    try {
      const r = _.drawengine_pendingFlowchartElementsJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * The font picker's hover: a family shown on the selected texts uncommitted, or —
   * with none — what the last hover changed given back. `setFontFamily` commits.
   * @param {number | null} [family]
   */
  previewFontFamily(e) {
    _.drawengine_previewFontFamily(this.__wbg_ptr, We(e) ? 16777215 : e);
  }
  /**
   * Shows a style without committing it — a slider in motion. `applyStyleJson` commits.
   * @param {string} json
   */
  previewStyleJson(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_previewStyleJson(this.__wbg_ptr, n, r);
  }
  redo() {
    _.drawengine_redo(this.__wbg_ptr);
  }
  /**
   * Commits a frame's name, trimmed, as one step — the host's input over the name
   * label calls this on Enter, blur or Escape alike. Emptied, the name falls back to
   * the generic default. See `FrameRenameRequest`.
   * @param {string} id
   * @param {string} name
   */
  renameFrame(e, n) {
    const r = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), o = Se, i = Oe(n, _.__wbindgen_malloc, _.__wbindgen_realloc), a = Se;
    _.drawengine_renameFrame(this.__wbg_ptr, r, o, i, a);
  }
  /**
   * @param {string} mode
   */
  reorderSelection(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_reorderSelection(this.__wbg_ptr, n, r);
  }
  /**
   * Whether a pasted link can be embedded, and what it resolves to, as JSON.
   *
   * Lets a host tell someone their link will not work *before* it puts an empty box
   * on the board for them.
   * @param {string} raw_url
   * @returns {string | undefined}
   */
  resolveEmbed(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se, o = _.drawengine_resolveEmbed(this.__wbg_ptr, n, r);
    let i;
    return o[0] !== 0 && (i = Re(o[0], o[1]), _.__wbindgen_free(o[0], o[1] * 1, 1)), i;
  }
  /**
   * The scene in a saved file, loaded — or why it could not be.
   *
   * The other door beside `loadScene`, and the one the oracle's `decodePngMetadata`
   * (`data/image.ts@1118751f:49-71`) and `decodeSvgBase64Payload`
   * (`export.ts@1118751f:531-563`) are. What the bytes *are* is the engine's question
   * and is answered in Rust: this takes a `File`'s bytes and nothing else, so a host
   * cannot pick a container, a key, or a reading of a bad chunk.
   *
   * **The scene is loaded here rather than handed back.** Two answers were available: a
   * result object the host then feeds to `loadScene`, or this. The first puts the whole
   * thing at risk in one line of the front — a host that forgot the second call would
   * open a file and see the board it already had, which is the same silence as a blank
   * board. Here a refusal cannot touch the scene at all, because the scene is replaced
   * on the one path that succeeded and on no other.
   *
   * `{ restored: true }`, or `{ refused: "malformed" | "not-ours" | "unreadable" }` —
   * the engine's three answers, and the host's whole job is to say one to a person.
   * @param {Uint8Array} bytes
   * @returns {any}
   */
  restoreFromImage(e) {
    const n = u9(e, _.__wbindgen_malloc), r = Se;
    return _.drawengine_restoreFromImage(this.__wbg_ptr, n, r);
  }
  /**
   * The families the board's texts use, each once: the picker's "In this scene".
   * @returns {Uint8Array}
   */
  sceneFontFamilies() {
    const e = _.drawengine_sceneFontFamilies(this.__wbg_ptr);
    var n = zc(e[0], e[1]).slice();
    return _.__wbindgen_free(e[0], e[1] * 1, 1), n;
  }
  selectAll() {
    _.drawengine_selectAll(this.__wbg_ptr);
  }
  /**
   * What a right-click selects: `id` with its group (`DrawEngine::select_element`).
   * @param {string} id
   */
  selectElement(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_selectElement(this.__wbg_ptr, n, r);
  }
  /**
   * @param {string} json
   */
  selectJson(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_selectJson(this.__wbg_ptr, n, r);
  }
  /**
   * @returns {boolean}
   */
  selectionIsGroup() {
    return _.drawengine_selectionIsGroup(this.__wbg_ptr) !== 0;
  }
  /**
   * @returns {boolean}
   */
  selectionLocked() {
    return _.drawengine_selectionLocked(this.__wbg_ptr) !== 0;
  }
  /**
   * Everything the properties panel shows, in one call. Ask once per `styleRevision`.
   * @returns {string}
   */
  selectionStyleJson() {
    let e, n;
    try {
      const r = _.drawengine_selectionStyleJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * Snapping to other elements while moving. Off by default; see
   * `DrawEngine::set_objects_snap`.
   * Alt, as held during the pointer move about to be reported. The eraser reads it
   * to un-mark; see `DrawEngine::set_alt_held`.
   * @param {boolean} held
   */
  setAltHeld(e) {
    _.drawengine_setAltHeld(this.__wbg_ptr, e);
  }
  /**
   * `"sharp"`, `"round"` or `"elbow"` for the selected arrows and the next one. Anything
   * else is ignored.
   * @param {string} arrow_type
   */
  setArrowType(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_setArrowType(this.__wbg_ptr, n, r);
  }
  /**
   * @param {string} json
   */
  setArrowheadsJson(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_setArrowheadsJson(this.__wbg_ptr, n, r);
  }
  /**
   * Ctrl/Cmd, as held for the pointer event about to be reported: an arrow binds to
   * nothing while it is down. See `DrawEngine::set_ctrl_held`.
   * @param {boolean} held
   */
  setCtrlHeld(e) {
    _.drawengine_setCtrlHeld(this.__wbg_ptr, e);
  }
  /**
   * Turns dynamic size on or off. When on, elements created while zoomed out get a
   * sizeScale so they look the same on screen as at 100% zoom.
   * @param {boolean} on
   */
  setDynamicSize(e) {
    _.drawengine_setDynamicSize(this.__wbg_ptr, e);
  }
  /**
   * @param {string} id
   * @param {string} text
   */
  setElementText(e, n) {
    const r = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), o = Se, i = Oe(n, _.__wbindgen_malloc, _.__wbindgen_realloc), a = Se;
    _.drawengine_setElementText(this.__wbg_ptr, r, o, i, a);
  }
  /**
   * Point embed `id` at another link, resolved by the same rules as `insertEmbed`.
   * Returns whether it changed.
   * @param {string} id
   * @param {string} raw_url
   * @returns {boolean}
   */
  setEmbedUrl(e, n) {
    const r = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), o = Se, i = Oe(n, _.__wbindgen_malloc, _.__wbindgen_realloc), a = Se;
    return _.drawengine_setEmbedUrl(this.__wbg_ptr, r, o, i, a) !== 0;
  }
  /**
   * An Excalidraw family id for the selected text, or for the next text when nothing
   * is selected. An id the engine does not draw with is ignored.
   * @param {number} family
   */
  setFontFamily(e) {
    _.drawengine_setFontFamily(this.__wbg_ptr, e);
  }
  /**
   * @param {number} size
   */
  setFontSize(e) {
    _.drawengine_setFontSize(this.__wbg_ptr, e);
  }
  /**
   * Replaces the grid settings.
   *
   * Takes JSON so the shape can gain fields without breaking the binding — the grid
   * gained `snap` separately from `enabled` for exactly that reason.
   * @param {string} json
   */
  setGridJson(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_setGridJson(this.__wbg_ptr, n, r);
  }
  /**
   * Selected labels wrap inside their shape (`true`) or keep their lines and widen it.
   * @param {boolean} wrap
   */
  setLabelWrap(e) {
    _.drawengine_setLabelWrap(this.__wbg_ptr, e);
  }
  /**
   * The Shapes picker: which figure — kind, sides, ratio — the tool draws next.
   * @param {string} json
   */
  setNextFigureJson(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_setNextFigureJson(this.__wbg_ptr, n, r);
  }
  /**
   * @param {string} json
   */
  setNextStyleJson(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_setNextStyleJson(this.__wbg_ptr, n, r);
  }
  /**
   * @param {boolean} on
   */
  setObjectsSnap(e) {
    _.drawengine_setObjectsSnap(this.__wbg_ptr, e);
  }
  /**
   * @param {Function | null} [cb]
   */
  setOnCameraChange(e) {
    _.drawengine_setOnCameraChange(this.__wbg_ptr, We(e) ? 0 : tn(e));
  }
  /**
   * Something the person should be told, as a stable code.
   *
   * A code and not a sentence: the wording, the language and the room it has to fit in
   * are the host's to decide, and a headless host is free to ignore it entirely.
   * @param {Function | null} [cb]
   */
  setOnNotice(e) {
    _.drawengine_setOnNotice(this.__wbg_ptr, We(e) ? 0 : tn(e));
  }
  /**
   * A double click opened the input over a frame's name label — see
   * `FrameRenameRequest`. The host commits with `renameFrame`.
   * @param {Function | null} [cb]
   */
  setOnRequestFrameRename(e) {
    _.drawengine_setOnRequestFrameRename(this.__wbg_ptr, We(e) ? 0 : tn(e));
  }
  /**
   * @param {Function | null} [cb]
   */
  setOnRequestTextEdit(e) {
    _.drawengine_setOnRequestTextEdit(this.__wbg_ptr, We(e) ? 0 : tn(e));
  }
  /**
   * @param {Function | null} [cb]
   */
  setOnSceneChange(e) {
    _.drawengine_setOnSceneChange(this.__wbg_ptr, We(e) ? 0 : tn(e));
  }
  /**
   * @param {Function | null} [cb]
   */
  setOnSelectionChange(e) {
    _.drawengine_setOnSelectionChange(this.__wbg_ptr, We(e) ? 0 : tn(e));
  }
  /**
   * @param {Function | null} [cb]
   */
  setOnToolChange(e) {
    _.drawengine_setOnToolChange(this.__wbg_ptr, We(e) ? 0 : tn(e));
  }
  /**
   * Tells the engine who else is in the room, what they hold and what their gesture in
   * progress looks like: a JSON array of [`crate::engine::Peer`]. See `engine/peers.rs`.
   * Anything unreadable is ignored rather than clearing the peers — a malformed frame
   * from one peer must not release everyone's holds.
   * @param {string} json
   */
  setPeers(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_setPeers(this.__wbg_ptr, n, r);
  }
  /**
   * Numbers the frames `json` lists (a JSON array of ids) 0, 1, 2… on the presentation
   * path, as one step. See `DrawEngine::set_presentation_path`.
   * @param {string} json
   */
  setPresentationPath(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_setPresentationPath(this.__wbg_ptr, n, r);
  }
  /**
   * `prefers-reduced-motion`: the host reads `matchMedia` (WASM cannot) and keeps this
   * current. An eased camera move — Shift+1/2, zoom in/out/reset, fit — lands at once
   * rather than animating while it is set.
   * @param {boolean} on
   */
  setReducedMotion(e) {
    _.drawengine_setReducedMotion(this.__wbg_ptr, e);
  }
  /**
   * @param {string} json
   */
  setSceneJson(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_setSceneJson(this.__wbg_ptr, n, r);
  }
  /**
   * `"left"`, `"center"` or `"right"`. Anything else is ignored rather than coerced,
   * so a typo in the host is a control that does nothing instead of a scene holding a
   * value the engine will not read back.
   * @param {string} align
   */
  setTextAlign(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_setTextAlign(this.__wbg_ptr, n, r);
  }
  /**
   * Selected free texts size to their text (`true`) or keep a fixed width (`false`).
   * @param {boolean} auto_resize
   */
  setTextAutoResize(e) {
    _.drawengine_setTextAutoResize(this.__wbg_ptr, e);
  }
  /**
   * Re-widths a dragged-out text column and re-wraps it. Ignored for auto-sizing
   * text, which has no width of its own to impose.
   * @param {string} id
   * @param {number} width
   */
  setTextBoxWidth(e, n) {
    const r = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), o = Se;
    _.drawengine_setTextBoxWidth(this.__wbg_ptr, r, o, n);
  }
  /**
   * [`setTextAutoResize`](Self::set_text_auto_resize) and
   * [`setLabelWrap`](Self::set_label_wrap) together, as one step of undo: the wrap
   * row's own sense, `true` for "Wrap", `false` for "Grow".
   * @param {boolean} wrap
   */
  setTextWrap(e) {
    _.drawengine_setTextWrap(this.__wbg_ptr, e);
  }
  /**
   * @param {string} json
   */
  setTheme(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_setTheme(this.__wbg_ptr, n, r);
  }
  /**
   * @param {boolean} locked
   */
  setToolLocked(e) {
    _.drawengine_setToolLocked(this.__wbg_ptr, e);
  }
  /**
   * @param {string} tool
   */
  setTool(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_setTool(this.__wbg_ptr, n, r);
  }
  /**
   * `"top"`, `"middle"` or `"bottom"`.
   * @param {string} align
   */
  setVerticalAlign(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    _.drawengine_setVerticalAlign(this.__wbg_ptr, n, r);
  }
  /**
   * How far the host's own UI reaches over each side of the canvas, in CSS pixels —
   * measured by the host, which has the layout. A flowchart reveal keeps clear of it.
   * @param {number} top
   * @param {number} right
   * @param {number} bottom
   * @param {number} left
   */
  setViewportOffsets(e, n, r, o) {
    _.drawengine_setViewportOffsets(this.__wbg_ptr, e, n, r, o);
  }
  /**
   * @param {number} width
   * @param {number} height
   * @param {number} dpr
   */
  setViewport(e, n, r) {
    _.drawengine_setViewport(this.__wbg_ptr, e, n, r);
  }
  /**
   * The type the panel shows pressed: `"rectangle"`, `"line"`, `"sharpArrow"`,
   * `"curvedArrow"`, `"elbowArrow"`, and nothing when the selection disagrees on it or
   * holds nothing to switch.
   * @returns {string | undefined}
   */
  sharedConversionType() {
    const e = _.drawengine_sharedConversionType(this.__wbg_ptr);
    let n;
    return e[0] !== 0 && (n = Re(e[0], e[1]), _.__wbindgen_free(e[0], e[1] * 1, 1)), n;
  }
  /**
   * Ctrl/Cmd+Shift+> (`true`) and < (`false`): the selected texts a tenth bigger or
   * smaller, each from its own size.
   * @param {boolean} increase
   */
  stepFontSize(e) {
    _.drawengine_stepFontSize(this.__wbg_ptr, e);
  }
  /**
   * Moves whenever `selectionStyleJson` may have.
   * @returns {number}
   */
  styleRevision() {
    return _.drawengine_styleRevision(this.__wbg_ptr) >>> 0;
  }
  /**
   * Where the open text is and how it looks (`TextEditLayout`), as JSON — empty when
   * none is open.
   * @returns {string}
   */
  textEditLayoutJson() {
    let e, n;
    try {
      const r = _.drawengine_textEditLayoutJson(this.__wbg_ptr);
      return e = r[0], n = r[1], Re(r[0], r[1]);
    } finally {
      _.__wbindgen_free(e, n, 1);
    }
  }
  /**
   * The text element `id` as it would be with `text` in it, uncommitted, as JSON —
   * empty when `id` is not a text. What a host on the one-shot `setElementText` shows
   * peers while typing; on the session, `gestureElementsJson` carries it.
   * @param {string} id
   * @param {string} text
   * @returns {string}
   */
  textPreviewJson(e, n) {
    let r, o;
    try {
      const i = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), a = Se, l = Oe(n, _.__wbindgen_malloc, _.__wbindgen_realloc), c = Se, u = _.drawengine_textPreviewJson(this.__wbg_ptr, i, a, l, c);
      return r = u[0], o = u[1], Re(u[0], u[1]);
    } finally {
      _.__wbindgen_free(r, o, 1);
    }
  }
  /**
   * Ctrl+G: group what is loose, ungroup what is already exactly one group.
   *
   * A deliberate divergence — the oracle's Ctrl+G is a no-op on a grouped selection,
   * which leaves the key with no inverse. See `docs/reference/groups.md`.
   */
  toggleGroupSelection() {
    _.drawengine_toggleGroupSelection(this.__wbg_ptr);
  }
  toggleLockSelection() {
    _.drawengine_toggleLockSelection(this.__wbg_ptr);
  }
  /**
   * Closes the selected line(s) into filled polygons, or opens them back up. Whether
   * this would do anything (`canTogglePolygon`) and whether the toggle should show
   * pressed (`isPolygon`) are both read off `selectionStyle()`, in one pass with the
   * rest of the panel — not asked for here.
   */
  togglePolygon() {
    _.drawengine_togglePolygon(this.__wbg_ptr);
  }
  /**
   * "Unbind text": each selected shape's label becomes free text.
   */
  unbindText() {
    _.drawengine_unbindText(this.__wbg_ptr);
  }
  undo() {
    _.drawengine_undo(this.__wbg_ptr);
  }
  ungroupSelection() {
    _.drawengine_ungroupSelection(this.__wbg_ptr);
  }
  /**
   * The board menu's "Unlock all" (`DrawEngine::unlock_all`).
   */
  unlockAll() {
    _.drawengine_unlockAll(this.__wbg_ptr);
  }
  /**
   * The open text with `text` typed into it, laid out and its shape grown, without a
   * step or a stamp. `false` when no text is open: the editor has nothing to type into.
   * @param {string} text
   * @returns {boolean}
   */
  updateTextEdit(e) {
    const n = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), r = Se;
    return _.drawengine_updateTextEdit(this.__wbg_ptr, n, r) !== 0;
  }
  /**
   * Replaces the image `image_id` with one picture, the SVG `data:` URL `data_url`, in
   * the same box. Returns `{"id":"…"}` or `{"refused":"…"}`.
   * @param {string} image_id
   * @param {string} data_url
   * @param {string} options_json
   * @returns {string}
   */
  vectorizeToPicture(e, n, r) {
    let o, i;
    try {
      const a = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), l = Se, c = Oe(n, _.__wbindgen_malloc, _.__wbindgen_realloc), u = Se, f = Oe(r, _.__wbindgen_malloc, _.__wbindgen_realloc), d = Se, h = _.drawengine_vectorizeToPicture(this.__wbg_ptr, a, l, c, u, f, d);
      return o = h[0], i = h[1], Re(h[0], h[1]);
    } finally {
      _.__wbindgen_free(o, i, 1);
    }
  }
  /**
   * Replaces the image `image_id` with its traced rings — draw-trace's
   * `TraceSession.rings()`, as three typed arrays — as a group of filled lines.
   * `options_json` is a `VectorizeOptions`. Returns `{"ids":[…]}` or `{"refused":"…"}`.
   * @param {string} image_id
   * @param {Uint32Array} colours
   * @param {Uint32Array} lengths
   * @param {Float64Array} coords
   * @param {string} options_json
   * @returns {string}
   */
  vectorizeToShapes(e, n, r, o, i) {
    let a, l;
    try {
      const c = Oe(e, _.__wbindgen_malloc, _.__wbindgen_realloc), u = Se, f = zh(n, _.__wbindgen_malloc), d = Se, h = zh(r, _.__wbindgen_malloc), g = Se, v = d9(o, _.__wbindgen_malloc), w = Se, b = Oe(i, _.__wbindgen_malloc, _.__wbindgen_realloc), k = Se, P = _.drawengine_vectorizeToShapes(this.__wbg_ptr, c, u, f, d, h, g, v, w, b, k);
      return a = P[0], l = P[1], Re(P[0], P[1]);
    } finally {
      _.__wbindgen_free(a, l, 1);
    }
  }
  /**
   * Whether pointer moves arriving with no button of the host's own down are wanted.
   * See [`DrawEngine::wants_pointer_moves`].
   * @returns {boolean}
   */
  wantsPointerMoves() {
    return _.drawengine_wantsPointerMoves(this.__wbg_ptr) !== 0;
  }
  /**
   * One wheel event's worth of zoom, anchored at the cursor.
   *
   * Takes the raw `WheelEvent.deltaY` rather than a factor the host worked out: what a
   * wheel delta is worth differs per browser and per device, and it is arithmetic, so
   * it belongs here where every host shares one answer.
   * @param {number} sx
   * @param {number} sy
   * @param {number} delta_y
   */
  wheelZoom(e, n, r) {
    _.drawengine_wheelZoom(this.__wbg_ptr, e, n, r);
  }
  /**
   * "Wrap text in a container": a rectangle around each selected free text.
   */
  wrapTextInContainer() {
    _.drawengine_wrapTextInContainer(this.__wbg_ptr);
  }
  /**
   * @param {number} sx
   * @param {number} sy
   * @param {number} factor
   */
  zoomAt(e, n, r) {
    _.drawengine_zoomAt(this.__wbg_ptr, e, n, r);
  }
  zoomIn() {
    _.drawengine_zoomIn(this.__wbg_ptr);
  }
  zoomOut() {
    _.drawengine_zoomOut(this.__wbg_ptr);
  }
  zoomReset() {
    _.drawengine_zoomReset(this.__wbg_ptr);
  }
  zoomToFitSelectionInViewport() {
    _.drawengine_zoomToFitSelectionInViewport(this.__wbg_ptr);
  }
  zoomToFitSelection() {
    _.drawengine_zoomToFitSelection(this.__wbg_ptr);
  }
  zoomToFit() {
    _.drawengine_zoomToFit(this.__wbg_ptr);
  }
  /**
   * @param {number | null} [padding]
   */
  zoomToSelection(e) {
    _.drawengine_zoomToSelection(this.__wbg_ptr, !We(e), We(e) ? 0 : e);
  }
};
Symbol.dispose && (Oc.prototype[Symbol.dispose] = Oc.prototype.free);
function e9() {
  return _.maxZoom();
}
function t9() {
  return _.minZoom();
}
function n9(t, e, n, r, o) {
  const i = _.screenToWorld(t, e, n, r, o);
  var a = Vu(i[0], i[1]).slice();
  return _.__wbindgen_free(i[0], i[1] * 8, 8), a;
}
function r9(t, e, n, r, o) {
  const i = _.worldToScreen(t, e, n, r, o);
  var a = Vu(i[0], i[1]).slice();
  return _.__wbindgen_free(i[0], i[1] * 8, 8), a;
}
function o9() {
  return {
    __proto__: null,
    "./draw_engine_bg.js": {
      __proto__: null,
      __wbg___wbindgen_is_undefined_8c687d0b90d5b524: function(e) {
        return e === void 0;
      },
      __wbg___wbindgen_string_get_92ab86bb19cbc12f: function(e, n) {
        const r = n, o = typeof r == "string" ? r : void 0;
        var i = We(o) ? 0 : Oe(o, _.__wbindgen_malloc, _.__wbindgen_realloc), a = Se;
        Oh().setInt32(e + 4, a, !0), Oh().setInt32(e + 0, i, !0);
      },
      __wbg___wbindgen_throw_5d9e815e6fdf150f: function(e, n) {
        throw new Error(Re(e, n));
      },
      __wbg__wbg_cb_unref_997e73d32238e655: function(e) {
        e._wbg_cb_unref();
      },
      __wbg_apply_3886db735292d1f0: function() {
        return Mt(function(e, n, r) {
          return Reflect.apply(e, n, r);
        }, arguments);
      },
      __wbg_arc_e3bb5e0478f5d999: function() {
        return Mt(function(e, n, r, o, i, a) {
          e.arc(n, r, o, i, a);
        }, arguments);
      },
      __wbg_arrayBuffer_432de2b072afe7fb: function(e) {
        return e.arrayBuffer();
      },
      __wbg_beginPath_ccad41b15817641f: function(e) {
        e.beginPath();
      },
      __wbg_bezierCurveTo_97c5663e02b1b33b: function(e, n, r, o, i, a, l) {
        e.bezierCurveTo(n, r, o, i, a, l);
      },
      __wbg_bezierCurveTo_e87c7fa3b38dd27b: function(e, n, r, o, i, a, l) {
        e.bezierCurveTo(n, r, o, i, a, l);
      },
      __wbg_call_6bcf8d3e20937e46: function() {
        return Mt(function(e, n, r) {
          return e.call(n, r);
        }, arguments);
      },
      __wbg_cancelAnimationFrame_4fc0f227c45abccf: function() {
        return Mt(function(e, n) {
          e.cancelAnimationFrame(n);
        }, arguments);
      },
      __wbg_clearRect_60e914c5e35403c7: function(e, n, r, o, i) {
        e.clearRect(n, r, o, i);
      },
      __wbg_clip_4966d52d0c94b5c3: function(e, n) {
        e.clip(n);
      },
      __wbg_clip_b4135b1f98d3018c: function(e) {
        e.clip();
      },
      __wbg_closePath_b220de6b77a28ce4: function(e) {
        e.closePath();
      },
      __wbg_closePath_f1cbbee0f99bf1e4: function(e) {
        e.closePath();
      },
      __wbg_complete_58758fdaef405c9a: function(e) {
        return e.complete;
      },
      __wbg_createElement_b9024dc5ba95ac27: function() {
        return Mt(function(e, n, r) {
          return e.createElement(Re(n, r));
        }, arguments);
      },
      __wbg_document_c7f486c52d63d24e: function(e) {
        const n = e.document;
        return We(n) ? 0 : tn(n);
      },
      __wbg_drawImage_528b1fef60ca83d0: function() {
        return Mt(function(e, n, r, o, i, a) {
          e.drawImage(n, r, o, i, a);
        }, arguments);
      },
      __wbg_drawImage_a058067efeef931f: function() {
        return Mt(function(e, n, r, o) {
          e.drawImage(n, r, o);
        }, arguments);
      },
      __wbg_ellipse_6bf2ec2f8845cba9: function() {
        return Mt(function(e, n, r, o, i, a, l, c) {
          e.ellipse(n, r, o, i, a, l, c);
        }, arguments);
      },
      __wbg_fillRect_ff9957352a08db2c: function(e, n, r, o, i) {
        e.fillRect(n, r, o, i);
      },
      __wbg_fillText_9b463cd65b9c1016: function() {
        return Mt(function(e, n, r, o, i) {
          e.fillText(Re(n, r), o, i);
        }, arguments);
      },
      __wbg_fill_61b0872bf5d91622: function(e) {
        e.fill();
      },
      __wbg_fill_69a1a2c7866d9d49: function(e, n) {
        e.fill(n);
      },
      __wbg_getContext_e0c05ffee530bdcf: function() {
        return Mt(function(e, n, r) {
          const o = e.getContext(Re(n, r));
          return We(o) ? 0 : tn(o);
        }, arguments);
      },
      __wbg_getDate_8e7807f062ade36a: function(e) {
        return e.getDate();
      },
      __wbg_getFullYear_0cfd5a75cf3d5856: function(e) {
        return e.getFullYear();
      },
      __wbg_getMonth_01ce17d889ed7e5e: function(e) {
        return e.getMonth();
      },
      __wbg_get_989d0a1309644f2b: function() {
        return Mt(function(e, n) {
          return Reflect.get(e, n);
        }, arguments);
      },
      __wbg_height_c15ee46a1345e9af: function(e) {
        return e.height;
      },
      __wbg_instanceof_CanvasRenderingContext2d_bde5245b14027f3f: function(e) {
        let n;
        try {
          n = e instanceof CanvasRenderingContext2D;
        } catch {
          n = !1;
        }
        return n;
      },
      __wbg_instanceof_HtmlCanvasElement_4d7e131643d814c1: function(e) {
        let n;
        try {
          n = e instanceof HTMLCanvasElement;
        } catch {
          n = !1;
        }
        return n;
      },
      __wbg_instanceof_Window_a3b8566f0a9c5d1a: function(e) {
        let n;
        try {
          n = e instanceof Window;
        } catch {
          n = !1;
        }
        return n;
      },
      __wbg_length_31bdaf014f5fbde2: function(e) {
        return e.length;
      },
      __wbg_lineTo_3256517fc9554e23: function(e, n, r) {
        e.lineTo(n, r);
      },
      __wbg_lineTo_58ce7f44fe9cb0ef: function(e, n, r) {
        e.lineTo(n, r);
      },
      __wbg_measureText_1733ac2408cd5f5e: function() {
        return Mt(function(e, n, r) {
          return e.measureText(Re(n, r));
        }, arguments);
      },
      __wbg_moveTo_0942f3918a21430a: function(e, n, r) {
        e.moveTo(n, r);
      },
      __wbg_moveTo_2e2b57a16e7eda7b: function(e, n, r) {
        e.moveTo(n, r);
      },
      __wbg_new_180f1022bb6ee517: function(e) {
        return new Date(e);
      },
      __wbg_new_1da3429bc3c4541c: function(e) {
        return new Uint8Array(e);
      },
      __wbg_new_271ea6bf8dae55cf: function() {
        return Mt(function() {
          return new Path2D();
        }, arguments);
      },
      __wbg_new_766fc336a755bf11: function() {
        return Mt(function() {
          return new Image();
        }, arguments);
      },
      __wbg_new_8f72ed7c652bf5a2: function(e, n) {
        try {
          var r = { a: e, b: n }, o = (a, l) => {
            const c = r.a;
            r.a = 0;
            try {
              return a9(c, r.b, a, l);
            } finally {
              r.a = c;
            }
          };
          return new Promise(o);
        } finally {
          r.a = 0;
        }
      },
      __wbg_new_bebc3f4757acf305: function() {
        return new Object();
      },
      __wbg_new_ffa92086ea89f79c: function() {
        return new Array();
      },
      __wbg_new_from_slice_4ee02165f9de919e: function(e, n) {
        return new Uint8Array(zc(e, n));
      },
      __wbg_new_with_path_string_a6c70c301cea56a3: function() {
        return Mt(function(e, n) {
          return new Path2D(Re(e, n));
        }, arguments);
      },
      __wbg_new_with_u8_array_sequence_and_options_19dab14721682b5e: function() {
        return Mt(function(e, n) {
          return new Blob(e, n);
        }, arguments);
      },
      __wbg_normalize_508c6a234fd446b2: function(e, n, r) {
        return e.normalize(Re(n, r));
      },
      __wbg_now_0b7736bc17fd7719: function(e) {
        return e.now();
      },
      __wbg_now_d1fb6650485d7f3e: function() {
        return Date.now();
      },
      __wbg_performance_d96ad0b441f4510a: function(e) {
        const n = e.performance;
        return We(n) ? 0 : tn(n);
      },
      __wbg_prototypesetcall_ae9f5e7459250748: function(e, n, r) {
        Uint8Array.prototype.set.call(zc(e, n), r);
      },
      __wbg_push_bfdf956ba476f65b: function(e, n) {
        return e.push(n);
      },
      __wbg_quadraticCurveTo_06773b6ac58ded9b: function(e, n, r, o, i) {
        e.quadraticCurveTo(n, r, o, i);
      },
      __wbg_random_7bce4e9e78e2e0d0: function() {
        return Math.random();
      },
      __wbg_rect_72ec16500f72e6f3: function(e, n, r, o, i) {
        e.rect(n, r, o, i);
      },
      __wbg_requestAnimationFrame_4988887658fcee2e: function() {
        return Mt(function(e, n) {
          return e.requestAnimationFrame(n);
        }, arguments);
      },
      __wbg_restore_eecc6aaa55774880: function(e) {
        e.restore();
      },
      __wbg_roundRect_6350b7b8c0e3129c: function() {
        return Mt(function(e, n, r, o, i, a) {
          e.roundRect(n, r, o, i, a);
        }, arguments);
      },
      __wbg_save_c33ea55c57a4e522: function(e) {
        e.save();
      },
      __wbg_setLineDash_533fe9be7e5b7502: function() {
        return Mt(function(e, n) {
          e.setLineDash(n);
        }, arguments);
      },
      __wbg_setTransform_a79839e493a9863e: function() {
        return Mt(function(e, n, r, o, i, a, l) {
          e.setTransform(n, r, o, i, a, l);
        }, arguments);
      },
      __wbg_set_a377297433dfea63: function() {
        return Mt(function(e, n, r) {
          return Reflect.set(e, n, r);
        }, arguments);
      },
      __wbg_set_font_50854c5bdd1ca607: function(e, n, r) {
        e.font = Re(n, r);
      },
      __wbg_set_globalAlpha_fead6b3865673822: function(e, n) {
        e.globalAlpha = n;
      },
      __wbg_set_height_698fb3b255bc1348: function(e, n) {
        e.height = n >>> 0;
      },
      __wbg_set_lineCap_83ca7eaf0e7f233d: function(e, n, r) {
        e.lineCap = Re(n, r);
      },
      __wbg_set_lineJoin_4183d91ee3d5aeea: function(e, n, r) {
        e.lineJoin = Re(n, r);
      },
      __wbg_set_lineWidth_0b0f32c89c240172: function(e, n) {
        e.lineWidth = n;
      },
      __wbg_set_onload_5befaef425953637: function(e, n) {
        e.onload = n;
      },
      __wbg_set_src_daa50ad46d26c9bb: function(e, n, r) {
        e.src = Re(n, r);
      },
      __wbg_set_textAlign_b3d2e546635621d4: function(e, n, r) {
        e.textAlign = Re(n, r);
      },
      __wbg_set_textBaseline_41538118f83d0399: function(e, n, r) {
        e.textBaseline = Re(n, r);
      },
      __wbg_set_type_69954a3c7c11a724: function(e, n, r) {
        e.type = Re(n, r);
      },
      __wbg_set_width_4c3a2252e0dea033: function(e, n) {
        e.width = n >>> 0;
      },
      __wbg_static_accessor_GLOBAL_8eb4cd83130a11a0: function() {
        const e = typeof global > "u" ? null : global;
        return We(e) ? 0 : tn(e);
      },
      __wbg_static_accessor_GLOBAL_THIS_1e7044f654e934db: function() {
        const e = typeof globalThis > "u" ? null : globalThis;
        return We(e) ? 0 : tn(e);
      },
      __wbg_static_accessor_SELF_d8b50611246a6d92: function() {
        const e = typeof self > "u" ? null : self;
        return We(e) ? 0 : tn(e);
      },
      __wbg_static_accessor_WINDOW_fd0bc376bf0f8b42: function() {
        const e = typeof window > "u" ? null : window;
        return We(e) ? 0 : tn(e);
      },
      __wbg_strokeRect_a5ecc238952f1eb8: function(e, n, r, o, i) {
        e.strokeRect(n, r, o, i);
      },
      __wbg_stroke_8a243e7601bb8549: function(e) {
        e.stroke();
      },
      __wbg_stroke_f885538d88984637: function(e, n) {
        e.stroke(n);
      },
      __wbg_toBlob_781834792cb24a84: function() {
        return Mt(function(e, n) {
          e.toBlob(n);
        }, arguments);
      },
      __wbg_width_b0c7f2ae9ce3ffb0: function(e) {
        return e.width;
      },
      __wbg_width_b5e609025d3f7451: function(e) {
        return e.width;
      },
      __wbindgen_generic_0000000000000001: function(e, n) {
        return Dl(e, n, s9);
      },
      __wbindgen_generic_0000000000000002: function(e, n) {
        return Dl(e, n, l9);
      },
      __wbindgen_generic_0000000000000003: function(e, n) {
        return Dl(e, n, i9);
      },
      __wbindgen_generic_0000000000000004: function(e) {
        return e;
      },
      __wbindgen_generic_0000000000000005: function(e, n) {
        return Re(e, n);
      },
      __wbindgen_init_externref_table: function() {
        const e = _.__wbindgen_externrefs, n = e.grow(4);
        e.set(0, void 0), e.set(n + 0, void 0), e.set(n + 1, null), e.set(n + 2, !0), e.set(n + 3, !1);
      }
    }
  };
}
function i9(t, e) {
  _.wasm_bindgen_566563287fc955cb___convert__closures_____invoke_______true_(t, e);
}
function s9(t, e, n) {
  _.wasm_bindgen_566563287fc955cb___convert__closures_____invoke___wasm_bindgen_566563287fc955cb___JsValue______true_(t, e, n);
}
function a9(t, e, n, r) {
  _.wasm_bindgen_566563287fc955cb___convert__closures_____invoke___js_sys_293d4455385da689___Function_fn_wasm_bindgen_566563287fc955cb___JsValue_____wasm_bindgen_566563287fc955cb___sys__Undefined___js_sys_293d4455385da689___Function_fn_wasm_bindgen_566563287fc955cb___JsValue_____wasm_bindgen_566563287fc955cb___sys__Undefined_______true_(t, e, n, r);
}
function l9(t, e, n) {
  _.wasm_bindgen_566563287fc955cb___convert__closures_____invoke___core_6a51abefd5362b2___option__Option_web_sys_43b0e888a7fac55a___features__gen_Blob__Blob_______true_(t, e, We(n) ? 0 : tn(n));
}
const Ih = typeof FinalizationRegistry > "u" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((t) => _.__wbg_drawengine_free(t, 1));
function tn(t) {
  const e = _.__externref_table_alloc();
  return _.__wbindgen_externrefs.set(e, t), e;
}
const Mh = typeof FinalizationRegistry > "u" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((t) => _.__wbindgen_destroy_closure(t.a, t.b));
function Vu(t, e) {
  return t = t >>> 0, um().subarray(t / 8, t / 8 + e);
}
function zc(t, e) {
  return t = t >>> 0, Ro().subarray(t / 1, t / 1 + e);
}
let Xr = null;
function Oh() {
  return (Xr === null || Xr.buffer.detached === !0 || Xr.buffer.detached === void 0 && Xr.buffer !== _.memory.buffer) && (Xr = new DataView(_.memory.buffer)), Xr;
}
let Ci = null;
function um() {
  return (Ci === null || Ci.byteLength === 0) && (Ci = new Float64Array(_.memory.buffer)), Ci;
}
function Re(t, e) {
  return p9(t >>> 0, e);
}
let Ai = null;
function c9() {
  return (Ai === null || Ai.byteLength === 0) && (Ai = new Uint32Array(_.memory.buffer)), Ai;
}
let Pi = null;
function Ro() {
  return (Pi === null || Pi.byteLength === 0) && (Pi = new Uint8Array(_.memory.buffer)), Pi;
}
function Mt(t, e) {
  try {
    return t.apply(this, e);
  } catch (n) {
    const r = tn(n);
    _.__wbindgen_exn_store(r);
  }
}
function We(t) {
  return t == null;
}
function Dl(t, e, n) {
  const r = { a: t, b: e, cnt: 1 }, o = (...i) => {
    r.cnt++;
    const a = r.a;
    r.a = 0;
    try {
      return n(a, r.b, ...i);
    } finally {
      r.a = a, o._wbg_cb_unref();
    }
  };
  return o._wbg_cb_unref = () => {
    --r.cnt === 0 && (_.__wbindgen_destroy_closure(r.a, r.b), r.a = 0, Mh.unregister(r));
  }, Mh.register(o, r, r), o;
}
function zh(t, e) {
  const n = e(t.length * 4, 4) >>> 0;
  return c9().set(t, n / 4), Se = t.length, n;
}
function u9(t, e) {
  const n = e(t.length * 1, 1) >>> 0;
  return Ro().set(t, n / 1), Se = t.length, n;
}
function d9(t, e) {
  const n = e(t.length * 8, 8) >>> 0;
  return um().set(t, n / 8), Se = t.length, n;
}
function Oe(t, e, n) {
  if (n === void 0) {
    const l = Hi.encode(t), c = e(l.length, 1) >>> 0;
    return Ro().subarray(c, c + l.length).set(l), Se = l.length, c;
  }
  let r = t.length, o = e(r, 1) >>> 0;
  const i = Ro();
  let a = 0;
  for (; a < r; a++) {
    const l = t.charCodeAt(a);
    if (l > 127) break;
    i[o + a] = l;
  }
  if (a !== r) {
    a !== 0 && (t = t.slice(a)), o = n(o, r, r = a + t.length * 3, 1) >>> 0;
    const l = Ro().subarray(o + a, o + r), c = Hi.encodeInto(t, l);
    a += c.written, o = n(o, r, a, 1) >>> 0;
  }
  return Se = a, o;
}
function f9(t) {
  const e = _.__wbindgen_externrefs.get(t);
  return _.__externref_table_dealloc(t), e;
}
let Ws = new TextDecoder("utf-8", { ignoreBOM: !0, fatal: !0 });
Ws.decode();
const h9 = 2146435072;
let Nl = 0;
function p9(t, e) {
  return Nl += e, Nl >= h9 && (Ws = new TextDecoder("utf-8", { ignoreBOM: !0, fatal: !0 }), Ws.decode(), Nl = e), Ws.decode(Ro().subarray(t, t + e));
}
const Hi = new TextEncoder();
"encodeInto" in Hi || (Hi.encodeInto = function(t, e) {
  const n = Hi.encode(t);
  return e.set(n), {
    read: t.length,
    written: n.length
  };
});
let Se = 0, _;
function g9(t, e) {
  return _ = t.exports, Xr = null, Ci = null, Ai = null, Pi = null, _.__wbindgen_start(), _;
}
async function v9(t, e) {
  if (typeof Response == "function" && t instanceof Response) {
    if (!t.ok)
      throw new Error(`failed to fetch Wasm: ${t.status} ${t.statusText} fetching '${t.url}'`);
    if (typeof WebAssembly.instantiateStreaming == "function")
      try {
        return await WebAssembly.instantiateStreaming(t, e);
      } catch (o) {
        if (n(t.type) && t.headers.get("Content-Type") !== "application/wasm")
          console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", o);
        else
          throw o;
      }
    const r = await t.arrayBuffer();
    return await WebAssembly.instantiate(r, e);
  } else {
    const r = await WebAssembly.instantiate(t, e);
    return r instanceof WebAssembly.Instance ? { instance: r, module: t } : r;
  }
  function n(r) {
    switch (r) {
      case "basic":
      case "cors":
      case "default":
        return !0;
    }
    return !1;
  }
}
async function dm(t) {
  if (_ !== void 0) return _;
  t !== void 0 && (Object.getPrototypeOf(t) === Object.prototype ? { module_or_path: t } = t : console.warn("using deprecated parameters for the initialization function; pass a single object instead")), t === void 0 && (t = new URL("" + new URL("draw_engine_bg.wasm", import.meta.url).href, import.meta.url));
  const e = o9();
  (typeof t == "string" || typeof Request == "function" && t instanceof Request || typeof URL == "function" && t instanceof URL) && (t = fetch(t));
  const { instance: n, module: r } = await v9(await t, e);
  return g9(n);
}
const m9 = "5";
typeof window < "u" && ((window.__svelte ??= {}).v ??= /* @__PURE__ */ new Set()).add(m9);
const cr = {
  strokeColor: "#1e1e1e",
  backgroundColor: "transparent",
  // The engine's own `DrawElementStyle::default()`, kept in step with it: the placeholder
  // a panel shows before an engine exists, and the fallback `parseJson` reaches for. The
  // oracle's `DEFAULT_ELEMENT_PROPS.fillStyle` is `"solid"`
  // (packages/common/src/constants.ts@1118751f:522).
  fillStyle: "solid",
  strokeWidth: 2,
  strokeStyle: "solid",
  roughness: 1,
  opacity: 100,
  roundness: 8
}, _9 = { kind: "polygon", sides: 6 }, fm = {
  enabled: !1,
  size: 20,
  step: 5,
  snap: !0
}, Ia = {
  background: "#ffffff",
  grid: "rgba(17, 17, 17, 0.06)",
  accent: "#6965db",
  bindingHighlight: "rgb(106, 189, 252)",
  bindingMidpoint: "rgba(65, 65, 65, 0.5)"
}, y9 = {
  background: "#191919",
  grid: "rgba(255, 255, 255, 0.06)",
  accent: "#a8a5ff",
  bindingHighlight: "rgb(104, 182, 240)",
  bindingMidpoint: "rgba(237, 237, 237, 0.8)"
};
class hm {
  constructor(e = []) {
    this.elements = e;
  }
  ordered() {
    return this.elements.filter((e) => !e.isDeleted);
  }
  toArray() {
    return this.elements;
  }
}
const pm = {
  count: 0,
  kinds: [],
  filledKinds: [],
  textAlignable: !1,
  verticalAlignable: !1,
  canAlign: !1,
  canDistribute: !1,
  canTogglePolygon: !1,
  isGroup: !1,
  strokeColor: cr.strokeColor,
  backgroundColor: cr.backgroundColor,
  fillStyle: cr.fillStyle,
  strokeWidth: cr.strokeWidth,
  strokeStyle: cr.strokeStyle,
  roughness: cr.roughness,
  opacity: cr.opacity,
  edges: cr.roundness == null ? "sharp" : "round",
  startArrowhead: "none",
  endArrowhead: "arrow",
  arrowType: "round",
  isPolygon: null,
  fontSize: 20,
  fontFamily: 5,
  textAlign: "left",
  verticalAlign: "middle",
  hasFreeText: !1,
  autoResize: null,
  hasLabel: !1,
  labelWrap: null,
  canBindText: !1,
  canUnbindText: !1,
  figureKind: null,
  figureSides: null,
  figureRatio: null,
  figureHasSides: !1,
  figureHasRatio: !1,
  strokeDomain: "regular",
  backgroundDomain: "regular"
};
function b9(t) {
  return t.type === "line" || t.type === "arrow";
}
function aa(t) {
  try {
    const e = JSON.parse(t);
    if (e?.type === "osidraw" && Array.isArray(e.elements)) return e.elements;
  } catch {
  }
  return null;
}
function Po(t, e, n) {
  const r = r9(t.x, t.y, t.scale, e, n);
  return { x: r[0] ?? Number.NaN, y: r[1] ?? Number.NaN };
}
function Lc(t, e, n) {
  const r = n9(t.x, t.y, t.scale, e, n);
  return { x: r[0] ?? Number.NaN, y: r[1] ?? Number.NaN };
}
function w9() {
  return t9();
}
function k9() {
  return e9();
}
const Pn = {
  pointerEvents: 0,
  engineSteps: 0,
  hitTests: 0,
  hitTestMs: 0,
  maxHitTestMs: 0
};
function S9() {
  Pn.pointerEvents += 1;
}
function x9() {
  Pn.engineSteps += 1;
}
function E9(t) {
  const e = performance.now();
  try {
    return t();
  } finally {
    const n = performance.now() - e;
    Pn.hitTests += 1, Pn.hitTestMs += n, n > Pn.maxHitTestMs && (Pn.maxHitTestMs = n);
  }
}
function T9() {
  return { ...Pn };
}
function C9() {
  Pn.pointerEvents = 0, Pn.engineSteps = 0, Pn.hitTests = 0, Pn.hitTestMs = 0, Pn.maxHitTestMs = 0;
}
let Bl = null;
function gm() {
  return Bl === null && (Bl = dm().then(() => {
  })), Bl;
}
function Ot(t, e) {
  try {
    return JSON.parse(t);
  } catch {
    return e;
  }
}
function A9(t, e) {
  if (e.onCameraChange) {
    const n = e.onCameraChange;
    t.setOnCameraChange((r) => n(Ot(r, { x: 0, y: 0, scale: 1 })));
  }
  if (e.onToolChange) {
    const n = e.onToolChange;
    t.setOnToolChange((r) => n(r));
  }
  if (e.onSelectionChange) {
    const n = e.onSelectionChange;
    t.setOnSelectionChange((r) => n(Ot(r, [])));
  }
  if (e.onRequestTextEdit) {
    const n = e.onRequestTextEdit;
    t.setOnRequestTextEdit((r) => {
      const o = Ot(r, null);
      o && n(o);
    });
  }
  if (e.onRequestFrameRename) {
    const n = e.onRequestFrameRename;
    t.setOnRequestFrameRename((r) => {
      const o = Ot(r, null);
      o && n(o);
    });
  }
  if (e.onSceneChange) {
    const n = e.onSceneChange;
    t.setOnSceneChange((r) => n(r));
  }
  if (e.onNotice) {
    const n = e.onNotice;
    t.setOnNotice((r) => n(r));
  }
}
const P9 = [
  "rectangle",
  "diamond",
  "ellipse",
  "line",
  "sharpArrow",
  "curvedArrow",
  "elbowArrow"
], I9 = (t) => P9.includes(t), M9 = [
  "default",
  // Default
  "move",
  // Move
  "ns-resize",
  // ResizeNs
  "ew-resize",
  // ResizeEw
  "nesw-resize",
  // ResizeNesw
  "nwse-resize",
  // ResizeNwse
  "grab",
  // Grab
  "grabbing",
  // Grabbing
  "pointer",
  // PointHandle
  "crosshair",
  // Crosshair
  "text"
  // Text
], O9 = ["declined", "started", "editing-text"], z9 = ["none", "drag", "menu"];
function Rc(t) {
  return t instanceof Blob ? t : null;
}
function L9(t, e) {
  const n = { supported: !1, mime: "", scope: "scene" };
  if (typeof t != "object" || t === null) return n;
  const r = t;
  if (r.supported !== !0) {
    const c = r.refusal;
    return (c === "browser-cannot-take" || c === "nothing-to-copy") && (n.refusal = c), n;
  }
  const o = r.mime, i = r.scope;
  if (typeof o != "string" || o === "" || i !== "selection" && i !== "scene") return n;
  const a = e === "png" ? r.blob : r.text;
  if (a == null) return n;
  const l = { supported: !0, mime: o, scope: i };
  if (e === "png")
    l.blob = Promise.resolve(a).then(Rc);
  else if (typeof a == "string")
    l.text = a;
  else
    return n;
  return l;
}
function R9(t) {
  if (typeof t != "object" || t === null) return { refused: "unreadable" };
  const e = t;
  if (e.restored === !0) return { restored: !0 };
  const n = e.refused;
  return n === "malformed" || n === "not-ours" || n === "unreadable" ? { refused: n } : { refused: "unreadable" };
}
class F9 {
  constructor(e) {
    this.inner = new Oc(e.canvas), A9(this.inner, e);
  }
  get camera() {
    return Ot(this.inner.cameraJson(), { x: 0, y: 0, scale: 1 });
  }
  /** Where the camera is headed: an eased move's end (a fit, a reveal) while one runs, else `camera`. */
  get cameraTarget() {
    return Ot(this.inner.cameraTargetJson(), this.camera);
  }
  setScene(e) {
    this.inner.setSceneJson(JSON.stringify({ type: "osidraw", version: 1, elements: e.toArray() }));
  }
  getScene() {
    const e = Ot(this.inner.exportJson(), {}).elements ?? [];
    return new hm(e);
  }
  setTheme(e) {
    this.inner.setTheme(JSON.stringify(e));
  }
  setViewport(e, n, r) {
    this.inner.setViewport(e, n, r);
  }
  /**
   * How far the host's own UI reaches over each side of the canvas, in CSS pixels —
   * Excalidraw's measured `[data-viewport-ui]` offsets. A reveal (Ctrl/Cmd+Arrow,
   * Alt+Arrow) brings what it shows into the room they leave.
   */
  setViewportOffsets(e) {
    this.inner.setViewportOffsets(e.top, e.right, e.bottom, e.left);
  }
  zoomAt(e, n, r) {
    this.inner.zoomAt(e, n, r);
  }
  /**
   * One wheel event's worth of zoom, anchored at `(sx, sy)`.
   *
   * Pass `WheelEvent.deltaY` straight through. The engine owns the step — how much a
   * wheel delta is worth is arithmetic, and it is the part that has to be bounded or the
   * zoom teleports instead of moving.
   */
  wheelZoom(e, n, r) {
    this.inner.wheelZoom(e, n, r);
  }
  panBy(e, n) {
    this.inner.panBy(e, n);
  }
  fit(e) {
    this.inner.fit(e);
  }
  /** Frame the selection. Does nothing when nothing is selected. */
  zoomToSelection(e) {
    this.inner.zoomToSelection(e);
  }
  /**
   * Shift+1: everything, zoomed out to hold it or in, up to 100%, clear of the chrome
   * given to {@link setViewportOffsets}. Excalidraw's `zoomToFit`.
   */
  zoomToFit() {
    this.inner.zoomToFit();
  }
  /** Shift+2: the selection — everything when nothing is — no closer than 100%. */
  zoomToFitSelectionInViewport() {
    this.inner.zoomToFitSelectionInViewport();
  }
  /** Shift+3: the selection — everything when nothing is — filling the view. */
  zoomToFitSelection() {
    this.inner.zoomToFitSelection();
  }
  /**
   * How the last frames were served: redraws, scrolls and reuses of the static layer,
   * then reset. A diagnostic — the layer is either being reused or it is not, and from
   * outside those look identical until something is measured against the wrong guess.
   */
  paintStats() {
    return Ot(this.inner.paintStatsJson(), { redraws: 0, scrolls: 0, reuses: 0 });
  }
  /** Move by a screenful, in page counts: `pageBy(0, -1)` is one page up. */
  pageBy(e, n) {
    this.inner.pageBy(e, n);
  }
  /**
   * Where a screen point is in the world, from the engine's `screen_to_world`.
   *
   * The expression used to be written out here — the same one `engine/src/camera.ts`
   * mirrored and the same one the front called — so this was the third copy. It is now
   * the engine's own, reached through the wrapper beside it.
   *
   * The method and the free function differ only in where the camera comes from: this
   * one reads it through the `camera` getter, which is a `cameraJson` call and a
   * `JSON.parse`. A caller that already holds the camera should call the free
   * `screenToWorld` from `./cameraMath` instead.
   */
  screenToWorld(e, n) {
    return Lc(this.camera, e, n);
  }
  hitTest(e, n, r = 0) {
    const o = E9(() => this.inner.hitTest(e, n, r));
    return o ? Ot(o, null) : null;
  }
  /**
   * Whether `(sx, sy)` lands inside the padded common bounding box of the current
   * multi-selection, with no element itself under it — a right-click there is still a
   * right-click on the selection, not on the board (`hits_selection_box`).
   */
  hitsSelectionBox(e, n) {
    return this.inner.hitsSelectionBox(e, n);
  }
  /**
   * Who else is in the room, what they hold and what they are doing right now. Replaces
   * what the engine knew; `[]` when everyone has left. What this engine had selected and
   * a peer now holds is let go — see `engine/peers.rs`.
   */
  setPeers(e) {
    this.inner.setPeers(JSON.stringify(e));
  }
  /**
   * Where a peer's laser pointer is, in world units, and whether they are pressing it —
   * their trail is drawn in their colour and fades as it does on their screen. See
   * `engine/peers.rs`.
   */
  peerLaser(e, n, r, o, i) {
    this.inner.peerLaser(e, n, r, o, i);
  }
  /** The id of the peer holding what is under the pointer, if someone does. */
  peerAt(e, n) {
    return this.inner.peerAt(e, n) ?? null;
  }
  /**
   * The elements the gesture in progress is changing, as they are this instant — empty
   * between gestures. What a host streams to peers while something is being drawn,
   * moved or resized, so it moves on their screens too.
   */
  gestureElements() {
    return Ot(this.inner.gestureElementsJson(), []);
  }
  /**
   * Everything the engine and the host know about the current state, in one object.
   *
   * `scene` / `viewport` / `interaction` come from the engine; `rendering` from the WASM
   * frame loop, which is the only place a frame is visible; `host` from the browser
   * side, which is the only place a raw pointer event or a clock is.
   *
   * Read by `tools/editor-inspector`. Safe to poll — nothing here is computed for the
   * call, it is all state that already exists.
   */
  debugSnapshot() {
    return { ...Ot(
      this.inner.debugSnapshotJson(),
      {}
    ), host: T9() };
  }
  /** Zeroes the host counters, so one gesture can be measured rather than a session. */
  resetDebugCounters() {
    C9();
  }
  /**
   * The CSS cursor for the pointer at this position.
   *
   * The engine decides, not the host: what the pointer is over — a resize handle, a
   * rotation handle, a movable element — is the engine's own hit-test state, and a host
   * that guessed at it from the tool alone is how a shape ends up silently resizing when
   * you meant to move it.
   *
   * Crosses the boundary as a small integer and is mapped here, so a hover costs no
   * allocation on either side.
   */
  hoverCursor(e, n) {
    return M9[this.inner.hoverCursor(e, n)] ?? "default";
  }
  /**
   * The size a run of text will occupy, in world units.
   *
   * Measured against the font the canvas actually draws with, so anything sizing itself
   * to text — the editing overlay, a label's box — agrees with what appears on screen.
   */
  measureText(e, n, r) {
    const o = this.inner.measureText(e, n, r);
    return { width: o[0] ?? 4, height: o[1] ?? n };
  }
  /**
   * The CSS font stack the canvas draws text with — for Excalidraw family `id`
   * (`TextEditRequest.fontFamily`), or the system stack legacy text uses when omitted or 0.
   */
  fontFamily(e) {
    return this.inner.fontFamily(e);
  }
  /**
   * Tell the engine web fonts finished loading: it re-measures and re-lays every text in a
   * named family without stamping it, so a late font never reads as an edit.
   */
  fontsLoaded() {
    this.inner.fontsLoaded();
  }
  /**
   * Show, size and snap to the canvas grid.
   *
   * `enabled` and `snap` are separate: a grid can be a visual reference you draw freely
   * over, which is a different request from being held to it.
   */
  setGrid(e) {
    this.inner.setGridJson(JSON.stringify({ ...this.getGrid(), ...e }));
  }
  getGrid() {
    return Ot(this.inner.getGridJson(), fm);
  }
  /** Snapping to other elements while moving. Off by default, as in Excalidraw. */
  setObjectsSnap(e) {
    this.inner.setObjectsSnap(e);
  }
  getObjectsSnap() {
    return this.inner.getObjectsSnap();
  }
  /** Dynamic size: an element made while zoomed out gets `sizeScale = 1/zoom` and looks
   *  on screen as it would at 100%. Off until the host turns it on, so an engine nobody
   *  configures draws Excalidraw's elements, field for field. */
  setDynamicSize(e) {
    this.inner.setDynamicSize(e);
  }
  /** Whether dynamic size is on. */
  dynamicSize() {
    return this.inner.dynamicSize();
  }
  /** `prefers-reduced-motion`: an eased camera move (fit, zoom to selection, zoom
   *  in/out/reset) lands at once rather than animating while this is set. Kept current by
   *  `bindCanvas` — WASM has no `matchMedia` of its own. */
  setReducedMotion(e) {
    this.inner.setReducedMotion(e);
  }
  setTool(e) {
    this.inner.setTool(e);
  }
  /**
   * Choose a tool the way a keyboard shortcut does.
   *
   * The difference from `setTool` is the return trip: pressing the hand or eraser key
   * while that tool is already active goes back to the tool it interrupted. Toolbar
   * buttons stay on `setTool`, because a button that shows a tool as active must not
   * switch away when clicked again.
   */
  activateTool(e) {
    this.inner.activateTool(e);
  }
  getTool() {
    return this.inner.getTool();
  }
  /**
   * Place a decoded image, centred on a screen point.
   *
   * The caller decodes the file, because only a browser can, and having done so already
   * knows the natural size. Everything after that — how large the image should appear,
   * where it lands, which frame it joins — is the engine's, so every frontend produces
   * the same element. Returns the new element's id, or `null` if the image could not be
   * measured.
   */
  /**
   * Place an embed, resolving the pasted link first.
   *
   * Whether the host may be framed at all, and what the page rewrites to, are the
   * engine's: a caller that resolved links itself could frame something the rules would
   * have refused. Returns the new element's id, or `null` if the link is not embeddable.
   */
  insertEmbed(e, n, r) {
    return this.inner.insertEmbed(e, n, r) ?? null;
  }
  /**
   * Point embed `id` at another link, resolved by the same rules as `insertEmbed`.
   * Returns whether it changed: `false` for a refused link, or a locked or held embed.
   */
  setEmbedUrl(e, n) {
    return this.inner.setEmbedUrl(e, n);
  }
  /**
   * What a pasted link resolves to, or `null` if it cannot be embedded.
   *
   * Lets a caller say so *before* putting an empty box on the board.
   */
  resolveEmbed(e) {
    const n = this.inner.resolveEmbed(e);
    return n ? JSON.parse(n) : null;
  }
  /** Every live embed, where its frame goes in screen pixels, and whether it is on screen. */
  embedFramesJson() {
    return this.inner.embedFrames();
  }
  insertImage(e, n, r, o, i) {
    return this.inner.insertImage(e, n, r, o, i) ?? null;
  }
  setNextStyle(e) {
    this.inner.setNextStyleJson(JSON.stringify(e));
  }
  getNextStyle() {
    return Ot(this.inner.getNextStyleJson(), cr);
  }
  /** What the Shapes picker sets: which figure the tool draws next. Never restyles a
   *  selected figure — the inspector's own sides stepper and ratio slider do that. */
  setNextFigure(e) {
    this.inner.setNextFigureJson(JSON.stringify(e));
  }
  getNextFigure() {
    return Ot(this.inner.getNextFigureJson(), _9);
  }
  getSelection() {
    return Ot(this.inner.getSelectionJson(), []);
  }
  getSelectedElements() {
    return Ot(this.inner.getSelectedElementsJson(), []);
  }
  applyStyle(e) {
    this.inner.applyStyleJson(JSON.stringify(e));
  }
  clearSelection() {
    this.inner.clearSelection();
  }
  select(e) {
    this.inner.selectJson(JSON.stringify(e));
  }
  /** Selects `id` as a press on it does — with its group — locked or not: a right-click. */
  selectElement(e) {
    this.inner.selectElement(e);
  }
  selectAll() {
    this.inner.selectAll();
  }
  deleteSelection() {
    this.inner.deleteSelection();
  }
  copySelection() {
    return this.inner.copySelection() ?? null;
  }
  cutSelection() {
    return this.inner.cutSelection() ?? null;
  }
  /**
   * Merges a peer's elements into the scene by id, last-writer-wins.
   *
   * Use this for anything arriving over the wire. `pasteJson` mints a new id for every
   * element — correct for a paste, catastrophic for a merge: it turns each incoming
   * edit into a duplicate, and the resulting change is broadcast back, so two clients
   * grow the board without bound.
   *
   * Optional `order` (array of live ids) in the JSON rewrites z-order after the merge.
   *
   * Returns whether anything actually changed, so an echo costs nothing.
   */
  applyRemotePatch(e) {
    return this.inner.applyRemotePatch(e);
  }
  pasteJson(e, n) {
    return this.inner.pasteJson(e ?? void 0, n?.x, n?.y);
  }
  /**
   * Plain text pasted as text elements — one per line, each wrapped to half the visible
   * width and centred on `at`, the **world** point the pointer is at (the same convention
   * `pasteJson` takes). One step of undo, the new texts selected; the clipboard is
   * untouched, nothing was copied.
   *
   * This is the other branch of a paste: `pasteJson` for this app's own element JSON, this
   * for everything else. `false` for text that would make no element at all, so a caller
   * can fall through to whatever it had.
   */
  pasteText(e, n) {
    return this.inner.pasteText(e, n?.x, n?.y);
  }
  /**
   * A scene made elsewhere — the Mermaid import — placed as `pasteJson` places it, centred
   * on the **world** point `at`, but with every text laid out in this engine's fonts and
   * every shape grown to hold its label. One step of undo; the clipboard is untouched.
   */
  insertJson(e, n) {
    return this.inner.insertJson(e, n?.x, n?.y);
  }
  /**
   * The command palette's "Add rectangle / diamond / ellipse / figure": a default-sized
   * shape centred on the **screen** point `(screenX, screenY)`, selected, as one step of
   * undo — `insertImage`/`insertEmbed`'s own convention. `"figure"` takes whatever
   * `setNextFigure` last set (`nextFigure` if nothing was). `null` for any other kind.
   */
  insertDefaultShape(e, n, r) {
    return this.inner.insertDefaultShape(e, n, r) ?? null;
  }
  duplicateSelection() {
    this.inner.duplicateSelection();
  }
  nudgeSelection(e, n) {
    this.inner.nudgeSelection(e, n);
  }
  /** How far one arrow key moves the selection: 1, or 5 with Shift; by the grid when held to it. */
  nudgeStep(e) {
    return this.inner.nudgeStep(e);
  }
  reorderSelection(e) {
    this.inner.reorderSelection(e);
  }
  alignSelection(e) {
    this.inner.alignSelection(e);
  }
  distributeSelection(e) {
    this.inner.distributeSelection(e);
  }
  /**
   * Whether align would move anything: at least two units — a group counts as one, a
   * lone group as what it holds — and no frame in the selection. Offer the control on
   * this rather than on the element count.
   */
  canAlign() {
    return this.inner.canAlign();
  }
  /** Whether distribute would move anything: at least three units, and no frame. */
  canDistribute() {
    return this.inner.canDistribute();
  }
  flipSelection(e) {
    this.inner.flipSelection(e);
  }
  groupSelection() {
    this.inner.groupSelection();
  }
  /**
   * Ctrl+G: groups what is loose, ungroups what is already exactly one group.
   *
   * Deliberately not the oracle's behaviour — theirs is a no-op on a grouped selection,
   * which leaves no way out of a group with the key you reached for. On a nested
   * selection this peels one level, never all of them.
   */
  toggleGroupSelection() {
    this.inner.toggleGroupSelection();
  }
  /** The group that has been stepped into, if any. */
  editingGroupId() {
    return this.inner.editingGroupId() ?? null;
  }
  ungroupSelection() {
    this.inner.ungroupSelection();
  }
  selectionIsGroup() {
    return this.inner.selectionIsGroup();
  }
  toggleLockSelection() {
    this.inner.toggleLockSelection();
  }
  /** Whether the lock toggle would unlock: something it acts on is locked. */
  selectionLocked() {
    return this.inner.selectionLocked();
  }
  /** The board menu's "Unlock all": every locked element unlocked and selected. */
  unlockAll() {
    this.inner.unlockAll();
  }
  /** Whether "Unlock all" is on offer: nothing selected, and something locked. */
  canUnlockAll() {
    return this.inner.canUnlockAll();
  }
  /**
   * Closes the selected line(s) into filled polygons, or opens them back up
   * (`actionTogglePolygon`). Whether this would do anything, and whether the panel's
   * toggle should show pressed, are read off `selectionStyle()` — `canTogglePolygon` and
   * `isPolygon` — not asked for here.
   */
  togglePolygon() {
    this.inner.togglePolygon();
  }
  setFontSize(e) {
    this.inner.setFontSize(e);
  }
  getFontSize() {
    return this.inner.getFontSize();
  }
  /**
   * Set the Excalidraw font family (1 Virgil, 2 Helvetica, 3 Cascadia, 5 Excalifont,
   * 6 Nunito, 7 Lilita One, 8 Comic Shanns, 9 Liberation Sans) of the selected texts and
   * labels, and of the next text drawn. Unknown ids are ignored.
   *
   * The text is laid out, and its shape grown, at once and in whatever face the browser
   * has: load the face first (`document.fonts.load` with the stack `fontFamily(id)` gives),
   * as Excalidraw's `changeFontFamily` waits for it (`actionProperties.tsx@1118751f:1302-1356`).
   * Laid out in a fallback wider than the face, a shape grows and keeps the growth.
   */
  setFontFamily(e) {
    this.inner.setFontFamily(e);
  }
  /** The family of the first selected text, else the one the next text is drawn in. */
  getFontFamily() {
    return this.inner.getFontFamily();
  }
  /** Switch the selected free texts between growing with their text and a fixed width. */
  setTextAutoResize(e) {
    this.inner.setTextAutoResize(e);
  }
  /** Whether the selected containers' labels wrap (the container grows taller) or not (wider). */
  setLabelWrap(e) {
    this.inner.setLabelWrap(e);
  }
  /**
   * `setTextAutoResize` and `setLabelWrap` together, as one step of undo — the wrap
   * row's own sense: `true` keeps a free text at its width and wraps a label in its
   * shape, `false` the reverse.
   */
  setTextWrap(e) {
    this.inner.setTextWrap(e);
  }
  /** Re-widths a dragged-out text column and re-wraps it. Auto-sizing text is ignored. */
  setTextBoxWidth(e, n) {
    this.inner.setTextBoxWidth(e, n);
  }
  setTextAlign(e) {
    this.inner.setTextAlign(e);
  }
  getTextAlign() {
    return this.inner.getTextAlign();
  }
  setVerticalAlign(e) {
    this.inner.setVerticalAlign(e);
  }
  getVerticalAlign() {
    return this.inner.getVerticalAlign();
  }
  zoomIn() {
    this.inner.zoomIn();
  }
  zoomOut() {
    this.inner.zoomOut();
  }
  zoomReset() {
    this.inner.zoomReset();
  }
  contentInView() {
    return this.inner.contentInView();
  }
  setToolLocked(e) {
    this.inner.setToolLocked(e);
  }
  getToolLocked() {
    return this.inner.getToolLocked();
  }
  editSelectedText() {
    return this.inner.editSelectedText();
  }
  beginPointer(e, n, r = !1, o = !1) {
    this.inner.beginPointer(e, n, r, o);
  }
  beginPan(e, n) {
    this.inner.beginPan(e, n);
  }
  /**
   * Starts a right-button pan session, or declines it: `"declined"` when more than one
   * pointer is down, and otherwise a session that is a pan only once the pointer has
   * travelled past the threshold — see `pan.rs` and `App.pan.ts@1118751f:88-125`.
   *
   * `"started"` also answers whether the press may prevent its own default: it may not
   * while a text is open (`App.pan.ts:1118751f:118-125`, issue #4489), which is the
   * `"editing-text"` case. That rule is here rather than in the host so two hosts cannot
   * answer it differently.
   *
   * `pointersDown` is the host's count of pointers on the canvas — the platform's count,
   * which the engine cannot read for itself.
   */
  beginSecondaryPan(e, n, r) {
    return O9[this.inner.beginSecondaryPan(e, n, r)] ?? "declined";
  }
  /** Ends a right-button session. See `beginSecondaryPan`. */
  endSecondaryPan() {
    return z9[this.inner.endSecondaryPan()] ?? "none";
  }
  /**
   * Whether a `contextmenu` event belongs to a right-button session and must not open the
   * menu: it came with the press, or it follows a release that turned out to be a drag.
   *
   * Platforms disagree about which of those it is — macOS and Linux fire it on mousedown,
   * Windows on mouseup — and swallowing the wrong one is how a right-drag to pan ends up
   * with a menu open over it (`App.pan.ts@1118751f:74-84`, and the doc comment at `:12-25`
   * that is the design).
   */
  consumesContextMenu() {
    return this.inner.consumesContextMenu();
  }
  /**
   * Whether pointer moves arriving with no button of the host's own down are wanted: a path
   * placed point by point, or a right-button session deciding whether it is a click or a pan.
   */
  wantsPointerMoves() {
    return this.inner.wantsPointerMoves();
  }
  /** Alt, as held for the move about to be reported. The eraser un-marks with it. */
  setAltHeld(e) {
    this.inner.setAltHeld(e);
  }
  /** Ctrl/Cmd, as held for the pointer event about to be reported: an arrow binds to nothing while it is down. */
  setCtrlHeld(e) {
    this.inner.setCtrlHeld(e);
  }
  /** A move with no button held: the arrow tool lights the shape it would attach to. */
  hoverPointer(e, n) {
    this.inner.hoverPointer(e, n);
  }
  /** The pointer left the canvas; whatever a hover lit goes out. */
  endHover() {
    this.inner.endHover();
  }
  /** `invertSnap` flips object snapping for this move — the host's Ctrl/Cmd. */
  movePointer(e, n, r = !1, o = !1) {
    this.inner.movePointer(e, n, r, o);
  }
  endPointer() {
    this.inner.endPointer();
  }
  cancelPointer() {
    this.inner.cancelPointer();
  }
  handleDoubleClick(e, n) {
    this.inner.handleDoubleClick(e, n);
  }
  /**
   * Whether a line or arrow is being placed point by point.
   *
   * The canvas asks on every pointer move, because a path is the one thing that tracks
   * the cursor with no button held.
   */
  linearInProgress() {
    return this.inner.linearInProgress();
  }
  /** Ends a path being placed, keeping the points already put down. */
  finishLinear() {
    this.inner.finishLinear();
  }
  /**
   * Writes `text` into the text `id` and commits it, in one call, ending a session open
   * on it; emptied, the text goes as `commitTextEdit` removes it. See `updateTextEdit`.
   */
  setElementText(e, n) {
    this.inner.setElementText(e, n);
  }
  /**
   * Commits a frame's name, trimmed, as one step — the host's input over the name label
   * (opened by `onRequestFrameRename`) calls this once, on Enter, blur or Escape alike.
   * Emptied, the name falls back to the generic default.
   */
  renameFrame(e, n) {
    this.inner.renameFrame(e, n);
  }
  /**
   * Numbers the frames `ids` lists 0, 1, 2… on the presentation path, in that order, as
   * one step. Ids that are not live frames are skipped; frames not listed keep their step.
   */
  setPresentationPath(e) {
    this.inner.setPresentationPath(JSON.stringify(e));
  }
  /**
   * The open text with `text` typed into it — laid out, its shape grown or shrunk —
   * with no step and no stamp: peers see it through `gestureElements`. `false` when no
   * text is open any more, and the editor should close.
   */
  updateTextEdit(e) {
    return this.inner.updateTextEdit(e);
  }
  /**
   * Ends the edit with `text`, as one step; emptied, the text goes. `viaKeyboard`
   * (Escape, Ctrl/Cmd+Enter) leaves it — or a label's shape — selected.
   */
  commitTextEdit(e, n) {
    this.inner.commitTextEdit(e, n);
  }
  /** Where the open text is and how it looks; null when none is open. */
  textEditLayout() {
    return Ot(this.inner.textEditLayoutJson(), null);
  }
  /**
   * The text element `id` as it would be with `text` in it, without committing it —
   * for a host writing text whole (`setElementText`) to show peers while someone types.
   * A host on the typing session streams `gestureElements()`, which carries the shape the
   * text grows too. Null when `id` is not a text.
   */
  textPreview(e, n) {
    return Ot(this.inner.textPreviewJson(e, n), null);
  }
  /** The heads of the selected lines and arrows, and always of the next arrow drawn. */
  setArrowheads(e) {
    this.inner.setArrowheadsJson(JSON.stringify(e));
  }
  /** Sharp, curved or elbow, for the selected arrows and the next one. */
  setArrowType(e) {
    this.inner.setArrowType(e);
  }
  /** Ctrl/Cmd+Shift+> and <: the selected texts a tenth bigger or smaller, each from its own size. */
  stepFontSize(e) {
    this.inner.stepFontSize(e);
  }
  /**
   * The font picker's hover: `id` shown on the selected texts uncommitted, or — with none —
   * what the last hover changed given back. `setFontFamily` commits; load the face first,
   * as for it.
   */
  previewFontFamily(e) {
    this.inner.previewFontFamily(e);
  }
  /** The families the board's texts use, each once: the font picker's "In this scene". */
  sceneFontFamilies() {
    return Array.from(this.inner.sceneFontFamilies());
  }
  /** "Bind text to the container": a free text and one empty shape selected (`selectionStyle().canBindText`). */
  bindText() {
    this.inner.bindText();
  }
  /** "Unbind text": each selected shape's label becomes free text (`selectionStyle().canUnbindText`). */
  unbindText() {
    this.inner.unbindText();
  }
  /** "Wrap text in a container": a rectangle around each selected free text (`selectionStyle().hasFreeText`). */
  wrapTextInContainer() {
    this.inner.wrapTextInContainer();
  }
  /** Whether Tab has a closed shape, or a line or an unbound arrow, selected to switch. */
  canConvertSelection() {
    return this.inner.canConvertSelection();
  }
  /**
   * The type the panel shows pressed, or `null` when the selection disagrees on it or
   * holds nothing to switch.
   *
   * The engine's to answer, not the host's: for a line or an arrow it is a reading of
   * `roundness` and `elbowed` (`LinearType::of`, `engine/convert.rs`), and a host that
   * worked it out from the scene JSON would be running an engine formula in TypeScript.
   */
  sharedConversionType() {
    const e = this.inner.sharedConversionType();
    return e !== void 0 && I9(e) ? e : null;
  }
  /** The shape switch opened: until `endConversion`, a label shrunk by a switch grows back. */
  beginConversion() {
    this.inner.beginConversion();
  }
  /** The shape switch closed. */
  endConversion() {
    this.inner.endConversion();
  }
  /**
   * Switches the selection to `to`, or a step round from the type it is at — forward for
   * Tab, back for Shift+Tab. One step of undo. Whether anything changed.
   *
   * A closed shape, a line or an unbound arrow, whichever the selection holds first: the
   * generic branch has preference (`ConvertElementTypePopup.tsx@1118751f:648-653`). Asking
   * for a type from the other family changes nothing (`isValidConversion`, `:929-950`).
   */
  convertSelection(e, n = !0) {
    return this.inner.convertSelection(e ?? void 0, n);
  }
  requestDraw() {
  }
  exportJson() {
    return this.inner.exportJson();
  }
  /**
   * The drawing as an SVG, of the selection when `selectionOnly` says so.
   *
   * The margin is the engine's own now — `ExportOptions`'s 10, the same one the PNG uses —
   * and it used to be a `16` this signature took. §2 does not allow the front to pick a
   * margin: it made the two formats disagree by 6px per side, and there was no way to tell
   * from here which of the two was meant. `selectionOnly` is the whole of the front's
   * contribution; whether that means the scene, a selection or one frame is decided in Rust,
   * because an empty selection is the scene (`data/index.ts@1118751f:48-96`).
   *
   * `transparent` and `darkMode` are the dialog's other two switches, forwarded whole. The
   * SVG used to ignore both — it always wrote its paper `<rect>` in the theme's colour —
   * which is what `shortkey.md:450` was half-open about. The **colour** of that paper is
   * not a parameter and never was a front's to pass: it is the engine's theme, which is the
   * oracle's arrangement too (`viewBackgroundColor` is app state the export reads,
   * `export.ts@1118751f:466`).
   */
  exportSvg(e = {}) {
    return this.inner.exportSvg(e.selectionOnly, e.transparent, e.darkMode) ?? null;
  }
  /**
   * The drawing as a PNG, of the selection when `selectionOnly` says so.
   *
   * The framing, the size and the background are the engine's — `ExportFrame` in
   * `crates/draw-engine/src/export/png.rs`, ported from the oracle's `exportToCanvas`
   * (`packages/excalidraw/scene/export.ts@1118751f:180-284`). Nothing is computed here and
   * the defaults are the binding's, so this is a forward and nothing else.
   *
   * The on-screen canvas is not what gets encoded. It never was meant to be: an export is
   * the scene, not wherever the camera happens to be, and a scene scrolled half off screen
   * used to export half a picture.
   *
   * `selectionOnly` is the dialog's checkbox and the whole of what the front chooses. It
   * does not say *which* thing to export: an empty selection is still the scene, and
   * selecting exactly one frame is a frame export, both decided in Rust.
   */
  exportPng(e = {}) {
    const n = this.inner.exportPng(
      e.scale,
      e.transparent,
      e.selectionOnly,
      e.darkMode
    );
    return n === void 0 ? Promise.resolve(null) : n.then(Rc);
  }
  /**
   * The whole scene as a small PNG, no scene embedded. The engine caps the longest side
   * at 480 px; the host passes nothing but the dark switch.
   */
  exportThumbnail(e = {}) {
    const n = this.inner.exportThumbnail(e.darkMode);
    return n === void 0 ? Promise.resolve(null) : n.then(Rc);
  }
  /**
   * One clipboard copy: whether to write it, under what type, of what, and the payload.
   *
   * The engine decides all four (BUNNY.md §2) — the MIME type is `image/png` or
   * `text/plain` and never the host's to pick, and the scope is the export scope, so an
   * empty selection is still the whole scene and a lone selected frame is still a frame
   * export. The two booleans are the only thing the host contributes, and they are facts
   * about the browser rather than decisions: `supportsClipboardBlob` and
   * `supportsClipboardWriteText` in the oracle's own spelling (`clipboard.ts@1118751f:65-72`).
   *
   * `blob` is a promise for the raster and `text` a string for the vector; the format's
   * other payload is absent. The promise is passed through rather than awaited here, so
   * this stays a forward — and a host that writes it and finds the promise resolved to
   * `null` has the oracle's `CANVAS_POSSIBLY_TOO_BIG` (`data/blob.ts@1118751f:245-252`),
   * a canvas too large to encode, which is a browser's answer and not one to retry.
   */
  clipboardCopy(e, n = {}) {
    const r = this.inner.clipboardCopy(
      e,
      n.canWriteBlob ?? !0,
      n.canWriteText ?? !0
    );
    return L9(r, e);
  }
  /**
   * The scene inside a saved picture or drawing, loaded — or why there is none.
   *
   * The other door beside [`loadScene`](./engine.ts), and the one the oracle's
   * `decodePngMetadata` (`data/image.ts@1118751f:49-71`) and `decodeSvgBase64Payload`
   * (`export.ts@1118751f:531-563`) are. What the bytes *are* is the engine's question and
   * is answered in Rust: this takes a `File`'s bytes and nothing else, so a host cannot
   * pick a container, a key, or a reading of a bad chunk (BUNNY.md §2).
   *
   * **The scene is loaded here rather than handed back**, which is why this returns an
   * outcome and not a string. The alternative was a result object the host then fed to
   * `loadScene`, and it puts the whole thing at risk in one line of the front — a host
   * that forgot the second call would open a file and see the board it already had, which is
   * the same silence as a blank board. A refusal cannot touch the scene at all, because the
   * scene is replaced on the one path that succeeded and on no other.
   *
   * `Uint8Array` rather than a `Blob` or an `ArrayBuffer`: a `Blob` has to be read before
   * anything can look at it, and `File.arrayBuffer()` gives bytes directly. The engine
   * sniffs the PNG signature and treats everything else as the vector container, so this
   * one call opens a `.png`, an `.svg` and nothing it should not.
   */
  restoreFromImage(e) {
    const n = this.inner.restoreFromImage(e);
    return R9(n);
  }
  loadScene(e) {
    return this.inner.loadScene(e);
  }
  clear() {
    this.inner.clear();
  }
  undo() {
    this.inner.undo();
  }
  redo() {
    this.inner.redo();
  }
  destroy() {
    this.inner.destroy();
  }
  /**
   * Replaces the image `imageId` with its trace, in one undoable step: the traced regions
   * as a group of editable shapes, or one SVG picture in the image's box. Tracing itself
   * happens off the main thread — see `TraceWorker` in `./vectorize`.
   */
  vectorizeImage(e, n, r) {
    const o = JSON.stringify(r), i = n.as === "shapes" ? this.inner.vectorizeToShapes(
      e,
      n.rings.colours,
      n.rings.lengths,
      n.rings.coords,
      o
    ) : this.inner.vectorizeToPicture(e, n.dataUrl, o), a = Ot(
      i,
      { refused: "malformed" }
    );
    return a.refused ? { refused: a.refused } : { ids: a.ids ?? (a.id ? [a.id] : []) };
  }
  /** Everything the properties panel shows. Ask again when `styleRevision()` moves. */
  selectionStyle() {
    return Ot(this.inner.selectionStyleJson(), pm);
  }
  /** Moves whenever `selectionStyle()` may have: selection, style, undo, a peer's edit. */
  styleRevision() {
    return this.inner.styleRevision();
  }
  /** Shows a style on the canvas without committing it; `applyStyle` commits. */
  previewStyle(e) {
    this.inner.previewStyleJson(JSON.stringify(e));
  }
  /** Remembers the first selected element's style. False when nothing is selected. */
  copyStyles() {
    return this.inner.copyStyles();
  }
  pasteStyles() {
    this.inner.pasteStyles();
  }
  /** How many live elements use each stroke or background colour. */
  colorCounts(e) {
    return Ot(
      this.inner.colorCountsJson(e === "backgroundColor"),
      []
    );
  }
  /** Ctrl/Cmd+Arrow: preview a cluster of new nodes off the selected flowchart node. */
  flowchartCreate(e) {
    this.inner.flowchartCreate(e);
  }
  /** While Ctrl/Cmd is held, 1/2/3 picks the pending nodes' shape. */
  flowchartSetShape(e) {
    this.inner.flowchartSetShape(e);
  }
  /** Releasing Ctrl/Cmd: commits the pending cluster as one step of history. */
  flowchartCommit() {
    this.inner.flowchartCommit();
  }
  /** Escape while creating: drops the pending cluster without a trace. */
  flowchartCancel() {
    this.inner.flowchartCancel();
  }
  isCreatingFlowchart() {
    return this.inner.isCreatingFlowchart();
  }
  /** The pending cluster, for host UI that needs it outside the canvas painter. */
  pendingFlowchartElements() {
    return Ot(this.inner.pendingFlowchartElementsJson(), []);
  }
  /** Alt+Arrow: selects the connected node in that direction. Returns its id, if any. */
  flowchartNavigate(e) {
    return this.inner.flowchartNavigate(e) ?? null;
  }
  /** Alt released: ends the exploration. */
  flowchartNavigationEnd() {
    this.inner.flowchartNavigationEnd();
  }
}
const D9 = "drawnosaurus:lastDrawing";
function N9(t, e) {
  try {
    t?.setItem(D9, e);
  } catch {
  }
}
const B9 = ["embedUrl", "frameId", "name", "dataUrl"], Lh = (t) => t == null;
function j9(t, e, n, r) {
  if (!e || e.length === 0) return { elements: [...t], repaired: [] };
  const o = new Map(e.map((l) => [l.id, l])), i = [];
  return { elements: t.map((l) => {
    const c = o.get(l.id);
    if (!c || l.isDeleted || c.version !== l.version || c.versionNonce !== l.versionNonce)
      return l;
    const u = l, f = B9.filter((g) => Lh(u[g]) && !Lh(c[g]));
    if (f.length === 0) return l;
    const d = { ...u };
    for (const g of f) d[g] = c[g];
    const h = {
      ...d,
      version: l.version + 1,
      versionNonce: r(),
      updated: n
    };
    return i.push(h), h;
  }), repaired: i };
}
const jl = (t) => t, U9 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], vm = /^(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?: (\d{4}))?$/, H9 = "#1e1e1e", W9 = 20;
function Z9(t, e) {
  const n = typeof t == "string" ? vm.exec(t) : null;
  if (!n) return null;
  const r = Number(n[1]), o = U9.indexOf(n[2] ?? ""), i = (c) => new Date(c, o, r).getDate() === r, a = (c) => new Date(c, o, r, 12).getTime();
  if (n[3] !== void 0) {
    const c = Number(n[3]);
    return i(c) ? a(c) : null;
  }
  const l = new Date(e).getFullYear();
  for (let c = l; c > l - 8; c -= 1)
    if (i(c) && new Date(c, o, r).getTime() <= e) return a(c);
  return null;
}
function Rh(t) {
  const { groupIds: e, groupId: n } = t;
  return Array.isArray(e) ? typeof e[0] == "string" ? e[0] : void 0 : typeof n == "string" && n !== "" ? n : void 0;
}
function Fh(t) {
  const e = { ...t };
  if (Array.isArray(t.groupIds)) {
    const n = t.groupIds.slice(1);
    n.length > 0 ? e.groupIds = n : delete e.groupIds;
  } else
    delete e.groupId;
  return e;
}
const K9 = (t) => t.type === "rectangle" && typeof t.backgroundColor == "string" && t.backgroundColor.toLowerCase() === "#000000" && t.strokeColor === "transparent" && typeof t.opacity == "number" && t.opacity < 100 && !t.boundTextId, J9 = (t) => (typeof t.text == "string" ? t.text : "").trim() === "" && (typeof t.originalText == "string" ? t.originalText : "").trim() === "";
function V9(t, e) {
  if (t.length < 3 || t.length > 4) return null;
  const n = t.filter((d) => d.type === "rectangle"), r = t.filter((d) => d.type === "text");
  if (n.length !== 2 || n.length + r.length !== t.length) return null;
  const o = n.filter(K9), i = o[0], a = n.find((d) => d !== i);
  if (o.length !== 1 || !i || !a || a.backgroundColor === "transparent")
    return null;
  const l = r.filter((d) => !d.containerId), c = l[0], u = c ? Z9(c.text, e) : null, f = r.filter((d) => d.containerId === a.id);
  return l.length !== 1 || !c || u === null || f.length + l.length !== r.length ? null : { shadow: i, note: a, date: c, created: u, label: f[0] };
}
function mm(t, e, n) {
  const r = /* @__PURE__ */ new Set();
  for (const g of t) {
    const v = jl(g);
    if (v.isDeleted || v.type !== "text" || v.containerId) continue;
    const w = Rh(v);
    w !== void 0 && typeof v.text == "string" && vm.test(v.text) && r.add(w);
  }
  if (r.size === 0) return { elements: [...t], changed: [], removed: [] };
  const o = /* @__PURE__ */ new Map();
  for (const g of t) {
    const v = jl(g), w = v.isDeleted ? void 0 : Rh(v);
    if (w === void 0 || !r.has(w)) continue;
    const b = o.get(w);
    b ? b.push(v) : o.set(w, [v]);
  }
  const i = /* @__PURE__ */ new Map(), a = /* @__PURE__ */ new Map(), l = (g) => ({ ...g, version: g.version + 1, versionNonce: n(), updated: e }), c = (g) => {
    i.set(g.id, null), a.set(g.id, l({ ...g, isDeleted: !0 }));
  }, u = /* @__PURE__ */ new Map();
  for (const g of o.values()) {
    const v = V9(g, e);
    if (!v) continue;
    const { shadow: w, note: b, date: k, created: P, label: x } = v;
    u.set(w.id, b.id);
    const E = x && !J9(x) ? x : void 0, S = typeof x?.strokeColor == "string" && x.strokeColor !== "transparent" ? x.strokeColor : H9, T = Fh(b);
    if (E ? T.boundTextId = E.id : delete T.boundTextId, i.set(
      b.id,
      l({
        ...T,
        type: "stickynote",
        fillStyle: "solid",
        // The legacy border was the pad's own colour; a native note's stroke is its ink —
        // the label's and the footer's.
        strokeColor: S,
        baseHeight: b.height,
        created: P
      })
    ), E) {
      const M = typeof E.fontSize == "number" ? E.fontSize : W9;
      i.set(E.id, l({ ...Fh(E), baseFontSize: M }));
    } else x && c(x);
    c(w), c(k);
  }
  if (i.size === 0) return { elements: [...t], changed: [], removed: [] };
  for (const g of t) {
    const v = jl(g);
    if (v.isDeleted || i.has(v.id)) continue;
    const w = typeof v.startBinding == "string" ? u.get(v.startBinding) : void 0, b = typeof v.endBinding == "string" ? u.get(v.endBinding) : void 0;
    w === void 0 && b === void 0 || i.set(
      v.id,
      l({
        ...v,
        ...w === void 0 ? {} : { startBinding: w },
        ...b === void 0 ? {} : { endBinding: b }
      })
    );
  }
  const f = [], d = [], h = [];
  for (const g of t) {
    const v = i.get(g.id);
    if (v === void 0)
      f.push(g);
    else if (v === null) {
      const w = a.get(g.id);
      w && h.push(w);
    } else
      f.push(v), d.push(v);
  }
  return { elements: f, changed: d, removed: h };
}
function _m(t, e, n) {
  let r;
  try {
    r = JSON.parse(t);
  } catch {
    return null;
  }
  if (typeof r != "object" || r === null) return null;
  const { type: o, elements: i } = r;
  if (o !== "osidraw" || !Array.isArray(i) || !i.every((l) => typeof l == "object" && l !== null)) return null;
  const a = mm(i, e, n);
  return a.changed.length === 0 ? null : JSON.stringify({ ...r, elements: a.elements });
}
const Ii = "elements", Mi = "boards", G9 = "drawings", q9 = "drawnosaurus-drafts", Y9 = 2;
function X9(t) {
  return new Promise((e, n) => {
    const r = t.open(q9, Y9);
    r.onupgradeneeded = (o) => {
      const i = r.result;
      o.oldVersion < 1 && (i.createObjectStore(Ii, { keyPath: ["slug", "id"] }).createIndex("slug", "slug"), i.createObjectStore(Mi, { keyPath: "slug" })), o.oldVersion < 2 && i.createObjectStore(G9, { keyPath: "slug" }).createIndex("updatedAt", "updatedAt");
    }, r.onsuccess = () => {
      const o = r.result;
      o.onversionchange = () => o.close(), e(o);
    }, r.onerror = () => n(r.error);
  });
}
const Q9 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], Dh = (t) => `Drawing — ${t.getDate()} ${Q9[t.getMonth()]}`, $9 = 1e3, Nh = "drawnosaurus:draft:";
function e8(t, e, n) {
  let r;
  const o = new Promise((i) => {
    r = setTimeout(() => i(n), e);
  });
  return Promise.race([t, o]).finally(() => clearTimeout(r));
}
function ym(t) {
  const e = aa(JSON.stringify(t.scene)) ?? [];
  return {
    title: t.title,
    loaded: e,
    // Something on it and no picture stored: the gallery's card would stay blank.
    needsThumbnailBackfill: e.some((n) => !n.isDeleted) && !t.thumbnailAt
  };
}
async function t8(t) {
  const { slug: e, now: n, nonce: r } = t, o = t.browser ? await r8(t) : await n8(t);
  let { elements: i } = o;
  const a = [...o.resave], l = mm(i, n(), r);
  if (l.changed.length > 0) {
    i = l.elements;
    const c = l.removed.map((u) => u.id);
    a.push(...l.changed.map((u) => u.id), ...c), t.browser || t.drafts?.record(e, l.changed, c, {
      order: i.map((u) => u.id)
    });
  }
  return { ...o, elements: i, resave: a, tombstones: l.removed };
}
async function n8({
  slug: t,
  store: e,
  drafts: n,
  storage: r,
  now: o,
  nonce: i,
  newTitle: a
}) {
  const l = n?.load(t) ?? Promise.resolve(null);
  try {
    const { title: c, loaded: u, needsThumbnailBackfill: f } = ym(await e.get(t));
    r?.removeItem(`${Nh}${t}`);
    const d = await e8(l, $9, null), h = j9(u, d, o(), i);
    return {
      title: c,
      loaded: u,
      elements: h.elements,
      resave: h.repaired.map((g) => g.id),
      needsThumbnailBackfill: f,
      failure: null,
      copied: null
    };
  } catch {
    const c = await l, u = r?.getItem(`${Nh}${t}`), f = c ?? (u ? aa(u) ?? [] : []);
    return {
      title: a ?? (t ? `Board ${t}` : "Untitled"),
      loaded: f,
      elements: f,
      resave: [],
      needsThumbnailBackfill: !1,
      failure: null,
      copied: null
    };
  }
}
const Ul = { loaded: [], elements: [], resave: [], needsThumbnailBackfill: !1, copied: null };
async function r8({ slug: t, store: e, now: n, stored: r }) {
  let o = null;
  try {
    o = ym(await e.get(t));
  } catch (i) {
    if (i instanceof Lt && i.status === 404)
      o = null;
    else
      return {
        ...Ul,
        title: "Untitled",
        failure: i instanceof Error ? i : new Error(String(i))
      };
  }
  if (o && o.loaded.length > 0)
    return { ...o, elements: o.loaded, resave: [], failure: null, copied: null };
  if (r)
    try {
      const i = await r.read();
      if (i)
        return {
          title: o?.title ?? Dh(new Date(n())),
          // This browser holds nothing of it yet: the saver writes the copy here, so the
          // next visit finds the whole drawing and not only what changed since.
          loaded: [],
          elements: i.elements,
          resave: [],
          needsThumbnailBackfill: i.elements.some((a) => !a.isDeleted),
          failure: null,
          copied: i.elements
        };
    } catch (i) {
      return {
        ...Ul,
        title: o?.title ?? "Untitled",
        failure: i instanceof Error ? i : new Error(String(i))
      };
    }
  return {
    ...Ul,
    title: o?.title ?? Dh(new Date(n())),
    needsThumbnailBackfill: !1,
    failure: null
  };
}
const [Gu, o8] = K5(), i8 = (t, e) => t.length === e.length && t.every((n, r) => n === e[r]);
function Bh(t, e) {
  const n = new Set(e.filter((a) => a.isDeleted).map((a) => a.id)), r = n.size > 0 ? t.filter((a) => !n.has(a)) : [...t], o = new Set(t), i = e.filter((a) => !a.isDeleted && !o.has(a.id)).map((a) => a.id);
  return [...r, ...i];
}
function jh(t, e, n) {
  const r = {
    ...t,
    isDeleted: !0,
    version: t.version + 1,
    versionNonce: n(),
    updated: e
  };
  return delete r.dataUrl, r;
}
class bm {
  /** Last acknowledged element per id, tombstones included. */
  known = /* @__PURE__ */ new Map();
  /** Last acknowledged LIVE id sequence — the server's z-order as we understand it. */
  order = [];
  /**
   * The ids changed since the last acknowledged diff, each with the note it came in, or
   * `null` when something happened that only comparing everything can see.
   *
   * The engine says what changed; the tracker used to ignore that and compare every
   * element on the board against what the server has, on every save and every live
   * send. On 9,000 shapes that was a millisecond and a half per Ctrl+D, twice. With the
   * ids it looks at those and nothing else. A whole scene arriving — an undo, a reorder,
   * a file opened — can change anything, and puts it back to comparing everything.
   */
  touched = /* @__PURE__ */ new Map();
  /** Counts notes, so an acknowledgement can tell which ones its diff covered. */
  notes = 0;
  /** The patch last returned by `diff`, and the note it was built at. */
  lastDiff = null;
  /** Adopt the server's truth: initial load, or a reload after a conflict. */
  reset(e) {
    this.known = new Map(e.map((n) => [n.id, n])), this.order = e.filter((n) => !n.isDeleted).map((n) => n.id), this.touched = /* @__PURE__ */ new Map(), this.lastDiff = null;
  }
  /**
   * These ids changed — in place, or new on top, or deleted. Only what a delta from the
   * engine can say: nothing moved in the stack.
   */
  noteChanged(e) {
    if (this.notes += 1, this.touched !== null)
      for (const n of e) this.touched.set(n, this.notes);
  }
  /** Something changed that only a full comparison can find. */
  noteEverything() {
    this.notes += 1, this.touched = null;
  }
  /**
   * The patch that brings the server to `current`, or null when already in sync.
   *
   * `now` and `nonce` are injected rather than read from the ambient clock so a
   * synthesised stamp is reproducible in a test.
   */
  diff(e, n, r, o) {
    const i = this.touched !== null && o ? this.diffTouched(this.touched, o, n, r) : this.diffAll(e, n, r);
    return this.lastDiff = i ? { patch: i, at: this.notes, full: this.touched === null } : null, i || this.settle(this.notes, this.touched === null), i;
  }
  /** What `diff` does when told which ids changed: those, and nothing else. */
  diffTouched(e, n, r, o) {
    const i = [];
    for (const a of e.keys()) {
      const l = n(a);
      if (l && !l.isDeleted) {
        const u = this.changeOf(l, r, o);
        u && i.push(u);
        continue;
      }
      const c = this.known.get(a);
      c && !c.isDeleted && i.push(jh(c, r, o));
    }
    return i.length === 0 ? null : { elements: i };
  }
  /** How `element` differs from what the server has, as the element to send — or null. */
  changeOf(e, n, r) {
    const o = this.known.get(e.id);
    return o === void 0 ? e : o.isDeleted && e.version <= o.version ? {
      ...e,
      version: Math.max(e.version, o.version) + 1,
      versionNonce: r(),
      updated: n
    } : o.version !== e.version || o.versionNonce !== e.versionNonce ? e : null;
  }
  /** Comparing everything: the scene as it is against everything the server has. */
  diffAll(e, n, r) {
    const o = e.filter((f) => !f.isDeleted), i = [];
    for (const f of o) {
      const d = this.changeOf(f, n, r);
      d && i.push(d);
    }
    const a = new Set(o.map((f) => f.id));
    for (const [f, d] of this.known)
      a.has(f) || d.isDeleted || i.push(jh(d, n, r));
    const l = Bh(this.order, i), c = o.map((f) => f.id), u = !i8(l, c);
    return i.length === 0 && !u ? null : u ? { elements: i, order: c } : { elements: i };
  }
  /**
   * Record a patch the server accepted. Only what was actually sent becomes known,
   * so an element that missed the request stays dirty and goes out next time.
   */
  acknowledge(e) {
    const n = e.order ?? Bh(this.order, e.elements);
    for (const r of e.elements) this.known.set(r.id, r);
    this.order = n, this.lastDiff?.patch === e && (this.settle(this.lastDiff.at, this.lastDiff.full), this.lastDiff = null);
  }
  /** Forgets the notes up to `at`, which a diff covered and the server now has. */
  settle(e, n) {
    if (this.touched === null) {
      n && e === this.notes && (this.touched = /* @__PURE__ */ new Map());
      return;
    }
    for (const [r, o] of this.touched) o <= e && this.touched.delete(r);
  }
  /** Visible for diagnostics: the z-order we believe the server holds. */
  get serverOrder() {
    return this.order;
  }
  /** Visible for diagnostics: how many ids we believe the server holds. */
  get knownCount() {
    return this.known.size;
  }
  /** Every element the other side is known to have, tombstones included. */
  knownElements() {
    return this.known.values();
  }
}
const s8 = 800, Hl = 1e3, a8 = 3e4, l8 = () => (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) & 2147483647;
class wm {
  tracker = new bm();
  timer = null;
  inFlight = !1;
  /** Settles when the request in flight has landed and its follow-up has been decided. */
  landed = null;
  /** A change arrived while a request was in flight — run again when it lands. */
  dirty = !1;
  retryMs = Hl;
  disposed = !1;
  options;
  constructor(e) {
    this.options = e;
  }
  /** The scene changed. Cheap to call on every engine event. */
  notify() {
    if (this.disposed) return;
    if (this.inFlight) {
      this.dirty = !0;
      return;
    }
    this.setStatus("pending");
    const { throttleMs: e } = this.options;
    e === void 0 ? this.arm(this.options.debounceMs ?? s8) : this.timer === null && this.arm(e);
  }
  /**
   * Send immediately — for page-hide, navigation, or an explicit save.
   *
   * Everything noted before the call goes out, even with a request already in flight: it
   * waits for that one to land, then sends what remains. And it survives a `dispose()`
   * made right after, which is what a page does when it leaves — the follow-up that
   * `notify()` would have armed is a no-op by then.
   */
  async flush() {
    if (!this.disposed) {
      for (this.clearTimer(); this.landed !== null; ) await this.landed;
      this.clearTimer(), this.dirty = !1, await this.run(!0);
    }
  }
  /**
   * Stops the debounce and the retries; nothing noted from here on is sent. A `flush()`
   * already under way still finishes, and if its send fails it is not retried — the
   * draft store keeps those edits locally.
   */
  dispose() {
    this.disposed = !0, this.clearTimer();
  }
  arm(e) {
    this.clearTimer(), this.timer = setTimeout(() => {
      this.timer = null, this.run();
    }, e);
  }
  clearTimer() {
    this.timer !== null && (clearTimeout(this.timer), this.timer = null);
  }
  /** `flushing` is a flush that began before `dispose()`, which may still send. */
  async run(e = !1) {
    if (this.disposed && !e || this.inFlight) return;
    const n = this.options.now ?? Date.now, r = this.options.nonce ?? l8, o = this.tracker.diff(this.options.readScene(), n(), r, this.options.lookup);
    if (o === null) {
      this.setStatus("idle");
      return;
    }
    this.inFlight = !0;
    let i;
    this.landed = new Promise((a) => {
      i = a;
    }), this.setStatus("saving");
    try {
      await this.options.send(o), this.tracker.acknowledge(o), this.retryMs = Hl, this.inFlight = !1, this.dirty ? (this.dirty = !1, this.notify()) : this.setStatus("idle");
    } catch (a) {
      this.inFlight = !1;
      const l = this.options.classify?.(a) ?? "retry";
      if (l !== "retry") {
        this.retryMs = Hl, this.setStatus(l), this.dirty && (this.dirty = !1, this.notify());
        return;
      }
      if (this.setStatus("error"), this.disposed) return;
      this.arm(this.retryMs), this.retryMs = Math.min(this.retryMs * 2, a8);
    } finally {
      this.landed = null, i();
    }
  }
  setStatus(e) {
    this.options.onStatus?.(e);
  }
}
const c8 = (t) => {
  const e = globalThis.requestIdleCallback;
  e ? e(t, { timeout: 1e3 }) : setTimeout(t, 200);
};
class u8 {
  constructor(e, n = c8) {
    this.backend = e, this.schedule = n;
  }
  backend;
  schedule;
  puts = /* @__PURE__ */ new Map();
  deletes = /* @__PURE__ */ new Set();
  /** A new order for the whole stack, pending. */
  order = null;
  /** Ids put on top since the order last written, pending, in the order they went. */
  appended = [];
  slug = "";
  scheduled = !1;
  writing = Promise.resolve();
  /**
   * Notes what one scene change did, and how it moved the stack: `{ order }` for a
   * change that rearranged it — an undo, a reorder — and `{ appended }` for everything
   * else, where the only movement is new elements going on top.
   *
   * The whole order used to come with every change, and comparing it with the last one
   * stored was a pass over the board per keystroke.
   */
  record(e, n, r, o) {
    if (e) {
      e !== this.slug && (this.puts.clear(), this.deletes.clear(), this.order = null, this.appended = [], this.slug = e);
      for (const i of n)
        this.puts.set(i.id, i), this.deletes.delete(i.id);
      for (const i of r)
        this.puts.delete(i), this.deletes.add(i);
      "order" in o ? (this.order = o.order, this.appended = []) : o.appended.length > 0 && (this.order ? this.order = [...this.order, ...o.appended] : this.appended.push(...o.appended)), this.arm();
    }
  }
  /** Writes whatever is pending now — for page hide. */
  async flush() {
    const e = this.puts.size === 0 && this.deletes.size === 0 && !this.order && this.appended.length === 0;
    if (!this.slug || e) {
      await this.writing;
      return;
    }
    const n = this.slug, r = [...this.puts.values()], o = [...this.deletes], i = this.order ? { order: this.order } : this.appended.length > 0 ? { appended: this.appended } : null;
    this.puts.clear(), this.deletes.clear(), this.order = null, this.appended = [], this.writing = this.writing.then(() => this.backend.write(n, r, o, i)).catch(() => {
    }), await this.writing;
  }
  /** The stored board in z-order, or null when there is none. */
  async load(e) {
    try {
      const n = await this.backend.read(e);
      if (!n) return null;
      const r = new Map(n.elements.map((i) => [i.id, i])), o = [];
      for (const i of n.order) {
        const a = r.get(i);
        a && (o.push(a), r.delete(i));
      }
      return o.push(...r.values()), o.length > 0 ? o : null;
    } catch {
      return null;
    }
  }
  arm() {
    this.scheduled || (this.scheduled = !0, this.schedule(() => {
      this.scheduled = !1, this.flush();
    }));
  }
}
function d8(t, e) {
  if ("order" in e) return [...e.order];
  const n = new Set(t);
  return [...t, ...e.appended.filter((r) => !n.has(r))];
}
function f8() {
  const t = globalThis.indexedDB;
  if (!t)
    return { write: async () => {
    }, read: async () => null };
  let e = null;
  const n = () => e ??= X9(t), r = (o) => new Promise((i, a) => {
    o.oncomplete = () => i(), o.onerror = () => a(o.error), o.onabort = () => a(o.error);
  });
  return {
    async write(o, i, a, l) {
      const u = (await n()).transaction([Ii, Mi], "readwrite"), f = u.objectStore(Ii);
      for (const d of i) f.put({ slug: o, id: d.id, element: d });
      for (const d of a) f.delete([o, d]);
      if (l) {
        const d = u.objectStore(Mi), h = d.get(o);
        h.onsuccess = () => {
          const g = h.result?.order ?? [];
          d.put({ slug: o, order: d8(g, l) });
        };
      }
      await r(u);
    },
    async read(o) {
      const a = (await n()).transaction([Ii, Mi], "readonly"), l = a.objectStore(Mi).get(o), c = a.objectStore(Ii).index("slug").getAll(o);
      await r(a);
      const u = c.result ?? [];
      if (u.length === 0) return null;
      const f = l.result;
      return { elements: u.map((d) => d.element), order: f?.order ?? [] };
    }
  };
}
class km {
  list = [];
  index = /* @__PURE__ */ new Map();
  /** Every live element, bottom of the stack first. Changed in place: do not keep it. */
  get elements() {
    return this.list;
  }
  /** One element by id, or undefined when there is none. */
  lookup = (e) => {
    const n = this.index.get(e);
    return n === void 0 ? void 0 : this.list[n];
  };
  /**
   * Takes a whole scene — a load, an undo, a reorder — and returns what it changed: the
   * elements that are new or differ by `same`, and the ids that are gone. `same` is
   * identity by default; a scene parsed afresh needs it to compare stamps instead.
   */
  replace(e, n = (r, o) => r === o) {
    const r = this.index, o = this.list;
    this.list = e.filter((l) => !l.isDeleted), this.reindex();
    const i = this.list.filter((l) => {
      const c = r.get(l.id), u = c === void 0 ? void 0 : o[c];
      return u === void 0 || !n(u, l);
    }), a = o.map((l) => l.id).filter((l) => !this.index.has(l));
    return { changed: i, removed: a };
  }
  /**
   * Applies a delta, and returns the ids it put on top, in order.
   *
   * An element it names is either where it was or new on top — then, when the delta
   * carries an order, the stack is put in it. The engine used to send the whole scene
   * for that, which on 20,000 shapes was 10.7MB for one shape drawn into a frame.
   */
  apply(e) {
    const n = this.applyElements(e);
    return e.order && this.arrange(e.order), n;
  }
  applyElements(e) {
    const n = [];
    if (!(e.removed.length > 0 || e.updated.some((l) => l.isDeleted))) {
      for (const l of e.updated) {
        const c = this.index.get(l.id);
        c === void 0 ? (this.index.set(l.id, this.list.length), this.list.push(l), n.push(l.id)) : this.list[c] = l;
      }
      return n;
    }
    const o = new Set(e.removed), i = /* @__PURE__ */ new Map();
    for (const l of e.updated)
      l.isDeleted ? o.add(l.id) : i.set(l.id, l);
    const a = [];
    for (const l of this.list) {
      if (o.has(l.id)) continue;
      const c = i.get(l.id);
      c ? (a.push(c), i.delete(l.id)) : a.push(l);
    }
    for (const l of i.values())
      a.push(l), n.push(l.id);
    return this.list = a, this.reindex(), n;
  }
  /** Puts the stack in `order`. What it leaves out stays, on top, as it was. */
  arrange(e) {
    const n = new Set(e), r = [];
    for (const o of e) {
      const i = this.lookup(o);
      i && r.push(i);
    }
    for (const o of this.list) n.has(o.id) || r.push(o);
    this.list = r, this.reindex();
  }
  reindex() {
    this.index = new Map(this.list.map((e, n) => [e.id, n]));
  }
}
const h8 = 7 * 1024 * 1024, p8 = (t) => typeof t.dataUrl == "string";
function g8(t, e = h8) {
  const n = (l) => t.order === void 0 ? { elements: l } : { elements: l, order: t.order }, r = [], o = [];
  let i = [], a = 0;
  for (const l of t.elements) {
    if (p8(l)) {
      r.push(l);
      continue;
    }
    const c = JSON.stringify(l).length;
    i.length > 0 && a + c > e && (o.push(i), i = [], a = 0), i.push(l), a += c;
  }
  return (i.length > 0 || r.length === 0 && o.length === 0) && o.push(i), [...o.map(n), ...r.map((l) => n([l]))];
}
const Uh = {
  1: "select",
  v: "select",
  // Excalidraw exposes the lasso as a *mode* of the selection tool, sharing its
  // shortcut, with Alt+Ctrl toggling it mid-drag. Ours is its own toolbar entry, so it
  // needs a key of its own; "l" is already the line.
  s: "lasso",
  2: "rectangle",
  r: "rectangle",
  3: "diamond",
  d: "diamond",
  4: "ellipse",
  o: "ellipse",
  5: "arrow",
  a: "arrow",
  6: "line",
  l: "line",
  7: "freedraw",
  p: "freedraw",
  // Freedraw is the only tool with two letters, and X is the one people arriving from
  // other editors reach for.
  x: "freedraw",
  8: "text",
  t: "text",
  // Excalidraw binds the eraser to both E and 0; the toolbar badge has always shown 0,
  // so without the digit the badge promised a key that did nothing.
  0: "eraser",
  e: "eraser",
  // Excalidraw's laser key, and the same reasoning as the lasso: "l" is the line.
  k: "laser",
  f: "frame",
  9: "image",
  w: "embed",
  // The one chord in the table: the shifted freedraw key.
  "shift+x": "autoshape",
  // Excalidraw's own key for the bucket.
  b: "bucketfill",
  // A letter and no digit, as the oracle has it.
  n: "stickynote",
  h: "hand",
  // No oracle key to take: the Shapes picker's own.
  u: "figure"
};
function v8(t, e) {
  const n = t.toLowerCase();
  if (e) {
    const r = Uh[`shift+${n}`];
    if (r) return r;
  }
  return Uh[n] ?? null;
}
const m8 = { BracketRight: "]", BracketLeft: "[" }, _8 = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right"
}, y8 = {
  1: "rectangle",
  2: "diamond",
  3: "ellipse"
}, b8 = {
  ArrowUp: "top",
  ArrowDown: "bottom",
  ArrowLeft: "left",
  ArrowRight: "right"
};
function w8(t, e, n) {
  const { engine: r } = t, o = e.shiftKey ? b8[e.key] : void 0;
  if (o && r.canAlign())
    return r.alignSelection(o), !0;
  if (n === "z")
    return e.shiftKey ? r.redo() : r.undo(), !0;
  if (n === "y")
    return r.redo(), !0;
  if (n === "a")
    return r.selectAll(), !0;
  if (n === "d")
    return r.duplicateSelection(), !0;
  if (n === "g")
    return e.shiftKey ? r.ungroupSelection() : r.toggleGroupSelection(), !0;
  if (n === "l" && e.shiftKey && r.getSelection().length > 0)
    return r.toggleLockSelection(), !0;
  if (e.key === "=" || e.key === "+")
    return r.zoomIn(), !0;
  if (e.key === "-" || e.key === "_")
    return r.zoomOut(), !0;
  if (e.key === "0")
    return r.zoomReset(), !0;
  const i = e.key === "]" || e.key === "[" ? e.key : e.shiftKey || e.altKey ? m8[e.code] : void 0;
  if (i) {
    const a = e.shiftKey || e.altKey;
    return r.reorderSelection(i === "]" ? a ? "front" : "forward" : a ? "back" : "backward"), !0;
  }
  if (n === "c") {
    const a = r.copySelection();
    return a && navigator.clipboard?.writeText(a).catch(() => {
    }), !0;
  }
  if (n === "x") {
    const a = r.cutSelection();
    return a && navigator.clipboard?.writeText(a).catch(() => {
    }), !0;
  }
  return !1;
}
function Hh(t, e) {
  const { engine: n } = t;
  if (e.key === "Delete" || e.key === "Backspace")
    return n.deleteSelection(), !0;
  if (e.key.startsWith("Arrow") && !(e.metaKey || e.ctrlKey)) {
    if (n.getSelection().length === 0) return !1;
    const a = n.nudgeStep(e.shiftKey), l = e.key === "ArrowLeft" ? -a : e.key === "ArrowRight" ? a : 0, c = e.key === "ArrowUp" ? -a : e.key === "ArrowDown" ? a : 0;
    return n.nudgeSelection(l, c), !0;
  }
  if (e.key === " " && !(e.metaKey || e.ctrlKey))
    return e.repeat || (t.spaceHeld = !0), !0;
  const r = e.shiftKey && !e.altKey && !(e.metaKey || e.ctrlKey);
  if (r && e.code === "Digit1")
    return n.zoomToFit(), !0;
  if (r && e.code === "Digit2")
    return n.zoomToFitSelectionInViewport(), !0;
  if (r && e.code === "Digit3")
    return n.zoomToFitSelection(), !0;
  if (e.key === "PageUp" || e.key === "PageDown") {
    const a = e.key === "PageDown" ? 1 : -1;
    return e.shiftKey ? n.pageBy(a, 0) : n.pageBy(0, a), !0;
  }
  if (e.key === "Enter")
    return n.editSelectedText();
  const o = e.code === "KeyH" ? "horizontal" : e.code === "KeyV" ? "vertical" : null;
  if (o && e.shiftKey && n.getSelection().length > 0)
    return n.flipSelection(o), !0;
  if (e.key.toLowerCase() === "q")
    return n.setToolLocked(!n.getToolLocked()), t.callbacks.onToolLockChange?.(n.getToolLocked()), !0;
  const i = v8(e.key, e.shiftKey);
  return i ? (n.activateTool(i), !0) : !1;
}
function k8(t, e) {
  const { engine: n } = t, r = e.metaKey || e.ctrlKey;
  if (e.key === "Escape")
    return n.isCreatingFlowchart() ? (n.flowchartCancel(), t.callbacks.onFlowchartCreatingChange?.(!1), "prevent") : (n.cancelPointer(), "pass");
  if (e.key === "Enter" && t.engine.linearInProgress())
    return t.engine.finishLinear(), "prevent";
  const o = _8[e.key];
  if (o) {
    if (r && !e.shiftKey)
      return n.flowchartCreate(o), t.callbacks.onFlowchartCreatingChange?.(n.isCreatingFlowchart()), "prevent";
    if (e.altKey && n.getSelection().length === 1)
      return n.flowchartNavigate(o), "prevent";
    if (e.altKey && !r) return Hh(t, e) ? "prevent" : "pass";
  }
  const i = y8[e.key];
  return r && i && n.isCreatingFlowchart() ? (n.flowchartSetShape(i), "prevent") : r && w8(t, e, e.key.toLowerCase()) ? "prevent" : r || e.altKey ? "pass" : Hh(t, e) ? "prevent" : "pass";
}
function S8(t, e) {
  const { engine: n } = t;
  e.altKey || n.flowchartNavigationEnd(), e.metaKey || e.ctrlKey || (n.flowchartCommit(), t.callbacks.onFlowchartCreatingChange?.(!1));
}
function x8(t) {
  const { engine: e, container: n } = t, r = (a) => {
    k8(t, a) === "prevent" && a.preventDefault();
  }, o = (a) => {
    a.key === " " && (t.spaceHeld = !1), S8(t, a);
  }, i = (a) => {
    const l = a.clipboardData?.getData("text/plain") ?? "", { lastPointer: c } = t, u = c ? e.screenToWorld(c.x, c.y) : void 0;
    e.pasteJson(l || null, u) || l && e.pasteText(l, u) || (e.pasteJson(null, u), a.preventDefault());
  };
  return n.addEventListener("keydown", r), n.addEventListener("keyup", o), n.addEventListener("paste", i), () => {
    n.removeEventListener("keydown", r), n.removeEventListener("keyup", o), n.removeEventListener("paste", i);
  };
}
function Vn(t, e) {
  const n = t.getBoundingClientRect();
  return { x: e.clientX - n.left, y: e.clientY - n.top };
}
const E8 = 1, T8 = 2, C8 = 40, A8 = 800;
function Wh(t, e) {
  return e === E8 ? t * C8 : e === T8 ? t * A8 : t;
}
function Cs(t) {
  return t ? -t : 0;
}
function P8(t) {
  const e = Wh(t.deltaX, t.deltaMode), n = Wh(t.deltaY, t.deltaMode);
  if (!e && !n) return { kind: "none" };
  const r = t.ctrlKey || t.metaKey;
  if (t.shiftKey) {
    const o = n || e;
    return r ? { kind: "pan", dx: 0, dy: Cs(o) } : { kind: "pan", dx: Cs(o), dy: 0 };
  }
  return r && n !== 0 ? { kind: "zoom", deltaY: n } : { kind: "pan", dx: Cs(e), dy: Cs(n) };
}
const I8 = 5, M8 = 100;
function Sm(t, e) {
  const { x: n, y: r } = Vn(t.canvas, e);
  x9(), t.engine.setAltHeld(e.altKey), t.engine.setCtrlHeld(e.ctrlKey || e.metaKey), t.engine.movePointer(n, r, e.shiftKey, e.ctrlKey || e.metaKey);
}
function Wl(t) {
  t.hoverRaf && cancelAnimationFrame(t.hoverRaf), t.hoverRaf = 0, t.pendingHover = null;
}
function O8(t, e) {
  t.pendingHover = e, !t.hoverRaf && (t.hoverRaf = requestAnimationFrame(() => {
    const n = t.pendingHover;
    if (t.hoverRaf = 0, t.pendingHover = null, !n || t.down) return;
    const { x: r, y: o } = Vn(t.canvas, n);
    t.engine.setAltHeld(n.altKey), t.engine.setCtrlHeld(n.ctrlKey || n.metaKey), t.engine.hoverPointer(r, o);
  }));
}
function Fc(t) {
  t.moveRaf && cancelAnimationFrame(t.moveRaf), t.moveRaf = 0, t.pendingMove = null;
}
function Zh(t) {
  const e = t.pendingMove;
  Fc(t), e && Sm(t, e);
}
function z8(t) {
  const { canvas: e, engine: n, callbacks: r } = t;
  let o = !1;
  const i = /* @__PURE__ */ new Set(), a = e.ownerDocument.defaultView ?? window;
  let l = null, c = 0;
  const u = () => {
    a.clearTimeout(c), a.removeEventListener("paste", f, !0);
  }, f = (S) => {
    S.stopImmediatePropagation(), S.preventDefault(), u();
  }, d = (S) => {
    S.preventDefault();
    const T = P8(S);
    if (T.kind === "none") return;
    if (T.kind === "pan") {
      n.panBy(T.dx, T.dy);
      return;
    }
    const { x: M, y: B } = Vn(e, S);
    n.wheelZoom(M, B, T.deltaY);
  }, h = (S) => {
    if (i.add(S.pointerId), Fc(t), Wl(t), S.button === 2) {
      const { x: B, y: N } = Vn(e, S), D = n.beginSecondaryPan(B, N, i.size);
      if (D === "declined") return;
      D === "started" && S.preventDefault(), e.setPointerCapture(S.pointerId);
      return;
    }
    t.down = !0, t.container.focus();
    const { x: T, y: M } = Vn(e, S);
    if (e.setPointerCapture(S.pointerId), S.button === I8 && n.getTool() !== "eraser" && (t.toolBeforePenEraser = n.getTool(), n.setTool("eraser")), S.button === 1 || t.spaceHeld) {
      S.button === 1 && (l = { x: S.clientX, y: S.clientY }), o = !1, S.preventDefault(), n.beginPan(T, M);
      return;
    }
    if (r.onPointerDown?.({ x: T, y: M }, S)) {
      o = !0;
      return;
    }
    o = !1, n.setCtrlHeld(S.ctrlKey || S.metaKey), n.beginPointer(T, M, S.shiftKey, S.altKey);
  }, g = () => t.down || n.wantsPointerMoves(), v = (S) => {
    if (S9(), t.lastPointer = Vn(e, S), l && (Math.abs(S.clientX - l.x) > 1 || Math.abs(S.clientY - l.y) > 1) && (l = null, u(), a.addEventListener("paste", f, !0)), !g()) {
      O8(t, S);
      return;
    }
    const { x: T, y: M } = Vn(e, S);
    t.down && r.onPointerMove?.({ x: T, y: M }, S), !o && (t.pendingMove = S, !t.moveRaf && (t.moveRaf = requestAnimationFrame(() => {
      t.moveRaf = 0;
      const B = t.pendingMove;
      t.pendingMove = null, B && g() && Sm(t, B);
    })));
  }, w = (S) => {
    if (i.delete(S.pointerId), S.button === 2) {
      e.hasPointerCapture(S.pointerId) && e.releasePointerCapture(S.pointerId), Zh(t), n.endSecondaryPan() === "menu" && x(S);
      return;
    }
    S.button === 1 && (l = null, c = a.setTimeout(u, M8));
    const { x: T, y: M } = Vn(e, S);
    if (r.onPointerUp?.({ x: T, y: M }, S), o) {
      o = !1, t.down = !1, e.hasPointerCapture(S.pointerId) && e.releasePointerCapture(S.pointerId);
      return;
    }
    Zh(t), t.down = !1, n.endPointer(), e.hasPointerCapture(S.pointerId) && e.releasePointerCapture(S.pointerId), t.toolBeforePenEraser !== null && (n.setTool(t.toolBeforePenEraser), t.toolBeforePenEraser = null);
  }, b = () => {
    Wl(t), t.down || n.endHover();
  }, k = (S) => {
    i.delete(S.pointerId);
  }, P = (S) => {
    const { x: T, y: M } = Vn(e, S);
    n.handleDoubleClick(T, M), S.preventDefault();
  }, x = (S) => {
    const { x: T, y: M } = Vn(e, S), B = n.hitTest(T, M, 4), N = n.hitsSelectionBox(T, M);
    B && !n.getSelection().includes(B.id) && n.selectElement(B.id), r.onContextMenu?.({ x: T, y: M }, B || N ? "element" : "canvas");
  }, E = (S) => {
    S.preventDefault(), S.stopPropagation(), !n.consumesContextMenu() && x(S);
  };
  return e.addEventListener("wheel", d, { passive: !1 }), e.addEventListener("pointerdown", h), e.addEventListener("pointermove", v), e.addEventListener("pointerup", w), e.addEventListener("pointerleave", b), e.addEventListener("pointercancel", k), e.addEventListener("dblclick", P), e.addEventListener("contextmenu", E), () => {
    Fc(t), Wl(t), u(), i.clear(), e.removeEventListener("wheel", d), e.removeEventListener("pointerdown", h), e.removeEventListener("pointermove", v), e.removeEventListener("pointerup", w), e.removeEventListener("pointerleave", b), e.removeEventListener("pointercancel", k), e.removeEventListener("dblclick", P), e.removeEventListener("contextmenu", E);
  };
}
function L8(t) {
  const { canvas: e, container: n, callbacks: r } = t, o = new F9({
    canvas: e,
    onCameraChange: (h) => r.onCameraChange?.(h),
    onToolChange: (h) => r.onToolChange?.(h),
    onSelectionChange: (h) => r.onSelectionChange?.(h),
    onRequestTextEdit: (h) => r.onRequestTextEdit?.(h),
    onRequestFrameRename: (h) => r.onRequestFrameRename?.(h),
    onSceneChange: (h) => r.onSceneChange?.(h),
    onNotice: (h) => r.onNotice?.(h)
  }), i = {
    engine: o,
    canvas: e,
    container: n,
    callbacks: r,
    down: !1,
    spaceHeld: !1,
    moveRaf: 0,
    pendingMove: null,
    hoverRaf: 0,
    pendingHover: null,
    toolBeforePenEraser: null,
    lastPointer: null
  }, a = () => {
    const h = n.getBoundingClientRect();
    o.setViewport(h.width, h.height, window.devicePixelRatio || 1);
  };
  a();
  const l = new ResizeObserver(a);
  l.observe(n);
  const c = z8(i), u = x8(i), f = typeof window < "u" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null, d = () => o.setReducedMotion(f?.matches ?? !1);
  return d(), f?.addEventListener("change", d), t.scene && o.setScene(t.scene), t.theme && o.setTheme(t.theme), t.defaultStroke && o.setNextStyle({ strokeColor: t.defaultStroke }), globalThis.__osioDrawEngine = o, t.onReady?.(o), {
    engine: o,
    destroy: () => {
      c(), u(), f?.removeEventListener("change", d), l.disconnect(), o.destroy();
      const h = globalThis;
      h.__osioDrawEngine === o && delete h.__osioDrawEngine;
    }
  };
}
async function R8(t) {
  return await gm(), L8(t);
}
var F8 = /* @__PURE__ */ L('<div role="application" style="position: relative; width: 100%; height: 100%; touch-action: none; outline: none;"><canvas aria-hidden="true" style="display: block; width: 100%; height: 100%;"></canvas></div>');
function xm(t, e) {
  Ve(e, !0);
  let n = he(e, "theme", 3, Ia), r = he(e, "className", 3, ""), o = he(e, "ariaLabel", 3, "Drawing canvas"), i, a, l = null, c = /* @__PURE__ */ F(!1);
  const u = {};
  ht(() => {
    u.onCameraChange = e.onCameraChange, u.onToolChange = e.onToolChange, u.onSelectionChange = e.onSelectionChange, u.onRequestTextEdit = e.onRequestTextEdit, u.onRequestFrameRename = e.onRequestFrameRename, u.onSceneChange = e.onSceneChange, u.onNotice = e.onNotice, u.onContextMenu = e.onContextMenu, u.onToolLockChange = e.onToolLockChange, u.onFlowchartCreatingChange = e.onFlowchartCreatingChange, u.onPointerDown = e.onPointerDown, u.onPointerMove = e.onPointerMove, u.onPointerUp = e.onPointerUp;
  }), Ut(() => {
    if (!a || !i) return;
    let h, g = !1;
    return R8({
      canvas: a,
      container: i,
      callbacks: u,
      onReady: e.onReady
    }).then((v) => {
      if (g) {
        v.destroy();
        return;
      }
      l = v.engine, h = v.destroy, m(c, !0);
    }), () => {
      g = !0, m(c, !1), l = null, h?.();
    };
  }), ht(() => {
    s(c) && e.scene && l?.setScene(e.scene);
  }), ht(() => {
    s(c) && l?.setTheme(n());
  }), ht(() => {
    s(c) && e.defaultStroke && l?.setNextStyle({ strokeColor: e.defaultStroke });
  });
  var f = F8();
  R(f, "tabindex", 0);
  var d = I(f);
  Ze(d, (h) => a = h, () => a), Ze(f, (h) => i = h, () => i), V(() => {
    xe(f, 1, rm(r())), R(f, "aria-label", o());
  }), A(t, f), Ge();
}
const D8 = /* @__PURE__ */ new Set([
  "rectangle",
  "diamond",
  "ellipse",
  "line",
  "arrow",
  "freedraw",
  "eraser",
  "lasso",
  "laser",
  "frame",
  "autoshape",
  "bucketfill",
  "stickynote"
]);
function N8(t) {
  return t === "text" ? "text" : D8.has(t) ? "crosshair" : "default";
}
function B8(t, e) {
  const n = { top: 0, right: 0, bottom: 0, left: 0 };
  for (const { dock: r, rect: o } of e) {
    const i = o.top - t.top, a = o.right - t.left, l = o.bottom - t.top, c = o.left - t.left;
    r === "top" ? n.top = Math.max(n.top, l) : r === "bottom" ? n.bottom = Math.max(n.bottom, t.height - i) : r === "side" && (c + o.width / 2 < t.width / 2 ? n.left = Math.max(n.left, a) : n.right = Math.max(n.right, t.width - c));
  }
  return n;
}
function j8(t, e) {
  const n = Array.from(t.querySelectorAll("[data-viewport-ui]"), (r) => ({
    dock: r.dataset.viewportUi,
    rect: r.getBoundingClientRect()
  }));
  return B8(e.getBoundingClientRect(), n);
}
function Kh(t) {
  return Math.round(t * 100);
}
function Zl(t) {
  if (t.length === 0) return null;
  let e = 1 / 0, n = 1 / 0, r = -1 / 0, o = -1 / 0;
  for (const i of t) {
    const a = Cu(i);
    e = Math.min(e, a.minX), n = Math.min(n, a.minY), r = Math.max(r, a.maxX), o = Math.max(o, a.maxY);
  }
  return { x: e, y: n, width: r - e, height: o - n };
}
function Ma(t, e, n) {
  return Math.min(n, Math.max(e, t));
}
function Kl(t, e, n = 0) {
  const r = Math.max(t.maxX - t.minX, 1), o = Math.max(t.maxY - t.minY, 1), i = Ma(
    Math.min((e.width - n * 2) / r, (e.height - n * 2) / o),
    w9(),
    k9()
  ), a = (t.minX + t.maxX) / 2, l = (t.minY + t.maxY) / 2;
  return {
    scale: i,
    x: e.width / 2 - a * i,
    y: e.height / 2 - l * i
  };
}
function U8(t) {
  const e = Ma(t, 0, 1);
  return e < 0.5 ? 4 * e * e * e : 1 - (-2 * e + 2) ** 3 / 2;
}
function Jl(t, e, n) {
  return t + (e - t) * n;
}
function H8(t, e, n) {
  return {
    x: Jl(t.x, e.x, n),
    y: Jl(t.y, e.y, n),
    scale: Jl(t.scale, e.scale, n)
  };
}
function As(t, e) {
  const n = t.camera;
  (e.x !== n.x || e.y !== n.y) && t.panBy(e.x - n.x, e.y - n.y);
  const r = t.camera;
  e.scale !== r.scale && t.zoomAt(r.x, r.y, e.scale / r.scale);
}
function Jh(t, e) {
  return t.x === e.x && t.y === e.y && t.scale === e.scale;
}
function Vl(t, e, n, r = {}) {
  const o = r.durationMs ?? 400, i = r.now ?? (() => Date.now());
  if (r.reducedMotion || o <= 0)
    return n(e), r.onDone?.(), { cancel() {
    } };
  const a = r.raf ?? ((v) => requestAnimationFrame(v)), l = r.caf ?? ((v) => cancelAnimationFrame(v)), c = i(), u = r.source, f = r.path ?? ((v) => H8(t, e, v));
  let d = 0, h = null;
  const g = () => {
    if (u && h) {
      const w = u.camera;
      if (!Jh(w, h) || !Jh(u.cameraTarget, w)) {
        r.onDone?.();
        return;
      }
    }
    const v = Ma((i() - c) / o, 0, 1);
    n(f(U8(v))), h = u?.camera ?? null, v < 1 ? d = a(g) : r.onDone?.();
  };
  return g(), { cancel: () => l(d) };
}
const So = Math.SQRT2, W8 = 700, Z8 = 400, K8 = 1800;
function J8(t, e, n) {
  const r = Math.max(n.width, n.height, 1), o = (g) => ({
    x: (n.width / 2 - g.x) / g.scale,
    y: (n.height / 2 - g.y) / g.scale,
    w: r / g.scale
  }), i = (g, v, w) => {
    const b = r / w;
    return { scale: b, x: n.width / 2 - g * b, y: n.height / 2 - v * b };
  }, a = o(t), l = o(e), c = l.x - a.x, u = l.y - a.y, f = Math.hypot(c, u);
  let d, h;
  if (f < 1e-9 * Math.min(a.w, l.w)) {
    const g = Math.log(l.w / a.w);
    d = Math.abs(g) / So, h = (v) => i(a.x + v * c, a.y + v * u, a.w * Math.exp(g * v));
  } else {
    const g = So * So, v = (l.w * l.w - a.w * a.w + g * g * f * f) / (2 * a.w * g * f), w = (l.w * l.w - a.w * a.w - g * g * f * f) / (2 * l.w * g * f), b = -Math.asinh(v);
    d = (-Math.asinh(w) - b) / So, h = (P) => {
      const x = P * d, E = a.w / (g * f) * (Math.cosh(b) * Math.tanh(So * x + b) - Math.sinh(b));
      return i(a.x + E * c, a.y + E * u, a.w * Math.cosh(b) / Math.cosh(So * x + b));
    };
  }
  return {
    at: (g) => g <= 0 ? t : g >= 1 ? e : h(g),
    durationMs: Ma(d * W8, Z8, K8)
  };
}
function V8(t, e, n, r = {}) {
  const o = r.marginRatio ?? 0.8, i = r.maxScale ?? 2, a = e.width * o / Math.max(t.width, 1), l = Math.max(n.scale, Math.min(a, i)), c = t.x + t.width / 2, u = t.y + t.height / 2;
  return {
    scale: l,
    x: e.width / 2 - c * l,
    y: e.height / 2 - u * l
  };
}
const Em = "drawnosaurus:focus-mode";
function G8(t) {
  try {
    return t?.getItem(Em) !== "false";
  } catch {
    return !0;
  }
}
function q8(t, e) {
  try {
    t?.setItem(Em, String(e));
  } catch {
  }
}
const Gl = 24;
function ql(t) {
  const e = t.filter((n) => n.type === "frame" && !n.isDeleted).sort((n, r) => (n.pathStep ?? 1 / 0) - (r.pathStep ?? 1 / 0));
  return e.length > 0 ? e.map((n) => ({
    frameId: n.id,
    name: n.name?.trim() || "Frame",
    bounds: Cu(n)
  })) : [{ frameId: null, name: "Board", bounds: K3(t) }];
}
function Y8(t, e, n) {
  const r = [...t];
  if (e < 0 || e >= r.length) return r;
  const [o] = r.splice(e, 1);
  return r.splice(Math.min(Math.max(n, 0), r.length), 0, o), r;
}
function X8(t, e, n) {
  if (n <= 0) return 0;
  const r = Math.min(Math.max(e, 0), n - 1);
  switch (t) {
    case "next":
      return Math.min(r + 1, n - 1);
    case "prev":
      return Math.max(r - 1, 0);
    case "home":
      return 0;
    case "end":
      return n - 1;
  }
}
const Q8 = /* @__PURE__ */ new Set([
  "ArrowRight",
  "ArrowDown",
  " ",
  "PageDown",
  "Enter"
]), $8 = /* @__PURE__ */ new Set(["ArrowLeft", "ArrowUp", "PageUp", "Backspace"]);
function e4(t) {
  return t === "Escape" ? "exit" : t === "Home" ? "home" : t === "End" ? "end" : t === "b" || t === "B" || t === "." ? "black" : t === "w" || t === "W" || t === "," ? "white" : Q8.has(t) ? "next" : $8.has(t) ? "prev" : null;
}
function t4(t, e) {
  return /^[0-9]$/.test(t) ? { action: null, typed: (e + t).slice(-4) } : t === "Enter" && e !== "" ? { action: { goto: Number(e) - 1 }, typed: "" } : { action: e4(t), typed: "" };
}
function n4(t, e) {
  return `${t + 1} / ${e}`;
}
function r4(t) {
  return `${t?.trim() || "Someone"} is presenting — Follow`;
}
var o4 = /* @__PURE__ */ L('<div role="group" aria-label="Presentation controls" tabindex="-1"><button type="button" aria-label="Previous slide" title="Previous — ←" class="svelte-w0iqgw">‹</button> <span class="counter svelte-w0iqgw" aria-live="polite"> </span> <button type="button" aria-label="Next slide" title="Next — →" class="svelte-w0iqgw">›</button> <span class="rule svelte-w0iqgw" aria-hidden="true"></span> <button type="button" class="exit svelte-w0iqgw" aria-label="Exit presentation" title="Exit — Esc">Exit</button></div>');
function i4(t, e) {
  Ve(e, !0);
  const n = 2e3;
  let r, o = /* @__PURE__ */ F(!0), i = !1, a;
  function l() {
    clearTimeout(a), a = setTimeout(
      () => {
        i || m(o, !1);
      },
      n
    );
  }
  function c() {
    m(o, !0), l();
  }
  Ut(() => {
    r?.focus(), l();
  }), oi(() => clearTimeout(a));
  var u = o4();
  Je("pointermove", sn, c);
  let f;
  var d = I(u), h = y(d, 2), g = le(h, !0), v = y(h, 2), w = y(v, 4);
  Ze(u, (b) => r = b, () => r), V(
    (b) => {
      f = xe(u, 1, "present-bar svelte-w0iqgw", null, f, { faded: !s(o) }), ce(g, b);
    },
    [() => n4(e.index, e.count)]
  ), O("focusin", u, () => {
    i = !0, m(o, !0);
  }), O("focusout", u, () => {
    i = !1, l();
  }), O("click", d, function(...b) {
    e.onPrev?.apply(this, b);
  }), O("click", v, function(...b) {
    e.onNext?.apply(this, b);
  }), O("click", w, function(...b) {
    e.onExit?.apply(this, b);
  }), A(t, u), Ge();
}
$e(["focusin", "focusout", "click"]);
function Wr(t, e = document) {
  const n = t?.getRootNode();
  return n?.nodeType === 11 && n.host !== void 0 ? n : e;
}
function br(t) {
  return t.composedPath()[0] ?? t.target;
}
function s4(t, e) {
  const { zoom: n } = t, r = t.containerId ? t.width + 0.5 : Math.min(t.width, (e.width - 8 - t.x) / n), o = t.height * 1.05, i = (e.height - t.y) / n, a = r * (n - 1) / 2, l = Math.min(o, i) * (n - 1) / 2, c = 180 * t.angle / Math.PI;
  return {
    left: t.x,
    top: t.y,
    width: r,
    height: o,
    maxHeight: i,
    transform: `translate(${a}px, ${l}px) scale(${n}) rotate(${c}deg)`
  };
}
function a4(t) {
  const e = t.ctrlKey || t.metaKey;
  if (e && !t.shiftKey) {
    if (t.key === "=" || t.key === "+") return "zoomIn";
    if (t.key === "-") return "zoomOut";
    if (t.key === "0") return "zoomReset";
    if (t.key.toLowerCase() === "s")
      return t.isComposing || t.keyCode === 229 ? "hold" : "save";
  }
  if (t.key === "Escape" || t.key === "Enter" && e)
    return t.isComposing || t.keyCode === 229 ? "hold" : "submit";
  const n = e && (t.code === "BracketLeft" || t.code === "BracketRight");
  return t.key === "Tab" || n ? t.isComposing ? "hold" : t.shiftKey || t.code === "BracketLeft" ? "outdent" : "indent" : null;
}
const io = 4, l4 = " ".repeat(io), c4 = new RegExp(`^ {1,${io}}`);
function Tm({ value: t, selectionStart: e, selectionEnd: n }) {
  const r = t.slice(0, e).match(/[^\n]*$/)?.[0].length ?? 0;
  let o = e - r;
  const i = [o];
  for (const a of t.slice(o, n).split(`
`).slice(0, -1))
    o += a.length + 1, i.push(o);
  return i.reverse();
}
function u4(t) {
  const e = Tm(t);
  let n = t.value;
  for (const r of e) n = `${n.slice(0, r)}${l4}${n.slice(r)}`;
  return {
    value: n,
    selectionStart: t.selectionStart + io,
    selectionEnd: t.selectionEnd + io * e.length
  };
}
function d4(t) {
  const e = [];
  let n = t.value;
  for (const i of Tm(t)) {
    const a = n.slice(i, i + io).match(c4);
    a && (n = `${n.slice(0, i)}${n.slice(i + a[0].length)}`, e.push(i));
  }
  const r = e.at(-1);
  if (r === void 0) return { ...t, value: n };
  const o = t.selectionStart > r ? Math.max(t.selectionStart - io, r) : t.selectionStart;
  return {
    value: n,
    selectionStart: o,
    selectionEnd: Math.max(o, t.selectionEnd - io * e.length)
  };
}
function f4(t) {
  return t.replace(/\r?\n|\r/g, `
`).replace(/\t/g, "        ");
}
function h4(t) {
  let e;
  try {
    e = JSON.parse(t);
  } catch {
    return null;
  }
  if (typeof e != "object" || e === null) return null;
  const { type: n, elements: r } = e;
  return n !== "osidraw" || !Array.isArray(r) ? null : r.filter(
    (o) => typeof o == "object" && o !== null && o.type === "text" && typeof o.text == "string"
  ).map((o) => o.text).join(`

`);
}
const p4 = /* @__PURE__ */ new Set(["text", "number", "password", "search"]);
function Cm(t) {
  const e = t;
  return e ? e.isContentEditable === !0 || e.tagName === "TEXTAREA" ? !0 : e.tagName === "INPUT" && p4.has(e.type ?? "text") : !1;
}
const g4 = '[aria-label="Style inspector"], .zoom-actions', v4 = '[aria-label="Style inspector"] [role="dialog"]';
function m4(t, e) {
  return e === 1 ? !0 : t?.closest ? t.closest(v4) ? !0 : !!t.closest(g4) && !Cm(t) : !1;
}
const _4 = '.draw-chrome textarea[aria-label="Text editor"]', y4 = '.draw-chrome [role="application"]';
function b4(t) {
  (t.querySelector(_4) ?? t.querySelector(y4))?.focus();
}
function fn(t) {
  const e = Wr(t), n = e.activeElement;
  return t?.focus(), () => {
    n && n !== document.body && n.isConnected ? n.focus() : b4(e);
  };
}
var w4 = /* @__PURE__ */ L('<p class="empty svelte-p9f1tl">No frames yet. Each frame you draw (F) becomes a stop on the path.</p>'), k4 = /* @__PURE__ */ L('<li draggable="true"><button type="button" class="stop svelte-p9f1tl"><span class="step svelte-p9f1tl" aria-hidden="true"> </span> <span class="name svelte-p9f1tl"> </span></button> <button type="button" class="nudge svelte-p9f1tl">↑</button> <button type="button" class="nudge svelte-p9f1tl">↓</button></li>'), S4 = /* @__PURE__ */ L('<p class="hint svelte-p9f1tl">Drag a stop, or Alt+↑/↓, to change the order.</p> <ol class="svelte-p9f1tl"></ol> <button type="button" class="present svelte-p9f1tl">Present</button>', 1), x4 = /* @__PURE__ */ L('<div class="path-panel svelte-p9f1tl" role="dialog" aria-modal="false" aria-label="Presentation path" tabindex="-1"><header class="svelte-p9f1tl"><h2 class="svelte-p9f1tl">Presentation path</h2> <button type="button" class="close svelte-p9f1tl" aria-label="Close presentation path">×</button></header> <!></div>');
function E4(t, e) {
  Ve(e, !0);
  let n = /* @__PURE__ */ F(void 0), r, o = /* @__PURE__ */ F(null), i = /* @__PURE__ */ F(null);
  const a = /* @__PURE__ */ Y(() => e.stops.flatMap((k) => k.frameId ? [k.frameId] : []));
  Ut(() => fn(s(n)?.querySelector(".stop") ?? r));
  async function l(k, P) {
    const x = Y8(s(a), k, P);
    if (x.every((S, T) => S === s(a)[T])) return;
    const E = s(a)[k];
    e.onReorder(x), await Hr(), s(n)?.querySelectorAll(".stop")[x.indexOf(E)]?.focus();
  }
  function c(k, P) {
    !k.altKey || k.key !== "ArrowUp" && k.key !== "ArrowDown" || (k.preventDefault(), k.stopPropagation(), l(P, k.key === "ArrowUp" ? P - 1 : P + 1));
  }
  function u(k) {
    k.key === "Escape" && (k.stopPropagation(), e.onClose());
  }
  function f(k) {
    s(o) !== null && l(s(o), k), m(o, null), m(i, null);
  }
  var d = x4(), h = I(d), g = y(I(h), 2), v = y(h, 2);
  {
    var w = (k) => {
      var P = w4();
      A(k, P);
    }, b = (k) => {
      var P = S4(), x = y(Fe(P), 2);
      De(x, 23, () => e.stops, (S) => S.frameId, (S, T, M) => {
        var B = k4();
        let N;
        var D = I(B), W = I(D), se = le(W, !0), X = y(W, 2), ne = le(X, !0), G = y(D, 2), Z = y(G, 2);
        V(() => {
          N = xe(B, 1, "svelte-p9f1tl", null, N, {
            dragging: s(o) === s(M),
            over: s(i) === s(M) && s(o) !== s(M)
          }), R(D, "aria-label", `Stop ${s(M) + 1}: ${s(T).name}`), ce(se, s(M) + 1), ce(ne, s(T).name), R(G, "aria-label", `Move ${s(T).name} earlier`), G.disabled = s(M) === 0, R(Z, "aria-label", `Move ${s(T).name} later`), Z.disabled = s(M) === s(a).length - 1;
        }), Je("dragstart", B, (K) => {
          m(o, s(M), !0), K.dataTransfer?.setData("text/plain", s(T).frameId ?? "");
        }), Je("dragover", B, (K) => {
          K.preventDefault(), m(i, s(M), !0);
        }), Je("dragleave", B, () => {
          s(i) === s(M) && m(i, null);
        }), Je("drop", B, (K) => {
          K.preventDefault(), f(s(M));
        }), Je("dragend", B, () => {
          m(o, null), m(i, null);
        }), O("click", D, () => s(T).frameId && e.onVisit(s(T).frameId)), O("keydown", D, (K) => c(K, s(M))), O("click", G, () => l(s(M), s(M) - 1)), O("click", Z, () => l(s(M), s(M) + 1)), A(S, B);
      }), Ze(x, (S) => m(n, S), () => s(n));
      var E = y(x, 2);
      O("click", E, function(...S) {
        e.onPresent?.apply(this, S);
      }), A(k, P);
    };
    j(v, (k) => {
      s(a).length === 0 ? k(w) : k(b, -1);
    });
  }
  Ze(d, (k) => r = k, () => r), O("keydown", d, u), O("click", g, function(...k) {
    e.onClose?.apply(this, k);
  }), A(t, d), Ge();
}
$e(["keydown", "click"]);
var T4 = /* @__PURE__ */ L('<button type="button" class="svelte-jp7p2p">Follow</button>'), C4 = /* @__PURE__ */ L('<div class="follow-notice svelte-jp7p2p" role="status"><span> </span> <!></div>');
function A4(t, e) {
  Ve(e, !0);
  var n = C4(), r = I(n), o = le(r, !0), i = y(r, 2);
  {
    var a = (l) => {
      var c = T4();
      O("click", c, function(...u) {
        e.onToggle?.apply(this, u);
      }), A(l, c);
    };
    j(i, (l) => {
      e.following || l(a);
    });
  }
  V((l) => ce(o, l), [
    () => e.following ? "Following — press Esc to stop" : r4(e.name)
  ]), A(t, n), Ge();
}
$e(["click"]);
const P4 = {
  lock: [
    { tag: "rect", x: "3", y: "11", width: "18", height: "11", rx: "2" },
    { tag: "path", d: "M7 11V7a5 5 0 0 1 10 0v4" }
  ],
  lockOpen: [
    { tag: "rect", x: "3", y: "11", width: "18", height: "11", rx: "2" },
    { tag: "path", d: "M7 11V7a5 5 0 0 1 9.9-1" }
  ],
  select: [{ tag: "path", d: "m4 4 7.07 17 2.51-7.39L21 11.07z" }],
  // Excalidraw's lasso: a dashed loop with a cursor at its tail.
  lasso: [
    {
      tag: "path",
      d: "M4.028 13.252c-.475-.65-.744-1.36-.744-2.11C3.284 7.75 7.19 5 12.009 5s8.725 2.75 8.725 6.143c0 3.392-3.906 6.142-8.725 6.142-.696 0-1.373-.057-2.022-.165"
    },
    { tag: "path", d: "M5.5 17.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" },
    { tag: "path", d: "M6.5 17c.5 1 1 2 1 3.5" }
  ],
  hand: [
    { tag: "path", d: "M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0" },
    { tag: "path", d: "M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2" },
    { tag: "path", d: "M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8" },
    {
      tag: "path",
      d: "M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"
    }
  ],
  rectangle: [{ tag: "rect", x: "3", y: "3", width: "18", height: "18", rx: "2" }],
  diamond: [
    {
      tag: "path",
      d: "M2.7 10.3a2.41 2.41 0 0 0 0 3.41l7.59 7.59a2.41 2.41 0 0 0 3.41 0l7.59-7.59a2.41 2.41 0 0 0 0-3.41L13.7 2.71a2.41 2.41 0 0 0-3.41 0z"
    }
  ],
  ellipse: [{ tag: "circle", cx: "12", cy: "12", r: "10" }],
  arrow: [
    { tag: "path", d: "M5 12h14" },
    { tag: "path", d: "m12 5 7 7-7 7" }
  ],
  line: [{ tag: "path", d: "M5 12h14" }],
  freedraw: [
    {
      tag: "path",
      d: "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"
    },
    { tag: "path", d: "m15 5 4 4" }
  ],
  text: [
    { tag: "path", d: "M4 7V4h16v3" },
    { tag: "path", d: "M9 20h6" },
    { tag: "path", d: "M12 4v16" }
  ],
  sticky: [
    { tag: "path", d: "M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z" },
    { tag: "path", d: "M15 3v6h6" }
  ],
  eraser: [
    {
      tag: "path",
      d: "m7 21-4.3-4.3c-1-1-1-2.5 0-3.5l9.6-9.6c1-1 2.5-1 3.5 0l5.6 5.6c1 1 1 2.5 0 3.5L13 21"
    },
    { tag: "path", d: "M22 21H7" },
    { tag: "path", d: "m5 11 9 9" }
  ],
  // Excalidraw's `laserPointerToolIcon`, scaled from their 20-unit grid to our 24 (x1.2)
  // and left unrotated — theirs carries a `rotate(90)` on a wrapping <g>, which our icon
  // nodes have no way to express. A pointer body with the beam breaking up at its tip.
  laser: [
    {
      tag: "path",
      d: "m11.57 16.43 9.33-9.33a2.83 2.83 0 0 0-4-4l-9.33 9.33L9.6 14.4l1.97 2.03Z"
    },
    { tag: "path", d: "m15.9 4.1 4 4" },
    { tag: "path", d: "M12 12l2.4-2.4" },
    { tag: "path", d: "M6 18l3.6-3.6" },
    { tag: "path", d: "M2.59 21.47l1.2-1.2" },
    { tag: "path", d: "M6.54 22.84l-.17-1.69" },
    { tag: "path", d: "M2.85 14.26l1.04 1.34" },
    { tag: "path", d: "M10.03 20.73l-1.44-.91" },
    { tag: "path", d: "M1.14 17.58l1.69.16" }
  ],
  // Excalidraw's `frameToolIcon`: two horizontal rules crossing two vertical ones, the
  // crop marks a frame is. Deliberately not a plain rectangle — that is the shape tool.
  frame: [
    { tag: "path", d: "M4 7h16" },
    { tag: "path", d: "M4 17h16" },
    { tag: "path", d: "M7 4v16" },
    { tag: "path", d: "M17 4v16" }
  ],
  // A framed picture: a mountain and a sun inside a box, which is the near-universal
  // shape for "an image goes here".
  image: [
    { tag: "rect", x: "3", y: "3", width: "18", height: "18", rx: "2" },
    { tag: "circle", cx: "8.5", cy: "8.5", r: "1.5" },
    { tag: "path", d: "m21 15-4.5-4.5L9 18" }
  ],
  // A globe: a circle with a meridian and two parallels, which reads as "the web"
  // rather than as any particular site.
  embed: [
    { tag: "circle", cx: "12", cy: "12", r: "9" },
    { tag: "path", d: "M3 12h18" },
    { tag: "path", d: "M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18" }
  ],
  // A wobbly stroke becoming a clean square: the tool's whole promise in one picture.
  autoshape: [
    { tag: "path", d: "M3 17c2-3 1-6 3-7s3 2 5 1 2-4 4-4" },
    { tag: "rect", x: "13", y: "13", width: "8", height: "8", rx: "1" }
  ],
  // A tipped bucket with a drop coming off it: the tool pours paint into a region.
  bucketfill: [
    { tag: "path", d: "M6 3l10 10-7 7a2 2 0 0 1-3 0l-4-4a2 2 0 0 1 0-3z" },
    { tag: "path", d: "M20 15s2 2.5 2 4a2 2 0 1 1-4 0c0-1.5 2-4 2-4z" }
  ],
  // Three dots: the standard "there is more behind this".
  more: [
    { tag: "circle", cx: "5", cy: "12", r: "1.5" },
    { tag: "circle", cx: "12", cy: "12", r: "1.5" },
    { tag: "circle", cx: "19", cy: "12", r: "1.5" }
  ],
  undo: [
    { tag: "path", d: "M3 7v6h6" },
    { tag: "path", d: "M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" }
  ],
  redo: [
    { tag: "path", d: "M21 7v6h-6" },
    { tag: "path", d: "M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" }
  ],
  // Two sheets, one behind the other: the phone strip's duplicate.
  copy: [
    { tag: "rect", x: "9", y: "9", width: "12", height: "12", rx: "2" },
    { tag: "path", d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" }
  ],
  // A bin with its lid: the phone strip's delete.
  trash: [
    { tag: "path", d: "M3 6h18" },
    { tag: "path", d: "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" },
    { tag: "path", d: "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" },
    { tag: "path", d: "M10 11v6M14 11v6" }
  ],
  // A half-filled circle: the phone strip's opacity.
  opacity: [
    { tag: "circle", cx: "12", cy: "12", r: "9" },
    { tag: "path", d: "M12 3a9 9 0 0 1 0 18z" }
  ],
  sendToBack: [
    { tag: "rect", x: "8", y: "8", width: "12", height: "12", rx: "2" },
    { tag: "path", d: "M4 16V6a2 2 0 0 1 2-2h10" }
  ],
  backward: [
    { tag: "path", d: "m7 13-5 5 5 5" },
    { tag: "path", d: "M22 18H2" },
    { tag: "path", d: "m7 3-5 5 5 5" },
    { tag: "path", d: "M22 8H2" }
  ],
  forward: [
    { tag: "path", d: "m17 11 5-5-5-5" },
    { tag: "path", d: "M2 6h20" },
    { tag: "path", d: "m17 21 5-5-5-5" },
    { tag: "path", d: "M2 16h20" }
  ],
  bringToFront: [
    { tag: "rect", x: "4", y: "4", width: "12", height: "12", rx: "2" },
    { tag: "path", d: "M16 8h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-2" }
  ],
  // Two overlapping rectangles inside a dashed boundary: the selection becomes one
  // thing.
  group: [
    { tag: "rect", x: "3", y: "3", width: "7", height: "7", rx: "1" },
    { tag: "rect", x: "11", y: "11", width: "10", height: "10", rx: "1" },
    { tag: "path", d: "M3 13v6a2 2 0 0 0 2 2h4" }
  ],
  // The same pair with the boundary broken: they go back to being separate.
  ungroup: [
    { tag: "rect", x: "3", y: "3", width: "7", height: "7", rx: "1" },
    { tag: "rect", x: "14", y: "14", width: "7", height: "7", rx: "1" },
    { tag: "path", d: "M12 3h2M12 21h-2M3 12v2M21 12v-2" }
  ],
  // An axis with a shape mirrored across it.
  flipHorizontal: [
    { tag: "line", x1: "12", y1: "3", x2: "12", y2: "21" },
    { tag: "path", d: "M8 7 3 12l5 5z" },
    { tag: "path", d: "M16 7l5 5-5 5z" }
  ],
  flipVertical: [
    { tag: "line", x1: "3", y1: "12", x2: "21", y2: "12" },
    { tag: "path", d: "M7 8 12 3l5 5z" },
    { tag: "path", d: "M7 16l5 5 5-5z" }
  ],
  alignLeft: [
    { tag: "line", x1: "4", y1: "4", x2: "4", y2: "20" },
    { tag: "rect", x: "8", y: "6", width: "12", height: "4", rx: "1" },
    { tag: "rect", x: "8", y: "14", width: "8", height: "4", rx: "1" }
  ],
  alignCenterX: [
    { tag: "line", x1: "12", y1: "4", x2: "12", y2: "20" },
    { tag: "rect", x: "4", y: "6", width: "16", height: "4", rx: "1" },
    { tag: "rect", x: "6", y: "14", width: "12", height: "4", rx: "1" }
  ],
  alignRight: [
    { tag: "line", x1: "20", y1: "4", x2: "20", y2: "20" },
    { tag: "rect", x: "4", y: "6", width: "12", height: "4", rx: "1" },
    { tag: "rect", x: "8", y: "14", width: "8", height: "4", rx: "1" }
  ],
  alignTop: [
    { tag: "line", x1: "4", y1: "4", x2: "20", y2: "4" },
    { tag: "rect", x: "6", y: "8", width: "4", height: "12", rx: "1" },
    { tag: "rect", x: "14", y: "8", width: "4", height: "8", rx: "1" }
  ],
  alignCenterY: [
    { tag: "line", x1: "4", y1: "12", x2: "20", y2: "12" },
    { tag: "rect", x: "6", y: "4", width: "4", height: "16", rx: "1" },
    { tag: "rect", x: "14", y: "6", width: "4", height: "12", rx: "1" }
  ],
  alignBottom: [
    { tag: "line", x1: "4", y1: "20", x2: "20", y2: "20" },
    { tag: "rect", x: "6", y: "4", width: "4", height: "12", rx: "1" },
    { tag: "rect", x: "14", y: "8", width: "4", height: "8", rx: "1" }
  ],
  // Four ragged lines, the way every word processor draws these. The short lines are the
  // ones that carry the meaning, so they sit on the edge the alignment names.
  textAlignLeft: [
    { tag: "line", x1: "4", y1: "6", x2: "20", y2: "6" },
    { tag: "line", x1: "4", y1: "11", x2: "13", y2: "11" },
    { tag: "line", x1: "4", y1: "16", x2: "20", y2: "16" },
    { tag: "line", x1: "4", y1: "21", x2: "13", y2: "21" }
  ],
  textAlignCenter: [
    { tag: "line", x1: "4", y1: "6", x2: "20", y2: "6" },
    { tag: "line", x1: "8", y1: "11", x2: "16", y2: "11" },
    { tag: "line", x1: "4", y1: "16", x2: "20", y2: "16" },
    { tag: "line", x1: "8", y1: "21", x2: "16", y2: "21" }
  ],
  textAlignRight: [
    { tag: "line", x1: "4", y1: "6", x2: "20", y2: "6" },
    { tag: "line", x1: "11", y1: "11", x2: "20", y2: "11" },
    { tag: "line", x1: "4", y1: "16", x2: "20", y2: "16" },
    { tag: "line", x1: "11", y1: "21", x2: "20", y2: "21" }
  ],
  // A box with the lines gathered against one edge of it: the box is the shape holding
  // the label, which is what vertical alignment is about.
  textAlignTop: [
    { tag: "rect", x: "3", y: "3", width: "18", height: "18", rx: "2" },
    { tag: "line", x1: "7", y1: "7", x2: "17", y2: "7" },
    { tag: "line", x1: "7", y1: "11", x2: "13", y2: "11" }
  ],
  textAlignMiddle: [
    { tag: "rect", x: "3", y: "3", width: "18", height: "18", rx: "2" },
    { tag: "line", x1: "7", y1: "10", x2: "17", y2: "10" },
    { tag: "line", x1: "7", y1: "14", x2: "13", y2: "14" }
  ],
  textAlignBottom: [
    { tag: "rect", x: "3", y: "3", width: "18", height: "18", rx: "2" },
    { tag: "line", x1: "7", y1: "13", x2: "17", y2: "13" },
    { tag: "line", x1: "7", y1: "17", x2: "13", y2: "17" }
  ],
  distributeX: [
    { tag: "rect", x: "3", y: "8", width: "4", height: "8", rx: "1" },
    { tag: "rect", x: "10", y: "6", width: "4", height: "12", rx: "1" },
    { tag: "rect", x: "17", y: "8", width: "4", height: "8", rx: "1" }
  ],
  distributeY: [
    { tag: "rect", x: "8", y: "3", width: "8", height: "4", rx: "1" },
    { tag: "rect", x: "6", y: "10", width: "12", height: "4", rx: "1" },
    { tag: "rect", x: "8", y: "17", width: "8", height: "4", rx: "1" }
  ],
  zoomIn: [
    { tag: "circle", cx: "11", cy: "11", r: "8" },
    { tag: "line", x1: "21", y1: "21", x2: "16.65", y2: "16.65" },
    { tag: "line", x1: "11", y1: "8", x2: "11", y2: "14" },
    { tag: "line", x1: "8", y1: "11", x2: "14", y2: "11" }
  ],
  zoomOut: [
    { tag: "circle", cx: "11", cy: "11", r: "8" },
    { tag: "line", x1: "21", y1: "21", x2: "16.65", y2: "16.65" },
    { tag: "line", x1: "8", y1: "11", x2: "14", y2: "11" }
  ],
  fit: [
    {
      tag: "path",
      d: "M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"
    }
  ],
  focus: [
    { tag: "circle", cx: "12", cy: "12", r: "3" },
    { tag: "path", d: "M3 7V5a2 2 0 0 1 2-2h2" },
    { tag: "path", d: "M17 3h2a2 2 0 0 1 2 2v2" },
    { tag: "path", d: "M21 17v2a2 2 0 0 1-2 2h-2" },
    { tag: "path", d: "M7 21H5a2 2 0 0 1-2-2v-2" }
  ],
  // A pipette, for picking a colour off the screen.
  eyeDropper: [
    { tag: "path", d: "m2 22 1-1h3l9-9" },
    { tag: "path", d: "M3 21v-3l9-9" },
    {
      tag: "path",
      d: "m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"
    }
  ],
  // The font picker's family icons and the arrow-type row's, the oracle's own paths
  // (`packages/excalidraw/components/icons.tsx@1118751f`): FontFamilyNormalIcon,
  // FontFamilyHeadingIcon, FontFamilyCodeIcon, sharpArrowIcon, roundArrowIcon — the
  // normal one scaled from its 20-unit box to this 24.
  fontNormal: [
    { tag: "path", d: "M7 20V8a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v12" },
    { tag: "path", d: "M7 13h10" }
  ],
  fontHeading: [
    { tag: "path", d: "M7 12h10" },
    { tag: "path", d: "M7 5v14" },
    { tag: "path", d: "M17 5v14" },
    { tag: "path", d: "M15 19h4" },
    { tag: "path", d: "M15 5h4" },
    { tag: "path", d: "M5 19h4" },
    { tag: "path", d: "M5 5h4" }
  ],
  fontCode: [
    { tag: "path", d: "M7 8l-4 4l4 4" },
    { tag: "path", d: "M17 8l4 4l-4 4" },
    { tag: "path", d: "M14 4l-4 16" }
  ],
  arrowSharp: [
    { tag: "path", d: "M6 18l12 -12" },
    { tag: "path", d: "M18 10v-4h-4" }
  ],
  arrowRound: [
    { tag: "path", d: "M16,12L20,9L16,6" },
    { tag: "path", d: "M6 20c0 -6.075 4.925 -11 11 -11h3" }
  ],
  // `elbowArrowIcon` (`icons.tsx@1118751f:2411-2418`).
  arrowElbow: [
    { tag: "path", d: "M4,19L10,19C11.097,19 12,18.097 12,17L12,9C12,7.903 12.903,7 14,7L21,7" },
    { tag: "path", d: "M18 4l3 3l-3 3" }
  ],
  // A closed line, filled: the shape the polygon toggle turns a selected line into.
  polygonClosed: [{ tag: "path", d: "M12 2 2 9.5 5.5 21h13L22 9.5Z" }],
  // Three sliders, the way every settings panel says "the properties": the oracle's
  // `adjustmentsIcon`, which its compact panel hangs the shape properties off
  // (`Actions.tsx@1118751f:280`).
  adjustments: [
    { tag: "line", x1: "4", y1: "7", x2: "20", y2: "7" },
    { tag: "circle", cx: "9", cy: "7", r: "2.5" },
    { tag: "line", x1: "4", y1: "12", x2: "20", y2: "12" },
    { tag: "circle", cx: "15", cy: "12", r: "2.5" },
    { tag: "line", x1: "4", y1: "17", x2: "20", y2: "17" },
    { tag: "circle", cx: "11", cy: "17", r: "2.5" }
  ],
  // A big letter and a small one: the oracle's `TextSizeIcon`, which its compact panel
  // hangs the text properties off (`Actions.tsx@1118751f:467`).
  textSize: [
    { tag: "path", d: "M4 18 9 6l5 12" },
    { tag: "line", x1: "5.8", y1: "14", x2: "12.2", y2: "14" },
    { tag: "path", d: "M15 18 17.5 11l2.5 7" },
    { tag: "line", x1: "16", y1: "15.5", x2: "19", y2: "15.5" }
  ],
  // The Shapes tool's own badge: a hexagon, the figure default (`FigureParams::default`).
  figure: [{ tag: "path", d: "M12 2 20 7 20 17 12 22 4 17 4 7Z" }],
  figurePolygon: [{ tag: "path", d: "M12 2 20 7 20 17 12 22 4 17 4 7Z" }],
  figureStar: [
    {
      tag: "path",
      d: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2Z"
    }
  ],
  figureParallelogram: [{ tag: "path", d: "M7 4H21L17 20H3Z" }],
  figureTrapezoid: [{ tag: "path", d: "M8 4H16L22 20H2Z" }],
  // The oracle's own "database" glyph: a body with a rim, so a cylinder reads as one
  // even at toolbar size.
  figureCylinder: [
    { tag: "path", d: "M3 6c0 1.66 4.03 3 9 3s9-1.34 9-3-4.03-3-9-3-9 1.34-9 3Z" },
    { tag: "path", d: "M3 6v12c0 1.66 4.03 3 9 3s9-1.34 9-3V6" }
  ],
  // A rectangle with a wavy foot, echoing the kind's own wavy-bottom silhouette.
  figureDocument: [{ tag: "path", d: "M4 3H20V16L18 18L16 16L14 18L12 16L10 18L8 16L6 18L4 16Z" }]
};
var I4 = /* @__PURE__ */ Sn("<path></path>"), M4 = /* @__PURE__ */ Sn("<rect></rect>"), O4 = /* @__PURE__ */ Sn("<circle></circle>"), z4 = /* @__PURE__ */ Sn("<line></line>"), L4 = /* @__PURE__ */ Sn('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"></svg>');
function st(t, e) {
  Ve(e, !0);
  let n = he(e, "size", 3, 18);
  const r = /* @__PURE__ */ Y(() => P4[e.name]);
  var o = L4();
  De(o, 21, () => s(r), Lo, (i, a) => {
    var l = un(), c = Fe(l);
    {
      var u = (g) => {
        var v = I4();
        V(() => R(v, "d", s(a).d)), A(g, v);
      }, f = (g) => {
        var v = M4();
        V(() => {
          R(v, "x", s(a).x), R(v, "y", s(a).y), R(v, "width", s(a).width), R(v, "height", s(a).height), R(v, "rx", s(a).rx);
        }), A(g, v);
      }, d = (g) => {
        var v = O4();
        V(() => {
          R(v, "cx", s(a).cx), R(v, "cy", s(a).cy), R(v, "r", s(a).r);
        }), A(g, v);
      }, h = (g) => {
        var v = z4();
        V(() => {
          R(v, "x1", s(a).x1), R(v, "y1", s(a).y1), R(v, "x2", s(a).x2), R(v, "y2", s(a).y2);
        }), A(g, v);
      };
      j(c, (g) => {
        s(a).tag === "path" ? g(u) : s(a).tag === "rect" ? g(f, 1) : s(a).tag === "circle" ? g(d, 2) : g(h, -1);
      });
    }
    A(i, l);
  }), V(() => {
    R(o, "width", n()), R(o, "height", n());
  }), A(t, o), Ge();
}
function R4(t, e) {
  return t.key === "Escape" ? e.open ? "close" : null : t.key !== "Tab" || t.ctrlKey || t.metaKey || t.altKey || !e.onBoard || !e.switchable ? null : e.open ? t.shiftKey ? "back" : "forward" : "open";
}
const F4 = ["rectangle", "diamond", "ellipse"], Dc = [
  "line",
  "sharpArrow",
  "curvedArrow",
  "elbowArrow"
];
function D4(t) {
  return t ? t === "line" || Dc.includes(t) ? Dc : F4 : [];
}
const N4 = {
  line: "Line",
  sharpArrow: "Sharp arrow",
  curvedArrow: "Curved arrow",
  elbowArrow: "Elbow arrow"
}, B4 = {
  line: "line",
  sharpArrow: "arrowSharp",
  curvedArrow: "arrowRound",
  elbowArrow: "arrowElbow"
};
function j4(t) {
  return Pm(t) ? N4[t] : H4(t);
}
function U4(t) {
  return Pm(t) ? B4[t] : t;
}
function Am(t) {
  return Dc.includes(t);
}
const Pm = (t) => Am(t), H4 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
function W4(t, e) {
  const { x: n, y: r } = Po(e, t.x, t.y + t.height);
  return { x: n - 8, y: r + 18 * e.scale };
}
var Z4 = /* @__PURE__ */ L('<button type="button" class="svelte-1i6wobf"><!></button>'), K4 = /* @__PURE__ */ L('<div role="toolbar"></div>');
function Vh(t, e) {
  Ve(e, !0);
  let n = he(e, "below", 3, !1), r = he(e, "keyHints", 3, !1);
  const o = ["1", "2", "3", "4"], i = /* @__PURE__ */ Y(() => (e.types ?? ["rectangle", "diamond", "ellipse"]).map((u, f) => ({
    shape: u,
    name: j4(u),
    icon: U4(u),
    key: o[f]
  })));
  var a = K4();
  let l, c;
  De(a, 21, () => s(i), ({ shape: u, name: f, icon: d, key: h }) => u, (u, f) => {
    let d = () => s(f).shape, h = () => s(f).name, g = () => s(f).icon, v = () => s(f).key;
    var w = Z4(), b = I(w);
    st(b, {
      get name() {
        return g();
      },
      size: 16
    }), V(() => {
      R(w, "aria-label", r() ? `${h()} (${v()})` : h()), R(w, "aria-pressed", e.current === void 0 ? void 0 : e.current === d());
    }), O("mousedown", w, (k) => k.preventDefault()), O("click", w, () => e.onChoose(d())), A(u, w);
  }), V(() => {
    l = xe(a, 1, "draw-panel strip svelte-1i6wobf", null, l, { below: n() }), R(a, "aria-label", e.label), c = it(a, "", c, { left: `${e.x ?? ""}px`, top: `${e.y ?? ""}px` });
  }), A(t, a), Ge();
}
$e(["mousedown", "click"]);
const Im = "drawnosaurus:theme", Nc = "drawnosaurus:canvasBackground";
function J4(t) {
  try {
    const e = t?.getItem(Im);
    return e === "dark" || e === "system" ? e : "light";
  } catch {
    return "light";
  }
}
function V4(t, e) {
  try {
    t?.setItem(Im, e);
  } catch {
  }
}
function Gh(t, e) {
  return t === "system" ? e ? "dark" : "light" : t;
}
function G4(t) {
  try {
    return t?.getItem(Nc) ?? null;
  } catch {
    return null;
  }
}
function q4(t, e) {
  try {
    e === null ? t?.removeItem(Nc) : t?.setItem(Nc, e);
  } catch {
  }
}
const Mm = "drawnosaurus:grid", Eo = { ...fm };
function Y4(t) {
  try {
    const e = t?.getItem(Mm);
    if (!e) return Eo;
    const n = JSON.parse(e);
    if (typeof n != "object" || n === null) return Eo;
    const r = n;
    return {
      enabled: r.enabled === !0,
      size: typeof r.size == "number" && r.size >= 1 ? r.size : Eo.size,
      step: typeof r.step == "number" && r.step >= 1 ? Math.round(r.step) : Eo.step,
      snap: r.snap !== !1
    };
  } catch {
    return Eo;
  }
}
function X4(t, e) {
  try {
    t?.setItem(Mm, JSON.stringify(e));
  } catch {
  }
}
const Om = "drawnosaurus:objects-snap";
function Q4(t) {
  try {
    return t?.getItem(Om) === "true";
  } catch {
    return !1;
  }
}
function $4(t, e) {
  try {
    t?.setItem(Om, String(e));
  } catch {
  }
}
function ex(t) {
  const e = !t.objectsSnap;
  return { objectsSnap: e, grid: e ? { ...t.grid, enabled: !1 } : t.grid };
}
function tx(t, e) {
  const n = { ...t.grid, ...e };
  return { objectsSnap: n.enabled && !t.grid.enabled ? !1 : t.objectsSnap, grid: n };
}
const zm = "drawnosaurus:dynamic-size";
function nx(t) {
  try {
    return t?.getItem(zm) !== "false";
  } catch {
    return !0;
  }
}
function rx(t, e) {
  try {
    t?.setItem(zm, String(e));
  } catch {
  }
}
function Lm(t, e = Ia, n = null) {
  const r = (o, i) => t.getPropertyValue(o).trim() || i;
  return {
    theme: {
      background: n ?? r("--surface", e.background),
      grid: r("--line", e.grid),
      accent: r("--accent", e.accent),
      // Not host tokens: the binding highlight and its midpoint dot are Excalidraw's own
      // constants, and matching them is the point. They come from the fallback theme
      // rather than from the page's palette.
      bindingHighlight: e.bindingHighlight,
      bindingMidpoint: e.bindingMidpoint
    },
    ink: r("--ink", "#1e1e1e")
  };
}
const la = { light: "#1e1e1e", dark: "#f8f9fa" };
function ox(t, e, n) {
  const r = t === "dark" ? y9 : Ia;
  return n === void 0 ? {
    theme: { ...r, background: e ?? r.background },
    ink: la[t]
  } : {
    theme: Lm(n, r, e).theme,
    ink: n.getPropertyValue("--ink").trim() || la[t]
  };
}
const ix = { autoResize: !1, unbind: !1, bind: !1, wrap: !1 };
function sx(t) {
  return {
    // One element and a free text among it: that text is the element.
    autoResize: t.count === 1 && t.hasFreeText && t.autoResize === !1,
    unbind: t.canUnbindText,
    bind: t.canBindText,
    wrap: t.hasFreeText
  };
}
const qu = [
  "none",
  "arrow",
  "triangle",
  "triangle_outline",
  "circle",
  "circle_outline",
  "diamond",
  "diamond_outline",
  "bar",
  "cardinality_one",
  "cardinality_many",
  "cardinality_one_or_many",
  "cardinality_exactly_one",
  "cardinality_zero_or_one",
  "cardinality_zero_or_many"
], Yu = {
  none: "—",
  arrow: "▸",
  triangle: "▶",
  triangle_outline: "▷",
  circle: "●",
  circle_outline: "○",
  diamond: "◆",
  diamond_outline: "◇",
  bar: "|",
  // Crow's-foot notation: a single tick for "one", a fork for "many", combined or doubled
  // for the compound markers.
  cardinality_one: "⊣",
  cardinality_many: "⋔",
  cardinality_one_or_many: "⊣⋔",
  cardinality_exactly_one: "‖",
  cardinality_zero_or_one: "○⊣",
  cardinality_zero_or_many: "○⋔"
}, Vo = {
  none: "None",
  arrow: "Arrow",
  triangle: "Triangle",
  triangle_outline: "Triangle (outline)",
  circle: "Circle",
  circle_outline: "Circle (outline)",
  diamond: "Diamond",
  diamond_outline: "Diamond (outline)",
  bar: "Bar",
  cardinality_one: "Cardinality (one)",
  cardinality_many: "Cardinality (many)",
  cardinality_one_or_many: "Cardinality (one or many)",
  cardinality_exactly_one: "Cardinality (exactly one)",
  cardinality_zero_or_one: "Cardinality (zero or one)",
  cardinality_zero_or_many: "Cardinality (zero or many)"
};
function ax(t, e, n, r, o = 4) {
  return {
    left: Math.max(o, Math.min(t, r.width - n.width - o)),
    top: Math.max(o, Math.min(e, r.height - n.height - o))
  };
}
const lx = "Vectorize image…";
function Rm(t) {
  return t?.vectorizeId ? { label: lx, elementId: t.vectorizeId } : null;
}
function qh(t, e, n, r) {
  if (t.length === 0) return null;
  const o = t.find((a) => b9(a) && !a.locked), i = t.length === 1 && !e ? t[0] : void 0;
  return {
    linear: o ? {
      start: o.startArrowhead ?? "none",
      end: o.endArrowhead ?? (o.type === "arrow" ? "arrow" : "none")
    } : null,
    locked: e,
    multi: t.length > 1,
    grouped: n,
    embedId: i?.type === "embed" ? i.id : null,
    vectorizeId: i?.type === "image" ? i.id : null,
    text: r ? sx(r) : ix
  };
}
function Oi(t) {
  return t.shift ? `⇧${t.hotkey}` : t.hotkey;
}
const Fm = [
  { tool: "select", label: "Select", hotkey: "1", icon: "select" },
  { tool: "hand", label: "Pan", hotkey: "H", icon: "hand" },
  { tool: "rectangle", label: "Rectangle", hotkey: "2", icon: "rectangle" },
  { tool: "diamond", label: "Diamond", hotkey: "3", icon: "diamond" },
  { tool: "ellipse", label: "Ellipse", hotkey: "4", icon: "ellipse" },
  { tool: "arrow", label: "Arrow", hotkey: "5", icon: "arrow" },
  { tool: "line", label: "Line", hotkey: "6", icon: "line" },
  { tool: "freedraw", label: "Draw", hotkey: "7", icon: "freedraw" },
  { tool: "text", label: "Text", hotkey: "8", icon: "text" },
  { tool: "eraser", label: "Eraser", hotkey: "0", icon: "eraser" }
], Oa = [
  { tool: "image", label: "Insert image", hotkey: "9", icon: "image" },
  { tool: "frame", label: "Frame", hotkey: "F", icon: "frame" },
  { tool: "embed", label: "Embed web page", hotkey: "W", icon: "embed" },
  // Shift+X, Excalidraw's own: autoshape is the shifted freedraw key. It used to print
  // `G`, an invention from when the engine's keymap could not express a modifier.
  { tool: "autoshape", label: "Draw to shape", hotkey: "X", shift: !0, icon: "autoshape" },
  { tool: "bucketfill", label: "Bucket fill", hotkey: "B", icon: "bucketfill" },
  { tool: "laser", label: "Laser pointer", hotkey: "K", icon: "laser" },
  { tool: "lasso", label: "Lasso", hotkey: "S", icon: "lasso" },
  // A letter and no digit, as Excalidraw has it (`Tools.tsx@1118751f:121-124`).
  { tool: "stickynote", label: "Sticky note", hotkey: "N", icon: "sticky" },
  // Not the oracle's: a polygon/star/parallelogram/trapezoid/cylinder/document, picked
  // in the inspector's "Figure kind" row (`inspector.ts`'s `FIGURE_KIND_OPTIONS`).
  { tool: "figure", label: "Shapes", hotkey: "U", icon: "figure" }
], ca = [...Fm, ...Oa];
function cx(t) {
  return Oa.some((e) => e.tool === t);
}
function Mr(t) {
  return ca.find((e) => e.tool === t);
}
const ii = typeof navigator < "u" && /Mac|iPod|iPhone|iPad/.test(navigator.platform), ux = { CtrlOrCmd: "⌘", Alt: "⌥", Shift: "⇧" };
function qt(t, e = ii) {
  const n = t.split("+");
  return e ? n.map((r) => ux[r] ?? r).join("") : n.map((r) => r === "CtrlOrCmd" ? "Ctrl" : r).join("+");
}
function On(t, e = ii) {
  const n = t === "front" || t === "forward" ? "]" : "[";
  return qt(t === "forward" || t === "backward" ? `CtrlOrCmd+${n}` : `CtrlOrCmd+${e ? "Alt" : "Shift"}+${n}`, e);
}
function Yh(t) {
  const e = t;
  return !!e && (e.isContentEditable === !0 || /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName ?? ""));
}
const Dm = '[role="dialog"]', dx = `${Dm}, [role="menu"]`;
function Nm(t, e) {
  return t?.closest?.(e) != null;
}
function fx(t) {
  return Nm(t, dx);
}
function hx(t) {
  return Nm(t, Dm);
}
function px(t) {
  return !(t.ctrlKey || t.metaKey) || !t.shiftKey ? null : t.key === ">" || t.key === "." ? "fontSizeUp" : t.key === "<" || t.key === "," ? "fontSizeDown" : null;
}
function gx(t, e) {
  const n = e.target ?? "board";
  if (n === "field" || n === "overlay") return null;
  const r = px(t);
  if (n === "textEditor" || r) return r;
  const o = t.ctrlKey || t.metaKey;
  return o && t.altKey && t.code === "KeyC" ? "copyStyles" : o && t.altKey && t.code === "KeyV" ? "pasteStyles" : o || t.altKey || e.tool === "select" && e.selected === 0 ? null : t.shiftKey ? t.key.toLowerCase() === "f" && e.fontRow ? "fontPicker" : null : t.key === "s" && e.selected > 0 && e.strokeRow ? "strokePicker" : t.key === "g" && e.backgroundRow ? "backgroundPicker" : null;
}
function vx(t, e, n = "board") {
  if (n === "field" || n === "textEditor") return null;
  const r = t.ctrlKey || t.metaKey;
  return !r && t.altKey && t.code === "KeyZ" && !e ? "zen" : !r && t.altKey && t.code === "KeyS" ? "snap" : !r && t.altKey && t.shiftKey && t.code === "KeyC" ? "copyAsPng" : r && t.code === "Quote" ? "grid" : r && t.altKey && t.code === "KeyP" && !e ? "present" : r && (t.key === "/" || t.shiftKey && t.key.toLowerCase() === "p") ? "palette" : null;
}
function Xh(t) {
  const e = Mr(t);
  if (!e) throw new Error(`shortcutRegistry: no ToolDef for "${t}"`);
  return e.shift ? `Shift+${e.hotkey}` : e.hotkey;
}
const mx = [
  { tool: "select", label: "Selection", letter: "V" },
  { tool: "hand", label: "Hand (panning tool)" },
  { tool: "rectangle", label: "Rectangle", letter: "R" },
  { tool: "diamond", label: "Diamond", letter: "D" },
  { tool: "ellipse", label: "Ellipse", letter: "O" },
  { tool: "arrow", label: "Arrow", letter: "A" },
  { tool: "line", label: "Line", letter: "L" },
  { tool: "freedraw", label: "Draw", letter: "P" },
  { tool: "text", label: "Text", letter: "T" },
  // The oracle grew a sticky note tool of its own (`toolBar.stickynote`, also N) — no
  // longer ours alone, so it sits here rather than in an "ours" section.
  { tool: "stickynote", label: "Sticky note" },
  { tool: "eraser", label: "Eraser", letter: "E" },
  { tool: "image", label: "Insert image" },
  { tool: "frame", label: "Frame tool" },
  { tool: "bucketfill", label: "Bucket fill" },
  { tool: "laser", label: "Laser pointer" }
], za = [
  // --- Tools (HelpDialog.tsx's "Tools" island) ---------------------------------------
  ...mx.map(({ tool: t, label: e, letter: n }) => ({
    id: `tool.${t}`,
    section: "Tools",
    label: e,
    chords: n ? [Xh(t), n] : [Xh(t)]
  })),
  {
    id: "tool.lockActive",
    section: "Tools",
    label: "Keep selected tool active after drawing",
    chords: ["Q"]
  },
  { id: "tool.editText", section: "Tools", label: "Edit text / add label", chords: ["Enter"] },
  // `toolBar.convertElementType` (`HelpDialog.tsx@1118751f`), the oracle's own label for
  // Tab's shape switch (`shapeSwitch.ts`) — owned by `switchKey`, not the engine.
  {
    id: "tool.shapeSwitch",
    section: "Tools",
    label: "Toggle shape type",
    chords: ["Tab", "Shift+Tab"]
  },
  // --- View (HelpDialog.tsx's "View" island) ------------------------------------------
  { id: "view.zoomIn", section: "View", label: "Zoom in", chords: ["CtrlOrCmd+="] },
  { id: "view.zoomOut", section: "View", label: "Zoom out", chords: ["CtrlOrCmd+-"] },
  { id: "view.zoomReset", section: "View", label: "Reset zoom", chords: ["CtrlOrCmd+0"] },
  // The oracle's three fits (`actionCanvas.tsx@1118751f:290-410`), each its own action
  // with its own label — not "ours": `zoomToFitSelectionInViewport` (Shift+2) and
  // `zoomToFitSelection` (Shift+3, `Contain`, can zoom past 100%) are both the oracle's.
  {
    id: "view.zoomToFit",
    section: "View",
    label: "Zoom to fit all elements",
    chords: ["Shift+1"]
  },
  {
    id: "view.zoomToFitSelectionInViewport",
    section: "View",
    label: "Zoom to fit in viewport",
    chords: ["Shift+2"]
  },
  {
    id: "view.zoomToFitSelection",
    section: "View",
    label: "Zoom to selection",
    chords: ["Shift+3"]
  },
  {
    id: "view.movePageUpDown",
    section: "View",
    label: "Move page up/down",
    chords: ["PageUp", "PageDown"]
  },
  {
    id: "view.movePageLeftRight",
    section: "View",
    label: "Move page left/right",
    chords: ["Shift+PageUp", "Shift+PageDown"]
  },
  { id: "view.snap", section: "View", label: "Snap to objects", chords: ["Alt+S"] },
  { id: "view.grid", section: "View", label: "Toggle grid", chords: ["CtrlOrCmd+'"] },
  {
    id: "view.commandPalette",
    section: "View",
    label: "Command palette",
    chords: ["CtrlOrCmd+/", "CtrlOrCmd+Shift+P"]
  },
  // Zen mode, the oracle's own `keyTest` — `!CTRL_OR_CMD && altKey && code === Z`
  // (`actionToggleZenMode.tsx@1118751f:34-35`), and only that: Shift with Alt still
  // toggles, because the oracle never asks about it. Host-only, as `shortkey.md:384`
  // describes it — the flag hides chrome and leaves the canvas alone, so it needs nothing
  // from the engine, and `zen.ts` holds the inventory of what it hides.
  { id: "view.zenMode", section: "View", label: "Toggle zen mode", chords: ["Alt+Z"] },
  // --- Editor (HelpDialog.tsx's "Editor" island) --------------------------------------
  { id: "editor.delete", section: "Editor", label: "Delete", chords: ["Delete", "Backspace"] },
  { id: "editor.cut", section: "Editor", label: "Cut", chords: ["CtrlOrCmd+X"] },
  { id: "editor.copy", section: "Editor", label: "Copy", chords: ["CtrlOrCmd+C"] },
  { id: "editor.selectAll", section: "Editor", label: "Select all", chords: ["CtrlOrCmd+A"] },
  {
    id: "editor.copyStyles",
    section: "Editor",
    label: "Copy styles",
    chords: ["CtrlOrCmd+Alt+C"]
  },
  // "Copy to clipboard as PNG" (`locales/en.json@1118751f:17`) — the oracle's own chord,
  // `code === C && altKey && shiftKey` (`actionClipboard.tsx@1118751f:250`). **The raster
  // alone**: `actionCopyAsSvg` declares no `keyTest` at all (`:124-190` ends at
  // `keywords`), so copy-as-SVG is a context-menu entry and not a chord, and listing both
  // here would advertise a key the oracle does not have.
  {
    id: "editor.copyAsPng",
    section: "Editor",
    label: "Copy to clipboard as PNG",
    chords: ["Alt+Shift+C"]
  },
  {
    id: "editor.pasteStyles",
    section: "Editor",
    label: "Paste styles",
    chords: ["CtrlOrCmd+Alt+V"]
  },
  {
    id: "editor.sendToBack",
    section: "Editor",
    label: "Send to back",
    chords: ["CtrlOrCmd+Alt+[", "CtrlOrCmd+Shift+["]
  },
  {
    id: "editor.bringToFront",
    section: "Editor",
    label: "Bring to front",
    chords: ["CtrlOrCmd+Alt+]", "CtrlOrCmd+Shift+]"]
  },
  {
    id: "editor.sendBackward",
    section: "Editor",
    label: "Send backward",
    chords: ["CtrlOrCmd+["]
  },
  {
    id: "editor.bringForward",
    section: "Editor",
    label: "Bring forward",
    chords: ["CtrlOrCmd+]"]
  },
  // The oracle's four (`labels.alignTop/Bottom/Left/Right`, `actionAlign.tsx@1118751f`),
  // each its own action — `engine/src/host/keys.ts`'s `ALIGN_ARROWS` routes all four.
  {
    id: "editor.alignTop",
    section: "Editor",
    label: "Align top",
    chords: ["CtrlOrCmd+Shift+ArrowUp"]
  },
  {
    id: "editor.alignBottom",
    section: "Editor",
    label: "Align bottom",
    chords: ["CtrlOrCmd+Shift+ArrowDown"]
  },
  {
    id: "editor.alignLeft",
    section: "Editor",
    label: "Align left",
    chords: ["CtrlOrCmd+Shift+ArrowLeft"]
  },
  {
    id: "editor.alignRight",
    section: "Editor",
    label: "Align right",
    chords: ["CtrlOrCmd+Shift+ArrowRight"]
  },
  { id: "editor.duplicate", section: "Editor", label: "Duplicate", chords: ["CtrlOrCmd+D"] },
  {
    id: "editor.toggleLock",
    section: "Editor",
    label: "Lock/unlock selection",
    chords: ["CtrlOrCmd+Shift+L"]
  },
  { id: "editor.undo", section: "Editor", label: "Undo", chords: ["CtrlOrCmd+Z"] },
  {
    id: "editor.redo",
    section: "Editor",
    label: "Redo",
    chords: ["CtrlOrCmd+Shift+Z", "CtrlOrCmd+Y"]
  },
  { id: "editor.group", section: "Editor", label: "Group selection", chords: ["CtrlOrCmd+G"] },
  {
    id: "editor.ungroup",
    section: "Editor",
    label: "Ungroup selection",
    chords: ["CtrlOrCmd+Shift+G"]
  },
  // The oracle has no help-dialog entry for the arrow keys (`App.tsx@1118751f:5801-5810`),
  // so this label is ours — `nudge_step` (`engine/crates/draw-engine/src/engine/arrange.rs`)
  // moves the selection 1px, 5px with Shift, matching the oracle's own step exactly.
  {
    id: "editor.moveSelection",
    section: "Editor",
    label: "Move selection 1px, 5px with Shift",
    chords: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]
  },
  { id: "editor.flipHorizontal", section: "Editor", label: "Flip horizontal", chords: ["Shift+H"] },
  { id: "editor.flipVertical", section: "Editor", label: "Flip vertical", chords: ["Shift+V"] },
  {
    id: "editor.showStroke",
    section: "Editor",
    label: "Show stroke color picker",
    chords: ["S"]
  },
  {
    id: "editor.showBackground",
    section: "Editor",
    label: "Show background color picker",
    chords: ["G"]
  },
  { id: "editor.showFonts", section: "Editor", label: "Show font picker", chords: ["Shift+F"] },
  {
    id: "editor.decreaseFontSize",
    section: "Editor",
    label: "Decrease font size",
    chords: ["CtrlOrCmd+Shift+<"]
  },
  {
    id: "editor.increaseFontSize",
    section: "Editor",
    label: "Increase font size",
    chords: ["CtrlOrCmd+Shift+>"]
  },
  // --- Presentation (ours: the oracle has no presentation mode) ----------------------
  {
    id: "presentation.enter",
    section: "Presentation",
    label: "Present — the board's frames as slides",
    chords: ["CtrlOrCmd+Alt+P"]
  },
  {
    id: "presentation.next",
    section: "Presentation",
    label: "Next slide",
    chords: ["ArrowRight", "ArrowDown", "Space", "PageDown", "Enter"]
  },
  {
    id: "presentation.prev",
    section: "Presentation",
    label: "Previous slide",
    chords: ["ArrowLeft", "ArrowUp", "PageUp", "Backspace"]
  },
  {
    id: "presentation.firstLast",
    section: "Presentation",
    label: "First / last slide",
    chords: ["Home", "End"]
  },
  {
    id: "presentation.black",
    section: "Presentation",
    label: "Blank the screen black, and back",
    chords: ["B", "."]
  },
  {
    id: "presentation.white",
    section: "Presentation",
    label: "Blank the screen white, and back",
    chords: ["W", ","]
  },
  {
    id: "presentation.exit",
    section: "Presentation",
    label: "Exit presentation",
    chords: ["Escape"]
  },
  // --- Flowchart (create/navigate follow the oracle; the shape picker is ours) -------
  {
    id: "flowchart.create",
    section: "Flowchart",
    label: "Create a flowchart from a generic element",
    chords: [
      "CtrlOrCmd+ArrowUp",
      "CtrlOrCmd+ArrowDown",
      "CtrlOrCmd+ArrowLeft",
      "CtrlOrCmd+ArrowRight"
    ]
  },
  {
    id: "flowchart.navigate",
    section: "Flowchart",
    label: "Navigate a flowchart",
    chords: ["Alt+ArrowUp", "Alt+ArrowDown", "Alt+ArrowLeft", "Alt+ArrowRight"]
  },
  {
    id: "flowchart.shape",
    section: "Flowchart",
    label: "Rectangle / diamond / ellipse, while creating a flowchart node",
    chords: ["CtrlOrCmd+1", "CtrlOrCmd+2", "CtrlOrCmd+3"]
  }
];
function _x(t = za) {
  const e = [], n = /* @__PURE__ */ new Map();
  for (const r of t)
    n.has(r.section) || (n.set(r.section, []), e.push(r.section)), n.get(r.section).push(r);
  return e.map((r) => ({ section: r, entries: n.get(r) }));
}
function ct(t, e = ii) {
  const n = za.find((r) => r.id === t);
  if (!n) throw new Error(`shortcutRegistry: no entry "${t}"`);
  return n.chords.map((r) => qt(r, e)).join(" or ");
}
const yx = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Escape: "Esc"
};
function bx(t, e = ii) {
  const n = za.find((r) => r.id === t);
  if (!n) throw new Error(`shortcutRegistry: no entry "${t}"`);
  return n.chords.map(
    (r) => r.split("+").map((o) => {
      const i = qt(o, e);
      return yx[i] ?? i;
    })
  );
}
function wx(t, e) {
  const n = e.toLowerCase().split(/\s+/).filter(Boolean);
  if (n.length === 0) return !0;
  const r = [t.label, t.section, ...t.chords].join(" ").toLowerCase();
  return n.every((o) => r.includes(o));
}
const Ft = {
  transparent: "transparent",
  black: "#1e1e1e",
  white: "#ffffff",
  gray: ["#f8f9fa", "#e9ecef", "#ced4da", "#868e96", "#343a40"],
  red: ["#fff5f5", "#ffc9c9", "#ff8787", "#fa5252", "#e03131"],
  pink: ["#fff0f6", "#fcc2d7", "#f783ac", "#e64980", "#c2255c"],
  grape: ["#f8f0fc", "#eebefa", "#da77f2", "#be4bdb", "#9c36b5"],
  violet: ["#f3f0ff", "#d0bfff", "#9775fa", "#7950f2", "#6741d9"],
  blue: ["#e7f5ff", "#a5d8ff", "#4dabf7", "#228be6", "#1971c2"],
  cyan: ["#e3fafc", "#99e9f2", "#3bc9db", "#15aabf", "#0c8599"],
  teal: ["#e6fcf5", "#96f2d7", "#38d9a9", "#12b886", "#099268"],
  green: ["#ebfbee", "#b2f2bb", "#69db7c", "#40c057", "#2f9e44"],
  yellow: ["#fff9db", "#ffec99", "#ffd43b", "#fab005", "#f08c00"],
  orange: ["#fff4e6", "#ffd8a8", "#ffa94d", "#fd7e14", "#e8590c"],
  bronze: ["#f8f1ee", "#eaddd7", "#d2bab0", "#a18072", "#846358"]
}, Or = [
  ["transparent", Ft.transparent],
  ["white", Ft.white],
  ["gray", Ft.gray],
  ["black", Ft.black],
  ["bronze", Ft.bronze],
  ["cyan", Ft.cyan],
  ["blue", Ft.blue],
  ["violet", Ft.violet],
  ["grape", Ft.grape],
  ["pink", Ft.pink],
  ["green", Ft.green],
  ["teal", Ft.teal],
  ["yellow", Ft.yellow],
  ["orange", Ft.orange],
  ["red", Ft.red]
], Qh = {
  transparent: "Transparent",
  black: "Black",
  white: "White",
  red: "Red",
  pink: "Pink",
  grape: "Grape",
  violet: "Violet",
  gray: "Gray",
  blue: "Blue",
  cyan: "Cyan",
  teal: "Teal",
  green: "Green",
  yellow: "Yellow",
  orange: "Orange",
  bronze: "Bronze"
}, To = 5, kx = 5, Sx = 4, xx = 1, Zs = [
  "q",
  "w",
  "e",
  "r",
  "t",
  "a",
  "s",
  "d",
  "f",
  "g",
  "z",
  "x",
  "c",
  "v",
  "b"
];
function Ex(t) {
  return t === "background" ? xx : Sx;
}
function zi(t, e) {
  return typeof t == "string" ? t : t[e] ?? t[0] ?? "transparent";
}
const Gn = (t) => {
  const e = t.trim().toLowerCase();
  return e === "transparent" || e === "" ? !0 : e.length === 9 && e.startsWith("#") ? e.slice(7) === "00" : e.length === 5 && e.startsWith("#") ? e.slice(4) === "0" : !1;
};
function La(t) {
  if (!t) return null;
  for (const [e, [n, r]] of Or.entries())
    if (typeof r == "string") {
      if (r === t) return { name: n, index: e, shade: null };
    } else {
      const o = r.indexOf(t);
      if (o > -1) return { name: n, index: e, shade: o };
    }
  return null;
}
function Bm(t) {
  return La(t) === null;
}
function Xu(t) {
  return t.filter(([e]) => !Gn(e) && Bm(e)).sort((e, n) => n[1] - e[1]).slice(0, kx).map(([e]) => e);
}
const Tx = /^#?([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
function Cx(t, e = Ax) {
  const n = t.trim();
  return n === "" ? null : Gn(n) ? n : Tx.test(n) ? n.startsWith("#") ? n : `#${n}` : e(n) ? n : null;
}
function Ax(t) {
  return typeof CSS < "u" && CSS.supports("color", t);
}
const Px = "Hex code must be 3, 4, 6, or 8 characters", Ix = "Not a valid color";
function Mx(t, e) {
  const n = t.toLowerCase().trim(), r = Cx(n, e);
  return r ? { color: r, error: null } : n.length === 0 ? { color: null, error: null } : { color: null, error: /^#?[0-9a-f]+$/.test(n) ? Px : Ix };
}
function Yl(t, e, n) {
  const r = Math.ceil(n / To), o = e ?? -1;
  switch (t) {
    case "ArrowLeft":
      return o - 1 < 0 ? n - 1 : o - 1;
    case "ArrowRight":
      return (o + 1) % n;
    case "ArrowDown": {
      const i = o + To;
      return i >= n ? o % To : i;
    }
    case "ArrowUp": {
      const i = o - To, a = i < 0 ? To * r + i : i;
      return a >= n ? void 0 : a;
    }
    default:
      return;
  }
}
function Ox(t, e) {
  if (t.ctrlKey || t.metaKey) return null;
  if (t.key === "Escape") return { kind: "close" };
  if (t.key === "i") return { kind: "eyedropper" };
  const n = La(e.color);
  if (t.key === "Tab") {
    const o = [];
    e.customColors.length && o.push("custom"), o.push("baseColors"), n?.shade != null && o.push("shades"), o.push("hex");
    const i = e.section ? o.indexOf(e.section) : -1, a = t.shiftKey ? -1 : 1, l = i + a > o.length - 1 ? 0 : i + a < 0 ? o.length - 1 : i + a, c = o[l] ?? "baseColors";
    return c === "custom" ? { kind: "section", section: c, color: e.customColors[0] ?? null } : c === "baseColors" && !n ? { kind: "section", section: c, color: Ft.black } : { kind: "section", section: c, color: null };
  }
  if (n?.shade != null && t.shiftKey && /^Digit[1-5]$/.test(t.code)) {
    const o = Or[n.index]?.[1];
    if (o)
      return {
        kind: "pick",
        color: zi(o, Number(t.code.slice(-1)) - 1),
        section: "shades"
      };
  }
  if (/^[1-5]$/.test(t.key)) {
    const o = e.customColors[Number(t.key) - 1];
    if (o) return { kind: "pick", color: o, section: "custom" };
  }
  const r = Zs.indexOf(t.key);
  if (r > -1) {
    const o = Or[r]?.[1];
    return o ? { kind: "pick", color: zi(o, e.activeShade), section: "baseColors" } : { kind: "inert" };
  }
  if (e.section === "shades" && n?.shade != null) {
    const o = Yl(t.key, n.shade, To), i = Or[n.index]?.[1];
    if (o !== void 0 && i)
      return { kind: "pick", color: zi(i, o), section: "shades" };
  }
  if (e.section === "baseColors" && n) {
    const o = Yl(t.key, n.index, Or.length), i = o === void 0 ? void 0 : Or[o]?.[1];
    if (i)
      return { kind: "pick", color: zi(i, e.activeShade), section: "baseColors" };
  }
  if (e.section === "custom") {
    const o = e.color != null ? e.customColors.indexOf(e.color) : 0, i = Yl(t.key, o, e.customColors.length), a = i === void 0 ? void 0 : e.customColors[i];
    if (a) return { kind: "pick", color: a, section: "custom" };
  }
  return null;
}
function zx(t, e) {
  return t && Bm(t) ? e.includes(t) ? "custom" : null : La(t)?.shade != null ? "shades" : "baseColors";
}
const Lx = ["#1e1e1e", "#e03131", "#2f9e44", "#1971c2", "#f08c00"], Rx = ["#f8f9fa", "#ff8787", "#69db7c", "#74c0fc", "#ffd43b"], Fx = ["transparent", "#ffc9c9", "#b2f2bb", "#a5d8ff", "#ffec99"], Dx = ["transparent", "#5c2b29", "#1b4729", "#183b5e", "#5e4514"];
function Nx(t = "light") {
  return t === "dark" ? Rx : Lx;
}
function Bx(t = "light") {
  return t === "dark" ? Dx : Fx;
}
const jx = [
  "#ffdf6b",
  Ft.pink[1],
  Ft.green[1],
  Ft.blue[1],
  Ft.orange[1]
];
function Go(t, e, n) {
  const r = e === "sticky";
  return t === "stroke" ? {
    label: r ? "Text color" : "Stroke",
    picks: Nx(n),
    hideTransparent: r
  } : {
    label: "Background",
    picks: r ? jx : Bx(n),
    hideTransparent: r
  };
}
const jm = [
  { label: "S", value: 1 },
  { label: "M", value: 2 },
  { label: "L", value: 4 }
], Um = [
  { label: "──", value: "solid" },
  { label: "– –", value: "dashed" },
  { label: "···", value: "dotted" }
], Ux = ["#ffffff", "#f8f9fa", "#f5faff", "#fffce8", "#fdf8f6"], Hm = [
  { label: "Fine", value: 0 },
  { label: "Rough", value: 1 },
  { label: "Extra", value: 2 }
], Wm = [
  { label: "Sharp", value: "sharp" },
  { label: "Round", value: "round" }
];
function ua(t) {
  return t === "round" ? 8 : null;
}
const Hx = [
  { label: "10", value: 10 },
  { label: "20", value: 20 },
  { label: "40", value: 40 },
  { label: "80", value: 80 }
], Zm = [
  { label: "Hachure", value: "hachure" },
  { label: "Cross", value: "cross-hatch" },
  { label: "Solid", value: "solid" }
], Km = [
  { label: "S", value: 16 },
  { label: "M", value: 20 },
  { label: "L", value: 28 },
  { label: "XL", value: 36 }
], Qu = [
  { label: "Align text left", icon: "textAlignLeft", value: "left" },
  { label: "Align text centre", icon: "textAlignCenter", value: "center" },
  { label: "Align text right", icon: "textAlignRight", value: "right" }
], $u = [
  { label: "Align text top", icon: "textAlignTop", value: "top" },
  { label: "Align text middle", icon: "textAlignMiddle", value: "middle" },
  { label: "Align text bottom", icon: "textAlignBottom", value: "bottom" }
], ed = [
  { label: "Sharp arrow", icon: "arrowSharp", value: "sharp" },
  { label: "Curved arrow", icon: "arrowRound", value: "round" },
  { label: "Elbow arrow", icon: "arrowElbow", value: "elbow" }
], td = [
  { label: "Polygon", icon: "figurePolygon", value: "polygon" },
  { label: "Star", icon: "figureStar", value: "star" },
  { label: "Parallelogram", icon: "figureParallelogram", value: "parallelogram" },
  { label: "Trapezoid", icon: "figureTrapezoid", value: "trapezoid" },
  { label: "Cylinder", icon: "figureCylinder", value: "cylinder" },
  { label: "Document", icon: "figureDocument", value: "document" }
], da = { min: 3, max: 12 }, Yn = { min: 0.05, max: 0.95, step: 0.01 }, Jm = [
  { label: "Wrap", value: "wrap" },
  { label: "Grow", value: "grow" }
];
function Vm(t) {
  const e = [];
  t.hasFreeText && e.push(t.autoResize === null ? null : !t.autoResize), t.hasLabel && e.push(t.labelWrap);
  const [n] = e;
  return n == null || e.some((r) => r !== n) ? null : n ? "wrap" : "grow";
}
const Wx = /* @__PURE__ */ new Set([
  "Virgil",
  "Excalifont",
  "Cascadia",
  "Nunito",
  "Lilita One",
  "Comic Shanns"
]);
function Zx(t, e) {
  const n = /* @__PURE__ */ new Set(), r = (o) => {
    let i = !1;
    for (const a of o.fontfaces) {
      const l = a.family.replace(/^["']|["']$/g, ""), c = `${l}-${a.style}-${a.weight}-${a.unicodeRange}`;
      Wx.has(l) && !n.has(c) && (n.add(c), i = !0);
    }
    i && e();
  };
  return t.addEventListener("loadingdone", r), () => t.removeEventListener("loadingdone", r);
}
const nd = [
  { id: 3, label: "Cascadia", icon: "fontCode", deprecated: !0 },
  { id: 8, label: "Comic Shanns", icon: "fontCode", deprecated: !1 },
  { id: 5, label: "Excalifont", icon: "freedraw", deprecated: !1 },
  { id: 2, label: "Helvetica", icon: "fontNormal", deprecated: !0 },
  { id: 7, label: "Lilita One", icon: "fontHeading", deprecated: !1 },
  { id: 6, label: "Nunito", icon: "fontNormal", deprecated: !1 },
  { id: 1, label: "Virgil", icon: "freedraw", deprecated: !0 }
], Kx = [
  { id: 5, label: "Hand-drawn", icon: "freedraw" },
  { id: 6, label: "Normal", icon: "fontNormal" },
  { id: 8, label: "Code", icon: "fontCode" }
];
function Jx(t) {
  return t === null ? "mixed" : t === 0 ? "System" : nd.find((e) => e.id === t)?.label ?? "Unknown";
}
function Vx(t, e) {
  const n = e.trim().toLowerCase(), r = nd.filter((o) => o.label.toLowerCase().includes(n));
  return {
    inScene: r.filter((o) => t.includes(o.id)),
    available: r.filter((o) => !t.includes(o.id) && !o.deprecated)
  };
}
function Gx(t, e, n) {
  if (!t.ctrlKey && !t.metaKey && t.shiftKey && t.key.toLowerCase() === "f")
    return { kind: "focusSearch" };
  if (t.key === "Escape") return { kind: "close" };
  if (t.key === "Enter")
    return e === null ? { kind: "none" } : { kind: "select", id: e };
  if (t.key !== "ArrowDown" && t.key !== "ArrowUp") return null;
  if (n.length === 0) return { kind: "none" };
  const r = e === null ? -1 : n.indexOf(e), o = t.key === "ArrowDown" ? 1 : -1, i = r < 0 ? o > 0 ? 0 : n.length - 1 : (r + o + n.length) % n.length, a = n[i];
  return a === void 0 ? { kind: "none" } : { kind: "hover", id: a };
}
async function qo(t, e) {
  try {
    await t.load(`10px ${e}`);
  } catch {
  }
}
function Gm(t) {
  const e = t.trim() === "" ? Number.NaN : Number(t);
  return Number.isFinite(e) ? e : null;
}
function qx(t, e) {
  const n = t.trim().toLowerCase();
  if (n === "") return 0;
  const r = e.toLowerCase(), o = r.indexOf(n);
  if (o !== -1) return 1e4 - o;
  let i = 0, a = 0, l = 0;
  for (const c of n) {
    const u = r.indexOf(c, i);
    if (u === -1) return null;
    l = u === i ? l + 1 : 0, a += 1 + l, i = u + 1;
  }
  return a;
}
function Yx(t, e) {
  const n = [t.label, t.category, ...t.keywords ?? []];
  let r = null;
  for (const o of n) {
    const i = qx(e, o);
    i !== null && (r === null || i > r) && (r = i);
  }
  return r;
}
function Xx(t, e) {
  return e.trim() === "" ? [...t] : t.map((n) => ({ command: n, score: Yx(n, e) })).filter((n) => n.score !== null).sort((n, r) => r.score - n.score).map((n) => n.command);
}
function $h(t) {
  const e = [], n = /* @__PURE__ */ new Map();
  for (const r of t)
    n.has(r.category) || (n.set(r.category, []), e.push(r.category)), n.get(r.category).push(r);
  return e.map((r) => ({ category: r, commands: n.get(r) }));
}
const Qx = "Recents";
function $x(t, e, n) {
  if (e.trim() !== "") {
    const r = Xx(t, e);
    return r.length === 0 ? [] : [{ category: "Results", commands: r }];
  }
  return n === null || !t.some((r) => r.id === n) ? $h(t) : [
    {
      category: Qx,
      commands: t.filter((r) => r.id === n)
    },
    ...$h(t.filter((r) => r.id !== n))
  ];
}
function Zt(t, e) {
  return () => t.run(e);
}
function Fo(t, e) {
  return e.filter((n) => n.when !== !1).map(({ when: n, ...r }) => ({ ...r, category: t }));
}
function e6(t, { can: e, element: n, switchable: r }) {
  const o = Rm(n);
  return Fo("Elements", [
    {
      id: "element:group",
      label: "Group selection",
      shortcut: ct("editor.group"),
      when: n.multi && !n.grouped,
      run: Zt(t, (i) => i.groupSelection())
    },
    {
      id: "element:ungroup",
      label: "Ungroup selection",
      shortcut: ct("editor.ungroup"),
      when: n.grouped,
      run: Zt(t, (i) => i.ungroupSelection())
    },
    {
      id: "element:cut",
      label: "Cut",
      shortcut: ct("editor.cut"),
      run: Zt(t, (i) => i.cutSelection())
    },
    {
      id: "element:copy",
      label: "Copy",
      shortcut: ct("editor.copy"),
      run: Zt(t, (i) => i.copySelection())
    },
    {
      id: "element:delete",
      label: "Delete",
      shortcut: ct("editor.delete"),
      run: Zt(t, (i) => i.deleteSelection())
    },
    {
      id: "element:copyStyles",
      label: "Copy styles",
      shortcut: ct("editor.copyStyles"),
      run: t.copyStyles
    },
    {
      id: "element:pasteStyles",
      label: "Paste styles",
      shortcut: ct("editor.pasteStyles"),
      run: Zt(t, (i) => i.pasteStyles())
    },
    ...[
      ["bringToFront", "Bring to front", "front"],
      ["bringForward", "Bring forward", "forward"],
      ["sendBackward", "Send backward", "backward"],
      ["sendToBack", "Send to back", "back"]
    ].map(([i, a, l]) => ({
      id: `element:${i}`,
      label: a,
      shortcut: ct(`editor.${i}`),
      when: e.layers,
      run: Zt(t, (c) => c.reorderSelection(l))
    })),
    ...[
      ["alignTop", "Align top", "top"],
      ["alignBottom", "Align bottom", "bottom"],
      ["alignLeft", "Align left", "left"],
      ["alignRight", "Align right", "right"],
      ["centerVertically", "Center vertically", "centerY"],
      ["centerHorizontally", "Center horizontally", "centerX"]
    ].map(([i, a, l]) => ({
      id: `element:${i}`,
      label: a,
      shortcut: qm.has(`editor.${i}`) ? ct(`editor.${i}`) : void 0,
      when: e.align,
      run: Zt(t, (c) => c.alignSelection(l))
    })),
    {
      id: "element:duplicate",
      label: "Duplicate",
      shortcut: ct("editor.duplicate"),
      run: Zt(t, (i) => i.duplicateSelection())
    },
    {
      id: "element:flipHorizontal",
      label: "Flip horizontal",
      shortcut: ct("editor.flipHorizontal"),
      when: e.mirror,
      run: Zt(t, (i) => i.flipSelection("horizontal"))
    },
    {
      id: "element:flipVertical",
      label: "Flip vertical",
      shortcut: ct("editor.flipVertical"),
      when: e.mirror,
      run: Zt(t, (i) => i.flipSelection("vertical"))
    },
    {
      id: "element:increaseFontSize",
      label: "Increase font size",
      shortcut: ct("editor.increaseFontSize"),
      when: e.text,
      run: () => t.stepFontSize(!0)
    },
    {
      id: "element:decreaseFontSize",
      label: "Decrease font size",
      shortcut: ct("editor.decreaseFontSize"),
      when: e.text,
      run: () => t.stepFontSize(!1)
    },
    {
      id: "element:shapeSwitch",
      label: "Switch shape",
      shortcut: ct("tool.shapeSwitch"),
      when: r,
      run: t.openShapeSwitch
    },
    {
      id: "element:changeStroke",
      label: "Change stroke color",
      shortcut: ct("editor.showStroke"),
      keywords: ["color", "outline"],
      when: e.strokeColor,
      run: () => t.openPicker("stroke")
    },
    {
      id: "element:changeBackground",
      label: "Change background color",
      shortcut: ct("editor.showBackground"),
      keywords: ["color", "fill"],
      when: e.backgroundColor,
      run: () => t.openPicker("background")
    },
    {
      id: "element:lock",
      label: n.locked ? "Unlock" : "Lock",
      shortcut: ct("editor.toggleLock"),
      run: Zt(t, (i) => i.toggleLockSelection())
    },
    ...o ? [
      {
        id: "element:vectorize",
        label: o.label,
        keywords: ["image", "bitmap", "trace", "convert", "png", "jpg"],
        run: () => t.vectorize(o.elementId)
      }
    ] : []
  ]);
}
function t6(t, { can: e }) {
  return [
    ...[
      {
        row: "fill",
        name: "Fill",
        picks: [
          ["Hachure", { fillStyle: "hachure" }],
          ["Cross-hatch", { fillStyle: "cross-hatch" }],
          ["Solid", { fillStyle: "solid" }]
        ]
      },
      {
        row: "strokeWidth",
        name: "Stroke width",
        picks: [
          ["Thin", { strokeWidth: 1 }],
          ["Bold", { strokeWidth: 2 }],
          ["Extra bold", { strokeWidth: 4 }]
        ]
      },
      {
        row: "strokeStyle",
        name: "Stroke style",
        picks: [
          ["Solid", { strokeStyle: "solid" }],
          ["Dashed", { strokeStyle: "dashed" }],
          ["Dotted", { strokeStyle: "dotted" }]
        ]
      },
      {
        row: "sloppiness",
        name: "Sloppiness",
        picks: [
          ["Architect", { roughness: 0 }],
          ["Artist", { roughness: 1 }],
          ["Cartoonist", { roughness: 2 }]
        ]
      },
      {
        row: "roundness",
        name: "Edges",
        picks: [
          ["Sharp", { roundness: ua("sharp") }],
          ["Round", { roundness: ua("round") }]
        ]
      },
      {
        row: "text",
        name: "Font size",
        picks: [
          ["Small", { fontSize: 16 }],
          ["Medium", { fontSize: 20 }],
          ["Large", { fontSize: 28 }],
          ["Very large", { fontSize: 36 }]
        ]
      }
    ].filter(({ row: o }) => e[o]).flatMap(
      ({ name: o, picks: i }) => i.map(([a, l]) => ({
        id: `style:${o}:${a}`,
        label: `${o}: ${a}`,
        category: "Style",
        run: () => t.applyStyle(l)
      }))
    ),
    ...n6(e.text, t),
    ...Fo(
      "Style",
      Qu.map(({ label: o, value: i }) => ({
        id: `style:textAlign:${i}`,
        label: o,
        when: e.textAlign,
        run: Zt(t, (a) => a.setTextAlign(i))
      }))
    ),
    ...Fo(
      "Style",
      $u.map(({ label: o, value: i }) => ({
        id: `style:verticalAlign:${i}`,
        label: o,
        when: e.verticalAlign,
        run: Zt(t, (a) => a.setVerticalAlign(i))
      }))
    ),
    ...Fo(
      "Style",
      ed.map(({ label: o, value: i }) => ({
        id: `style:arrowType:${i}`,
        label: o,
        when: e.arrowType,
        run: Zt(t, (a) => a.setArrowType(i))
      }))
    )
  ];
}
function n6(t, e) {
  return Fo(
    "Style",
    nd.map((n) => ({
      id: `style:fontFamily:${n.id}`,
      label: `Font: ${n.label}`,
      when: t,
      run: () => e.applyStyle({ fontFamily: n.id })
    }))
  );
}
const qm = new Set(za.map((t) => t.id));
function r6(t, e) {
  return qm.has(t) ? ct(t) : e;
}
function o6(t) {
  const e = [];
  t.selection && e.push(...e6(t, t.selection), ...t6(t, t.selection)), e.push(
    ...Fo("Editor", [
      {
        id: "editor:undo",
        label: "Undo",
        shortcut: ct("editor.undo"),
        run: Zt(t, (n) => n.undo())
      },
      {
        id: "editor:redo",
        label: "Redo",
        shortcut: ct("editor.redo"),
        run: Zt(t, (n) => n.redo())
      },
      {
        id: "editor:selectAll",
        label: "Select all",
        shortcut: ct("editor.selectAll"),
        run: Zt(t, (n) => n.selectAll())
      },
      { id: "editor:unlockAll", label: "Unlock all", run: Zt(t, (n) => n.unlockAll()) }
    ])
  ), e.push(
    ...ca.map((n) => ({
      id: `tool:${n.tool}`,
      label: n.label,
      category: "Tools",
      shortcut: r6(`tool.${n.tool}`, Oi(n)),
      keywords: [n.tool],
      run: () => t.setTool(n.tool)
    })),
    // The oracle files its dialog with the tools (`CommandPalette.tsx@1118751f:577-590`).
    {
      id: "tool:mermaid",
      label: "Mermaid to diagram…",
      category: "Tools",
      keywords: ["mermaid", "flowchart", "sequence", "import"],
      run: t.openMermaid
    }
  ), e.push(
    {
      id: "insert:rectangle",
      label: "Add rectangle",
      category: "Insert",
      run: () => t.insertShape("rectangle")
    },
    {
      id: "insert:diamond",
      label: "Add diamond",
      category: "Insert",
      run: () => t.insertShape("diamond")
    },
    {
      id: "insert:ellipse",
      label: "Add ellipse",
      category: "Insert",
      run: () => t.insertShape("ellipse")
    }
  );
  for (const n of td)
    e.push({
      id: `insert:figure:${n.value}`,
      label: `Add ${n.label.toLowerCase()}`,
      category: "Insert",
      run: () => t.insertFigure({ kind: n.value })
    });
  e.push(
    {
      id: "view:zoomIn",
      label: "Zoom in",
      category: "View",
      shortcut: ct("view.zoomIn"),
      run: t.zoomIn
    },
    {
      id: "view:zoomOut",
      label: "Zoom out",
      category: "View",
      shortcut: ct("view.zoomOut"),
      run: t.zoomOut
    },
    {
      id: "view:zoomReset",
      label: "Reset zoom",
      category: "View",
      shortcut: ct("view.zoomReset"),
      run: t.zoomReset
    },
    {
      id: "view:fit",
      label: "Zoom to fit all elements",
      category: "View",
      shortcut: ct("view.zoomToFit"),
      run: t.zoomToFit
    },
    {
      id: "view:zoomToFitViewport",
      label: "Zoom to fit in viewport",
      category: "View",
      shortcut: ct("view.zoomToFitSelectionInViewport"),
      run: t.zoomToFitSelectionInViewport
    },
    {
      id: "view:zoomToSelection",
      label: "Zoom to selection",
      category: "View",
      shortcut: ct("view.zoomToFitSelection"),
      run: t.zoomToFitSelection
    },
    {
      id: "view:grid",
      label: "Toggle grid",
      category: "View",
      shortcut: ct("view.grid"),
      run: t.toggleGrid
    },
    {
      id: "view:snap",
      label: "Toggle snap to objects",
      category: "View",
      shortcut: ct("view.snap"),
      run: t.toggleObjectsSnap
    },
    {
      id: "view:focusMode",
      label: "Toggle focus while typing",
      category: "View",
      run: t.toggleFocusMode
    },
    {
      id: "view:zenMode",
      label: "Toggle zen mode",
      category: "View",
      shortcut: ct("view.zenMode"),
      run: t.toggleZenMode
    },
    {
      id: "view:present",
      label: "Present",
      category: "View",
      shortcut: ct("presentation.enter"),
      run: t.enterPresent
    },
    {
      id: "view:path",
      label: "Presentation path…",
      category: "View",
      keywords: ["path", "order", "slides", "frames", "prezi", "stops"],
      run: t.openPath
    }
  ), e.push(
    {
      id: "theme:light",
      label: "Theme: Light",
      category: "Theme",
      run: () => t.pickTheme("light")
    },
    {
      id: "theme:dark",
      label: "Theme: Dark",
      category: "Theme",
      run: () => t.pickTheme("dark")
    },
    {
      id: "theme:system",
      label: "Theme: Match system",
      category: "Theme",
      run: () => t.pickTheme("system")
    }
  ), e.push(
    {
      id: "file:export",
      label: "Export…",
      category: "File",
      shortcut: qt("CtrlOrCmd+Shift+E"),
      run: t.openExport
    },
    {
      id: "file:templates",
      label: "Templates…",
      category: "File",
      run: t.openTemplates
    }
  );
  for (const n of t.presets)
    e.push({
      id: `preset:${n.id}`,
      label: `Style: ${n.name}`,
      category: "Style presets",
      run: () => t.applyStylePreset(n.id)
    });
  return e;
}
const i6 = "Mermaid diagram · image, not editable", Ps = 10, s6 = 14, a6 = 8, l6 = 8, Ym = "#1e1e1e", c6 = /* @__PURE__ */ new Set(["rectangle", "diamond", "ellipse"]);
class Wi extends Error {
}
function In(t, e) {
  if (typeof t != "number" || !Number.isFinite(t))
    throw new Wi(`${e} is not a finite number: ${String(t)}`);
  return t;
}
function Bc(t, e) {
  return typeof t == "string" && t.length > 0 && t.length <= tv ? t : e;
}
const u6 = new Set(vc);
function ep(t, e) {
  return t === void 0 ? e : t === null ? "none" : u6.has(t) ? t : "arrow";
}
function fa(t, e, n) {
  return e.includes(t) ? t : n;
}
let d6 = 0;
const Xm = () => `mermaid-${Date.now().toString(36)}-${(d6++).toString(36)}`, tp = () => (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) & 2147483647;
function Zi(t, e) {
  return {
    id: Xm(),
    type: t,
    x: In(e.x ?? 0, `${e.type}.x`),
    y: In(e.y ?? 0, `${e.type}.y`),
    width: In(e.width ?? 0, `${e.type}.width`),
    height: In(e.height ?? 0, `${e.type}.height`),
    angle: 0,
    strokeColor: Bc(e.strokeColor, Ym),
    backgroundColor: Bc(e.backgroundColor, "transparent"),
    fillStyle: fa(e.fillStyle, ["hachure", "cross-hatch", "solid", "zigzag"], "solid"),
    strokeWidth: In(e.strokeWidth ?? 2, `${e.type}.strokeWidth`),
    strokeStyle: fa(e.strokeStyle, ["solid", "dashed", "dotted"], "solid"),
    roughness: 1,
    opacity: 100,
    roundness: e.roundness ? l6 : null,
    seed: tp(),
    groupIds: e.groupIds?.length ? [...e.groupIds] : void 0,
    version: 1,
    versionNonce: tp(),
    updated: Date.now(),
    isDeleted: !1
  };
}
function jc(t, e, n, r) {
  return {
    ...Zi("text", { type: "text", x: e.x, y: e.y, groupIds: n.groupIds }),
    strokeColor: Bc(n.strokeColor, Ym),
    text: t,
    originalText: t,
    fontSize: In(n.fontSize ?? 20, "text.fontSize"),
    textAlign: fa(n.textAlign, ["left", "center", "right"], r.textAlign),
    verticalAlign: fa(
      n.verticalAlign,
      ["top", "middle", "bottom"],
      r.verticalAlign
    )
  };
}
function f6(t) {
  const e = t.points;
  return e && e.length >= 2 ? e.map(([n, r], o) => [
    In(n, `${t.type}.points[${o}].x`),
    In(r, `${t.type}.points[${o}].y`)
  ]) : [
    [0, 0],
    [In(t.width ?? 0, "width"), In(t.height ?? 0, "height")]
  ];
}
function h6(t) {
  const e = t.map(([r]) => r), n = t.map(([, r]) => r);
  return {
    width: Math.max(...e) - Math.min(...e),
    height: Math.max(...n) - Math.min(...n)
  };
}
function p6(t, e) {
  if (e.length > Ho)
    throw new Wi("the diagram's picture is too large to put on the board");
  const n = Xm(), r = {
    ...Zi("image", t),
    strokeColor: "transparent",
    dataUrl: e,
    groupIds: [n]
  }, o = jc(
    i6,
    { x: r.x, y: r.y + r.height + a6 },
    { fontSize: s6, strokeColor: "#868e96", groupIds: [n] },
    { textAlign: "left", verticalAlign: "top" }
  );
  return [r, o];
}
function np(t) {
  return t.replace(/ﬂ°°(\d+)¶ß/g, (e, n) => String.fromCodePoint(Number(n))).replace(/ﬂ°(\w+)¶ß/g, (e, n) => g6[n] ?? `#${n};`);
}
const g6 = {
  lt: "<",
  gt: ">",
  amp: "&",
  quot: '"',
  apos: "'",
  nbsp: " ",
  hellip: "…",
  infin: "∞",
  larr: "←",
  rarr: "→",
  harr: "↔",
  check: "✓",
  times: "×",
  deg: "°",
  copy: "©"
};
function v6(t, e = {}) {
  const n = [], r = /* @__PURE__ */ new Map(), o = (u) => {
    const f = u === void 0 ? void 0 : r.get(u);
    return f && c6.has(f.type) ? f : void 0;
  }, i = (u, f) => {
    const d = f.label?.text;
    if (!d) return [u];
    const h = jc(
      np(d),
      { x: u.x, y: u.y },
      { ...f.label, groupIds: u.groupIds },
      { textAlign: "center", verticalAlign: "middle" }
    );
    return h.containerId = u.id, u.boundTextId = h.id, [u, h];
  }, a = (u) => {
    switch (u.type) {
      case "rectangle":
      case "diamond":
      case "ellipse":
        return i(Zi(u.type, u), u);
      case "text": {
        const f = { x: In(u.x ?? 0, "text.x"), y: In(u.y ?? 0, "text.y") }, d = np(u.text ?? "");
        return [jc(d, f, u, { textAlign: "left", verticalAlign: "top" })];
      }
      case "arrow":
      case "line": {
        const f = f6(u), d = {
          ...Zi(u.type, u),
          ...h6(f),
          points: f,
          startArrowhead: ep(u.startArrowhead, "none"),
          endArrowhead: ep(
            u.endArrowhead,
            u.type === "arrow" ? "arrow" : "none"
          )
        };
        if (u.type === "line") return [d];
        if (!e.lifelines) {
          const h = o(u.start?.id), g = o(u.end?.id);
          h && (d.startBinding = h.id), g && (d.endBinding = g.id);
        }
        return i(d, u);
      }
      case "image": {
        const f = u.fileId ? t.files?.[u.fileId]?.dataURL : void 0;
        if (!f) throw new Wi("an image skeleton with no picture");
        return p6(u, f);
      }
      default:
        throw new Wi(`unknown skeleton type "${u.type}"`);
    }
  }, l = [];
  let c = null;
  for (const u of t.elements) {
    if (u.type === "frame") {
      l.push(u);
      continue;
    }
    let f;
    try {
      f = a(u);
    } catch (d) {
      if (!(d instanceof Wi)) throw d;
      c ??= d;
      continue;
    }
    u.id && !r.has(u.id) && r.set(u.id, f[0]), n.push(...f);
  }
  if (n.length === 0 && c) throw c;
  for (const u of l) {
    const f = (u.children ?? []).map((k) => r.get(k)).filter((k) => k !== void 0);
    if (f.length === 0) continue;
    const d = Math.min(...f.map((k) => k.x)) - Ps, h = Math.min(...f.map((k) => k.y)) - Ps, g = Math.max(...f.map((k) => k.x + k.width)) + Ps, v = Math.max(...f.map((k) => k.y + k.height)) + Ps, w = {
      ...Zi("frame", {
        type: "frame",
        x: d,
        y: h,
        width: g - d,
        height: v - h
      }),
      name: u.name ?? null
    }, b = new Set(f.map((k) => k.id));
    for (const k of n)
      (b.has(k.id) || k.containerId && b.has(k.containerId)) && (k.frameId = w.id);
    n.unshift(w);
  }
  return n;
}
let rp = null;
function m6() {
  return rp ??= import("./index-Bx7N355m.js").then((t) => t.bB).then(
    (t) => t.parseMermaidToExcalidraw
  ), rp;
}
async function Qm(t) {
  const e = await m6();
  let n;
  try {
    n = await e(t);
  } catch (r) {
    if (!t.includes('"')) throw r;
    try {
      n = await e(t.replace(/"/g, "'"));
    } catch {
      throw r;
    }
  }
  return v6(n, { lifelines: _6(t) === "sequenceDiagram" });
}
function _6(t) {
  return t.replace(/^\s*---\r?\n[\s\S]*?\r?\n---[^\n]*/, "").replace(/%%\{[\s\S]*?\}%%/g, "").split(/\r?\n/).find((r) => r.trim() !== "" && !r.trim().startsWith("%%"))?.trim().split(/[\s;:]/)[0] ?? "";
}
function Uc(t) {
  return JSON.stringify({ type: "osidraw", version: 1, elements: t });
}
const y6 = [
  "flowchart",
  "graph",
  "sequenceDiagram",
  "classDiagram",
  "stateDiagram",
  "stateDiagram-v2",
  "erDiagram",
  "journey",
  "gantt",
  "pie",
  "quadrantChart",
  "requirementDiagram",
  "gitGraph",
  "C4Context",
  "mindmap",
  "timeline",
  "zenuml",
  "sankey",
  "xychart",
  "block"
], b6 = new RegExp(
  `^(?:%%{.*?}%%[\\s\\n]*)?\\b(?:${y6.map((t) => `\\s*${t}(-beta)?`).join("|")})\\b`
);
function w6(t) {
  return b6.test(t.trim());
}
const k6 = [
  "strokeColor",
  "backgroundColor",
  "fillStyle",
  "strokeWidth",
  "strokeStyle",
  "roughness",
  "opacity",
  "roundness",
  "fontFamily",
  "fontSize",
  "textAlign"
];
function S6(t) {
  const e = {};
  for (const n of k6)
    t[n] !== void 0 && (e[n] = t[n]);
  return e;
}
const $m = [
  {
    id: "sketch",
    name: "Sketch",
    style: {
      strokeColor: "#1e1e1e",
      backgroundColor: "#ffec99",
      fillStyle: "hachure",
      strokeWidth: 2,
      strokeStyle: "solid",
      roughness: 1.5,
      opacity: 100,
      roundness: 8,
      fontFamily: 1
      // Virgil — the hand-drawn face
    }
  },
  {
    id: "clean",
    name: "Clean",
    style: {
      strokeColor: "#1e1e1e",
      backgroundColor: "#e7f5ff",
      fillStyle: "solid",
      strokeWidth: 1,
      strokeStyle: "solid",
      roughness: 0,
      opacity: 100,
      roundness: 8,
      fontFamily: 2
      // Helvetica
    }
  },
  {
    id: "blueprint",
    name: "Blueprint",
    style: {
      strokeColor: "#1971c2",
      backgroundColor: "transparent",
      fillStyle: "hachure",
      strokeWidth: 1,
      strokeStyle: "solid",
      roughness: 0,
      opacity: 100,
      roundness: 0,
      fontFamily: 3
      // Cascadia — monospace, technical
    }
  },
  {
    id: "highlight",
    name: "Highlight",
    style: {
      strokeColor: "#e8590c",
      backgroundColor: "#ffd8a8",
      fillStyle: "solid",
      strokeWidth: 2,
      strokeStyle: "solid",
      roughness: 1,
      opacity: 100,
      roundness: 8,
      fontFamily: 7
      // Lilita One — bold display face
    }
  },
  {
    id: "muted-note",
    name: "Muted note",
    style: {
      strokeColor: "#495057",
      backgroundColor: "#f1f3f5",
      fillStyle: "solid",
      strokeWidth: 1,
      strokeStyle: "dashed",
      roughness: 0.5,
      opacity: 80,
      roundness: 8,
      fontFamily: 6
      // Nunito — soft, quiet
    }
  }
];
function op(t) {
  return [...$m, ...t];
}
function x6() {
  return `preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
function E6(t, e, n) {
  return [...t, { id: x6(), name: e, style: n }];
}
function T6(t, e, n) {
  return t.map((r) => r.id === e ? { ...r, name: n } : r);
}
function C6(t, e) {
  return t.filter((n) => n.id !== e);
}
const e1 = "drawnosaurus:style-presets";
function A6(t) {
  if (typeof t != "object" || t === null) return !1;
  const e = t;
  return typeof e.id == "string" && typeof e.name == "string" && typeof e.style == "object" && e.style !== null;
}
function P6(t) {
  try {
    const e = t?.getItem(e1);
    if (!e) return [];
    const n = JSON.parse(e);
    return Array.isArray(n) ? n.filter(A6) : [];
  } catch {
    return [];
  }
}
function Xl(t, e) {
  try {
    t.setItem(e1, JSON.stringify(e));
  } catch {
  }
}
class I6 {
  points = [];
  decayTime;
  size;
  streamline;
  onUpdate;
  rafId = 0;
  isDrawing = !1;
  constructor(e = {}) {
    this.decayTime = e.decayTime ?? 220, this.size = e.size ?? 16, this.streamline = Math.min(Math.max(e.streamline ?? 0.25, 0), 0.9), this.onUpdate = e.onUpdate;
  }
  /** Start a new stroke at (x, y). */
  start(e, n) {
    this.points = [], this.isDrawing = !0, this.addPoint(e, n);
  }
  /**
   * Add a point along the stroke — only while one is being drawn.
   *
   * Moves keep arriving after Escape has ended the sweep and while a space-drag pans
   * with the eraser chosen; drawing them left a live-looking trail over a gesture that
   * was erasing nothing.
   */
  addPoint(e, n) {
    if (!this.isDrawing) return;
    const r = performance.now(), o = this.points[this.points.length - 1];
    if (o) {
      const i = e - o.x, a = n - o.y;
      if (i * i + a * a < 1)
        return;
      this.streamline > 0 && (e = o.x + (e - o.x) * (1 - this.streamline), n = o.y + (n - o.y) * (1 - this.streamline));
    }
    this.points.push({ x: e, y: n, time: r }), this.ensureLoop();
  }
  /** Release pointer: stop drawing new points and allow the trail to decay out. */
  stop() {
    this.isDrawing = !1, this.ensureLoop();
  }
  /** Cancel and immediately clear all trail points. */
  clear() {
    this.points = [], this.isDrawing = !1, this.rafId && (typeof cancelAnimationFrame < "u" && cancelAnimationFrame(this.rafId), this.rafId = 0), this.onUpdate?.("");
  }
  get active() {
    return this.points.length > 0;
  }
  ensureLoop() {
    this.rafId || typeof requestAnimationFrame > "u" || (this.rafId = requestAnimationFrame(this.tick));
  }
  tick = () => {
    this.rafId = 0;
    const e = performance.now(), n = e - this.decayTime;
    let r = 0;
    for (; r < this.points.length; ) {
      const i = this.points[r];
      if (i && i.time < n)
        r++;
      else
        break;
    }
    if (r > 0 && this.points.splice(0, r), this.points.length === 0) {
      this.onUpdate?.("");
      return;
    }
    const o = this.computePath(e);
    this.onUpdate?.(o), (this.points.length > 0 || this.isDrawing) && (this.rafId = requestAnimationFrame(this.tick));
  };
  /**
   * Generates the SVG path polygon for the trail outline.
   */
  computePath(e = performance.now()) {
    const n = this.points.length;
    if (n === 0) return "";
    if (n === 1) {
      const f = this.points[0];
      if (!f) return "";
      const d = e - f.time, h = Math.max(0, 1 - d / this.decayTime), g = this.size / 2 * Math.sin(h * Math.PI / 2);
      return g < 0.5 ? "" : `M ${f.x - g},${f.y} a ${g},${g} 0 1,0 ${g * 2},0 a ${g},${g} 0 1,0 -${g * 2},0`;
    }
    const r = [], o = [];
    for (let f = 0; f < n; f++) {
      const d = this.points[f];
      if (!d) continue;
      const h = e - d.time, g = Math.max(0, 1 - h / this.decayTime), v = Math.min((f + 1) / Math.min(n, 8), 1), w = Math.sin(g * Math.PI / 2), b = this.size / 2 * w * v;
      if (b < 0.2) continue;
      let k = 0, P = 0;
      if (f === 0) {
        const T = this.points[1];
        T && (k = T.x - d.x, P = T.y - d.y);
      } else if (f === n - 1) {
        const T = this.points[n - 2];
        T && (k = d.x - T.x, P = d.y - T.y);
      } else {
        const T = this.points[f - 1], M = this.points[f + 1];
        T && M && (k = M.x - T.x, P = M.y - T.y);
      }
      const x = Math.hypot(k, P) || 1, E = -P / x, S = k / x;
      r.push({ x: d.x + E * b, y: d.y + S * b }), o.push({ x: d.x - E * b, y: d.y - S * b });
    }
    if (r.length === 0) return "";
    const i = this.points[n - 1];
    if (!i) return "";
    const a = e - i.time, l = Math.max(0, 1 - a / this.decayTime), c = this.size / 2 * Math.sin(l * Math.PI / 2), u = [...r];
    if (c >= 0.5 && i) {
      const f = r[r.length - 1], d = o[o.length - 1];
      if (f && d) {
        const h = Math.atan2(f.y - i.y, f.x - i.x);
        let g = Math.atan2(d.y - i.y, d.x - i.x);
        for (; g < h; ) g += Math.PI * 2;
        const v = 6;
        for (let w = 1; w < v; w++) {
          const b = h + (g - h) * w / v;
          u.push({
            x: i.x + Math.cos(b) * c,
            y: i.y + Math.sin(b) * c
          });
        }
      }
    }
    for (let f = o.length - 1; f >= 0; f--) {
      const d = o[f];
      d && u.push(d);
    }
    return M6(u);
  }
}
function M6(t) {
  const e = t.length;
  if (e < 3) return "";
  const n = t[0];
  if (!n) return "";
  let r = `M ${n.x.toFixed(1)},${n.y.toFixed(1)}`;
  for (let o = 0; o < e; o++) {
    const i = t[o], a = t[(o + 1) % e];
    if (!i || !a) continue;
    const l = (i.x + a.x) / 2, c = (i.y + a.y) / 2;
    r += ` Q ${i.x.toFixed(1)},${i.y.toFixed(1)} ${l.toFixed(1)},${c.toFixed(1)}`;
  }
  return r += " Z", r;
}
const O6 = [
  "youtube.com",
  "vimeo.com",
  "loom.com",
  "dailymotion.com",
  "twitch.tv",
  "tiktok.com",
  "streamable.com",
  "ted.com",
  "bilibili.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "reddit.com",
  "giphy.com",
  "open.spotify.com",
  "soundcloud.com",
  "mixcloud.com",
  "podcasts.apple.com",
  "music.apple.com",
  "drive.google.com",
  "docs.google.com",
  "calendar.google.com",
  "google.com (maps)",
  "openstreetmap.org",
  "figma.com",
  "miro.com",
  "excalidraw.com",
  "gist.github.com",
  "codepen.io",
  "codesandbox.io",
  "jsfiddle.net",
  "stackblitz.com",
  "val.town",
  "desmos.com",
  "simplepdf.eu",
  "forms.office.com"
];
function z6(t) {
  const e = ["allow-scripts", "allow-presentation", "allow-forms"];
  return t.kind !== "video" && e.push("allow-popups", "allow-popups-to-escape-sandbox"), t.allowSameOrigin && e.push("allow-same-origin"), e.join(" ");
}
const L6 = "strict-origin-when-cross-origin", R6 = "accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share";
function F6(t, e) {
  try {
    const n = new URL(t.url);
    if (/(^|\.)twitch\.tv$/.test(n.hostname) && e)
      return n.searchParams.set("parent", e), n.toString();
  } catch {
  }
  return t.url;
}
const D6 = 0.75, N6 = 4;
function B6(t) {
  return t.kind !== "video" ? 1 : Math.min(N6, Math.max(D6, t.scale));
}
function t1(t) {
  const e = t.scale > 0 ? t.scale : 1;
  return { width: t.width / e, height: t.height / e };
}
function j6(t) {
  const { width: e, height: n } = t1(t), r = t.scale > 0 ? t.scale : 1, o = t.angle ? ` translate(${e / 2}px, ${n / 2}px) rotate(${t.angle}rad) translate(${-e / 2}px, ${-n / 2}px)` : "";
  return [
    `left:${t.x}px`,
    `top:${t.y}px`,
    `width:${e}px`,
    `height:${n}px`,
    "transform-origin:0 0",
    `transform:scale(${r})${o}`
  ].join(";");
}
function U6(t) {
  const e = B6(t), { width: n, height: r } = t1(t);
  return [
    `width:${n * e}px`,
    `height:${r * e}px`,
    "transform-origin:0 0",
    `transform:scale(${1 / e})`
  ].join(";");
}
function H6(t, e, n) {
  const r = t.x + t.width / 2, o = t.y + t.height / 2, i = Math.cos(-t.angle), a = Math.sin(-t.angle), l = (e - r) * i - (n - o) * a, c = (e - r) * a + (n - o) * i;
  return Math.abs(l) <= t.width / 6 && Math.abs(c) <= t.height / 6;
}
function W6(t, e) {
  return Math.hypot(e.x - t.x, e.y - t.y) <= 4 && e.at - t.at <= 300;
}
function Z6(t) {
  return /^https:\/\/www\.youtube\.com\/embed\//.test(t) ? JSON.stringify({ event: "command", func: "playVideo", args: "" }) : /^https:\/\/player\.vimeo\.com\/video\//.test(t) ? JSON.stringify({ method: "play" }) : null;
}
function K6(t, e) {
  const n = new Set(t.map((r) => r.id));
  for (const r of e) n.has(r) || e.delete(r);
  for (const r of t) r.visible !== !1 && e.add(r.id);
  return t.filter((r) => e.has(r.id));
}
function J6(t) {
  try {
    const e = JSON.parse(t);
    return Array.isArray(e) ? e.filter(
      (n) => typeof n == "object" && n !== null && typeof n.id == "string" && typeof n.url == "string" && n.url.length > 0
    ) : [];
  } catch {
    return [];
  }
}
var V6 = /* @__PURE__ */ L('<p class="error-msg svelte-1ntpgaa" role="alert"> </p>'), G6 = /* @__PURE__ */ L('<p class="resolved svelte-1ntpgaa" role="status"> <code class="svelte-1ntpgaa"> </code></p>'), q6 = /* @__PURE__ */ L(`<p class="hint svelte-1ntpgaa">Paste a link — a video, a post, a song, a map, a document or a sandbox — or the embed code a
        site gives you. It is framed on the board and stays live; click its middle to use it.</p>`), Y6 = /* @__PURE__ */ L('<div class="modal-backdrop svelte-1ntpgaa" role="dialog" aria-modal="true" aria-labelledby="embed-title"><div class="modal-card svelte-1ntpgaa"><div class="modal-header svelte-1ntpgaa"><h3 id="embed-title" class="svelte-1ntpgaa"> </h3> <button type="button" class="close-btn svelte-1ntpgaa" aria-label="Close dialog">✕</button></div> <input type="url" placeholder="https://www.youtube.com/watch?v=…" aria-label="Link to embed" class="svelte-1ntpgaa"/> <!> <div class="actions svelte-1ntpgaa"><button type="button" class="btn-cancel svelte-1ntpgaa">Cancel</button> <button type="button" class="btn-primary svelte-1ntpgaa"> </button></div></div></div>');
function ip(t, e) {
  Ve(e, !0);
  let n = he(e, "initial", 3, ""), r = /* @__PURE__ */ F(rt(n()));
  const o = /* @__PURE__ */ Y(() => n() !== ""), i = /* @__PURE__ */ Y(() => s(r).trim() ? e.engine?.resolveEmbed(s(r).trim()) ?? null : null), a = /* @__PURE__ */ Y(() => s(r).trim().length > 0 && s(i) === null);
  function l() {
    const D = s(r).trim();
    !D || s(a) || (e.onInsert(D), e.onClose());
  }
  function c(D) {
    D.key === "Enter" && !D.shiftKey && (D.preventDefault(), l());
  }
  function u(D) {
    D.key === "Escape" && (D.preventDefault(), e.onClose());
  }
  let f = /* @__PURE__ */ F(void 0);
  Ut(() => s(f)?.focus());
  var d = Y6();
  Je("keydown", sn, u);
  var h = I(d), g = I(h), v = I(g), w = le(v, !0), b = y(v, 2), k = y(g, 2);
  Ze(k, (D) => m(f, D), () => s(f));
  var P = y(k, 2);
  {
    var x = (D) => {
      var W = V6(), se = le(W);
      V(
        (X) => ce(se, `That link cannot be embedded. Only these sites are allowed:
        ${X ?? ""}.`),
        [() => O6.join(", ")]
      ), A(D, W);
    }, E = (D) => {
      var W = G6(), se = I(W), X = y(se), ne = le(X, !0);
      V(() => {
        ce(se, `${s(i).kind === "video" ? "Video" : "Page"} · embeds as `), ce(ne, s(i).url);
      }), A(D, W);
    }, S = (D) => {
      var W = q6();
      A(D, W);
    };
    j(P, (D) => {
      s(a) ? D(x) : s(i) ? D(E, 1) : D(S, -1);
    });
  }
  var T = y(P, 2), M = I(T), B = y(M, 2), N = le(B, !0);
  V(() => {
    ce(w, s(o) ? "Change the embedded link" : "Embed a web page"), R(k, "aria-invalid", s(a)), B.disabled = !s(i), ce(N, s(o) ? "Save" : "Embed");
  }), O("click", b, function(...D) {
    e.onClose?.apply(this, D);
  }), O("keydown", k, c), vo(k, () => s(r), (D) => m(r, D)), O("click", M, function(...D) {
    e.onClose?.apply(this, D);
  }), O("click", B, l), A(t, d), Ge();
}
$e(["click", "keydown"]);
const n1 = [
  "image/svg+xml",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/bmp",
  "image/x-icon",
  "image/avif",
  "image/jfif"
], X6 = n1.join(","), r1 = 4 * 1024 * 1024;
function rd(t) {
  return n1.includes(t.toLowerCase());
}
function Q6(t) {
  return Number.isFinite(t) && t >= 0 && t <= r1;
}
function $6(t) {
  return rd(t.type) ? Q6(t.size) ? null : "size" : "type";
}
function Ql(t) {
  switch (t) {
    case "type":
      return "That file is not an image Hydrawn can read.";
    case "size":
      return `Images must be under ${Math.round(r1 / (1024 * 1024))} MB.`;
    case "decode":
      return "That image could not be read.";
  }
}
const o1 = 1440;
function i1(t, e, n = o1) {
  const r = Math.max(t, e);
  if (!(r > n) || !Number.isFinite(r)) return { width: t, height: e };
  const o = n / r;
  return {
    width: Math.max(1, Math.round(t * o)),
    height: Math.max(1, Math.round(e * o))
  };
}
function sp(t, e, n) {
  const r = t.toLowerCase();
  return r !== "image/svg+xml" && r !== "image/gif" && Math.max(e, n) > o1;
}
function e7(t, e) {
  return t.size < e.size ? t : e;
}
async function t7(t, e) {
  if (!rd(t.type)) return { rejection: "type" };
  const n = await e(t), r = $6(n);
  return r ? { rejection: r } : { file: n };
}
async function n7(t) {
  if (!sp(t.type, 1 / 0, 1 / 0) || typeof createImageBitmap != "function" || typeof document > "u") return t;
  try {
    const e = await createImageBitmap(t), { width: n, height: r } = e;
    if (!sp(t.type, n, r))
      return e.close(), t;
    const o = i1(n, r), i = document.createElement("canvas");
    i.width = o.width, i.height = o.height;
    const a = i.getContext("2d");
    if (!a)
      return e.close(), t;
    a.imageSmoothingQuality = "high", a.drawImage(e, 0, 0, o.width, o.height), e.close();
    const l = (f) => new Promise((d) => i.toBlob(d, f, 0.9));
    let c = await l(t.type);
    if (c && c.type !== t.type) {
      const f = await l("image/webp");
      f && f.type === "image/webp" && f.size < c.size && (c = f);
    }
    if (!c) return t;
    const u = new File([c], t.name, { type: c.type || t.type });
    return e7(u, t);
  } catch {
    return t;
  }
}
function ap(t) {
  return t.filter((e) => rd(e.type));
}
async function r7(t) {
  const e = await new Promise((n) => {
    const r = new FileReader();
    r.onload = () => n(typeof r.result == "string" ? r.result : null), r.onerror = () => n(null), r.readAsDataURL(t);
  });
  return e ? await new Promise((n) => {
    const r = new Image();
    r.onload = () => n({
      dataUrl: e,
      // An SVG with no intrinsic size reports 0. Falling back to its box keeps it
      // placeable instead of silently refused, which is what a 0 would cause.
      naturalWidth: r.naturalWidth || r.width,
      naturalHeight: r.naturalHeight || r.height
    }), r.onerror = () => n(null), r.src = e;
  }) : null;
}
const Fr = "arrow", Dn = (t, e, n) => `M${t - n} ${e} a${n} ${n} 0 1 0 ${2 * n} 0 a${n} ${n} 0 1 0 ${-2 * n} 0 Z`, $l = (t, e, n, r = 0.2) => {
  const o = n * r;
  return `M${t} ${e - n} Q${t + o} ${e - o} ${t + n} ${e} Q${t + o} ${e + o} ${t} ${e + n} Q${t - o} ${e + o} ${t - n} ${e} Q${t - o} ${e - o} ${t} ${e - n} Z`;
}, lp = (t, e, n = 1.7, r = 0.45) => [
  { d: Dn(t[0], t[1], n) + Dn(e[0], e[1], n), fill: "#ffffff" },
  {
    d: Dn(t[0] - r, t[1] - r, n * 0.52) + Dn(e[0] - r, e[1] - r, n * 0.52),
    fill: "#1e1e1e"
  }
], ha = {
  arrow: { label: "Arrow", body: ["M2 2 L21.5 10.4 L12 13.2 L9.2 22.5 Z"], hotspot: [2, 2] },
  // A drop with its point on the spot, the round of it behind: the modern pointer.
  bubble: {
    label: "Bubble",
    body: ["M2 2 L16.3 6.35 A8 8 0 1 1 6.35 16.3 Z"],
    hotspot: [2, 2]
  },
  // A cat's face, upright, on the spot.
  kitty: {
    label: "Kitty",
    body: [Dn(12, 13.5, 8), "M4.6 10.5 L4.2 2.6 L10.6 6.2 Z", "M13.4 6.2 L19.8 2.6 L19.4 10.5 Z"],
    details: [
      { d: "M5.6 8.3 L5.4 4.6 L8.4 6.3 Z M18.4 8.3 L18.6 4.6 L15.6 6.3 Z", fill: "#ff8fab" },
      ...lp([9, 12.6], [15, 12.6], 1.8, 0),
      { d: "M11 15.2 L13 15.2 L12 16.4 Z", fill: "#ff8fab" },
      {
        d: "M3.2 15 L7.4 15.6 M3.6 17.8 L7.6 16.6 M20.8 15 L16.6 15.6 M20.4 17.8 L16.4 16.6",
        stroke: "#ffffff",
        width: 0.9
      }
    ],
    hotspot: [12, 13.5]
  },
  pencil: {
    label: "Pencil",
    body: ["M2 2 L8.7 3.8 L18.6 13.7 A3.5 3.5 0 0 1 13.7 18.6 L3.8 8.7 Z"],
    details: [
      { d: "M4.8 2.7 L8.7 3.8 L3.8 8.7 L2.7 4.8 Z", fill: "#ffe8cc" },
      { d: "M2 2 L4.8 2.7 L2.7 4.8 Z", fill: "#1e1e1e" },
      { d: "M16.5 11.6 L11.6 16.5", stroke: "#ffffff", width: 1.4 }
    ],
    hotspot: [2, 2]
  },
  wand: {
    label: "Magic wand",
    body: [
      $l(5.5, 5.5, 5),
      $l(17.5, 5, 2.6),
      $l(4.5, 17, 2),
      "M9.6 7.5 L22.1 20 L20 22.1 L7.5 9.6 Z"
    ],
    details: [{ d: "M19.3 17.2 L22.1 20 L20 22.1 L17.2 19.3 Z", fill: "#ffffff" }],
    hotspot: [5.5, 5.5]
  },
  rocket: {
    label: "Rocket",
    body: [
      "M12 1 C16 4 16.5 9 16 15.5 L8 15.5 C7.5 9 8 4 12 1 Z",
      "M8.2 10.5 L4.5 15.5 L5 19 L8.5 15.5 Z",
      "M15.8 10.5 L19.5 15.5 L19 19 L15.5 15.5 Z"
    ],
    details: [
      { d: "M9.4 16.3 L14.6 16.3 L12 22.8 Z", fill: "#ff922b" },
      { d: "M10.8 16.3 L13.2 16.3 L12 19.8 Z", fill: "#ffd43b" },
      { d: Dn(12, 8, 2.3), fill: "#ffffff" },
      { d: Dn(12, 8, 1.2), fill: "body" }
    ],
    hotspot: [4.2, 4.2],
    rotate: -45
  },
  ghost: {
    label: "Ghost",
    body: [
      "M4.5 11 A7.5 7.5 0 0 1 19.5 11 L19.5 21 L17 19 L14.5 21 L12 19 L9.5 21 L7 19 L4.5 21 Z"
    ],
    details: lp([9.3, 10.6], [14.7, 10.6], 1.9),
    hotspot: [12, 11]
  },
  paw: {
    label: "Paw",
    body: [
      "M12 11 C16.5 11 19.5 15 19 18 C18.5 21 15.5 20.5 12 20.5 C8.5 20.5 5.5 21 5 18 C4.5 15 7.5 11 12 11 Z",
      Dn(4.3, 10.2, 2.6),
      Dn(8.6, 5.4, 2.8),
      Dn(15.4, 5.4, 2.8),
      Dn(19.7, 10.2, 2.6)
    ],
    hotspot: [12, 13]
  }
}, cp = [
  "arrow",
  "bubble",
  "kitty",
  "pencil",
  "wand",
  "rocket",
  "ghost",
  "paw"
], up = {
  triangle: "arrow",
  diamond: "arrow",
  circle: "bubble",
  star: "wand",
  heart: "kitty"
}, so = [
  "#e03131",
  "#c2255c",
  "#9c36b5",
  "#6741d9",
  "#3b5bdb",
  "#1971c2",
  "#0c8599",
  "#099268",
  "#2f9e44",
  "#5c940d",
  "#e8590c",
  "#495057"
], s1 = 24;
function si(t) {
  if (typeof t != "string") return "";
  const e = t.replace(/\s+/g, " ").trim();
  return Array.from(e).slice(0, s1).join("").trim();
}
function od(t, e) {
  return typeof t == "string" && /^#[0-9a-f]{6}$/i.test(t) ? t.toLowerCase() : e;
}
function a1(t) {
  return typeof t != "string" ? Fr : Object.hasOwn(ha, t) ? t : Object.hasOwn(up, t) ? up[t] ?? Fr : Fr;
}
const l1 = "drawnosaurus:collabProfile";
function Hc(t) {
  if (!t) return null;
  try {
    const e = t.getItem(l1);
    if (!e) return null;
    const n = JSON.parse(e);
    if (typeof n != "object" || n === null) return null;
    const r = si(n.name), o = od(n.color, "");
    return !r || !o ? null : { name: r, color: o, shape: a1(n.shape) };
  } catch {
    return null;
  }
}
function dp(t, e) {
  if (t)
    try {
      t.setItem(l1, JSON.stringify(e));
    } catch {
    }
}
function Li() {
  try {
    return typeof localStorage > "u" ? null : localStorage;
  } catch {
    return null;
  }
}
const mo = 8, o7 = 800;
function c1(t) {
  return t <= mo ? 0 : Math.min(o7, t * 8);
}
function i7(t) {
  return t <= mo ? 0 : Math.min(250, t * 3);
}
function s7(t, e = Math.random) {
  return t <= mo ? 0 : Math.floor(e() * Math.min(3e3, t * 30));
}
const a7 = 3;
function fp(t, e) {
  let n = 2166136261;
  const r = `${t}|${e}`;
  for (let o = 0; o < r.length; o += 1)
    n ^= r.charCodeAt(o), n = Math.imul(n, 16777619);
  return n >>> 0;
}
function l7(t, e, n) {
  const r = fp(t, e);
  let o = 0, i = 0;
  for (const a of n) {
    if (a === e || a === t) continue;
    i += 1;
    const l = fp(a, e);
    (l < r || l === r && a < t) && (o += 1);
  }
  return i <= mo ? !0 : o < a7;
}
const u1 = "live";
function c7(t) {
  return `boards/${t}/live`;
}
function u7(t) {
  return `boards/${t}/*`;
}
function d7(t, e) {
  const n = new URL(t || "/ws", e);
  return n.protocol === "http:" ? n.protocol = "ws:" : n.protocol === "https:" ? n.protocol = "wss:" : n.protocol !== "ws:" && n.protocol !== "wss:" && (n.protocol = e.startsWith("https") ? "wss:" : "ws:"), n.hash = "", n.search = "", (!n.pathname || n.pathname === "/") && (n.pathname = "/ws"), n.toString();
}
function f7(t) {
  return JSON.stringify({ type: "AUTH", token: t });
}
function h7(t) {
  return JSON.stringify({
    type: "SUBSCRIBE",
    sub_id: u1,
    topic: u7(t)
  });
}
function hp(t, e, n) {
  return JSON.stringify({
    type: "PUBLISH",
    topic: c7(t),
    event_type: e,
    payload: n
  });
}
function p7() {
  return JSON.stringify({ type: "PING" });
}
function g7(t) {
  if (!t || typeof t != "object") return null;
  const e = t;
  return e.type !== "EVENT" || !e.event || typeof e.event != "object" ? null : e.event.payload ?? null;
}
function v7(t) {
  return !!(t && typeof t == "object" && t.type === "AUTH_OK");
}
function m7(t) {
  if (!t || typeof t != "object") return !1;
  const e = t;
  return e.type === "SUBSCRIBED" && e.sub_id === u1;
}
function Wc(t) {
  return t instanceof Uint8Array || ArrayBuffer.isView(t) && t.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in t && t.BYTES_PER_ELEMENT === 1;
}
const Zc = (t) => t ? `"${t}" ` : "";
function Kc(t, e = "") {
  if (typeof t != "number")
    throw new TypeError(Zc(e) + "expected number, got " + typeof t);
  if (!Number.isSafeInteger(t) || t < 0)
    throw new RangeError(Zc(e) + "expected integer >= 0, got " + t);
  return t;
}
function nn(t, e, n = "") {
  if (Wc(t) && (e === void 0 || t.length === e))
    return t;
  e !== void 0 && Kc(e, "length");
  const r = Wc(t), o = e !== void 0 ? ` of length ${e}` : "", i = r ? `length=${t.length}` : `type=${typeof t}`, a = Zc(n) + "expected Uint8Array" + o + ", got " + i;
  throw r ? new RangeError(a) : new TypeError(a);
}
function pp(t, e = !0) {
  if (t.destroyed)
    throw new Error("hash was destroyed");
  if (e && t.finished)
    throw new Error("digest() was already called");
}
function _7(t, e) {
  nn(t, void 0, "output");
  const n = e.outputLen;
  if (!(t.length >= n))
    throw new RangeError('"output" expected length >= ' + n);
}
function y7(t, e) {
  if (_7(t, e), !Qi(t))
    throw new Error("invalid output, must be aligned");
}
function b7(t) {
  return new Uint8Array(t.buffer, t.byteOffset, t.byteLength);
}
function ao(t) {
  return new Uint32Array(t.buffer, t.byteOffset, Math.floor(t.byteLength / 4));
}
function Dr(...t) {
  for (let e = 0; e < t.length; e++)
    t[e].fill(0);
}
function Ra(t) {
  return new DataView(t.buffer, t.byteOffset, t.byteLength);
}
const Fa = new Uint8Array(new Uint32Array([287454020]).buffer)[0] === 68;
function d1(t) {
  return t << 24 & 4278190080 | t << 8 & 16711680 | t >>> 8 & 65280 | t >>> 24 & 255;
}
const Nt = Fa ? (t) => t : (t) => d1(t) >>> 0;
function w7(t) {
  for (let e = 0; e < t.length; e++)
    t[e] = d1(t[e]);
  return t;
}
const id = Fa ? (t) => t : w7;
function k7(t, e) {
  if (t = nn(t), e = nn(e), t.length !== e.length)
    return !1;
  let n = 0;
  for (let r = 0; r < t.length; r++)
    n |= t[r] ^ e[r];
  return n === 0;
}
function S7(t, e, n) {
  const r = e, o = n || (() => []), i = (l, c) => r(c, ...o(l)).update(l).digest(), a = r(new Uint8Array(t), ...o(new Uint8Array(0)));
  return i.outputLen = a.outputLen, i.blockLen = a.blockLen, i.create = (l, ...c) => r(l, ...c), i;
}
const x7 = /* @__NO_SIDE_EFFECTS__ */ (t, e) => {
  function n(r, ...o) {
    if (nn(r, void 0, "key"), t.nonceLength !== void 0) {
      const d = o[0];
      nn(d, t.varSizeNonce ? void 0 : t.nonceLength, "nonce");
    }
    const i = t.tagLength, a = t.nonceLength !== void 0 ? 1 : 0;
    if (!t.withAAD) {
      for (let d = a; d < o.length; d++)
        if (Wc(o[d]))
          throw new Error("AAD not supported");
    }
    t.withAAD && o[a] !== void 0 && nn(o[a], void 0, "AAD");
    const l = e(r, ...o), c = (d, h) => {
      if (h !== void 0) {
        if (d !== 2)
          throw new Error("cipher output not supported");
        nn(h, void 0, "output");
      }
    };
    let u = !1;
    return {
      encrypt(d, h) {
        if (u)
          throw new Error("cannot encrypt() twice with same key + nonce");
        return u = !0, nn(d, void 0, "data"), c(l.encrypt.length, h), l.encrypt(d, h);
      },
      decrypt(d, h) {
        if (nn(d, void 0, "data"), i && d.length < i)
          throw new Error('"ciphertext" expected length >= tagLength=' + i);
        return c(l.decrypt.length, h), l.decrypt(d, h);
      }
    };
  }
  return Object.assign(n, t), n;
};
function E7(t, e, n = !0) {
  if (e === void 0)
    return new Uint8Array(t);
  if (nn(e, t, "output"), n && !Qi(e))
    throw new Error("invalid output, must be aligned");
  return e;
}
function T7(t, e, n) {
  Kc(t), Kc(e);
  const r = new Uint8Array(16), o = Ra(r);
  return o.setBigUint64(0, BigInt(e), n), o.setBigUint64(8, BigInt(t), n), r;
}
function Qi(t) {
  return t.byteOffset % 4 === 0;
}
function $i(t) {
  return Uint8Array.from(nn(t));
}
const Yr = 16, f1 = /* @__PURE__ */ new Uint8Array(16), bi = /* @__PURE__ */ ao(f1), C7 = 225, A7 = (t, e, n, r) => {
  const o = r & 1;
  return {
    s3: n << 31 | r >>> 1,
    s2: e << 31 | n >>> 1,
    s1: t << 31 | e >>> 1,
    // NIST SP 800-38D §6.3 applies `V >> 1` and XORs R on carry. In this
    // 4x32-bit split, R = 0xe1 || 0^120 lives in the top byte of s0.
    s0: t >>> 1 ^ C7 << 24 & -(o & 1)
    // reduce % poly
  };
}, Is = (t) => (t >>> 0 & 255) << 24 | (t >>> 8 & 255) << 16 | (t >>> 16 & 255) << 8 | t >>> 24 & 255 | 0, P7 = (t) => t > 64 * 1024 ? 8 : t > 1024 ? 4 : 2;
class I7 {
  blockLen = Yr;
  outputLen = Yr;
  s0 = 0;
  s1 = 0;
  s2 = 0;
  s3 = 0;
  finished = !1;
  destroyed = !1;
  t;
  W;
  windowSize;
  // We select bits per window adaptively based on expectedLength
  constructor(e, n) {
    nn(e, 16, "key"), e = $i(e);
    const r = Ra(e);
    let o = r.getUint32(0, !1), i = r.getUint32(4, !1), a = r.getUint32(8, !1), l = r.getUint32(12, !1);
    const c = [];
    for (let v = 0; v < 128; v++)
      c.push({ s0: Is(o), s1: Is(i), s2: Is(a), s3: Is(l) }), { s0: o, s1: i, s2: a, s3: l } = A7(o, i, a, l);
    const u = P7(n || 1024);
    if (![1, 2, 4, 8].includes(u))
      throw new Error("ghash: invalid window size, expected 2, 4 or 8");
    this.W = u;
    const d = 128 / u, h = this.windowSize = 2 ** u, g = [];
    for (let v = 0; v < d; v++)
      for (let w = 0; w < h; w++) {
        let b = 0, k = 0, P = 0, x = 0;
        for (let E = 0; E < u; E++) {
          if (!(w >>> u - E - 1 & 1))
            continue;
          const { s0: T, s1: M, s2: B, s3: N } = c[u * v + E];
          b ^= T, k ^= M, P ^= B, x ^= N;
        }
        g.push({ s0: b, s1: k, s2: P, s3: x });
      }
    this.t = g;
  }
  _updateBlock(e, n, r, o) {
    e ^= this.s0, n ^= this.s1, r ^= this.s2, o ^= this.s3;
    const { W: i, t: a, windowSize: l } = this;
    let c = 0, u = 0, f = 0, d = 0;
    const h = (1 << i) - 1;
    let g = 0;
    for (const v of [e, n, r, o])
      for (let w = 0; w < 4; w++) {
        const b = v >>> 8 * w & 255;
        for (let k = 8 / i - 1; k >= 0; k--) {
          const P = b >>> i * k & h, { s0: x, s1: E, s2: S, s3: T } = a[g * l + P];
          c ^= x, u ^= E, f ^= S, d ^= T, g += 1;
        }
      }
    this.s0 = c, this.s1 = u, this.s2 = f, this.s3 = d;
  }
  update(e) {
    pp(this), nn(e), e = $i(e);
    const n = ao(e), r = Math.floor(e.length / Yr), o = e.length % Yr;
    for (let i = 0; i < r; i++)
      this._updateBlock(Nt(n[i * 4 + 0]), Nt(n[i * 4 + 1]), Nt(n[i * 4 + 2]), Nt(n[i * 4 + 3]));
    return o && (f1.set(e.subarray(r * Yr)), this._updateBlock(Nt(bi[0]), Nt(bi[1]), Nt(bi[2]), Nt(bi[3])), Dr(bi)), this;
  }
  destroy() {
    this.destroyed = !0;
    const { t: e } = this;
    for (const n of e)
      n.s0 = 0, n.s1 = 0, n.s2 = 0, n.s3 = 0;
  }
  digestInto(e) {
    pp(this), y7(e, this), this.finished = !0;
    const { s0: n, s1: r, s2: o, s3: i } = this, a = ao(e);
    a[0] = n, a[1] = r, a[2] = o, a[3] = i, Fa || id(a.subarray(0, Yr / 4));
  }
  digest() {
    const e = new Uint8Array(Yr);
    return this.digestInto(e), this.destroy(), e;
  }
}
const gp = /* @__PURE__ */ S7(16, (t, e) => new I7(t, e), (t) => [t.length]), Jc = 16, M7 = 4, Ms = /* @__PURE__ */ new Uint8Array(Jc), O7 = 283;
function z7(t) {
  if (![16, 24, 32].includes(t.length))
    throw new Error('"aes key" expected Uint8Array of length 16/24/32, got length=' + t.length);
}
function sd(t) {
  return t << 1 ^ O7 & -(t >> 7);
}
function vp(t, e) {
  let n = 0;
  for (; e > 0; e >>= 1)
    n ^= t & -(e & 1), t = sd(t);
  return n;
}
const L7 = /* @__PURE__ */ (() => {
  const t = new Uint8Array(256);
  for (let n = 0, r = 1; n < 256; n++, r ^= sd(r))
    t[n] = r;
  const e = new Uint8Array(256);
  e[0] = 99;
  for (let n = 0; n < 255; n++) {
    let r = t[255 - n];
    r |= r << 8, e[t[n]] = (r ^ r >> 4 ^ r >> 5 ^ r >> 6 ^ r >> 7 ^ 99) & 255;
  }
  return Dr(t), e;
})(), R7 = (t) => t << 24 | t >>> 8, ec = (t) => t << 8 | t >>> 24;
function F7(t, e) {
  if (t.length !== 256)
    throw new Error("wrong sbox length");
  const n = new Uint32Array(256).map((u, f) => e(t[f])), r = n.map(ec), o = r.map(ec), i = o.map(ec), a = new Uint32Array(256 * 256), l = new Uint32Array(256 * 256), c = new Uint16Array(256 * 256);
  for (let u = 0; u < 256; u++)
    for (let f = 0; f < 256; f++) {
      const d = u * 256 + f;
      a[d] = n[u] ^ r[f], l[d] = o[u] ^ i[f], c[d] = t[u] << 8 | t[f];
    }
  return { sbox: t, sbox2: c, T0: n, T1: r, T2: o, T3: i, T01: a, T23: l };
}
const h1 = /* @__PURE__ */ F7(L7, (t) => vp(t, 3) << 24 | t << 16 | t << 8 | vp(t, 2)), D7 = /* @__PURE__ */ (() => {
  const t = new Uint8Array(16);
  for (let e = 0, n = 1; e < 16; e++, n = sd(n))
    t[e] = n;
  return t;
})();
function N7(t) {
  nn(t);
  const e = t.length;
  z7(t);
  const { sbox2: n } = h1, r = [];
  (!Fa || !Qi(t)) && r.push(t = $i(t));
  const o = id(ao(t)), i = o.length, a = (c) => Ri(n, c, c, c, c), l = new Uint32Array(e + 28);
  l.set(o);
  for (let c = i; c < l.length; c++) {
    let u = l[c - 1];
    c % i === 0 ? u = a(R7(u)) ^ D7[c / i - 1] : i > 6 && c % i === 4 && (u = a(u)), l[c] = l[c - i] ^ u;
  }
  return Dr(...r), l;
}
function Os(t, e, n, r, o, i) {
  return t[n << 8 & 65280 | r >>> 8 & 255] ^ e[o >>> 8 & 65280 | i >>> 24 & 255];
}
function Ri(t, e, n, r, o) {
  return t[e & 255 | n & 65280] | t[r >>> 16 & 255 | o >>> 16 & 65280] << 16;
}
function mp(t, e, n, r, o) {
  const { sbox2: i, T01: a, T23: l } = h1;
  let c = 0;
  e ^= t[c++], n ^= t[c++], r ^= t[c++], o ^= t[c++];
  const u = t.length / 4 - 2;
  for (let v = 0; v < u; v++) {
    const w = t[c++] ^ Os(a, l, e, n, r, o), b = t[c++] ^ Os(a, l, n, r, o, e), k = t[c++] ^ Os(a, l, r, o, e, n), P = t[c++] ^ Os(a, l, o, e, n, r);
    e = w, n = b, r = k, o = P;
  }
  const f = t[c++] ^ Ri(i, e, n, r, o), d = t[c++] ^ Ri(i, n, r, o, e), h = t[c++] ^ Ri(i, r, o, e, n), g = t[c++] ^ Ri(i, o, e, n, r);
  return { s0: f, s1: d, s2: h, s3: g };
}
function zs(t, e, n, r, o) {
  nn(n, Jc, "nonce"), nn(r), o = E7(r.length, o);
  const i = n, a = ao(i), l = Ra(i), c = ao(r), u = ao(o), f = e ? 0 : 12, d = r.length;
  let h = l.getUint32(f, e);
  for (let v = 0; v + 4 <= c.length; v += 4) {
    const { s0: w, s1: b, s2: k, s3: P } = mp(t, Nt(a[0]), Nt(a[1]), Nt(a[2]), Nt(a[3]));
    u[v + 0] = c[v + 0] ^ Nt(w), u[v + 1] = c[v + 1] ^ Nt(b), u[v + 2] = c[v + 2] ^ Nt(k), u[v + 3] = c[v + 3] ^ Nt(P), h = h + 1 >>> 0, l.setUint32(f, h, e);
  }
  const g = Jc * Math.floor(c.length / M7);
  if (g < d) {
    const { s0: v, s1: w, s2: b, s3: k } = mp(t, Nt(a[0]), Nt(a[1]), Nt(a[2]), Nt(a[3])), P = new Uint32Array([v, w, b, k]);
    id(P);
    const x = b7(P);
    for (let E = g, S = 0; E < d; E++, S++)
      o[E] = r[E] ^ x[S];
    Dr(P);
  }
  return o;
}
function B7(t, e, n, r, o) {
  const i = o ? o.length : 0, a = t.create(n, r.length + i);
  o && a.update(o);
  const l = T7(8 * r.length, 8 * i, e);
  a.update(r), a.update(l);
  const c = a.digest();
  return Dr(l), c;
}
const p1 = /* @__PURE__ */ x7({ blockSize: 16, nonceLength: 12, tagLength: 16, withAAD: !0, varSizeNonce: !0 }, function(e, n, r) {
  if (n.length < 8)
    throw new Error("aes/gcm: invalid nonce length");
  const o = 16;
  function i(l, c, u) {
    const f = B7(gp, !1, l, u, r);
    for (let d = 0; d < c.length; d++)
      f[d] ^= c[d];
    return f;
  }
  function a() {
    const l = N7(e), c = Ms.slice(), u = Ms.slice();
    if (zs(l, !1, u, u, c), n.length === 12)
      u.set(n);
    else {
      const d = Ms.slice();
      Ra(d).setBigUint64(8, BigInt(n.length * 8), !1);
      const g = gp.create(c).update(n).update(d);
      g.digestInto(u), g.destroy();
    }
    const f = zs(l, !1, u, Ms);
    return { xk: l, authKey: c, counter: u, tagMask: f };
  }
  return {
    encrypt(l) {
      const { xk: c, authKey: u, counter: f, tagMask: d } = a(), h = new Uint8Array(l.length + o), g = [c, u, f, d];
      Qi(l) || g.push(l = $i(l)), zs(c, !1, f, l, h.subarray(0, l.length));
      const v = i(u, d, h.subarray(0, h.length - o));
      return g.push(v), h.set(v, l.length), Dr(...g), h;
    },
    decrypt(l) {
      const { xk: c, authKey: u, counter: f, tagMask: d } = a(), h = [c, u, d, f];
      Qi(l) || h.push(l = $i(l));
      const g = l.subarray(0, -o), v = l.subarray(-o), w = i(u, d, g);
      if (h.push(w), !k7(w, v))
        throw Dr(...h), new Error("aes-gcm: invalid tag");
      const b = zs(c, !1, f, g);
      return Dr(...h), b;
    }
  };
});
function _p(t) {
  return t instanceof Uint8Array || ArrayBuffer.isView(t) && t.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in t && t.BYTES_PER_ELEMENT === 1;
}
const Vc = (t) => t ? `"${t}" ` : "";
function Gc(t, e = "") {
  if (typeof t != "number")
    throw new TypeError(Vc(e) + "expected number, got " + typeof t);
  if (!Number.isSafeInteger(t) || t < 0)
    throw new RangeError(Vc(e) + "expected integer >= 0, got " + t);
  return t;
}
function es(t, e, n = "") {
  if (_p(t) && e === void 0)
    return t;
  const r = _p(t), o = "", i = r ? `length=${t.length}` : `type=${typeof t}`, a = Vc(n) + "expected Uint8Array" + o + ", got " + i;
  throw r ? new RangeError(a) : new TypeError(a);
}
function ad(t) {
  if (typeof t != "function" || typeof t.create != "function")
    throw new TypeError("expected hash wrapped by utils.createHasher");
  if (Gc(t.outputLen), Gc(t.blockLen), t.outputLen < 1 || t.blockLen < 1)
    throw new Error("hash blockLen / outputLen must be >= 1");
}
const j7 = (t, e) => {
  if (t === null || typeof t != "object" || Array.isArray(t))
    throw new TypeError((e === "object" ? "" : `"${e}" `) + "expected object, got type=" + typeof t);
}, yp = (t, e) => {
  j7(t, e);
  const n = Object.getPrototypeOf(t);
  if (n !== Object.prototype && n !== null)
    throw new TypeError(`"${e}" expected plain object`);
  if (Object.hasOwn(t, "__proto__"))
    throw new TypeError(`"${e}.__proto__" is not allowed`);
};
function pa(t, e = !0) {
  if (t.destroyed)
    throw new Error("hash was destroyed");
  if (e && t.finished)
    throw new Error("digest() was already called");
}
function g1(t, e) {
  es(t, void 0, "output");
  const n = e.outputLen;
  if (!(t.length >= n))
    throw new RangeError('"output" expected length >= ' + n);
}
function to(...t) {
  for (let e = 0; e < t.length; e++)
    t[e].fill(0);
}
function tc(t) {
  return new DataView(t.buffer, t.byteOffset, t.byteLength);
}
function Jn(t, e) {
  return t << 32 - e | t >>> e;
}
function U7(t, e, n = "opts") {
  return yp(t, "defaults"), e !== void 0 && yp(e, n), Object.assign(/* @__PURE__ */ Object.create(null), t, e);
}
function H7(t, e = {}) {
  if (typeof t != "function")
    throw new TypeError('"hashCons" expected function, got type=' + typeof t);
  e = U7({}, e, "info");
  const n = (o, i) => t(i).update(o).digest(), r = t(void 0);
  return n.outputLen = r.outputLen, n.blockLen = r.blockLen, n.canXOF = r.canXOF, n.create = (o) => t(o), Object.assign(n, e), Object.freeze(n);
}
const W7 = (t) => ({
  // Current NIST hashAlgs suffixes used here fit in one DER subidentifier octet.
  // Larger suffix values would need base-128 OID encoding and a different length byte.
  oid: Uint8Array.from([6, 9, 96, 134, 72, 1, 101, 3, 4, 2, t])
});
class bp {
  oHash;
  iHash;
  blockLen;
  outputLen;
  canXOF = !1;
  finished = !1;
  destroyed = !1;
  constructor(e, n) {
    if (ad(e), es(n, void 0, "key"), this.iHash = e.create(), typeof this.iHash.update != "function")
      throw new Error("expected Hash instance");
    this.blockLen = this.iHash.blockLen, this.outputLen = this.iHash.outputLen;
    const r = this.blockLen, o = new Uint8Array(r);
    o.set(n.length > r ? e.create().update(n).digest() : n);
    for (let i = 0; i < o.length; i++)
      o[i] ^= 54;
    this.iHash.update(o), this.oHash = e.create();
    for (let i = 0; i < o.length; i++)
      o[i] ^= 106;
    this.oHash.update(o), to(o);
  }
  update(e) {
    return pa(this), this.iHash.update(e), this;
  }
  digestInto(e) {
    pa(this), g1(e, this), this.finished = !0;
    const n = e.subarray(0, this.outputLen);
    this.iHash.digestInto(n), this.oHash.update(n), this.oHash.digestInto(n), this.destroy();
  }
  digest() {
    const e = new Uint8Array(this.oHash.outputLen);
    return this.digestInto(e), e;
  }
  _cloneInto(e) {
    e ||= Object.create(Object.getPrototypeOf(this), {});
    const { oHash: n, iHash: r, finished: o, destroyed: i, blockLen: a, outputLen: l, canXOF: c } = this;
    return e = e, e.finished = o, e.destroyed = i, e.blockLen = a, e.outputLen = l, e.canXOF = c, e.oHash = n._cloneInto(e.oHash), e.iHash = r._cloneInto(e.iHash), e;
  }
  clone() {
    return this._cloneInto();
  }
  destroy() {
    this.destroyed = !0, this.oHash.destroy(), this.iHash.destroy();
  }
}
const ld = /* @__PURE__ */ (() => {
  const t = ((e, n, r) => new bp(e, n).update(r).digest());
  return t.create = (e, n) => new bp(e, n), t;
})(), wi = /* @__PURE__ */ Uint8Array.of(0), Z7 = /* @__PURE__ */ Uint8Array.of();
function K7(t, e, n, r = 32, o) {
  ad(t), Gc(r, "length"), es(e, void 0, "prk");
  const i = t.outputLen;
  if (e.length < i)
    throw new Error('"prk" must be at least HashLen octets');
  if (r > 255 * i)
    throw new Error("Length must be <= 255*HashLen");
  const a = Math.ceil(r / i);
  if (n === void 0 ? n = Z7 : es(n, void 0, "info"), !a)
    return o && to(e), new Uint8Array();
  const l = o && a === 1 ? e : new Uint8Array(a * i), { iHash: c, oHash: u } = ld.create(t, e), f = o ? e : new Uint8Array(i), d = a > 1 ? o?.iHash || t.create() : void 0;
  for (let g = 0; g < a - 1; g++) {
    wi[0] = g + 1;
    const v = c._cloneInto(d);
    g && v.update(f), v.update(n).update(wi).digestInto(f), u._cloneInto(d).update(f).digestInto(f), l.set(f, i * g);
  }
  if (wi[0] = a, a > 1 && c.update(f), c.update(n).update(wi).digestInto(f), u.update(f).digestInto(f), l.set(f, i * (a - 1)), c.destroy(), u.destroy(), d?.destroy(), f !== l && to(f), to(wi), r === l.length)
    return l;
  const h = l.slice(0, r);
  return to(l), h;
}
const cd = (t, e, n, r, o) => {
  ad(t), n === void 0 && (n = new Uint8Array(t.outputLen));
  const i = ld.create(t, n).update(e);
  return K7(t, i.digest(), r, o, i);
}, J7 = (t) => t / 2 ** 32 | 0, V7 = (t) => t >>> 0;
function G7(t, e, n, r) {
  const o = J7(n), i = V7(n);
  t.setUint32(e, r ? i : o, r), t.setUint32(e + 4, r ? o : i, r);
}
function q7(t, e, n) {
  return t & e ^ ~t & n;
}
function Y7(t, e, n) {
  return t & e ^ t & n ^ e & n;
}
class X7 {
  blockLen;
  outputLen;
  canXOF = !1;
  padOffset;
  isLE;
  // For partial updates less than block size
  buffer;
  view;
  finished = !1;
  length = 0;
  pos = 0;
  destroyed = !1;
  constructor(e, n, r, o) {
    this.blockLen = e, this.outputLen = n, this.padOffset = r, this.isLE = o, this.buffer = new Uint8Array(e), this.view = tc(this.buffer);
  }
  update(e) {
    pa(this), es(e);
    const { view: n, buffer: r, blockLen: o } = this, i = e.length;
    let a = !1;
    for (let l = 0; l < i; ) {
      const c = Math.min(o - this.pos, i - l);
      if (c === o) {
        const u = tc(e);
        for (; o <= i - l; l += o)
          this.process(u, l);
        a = !0;
        continue;
      }
      r.set(l === 0 && c === i ? e : e.subarray(l, l + c), this.pos), this.pos += c, l += c, this.pos === o && (this.process(n, 0), this.pos = 0, a = !0);
    }
    return this.length += e.length, a && this.roundClean(), this;
  }
  digestInto(e) {
    pa(this), g1(e, this), this.finished = !0;
    const { buffer: n, view: r, blockLen: o, isLE: i } = this;
    let { pos: a } = this;
    n[a++] = 128, n.fill(0, a), this.padOffset > o - a && (this.process(r, 0), n.fill(0)), G7(r, o - 8, this.length * 8, i), this.process(r, 0), this.roundClean();
    const l = e === n ? r : tc(e), c = this.outputLen, u = c / 4, f = this.get();
    if (c % 4 || u > f.length)
      throw new Error("invalid outputLen");
    for (let d = 0; d < u; d++)
      l.setUint32(4 * d, f[d], i);
  }
  digest() {
    const { buffer: e, outputLen: n } = this;
    this.digestInto(e);
    const r = e.slice(0, n);
    return this.destroy(), r;
  }
  _cloneIntoMeta(e) {
    const { buffer: n, length: r, finished: o, destroyed: i, pos: a } = this;
    return e.destroyed = i, e.finished = o, e.length = r, e.pos = a, a && e.buffer.set(n), e;
  }
  clone() {
    return this._cloneInto();
  }
}
const Q7 = /* @__PURE__ */ Uint32Array.from([
  1779033703,
  3144134277,
  1013904242,
  2773480762,
  1359893119,
  2600822924,
  528734635,
  1541459225
]), $7 = /* @__PURE__ */ Uint32Array.from([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]), Pr = /* @__PURE__ */ new Uint32Array(64);
class eE extends X7 {
  // We cannot use array here since array allows indexing by variable
  // which means optimizer/compiler cannot use registers.
  // Numeric initializers matter: starting the fields as `undefined` changes
  // V8's field representation and makes sha256 3x slower (measured).
  A = 0;
  B = 0;
  C = 0;
  D = 0;
  E = 0;
  F = 0;
  G = 0;
  H = 0;
  constructor(e, n) {
    super(64, e, 8, !1), this.A = n[0] | 0, this.B = n[1] | 0, this.C = n[2] | 0, this.D = n[3] | 0, this.E = n[4] | 0, this.F = n[5] | 0, this.G = n[6] | 0, this.H = n[7] | 0;
  }
  get() {
    const { A: e, B: n, C: r, D: o, E: i, F: a, G: l, H: c } = this;
    return [e, n, r, o, i, a, l, c];
  }
  // prettier-ignore
  set(e, n, r, o, i, a, l, c) {
    this.A = e | 0, this.B = n | 0, this.C = r | 0, this.D = o | 0, this.E = i | 0, this.F = a | 0, this.G = l | 0, this.H = c | 0;
  }
  _cloneInto(e) {
    return (e ||= new this.constructor()).set(...this.get()), this._cloneIntoMeta(e);
  }
  process(e, n) {
    for (let d = 0; d < 16; d++, n += 4)
      Pr[d] = e.getUint32(n, !1);
    for (let d = 16; d < 64; d++) {
      const h = Pr[d - 15], g = Pr[d - 2], v = Jn(h, 7) ^ Jn(h, 18) ^ h >>> 3, w = Jn(g, 17) ^ Jn(g, 19) ^ g >>> 10;
      Pr[d] = w + Pr[d - 7] + v + Pr[d - 16] | 0;
    }
    let { A: r, B: o, C: i, D: a, E: l, F: c, G: u, H: f } = this;
    for (let d = 0; d < 64; d++) {
      const h = Jn(l, 6) ^ Jn(l, 11) ^ Jn(l, 25), g = f + h + q7(l, c, u) + $7[d] + Pr[d] | 0, w = (Jn(r, 2) ^ Jn(r, 13) ^ Jn(r, 22)) + Y7(r, o, i) | 0;
      f = u, u = c, c = l, l = a + g | 0, a = i, i = o, o = r, r = g + w | 0;
    }
    r = r + this.A | 0, o = o + this.B | 0, i = i + this.C | 0, a = a + this.D | 0, l = l + this.E | 0, c = c + this.F | 0, u = u + this.G | 0, f = f + this.H | 0, this.set(r, o, i, a, l, c, u, f);
  }
  roundClean() {
    to(Pr);
  }
  destroy() {
    this.destroyed = !0, this.set(0, 0, 0, 0, 0, 0, 0, 0), to(this.buffer);
  }
}
class tE extends eE {
  constructor() {
    super(32, Q7);
  }
}
const Da = /* @__PURE__ */ H7(
  () => new tE(),
  /* @__PURE__ */ W7(1)
), Fi = "room", v1 = "drawnosaurus-live-v1", Yo = 32, Nr = 12, ud = 1, nE = "hydrawn-store-write-v1", rE = "hydrawn-store-picture-v1", ga = new TextEncoder();
function oE() {
  const t = new Uint8Array(Yo);
  return crypto.getRandomValues(t), t;
}
function m1(t, e = "") {
  const n = ts(t), r = new URLSearchParams(S1(e));
  r.delete(Fi), r.set(Fi, n);
  const o = [];
  let i = null;
  for (const [l, c] of r.entries()) {
    if (l === Fi) {
      i = c;
      continue;
    }
    o.push(`${encodeURIComponent(l)}=${encodeURIComponent(c)}`);
  }
  if (i === null)
    throw new Error("room key missing after format");
  return `#${[...o, `${Fi}=${i}`].join("&")}`;
}
function _1(t) {
  const n = new URLSearchParams(S1(t)).get(Fi);
  if (!n) return null;
  try {
    const r = qc(n);
    return r.byteLength !== Yo ? null : r;
  } catch {
    return null;
  }
}
const iE = "drawnosaurus:roomKey:", Na = () => globalThis.crypto?.subtle ?? void 0;
async function sE(t) {
  const e = ga.encode(`drawnosaurus-board:${t}`), n = ga.encode(`${v1}:board-room`), r = Na();
  if (!r)
    return cd(Da, e, new Uint8Array(), n, Yo);
  const o = await r.importKey("raw", e, "HKDF", !1, ["deriveBits"]), i = await r.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: n },
    o,
    Yo * 8
  );
  return new Uint8Array(i);
}
function aE(t, e) {
  if (!(typeof localStorage > "u" || !t))
    try {
      localStorage.setItem(`${iE}${t}`, ts(e));
    } catch {
    }
}
function lE(t, e) {
  const n = m1(e, t.hash);
  typeof history < "u" && history.replaceState(null, "", `${t.pathname}${t.search}${n}`);
}
async function cE(t, e) {
  const n = await sE(t);
  aE(t, n);
  const r = _1(e.hash);
  return (!r || !uE(r, n)) && lE(e, n), n;
}
function uE(t, e) {
  if (t.byteLength !== e.byteLength) return !1;
  let n = 0;
  for (let r = 0; r < t.byteLength; r++) n |= t[r] ^ e[r];
  return n === 0;
}
async function y1(t, e = Na() ?? null) {
  if (t.byteLength !== Yo)
    throw new Error(`room key must be ${Yo} bytes`);
  const n = ga.encode(v1);
  if (!e)
    return { engine: "fallback", key: cd(Da, t, new Uint8Array(), n, 32) };
  const r = Zr(t), o = await e.importKey("raw", r, "HKDF", !1, ["deriveKey"]), i = await e.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: n },
    o,
    { name: "AES-GCM", length: 256 },
    !1,
    ["encrypt", "decrypt"]
  );
  return { engine: "webcrypto", subtle: e, key: i };
}
async function b1(t, e, n) {
  return t.engine === "fallback" ? p1(t.key, e).encrypt(n) : new Uint8Array(
    await t.subtle.encrypt(
      { name: "AES-GCM", iv: Zr(e) },
      t.key,
      Zr(n)
    )
  );
}
async function w1(t, e, n) {
  try {
    return t.engine === "fallback" ? p1(t.key, e).decrypt(n) : new Uint8Array(
      await t.subtle.decrypt(
        { name: "AES-GCM", iv: Zr(e) },
        t.key,
        Zr(n)
      )
    );
  } catch {
    return null;
  }
}
async function dE(t, e) {
  const n = crypto.getRandomValues(new Uint8Array(Nr));
  return {
    v: ud,
    iv: ts(n),
    ct: ts(await b1(t, n, e))
  };
}
async function fE(t, e) {
  if (e.v !== ud || !e.iv || !e.ct)
    return null;
  let n, r;
  try {
    n = qc(e.iv), r = qc(e.ct);
  } catch {
    return null;
  }
  return n.byteLength !== Nr || r.byteLength === 0 ? null : w1(t, n, r);
}
async function wp(t, e) {
  const n = crypto.getRandomValues(new Uint8Array(Nr)), r = await b1(t, n, e), o = new Uint8Array(Nr + r.byteLength);
  return o.set(n), o.set(r, Nr), o;
}
async function kp(t, e) {
  return e.byteLength < Nr + 16 ? null : w1(t, e.subarray(0, Nr), e.subarray(Nr));
}
async function k1(t, e, n) {
  const r = ga.encode(e);
  if (!n) return cd(Da, t, new Uint8Array(), r, 32);
  const o = await n.importKey("raw", Zr(t), "HKDF", !1, ["deriveBits"]), i = await n.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: r },
    o,
    256
  );
  return new Uint8Array(i);
}
async function hE(t, e = Na() ?? null) {
  return ts(await k1(t, nE, e));
}
async function pE(t, e, n = Na() ?? null) {
  const r = await k1(t, rE, n);
  let o;
  if (n) {
    const i = await n.importKey(
      "raw",
      Zr(r),
      { name: "HMAC", hash: "SHA-256" },
      !1,
      ["sign"]
    );
    o = new Uint8Array(await n.sign("HMAC", i, Zr(e)));
  } else
    o = ld(Da, r, e);
  return Array.from(o.subarray(0, 16), (i) => i.toString(16).padStart(2, "0")).join("");
}
function Sp(t) {
  if (!t || typeof t != "object") return !1;
  const e = t;
  return e.v === ud && typeof e.iv == "string" && typeof e.ct == "string";
}
function S1(t) {
  return t.startsWith("#") ? t.slice(1) : t;
}
function Zr(t) {
  const e = new Uint8Array(t.byteLength);
  return e.set(t), e.buffer;
}
function ts(t) {
  let e = "";
  for (const n of t)
    e += String.fromCharCode(n);
  return btoa(e).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function qc(t) {
  if (!/^[A-Za-z0-9_-]*$/.test(t))
    throw new Error("invalid base64url");
  const e = t + "=".repeat((4 - t.length % 4) % 4), n = atob(e.replace(/-/g, "+").replace(/_/g, "/")), r = new Uint8Array(n.length);
  for (let o = 0; o < n.length; o++)
    r[o] = n.charCodeAt(o);
  return r;
}
const gE = new TextEncoder(), vE = new TextDecoder(), mE = 45e3, _E = 1e4, yE = 15e3, bE = 500, wE = 15e3, kE = "dev", SE = 5e3, xE = 1e4, EE = 256 * 1024;
function TE() {
  if (typeof window > "u")
    return {
      clientId: "ssr",
      name: "Guest",
      color: "#1971c2",
      shape: Fr,
      chosen: !1
    };
  const t = `user_${Math.random().toString(36).slice(2, 11)}`, e = Hc(Li());
  if (e) return { clientId: t, ...e, chosen: !0 };
  let n = sessionStorage.getItem("drawnosaurus:userName");
  n || (n = `Dino ${Math.floor(Math.random() * 900 + 100)}`, sessionStorage.setItem("drawnosaurus:userName", n));
  const r = Math.abs(t.split("").reduce((o, i) => o + i.charCodeAt(0), 0)) % so.length;
  return {
    clientId: t,
    name: n,
    color: so[r] ?? "#1971c2",
    shape: Fr,
    chosen: !1
  };
}
function nc(t) {
  return t === Fr ? {} : { shape: t };
}
function Ls(t) {
  return {
    name: si(t.name) || "Guest",
    color: od(t.color, "#1971c2"),
    shape: a1(t.shape)
  };
}
class CE {
  /**
   * @param roomKey When set, every frame is AES-GCM sealed and plaintext inbound is
   * dropped (no downgrade). When null, frames stay JSON plaintext for unkeyed URLs.
   */
  constructor(e, n = null) {
    this.slug = e, this.roomKey = n;
  }
  slug;
  profile = TE();
  ws = null;
  peers = /* @__PURE__ */ new Map();
  listeners = [];
  stateListeners = [];
  /** What this client holds, repeated on every join and heartbeat. */
  claims = {};
  /** The slide this client is presenting, repeated with its presence; `undefined` when
   *  not presenting — `null` is the one slide of a frame-less board. */
  presenting;
  heartbeatTimer = null;
  /**
   * Frames go out in the order they were sent. Sealing is asynchronous, and two seals
   * in flight can finish in either order — a gesture's preview arriving after its end
   * would leave a shape frozen mid-move on everyone else's screen.
   */
  outbound = Promise.resolve();
  /** And frames are handled in the order they arrived, for the same reason. */
  inbound = Promise.resolve();
  patchListeners = [];
  statusListeners = [];
  joinListeners = [];
  storedListeners = [];
  /** True once AUTH+SUBSCRIBE have completed for the current socket. */
  sessionReady = !1;
  roomKey;
  intentionalClose = !1;
  reconnectAttempt = 0;
  reconnectTimer = null;
  peerSweepTimer = null;
  status = "disconnected";
  preferredUrl;
  sync = null;
  /** The server's name for this client's connection (`AUTH_OK.conn_id` or a relay welcome). */
  socketId;
  linkTimer = null;
  /** When the ping in flight was sent, and when anything was last heard. */
  pingSentAt = 0;
  heardAt = 0;
  /** Whether this server answers pings at all: an older one does not. */
  answersPings = !1;
  /** Outbound frames queued until AUTH+SUBSCRIBE completes. */
  pendingOutbound = [];
  /** Cursor pacing in a crowded room (`roomPacing.ts`): the last one sent, the one waiting. */
  cursorSentAt = 0;
  cursorWaiting = null;
  cursorTimer = null;
  /** The answer to a join, waiting its turn in a crowded room. */
  presenceTimer = null;
  /** Cursor moves heard since the page was last told, in a crowded room. */
  peersFrame = null;
  get encrypted() {
    return this.roomKey !== null;
  }
  get connectionStatus() {
    return this.status;
  }
  /**
   * The network is back: try now rather than at the end of a backoff that may have grown
   * to fifteen seconds while it was gone.
   */
  onOnline = () => {
    this.intentionalClose || this.ws || (this.reconnectTimer && (clearTimeout(this.reconnectTimer), this.reconnectTimer = null), this.reconnectAttempt = 0, this.openSocket());
  };
  setRoomKey(e) {
    this.roomKey = e;
  }
  /** How to bring someone who joins up to date, and to be brought up to date on joining. */
  setSceneSync(e) {
    this.sync = e;
  }
  connect(e) {
    typeof window > "u" || (this.intentionalClose = !1, this.preferredUrl = e, window.addEventListener("online", this.onOnline), this.openSocket(), this.peerSweepTimer || (this.peerSweepTimer = setInterval(() => this.sweepStalePeers(), _E)), this.heartbeatTimer || (this.heartbeatTimer = setInterval(() => this.sendPresence(), yE)), this.linkTimer || (this.linkTimer = setInterval(() => this.checkLink(), SE)));
  }
  openSocket() {
    if (this.ws) return;
    const e = this.preferredUrl ?? this.defaultWsUrl();
    this.sessionReady = !1, this.setStatus("connecting");
    try {
      const n = new WebSocket(e);
      this.ws = n, this.socketId = void 0, this.answersPings = !1, this.pingSentAt = 0, n.onopen = () => {
        this.ws === n && (this.reconnectAttempt = 0, this.heardAt = Date.now(), n.send(f7(d3() || kE)));
      }, n.onmessage = (r) => {
        this.ws === n && (this.heardAt = Date.now(), this.onServerFrame(r.data));
      }, n.onclose = () => {
        this.ws === n && this.lost();
      }, n.onerror = () => {
      };
    } catch {
      this.sessionReady = !1, this.ws = null, this.setStatus("disconnected"), this.intentionalClose || this.scheduleReconnect();
    }
  }
  async onServerFrame(e) {
    if (this.isPong(e)) {
      this.answersPings = !0;
      return;
    }
    let n;
    try {
      n = JSON.parse(e);
    } catch {
      return;
    }
    if (v7(n)) {
      const o = n.conn_id;
      typeof o == "string" && (this.socketId = o), this.ws?.send(h7(this.slug));
      return;
    }
    if (m7(n)) {
      this.sessionReady = !0, this.setStatus("connected"), this.flushPendingOutbound();
      const o = {
        type: "join",
        clientId: this.profile.clientId,
        name: this.profile.name,
        color: this.profile.color,
        ...nc(this.profile.shape)
      };
      this.sync && (o.have = this.sync.inventory()), this.send(o), this.sendPresence();
      return;
    }
    if (this.handleControl(n)) return;
    const r = g7(n);
    r !== null && await this.receivePayload(r);
  }
  /** The link is gone: forget who was here, say so, and try again. */
  lost() {
    this.sessionReady = !1, this.ws = null, this.peers.size > 0 && (this.peers.clear(), this.notifyPeers(), this.notifyState()), this.setStatus("disconnected"), this.intentionalClose || this.scheduleReconnect();
  }
  /** Pings, and gives up on a link that has stopped answering — see `pingFrame`. */
  checkLink() {
    const e = this.ws;
    if (!e || !this.sessionReady || e.readyState !== WebSocket.OPEN) return;
    const n = Date.now(), r = this.pingSentAt > this.heardAt;
    if (r && this.answersPings && n - this.pingSentAt >= xE) {
      e.onopen = e.onmessage = e.onclose = e.onerror = null;
      try {
        e.close();
      } catch {
      }
      this.lost();
      return;
    }
    r || (e.send(p7()), this.pingSentAt = n);
  }
  isPong(e) {
    if (e === '{"type":"pong"}') return !0;
    try {
      const n = JSON.parse(e);
      return n.type === "PONG" || n.type === "pong";
    } catch {
      return !1;
    }
  }
  scheduleReconnect() {
    if (this.reconnectTimer || this.intentionalClose) return;
    const e = Math.min(bE * 2 ** this.reconnectAttempt, wE);
    this.reconnectAttempt += 1, this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null, this.openSocket();
    }, e);
  }
  setStatus(e) {
    if (this.status !== e) {
      this.status = e;
      for (const n of this.statusListeners) n(e);
    }
  }
  defaultWsUrl() {
    return d7(u3(), window.location.href);
  }
  /**
   * `tool`/`down` ride along only for the laser (`DrawSurface` passes them while it is
   * the active tool): an ordinary cursor's wire payload is exactly what it was before
   * either existed, which is what keeps this additive rather than a format bump.
   */
  sendCursor(e, n, r = "pointer", o = !1) {
    const i = {
      type: "cursor",
      clientId: this.profile.clientId,
      name: this.profile.name,
      color: this.profile.color,
      ...nc(this.profile.shape),
      x: e,
      y: n,
      ...r === "laser" ? { tool: r, down: o } : {}
    }, a = r === "laser" ? 0 : this.cursorSentAt + c1(this.peers.size) - Date.now();
    if (a <= 0) {
      this.clearCursorTimer(), this.cursorSentAt = Date.now(), this.send(i);
      return;
    }
    this.cursorWaiting = i, this.cursorTimer ??= setTimeout(() => {
      this.cursorTimer = null;
      const l = this.cursorWaiting;
      this.cursorWaiting = null, l && (this.cursorSentAt = Date.now(), this.send(l));
    }, a);
  }
  clearCursorTimer() {
    this.cursorTimer && clearTimeout(this.cursorTimer), this.cursorTimer = null, this.cursorWaiting = null;
  }
  /**
   * The person renamed themselves, or chose another colour or cursor: the others are told
   * at once, with presence, and every frame from here on carries it.
   */
  setProfile(e) {
    const n = Ls(e);
    this.profile.name = n.name, this.profile.color = n.color, this.profile.shape = n.shape, this.profile.chosen = !0, this.sendPresence();
  }
  /** Tells `to`, who joined, that the online copy now has what this client had. */
  sendStored(e) {
    this.send({ type: "stored", clientId: this.profile.clientId, to: e });
  }
  sendPatch(e) {
    this.send({
      type: "patch",
      clientId: this.profile.clientId,
      patch: e
    });
  }
  /** Says what this client now holds, and keeps saying it — see `PRESENCE_HEARTBEAT_MS`. */
  setClaims(e) {
    this.claims = e, this.sendPresence();
  }
  get ownClaims() {
    return this.claims;
  }
  sendPresence() {
    this.presenceTimer && (clearTimeout(this.presenceTimer), this.presenceTimer = null);
    const e = {
      type: "presence",
      clientId: this.profile.clientId,
      name: this.profile.name,
      color: this.profile.color,
      ...nc(this.profile.shape),
      claims: this.claims
    };
    this.socketId && (e.socket = this.socketId), this.send(e), this.presenting !== void 0 && this.sendPresentFrame(this.presenting);
  }
  sendPreview(e) {
    this.send({ type: "preview", clientId: this.profile.clientId, elements: e });
  }
  sendPreviewEnd() {
    this.send({ type: "preview-end", clientId: this.profile.clientId });
  }
  /** Announces the slide now showing — the frame's id, or `null` for a frame-less
   *  board's one slide. Call again on every slide change; see `presentation.ts`. */
  sendPresent(e) {
    this.presenting = e, this.sendPresentFrame(e);
  }
  sendPresentFrame(e) {
    this.send({
      type: "present",
      clientId: this.profile.clientId,
      name: this.profile.name,
      color: this.profile.color,
      frameId: e
    });
  }
  sendPresentEnd() {
    this.presenting = void 0, this.send({ type: "present-end", clientId: this.profile.clientId });
  }
  send(e) {
    const n = this.ws;
    if (!n || !this.sessionReady || n.readyState !== WebSocket.OPEN)
      return (e.type === "join" || e.type === "leave" || e.type === "cursor" || e.type === "presence") && (this.pendingOutbound = this.pendingOutbound.filter((o) => o.type !== e.type)), this.pendingOutbound.push(e), this.pendingOutbound.length > 64 && (this.pendingOutbound = this.pendingOutbound.slice(-48)), Promise.resolve();
    if ((e.type === "cursor" || e.type === "preview") && n.bufferedAmount > EE)
      return Promise.resolve();
    const r = this.encodeOutbound(e);
    return this.outbound = this.outbound.then(async () => {
      const o = await r;
      if (o === null || n.readyState !== WebSocket.OPEN || !this.sessionReady) return;
      let i;
      try {
        i = JSON.parse(o);
      } catch {
        return;
      }
      n.send(hp(this.slug, e.type, i));
    }), this.outbound;
  }
  async flushPendingOutbound() {
    const e = this.pendingOutbound;
    this.pendingOutbound = [];
    for (const n of e)
      await this.send(n);
  }
  /**
   * Collab payload as it appears inside PUBLISH / EVENT (object, not a double-encoded string).
   * Tests stringify this to assert ciphertext has no plaintext markers.
   */
  async encodeOutbound(e) {
    const n = await this.encodePayload(e);
    return n === null ? null : JSON.stringify(n);
  }
  async encodePayload(e) {
    if (!this.roomKey) return e;
    try {
      return await dE(this.roomKey, gE.encode(JSON.stringify(e)));
    } catch {
      return null;
    }
  }
  /** Accept a collab payload (sealed envelope or plaintext message). */
  async receiveFrame(e) {
    if (this.isPong(e)) {
      this.answersPings = !0;
      return;
    }
    let n;
    try {
      n = JSON.parse(e);
    } catch {
      return;
    }
    this.handleControl(n) || await this.receivePayload(n);
  }
  async receivePayload(e) {
    if (this.roomKey) {
      if (!Sp(e))
        return;
      const n = fE(this.roomKey, e).catch(() => null), r = this.inbound.then(async () => {
        const o = await n;
        if (o)
          try {
            const i = JSON.parse(vE.decode(o));
            this.handleMessage(i);
          } catch {
          }
      });
      return this.inbound = r, r;
    }
    Sp(e) || this.handleMessage(e);
  }
  /** `welcome` and `gone` — from a test relay, or mirrored when AUTH_OK names the socket. */
  handleControl(e) {
    if (typeof e != "object" || e === null || "clientId" in e) return !1;
    const { type: n, socket: r } = e;
    if (typeof r != "string") return !1;
    if (n === "welcome")
      return this.socketId = r, this.sendPresence(), !0;
    if (n === "gone") {
      let o = !1;
      for (const [i, a] of this.peers)
        a.socket === r && (this.peers.delete(i), o = !0);
      return o && (this.notifyPeers(), this.notifyState()), !0;
    }
    return !1;
  }
  handleMessage(e) {
    if (e.clientId !== this.profile.clientId)
      if (e.type === "cursor") {
        const n = e.tool === "laser" || this.peers.get(e.clientId)?.tool === "laser";
        this.upsertPeer(e.clientId, {
          ...Ls(e),
          x: e.x,
          y: e.y,
          pointed: !0,
          tool: e.tool ?? "pointer",
          down: e.down ?? !1
        }), n || this.peers.size <= mo ? this.notifyPeers() : this.notifyPeersSoon();
      } else if (e.type === "join") {
        const n = l7(this.profile.clientId, e.clientId, this.peers.keys());
        this.upsertPeer(e.clientId, xp(Ls(e), e.socket)), this.notifyPeers(), this.notifyState(), this.answerWithPresence(), n && e.have && this.sync && this.send({
          type: "sync",
          clientId: this.profile.clientId,
          to: e.clientId,
          elements: this.sync.missing(e.have),
          have: this.sync.inventory()
        }), this.joinListeners.forEach((r) => r(e.clientId, n));
      } else if (e.type === "sync") {
        if (e.to !== this.profile.clientId) return;
        if (Array.isArray(e.elements) && e.elements.length > 0) {
          const n = { elements: e.elements };
          this.patchListeners.forEach((r) => r(n));
        }
        if (e.have && this.sync) {
          const n = this.sync.missing(e.have);
          n.length > 0 && this.sendPatch({ elements: n });
        }
      } else if (e.type === "presence")
        this.upsertPeer(
          e.clientId,
          xp({ ...Ls(e), claims: e.claims ?? {} }, e.socket)
        ), this.notifyPeers(), this.notifyState();
      else if (e.type === "preview") {
        if (!Array.isArray(e.elements)) return;
        this.upsertPeer(e.clientId, { preview: e.elements }), this.notifyState();
      } else if (e.type === "preview-end") {
        const n = this.peers.get(e.clientId);
        if (!n?.preview) return;
        delete n.preview, this.notifyState();
      } else if (e.type === "present") {
        if (e.frameId !== null && typeof e.frameId != "string") return;
        this.upsertPeer(e.clientId, {
          name: si(e.name) || "Guest",
          color: od(e.color, "#1971c2"),
          presenting: e.frameId
        }), this.notifyState();
      } else if (e.type === "present-end") {
        const n = this.peers.get(e.clientId);
        if (n?.presenting === void 0) return;
        delete n.presenting, this.notifyState();
      } else e.type === "patch" ? this.patchListeners.forEach((n) => n(e.patch)) : e.type === "stored" ? e.to === this.profile.clientId && this.storedListeners.forEach((n) => n(e.clientId)) : e.type === "leave" && (this.peers.delete(e.clientId), this.notifyPeers(), this.notifyState());
  }
  /** Updates what is known of a peer, meeting them first if need be. Any word from them is a sign of life. */
  upsertPeer(e, n) {
    const o = this.peers.get(e) ?? {
      clientId: e,
      name: "Guest",
      color: "#1971c2",
      x: 0,
      y: 0,
      lastActive: 0,
      claims: {}
    };
    Object.assign(o, n, { lastActive: Date.now() }), this.peers.set(e, o);
  }
  sweepStalePeers() {
    const e = Date.now() - mE;
    let n = !1;
    for (const [r, o] of this.peers)
      o.lastActive < e && (this.peers.delete(r), n = !0);
    n && (this.notifyPeers(), this.notifyState());
  }
  onPeers(e) {
    return this.listeners.push(e), e(Array.from(this.peers.values())), () => {
      this.listeners = this.listeners.filter((n) => n !== e);
    };
  }
  /**
   * Called when what a peer holds or is doing changes — not on every cursor move, which
   * `onPeers` reports sixty times a second and which the engine has no use for.
   */
  onPeerState(e) {
    return this.stateListeners.push(e), e(Array.from(this.peers.values())), () => {
      this.stateListeners = this.stateListeners.filter((n) => n !== e);
    };
  }
  onRemotePatch(e) {
    return this.patchListeners.push(e), () => {
      this.patchListeners = this.patchListeners.filter((n) => n !== e);
    };
  }
  /**
   * Someone joined — not this client's own join, echoed back. `answers`: whether this
   * client is one of those that bring them up to date — everyone in a small room, a few in
   * a crowded one (`answersJoin`).
   */
  onJoin(e) {
    return this.joinListeners.push(e), () => {
      this.joinListeners = this.joinListeners.filter((n) => n !== e);
    };
  }
  /** A peer says the online copy now has what it had for this client: `from`, its id. */
  onStored(e) {
    return this.storedListeners.push(e), () => {
      this.storedListeners = this.storedListeners.filter((n) => n !== e);
    };
  }
  onStatus(e) {
    return this.statusListeners.push(e), e(this.status), () => {
      this.statusListeners = this.statusListeners.filter((n) => n !== e);
    };
  }
  notifyPeers() {
    this.cancelPeersFrame();
    const e = Array.from(this.peers.values());
    this.listeners.forEach((n) => n(e));
  }
  /** Tells the page of cursor moves at most once a frame: a crowded room sends hundreds a second. */
  notifyPeersSoon() {
    if (this.peersFrame !== null) return;
    const e = () => {
      this.peersFrame = null, this.notifyPeers();
    };
    this.peersFrame = typeof requestAnimationFrame == "function" ? requestAnimationFrame(e) : setTimeout(e, 16);
  }
  cancelPeersFrame() {
    this.peersFrame !== null && (typeof this.peersFrame == "number" && typeof cancelAnimationFrame == "function" ? cancelAnimationFrame(this.peersFrame) : clearTimeout(this.peersFrame), this.peersFrame = null);
  }
  /** Presence, now in a small room; in a crowded one after a random wait, once for all who joined in it. */
  answerWithPresence() {
    const e = s7(this.peers.size);
    if (e <= 0) {
      this.sendPresence();
      return;
    }
    this.presenceTimer ??= setTimeout(() => {
      this.presenceTimer = null, this.sendPresence();
    }, e);
  }
  notifyState() {
    const e = Array.from(this.peers.values());
    this.stateListeners.forEach((n) => n(e));
  }
  disconnect() {
    if (this.intentionalClose = !0, typeof window < "u" && window.removeEventListener("online", this.onOnline), this.reconnectTimer && (clearTimeout(this.reconnectTimer), this.reconnectTimer = null), this.peerSweepTimer && (clearInterval(this.peerSweepTimer), this.peerSweepTimer = null), this.heartbeatTimer && (clearInterval(this.heartbeatTimer), this.heartbeatTimer = null), this.linkTimer && (clearInterval(this.linkTimer), this.linkTimer = null), this.clearCursorTimer(), this.presenceTimer && (clearTimeout(this.presenceTimer), this.presenceTimer = null), this.ws) {
      const e = this.ws, n = { type: "leave", clientId: this.profile.clientId };
      this.encodeOutbound(n).then((r) => {
        if (r && e.readyState === WebSocket.OPEN && this.sessionReady)
          try {
            e.send(hp(this.slug, "leave", JSON.parse(r)));
          } catch {
          }
        (e.readyState === WebSocket.OPEN || e.readyState === WebSocket.CONNECTING) && e.close();
      }), this.ws = null;
    }
    this.sessionReady = !1, this.pendingOutbound = [], this.peers.clear(), this.notifyPeers(), this.notifyState(), this.setStatus("disconnected");
  }
}
function xp(t, e) {
  return typeof e == "string" ? { ...t, socket: e } : t;
}
function AE(t, e) {
  return t.at < e.at || t.at === e.at && t.clientId < e.clientId;
}
function PE(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const o of [t, ...e])
    for (const [i, a] of Object.entries(o.claims)) {
      const l = { clientId: o.clientId, at: a }, c = n.get(i);
      (!c || AE(l, c)) && n.set(i, l);
    }
  const r = (o, i) => {
    const a = n.get(i);
    return !a || a.clientId === o;
  };
  return e.map((o) => ({
    id: o.clientId,
    name: o.name,
    color: o.color,
    holds: Object.keys(o.claims).filter((i) => r(o.clientId, i)),
    preview: (o.preview ?? []).filter((i) => r(o.clientId, i.id))
  }));
}
function IE(t, e, n) {
  const r = {};
  for (const o of e) r[o] = t[o] ?? n;
  return r;
}
function ME(t) {
  return t <= 4e3 ? 33 : t <= 16e3 ? 50 : t <= 64e3 ? 120 : t <= 256e3 ? 300 : 600;
}
function OE(t, e, n) {
  const r = new Set(e.map((o) => o.clientId));
  for (const o of t)
    o.tool === "laser" && o.down && !r.has(o.clientId) && n(o.clientId, o.color, o.x, o.y, !1);
  for (const o of e)
    o.tool !== "laser" || !o.pointed || n(o.clientId, o.color, o.x, o.y, !!o.down);
}
const x1 = "hydrawn:joined:";
function zE(t) {
  return /[#&]room=[^&]+/.test(t);
}
function LE(t, e) {
  if (!t) return !1;
  try {
    return t.getItem(x1 + e) === "1";
  } catch {
    return !1;
  }
}
function Ep(t, e) {
  if (t)
    try {
      t.setItem(x1 + e, "1");
    } catch {
    }
}
function RE(t, e, n) {
  return e !== "" && zE(n) && !LE(t, e);
}
function rc() {
  try {
    return typeof sessionStorage > "u" ? null : sessionStorage;
  } catch {
    return null;
  }
}
async function FE({
  browser: t,
  slug: e,
  location: n,
  secret: r
}) {
  return t ? r : cE(e, n);
}
const Tp = (t) => {
  const { type: e, isDeleted: n } = t;
  return e === "image" && !n;
}, Cp = (t) => t.dataUrl !== void 0;
function DE(t) {
  return typeof t == "object" && t !== null && t.type === "osidraw-delta";
}
const Ap = () => (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) & 2147483647;
class NE {
  tracker = new bm();
  /**
   * What peers are sent a diff of. Changed in place and told to the tracker by id, so a
   * send compares what changed and not the board — see `sceneMirror.ts`.
   */
  live = new km();
  /**
   * The pictures the room already has, left off what is sent to it — see
   * `autosave/pictures.ts`. Everyone in it loaded the board, or was sent it on joining.
   */
  pictures = new Au();
  /** Seed from the board load so the first stroke is a diff, not a full dump. */
  reset(e) {
    this.live.replace(e), this.tracker.reset(e), this.pictures.reset(e);
  }
  /**
   * Fold an engine scene event into the mirror and return the patch peers need,
   * or null when nothing changed for collaboration purposes.
   */
  ingest(e, n = Date.now(), r = Ap) {
    return this.observe(e) ? this.takePatch(n, r) : null;
  }
  /**
   * Fold an engine scene event into the mirror, without deciding that peers have it.
   *
   * Separate from {@link takePatch} for the time the socket is down. `ingest` marked each
   * change as shared the moment it was diffed, while the send that followed was dropped
   * for want of a connection — so everything drawn offline was never sent at all. Now a
   * change is only taken when it can go, and what piles up offline goes out as one
   * patch on reconnect. Returns false for a payload that is not a scene event.
   */
  observe(e) {
    let n;
    try {
      n = JSON.parse(e);
    } catch {
      return !1;
    }
    return DE(n) ? (this.live.apply(n), this.tracker.noteChanged(n.updated.map((r) => r.id)), this.tracker.noteChanged(n.removed), n.order && this.tracker.noteEverything(), !0) : typeof n == "object" && n !== null && Array.isArray(n.elements) ? (this.live.replace(n.elements), this.tracker.noteEverything(), !0) : !1;
  }
  /**
   * What peers do not have yet, marked as theirs. Null when they have everything.
   *
   * Without the pictures they already have: moving a photo sent the photo to everyone,
   * every time.
   */
  takePatch(e = Date.now(), n = Ap) {
    const r = this.tracker.diff(this.live.elements, e, n, this.live.lookup);
    if (!r) return null;
    this.tracker.acknowledge(r);
    const o = this.pictures.strip(r.elements);
    return this.pictures.note(r.elements), r.order ? { elements: o, order: r.order } : { elements: o };
  }
  /**
   * A peer's elements, each image that came without its picture given the one here: its
   * sender left it off because the room had it.
   */
  withPictures(e) {
    return lv(e, this.live.lookup);
  }
  /** What this client has — see {@link Inventory}. Call after sending what is pending. */
  inventory() {
    const e = {};
    for (const n of this.tracker.knownElements()) {
      const r = [n.version, n.versionNonce];
      Tp(n) && r.push(Cp(n) ? 1 : 0), e[n.id] = r;
    }
    return e;
  }
  /**
   * What a peer with `have` lacks: whatever they have not got, or have an older copy
   * of, or have without its picture — whole, pictures included. Deletions only of what
   * they have. Call after sending what is pending, so it is all known here.
   */
  missing(e) {
    const n = [];
    for (const r of this.tracker.knownElements()) {
      const o = e[r.id];
      if (!o) {
        r.isDeleted || n.push(r);
        continue;
      }
      const [i = 0, a = 0, l] = o, c = r.version > i || r.version === i && r.versionNonce > a, u = l === 0 && Tp(r) && Cp(r);
      (c || u) && n.push(r);
    }
    return n;
  }
  /**
   * Apply a peer's patch to the local mirror without producing an outbound patch —
   * otherwise we would echo their edit straight back.
   */
  adoptRemote(e) {
    if (this.pictures.note(e.elements), e.order) {
      const n = new Map(this.live.elements.map((o) => [o.id, o]));
      for (const o of e.elements) n.set(o.id, o);
      const r = [];
      for (const o of e.order) {
        const i = n.get(o);
        i && (r.push(i), n.delete(o));
      }
      for (const o of n.values()) r.push(o);
      this.live.replace(r);
    } else
      this.live.apply({ updated: e.elements, removed: [] });
    this.tracker.acknowledge(e);
  }
  get snapshot() {
    return this.live.elements;
  }
}
function BE(t) {
  if (t.order && t.order.length > 0) {
    const e = new Map(t.elements.filter((r) => !r.isDeleted).map((r) => [r.id, r])), n = t.order.map((r) => e.get(r)).filter((r) => r !== void 0);
    for (const r of e.values())
      n.includes(r) || n.push(r);
    return JSON.stringify({ type: "osidraw", version: 1, elements: n });
  }
  return JSON.stringify({
    type: "osidraw-delta",
    updated: t.elements.filter((e) => !e.isDeleted),
    removed: t.elements.filter((e) => e.isDeleted).map((e) => e.id)
  });
}
function jE(t) {
  return t === "saving" ? "Saving…" : t === "pending" ? "Unsaved changes" : t === "error" ? "Save failed — retrying" : t === "too-large" ? "Not saved — board over 16 MB" : t === "refused" ? "Not saved — refused by the server" : t === "unread" ? "Not loaded — this browser could not read it" : "Saved";
}
function UE(t) {
  return t === "error" || t === "too-large" || t === "refused" || t === "unread";
}
function HE(t, e) {
  return e && t === "idle" ? "unread" : t;
}
function WE(t, e) {
  return t === "connected" ? null : e.everConnected ? "Connection lost — reconnecting…" : e.everFailed || t === "disconnected" ? "Live collaboration offline — retrying" : null;
}
async function ZE(t, e, n) {
  const r = await t.secret(e);
  if (r) return r;
  const o = _1(n);
  return o && await t.keepSecret(e, o), o;
}
const KE = (t, e, n) => `${t.replace(/\/$/, "")}/boards/${e}${m1(n)}`, JE = (t, e) => {
  if (t === null || e === null) return t === e;
  if (t.byteLength !== e.byteLength) return !1;
  let n = 0;
  for (let r = 0; r < t.byteLength; r++) n |= t[r] ^ e[r];
  return n === 0;
}, Pp = {
  idle: "Shared copy saved",
  pending: "Shared copy: unsaved changes",
  saving: "Saving the shared copy…",
  error: "Shared copy unavailable — retrying",
  "too-large": "Shared copy not saved — over 10 MB",
  refused: "Shared copy not saved — this link cannot write it",
  unread: "Shared copy unavailable — could not be read",
  unsent: "Shared copy may lack the last seconds before the tab closed"
};
function VE(t, { unread: e, unsent: n }) {
  return t === "too-large" || t === "refused" || t === "error" ? t : e ? "unread" : n ? "unsent" : t;
}
const dd = (t) => `hydrawn:unsent:${t}`;
function fd(t, e) {
  try {
    return t();
  } catch {
    return e;
  }
}
const GE = (t, e) => fd(() => t?.setItem(dd(e), "1"), void 0), Ip = (t, e) => fd(() => t?.removeItem(dd(e)), void 0), Mp = (t, e) => fd(() => t?.getItem(dd(e)) === "1", !1), qE = 48, hd = 180, YE = 28;
function XE(t) {
  const e = t.chips > 0 ? t.chips + t.gap : 0, n = t.chips > 0 ? t.gap + YE : 0, r = Math.min(t.title, qE), o = (t.viewport - t.toolbar) / 2 - t.margin, i = t.leftFixed + r + n, a = t.right, l = o < Math.max(i, a), c = l ? t.viewport - 2 * t.margin - t.right - t.gap : o;
  let u = c - t.leftFixed - e, f = !1;
  return u < r && e > 0 && (f = !0, u = c - t.leftFixed - n), {
    toolbarOwnRow: l,
    titleMaxWidth: Math.max(0, Math.min(hd, Math.round(u))),
    foldChips: f
  };
}
var QE = /* @__PURE__ */ L('<input type="text" class="title-input svelte-m0ny3x" aria-label="Edit board title"/>'), $E = /* @__PURE__ */ L('<button type="button" class="board-title-btn svelte-m0ny3x" title="Click to rename"><span class="board-title svelte-m0ny3x"> </span></button>'), Op = /* @__PURE__ */ L('<span class="dot-pulse svelte-m0ny3x"></span>'), eT = /* @__PURE__ */ L('<span class="save-status live-status trouble svelte-m0ny3x" aria-live="polite" aria-label="Live collaboration"><span class="dot-offline svelte-m0ny3x"></span> </span>'), tT = /* @__PURE__ */ L('<span class="save-status shared-status svelte-m0ny3x" aria-live="polite" aria-label="Shared copy"> </span>'), nT = /* @__PURE__ */ L('<span class="dot-offline svelte-m0ny3x"></span>'), rT = /* @__PURE__ */ L('<span class="dot-quiet svelte-m0ny3x"></span>'), oT = /* @__PURE__ */ L('<span aria-live="polite"><!> <span class="folded-words svelte-m0ny3x"> </span></span>'), iT = /* @__PURE__ */ L('<button type="button" class="share-btn svelte-m0ny3x" aria-label="Share &amp; collaborate" title="Live Collaboration"><svg viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="2" fill="none"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg> <span>Share</span></button>'), sT = /* @__PURE__ */ L('<header class="draw-header svelte-m0ny3x" aria-label="Canvas header"><div class="left-group svelte-m0ny3x"><div class="menu-anchor svelte-m0ny3x"><button type="button" class="menu-btn svelte-m0ny3x" aria-label="Open main menu" aria-haspopup="menu" title="Main menu"><svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"><line x1="4" y1="6" x2="20" y2="6"></line><line x1="4" y1="12" x2="20" y2="12"></line><line x1="4" y1="18" x2="20" y2="18"></line></svg></button> <!></div> <!> <div><span aria-live="polite" aria-label="Save status"><!> </span> <!> <!></div> <!></div> <div class="right-group svelte-m0ny3x"><!> <button type="button" class="help-btn svelte-m0ny3x" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)">?</button></div></header>');
function aT(t, e) {
  Ve(e, !0);
  let n = he(e, "title", 3, "Untitled"), r = he(e, "status", 3, "idle"), o = he(e, "live", 3, null), i = he(e, "shared", 3, null), a = he(e, "toolbarWidth", 3, 0), l = he(e, "phone", 3, !1), c = /* @__PURE__ */ F(!1), u = /* @__PURE__ */ F("");
  function f() {
    m(u, n()), m(c, !0);
  }
  function d() {
    if (!s(c)) return;
    m(c, !1);
    const Q = s(u).trim();
    Q && Q !== n() && e.onRename?.(Q);
  }
  function h(Q) {
    Q.key === "Enter" ? d() : Q.key === "Escape" && m(c, !1);
  }
  const g = /* @__PURE__ */ Y(() => jE(r())), v = /* @__PURE__ */ Y(() => UE(r()));
  let w = /* @__PURE__ */ F(rt({
    toolbarOwnRow: !1,
    titleMaxWidth: hd,
    foldChips: !1
  })), b = /* @__PURE__ */ F(void 0), k = /* @__PURE__ */ F(void 0), P = /* @__PURE__ */ F(void 0), x = /* @__PURE__ */ F(void 0), E = /* @__PURE__ */ F(void 0), S = /* @__PURE__ */ F(void 0), T = /* @__PURE__ */ F(void 0);
  function M() {
    if (l() || !s(b) || !s(k) || !s(P) || !s(x) || !s(E) || !s(S) || !s(T))
      return;
    const Q = Math.max(0, s(x).offsetLeft - (s(P).offsetLeft + s(P).offsetWidth)), ue = Math.max(0, s(x).offsetWidth - s(E).offsetWidth), be = XE({
      toolbar: a(),
      leftFixed: s(P).offsetWidth + Q + ue,
      title: s(E).scrollWidth,
      chips: s(S).offsetWidth,
      right: s(T).offsetWidth,
      gap: Q,
      margin: s(b).offsetLeft,
      viewport: window.innerWidth
    });
    m(w, be, !0), e.onPlan?.(be);
  }
  ht(() => {
    n(), r(), o(), i(), a(), l(), M();
  });
  const B = /* @__PURE__ */ Y(() => [
    s(g),
    o(),
    i() ? Pp[i()] : null
  ].filter((Q) => !!Q).join(" · "));
  var N = sT();
  Je("resize", sn, M);
  var D = I(N), W = I(D), se = I(W), X = y(se, 2);
  tm(X, () => e.menu ?? Gi), Ze(W, (Q) => m(P, Q), () => s(P));
  var ne = y(W, 2);
  {
    var G = (Q) => {
      var ue = QE();
      Fu(ue, !0);
      let be;
      V(() => be = it(ue, "", be, {
        "max-width": l() ? void 0 : `${s(w).titleMaxWidth}px`
      })), Je("blur", ue, d), O("keydown", ue, h), vo(ue, () => s(u), (Ae) => m(u, Ae)), A(Q, ue);
    }, Z = (Q) => {
      var ue = $E(), be = I(ue);
      let Ae;
      var Ne = le(be, !0);
      Ze(be, (tt) => m(E, tt), () => s(E)), Ze(ue, (tt) => m(x, tt), () => s(x)), V(() => {
        Ae = it(be, "", Ae, {
          "max-width": l() ? void 0 : `${s(w).titleMaxWidth}px`
        }), ce(Ne, n());
      }), O("click", ue, f), A(Q, ue);
    };
    j(ne, (Q) => {
      s(c) ? Q(G) : Q(Z, -1);
    });
  }
  var K = y(ne, 2);
  let z;
  var H = I(K);
  let J;
  var re = I(H);
  {
    var ge = (Q) => {
      var ue = Op();
      A(Q, ue);
    };
    j(re, (Q) => {
      r() === "saving" && Q(ge);
    });
  }
  var q = y(re), ae = y(H, 2);
  {
    var ke = (Q) => {
      var ue = eT(), be = y(I(ue));
      V(() => ce(be, ` ${o() ?? ""}`)), A(Q, ue);
    };
    j(ae, (Q) => {
      o() && Q(ke);
    });
  }
  var Ie = y(ae, 2);
  {
    var Me = (Q) => {
      var ue = tT(), be = le(ue, !0);
      V(() => ce(be, Pp[i()])), A(Q, ue);
    };
    j(Ie, (Q) => {
      i() && Q(Me);
    });
  }
  Ze(K, (Q) => m(S, Q), () => s(S));
  var Be = y(K, 2);
  {
    var _e = (Q) => {
      var ue = oT();
      let be;
      var Ae = I(ue);
      {
        var Ne = (Xe) => {
          var gt = Op();
          A(Xe, gt);
        }, tt = (Xe) => {
          var gt = nT();
          A(Xe, gt);
        }, ze = (Xe) => {
          var gt = rT();
          A(Xe, gt);
        };
        j(Ae, (Xe) => {
          r() === "saving" ? Xe(Ne) : s(v) ? Xe(tt, 1) : Xe(ze, -1);
        });
      }
      var Ce = y(Ae, 2), qe = le(Ce, !0);
      V(() => {
        be = xe(ue, 1, "save-status folded-status svelte-m0ny3x", null, be, { trouble: s(v) }), R(ue, "aria-label", s(B)), R(ue, "title", s(B)), ce(qe, s(B));
      }), A(Q, ue);
    };
    j(Be, (Q) => {
      s(w).foldChips && Q(_e);
    });
  }
  Ze(D, (Q) => m(k, Q), () => s(k));
  var et = y(D, 2), me = I(et);
  {
    var Te = (Q) => {
      var ue = iT();
      O("click", ue, function(...be) {
        e.onOpenShare?.apply(this, be);
      }), A(Q, ue);
    };
    j(me, (Q) => {
      e.onOpenShare && Q(Te);
    });
  }
  var ee = y(me, 2);
  Ze(et, (Q) => m(T, Q), () => s(T)), Ze(N, (Q) => m(b, Q), () => s(b)), V(() => {
    z = xe(K, 1, "chips svelte-m0ny3x", null, z, { folded: s(w).foldChips }), J = xe(H, 1, "save-status svelte-m0ny3x", null, J, { saving: r() === "saving", trouble: s(v) }), ce(q, ` ${s(g) ?? ""}`);
  }), O("click", se, function(...Q) {
    e.onToggleMenu?.apply(this, Q);
  }), O("click", ee, function(...Q) {
    e.onOpenShortcuts?.apply(this, Q);
  }), A(t, N), Ge();
}
$e(["click", "keydown"]);
const lT = {}, Yc = "dev";
function cT(t) {
  const e = (n) => typeof n == "string" && n.trim() !== "" && n !== "unknown" ? n.trim() : Yc;
  return { app: e(t.VITE_BUILD_APP_SHA), engine: e(t.VITE_BUILD_ENGINE_SHA) };
}
function E1(t) {
  return t.app === Yc && t.engine === Yc ? "live source (make dev)" : `app ${t.app} · engine ${t.engine}`;
}
const zp = cT(lT), uT = "https://github.com/Univers42/hydrawn/issues/new";
function dT({ build: t, userAgent: e, screen: n }) {
  const r = new URLSearchParams({
    template: "1-bug.yml",
    version: E1(t),
    environment: [
      e,
      `Window ${Math.round(n.width)}×${Math.round(n.height)} @${n.pixelRatio}x`
    ].join(`
`)
  });
  return `${uT}?${r.toString()}`;
}
function Ki(t, e) {
  const n = URL.createObjectURL(e), r = document.createElement("a");
  r.href = n, r.download = t, r.click(), URL.revokeObjectURL(n);
}
var fT = /* @__PURE__ */ Sn('<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" class="svelte-2ekyp5"><path></path></svg>'), hT = /* @__PURE__ */ Sn("<path></path>"), pT = /* @__PURE__ */ Sn('<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" class="svelte-2ekyp5"></svg>');
function yn(t, e) {
  const n = {
    folder: "m9.257 6.351.183.183H15.819c.34 0 .727.182 1.051.506.323.323.505.708.505 1.05v5.819c0 .316-.183.7-.52 1.035-.337.338-.723.522-1.037.522H4.182c-.352 0-.74-.181-1.058-.5-.318-.318-.499-.705-.499-1.057V5.182c0-.351.181-.736.5-1.054.32-.321.71-.503 1.057-.503H6.53l2.726 2.726Z",
    disk: "M3.333 14.167v1.666c0 .92.747 1.667 1.667 1.667h10c.92 0 1.667-.746 1.667-1.667v-1.666M5.833 9.167 10 13.333l4.167-4.166M10 3.333v10",
    trash: "M3.333 5.833h13.334M8.333 9.167v5M11.667 9.167v5M4.167 5.833l.833 10c0 .92.746 1.667 1.667 1.667h6.666c.92 0 1.667-.746 1.667-1.667l.833-10M7.5 5.833v-2.5c0-.46.373-.833.833-.833h3.334c.46 0 .833.373.833.833v2.5",
    sun: "M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM10 4.167V2.5M14.167 5.833l1.166-1.166M15.833 10H17.5M14.167 14.167l1.166 1.166M10 15.833V17.5M5.833 14.167l-1.166 1.166M5 10H3.333M5.833 5.833 4.667 4.667",
    // Four rounded squares, for "My drawings" — the oracle has no gallery to borrow from.
    gallery: "M4.167 3.333h3.333c.46 0 .833.373.833.834V7.5c0 .46-.373.833-.833.833H4.167a.833.833 0 0 1-.834-.833V4.167c0-.46.373-.834.834-.834ZM12.5 3.333h3.333c.46 0 .834.373.834.834V7.5c0 .46-.374.833-.834.833H12.5a.833.833 0 0 1-.833-.833V4.167c0-.46.373-.834.833-.834ZM4.167 11.667h3.333c.46 0 .833.373.833.833v3.333c0 .46-.373.834-.833.834H4.167a.833.833 0 0 1-.834-.834V12.5c0-.46.373-.833.834-.833ZM12.5 11.667h3.333c.46 0 .834.373.834.833v3.333c0 .46-.374.834-.834.834H12.5a.833.833 0 0 1-.833-.834V12.5c0-.46.373-.833.833-.833Z",
    moon: "M10 2.5h.328a6.25 6.25 0 0 0 6.6 10.372A7.5 7.5 0 1 1 10 2.493V2.5Z"
  }, r = {
    image: {
      width: 1.25,
      paths: [
        "M15 8h.01",
        "M12 20h-5a3 3 0 0 1 -3 -3v-10a3 3 0 0 1 3 -3h10a3 3 0 0 1 3 3v5",
        "M4 15l4 -4c.928 -.893 2.072 -.893 3 0l4 4",
        "M14 14l1 -1c.617 -.593 1.328 -.793 2.009 -.598",
        "M19 16v6",
        "M22 19l-3 3l-3 -3"
      ]
    },
    diagram: {
      width: 1.25,
      paths: [
        "M14 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
        "M4 6l8 0",
        "M16 6l4 0",
        "M8 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
        "M4 12l2 0",
        "M10 12l10 0",
        "M17 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
        "M4 18l11 0",
        "M19 18l1 0"
      ]
    },
    collab: {
      width: 1.5,
      paths: [
        "M9 7m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0",
        "M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2",
        "M16 3.13a4 4 0 0 1 0 7.75",
        "M21 21v-2a4 4 0 0 0 -3 -3.85"
      ]
    },
    help: {
      width: 1.5,
      paths: [
        "M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0",
        "M12 17v.01",
        "M12 13.5a1.5 1.5 0 0 1 1 -1.5a2.6 2.6 0 1 0 -3 -4"
      ]
    },
    system: {
      width: 1.5,
      paths: [
        "M3 5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-16a1 1 0 0 1-1-1v-10z",
        "M7 20h10M9 16v4M15 16v4"
      ]
    },
    // Tabler's `player-play`, for "Present" — not from the oracle, which has no such
    // feature; picked because it is the shape every presentation tool already uses.
    play: { width: 1.5, paths: ["M7 4v16l13 -8z"] },
    // Tabler's `route`, for "Presentation path": two stops and the way between them.
    route: {
      width: 1.5,
      paths: [
        "M3 19a2 2 0 1 0 4 0a2 2 0 0 0 -4 0",
        "M19 7a2 2 0 1 0 0 -4a2 2 0 0 0 0 4z",
        "M11 19h5.5a3.5 3.5 0 0 0 0 -7h-8a3.5 3.5 0 0 1 0 -7h4.5"
      ]
    }
  }, o = /* @__PURE__ */ Y(() => n[e.name]), i = /* @__PURE__ */ Y(() => r[e.name]);
  var a = un(), l = Fe(a);
  {
    var c = (f) => {
      var d = fT(), h = le(d);
      V(() => R(h, "d", s(o))), A(f, d);
    }, u = (f) => {
      var d = pT();
      De(d, 20, () => s(i).paths, (h) => h, (h, g) => {
        var v = hT();
        V(() => R(v, "d", g)), A(h, v);
      }), V(() => R(d, "stroke-width", s(i).width)), A(f, d);
    };
    j(l, (f) => {
      s(o) ? f(c) : s(i) && f(u, 1);
    });
  }
  A(t, a);
}
async function gT(t, e, n, r) {
  const o = new Uint8Array(await t.arrayBuffer()), i = e.restoreFromImage(o);
  return "restored" in i && i.restored || e.loadScene(vT(o, n, r)) ? "restored" : "not-a-drawing";
}
function vT(t, e, n) {
  const r = new TextDecoder().decode(t);
  return _m(r, e, n) ?? r;
}
const Lp = {
  open: "CtrlOrCmd+O",
  save: "CtrlOrCmd+S",
  export: "CtrlOrCmd+Shift+E",
  present: "CtrlOrCmd+Alt+P",
  help: "?",
  snap: "Alt+S"
};
function T1(t) {
  const e = {};
  for (const n of Object.keys(Lp))
    e[n] = qt(Lp[n], t);
  return e;
}
const mT = T1(!1);
function _T(t, e = ii) {
  return t === "phone" ? {} : e ? T1(!0) : mT;
}
var yT = /* @__PURE__ */ L('<a><!> <span class="dropdown-menu-item__text svelte-kt8pna">My drawings</span></a>'), xo = /* @__PURE__ */ L('<span class="dropdown-menu-item__shortcut svelte-kt8pna"> </span>'), bT = /* @__PURE__ */ L('<button type="button" role="menuitem" class="dropdown-menu-item svelte-kt8pna"><!> <span class="dropdown-menu-item__text svelte-kt8pna">Live collaboration…</span></button>'), wT = /* @__PURE__ */ L('<button type="button" role="radio"><!></button>'), kT = /* @__PURE__ */ L('<button type="button" role="radio"> </button>'), ST = /* @__PURE__ */ L('<div class="dropdown-menu-item-bare svelte-kt8pna"><span class="dropdown-menu-item__text svelte-kt8pna">Snap to grid</span> <button type="button" role="switch" aria-label="Snap to grid"><span class="knob svelte-kt8pna"></span></button></div> <div class="dropdown-menu-item-bare svelte-kt8pna"><span class="dropdown-menu-item__text svelte-kt8pna">Grid size</span> <div class="RadioGroup svelte-kt8pna" role="radiogroup" aria-label="Grid size"></div></div>', 1), xT = /* @__PURE__ */ L('<button type="button" role="radio"></button>'), ET = /* @__PURE__ */ L('<input type="file" accept=".osidraw,.json,.excalidraw" hidden=""/> <div class="dropdown-menu main-menu svelte-kt8pna" role="menu" aria-orientation="vertical" aria-label="Main menu" tabindex="-1"><div class="dropdown-menu-container svelte-kt8pna"><!> <button type="button" role="menuitem" class="dropdown-menu-item svelte-kt8pna"><!> <span class="dropdown-menu-item__text svelte-kt8pna">Open</span> <!></button> <button type="button" role="menuitem" class="dropdown-menu-item svelte-kt8pna"><!> <span class="dropdown-menu-item__text svelte-kt8pna">Save to disk</span> <!></button> <button type="button" role="menuitem" class="dropdown-menu-item svelte-kt8pna"><!> <span class="dropdown-menu-item__text svelte-kt8pna">Export image…</span> <!></button> <button type="button" role="menuitem" class="dropdown-menu-item svelte-kt8pna"><!> <span class="dropdown-menu-item__text svelte-kt8pna">Mermaid to diagram…</span></button> <button type="button" role="menuitem" class="dropdown-menu-item svelte-kt8pna"><!> <span class="dropdown-menu-item__text svelte-kt8pna">Templates…</span></button> <!> <button type="button" role="menuitem" class="dropdown-menu-item svelte-kt8pna"><!> <span class="dropdown-menu-item__text svelte-kt8pna">Present</span> <!></button> <button type="button" role="menuitem" class="dropdown-menu-item svelte-kt8pna"><!> <span class="dropdown-menu-item__text svelte-kt8pna">Presentation path…</span></button> <button type="button" role="menuitem" class="dropdown-menu-item svelte-kt8pna"><!> <span class="dropdown-menu-item__text svelte-kt8pna">Keyboard shortcuts</span> <!></button> <a><!> <span class="dropdown-menu-item__text svelte-kt8pna">Report an issue</span></a> <button type="button" role="menuitem" class="dropdown-menu-item svelte-kt8pna"><!> <span class="dropdown-menu-item__text svelte-kt8pna">Reset the canvas</span></button> <div class="dropdown-menu-separator svelte-kt8pna" role="separator"></div> <div class="dropdown-menu-item-bare svelte-kt8pna"><span class="dropdown-menu-item__text svelte-kt8pna">Theme</span> <div class="RadioGroup svelte-kt8pna" role="radiogroup" aria-label="Theme"></div></div> <div class="dropdown-menu-item-bare svelte-kt8pna"><span class="dropdown-menu-item__text svelte-kt8pna">Snap to objects</span> <!> <button type="button" role="switch" aria-label="Snap to objects"><span class="knob svelte-kt8pna"></span></button></div> <div class="dropdown-menu-item-bare svelte-kt8pna"><span class="dropdown-menu-item__text svelte-kt8pna">Focus while typing</span> <button type="button" role="switch" aria-label="Focus while typing"><span class="knob svelte-kt8pna"></span></button></div> <div class="dropdown-menu-item-bare svelte-kt8pna"><span class="dropdown-menu-item__text svelte-kt8pna">Dynamic size</span> <button type="button" role="switch" aria-label="Dynamic size"><span class="knob svelte-kt8pna"></span></button></div> <div class="dropdown-menu-item-bare svelte-kt8pna"><span class="dropdown-menu-item__text svelte-kt8pna">Show grid</span> <button type="button" role="switch" aria-label="Show grid"><span class="knob svelte-kt8pna"></span></button></div> <!> <div class="dropdown-menu-separator svelte-kt8pna" role="separator"></div> <div class="dropdown-menu-item-custom svelte-kt8pna"><div class="menu-section-label svelte-kt8pna">Canvas background</div> <div class="swatches svelte-kt8pna" role="radiogroup" aria-label="Canvas background"></div></div> <div class="dropdown-menu-separator svelte-kt8pna" role="separator"></div> <div class="build-stamp svelte-kt8pna" data-testid="build-stamp"> </div></div></div>', 1);
function TT(t, e) {
  Ve(e, !0);
  let n = he(e, "formFactor", 3, "desktop"), r = he(e, "themePreference", 3, "light"), o = he(e, "canvasBackground", 3, null), i = he(e, "objectsSnap", 3, !1), a = he(e, "dynamicSize", 3, !0), l = he(e, "focusModeEnabled", 3, !0);
  const { galleryHref: c } = Gu(), u = dT({
    build: zp,
    userAgent: typeof navigator > "u" ? "" : navigator.userAgent,
    screen: typeof window > "u" ? { width: 0, height: 0, pixelRatio: 1 } : {
      width: window.innerWidth,
      height: window.innerHeight,
      pixelRatio: window.devicePixelRatio
    }
  });
  let f, d;
  Ut(() => fn(d));
  function h($) {
    $(), e.onClose();
  }
  function g() {
    f?.click();
  }
  async function v($) {
    const fe = $.target.files?.[0];
    if (!fe || !e.engine) return;
    const oe = () => Math.floor(Math.random() * 2147483647);
    if (await gT(fe, e.engine, Date.now(), oe) === "not-a-drawing") {
      alert("Could not load that file — it is not a drawing this app understands.");
      return;
    }
    e.onClose();
  }
  function w() {
    e.engine && Ki("drawing.osidraw", new Blob([e.engine.exportJson()], { type: "application/json" }));
  }
  function b($) {
    const fe = [...d?.querySelectorAll("[role='menuitem']") ?? []];
    if (fe.length === 0) return;
    const oe = fe.indexOf(Wr(d).activeElement);
    if ($.key === "ArrowDown" || $.key === "ArrowUp") {
      $.preventDefault();
      const ye = $.key === "ArrowDown" ? 1 : -1, Ue = oe < 0 ? ye > 0 ? 0 : fe.length - 1 : (oe + ye + fe.length) % fe.length;
      fe[Ue]?.focus();
    } else $.key === "Home" ? ($.preventDefault(), fe[0]?.focus()) : $.key === "End" && ($.preventDefault(), fe[fe.length - 1]?.focus());
  }
  const k = [
    { value: "light", icon: "sun", label: "Light" },
    { value: "dark", icon: "moon", label: "Dark" },
    { value: "system", icon: "system", label: "System" }
  ], P = /* @__PURE__ */ Y(() => _T(n()));
  var x = { openFile: g }, E = ET();
  Je("pointerdown", sn, ($) => {
    d && !d.contains(br($)) && e.onClose();
  });
  var S = Fe(E);
  Ze(S, ($) => f = $, () => f);
  var T = y(S, 2), M = I(T), B = I(M);
  {
    var N = ($) => {
      var fe = yT();
      Mc(
        fe,
        () => ({
          role: "menuitem",
          class: "dropdown-menu-item",
          href: c
        }),
        void 0,
        void 0,
        void 0,
        "svelte-kt8pna"
      );
      var oe = I(fe);
      yn(oe, { name: "gallery" }), A($, fe);
    };
    j(B, ($) => {
      c !== void 0 && $(N);
    });
  }
  var D = y(B, 2), W = I(D);
  yn(W, { name: "folder" });
  var se = y(W, 4);
  {
    var X = ($) => {
      var fe = xo(), oe = le(fe, !0);
      V(() => ce(oe, s(P).open)), A($, fe);
    };
    j(se, ($) => {
      s(P).open && $(X);
    });
  }
  var ne = y(D, 2), G = I(ne);
  yn(G, { name: "disk" });
  var Z = y(G, 4);
  {
    var K = ($) => {
      var fe = xo(), oe = le(fe, !0);
      V(() => ce(oe, s(P).save)), A($, fe);
    };
    j(Z, ($) => {
      s(P).save && $(K);
    });
  }
  var z = y(ne, 2), H = I(z);
  yn(H, { name: "image" });
  var J = y(H, 4);
  {
    var re = ($) => {
      var fe = xo(), oe = le(fe, !0);
      V(() => ce(oe, s(P).export)), A($, fe);
    };
    j(J, ($) => {
      s(P).export && $(re);
    });
  }
  var ge = y(z, 2), q = I(ge);
  yn(q, { name: "diagram" });
  var ae = y(ge, 2), ke = I(ae);
  yn(ke, { name: "diagram" });
  var Ie = y(ae, 2);
  {
    var Me = ($) => {
      const fe = /* @__PURE__ */ Y(() => e.onOpenShare);
      var oe = bT(), ye = I(oe);
      yn(ye, { name: "collab" }), O("click", oe, () => h(s(fe))), A($, oe);
    };
    j(Ie, ($) => {
      e.onOpenShare && $(Me);
    });
  }
  var Be = y(Ie, 2), _e = I(Be);
  yn(_e, { name: "play" });
  var et = y(_e, 4);
  {
    var me = ($) => {
      var fe = xo(), oe = le(fe, !0);
      V(() => ce(oe, s(P).present)), A($, fe);
    };
    j(et, ($) => {
      s(P).present && $(me);
    });
  }
  var Te = y(Be, 2), ee = I(Te);
  yn(ee, { name: "route" });
  var Q = y(Te, 2), ue = I(Q);
  yn(ue, { name: "help" });
  var be = y(ue, 4);
  {
    var Ae = ($) => {
      var fe = xo(), oe = le(fe, !0);
      V(() => ce(oe, s(P).help)), A($, fe);
    };
    j(be, ($) => {
      s(P).help && $(Ae);
    });
  }
  var Ne = y(Q, 2);
  Mc(
    Ne,
    () => ({
      role: "menuitem",
      class: "dropdown-menu-item",
      href: u,
      target: "_blank",
      rel: "noopener noreferrer"
    }),
    void 0,
    void 0,
    void 0,
    "svelte-kt8pna"
  );
  var tt = I(Ne);
  yn(tt, { name: "help" });
  var ze = y(Ne, 2), Ce = I(ze);
  yn(Ce, { name: "trash" });
  var qe = y(ze, 4), Xe = y(I(qe), 2);
  De(Xe, 21, () => k, ($) => $.value, ($, fe) => {
    var oe = wT();
    let ye;
    var Ue = I(oe);
    yn(Ue, {
      get name() {
        return s(fe).icon;
      }
    }), V(() => {
      ye = xe(oe, 1, "RadioGroup__choice svelte-kt8pna", null, ye, { active: r() === s(fe).value }), R(oe, "aria-checked", r() === s(fe).value), R(oe, "aria-label", s(fe).label), R(oe, "title", s(fe).label);
    }), O("click", oe, () => e.onPickTheme(s(fe).value)), A($, oe);
  });
  var gt = y(qe, 2), at = y(I(gt), 2);
  {
    var _t = ($) => {
      var fe = xo(), oe = le(fe, !0);
      V(() => ce(oe, s(P).snap)), A($, fe);
    };
    j(at, ($) => {
      s(P).snap && $(_t);
    });
  }
  var dt = y(at, 2);
  let wt;
  var pe = y(gt, 2), we = y(I(pe), 2);
  let ut;
  var Ct = y(pe, 2), ve = y(I(Ct), 2);
  let Ke;
  var ft = y(Ct, 2), Ht = y(I(ft), 2);
  let kt;
  var _n = y(ft, 2);
  {
    var Xt = ($) => {
      var fe = ST(), oe = Fe(fe), ye = y(I(oe), 2);
      let Ue;
      var bt = y(oe, 2), lt = y(I(bt), 2);
      De(lt, 21, () => Hx, (yt) => yt.value, (yt, St) => {
        var Wt = kT();
        let Le;
        var Qt = le(Wt, !0);
        V(() => {
          Le = xe(Wt, 1, "RadioGroup__choice text svelte-kt8pna", null, Le, { active: e.grid.size === s(St).value }), R(Wt, "aria-checked", e.grid.size === s(St).value), R(Wt, "aria-label", `Grid size ${s(St).label}`), ce(Qt, s(St).label);
        }), O("click", Wt, () => e.onPickGrid({ size: s(St).value })), A(yt, Wt);
      }), V(() => {
        Ue = xe(ye, 1, "switch svelte-kt8pna", null, Ue, { on: e.grid.snap }), R(ye, "aria-checked", e.grid.snap);
      }), O("click", ye, () => e.onPickGrid({ snap: !e.grid.snap })), A($, fe);
    };
    j(_n, ($) => {
      e.grid.enabled && $(Xt);
    });
  }
  var At = y(_n, 4), an = y(I(At), 2);
  De(an, 20, () => Ux, ($) => $, ($, fe) => {
    var oe = xT();
    let ye, Ue;
    V(() => {
      ye = xe(oe, 1, "swatch svelte-kt8pna", null, ye, { active: o() === fe }), R(oe, "aria-checked", o() === fe), R(oe, "aria-label", fe), R(oe, "title", fe), Ue = it(oe, "", Ue, { "--swatch-color": fe });
    }), O("click", oe, () => e.onPickCanvasBackground(fe)), A($, oe);
  });
  var xn = y(At, 4), te = le(xn, !0);
  return Ze(T, ($) => d = $, () => d), V(
    ($) => {
      wt = xe(dt, 1, "switch svelte-kt8pna", null, wt, { on: i() }), R(dt, "aria-checked", i()), ut = xe(we, 1, "switch svelte-kt8pna", null, ut, { on: l() }), R(we, "aria-checked", l()), Ke = xe(ve, 1, "switch svelte-kt8pna", null, Ke, { on: a() }), R(ve, "aria-checked", a()), kt = xe(Ht, 1, "switch svelte-kt8pna", null, kt, { on: e.grid.enabled }), R(Ht, "aria-checked", e.grid.enabled), ce(te, $);
    },
    [() => E1(zp)]
  ), O("change", S, v), O("keydown", T, b), O("click", D, g), O("click", ne, () => h(w)), O("click", z, () => h(e.onOpenExport)), O("click", ge, () => h(e.onOpenMermaid)), O("click", ae, () => h(e.onOpenTemplates)), O("click", Be, () => h(e.onOpenPresent)), O("click", Te, () => h(e.onOpenPath)), O("click", Q, () => h(e.onOpenShortcuts)), O("click", ze, () => h(e.onOpenClear)), O("click", dt, function(...$) {
    e.onToggleObjectsSnap?.apply(this, $);
  }), O("click", we, function(...$) {
    e.onToggleFocusMode?.apply(this, $);
  }), O("click", ve, function(...$) {
    e.onToggleDynamicSize?.apply(this, $);
  }), O("click", Ht, () => e.onPickGrid({ enabled: !e.grid.enabled })), A(t, E), Ge(x);
}
$e(["change", "keydown", "click"]);
const CT = [
  {
    surface: "header",
    hidden: !1,
    // The top-left wrapper never takes a zen class (`LayerUI.tsx@1118751f:241-244`), so
    // the main menu stays put; its island only loses its shadow (`Island.scss@1118751f:11-13`).
    oracle: "LayerUI.tsx@1118751f:241-244"
  },
  {
    surface: "toolbar",
    hidden: !1,
    // "zen-mode" lands on the toolbar *container* and hides two things inside it — the
    // keybinding badges and the hint viewer — and nothing else.
    oracle: "Toolbar.tsx@1118751f:250"
  },
  {
    surface: "toolbarKeyHints",
    hidden: !0,
    // The two selectors the oracle's `.App-toolbar-container.zen-mode` rule hides: the
    // keybinding badge under each tool, and the hint viewer.
    oracle: "Toolbar.scss@1118751f:5-10"
  },
  {
    surface: "inspector",
    hidden: !0,
    // "transition-left" → `translate(-999px, 0)`.
    oracle: "LayerUI.tsx@1118751f:253-255"
  },
  {
    surface: "zoomBar",
    hidden: !1,
    // The class the oracle puts on the footer left, `…--transition-left`, is defined by no
    // rule, so the zoom actions do not move.
    oracle: "Footer.tsx@1118751f:40-42"
  },
  {
    surface: "undoButton",
    hidden: !0,
    // Undo and redo take `--transition-bottom` → `translate(0, 92px)`, the one footer row
    // the oracle's CSS does define.
    oracle: "Footer.tsx@1118751f:56-58"
  },
  {
    surface: "pathPanel",
    hidden: !0,
    // Ours: the oracle has no presentation mode and so no path panel. It is the same kind
    // of floating side panel as the style panel, and "focus on the canvas"
    // (`shortkey.md:384`) reads the same way about it.
    oracle: "LayerUI.tsx@1118751f:253-255"
  },
  {
    surface: "canvas",
    hidden: !1,
    // The point of the flag: `shortkey.md:384`, "focus on the canvas".
    oracle: "actionToggleZenMode.tsx@1118751f:9-27"
  },
  {
    surface: "textEditor",
    hidden: !1,
    // The text editor's container is a sibling of the whole chrome, not a child of it, so
    // no zen rule reaches it — and a text box that vanishes mid-sentence is the trap this
    // feature is most likely to fall into.
    oracle: "App.tsx@1118751f:2529-2531"
  },
  {
    surface: "contextMenu",
    hidden: !1,
    // Likewise a sibling container; `zenModeEnabled` appears in no menu code.
    oracle: "App.tsx@1118751f:2530"
  },
  {
    surface: "modals",
    hidden: !1,
    // `zenModeEnabled` reaches no dialog. The one line that reads it for a dialog's sake
    // only decides whether the exit button shows.
    oracle: "App.tsx@1118751f:2505-2508"
  },
  {
    surface: "exitZenMode",
    hidden: !1,
    // "disable-zen-mode" is `opacity: 0; visibility: hidden` until it gains
    // "disable-zen-mode--visible", so the way out appears with the flag and only with it.
    oracle: "Actions.tsx@1118751f:915-931"
  }
];
function AT(t) {
  const e = CT.find((n) => n.surface === t);
  if (!e) throw new Error(`zen: no chrome surface "${t}"`);
  return e;
}
function Do(t, e) {
  return e ? !AT(t).hidden : !0;
}
var PT = /* @__PURE__ */ L('<span class="hotkey-badge svelte-581t0h"> </span>'), IT = /* @__PURE__ */ L('<button type="button"><!> <!></button>'), MT = /* @__PURE__ */ L('<kbd class="svelte-581t0h"> </kbd>'), OT = /* @__PURE__ */ L('<button type="button" role="menuitemradio"><!> <span class="name svelte-581t0h"> </span> <!></button>'), zT = /* @__PURE__ */ L('<div class="menu draw-panel svelte-581t0h" role="menu" aria-label="More tools"></div>'), LT = /* @__PURE__ */ L('<div class="draw-panel bar svelte-581t0h" role="toolbar" aria-label="Drawing tools" data-viewport-ui="top"><button type="button" title="Keep tool active — Q"><!></button> <div class="rule svelte-581t0h" aria-hidden="true"></div> <!> <div class="rule svelte-581t0h" aria-hidden="true"></div> <div class="more svelte-581t0h" role="none"><button type="button" aria-haspopup="menu" title="More tools"><!> <span class="caret svelte-581t0h" aria-hidden="true"></span></button> <!></div></div>');
function RT(t, e) {
  Ve(e, !0);
  let n = he(e, "zenMode", 3, !1), r = /* @__PURE__ */ F(!1), o = /* @__PURE__ */ F(void 0), i = /* @__PURE__ */ F(void 0);
  ht(() => {
    if (!s(o)) return;
    const T = () => e.onWidth?.(s(o).offsetWidth);
    T();
    const M = new ResizeObserver(T);
    return M.observe(s(o)), () => M.disconnect();
  });
  const a = /* @__PURE__ */ Y(() => cx(e.active) ? Mr(e.active) : void 0);
  function l(T) {
    T.preventDefault();
  }
  function c(T) {
    m(r, !1), e.onSelect(T);
  }
  function u(T) {
    s(r) && s(o) && !s(o).contains(br(T)) && m(r, !1);
  }
  function f(T) {
    if (T.key === "Escape") {
      T.stopPropagation(), m(r, !1), s(i)?.focus();
      return;
    }
    if (T.key !== "ArrowDown" && T.key !== "ArrowUp") return;
    T.preventDefault();
    const M = Array.from(s(o)?.querySelectorAll(".menu-item") ?? []);
    if (M.length === 0) return;
    const B = M.indexOf(Wr(s(o)).activeElement), N = T.key === "ArrowDown" ? B + 1 : B - 1;
    M[(N + M.length) % M.length]?.focus();
  }
  var d = LT();
  Je("pointerdown", sn, u);
  var h = I(d);
  let g;
  var v = I(h);
  {
    let T = /* @__PURE__ */ Y(() => e.toolLocked ? "lock" : "lockOpen");
    st(v, {
      get name() {
        return s(T);
      },
      size: 16
    });
  }
  var w = y(h, 4);
  De(w, 17, () => Fm, (T) => T.tool, (T, M) => {
    var B = IT();
    let N;
    var D = I(B);
    st(D, {
      get name() {
        return s(M).icon;
      },
      size: 18
    });
    var W = y(D, 2);
    {
      var se = (ne) => {
        var G = PT(), Z = le(G, !0);
        V((K) => ce(Z, K), [() => Oi(s(M))]), A(ne, G);
      }, X = /* @__PURE__ */ Y(() => Do("toolbarKeyHints", n()));
      j(W, (ne) => {
        s(X) && ne(se);
      });
    }
    V(
      (ne, G) => {
        R(B, "aria-label", ne), R(B, "aria-pressed", e.active === s(M).tool), R(B, "title", G), N = xe(B, 1, "svelte-581t0h", null, N, { active: e.active === s(M).tool });
      },
      [
        () => `${s(M).label} (${Oi(s(M))})`,
        () => `${s(M).label} — ${Oi(s(M))}`
      ]
    ), O("mousedown", B, l), O("click", B, () => e.onSelect(s(M).tool)), A(T, B);
  });
  var b = y(w, 4), k = I(b);
  let P;
  var x = I(k);
  {
    let T = /* @__PURE__ */ Y(() => s(a)?.icon ?? "more");
    st(x, {
      get name() {
        return s(T);
      },
      size: 18
    });
  }
  Ze(k, (T) => m(i, T), () => s(i));
  var E = y(k, 2);
  {
    var S = (T) => {
      var M = zT();
      De(M, 21, () => Oa, (B) => B.tool, (B, N) => {
        var D = OT();
        let W;
        var se = I(D);
        st(se, {
          get name() {
            return s(N).icon;
          },
          size: 16
        });
        var X = y(se, 2), ne = le(X, !0), G = y(X, 2);
        {
          var Z = (z) => {
            var H = MT(), J = le(H, !0);
            V((re) => ce(J, re), [() => Oi(s(N))]), A(z, H);
          }, K = /* @__PURE__ */ Y(() => Do("toolbarKeyHints", n()));
          j(G, (z) => {
            s(K) && z(Z);
          });
        }
        V(() => {
          W = xe(D, 1, "menu-item svelte-581t0h", null, W, { on: e.active === s(N).tool }), R(D, "aria-checked", e.active === s(N).tool), ce(ne, s(N).label);
        }), O("mousedown", D, l), O("click", D, () => c(s(N).tool)), A(B, D);
      }), A(T, M);
    };
    j(E, (T) => {
      s(r) && T(S);
    });
  }
  Ze(d, (T) => m(o, T), () => s(o)), V(() => {
    R(h, "aria-label", `Keep tool active after drawing (Q) — ${e.toolLocked ? "on" : "off"}`), R(h, "aria-pressed", e.toolLocked), g = xe(h, 1, "svelte-581t0h", null, g, { active: e.toolLocked }), P = xe(k, 1, "trigger svelte-581t0h", null, P, { active: !!s(a) }), R(k, "aria-label", s(a) ? `More tools — ${s(a).label} selected` : "More tools"), R(k, "aria-expanded", s(r));
  }), O("mousedown", h, l), O("click", h, function(...T) {
    e.onToggleToolLock?.apply(this, T);
  }), O("keydown", b, f), O("mousedown", k, l), O("click", k, () => m(r, !s(r))), A(t, d), Ge();
}
$e(["mousedown", "click", "keydown"]);
var FT = /* @__PURE__ */ L('<a><svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"></path></svg></a>');
function DT(t, e) {
  var n = FT();
  Mc(
    n,
    () => ({
      class: "github",
      href: e.href,
      target: "_blank",
      rel: "noopener noreferrer",
      "aria-label": "Hydrawn on GitHub",
      title: "Hydrawn on GitHub — see the code, report an issue, join in"
    }),
    void 0,
    void 0,
    void 0,
    "svelte-pye6zx"
  ), A(t, n);
}
const Rp = (t) => {
  var e = NT();
  A(t, e);
};
var NT = /* @__PURE__ */ Sn('<svg viewBox="0 0 41 94" width="41" height="94" fill="none" class="svelte-b6bgm0"><path d="M38.5 83.5c-14-2-17.833-10.473-21-22.5C14.333 48.984 12 22 12 12.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path><path d="m12.005 10.478 7.905 14.423L6 25.75l6.005-15.273Z" fill="currentColor"></path></svg>'), BT = /* @__PURE__ */ L('<div class="hint hint--menu svelte-b6bgm0"><!> <span>Export, preferences, and more...</span></div> <div class="hint hint--toolbar svelte-b6bgm0"><span class="svelte-b6bgm0">Pick a tool &amp; start drawing!</span> <svg viewBox="0 0 38 78" width="38" height="78" fill="none"><path d="M1 77c14-2 31.833-11.973 35-24 3.167-12.016-6-35-9.5-43.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path><path d="m24.165 1.093-2.132 16.309 13.27-4.258-11.138-12.05Z" fill="currentColor"></path></svg></div> <div class="hint hint--help svelte-b6bgm0"><span>Shortcuts &amp; help</span> <!></div>', 1), jT = /* @__PURE__ */ L("<li>Share to draw together, live</li>"), UT = /* @__PURE__ */ L('<div class="welcome svelte-b6bgm0" aria-hidden="true" data-testid="welcome"><!> <div class="center svelte-b6bgm0"><p class="wordmark svelte-b6bgm0">Hydrawn</p> <ul class="tips svelte-b6bgm0"><li>Pick a tool, then drag on the board</li> <li>Double-click anywhere to write</li> <li>Scroll to move around, Ctrl/⌘ + scroll to zoom</li> <!></ul></div></div>');
function HT(t, e) {
  let n = he(e, "phone", 3, !1), r = he(e, "collaboration", 3, !1);
  var o = UT(), i = I(o);
  {
    var a = (d) => {
      var h = BT(), g = Fe(h), v = I(g);
      Rp(v);
      var w = y(g, 4), b = y(I(w), 2);
      Rp(b), A(d, h);
    };
    j(i, (d) => {
      n() || d(a);
    });
  }
  var l = y(i, 2), c = y(I(l), 2), u = y(I(c), 6);
  {
    var f = (d) => {
      var h = jT();
      A(d, h);
    };
    j(u, (d) => {
      r() && d(f);
    });
  }
  A(t, o);
}
function WT(t) {
  return t.ready && t.emptyScene && !t.touched && t.tool === "select" && !t.zenMode && !t.presenting;
}
const C1 = 36, A1 = 4, Xc = ["hand", "select", "freedraw", "eraser", "shapes", "lines", "more"], Qc = ["text", "image", "frame"], Io = ["rectangle", "diamond", "ellipse"], Mo = ["arrow", "line"], Fp = Xc.length * C1 + (Xc.length - 1) * A1, ZT = C1 + A1;
function KT(t) {
  return t < Fp ? 0 : Math.min(
    Qc.length,
    Math.floor((t - Fp) / ZT)
  );
}
function JT(t, e = {}) {
  const n = KT(t), r = Qc.slice(0, n), o = Oa.map((f) => f.tool), i = o.filter((f) => !r.includes(f)), a = o.find((f) => f === e.active), l = r.includes(e.active), c = Io.find((f) => f === e.shape) ?? Io[0], u = Mo.find((f) => f === e.linear) ?? Mo[0];
  return {
    shown: [...Xc.slice(0, 6), ...Qc.slice(0, n), "more"],
    promoted: r,
    overflow: i,
    wears: {
      shapes: c,
      lines: u,
      // `extraToolSelected ? extraIcon : DotsIcon`
      // (`MobileToolbar.tsx@1118751f:135-154`): the trigger wears the active extra tool's
      // own icon only while that tool is behind More — a text tool promoted onto the row
      // is already on it, and has its own button.
      more: a && !l ? a : null
    }
  };
}
var Dp = /* @__PURE__ */ L('<button type="button" role="menuitemradio"><!> <span class="name svelte-1copy3z"> </span></button>'), VT = /* @__PURE__ */ L('<div class="menu draw-panel svelte-1copy3z" role="menu" tabindex="-1"></div>'), GT = /* @__PURE__ */ L('<div class="slot pop svelte-1copy3z"><button type="button" aria-haspopup="menu"><!></button> <!></div>'), qT = /* @__PURE__ */ L('<div class="menu draw-panel svelte-1copy3z" role="menu" tabindex="-1" aria-label="More tools"></div>'), YT = /* @__PURE__ */ L('<div class="slot pop svelte-1copy3z"><button type="button" aria-label="More tools" aria-haspopup="menu" title="More tools"><!></button> <!></div>'), XT = /* @__PURE__ */ L('<button type="button"><!></button>'), QT = /* @__PURE__ */ L('<div class="mobile-bar-row svelte-1copy3z" role="toolbar" aria-label="Drawing tools"></div>');
function $T(t, e) {
  Ve(e, !0);
  let n = /* @__PURE__ */ F(null), r = /* @__PURE__ */ F(rt(Io[0])), o = /* @__PURE__ */ F(rt(Mo[0])), i = /* @__PURE__ */ F(0), a = /* @__PURE__ */ F(void 0);
  function l() {
    const b = s(a)?.parentElement ?? null;
    if (!b) {
      m(i, typeof window > "u" ? 0 : window.innerWidth, !0);
      return;
    }
    const k = getComputedStyle(b);
    m(i, b.clientWidth - parseFloat(k.paddingLeft || "0") - parseFloat(k.paddingRight || "0"));
  }
  ht(() => {
    if (!s(a)) return;
    l();
    const b = s(a).parentElement;
    if (!b) return;
    const k = new ResizeObserver(l);
    return k.observe(b), () => k.disconnect();
  });
  const c = /* @__PURE__ */ Y(() => JT(s(i), {
    shape: s(r),
    linear: s(o),
    active: e.active
  }));
  function u(b) {
    return b === "shapes" ? Mr(s(c).wears.shapes)?.icon ?? "rectangle" : b === "lines" ? Mr(s(c).wears.lines)?.icon ?? "arrow" : b === "more" ? s(c).wears.more ? Mr(s(c).wears.more)?.icon ?? "more" : "more" : Mr(b)?.icon ?? "more";
  }
  function f(b) {
    return b === "shapes" ? "Shapes" : b === "lines" ? "Lines" : b === "more" ? "More tools" : Mr(b)?.label ?? b;
  }
  const d = { shapes: Io, lines: Mo };
  function h(b) {
    Io.includes(b) && m(r, b, !0), Mo.includes(b) && m(o, b, !0), m(n, null), e.onSelect(b);
  }
  function g(b) {
    if (!s(n)) return;
    const k = br(b);
    k && s(a)?.contains(k) || m(n, null);
  }
  function v(b) {
    b.key === "Escape" && s(n) && (b.stopPropagation(), m(n, null));
  }
  var w = QT();
  Je("pointerdown", sn, g), De(w, 20, () => s(c).shown, (b) => b, (b, k) => {
    var P = un(), x = Fe(P);
    {
      var E = (M) => {
        const B = /* @__PURE__ */ Y(() => k === "shapes" ? "shapes" : "lines"), N = /* @__PURE__ */ Y(() => s(B) === "shapes" ? s(c).wears.shapes : s(c).wears.lines);
        var D = GT(), W = I(D);
        let se;
        var X = I(W);
        {
          let Z = /* @__PURE__ */ Y(() => u(k));
          st(X, {
            get name() {
              return s(Z);
            },
            size: 20
          });
        }
        var ne = y(W, 2);
        {
          var G = (Z) => {
            var K = VT();
            De(K, 20, () => d[s(B)], (z) => z, (z, H) => {
              const J = /* @__PURE__ */ Y(() => ca.find((Ie) => Ie.tool === H));
              var re = Dp();
              let ge;
              var q = I(re);
              {
                let Ie = /* @__PURE__ */ Y(() => s(J)?.icon ?? "more");
                st(q, {
                  get name() {
                    return s(Ie);
                  },
                  size: 16
                });
              }
              var ae = y(q, 2), ke = le(ae, !0);
              V(() => {
                ge = xe(re, 1, "menu-item svelte-1copy3z", null, ge, { on: e.active === H }), R(re, "aria-checked", e.active === H), R(re, "aria-label", s(J)?.label ?? H), ce(ke, s(J)?.label ?? H);
              }), O("click", re, () => h(H)), A(z, re);
            }), V((z) => R(K, "aria-label", z), [() => f(k)]), O("keydown", K, v), A(Z, K);
          };
          j(ne, (Z) => {
            s(n) === s(B) && Z(G);
          });
        }
        V(
          (Z) => {
            se = xe(W, 1, "tool svelte-1copy3z", null, se, { active: e.active === s(N) }), R(W, "aria-label", s(B) === "shapes" ? `Shapes (${Io.length})` : `Lines (${Mo.length})`), R(W, "aria-expanded", s(n) === s(B)), R(W, "title", Z);
          },
          [() => f(k)]
        ), O("click", W, () => m(n, s(n) === s(B) ? null : s(B), !0)), A(M, D);
      }, S = (M) => {
        var B = YT(), N = I(B);
        let D;
        var W = I(N);
        {
          let ne = /* @__PURE__ */ Y(() => u("more"));
          st(W, {
            get name() {
              return s(ne);
            },
            size: 20
          });
        }
        var se = y(N, 2);
        {
          var X = (ne) => {
            var G = qT();
            De(G, 20, () => s(c).overflow, (Z) => Z, (Z, K) => {
              const z = /* @__PURE__ */ Y(() => ca.find((ae) => ae.tool === K));
              var H = Dp();
              let J;
              var re = I(H);
              {
                let ae = /* @__PURE__ */ Y(() => s(z)?.icon ?? "more");
                st(re, {
                  get name() {
                    return s(ae);
                  },
                  size: 16
                });
              }
              var ge = y(re, 2), q = le(ge, !0);
              V(() => {
                J = xe(H, 1, "menu-item svelte-1copy3z", null, J, { on: e.active === K }), R(H, "aria-checked", e.active === K), R(H, "aria-label", s(z)?.label ?? K), ce(q, s(z)?.label ?? K);
              }), O("click", H, () => h(K)), A(Z, H);
            }), O("keydown", G, v), A(ne, G);
          };
          j(se, (ne) => {
            s(n) === "more" && ne(X);
          });
        }
        V(() => {
          D = xe(N, 1, "tool svelte-1copy3z", null, D, { active: !!s(c).wears.more }), R(N, "aria-expanded", s(n) === "more");
        }), O("click", N, () => m(n, s(n) === "more" ? null : "more", !0)), A(M, B);
      }, T = (M) => {
        const B = /* @__PURE__ */ Y(() => Mr(k));
        var N = un(), D = Fe(N);
        {
          var W = (se) => {
            var X = XT();
            let ne;
            var G = I(X);
            st(G, {
              get name() {
                return s(B).icon;
              },
              size: 20
            }), V(() => {
              ne = xe(X, 1, "tool svelte-1copy3z", null, ne, { active: e.active === s(B).tool }), R(X, "aria-label", s(B).label), R(X, "title", s(B).label);
            }), O("click", X, () => h(s(B).tool)), A(se, X);
          };
          j(D, (se) => {
            s(B) && se(W);
          });
        }
        A(M, N);
      };
      j(x, (M) => {
        k === "shapes" || k === "lines" ? M(E) : k === "more" ? M(S, 1) : M(T, -1);
      });
    }
    A(b, P);
  }), Ze(w, (b) => m(a, b), () => s(a)), A(t, w), Ge();
}
$e(["click", "keydown"]);
var eC = /* @__PURE__ */ L('<div class="row svelte-17mw19x"><span class="svelte-17mw19x"> </span> <!></div>');
function je(t, e) {
  var n = eC(), r = I(n), o = le(r, !0), i = y(r, 2);
  tm(i, () => e.children), V(() => ce(o, e.label)), A(t, n);
}
var tC = /* @__PURE__ */ L('<button type="button"></button>'), nC = /* @__PURE__ */ L('<div class="picks svelte-vo5ba4"></div> <div class="divider svelte-vo5ba4"></div>', 1), Np = /* @__PURE__ */ L('<button type="button"><span class="hotkey svelte-vo5ba4"> </span></button>'), rC = /* @__PURE__ */ L('<div class="heading svelte-vo5ba4">Most used custom colors</div> <div class="grid svelte-vo5ba4"></div>', 1), oC = /* @__PURE__ */ L('<button type="button" aria-label="Shade"><span class="hotkey svelte-vo5ba4"> </span></button>'), iC = /* @__PURE__ */ L('<div class="grid svelte-vo5ba4"></div>'), sC = /* @__PURE__ */ L('<div class="none svelte-vo5ba4">No shades available for this color</div>'), aC = /* @__PURE__ */ L('<button type="button" class="dropper svelte-vo5ba4" aria-label="Pick color from canvas" title="Pick color from canvas — I"><!></button>'), lC = /* @__PURE__ */ L('<div class="message svelte-vo5ba4" role="alert"> </div>'), cC = /* @__PURE__ */ L('<div class="picker draw-panel svelte-vo5ba4" popover="manual" role="dialog" tabindex="-1"><!> <div class="heading svelte-vo5ba4">Colors</div> <div class="grid svelte-vo5ba4"></div> <div class="heading svelte-vo5ba4">Shades</div> <!> <div class="heading svelte-vo5ba4">Hex code</div> <div><span aria-hidden="true" class="svelte-vo5ba4">#</span> <input aria-label="Hex code" spellcheck="false" class="svelte-vo5ba4"/> <!></div> <!></div>'), uC = /* @__PURE__ */ L('<div><!> <button type="button" aria-haspopup="dialog"></button></div> <!>', 1);
function Xo(t, e) {
  Ve(e, !0);
  let n = he(e, "hideTransparent", 3, !1), r = he(e, "compact", 3, !1), o = /* @__PURE__ */ F(void 0), i = /* @__PURE__ */ F(void 0), a = /* @__PURE__ */ F(void 0), l = /* @__PURE__ */ F(rt({ left: 0, top: 0 })), c = /* @__PURE__ */ F(null), u = /* @__PURE__ */ F(0), f = /* @__PURE__ */ F(rt([])), d = /* @__PURE__ */ F(""), h = /* @__PURE__ */ F(null), g = null;
  const v = /* @__PURE__ */ Y(() => La(e.value)), w = typeof window < "u" && "EyeDropper" in window;
  ht(() => {
    if (e.open)
      return rn(() => {
        m(f, e.customColors(), !0), m(c, zx(e.value, s(f)), !0), m(u, s(v)?.shade ?? Ex(e.kind), !0), m(d, (e.value ?? "").replace(/^#/, ""), !0), m(h, null);
        const z = s(o)?.getBoundingClientRect();
        if (z) {
          let re = z.right + 16;
          re + 216 > window.innerWidth - 8 && (re = z.left - 216 - 16), re + 216 > window.innerWidth - 8 && (re = window.innerWidth - 216 - 8), m(
            l,
            {
              left: Math.max(8, re),
              top: Math.max(8, Math.min(z.top - 12, window.innerHeight - 330 - 8))
            },
            !0
          );
        }
        Hr().then(() => {
          s(i)?.showPopover(), g = fn(s(i));
        });
      }), () => {
        g?.(), g = null;
      };
  }), ht(() => {
    const z = s(v)?.shade;
    z != null && rn(() => m(u, z, !0)), Wr(s(a)).activeElement !== s(a) && m(d, (e.value ?? "").replace(/^#/, ""), !0);
  });
  function b(z) {
    z.preventDefault();
  }
  function k(z, H = s(c)) {
    m(c, H, !0), e.onPick(z);
  }
  function P() {
    e.onToggle(!1);
  }
  async function x() {
    if (!w) return;
    const z = window.EyeDropper;
    try {
      const { sRGBHex: H } = await new z().open();
      k(H.toLowerCase());
    } catch {
    }
  }
  function E(z) {
    const H = Ox(z, {
      section: s(c),
      color: e.value,
      customColors: s(f),
      activeShade: s(u)
    });
    H && (z.preventDefault(), z.stopPropagation(), H.kind === "close" ? P() : H.kind === "eyedropper" ? x() : H.kind === "pick" ? k(H.color, H.section) : H.kind === "section" && (m(c, H.section, !0), H.color && e.onPick(H.color), H.section === "hex" ? s(a)?.focus() : s(i)?.focus()));
  }
  function S(z) {
    const H = Mx(z);
    m(d, z.toLowerCase().trim().replace(/^#/, ""), !0), m(h, H.error, !0), H.color && k(H.color, "hex");
  }
  function T(z) {
    z.key !== "Tab" && (z.key === "Escape" && (z.preventDefault(), s(i)?.focus()), z.stopPropagation());
  }
  function M(z) {
    if (!e.open) return;
    const H = br(z);
    H && (s(i)?.contains(H) || s(o)?.contains(H)) || e.onToggle(!1);
  }
  var B = uC();
  Je("pointerdown", sn, M);
  var N = Fe(B);
  let D;
  var W = I(N);
  {
    var se = (z) => {
      var H = nC(), J = Fe(H);
      De(J, 20, () => e.picks, (re) => re, (re, ge) => {
        var q = tC();
        let ae, ke;
        V(
          (Ie, Me) => {
            ae = xe(q, 1, "dot svelte-vo5ba4", null, ae, { transparent: Ie, on: e.value === ge }), R(q, "aria-label", ge), R(q, "aria-pressed", e.value === ge), ke = it(q, "", ke, { background: Me });
          },
          [
            () => Gn(ge),
            () => Gn(ge) ? void 0 : ge
          ]
        ), O("mousedown", q, b), O("click", q, () => e.onPick(ge)), A(re, q);
      }), A(z, H);
    };
    j(W, (z) => {
      r() || z(se);
    });
  }
  var X = y(W, 2);
  let ne, G;
  Ze(X, (z) => m(o, z), () => s(o));
  var Z = y(N, 2);
  {
    var K = (z) => {
      var H = cC();
      let J;
      var re = I(H);
      {
        var ge = (Q) => {
          var ue = rC(), be = y(Fe(ue), 2);
          De(be, 22, () => s(f), (Ae) => Ae, (Ae, Ne, tt) => {
            var ze = Np();
            let Ce, qe;
            var Xe = I(ze), gt = le(Xe, !0);
            V(() => {
              Ce = xe(ze, 1, "cell svelte-vo5ba4", null, Ce, { active: e.value === Ne }), R(ze, "aria-label", `${Ne} — ${s(tt) + 1}`), R(ze, "title", Ne), qe = it(ze, "", qe, { background: Ne }), ce(gt, s(tt) + 1);
            }), O("mousedown", ze, b), O("click", ze, () => k(Ne, "custom")), A(Ae, ze);
          }), A(Q, ue);
        };
        j(re, (Q) => {
          s(f).length && Q(ge);
        });
      }
      var q = y(re, 4);
      De(q, 23, () => Or, ([Q, ue]) => Q, (Q, ue, be) => {
        var Ae = /* @__PURE__ */ Y(() => k5(s(ue), 2));
        let Ne = () => s(Ae)[0], tt = () => s(Ae)[1];
        const ze = /* @__PURE__ */ Y(() => zi(tt(), s(u)));
        var Ce = Np();
        let qe, Xe;
        var gt = I(Ce), at = le(gt, !0);
        V(
          (_t, dt, wt, pe) => {
            qe = xe(Ce, 1, "cell svelte-vo5ba4", null, qe, { transparent: _t, active: s(v)?.name === Ne() }), R(Ce, "hidden", dt), R(Ce, "aria-label", `${Qh[Ne()]} — ${Zs[s(be)]}`), R(Ce, "title", wt), Xe = it(Ce, "", Xe, { background: pe }), ce(at, Zs[s(be)]);
          },
          [
            () => Gn(s(ze)),
            () => n() && Gn(s(ze)),
            () => `${Qh[Ne()]}${s(ze).startsWith("#") ? ` ${s(ze)}` : ""} — ${Zs[s(be)]}`,
            () => Gn(s(ze)) ? void 0 : s(ze)
          ]
        ), O("mousedown", Ce, b), O("click", Ce, () => k(s(ze), "baseColors")), A(Q, Ce);
      });
      var ae = y(q, 4);
      {
        var ke = (Q) => {
          const ue = /* @__PURE__ */ Y(() => Or[s(v).index]?.[1] ?? []);
          var be = iC();
          De(be, 22, () => s(ue), (Ae) => Ae, (Ae, Ne, tt) => {
            var ze = oC();
            let Ce, qe;
            var Xe = I(ze), gt = le(Xe);
            V(() => {
              Ce = xe(ze, 1, "cell svelte-vo5ba4", null, Ce, { active: s(tt) === s(v).shade }), R(ze, "title", `${s(v).name} - ${s(tt) + 1}`), qe = it(ze, "", qe, { background: Ne }), ce(gt, `⇧${s(tt) + 1}`);
            }), O("mousedown", ze, b), O("click", ze, () => k(Ne, "shades")), A(Ae, ze);
          }), A(Q, be);
        }, Ie = (Q) => {
          var ue = sC();
          A(Q, ue);
        };
        j(ae, (Q) => {
          s(v) && s(v).shade !== null ? Q(ke) : Q(Ie, -1);
        });
      }
      var Me = y(ae, 4);
      let Be;
      var _e = y(I(Me), 2);
      Ze(_e, (Q) => m(a, Q), () => s(a));
      var et = y(_e, 2);
      {
        var me = (Q) => {
          var ue = aC(), be = I(ue);
          st(be, { name: "eyeDropper", size: 16 }), O("mousedown", ue, b), O("click", ue, () => {
            x();
          }), A(Q, ue);
        };
        j(et, (Q) => {
          w && Q(me);
        });
      }
      var Te = y(Me, 2);
      {
        var ee = (Q) => {
          var ue = lC(), be = le(ue, !0);
          V(() => ce(be, s(h))), A(Q, ue);
        };
        j(Te, (Q) => {
          s(h) && Q(ee);
        });
      }
      Ze(H, (Q) => m(i, Q), () => s(i)), V(() => {
        R(H, "aria-label", `${e.label} colour picker`), J = it(H, "", J, { left: `${s(l).left}px`, top: `${s(l).top}px` }), Be = xe(Me, 1, "hex svelte-vo5ba4", null, Be, { error: s(h) !== null }), R(_e, "aria-invalid", s(h) !== null), kn(_e, s(d));
      }), O("keydown", H, E), O("input", _e, (Q) => S(Q.currentTarget.value)), O("keydown", _e, T), Je("focus", _e, () => m(c, "hex")), Je("blur", _e, () => {
        m(d, (e.value ?? "").replace(/^#/, ""), !0), m(h, null);
      }), A(z, H);
    };
    j(Z, (z) => {
      e.open && z(K);
    });
  }
  V(
    (z, H) => {
      D = xe(N, 1, "swatches svelte-vo5ba4", null, D, { compact: r() }), ne = xe(X, 1, "dot current svelte-vo5ba4", null, ne, { transparent: z, mixed: e.value === null }), R(X, "aria-label", e.label), R(X, "aria-expanded", e.open), R(X, "title", e.value === null ? `${e.label}: mixed` : `${e.label}: ${e.value}`), G = it(X, "", G, { background: H });
    },
    [
      () => e.value !== null && Gn(e.value),
      () => e.value !== null && !Gn(e.value) ? e.value : void 0
    ]
  ), O("mousedown", X, b), O("click", X, () => e.onToggle(!e.open)), A(t, B), Ge();
}
$e(["mousedown", "click", "keydown", "input"]);
var dC = /* @__PURE__ */ L('<span class="badge svelte-mrzf0o" aria-hidden="true">old</span>'), fC = /* @__PURE__ */ L('<button type="button"><!> <span class="name svelte-mrzf0o"> </span> <!></button>'), hC = /* @__PURE__ */ L('<button type="button" role="radio"><!></button>'), pC = /* @__PURE__ */ L('<div class="picks svelte-mrzf0o" role="radiogroup" aria-label="Font family"></div> <div class="divider svelte-mrzf0o"></div>', 1), gC = /* @__PURE__ */ L('<div class="group" role="group" aria-label="In this scene"><div class="heading svelte-mrzf0o">In this scene</div> <!></div>'), vC = /* @__PURE__ */ L('<div class="group" role="group" aria-label="Available fonts"><div class="heading svelte-mrzf0o">Available fonts</div> <!></div>'), mC = /* @__PURE__ */ L('<div class="none svelte-mrzf0o">No fonts found</div>'), _C = /* @__PURE__ */ L('<div class="picker draw-panel svelte-mrzf0o" popover="manual" role="dialog" aria-label="Font picker" tabindex="-1"><input class="search svelte-mrzf0o" type="text" placeholder="Quick search" aria-label="Quick search" spellcheck="false"/> <div class="list svelte-mrzf0o"><!> <!> <!></div></div>'), yC = /* @__PURE__ */ L('<div><!> <button type="button" aria-label="Show font picker" aria-haspopup="dialog"><!></button></div> <!>', 1);
function pd(t, e) {
  Ve(e, !0);
  const n = (z, H = Gi) => {
    var J = fC();
    let re;
    var ge = I(J);
    st(ge, {
      get name() {
        return H().icon;
      },
      size: 16
    });
    var q = y(ge, 2);
    let ae;
    var ke = le(q, !0), Ie = y(q, 2);
    {
      var Me = (Be) => {
        var _e = dC();
        A(Be, _e);
      };
      j(Ie, (Be) => {
        H().deprecated && Be(Me);
      });
    }
    V(
      (Be) => {
        re = xe(J, 1, "item svelte-mrzf0o", null, re, { chosen: H().id === s(g) }), R(J, "data-hovered", H().id === s(u)), R(J, "aria-label", H().label), R(J, "aria-current", H().id === s(g)), R(J, "title", H().label), ae = it(q, "", ae, { "font-family": Be }), ce(ke, H().label);
      },
      [() => e.stackOf(H().id)]
    ), O("mousedown", J, b), O("mousemove", J, () => k(H().id)), O("click", J, () => E(H().id)), A(z, J);
  };
  let r = he(e, "compact", 3, !1), o = /* @__PURE__ */ F(void 0), i = /* @__PURE__ */ F(void 0), a = /* @__PURE__ */ F(void 0), l = /* @__PURE__ */ F(rt({ left: 0, top: 0 })), c = /* @__PURE__ */ F(""), u = /* @__PURE__ */ F(null), f = /* @__PURE__ */ F(rt([])), d = /* @__PURE__ */ F(null), h = null;
  const g = /* @__PURE__ */ Y(() => e.open ? s(d) : e.value), v = /* @__PURE__ */ Y(() => Vx(s(f), s(c))), w = /* @__PURE__ */ Y(() => [...s(v).inScene, ...s(v).available].map((z) => z.id));
  ht(() => {
    if (e.open)
      return rn(() => {
        m(d, e.value, !0), m(c, ""), m(u, null), m(f, e.sceneFamilies(), !0);
        const z = s(o)?.getBoundingClientRect();
        z && m(
          l,
          {
            left: z.right + 16,
            top: Math.max(8, Math.min(z.top - 12, window.innerHeight - 320 - 8))
          },
          !0
        ), Hr().then(() => {
          s(i)?.showPopover(), h = fn(s(a));
        });
      }), () => {
        m(u, null), e.onPreview(null), h?.(), h = null;
      };
  });
  function b(z) {
    z.preventDefault();
  }
  function k(z) {
    s(u) !== z && (m(u, z, !0), e.onPreview(z));
  }
  function P() {
    s(u) !== null && (m(u, null), e.onPreview(null));
  }
  function x() {
    e.onToggle(!1);
  }
  function E(z) {
    e.onPick(z), x();
  }
  function S(z) {
    const H = Gx(z, s(u) ?? s(d), s(w));
    H && (z.preventDefault(), z.stopPropagation(), H.kind === "focusSearch" ? s(a)?.focus() : H.kind === "close" ? x() : H.kind === "select" ? E(H.id) : H.kind === "hover" && (k(H.id), Hr().then(() => s(i)?.querySelector('[data-hovered="true"]')?.scrollIntoView({ block: "nearest" }))));
  }
  function T(z) {
    m(c, z, !0);
    const H = s(u) ?? s(d);
    if (!z.trim() || H !== null && s(w).includes(H)) return;
    const [J] = s(w);
    J === void 0 ? P() : k(J);
  }
  function M(z) {
    if (!e.open) return;
    const H = br(z);
    H && (s(i)?.contains(H) || s(o)?.contains(H)) || e.onToggle(!1);
  }
  var B = yC();
  Je("pointerdown", sn, M);
  var N = Fe(B);
  let D;
  var W = I(N);
  {
    var se = (z) => {
      var H = pC(), J = Fe(H);
      De(J, 21, () => Kx, (re) => re.id, (re, ge) => {
        var q = hC();
        let ae;
        var ke = I(q);
        st(ke, {
          get name() {
            return s(ge).icon;
          },
          size: 14
        }), V(() => {
          R(q, "aria-checked", s(g) === s(ge).id), R(q, "aria-label", s(ge).label), R(q, "title", s(ge).label), ae = xe(q, 1, "svelte-mrzf0o", null, ae, { on: s(g) === s(ge).id });
        }), O("mousedown", q, b), O("click", q, () => e.onPick(s(ge).id)), A(re, q);
      }), A(z, H);
    };
    j(W, (z) => {
      r() || z(se);
    });
  }
  var X = y(W, 2);
  let ne;
  var G = I(X);
  st(G, { name: "text", size: 14 }), Ze(X, (z) => m(o, z), () => s(o));
  var Z = y(N, 2);
  {
    var K = (z) => {
      var H = _C();
      let J;
      var re = I(H);
      Ze(re, (_e) => m(a, _e), () => s(a));
      var ge = y(re, 2), q = I(ge);
      {
        var ae = (_e) => {
          var et = gC(), me = y(I(et), 2);
          De(me, 17, () => s(v).inScene, (Te) => Te.id, (Te, ee) => {
            n(Te, () => s(ee));
          }), A(_e, et);
        };
        j(q, (_e) => {
          s(v).inScene.length && _e(ae);
        });
      }
      var ke = y(q, 2);
      {
        var Ie = (_e) => {
          var et = vC(), me = y(I(et), 2);
          De(me, 17, () => s(v).available, (Te) => Te.id, (Te, ee) => {
            n(Te, () => s(ee));
          }), A(_e, et);
        };
        j(ke, (_e) => {
          s(v).available.length && _e(Ie);
        });
      }
      var Me = y(ke, 2);
      {
        var Be = (_e) => {
          var et = mC();
          A(_e, et);
        };
        j(Me, (_e) => {
          s(w).length === 0 && _e(Be);
        });
      }
      Ze(H, (_e) => m(i, _e), () => s(i)), V(() => {
        J = it(H, "", J, { left: `${s(l).left}px`, top: `${s(l).top}px` }), kn(re, s(c));
      }), O("keydown", H, S), Je("pointerleave", H, P), O("input", re, (_e) => T(_e.currentTarget.value)), A(z, H);
    };
    j(Z, (z) => {
      e.open && z(K);
    });
  }
  V(
    (z) => {
      D = xe(N, 1, "fonts svelte-mrzf0o", null, D, { compact: r() }), ne = xe(X, 1, "trigger svelte-mrzf0o", null, ne, { on: e.open }), R(X, "aria-expanded", e.open), R(X, "title", z);
    },
    [() => `Font family: ${Jx(s(g))}`]
  ), O("mousedown", X, b), O("click", X, () => e.onToggle(!e.open)), A(t, B), Ge();
}
$e(["mousedown", "mousemove", "click", "keydown", "input"]);
var bC = /* @__PURE__ */ L('<button type="button"> </button>'), wC = /* @__PURE__ */ L('<div class="seg svelte-z07owh" role="group"></div>');
function cn(t, e) {
  Ve(e, !0);
  function n(o) {
    o.preventDefault();
  }
  var r = wC();
  De(r, 21, () => e.options, (o) => String(o.value), (o, i) => {
    var a = bC();
    let l;
    var c = le(a, !0);
    V(() => {
      R(a, "aria-pressed", s(i).value === e.value), l = xe(a, 1, "svelte-z07owh", null, l, { on: s(i).value === e.value }), ce(c, s(i).label);
    }), O("mousedown", a, n), O("click", a, () => e.onPick(s(i).value)), A(o, a);
  }), V(() => R(r, "aria-label", e.ariaLabel)), A(t, r), Ge();
}
$e(["mousedown", "click"]);
var kC = /* @__PURE__ */ L('<button type="button" role="radio"><!></button>'), SC = /* @__PURE__ */ L('<div class="choice svelte-1ncc7rn" role="radiogroup"></div>');
function Lr(t, e) {
  Ve(e, !0);
  function n(o) {
    o.preventDefault();
  }
  var r = SC();
  De(r, 21, () => e.options, (o) => o.value, (o, i) => {
    var a = kC();
    let l;
    var c = I(a);
    st(c, {
      get name() {
        return s(i).icon;
      },
      size: 14
    }), V(() => {
      R(a, "aria-checked", s(i).value === e.value), R(a, "aria-label", s(i).label), R(a, "title", s(i).label), l = xe(a, 1, "svelte-1ncc7rn", null, l, { on: s(i).value === e.value });
    }), O("mousedown", a, n), O("click", a, () => e.onPick(s(i).value)), A(o, a);
  }), V(() => R(r, "aria-label", e.ariaLabel)), A(t, r), Ge();
}
$e(["mousedown", "click"]);
var xC = /* @__PURE__ */ L('<button type="button" class="svelte-p241vi"><!></button>'), EC = /* @__PURE__ */ L('<div class="icons svelte-p241vi"></div>');
function Xn(t, e) {
  function n(o) {
    o.preventDefault();
  }
  var r = EC();
  De(r, 21, () => e.buttons, (o) => o.label, (o, i) => {
    var a = xC(), l = I(a);
    st(l, {
      get name() {
        return s(i).icon;
      },
      size: 14
    }), V(() => {
      R(a, "aria-label", s(i).label), R(a, "title", s(i).label);
    }), O("mousedown", a, n), O("click", a, function(...c) {
      s(i).onPick?.apply(this, c);
    }), A(o, a);
  }), A(t, r);
}
$e(["mousedown", "click"]);
var Bp = /* @__PURE__ */ L("<!> <!> <!> <!> <!>", 1), TC = /* @__PURE__ */ L('<button type="button" role="radio"><span> </span></button>'), CC = /* @__PURE__ */ L('<div class="heads svelte-16slo78" role="radiogroup"></div>'), AC = /* @__PURE__ */ L('<div class="arrowheads svelte-16slo78"></div>'), PC = /* @__PURE__ */ L("<!> <!>", 1), IC = /* @__PURE__ */ L('<div class="font-size svelte-16slo78"><!> <input type="number" aria-label="Font size in pixels" placeholder="mixed" class="svelte-16slo78"/></div>'), MC = /* @__PURE__ */ L("<!> <!> <!> <!>", 1), OC = /* @__PURE__ */ L('<input type="number" aria-label="Sides" placeholder="mixed"/>'), zC = /* @__PURE__ */ L('<input type="range" aria-label="Ratio" class="svelte-16slo78"/>'), LC = /* @__PURE__ */ L("<!> <!> <!>", 1), RC = /* @__PURE__ */ L('<input type="range" aria-label="Opacity" class="svelte-16slo78"/>');
function Nn(t, e) {
  Ve(e, !0);
  const n = /* @__PURE__ */ Y(() => Vm(e.summary)), r = /* @__PURE__ */ Y(() => [
    { end: "start", value: e.summary.startArrowhead },
    { end: "end", value: e.summary.endArrowhead }
  ]);
  function o(S, T) {
    e.run((M) => M.setArrowheads({ [S]: T }));
  }
  const i = /* @__PURE__ */ Y(() => e.summary.opacity ?? e.engine?.getNextStyle().opacity ?? 100), a = /* @__PURE__ */ Y(() => e.summary.opacity === null ? "mixed" : `${e.summary.opacity}%`);
  let l = !1;
  function c(S) {
    l && (l = !1, e.onApply({ opacity: Number(S) }));
  }
  const u = /* @__PURE__ */ Y(() => e.summary.figureRatio ?? (Yn.min + Yn.max) / 2), f = /* @__PURE__ */ Y(() => e.summary.figureRatio === null ? "mixed" : e.summary.figureRatio.toFixed(2));
  let d = !1;
  function h(S) {
    d && (d = !1, e.onApply({ figureRatio: Number(S) }));
  }
  var g = un(), v = Fe(g);
  {
    var w = (S) => {
      var T = Bp(), M = Fe(T);
      {
        var B = (K) => {
          je(K, {
            label: "Fill style",
            children: (z, H) => {
              cn(z, {
                ariaLabel: "Fill style",
                get options() {
                  return Zm;
                },
                get value() {
                  return e.summary.fillStyle;
                },
                onPick: (J) => e.onApply({ fillStyle: J })
              });
            }
          });
        };
        j(M, (K) => {
          e.can.fill && K(B);
        });
      }
      var N = y(M, 2);
      {
        var D = (K) => {
          je(K, {
            label: "Width",
            children: (z, H) => {
              cn(z, {
                ariaLabel: "Stroke width",
                get options() {
                  return jm;
                },
                get value() {
                  return e.summary.strokeWidth;
                },
                onPick: (J) => e.onApply({ strokeWidth: Number(J) })
              });
            }
          });
        };
        j(N, (K) => {
          e.can.strokeWidth && K(D);
        });
      }
      var W = y(N, 2);
      {
        var se = (K) => {
          je(K, {
            label: "Stroke style",
            children: (z, H) => {
              cn(z, {
                ariaLabel: "Stroke style",
                get options() {
                  return Um;
                },
                get value() {
                  return e.summary.strokeStyle;
                },
                onPick: (J) => e.onApply({ strokeStyle: J })
              });
            }
          });
        };
        j(W, (K) => {
          e.can.strokeStyle && K(se);
        });
      }
      var X = y(W, 2);
      {
        var ne = (K) => {
          je(K, {
            label: "Sloppiness",
            children: (z, H) => {
              cn(z, {
                ariaLabel: "Sloppiness",
                get options() {
                  return Hm;
                },
                get value() {
                  return e.summary.roughness;
                },
                onPick: (J) => e.onApply({ roughness: Number(J) })
              });
            }
          });
        };
        j(X, (K) => {
          e.can.sloppiness && K(ne);
        });
      }
      var G = y(X, 2);
      {
        var Z = (K) => {
          je(K, {
            label: "Edges",
            children: (z, H) => {
              cn(z, {
                ariaLabel: "Edges",
                get options() {
                  return Wm;
                },
                get value() {
                  return e.summary.edges;
                },
                onPick: (J) => e.onApply({ roundness: ua(J === "round" ? "round" : "sharp") })
              });
            }
          });
        };
        j(G, (K) => {
          e.can.roundness && K(Z);
        });
      }
      A(S, T);
    }, b = (S) => {
      var T = PC(), M = Fe(T);
      {
        var B = (W) => {
          je(W, {
            label: "Arrow type",
            children: (se, X) => {
              Lr(se, {
                ariaLabel: "Arrow type",
                get options() {
                  return ed;
                },
                get value() {
                  return e.summary.arrowType;
                },
                onPick: (ne) => e.run((G) => G.setArrowType(ne))
              });
            }
          });
        };
        j(M, (W) => {
          e.can.arrowType && W(B);
        });
      }
      var N = y(M, 2);
      {
        var D = (W) => {
          je(W, {
            label: "Arrowheads",
            children: (se, X) => {
              var ne = AC();
              De(ne, 21, () => s(r), (G) => G.end, (G, Z) => {
                var K = CC();
                De(K, 20, () => qu, (z) => z, (z, H) => {
                  var J = TC();
                  let re;
                  var ge = I(J);
                  let q;
                  var ae = le(ge, !0);
                  V(() => {
                    R(J, "aria-checked", s(Z).value === H), R(J, "aria-label", `${s(Z).end === "start" ? "Start" : "End"} ${Vo[H]}`), R(J, "title", Vo[H]), re = xe(J, 1, "svelte-16slo78", null, re, { on: s(Z).value === H }), q = xe(ge, 1, "svelte-16slo78", null, q, { flip: s(Z).end === "start" }), ce(ae, Yu[H]);
                  }), O("click", J, () => o(s(Z).end, H)), A(z, J);
                }), V(() => R(K, "aria-label", `${s(Z).end === "start" ? "Start" : "End"} arrowhead`)), A(G, K);
              }), A(se, ne);
            }
          });
        };
        j(N, (W) => {
          e.can.arrowheads && W(D);
        });
      }
      A(S, T);
    }, k = (S) => {
      var T = MC(), M = Fe(T);
      {
        var B = (G) => {
          je(G, {
            label: "Font size",
            children: (Z, K) => {
              var z = IC(), H = I(z);
              cn(H, {
                ariaLabel: "Font size",
                get options() {
                  return Km;
                },
                get value() {
                  return e.summary.fontSize;
                },
                onPick: (re) => e.run((ge) => ge.setFontSize(Number(re)))
              });
              var J = y(H, 2);
              R(J, "min", 1), R(J, "max", 1e3), R(J, "step", 1), V(() => kn(J, e.summary.fontSize ?? "")), O("change", J, (re) => {
                const ge = Gm(re.currentTarget.value);
                ge !== null && e.run((q) => q.setFontSize(ge));
              }), A(Z, z);
            }
          });
        };
        j(M, (G) => {
          e.can.text && G(B);
        });
      }
      var N = y(M, 2);
      {
        var D = (G) => {
          je(G, {
            label: "Text align",
            children: (Z, K) => {
              Lr(Z, {
                ariaLabel: "Text alignment",
                get options() {
                  return Qu;
                },
                get value() {
                  return e.summary.textAlign;
                },
                onPick: (z) => e.run((H) => H.setTextAlign(z))
              });
            }
          });
        };
        j(N, (G) => {
          e.can.textAlign && G(D);
        });
      }
      var W = y(N, 2);
      {
        var se = (G) => {
          je(G, {
            label: "Vertical align",
            children: (Z, K) => {
              Lr(Z, {
                ariaLabel: "Vertical text alignment",
                get options() {
                  return $u;
                },
                get value() {
                  return e.summary.verticalAlign;
                },
                onPick: (z) => e.run((H) => H.setVerticalAlign(z))
              });
            }
          });
        };
        j(W, (G) => {
          e.can.verticalAlign && G(se);
        });
      }
      var X = y(W, 2);
      {
        var ne = (G) => {
          je(G, {
            label: "Text wrap",
            children: (Z, K) => {
              cn(Z, {
                ariaLabel: "Text wrap",
                get options() {
                  return Jm;
                },
                get value() {
                  return s(n);
                },
                onPick: (z) => e.run((H) => H.setTextWrap(z === "wrap"))
              });
            }
          });
        };
        j(X, (G) => {
          e.can.wrap && G(ne);
        });
      }
      A(S, T);
    }, P = (S) => {
      var T = LC(), M = Fe(T);
      {
        var B = (X) => {
          je(X, {
            label: "Shape",
            children: (ne, G) => {
              Lr(ne, {
                ariaLabel: "Shape",
                get options() {
                  return td;
                },
                get value() {
                  return e.summary.figureKind;
                },
                onPick: (Z) => e.onApply({ figureKind: Z })
              });
            }
          });
        };
        j(M, (X) => {
          e.can.figureKind && X(B);
        });
      }
      var N = y(M, 2);
      {
        var D = (X) => {
          je(X, {
            label: "Sides",
            children: (ne, G) => {
              var Z = OC();
              R(Z, "step", 1), V(() => {
                R(Z, "min", da.min), R(Z, "max", da.max), kn(Z, e.summary.figureSides ?? "");
              }), O("change", Z, (K) => {
                const z = Number(K.currentTarget.value);
                Number.isFinite(z) && e.onApply({ figureSides: z });
              }), A(ne, Z);
            }
          });
        };
        j(N, (X) => {
          e.can.figureSides && X(D);
        });
      }
      var W = y(N, 2);
      {
        var se = (X) => {
          {
            let ne = /* @__PURE__ */ Y(() => `Ratio — ${s(f)}`);
            je(X, {
              get label() {
                return s(ne);
              },
              children: (G, Z) => {
                var K = zC();
                V(() => {
                  R(K, "min", Yn.min), R(K, "max", Yn.max), R(K, "step", Yn.step), kn(K, s(u)), R(K, "aria-valuetext", s(f));
                }), O("input", K, (z) => {
                  d = !0, e.onPreview({ figureRatio: Number(z.currentTarget.value) });
                }), O("change", K, (z) => h(z.currentTarget.value)), O("pointerup", K, (z) => h(z.currentTarget.value)), A(G, K);
              }
            });
          }
        };
        j(W, (X) => {
          e.can.figureRatio && X(se);
        });
      }
      A(S, T);
    }, x = (S) => {
      {
        let T = /* @__PURE__ */ Y(() => `Opacity — ${s(a)}`);
        je(S, {
          get label() {
            return s(T);
          },
          children: (M, B) => {
            var N = RC();
            R(N, "min", 0), R(N, "max", 100), R(N, "step", 10), V(() => {
              kn(N, s(i)), R(N, "aria-valuetext", s(a));
            }), O("input", N, (D) => {
              l = !0, e.onPreview({ opacity: Number(D.currentTarget.value) });
            }), O("change", N, (D) => c(D.currentTarget.value)), O("pointerup", N, (D) => c(D.currentTarget.value)), A(M, N);
          }
        });
      }
    }, E = (S) => {
      var T = Bp(), M = Fe(T);
      {
        var B = (K) => {
          je(K, {
            label: "Layers",
            children: (z, H) => {
              {
                let J = /* @__PURE__ */ Y(() => [
                  {
                    label: `Send to back (${On("back")})`,
                    icon: "sendToBack",
                    onPick: () => e.run((re) => re.reorderSelection("back"))
                  },
                  {
                    label: `Send backward (${On("backward")})`,
                    icon: "backward",
                    onPick: () => e.run((re) => re.reorderSelection("backward"))
                  },
                  {
                    label: `Bring forward (${On("forward")})`,
                    icon: "forward",
                    onPick: () => e.run((re) => re.reorderSelection("forward"))
                  },
                  {
                    label: `Bring to front (${On("front")})`,
                    icon: "bringToFront",
                    onPick: () => e.run((re) => re.reorderSelection("front"))
                  }
                ]);
                Xn(z, {
                  get buttons() {
                    return s(J);
                  }
                });
              }
            }
          });
        };
        j(M, (K) => {
          e.can.layers && K(B);
        });
      }
      var N = y(M, 2);
      {
        var D = (K) => {
          je(K, {
            label: "Mirror",
            children: (z, H) => {
              Xn(z, {
                buttons: [
                  {
                    label: "Flip horizontally",
                    icon: "flipHorizontal",
                    onPick: () => e.run((J) => J.flipSelection("horizontal"))
                  },
                  {
                    label: "Flip vertically",
                    icon: "flipVertical",
                    onPick: () => e.run((J) => J.flipSelection("vertical"))
                  }
                ]
              });
            }
          });
        };
        j(N, (K) => {
          e.can.mirror && K(D);
        });
      }
      var W = y(N, 2);
      {
        var se = (K) => {
          je(K, {
            label: "Group",
            children: (z, H) => {
              Xn(z, {
                buttons: [
                  {
                    label: "Group selection",
                    icon: "group",
                    onPick: () => e.run((J) => J.groupSelection())
                  },
                  {
                    label: "Ungroup selection",
                    icon: "ungroup",
                    onPick: () => e.run((J) => J.ungroupSelection())
                  }
                ]
              });
            }
          });
        };
        j(W, (K) => {
          e.can.group && K(se);
        });
      }
      var X = y(W, 2);
      {
        var ne = (K) => {
          je(K, {
            label: "Align",
            children: (z, H) => {
              Xn(z, {
                buttons: [
                  {
                    label: "Align left",
                    icon: "alignLeft",
                    onPick: () => e.run((J) => J.alignSelection("left"))
                  },
                  {
                    label: "Align horizontal centres",
                    icon: "alignCenterX",
                    onPick: () => e.run((J) => J.alignSelection("centerX"))
                  },
                  {
                    label: "Align right",
                    icon: "alignRight",
                    onPick: () => e.run((J) => J.alignSelection("right"))
                  },
                  {
                    label: "Align top",
                    icon: "alignTop",
                    onPick: () => e.run((J) => J.alignSelection("top"))
                  },
                  {
                    label: "Align vertical centres",
                    icon: "alignCenterY",
                    onPick: () => e.run((J) => J.alignSelection("centerY"))
                  },
                  {
                    label: "Align bottom",
                    icon: "alignBottom",
                    onPick: () => e.run((J) => J.alignSelection("bottom"))
                  }
                ]
              });
            }
          });
        };
        j(X, (K) => {
          e.can.align && K(ne);
        });
      }
      var G = y(X, 2);
      {
        var Z = (K) => {
          je(K, {
            label: "Distribute",
            children: (z, H) => {
              Xn(z, {
                buttons: [
                  {
                    label: "Distribute horizontally",
                    icon: "distributeX",
                    onPick: () => e.run((J) => J.distributeSelection("x"))
                  },
                  {
                    label: "Distribute vertically",
                    icon: "distributeY",
                    onPick: () => e.run((J) => J.distributeSelection("y"))
                  }
                ]
              });
            }
          });
        };
        j(G, (K) => {
          e.can.distribute && K(Z);
        });
      }
      A(S, T);
    };
    j(v, (S) => {
      e.section === "shape" ? S(w) : e.section === "arrow" ? S(b, 1) : e.section === "text" ? S(k, 2) : e.section === "figure" ? S(P, 3) : e.section === "opacity" ? S(x, 4) : e.section === "actions" && S(E, 5);
    });
  }
  A(t, g), Ge();
}
$e(["click", "change", "input", "pointerup"]);
const P1 = 32, I1 = 6, jp = 9, M1 = jp * P1 + (jp - 1) * I1, O1 = P1 + I1;
function FC(t) {
  return t >= M1 + O1;
}
function DC(t) {
  return t >= M1 + 2 * O1;
}
function NC(t, e) {
  const n = [];
  e.strokeColor && n.push("stroke"), e.backgroundColor && n.push("background"), (e.fill || e.strokeWidth || e.strokeStyle || e.sloppiness) && n.push("shape properties"), (e.arrowType || e.arrowheads) && n.push("arrow properties"), e.polygon && n.push("polygon"), (e.text || e.textAlign || e.verticalAlign || e.wrap) && n.push("text"), e.figureKind && n.push("figure"), e.opacity && n.push("opacity"), (e.layers || e.mirror || e.group || e.align || e.distribute) && n.push("layer actions");
  const r = FC(t), o = DC(t), i = ["undo", "redo"];
  return o && i.push("duplicate"), r && i.push("delete"), {
    left: n,
    right: i,
    overflow: [
      ...o ? [] : ["duplicate"],
      ...r ? [] : ["delete"]
    ]
  };
}
var Up = /* @__PURE__ */ L('<div class="slot colour svelte-usmj63"><!></div>'), BC = /* @__PURE__ */ L('<button type="button" aria-label="Close shape into a filled polygon" title="Close the line into a filled shape"><!></button>'), jC = /* @__PURE__ */ L('<div class="slot pop svelte-usmj63"><button type="button" aria-haspopup="dialog"><!></button></div>'), UC = /* @__PURE__ */ L('<button type="button" class="tool svelte-usmj63" aria-label="Undo" title="Undo"><!></button>'), HC = /* @__PURE__ */ L('<button type="button" class="tool svelte-usmj63" aria-label="Redo" title="Redo"><!></button>'), WC = /* @__PURE__ */ L('<button type="button" class="tool svelte-usmj63" aria-label="Duplicate selection" title="Duplicate selection"><!></button>'), ZC = /* @__PURE__ */ L('<button type="button" class="tool svelte-usmj63" aria-label="Delete selection" title="Delete selection"><!></button>'), KC = /* @__PURE__ */ L("<!> <!>", 1), JC = /* @__PURE__ */ L('<button type="button" class="sheet-action svelte-usmj63" aria-label="Duplicate selection"><!> <span>Duplicate</span></button>'), VC = /* @__PURE__ */ L('<button type="button" class="sheet-action svelte-usmj63" aria-label="Delete selection"><!> <span>Delete</span></button>'), GC = /* @__PURE__ */ L("<!> <!> <!>", 1), qC = /* @__PURE__ */ L('<div class="sheet draw-panel svelte-usmj63" role="dialog"><!></div>'), YC = /* @__PURE__ */ L('<div class="mobile-strip-row svelte-usmj63" role="toolbar" aria-label="Shape actions"><!> <span class="gap svelte-usmj63" aria-hidden="true"></span> <!></div> <!>', 1);
function XC(t, e) {
  Ve(e, !0);
  let n = he(e, "themeMode", 3, "light"), r = /* @__PURE__ */ F(null), o = /* @__PURE__ */ F(null), i = /* @__PURE__ */ F(!1), a = /* @__PURE__ */ F(0), l = /* @__PURE__ */ F(void 0);
  function c() {
    const G = s(l)?.parentElement ?? null;
    if (!G) {
      m(a, typeof window > "u" ? 0 : window.innerWidth, !0);
      return;
    }
    const Z = getComputedStyle(G);
    m(a, G.clientWidth - parseFloat(Z.paddingLeft || "0") - parseFloat(Z.paddingRight || "0"));
  }
  ht(() => {
    if (!s(l)) return;
    c();
    const G = s(l).parentElement;
    if (!G) return;
    const Z = new ResizeObserver(c);
    return Z.observe(G), () => Z.disconnect();
  });
  const u = /* @__PURE__ */ Y(() => e.summary.count > 0 ? e.can : { ...e.can, strokeColor: !0, backgroundColor: !0 }), f = /* @__PURE__ */ Y(() => NC(s(a), s(u))), d = /* @__PURE__ */ Y(() => Go("stroke", e.summary.strokeDomain, n())), h = /* @__PURE__ */ Y(() => Go("background", e.summary.backgroundDomain, n())), g = /* @__PURE__ */ Y(() => e.engine?.getNextStyle() ?? null), v = /* @__PURE__ */ Y(() => e.summary.count > 0 ? e.summary.strokeColor : s(g)?.strokeColor ?? null), w = /* @__PURE__ */ Y(() => e.summary.count > 0 ? e.summary.backgroundColor : s(g)?.backgroundColor ?? null);
  function b(G) {
    return () => Xu(e.engine?.colorCounts(G === "stroke" ? "strokeColor" : "backgroundColor") ?? []);
  }
  function k(G) {
    m(r, s(r) === G ? null : G, !0), m(o, null), m(i, !1);
  }
  function P(G) {
    const Z = br(G);
    Z && s(l)?.contains(Z) || (m(r, null), m(o, null), m(i, !1));
  }
  const x = /* @__PURE__ */ Y(() => e.summary.isPolygon ?? !1);
  let E = 0;
  async function S(G) {
    const Z = ++E;
    e.engine && (await qo(document.fonts, e.engine.fontFamily(G ?? void 0)), Z === E && e.run((K) => K.previewFontFamily(G ?? void 0)));
  }
  async function T(G) {
    e.engine && (E++, e.engine.previewFontFamily(void 0), await qo(document.fonts, e.engine.fontFamily(G)), e.run((Z) => Z.setFontFamily(G)));
  }
  const M = {
    stroke: "Stroke",
    background: "Background",
    "shape properties": "Shape properties",
    "arrow properties": "Arrow properties",
    polygon: "Close shape",
    text: "Text properties",
    figure: "Figure properties",
    opacity: "Opacity",
    "layer actions": "Layer actions"
  }, B = {
    stroke: "rectangle",
    background: "rectangle",
    "shape properties": "rectangle",
    "arrow properties": "arrow",
    polygon: "polygonClosed",
    text: "text",
    figure: "figure",
    opacity: "opacity",
    "layer actions": "sendToBack"
  };
  var N = YC();
  Je("pointerdown", sn, P);
  var D = Fe(N), W = I(D);
  De(W, 16, () => s(f).left, (G) => G, (G, Z) => {
    var K = un(), z = Fe(K);
    {
      var H = (q) => {
        var ae = Up(), ke = I(ae);
        {
          let Ie = /* @__PURE__ */ Y(() => s(o) === "stroke"), Me = /* @__PURE__ */ Y(() => b("stroke"));
          Xo(ke, {
            get label() {
              return s(d).label;
            },
            kind: "stroke",
            get value() {
              return s(v);
            },
            get picks() {
              return s(d).picks;
            },
            get hideTransparent() {
              return s(d).hideTransparent;
            },
            get open() {
              return s(Ie);
            },
            get customColors() {
              return s(Me);
            },
            onToggle: (Be) => m(o, Be ? "stroke" : null, !0),
            onPick: (Be) => {
              e.onApply({ strokeColor: Be }), m(o, null);
            },
            compact: !0
          });
        }
        A(q, ae);
      }, J = (q) => {
        var ae = Up(), ke = I(ae);
        {
          let Ie = /* @__PURE__ */ Y(() => s(o) === "background"), Me = /* @__PURE__ */ Y(() => b("background"));
          Xo(ke, {
            get label() {
              return s(h).label;
            },
            kind: "background",
            get value() {
              return s(w);
            },
            get picks() {
              return s(h).picks;
            },
            get hideTransparent() {
              return s(h).hideTransparent;
            },
            get open() {
              return s(Ie);
            },
            get customColors() {
              return s(Me);
            },
            onToggle: (Be) => m(o, Be ? "background" : null, !0),
            onPick: (Be) => {
              e.onApply({ backgroundColor: Be }), m(o, null);
            },
            compact: !0
          });
        }
        A(q, ae);
      }, re = (q) => {
        var ae = BC();
        let ke;
        var Ie = I(ae);
        st(Ie, { name: "polygonClosed", size: 16 }), V(() => {
          ke = xe(ae, 1, "tool svelte-usmj63", null, ke, { on: s(x) }), R(ae, "aria-pressed", s(x));
        }), O("click", ae, () => e.run((Me) => Me.togglePolygon())), A(q, ae);
      }, ge = (q) => {
        var ae = jC(), ke = I(ae);
        let Ie;
        var Me = I(ke);
        st(Me, {
          get name() {
            return B[Z];
          },
          size: 16
        }), V(() => {
          Ie = xe(ke, 1, "tool svelte-usmj63", null, Ie, { on: s(r) === Z }), R(ke, "aria-label", M[Z]), R(ke, "aria-expanded", s(r) === Z), R(ke, "title", M[Z]);
        }), O("click", ke, () => k(Z)), A(q, ae);
      };
      j(z, (q) => {
        Z === "stroke" ? q(H) : Z === "background" ? q(J, 1) : Z === "polygon" ? q(re, 2) : q(ge, -1);
      });
    }
    A(G, K);
  });
  var se = y(W, 4);
  De(se, 16, () => s(f).right, (G) => G, (G, Z) => {
    var K = un(), z = Fe(K);
    {
      var H = (q) => {
        var ae = UC(), ke = I(ae);
        st(ke, { name: "undo", size: 16 }), O("click", ae, () => e.run((Ie) => Ie.undo())), A(q, ae);
      }, J = (q) => {
        var ae = HC(), ke = I(ae);
        st(ke, { name: "redo", size: 16 }), O("click", ae, () => e.run((Ie) => Ie.redo())), A(q, ae);
      }, re = (q) => {
        var ae = un(), ke = Fe(ae);
        {
          var Ie = (Me) => {
            var Be = WC(), _e = I(Be);
            st(_e, { name: "copy", size: 16 }), O("click", Be, () => e.run((et) => et.duplicateSelection())), A(Me, Be);
          };
          j(ke, (Me) => {
            e.summary.count > 0 && Me(Ie);
          });
        }
        A(q, ae);
      }, ge = (q) => {
        var ae = un(), ke = Fe(ae);
        {
          var Ie = (Me) => {
            var Be = ZC(), _e = I(Be);
            st(_e, { name: "trash", size: 16 }), O("click", Be, () => e.run((et) => et.deleteSelection())), A(Me, Be);
          };
          j(ke, (Me) => {
            e.summary.count > 0 && Me(Ie);
          });
        }
        A(q, ae);
      };
      j(z, (q) => {
        Z === "undo" ? q(H) : Z === "redo" ? q(J, 1) : Z === "duplicate" ? q(re, 2) : Z === "delete" && q(ge, 3);
      });
    }
    A(G, K);
  }), Ze(D, (G) => m(l, G), () => s(l));
  var X = y(D, 2);
  {
    var ne = (G) => {
      var Z = qC(), K = I(Z);
      {
        var z = (ae) => {
          Nn(ae, {
            section: "shape",
            get summary() {
              return e.summary;
            },
            get can() {
              return e.can;
            },
            get engine() {
              return e.engine;
            },
            get onApply() {
              return e.onApply;
            },
            get onPreview() {
              return e.onPreview;
            },
            get run() {
              return e.run;
            }
          });
        }, H = (ae) => {
          Nn(ae, {
            section: "arrow",
            get summary() {
              return e.summary;
            },
            get can() {
              return e.can;
            },
            get engine() {
              return e.engine;
            },
            get onApply() {
              return e.onApply;
            },
            get onPreview() {
              return e.onPreview;
            },
            get run() {
              return e.run;
            }
          });
        }, J = (ae) => {
          var ke = KC(), Ie = Fe(ke);
          {
            var Me = (_e) => {
              je(_e, {
                label: "Font family",
                children: (et, me) => {
                  pd(et, {
                    get value() {
                      return e.summary.fontFamily;
                    },
                    get open() {
                      return s(i);
                    },
                    sceneFamilies: () => e.engine?.sceneFontFamilies() ?? [],
                    stackOf: (Te) => e.engine?.fontFamily(Te) ?? "sans-serif",
                    onToggle: (Te) => m(i, Te, !0),
                    onPick: (Te) => {
                      T(Te);
                    },
                    onPreview: (Te) => {
                      S(Te);
                    }
                  });
                }
              });
            };
            j(Ie, (_e) => {
              e.can.text && _e(Me);
            });
          }
          var Be = y(Ie, 2);
          Nn(Be, {
            section: "text",
            get summary() {
              return e.summary;
            },
            get can() {
              return e.can;
            },
            get engine() {
              return e.engine;
            },
            get onApply() {
              return e.onApply;
            },
            get onPreview() {
              return e.onPreview;
            },
            get run() {
              return e.run;
            }
          }), A(ae, ke);
        }, re = (ae) => {
          Nn(ae, {
            section: "figure",
            get summary() {
              return e.summary;
            },
            get can() {
              return e.can;
            },
            get engine() {
              return e.engine;
            },
            get onApply() {
              return e.onApply;
            },
            get onPreview() {
              return e.onPreview;
            },
            get run() {
              return e.run;
            }
          });
        }, ge = (ae) => {
          Nn(ae, {
            section: "opacity",
            get summary() {
              return e.summary;
            },
            get can() {
              return e.can;
            },
            get engine() {
              return e.engine;
            },
            get onApply() {
              return e.onApply;
            },
            get onPreview() {
              return e.onPreview;
            },
            get run() {
              return e.run;
            }
          });
        }, q = (ae) => {
          var ke = GC(), Ie = Fe(ke);
          Nn(Ie, {
            section: "actions",
            get summary() {
              return e.summary;
            },
            get can() {
              return e.can;
            },
            get engine() {
              return e.engine;
            },
            get onApply() {
              return e.onApply;
            },
            get onPreview() {
              return e.onPreview;
            },
            get run() {
              return e.run;
            }
          });
          var Me = y(Ie, 2);
          {
            var Be = (ee) => {
              je(ee, {
                label: "Duplicate",
                children: (Q, ue) => {
                  var be = JC(), Ae = I(be);
                  st(Ae, { name: "copy", size: 14 }), O("click", be, () => e.run((Ne) => Ne.duplicateSelection())), A(Q, be);
                }
              });
            }, _e = /* @__PURE__ */ Y(() => s(f).overflow.includes("duplicate"));
            j(Me, (ee) => {
              s(_e) && ee(Be);
            });
          }
          var et = y(Me, 2);
          {
            var me = (ee) => {
              je(ee, {
                label: "Delete",
                children: (Q, ue) => {
                  var be = VC(), Ae = I(be);
                  st(Ae, { name: "trash", size: 14 }), O("click", be, () => e.run((Ne) => Ne.deleteSelection())), A(Q, be);
                }
              });
            }, Te = /* @__PURE__ */ Y(() => s(f).overflow.includes("delete"));
            j(et, (ee) => {
              s(Te) && ee(me);
            });
          }
          A(ae, ke);
        };
        j(K, (ae) => {
          s(r) === "shape properties" ? ae(z) : s(r) === "arrow properties" ? ae(H, 1) : s(r) === "text" ? ae(J, 2) : s(r) === "figure" ? ae(re, 3) : s(r) === "opacity" ? ae(ge, 4) : s(r) === "layer actions" && ae(q, 5);
        });
      }
      V(() => R(Z, "aria-label", M[s(r)])), A(G, Z);
    };
    j(X, (G) => {
      s(r) && G(ne);
    });
  }
  A(t, N), Ge();
}
$e(["click"]);
function QC(t, e) {
  const n = [];
  return t.strokeColor && n.push("stroke"), t.backgroundColor && n.push("background"), (t.fill || t.strokeWidth || t.strokeStyle || t.sloppiness || t.roundness || t.opacity) && n.push("shape properties"), (t.arrowType || t.arrowheads) && n.push("arrow properties"), t.text && n.push("font family"), (t.text || t.textAlign || t.verticalAlign || t.wrap) && n.push("text properties"), e && (n.push("duplicate"), n.push("delete"), n.push("actions")), n;
}
var Hp = /* @__PURE__ */ L('<button type="button" class="tool svelte-7vx1xp"><!></button>'), $C = /* @__PURE__ */ L('<button type="button" aria-haspopup="dialog"><!></button>'), eA = /* @__PURE__ */ L('<div class="item svelte-7vx1xp"><!></div>'), tA = /* @__PURE__ */ L("<!> <!>", 1), nA = /* @__PURE__ */ L('<div class="popover draw-panel svelte-7vx1xp" popover="manual" role="dialog" tabindex="-1"><!></div>'), rA = /* @__PURE__ */ L('<aside class="draw-panel panel svelte-7vx1xp" aria-label="Style panel" data-viewport-ui="side"><div class="column svelte-7vx1xp"></div></aside> <!>', 1);
function oA(t, e) {
  Ve(e, !0);
  let n = he(e, "themeMode", 3, "light"), r = /* @__PURE__ */ F(null), o = /* @__PURE__ */ F(null), i = /* @__PURE__ */ F(!1), a = /* @__PURE__ */ F(rt({ left: 0, top: 0 })), l = /* @__PURE__ */ F(void 0), c = /* @__PURE__ */ F(void 0), u = null;
  const f = /* @__PURE__ */ Y(() => QC(e.can, e.summary.count > 0)), d = /* @__PURE__ */ Y(() => Go("stroke", e.summary.strokeDomain, n())), h = /* @__PURE__ */ Y(() => Go("background", e.summary.backgroundDomain, n()));
  function g(D) {
    return () => Xu(e.engine?.colorCounts(D === "stroke" ? "strokeColor" : "backgroundColor") ?? []);
  }
  const v = {
    stroke: "Stroke",
    background: "Background",
    "shape properties": "Shape properties",
    "arrow properties": "Arrow properties",
    "font family": "Font family",
    "text properties": "Text properties",
    duplicate: "Duplicate selection",
    delete: "Delete selection",
    actions: "Selection actions"
  }, w = {
    stroke: "rectangle",
    background: "rectangle",
    "shape properties": "adjustments",
    "arrow properties": "arrow",
    "font family": "text",
    "text properties": "textSize",
    duplicate: "copy",
    delete: "trash",
    actions: "more"
  };
  function b(D, W) {
    if (m(o, null), m(i, !1), s(r) === D) {
      m(r, null);
      return;
    }
    const se = W.currentTarget;
    if (se) {
      const G = se.getBoundingClientRect();
      let Z = G.right + 8;
      Z + 208 > window.innerWidth - 8 && (Z = G.left - 208 - 8), Z + 208 > window.innerWidth - 8 && (Z = window.innerWidth - 208 - 8), m(
        a,
        {
          left: Math.max(8, Z),
          top: Math.max(8, Math.min(G.top - 8, window.innerHeight - 320 - 8))
        },
        !0
      );
    }
    m(r, D, !0);
  }
  ht(() => {
    if (s(r))
      return Hr().then(() => {
        s(c)?.showPopover(), u = fn(s(c));
      }), () => {
        u?.(), u = null;
      };
  });
  function k(D) {
    const W = br(D);
    W && (s(l)?.contains(W) || s(c)?.contains(W)) || (m(r, null), m(o, null), m(i, !1));
  }
  let P = 0;
  async function x(D) {
    const W = ++P;
    e.engine && (await qo(document.fonts, e.engine.fontFamily(D ?? void 0)), W === P && e.run((se) => se.previewFontFamily(D ?? void 0)));
  }
  async function E(D) {
    e.engine && (P++, e.engine.previewFontFamily(void 0), await qo(document.fonts, e.engine.fontFamily(D)), e.run((W) => W.setFontFamily(D)));
  }
  var S = rA();
  Je("pointerdown", sn, k);
  var T = Fe(S), M = I(T);
  De(M, 20, () => s(f), (D) => D, (D, W) => {
    var se = eA(), X = I(se);
    {
      var ne = (J) => {
        {
          let re = /* @__PURE__ */ Y(() => s(o) === "stroke"), ge = /* @__PURE__ */ Y(() => g("stroke"));
          Xo(J, {
            get label() {
              return s(d).label;
            },
            kind: "stroke",
            get value() {
              return e.summary.strokeColor;
            },
            get picks() {
              return s(d).picks;
            },
            get hideTransparent() {
              return s(d).hideTransparent;
            },
            get open() {
              return s(re);
            },
            get customColors() {
              return s(ge);
            },
            onToggle: (q) => m(o, q ? "stroke" : null, !0),
            onPick: (q) => {
              e.onApply({ strokeColor: q }), m(o, null);
            },
            compact: !0
          });
        }
      }, G = (J) => {
        {
          let re = /* @__PURE__ */ Y(() => s(o) === "background"), ge = /* @__PURE__ */ Y(() => g("background"));
          Xo(J, {
            get label() {
              return s(h).label;
            },
            kind: "background",
            get value() {
              return e.summary.backgroundColor;
            },
            get picks() {
              return s(h).picks;
            },
            get hideTransparent() {
              return s(h).hideTransparent;
            },
            get open() {
              return s(re);
            },
            get customColors() {
              return s(ge);
            },
            onToggle: (q) => m(o, q ? "background" : null, !0),
            onPick: (q) => {
              e.onApply({ backgroundColor: q }), m(o, null);
            },
            compact: !0
          });
        }
      }, Z = (J) => {
        pd(J, {
          get value() {
            return e.summary.fontFamily;
          },
          get open() {
            return s(i);
          },
          sceneFamilies: () => e.engine?.sceneFontFamilies() ?? [],
          stackOf: (re) => e.engine?.fontFamily(re) ?? "sans-serif",
          onToggle: (re) => m(i, re, !0),
          onPick: (re) => {
            E(re);
          },
          onPreview: (re) => {
            x(re);
          },
          compact: !0
        });
      }, K = (J) => {
        var re = Hp(), ge = I(re);
        st(ge, {
          get name() {
            return w[W];
          },
          size: 16
        }), V(() => {
          R(re, "aria-label", v[W]), R(re, "title", v[W]);
        }), O("click", re, () => e.run((q) => q.duplicateSelection())), A(J, re);
      }, z = (J) => {
        var re = Hp(), ge = I(re);
        st(ge, {
          get name() {
            return w[W];
          },
          size: 16
        }), V(() => {
          R(re, "aria-label", v[W]), R(re, "title", v[W]);
        }), O("click", re, () => e.run((q) => q.deleteSelection())), A(J, re);
      }, H = (J) => {
        var re = $C();
        let ge;
        var q = I(re);
        st(q, {
          get name() {
            return w[W];
          },
          size: 16
        }), V(() => {
          ge = xe(re, 1, "tool svelte-7vx1xp", null, ge, { on: s(r) === W }), R(re, "aria-label", v[W]), R(re, "aria-expanded", s(r) === W), R(re, "title", v[W]);
        }), O("click", re, (ae) => b(W, ae)), A(J, re);
      };
      j(X, (J) => {
        W === "stroke" ? J(ne) : W === "background" ? J(G, 1) : W === "font family" ? J(Z, 2) : W === "duplicate" ? J(K, 3) : W === "delete" ? J(z, 4) : J(H, -1);
      });
    }
    A(D, se);
  }), Ze(T, (D) => m(l, D), () => s(l));
  var B = y(T, 2);
  {
    var N = (D) => {
      var W = nA();
      let se;
      var X = I(W);
      {
        var ne = (z) => {
          var H = tA(), J = Fe(H);
          Nn(J, {
            section: "shape",
            get summary() {
              return e.summary;
            },
            get can() {
              return e.can;
            },
            get engine() {
              return e.engine;
            },
            get onApply() {
              return e.onApply;
            },
            get onPreview() {
              return e.onPreview;
            },
            get run() {
              return e.run;
            }
          });
          var re = y(J, 2);
          Nn(re, {
            section: "opacity",
            get summary() {
              return e.summary;
            },
            get can() {
              return e.can;
            },
            get engine() {
              return e.engine;
            },
            get onApply() {
              return e.onApply;
            },
            get onPreview() {
              return e.onPreview;
            },
            get run() {
              return e.run;
            }
          }), A(z, H);
        }, G = (z) => {
          Nn(z, {
            section: "arrow",
            get summary() {
              return e.summary;
            },
            get can() {
              return e.can;
            },
            get engine() {
              return e.engine;
            },
            get onApply() {
              return e.onApply;
            },
            get onPreview() {
              return e.onPreview;
            },
            get run() {
              return e.run;
            }
          });
        }, Z = (z) => {
          Nn(z, {
            section: "text",
            get summary() {
              return e.summary;
            },
            get can() {
              return e.can;
            },
            get engine() {
              return e.engine;
            },
            get onApply() {
              return e.onApply;
            },
            get onPreview() {
              return e.onPreview;
            },
            get run() {
              return e.run;
            }
          });
        }, K = (z) => {
          Nn(z, {
            section: "actions",
            get summary() {
              return e.summary;
            },
            get can() {
              return e.can;
            },
            get engine() {
              return e.engine;
            },
            get onApply() {
              return e.onApply;
            },
            get onPreview() {
              return e.onPreview;
            },
            get run() {
              return e.run;
            }
          });
        };
        j(X, (z) => {
          s(r) === "shape properties" ? z(ne) : s(r) === "arrow properties" ? z(G, 1) : s(r) === "text properties" ? z(Z, 2) : s(r) === "actions" && z(K, 3);
        });
      }
      Ze(W, (z) => m(c, z), () => s(c)), V(() => {
        R(W, "aria-label", v[s(r)]), se = it(W, "", se, { left: `${s(a).left}px`, top: `${s(a).top}px` });
      }), O("keydown", W, (z) => {
        z.key === "Escape" && (z.stopPropagation(), m(r, null));
      }), A(D, W);
    };
    j(B, (D) => {
      s(r) && D(N);
    });
  }
  A(t, S), Ge();
}
$e(["click", "keydown"]);
var iA = /* @__PURE__ */ L('<button type="button" class="preset-chip svelte-iipx5j"> </button>'), sA = /* @__PURE__ */ L('<input type="text" class="preset-rename svelte-iipx5j"/>'), aA = /* @__PURE__ */ L('<span class="preset-chip preset-chip--user svelte-iipx5j"><button type="button" class="svelte-iipx5j"> </button> <button type="button" class="preset-chip__action svelte-iipx5j">✎</button> <button type="button" class="preset-chip__action svelte-iipx5j">✕</button></span>'), lA = /* @__PURE__ */ L('<div class="preset-row svelte-iipx5j"><!> <!> <button type="button" class="preset-chip preset-chip--add svelte-iipx5j" aria-label="Save current style as a preset">+</button></div>'), cA = /* @__PURE__ */ L('<button type="button" title="Close the line into a filled shape"><!></button>'), uA = /* @__PURE__ */ L('<input type="number" aria-label="Sides" placeholder="mixed"/>'), dA = /* @__PURE__ */ L('<input type="range" aria-label="Ratio" class="svelte-iipx5j"/>'), fA = /* @__PURE__ */ L('<div class="font-size svelte-iipx5j"><!> <input type="number" aria-label="Font size in pixels" placeholder="mixed" class="svelte-iipx5j"/></div>'), hA = /* @__PURE__ */ L("<!> <!>", 1), pA = /* @__PURE__ */ L('<button type="button" role="radio"><span> </span></button>'), gA = /* @__PURE__ */ L('<div class="heads svelte-iipx5j" role="radiogroup"></div>'), vA = /* @__PURE__ */ L('<div class="arrowheads svelte-iipx5j"></div>'), mA = /* @__PURE__ */ L('<input type="range" aria-label="Opacity" class="svelte-iipx5j"/>'), _A = /* @__PURE__ */ L('<aside class="draw-panel panel svelte-iipx5j" aria-label="Style inspector" data-viewport-ui="side"><div class="title svelte-iipx5j"> </div> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!></aside>');
function yA(t, e) {
  Ve(e, !0);
  let n = he(e, "themeMode", 3, "light"), r = he(e, "builtinPresets", 19, () => []), o = he(e, "userPresets", 19, () => []), i = /* @__PURE__ */ F(null), a = /* @__PURE__ */ F("");
  function l(te) {
    m(i, te.id, !0), m(a, te.name, !0);
  }
  function c() {
    if (!s(i)) return;
    const te = s(a).trim();
    te && e.onRenamePreset?.(s(i), te), m(i, null);
  }
  const u = /* @__PURE__ */ Y(() => Go("stroke", e.summary.strokeDomain, n())), f = /* @__PURE__ */ Y(() => Go("background", e.summary.backgroundDomain, n())), d = /* @__PURE__ */ Y(() => {
    if (e.summary.count > 1) return `${e.summary.count} selected`;
    const te = e.summary.count === 1 ? e.summary.kinds[0] : void 0;
    return te ? te.charAt(0).toUpperCase() + te.slice(1) : "Style";
  });
  function h(te) {
    return () => Xu(e.engine?.colorCounts(te === "stroke" ? "strokeColor" : "backgroundColor") ?? []);
  }
  const g = /* @__PURE__ */ Y(() => e.summary.isPolygon ?? !1);
  let v = !1;
  function w(te) {
    v && (v = !1, e.onApply({ opacity: Number(te) }));
  }
  const b = /* @__PURE__ */ Y(() => e.summary.opacity ?? e.engine?.getNextStyle().opacity ?? 100), k = /* @__PURE__ */ Y(() => e.summary.opacity === null ? "mixed" : `${e.summary.opacity}%`);
  let P = !1;
  function x(te) {
    P && (P = !1, e.onApply({ figureRatio: Number(te) }));
  }
  const E = /* @__PURE__ */ Y(() => e.summary.figureRatio ?? (Yn.min + Yn.max) / 2), S = /* @__PURE__ */ Y(() => e.summary.figureRatio === null ? "mixed" : e.summary.figureRatio.toFixed(2)), T = /* @__PURE__ */ Y(() => [
    { end: "start", value: e.summary.startArrowhead },
    { end: "end", value: e.summary.endArrowhead }
  ]);
  function M(te, $) {
    e.run((fe) => fe.setArrowheads({ [te]: $ }));
  }
  let B = 0;
  async function N(te) {
    const $ = ++B;
    e.engine && (te !== null && await qo(document.fonts, e.engine.fontFamily(te)), $ === B && e.run((fe) => fe.previewFontFamily(te ?? void 0)));
  }
  async function D(te) {
    e.engine && (B++, e.engine.previewFontFamily(void 0), await qo(document.fonts, e.engine.fontFamily(te)), e.run(($) => $.setFontFamily(te)));
  }
  const W = /* @__PURE__ */ Y(() => Vm(e.summary));
  function se(te) {
    e.run(($) => $.setTextWrap(te === "wrap"));
  }
  var X = _A(), ne = I(X), G = le(ne, !0), Z = y(ne, 2);
  je(Z, {
    label: "Presets",
    children: (te, $) => {
      var fe = lA(), oe = I(fe);
      De(oe, 17, r, (bt) => bt.id, (bt, lt) => {
        var yt = iA(), St = le(yt, !0);
        V(() => {
          R(yt, "title", s(lt).name), ce(St, s(lt).name);
        }), O("click", yt, () => e.onApplyPreset?.(s(lt))), A(bt, yt);
      });
      var ye = y(oe, 2);
      De(ye, 17, o, (bt) => bt.id, (bt, lt) => {
        var yt = un(), St = Fe(yt);
        {
          var Wt = (Qt) => {
            var $t = sA();
            Fu($t, !0), V(() => R($t, "aria-label", `Rename ${s(lt).name}`)), Je("blur", $t, c), O("keydown", $t, (Gt) => {
              Gt.key === "Enter" ? c() : Gt.key === "Escape" && m(i, null);
            }), vo($t, () => s(a), (Gt) => m(a, Gt)), A(Qt, $t);
          }, Le = (Qt) => {
            var $t = aA(), Gt = I($t), ss = le(Gt, !0), Vr = y(Gt, 2), ai = y(Vr, 2);
            V(() => {
              R(Gt, "title", s(lt).name), ce(ss, s(lt).name), R(Vr, "aria-label", `Rename ${s(lt).name}`), R(ai, "aria-label", `Delete ${s(lt).name}`);
            }), O("click", Gt, () => e.onApplyPreset?.(s(lt))), O("click", Vr, () => l(s(lt))), O("click", ai, () => e.onDeletePreset?.(s(lt).id)), A(Qt, $t);
          };
          j(St, (Qt) => {
            s(i) === s(lt).id ? Qt(Wt) : Qt(Le, -1);
          });
        }
        A(bt, yt);
      });
      var Ue = y(ye, 2);
      O("click", Ue, () => e.onSavePreset?.()), A(te, fe);
    }
  });
  var K = y(Z, 2);
  {
    var z = (te) => {
      je(te, {
        get label() {
          return s(u).label;
        },
        children: ($, fe) => {
          {
            let oe = /* @__PURE__ */ Y(() => e.openPicker === "stroke"), ye = /* @__PURE__ */ Y(() => h("stroke"));
            Xo($, {
              get label() {
                return s(u).label;
              },
              kind: "stroke",
              get value() {
                return e.summary.strokeColor;
              },
              get picks() {
                return s(u).picks;
              },
              get hideTransparent() {
                return s(u).hideTransparent;
              },
              get open() {
                return s(oe);
              },
              get customColors() {
                return s(ye);
              },
              onToggle: (Ue) => e.onOpenPicker(Ue ? "stroke" : null),
              onPick: (Ue) => e.onApply({ strokeColor: Ue })
            });
          }
        }
      });
    };
    j(K, (te) => {
      e.can.strokeColor && te(z);
    });
  }
  var H = y(K, 2);
  {
    var J = (te) => {
      je(te, {
        get label() {
          return s(f).label;
        },
        children: ($, fe) => {
          {
            let oe = /* @__PURE__ */ Y(() => e.openPicker === "background"), ye = /* @__PURE__ */ Y(() => h("background"));
            Xo($, {
              get label() {
                return s(f).label;
              },
              kind: "background",
              get value() {
                return e.summary.backgroundColor;
              },
              get picks() {
                return s(f).picks;
              },
              get hideTransparent() {
                return s(f).hideTransparent;
              },
              get open() {
                return s(oe);
              },
              get customColors() {
                return s(ye);
              },
              onToggle: (Ue) => e.onOpenPicker(Ue ? "background" : null),
              onPick: (Ue) => e.onApply({ backgroundColor: Ue })
            });
          }
        }
      });
    };
    j(H, (te) => {
      e.can.backgroundColor && te(J);
    });
  }
  var re = y(H, 2);
  {
    var ge = (te) => {
      je(te, {
        label: "Fill style",
        children: ($, fe) => {
          cn($, {
            ariaLabel: "Fill style",
            get options() {
              return Zm;
            },
            get value() {
              return e.summary.fillStyle;
            },
            onPick: (oe) => e.onApply({ fillStyle: oe })
          });
        }
      });
    };
    j(re, (te) => {
      e.can.fill && te(ge);
    });
  }
  var q = y(re, 2);
  {
    var ae = (te) => {
      je(te, {
        label: "Width",
        children: ($, fe) => {
          cn($, {
            ariaLabel: "Stroke width",
            get options() {
              return jm;
            },
            get value() {
              return e.summary.strokeWidth;
            },
            onPick: (oe) => e.onApply({ strokeWidth: Number(oe) })
          });
        }
      });
    };
    j(q, (te) => {
      e.can.strokeWidth && te(ae);
    });
  }
  var ke = y(q, 2);
  {
    var Ie = (te) => {
      je(te, {
        label: "Stroke style",
        children: ($, fe) => {
          cn($, {
            ariaLabel: "Stroke style",
            get options() {
              return Um;
            },
            get value() {
              return e.summary.strokeStyle;
            },
            onPick: (oe) => e.onApply({ strokeStyle: oe })
          });
        }
      });
    };
    j(ke, (te) => {
      e.can.strokeStyle && te(Ie);
    });
  }
  var Me = y(ke, 2);
  {
    var Be = (te) => {
      je(te, {
        label: "Sloppiness",
        children: ($, fe) => {
          cn($, {
            ariaLabel: "Sloppiness",
            get options() {
              return Hm;
            },
            get value() {
              return e.summary.roughness;
            },
            onPick: (oe) => e.onApply({ roughness: Number(oe) })
          });
        }
      });
    };
    j(Me, (te) => {
      e.can.sloppiness && te(Be);
    });
  }
  var _e = y(Me, 2);
  {
    var et = (te) => {
      je(te, {
        label: "Edges",
        children: ($, fe) => {
          cn($, {
            ariaLabel: "Edges",
            get options() {
              return Wm;
            },
            get value() {
              return e.summary.edges;
            },
            onPick: (oe) => e.onApply({ roundness: ua(oe === "round" ? "round" : "sharp") })
          });
        }
      });
    };
    j(_e, (te) => {
      e.can.roundness && te(et);
    });
  }
  var me = y(_e, 2);
  {
    var Te = (te) => {
      je(te, {
        label: "Close shape",
        children: ($, fe) => {
          var oe = cA();
          let ye;
          var Ue = I(oe);
          st(Ue, { name: "polygonClosed", size: 14 }), V(() => {
            ye = xe(oe, 1, "polygon-toggle svelte-iipx5j", null, ye, { on: s(g) }), R(oe, "aria-pressed", s(g)), R(oe, "aria-label", `Close shape into a filled polygon — ${s(g) ? "on" : "off"}`);
          }), O("mousedown", oe, (bt) => bt.preventDefault()), O("click", oe, () => e.run((bt) => bt.togglePolygon())), A($, oe);
        }
      });
    };
    j(me, (te) => {
      e.can.polygon && te(Te);
    });
  }
  var ee = y(me, 2);
  {
    var Q = (te) => {
      je(te, {
        label: "Arrow type",
        children: ($, fe) => {
          Lr($, {
            ariaLabel: "Arrow type",
            get options() {
              return ed;
            },
            get value() {
              return e.summary.arrowType;
            },
            onPick: (oe) => e.run((ye) => ye.setArrowType(oe))
          });
        }
      });
    };
    j(ee, (te) => {
      e.can.arrowType && te(Q);
    });
  }
  var ue = y(ee, 2);
  {
    var be = (te) => {
      je(te, {
        label: "Shape",
        children: ($, fe) => {
          Lr($, {
            ariaLabel: "Shape",
            get options() {
              return td;
            },
            get value() {
              return e.summary.figureKind;
            },
            onPick: (oe) => e.onApply({ figureKind: oe })
          });
        }
      });
    };
    j(ue, (te) => {
      e.can.figureKind && te(be);
    });
  }
  var Ae = y(ue, 2);
  {
    var Ne = (te) => {
      je(te, {
        label: "Sides",
        children: ($, fe) => {
          var oe = uA();
          R(oe, "step", 1), V(() => {
            R(oe, "min", da.min), R(oe, "max", da.max), kn(oe, e.summary.figureSides ?? "");
          }), O("change", oe, (ye) => {
            const Ue = Number(ye.currentTarget.value);
            Number.isFinite(Ue) && e.onApply({ figureSides: Ue });
          }), A($, oe);
        }
      });
    };
    j(Ae, (te) => {
      e.can.figureSides && te(Ne);
    });
  }
  var tt = y(Ae, 2);
  {
    var ze = (te) => {
      {
        let $ = /* @__PURE__ */ Y(() => `Ratio — ${s(S)}`);
        je(te, {
          get label() {
            return s($);
          },
          children: (fe, oe) => {
            var ye = dA();
            V(() => {
              R(ye, "min", Yn.min), R(ye, "max", Yn.max), R(ye, "step", Yn.step), kn(ye, s(E)), R(ye, "aria-valuetext", s(S));
            }), O("input", ye, (Ue) => {
              P = !0, e.onPreview({ figureRatio: Number(Ue.currentTarget.value) });
            }), O("change", ye, (Ue) => x(Ue.currentTarget.value)), O("pointerup", ye, (Ue) => x(Ue.currentTarget.value)), A(fe, ye);
          }
        });
      }
    };
    j(tt, (te) => {
      e.can.figureRatio && te(ze);
    });
  }
  var Ce = y(tt, 2);
  {
    var qe = (te) => {
      var $ = hA(), fe = Fe($);
      je(fe, {
        label: "Font family",
        children: (ye, Ue) => {
          {
            let bt = /* @__PURE__ */ Y(() => e.openPicker === "font");
            pd(ye, {
              get value() {
                return e.summary.fontFamily;
              },
              get open() {
                return s(bt);
              },
              sceneFamilies: () => e.engine?.sceneFontFamilies() ?? [],
              stackOf: (lt) => e.engine?.fontFamily(lt) ?? "sans-serif",
              onToggle: (lt) => e.onOpenPicker(lt ? "font" : null),
              onPick: (lt) => {
                D(lt);
              },
              onPreview: (lt) => {
                N(lt);
              }
            });
          }
        }
      });
      var oe = y(fe, 2);
      je(oe, {
        label: "Font size",
        children: (ye, Ue) => {
          var bt = fA(), lt = I(bt);
          cn(lt, {
            ariaLabel: "Font size",
            get options() {
              return Km;
            },
            get value() {
              return e.summary.fontSize;
            },
            onPick: (St) => e.run((Wt) => Wt.setFontSize(Number(St)))
          });
          var yt = y(lt, 2);
          R(yt, "min", 1), R(yt, "max", 1e3), R(yt, "step", 1), V(() => kn(yt, e.summary.fontSize ?? "")), O("change", yt, (St) => {
            const Wt = Gm(St.currentTarget.value);
            Wt !== null && e.run((Le) => Le.setFontSize(Wt));
          }), A(ye, bt);
        }
      }), A(te, $);
    };
    j(Ce, (te) => {
      e.can.text && te(qe);
    });
  }
  var Xe = y(Ce, 2);
  {
    var gt = (te) => {
      je(te, {
        label: "Text align",
        children: ($, fe) => {
          Lr($, {
            ariaLabel: "Text alignment",
            get options() {
              return Qu;
            },
            get value() {
              return e.summary.textAlign;
            },
            onPick: (oe) => e.run((ye) => ye.setTextAlign(oe))
          });
        }
      });
    };
    j(Xe, (te) => {
      e.can.text && e.can.textAlign && te(gt);
    });
  }
  var at = y(Xe, 2);
  {
    var _t = (te) => {
      je(te, {
        label: "Vertical align",
        children: ($, fe) => {
          Lr($, {
            ariaLabel: "Vertical text alignment",
            get options() {
              return $u;
            },
            get value() {
              return e.summary.verticalAlign;
            },
            onPick: (oe) => e.run((ye) => ye.setVerticalAlign(oe))
          });
        }
      });
    };
    j(at, (te) => {
      e.can.verticalAlign && te(_t);
    });
  }
  var dt = y(at, 2);
  {
    var wt = (te) => {
      je(te, {
        label: "Text wrap",
        children: ($, fe) => {
          cn($, {
            ariaLabel: "Text wrap",
            get options() {
              return Jm;
            },
            get value() {
              return s(W);
            },
            onPick: (oe) => se(oe === "wrap" ? "wrap" : "grow")
          });
        }
      });
    };
    j(dt, (te) => {
      e.can.wrap && te(wt);
    });
  }
  var pe = y(dt, 2);
  {
    var we = (te) => {
      je(te, {
        label: "Arrowheads",
        children: ($, fe) => {
          var oe = vA();
          De(oe, 21, () => s(T), (ye) => ye.end, (ye, Ue) => {
            var bt = gA();
            De(bt, 20, () => qu, (lt) => lt, (lt, yt) => {
              var St = pA();
              let Wt;
              var Le = I(St);
              let Qt;
              var $t = le(Le, !0);
              V(() => {
                R(St, "aria-checked", s(Ue).value === yt), R(St, "aria-label", `${s(Ue).end === "start" ? "Start" : "End"} ${Vo[yt]}`), R(St, "title", Vo[yt]), Wt = xe(St, 1, "svelte-iipx5j", null, Wt, { on: s(Ue).value === yt }), Qt = xe(Le, 1, "svelte-iipx5j", null, Qt, { flip: s(Ue).end === "start" }), ce($t, Yu[yt]);
              }), O("mousedown", St, (Gt) => Gt.preventDefault()), O("click", St, () => M(s(Ue).end, yt)), A(lt, St);
            }), V(() => R(bt, "aria-label", `${s(Ue).end === "start" ? "Start" : "End"} arrowhead`)), A(ye, bt);
          }), A($, oe);
        }
      });
    };
    j(pe, (te) => {
      e.can.arrowheads && te(we);
    });
  }
  var ut = y(pe, 2);
  {
    var Ct = (te) => {
      {
        let $ = /* @__PURE__ */ Y(() => `Opacity — ${s(k)}`);
        je(te, {
          get label() {
            return s($);
          },
          children: (fe, oe) => {
            var ye = mA();
            R(ye, "min", 0), R(ye, "max", 100), R(ye, "step", 10), V(() => {
              kn(ye, s(b)), R(ye, "aria-valuetext", s(k));
            }), O("input", ye, (Ue) => {
              v = !0, e.onPreview({ opacity: Number(Ue.currentTarget.value) });
            }), O("change", ye, (Ue) => w(Ue.currentTarget.value)), O("pointerup", ye, (Ue) => w(Ue.currentTarget.value)), A(fe, ye);
          }
        });
      }
    };
    j(ut, (te) => {
      e.can.opacity && te(Ct);
    });
  }
  var ve = y(ut, 2);
  {
    var Ke = (te) => {
      je(te, {
        label: "Layers",
        children: ($, fe) => {
          {
            let oe = /* @__PURE__ */ Y(() => [
              {
                label: `Send to back (${On("back")})`,
                icon: "sendToBack",
                onPick: () => e.run((ye) => ye.reorderSelection("back"))
              },
              {
                label: `Send backward (${On("backward")})`,
                icon: "backward",
                onPick: () => e.run((ye) => ye.reorderSelection("backward"))
              },
              {
                label: `Bring forward (${On("forward")})`,
                icon: "forward",
                onPick: () => e.run((ye) => ye.reorderSelection("forward"))
              },
              {
                label: `Bring to front (${On("front")})`,
                icon: "bringToFront",
                onPick: () => e.run((ye) => ye.reorderSelection("front"))
              }
            ]);
            Xn($, {
              get buttons() {
                return s(oe);
              }
            });
          }
        }
      });
    };
    j(ve, (te) => {
      e.can.layers && e.engine && te(Ke);
    });
  }
  var ft = y(ve, 2);
  {
    var Ht = (te) => {
      je(te, {
        label: "Mirror",
        children: ($, fe) => {
          Xn($, {
            buttons: [
              {
                label: "Flip horizontally",
                icon: "flipHorizontal",
                onPick: () => e.run((oe) => oe.flipSelection("horizontal"))
              },
              {
                label: "Flip vertically",
                icon: "flipVertical",
                onPick: () => e.run((oe) => oe.flipSelection("vertical"))
              }
            ]
          });
        }
      });
    };
    j(ft, (te) => {
      e.can.mirror && e.engine && te(Ht);
    });
  }
  var kt = y(ft, 2);
  {
    var _n = (te) => {
      je(te, {
        label: "Group",
        children: ($, fe) => {
          Xn($, {
            buttons: [
              {
                label: "Group selection",
                icon: "group",
                onPick: () => e.run((oe) => oe.groupSelection())
              },
              {
                label: "Ungroup selection",
                icon: "ungroup",
                onPick: () => e.run((oe) => oe.ungroupSelection())
              }
            ]
          });
        }
      });
    };
    j(kt, (te) => {
      e.engine && (e.summary.count >= 2 || e.summary.isGroup) && te(_n);
    });
  }
  var Xt = y(kt, 2);
  {
    var At = (te) => {
      je(te, {
        label: "Align",
        children: ($, fe) => {
          Xn($, {
            buttons: [
              {
                label: "Align left",
                icon: "alignLeft",
                onPick: () => e.run((oe) => oe.alignSelection("left"))
              },
              {
                label: "Align horizontal centres",
                icon: "alignCenterX",
                onPick: () => e.run((oe) => oe.alignSelection("centerX"))
              },
              {
                label: "Align right",
                icon: "alignRight",
                onPick: () => e.run((oe) => oe.alignSelection("right"))
              },
              {
                label: "Align top",
                icon: "alignTop",
                onPick: () => e.run((oe) => oe.alignSelection("top"))
              },
              {
                label: "Align vertical centres",
                icon: "alignCenterY",
                onPick: () => e.run((oe) => oe.alignSelection("centerY"))
              },
              {
                label: "Align bottom",
                icon: "alignBottom",
                onPick: () => e.run((oe) => oe.alignSelection("bottom"))
              }
            ]
          });
        }
      });
    };
    j(Xt, (te) => {
      e.can.align && e.engine && te(At);
    });
  }
  var an = y(Xt, 2);
  {
    var xn = (te) => {
      je(te, {
        label: "Distribute",
        children: ($, fe) => {
          Xn($, {
            buttons: [
              {
                label: "Distribute horizontally",
                icon: "distributeX",
                onPick: () => e.run((oe) => oe.distributeSelection("x"))
              },
              {
                label: "Distribute vertically",
                icon: "distributeY",
                onPick: () => e.run((oe) => oe.distributeSelection("y"))
              }
            ]
          });
        }
      });
    };
    j(an, (te) => {
      e.can.distribute && e.engine && te(xn);
    });
  }
  V(() => ce(G, s(d))), A(t, X), Ge();
}
$e([
  "click",
  "keydown",
  "mousedown",
  "change",
  "input",
  "pointerup"
]);
const Jr = (t) => t === "autoshape" ? "rectangle" : t, z1 = (t) => [
  "rectangle",
  "stickynote",
  "embed",
  "ellipse",
  "diamond",
  "line",
  "freedraw",
  "bucketfill",
  "figure"
].includes(Jr(t)), Wp = (t) => z1(t) && t !== "stickynote", Zp = (t) => [
  "rectangle",
  "stickynote",
  "ellipse",
  "diamond",
  "freedraw",
  "arrow",
  "line",
  "text",
  "embed",
  "figure"
].includes(Jr(t)), bA = (t) => ["rectangle", "ellipse", "diamond", "freedraw", "arrow", "line", "embed", "figure"].includes(
  Jr(t)
), L1 = (t) => ["rectangle", "ellipse", "diamond", "arrow", "line", "embed", "figure"].includes(
  Jr(t)
), wA = (t) => L1(t) || t === "stickynote", kA = (t) => ["rectangle", "stickynote", "diamond", "line", "image", "embed"].includes(Jr(t)), R1 = (t) => Jr(t) === "arrow", SA = R1, xA = (t) => Jr(t) === "text", oc = (t) => Jr(t) === "figure", EA = (t) => t !== "select" && t !== "lasso" && t !== "hand" && t !== "eraser" && // The laser leaves nothing behind, so there is nothing for a style to apply to. A
// panel of stroke widths hanging over the board while you present is noise.
t !== "laser" && // A frame has a fixed appearance — Excalidraw's shape actions exclude frames
// entirely — so there is nothing to offer while the frame tool is active either.
t !== "frame" && // The image tool opens a file picker and is gone again; a panel that flashes up for
// the length of a dialog is noise. A *selected* image still shows one, because that
// is driven by the selection rather than by the tool.
t !== "image" && // Same as the image tool: it opens a dialog and is gone. A *selected* embed still
// shows a panel, because that is driven by the selection.
t !== "embed";
function TA(t, e, n) {
  const { kinds: r } = e, o = (c) => c(t) || r.some((u) => c(u)), i = e.count > 0, a = r.length === 1 ? r[0] : null;
  return {
    visible: EA(t) || i,
    strokeColor: Zp(t) && a !== "image" && a !== "frame" || r.some(Zp),
    // `canChangeBackgroundColor` (`shapeActionPredicates.ts@1118751f:64-78`): a note's
    // label, the target while it is typed, keeps the picker because its note takes it.
    backgroundColor: o(z1) || e.backgroundDomain !== "regular",
    // A fill style only means something once there is a fill to style — except for the
    // bucket, which never paints transparent because it falls back to a real colour when
    // none is chosen. Without this the fill row is hidden exactly when nothing has been
    // picked yet, which is every first use of the tool.
    fill: t === "bucketfill" || Wp(t) && !Gn(n) || e.filledKinds.some(Wp),
    strokeWidth: o(bA),
    strokeStyle: o(L1),
    sloppiness: o(wA),
    roundness: o(kA),
    arrowType: o(SA),
    arrowheads: o(R1),
    // Selection-only, like `align`/`distribute` above: the tool has no points yet for
    // "four or more" to ask about, so there is nothing to offer before something is drawn.
    polygon: e.canTogglePolygon,
    text: t === "text" || r.some(xA),
    textAlign: t === "text" || e.textAlignable,
    verticalAlign: e.verticalAlignable,
    wrap: e.hasFreeText || e.hasLabel,
    figureKind: o(oc),
    figureSides: o(oc) && e.figureHasSides,
    figureRatio: o(oc) && e.figureHasRatio,
    // `shapeActionPredicates.ts@1118751f:157`: every selection, a frame included, and
    // every tool but the auto-shape one. The panel's own visibility rules out the tools
    // that draw nothing.
    opacity: t !== "autoshape" || i,
    layers: i,
    mirror: i,
    group: i,
    align: e.canAlign,
    distribute: e.canDistribute
  };
}
const CA = {
  refused: "Couldn't copy to clipboard.",
  empty: "Cannot export empty canvas.",
  "too-big": "The canvas may be too big."
};
function AA(t, e) {
  return t.kind !== "copied" ? CA[t.kind] : `Copied ${t.scope === "selection" ? "selection" : "canvas"} to clipboard as ${e === "png" ? "PNG" : "SVG"}`;
}
function PA(t) {
  const e = t.clipboard;
  return {
    // `probablySupportsClipboardWriteText` — `clipboard.ts@1118751f:65-66`.
    canWriteText: !!e && typeof e.writeText == "function",
    // `probablySupportsClipboardBlob` — `:68-72`, and it is a conjunction of three: the
    // `write` method, a `ClipboardItem` constructor, and `toBlob` on the canvas prototype.
    canWriteBlob: !!e && typeof e.write == "function" && t.hasClipboardItem === !0 && t.canEncodeCanvas === !0
  };
}
function IA() {
  const t = typeof window > "u" ? void 0 : window;
  return PA({
    clipboard: t?.navigator.clipboard,
    hasClipboardItem: !!t && "ClipboardItem" in t,
    canEncodeCanvas: !!t?.HTMLCanvasElement && "toBlob" in t.HTMLCanvasElement.prototype
  });
}
async function MA(t, e, n = zA()) {
  const r = t.clipboardCopy(e, IA());
  if (!r.supported)
    return r.refusal === "nothing-to-copy" ? { kind: "empty" } : { kind: "refused" };
  const o = await OA(r, e, n);
  return o === "too-big" ? { kind: "too-big" } : o ? { kind: "copied", scope: r.scope } : { kind: "refused" };
}
async function OA(t, e, n) {
  if (!n) return !1;
  try {
    if (e === "png") {
      const r = await t.blob;
      if (!r) return "too-big";
      await n.write([new ClipboardItem({ [t.mime]: r })]);
    } else if (t.text !== void 0)
      await n.writeText(t.text);
    else
      return !1;
    return !0;
  } catch {
    return !1;
  }
}
function zA() {
  return typeof window > "u" ? void 0 : window.navigator.clipboard;
}
const LA = {
  "fill-region-not-closed": "Couldn't find an enclosed region to fill here.",
  "fill-region-too-complex": "This region is too complex to fill."
};
function RA(t) {
  return `${t?.trim() || "Someone"} is working on this — it is theirs until they let go.`;
}
var FA = /* @__PURE__ */ L('<div class="rule svelte-xka6y8" aria-hidden="true"></div> <button type="button" aria-label="Undo (⌘Z)" title="Undo — ⌘Z" class="svelte-xka6y8"><!></button> <button type="button" aria-label="Redo (⌘⇧Z)" title="Redo — ⌘⇧Z" class="svelte-xka6y8"><!></button>', 1), DA = /* @__PURE__ */ L('<div class="rule svelte-xka6y8" aria-hidden="true"></div> <button type="button" class="back svelte-xka6y8" aria-label="Scroll back to content"><!> <span>Fit</span></button>', 1), NA = /* @__PURE__ */ L('<div class="draw-panel bar svelte-xka6y8" role="group" aria-label="Zoom and history controls"><div class="zoom-actions svelte-xka6y8"><button type="button" aria-label="Zoom out (⌘−)" title="Zoom out — ⌘−" class="svelte-xka6y8"><!></button> <button type="button" class="pct svelte-xka6y8" title="Reset zoom — ⌘0"> </button> <button type="button" aria-label="Zoom in (⌘+)" title="Zoom in — ⌘+" class="svelte-xka6y8"><!></button> <button type="button" aria-label="Zoom to fit (⇧1)" title="Zoom to fit — ⇧1" class="svelte-xka6y8"><!></button></div> <!> <!></div>');
function BA(t, e) {
  Ve(e, !0);
  let n = he(e, "zenMode", 3, !1);
  function r(x) {
    x.preventDefault();
  }
  var o = NA(), i = I(o), a = I(i), l = I(a);
  st(l, { name: "zoomOut", size: 15 });
  var c = y(a, 2), u = le(c), f = y(c, 2), d = I(f);
  st(d, { name: "zoomIn", size: 15 });
  var h = y(f, 2), g = I(h);
  st(g, { name: "fit", size: 15 });
  var v = y(i, 2);
  {
    var w = (x) => {
      var E = FA(), S = y(Fe(E), 2), T = I(S);
      st(T, { name: "undo", size: 15 });
      var M = y(S, 2), B = I(M);
      st(B, { name: "redo", size: 15 }), O("mousedown", S, r), O("click", S, () => e.engine?.undo()), O("mousedown", M, r), O("click", M, () => e.engine?.redo()), A(x, E);
    }, b = /* @__PURE__ */ Y(() => Do("undoButton", n()));
    j(v, (x) => {
      s(b) && x(w);
    });
  }
  var k = y(v, 2);
  {
    var P = (x) => {
      var E = DA(), S = y(Fe(E), 2), T = I(S);
      st(T, { name: "focus", size: 15 }), O("mousedown", S, r), O("click", S, () => e.engine?.fit()), A(x, E);
    };
    j(k, (x) => {
      e.contentVisible || x(P);
    });
  }
  V(() => {
    R(c, "aria-label", `Zoom ${e.zoom} percent — reset to 100 percent (⌘0)`), ce(u, `${e.zoom ?? ""}%`);
  }), O("mousedown", a, r), O("click", a, () => e.engine?.zoomOut()), O("mousedown", c, r), O("click", c, () => e.engine?.zoomReset()), O("mousedown", f, r), O("click", f, () => e.engine?.zoomIn()), O("mousedown", h, r), O("click", h, function(...x) {
    e.onFit?.apply(this, x);
  }), A(t, o), Ge();
}
$e(["mousedown", "click"]);
var jA = /* @__PURE__ */ L('<textarea aria-label="Text editor" dir="auto" wrap="off"></textarea>');
function UA(t, e) {
  Ve(e, !0);
  let n = /* @__PURE__ */ F(void 0), r = /* @__PURE__ */ F(0), o = !1, i = !0;
  const a = /* @__PURE__ */ Y(() => (e.revision, s(r), e.engine.textEditLayout())), l = /* @__PURE__ */ Y(() => {
    if (!s(a)) return null;
    const x = s(n)?.parentElement;
    return s4(s(a), {
      width: x?.clientWidth ?? window.innerWidth,
      height: x?.clientHeight ?? window.innerHeight
    });
  }), c = /* @__PURE__ */ Y(() => !!(s(a) && !s(a).containerId && s(a).wrap));
  ht(() => {
    s(a) || u(!1);
  }), Ut(() => {
    if (s(n))
      return s(n).value = e.request.text, !e.request.text && e.engine.updateTextEdit("") && m(r, s(r) + 1), s(n).focus(), e.request.caret === void 0 ? s(n).select() : s(n).setSelectionRange(e.request.caret, e.request.caret), window.addEventListener("pointerdown", v, !0), window.addEventListener("beforeunload", f), () => {
        window.removeEventListener("pointerdown", v, !0), window.removeEventListener("pointerup", w), window.removeEventListener("beforeunload", f);
      };
  });
  function u(x, E = !1, S = !1) {
    if (o) return;
    o = !0;
    const T = Wr(s(n)), M = T.activeElement === s(n);
    x && s(n) && e.engine.commitTextEdit(s(n).value, E), M && T.querySelector('.draw-chrome [role="application"]')?.focus(), e.onDone(S);
  }
  function f() {
    u(!0);
  }
  function d() {
    if (!s(n) || o) return;
    const x = f4(s(n).value);
    if (x !== s(n).value) {
      const E = s(n).selectionStart;
      s(n).value = x, s(n).setSelectionRange(E, E);
    }
    if (!e.engine.updateTextEdit(s(n).value)) return u(!1);
    m(r, s(r) + 1), e.onInput?.();
  }
  function h(x) {
    const E = a4(x);
    if (!(!E || !s(n))) {
      if (x.preventDefault(), x.stopPropagation(), E === "submit") u(!0, !0);
      else if (E === "save")
        u(!0, !0), e.onSave?.();
      else if (E === "zoomIn") e.engine.zoomIn();
      else if (E === "zoomOut") e.engine.zoomOut();
      else if (E === "zoomReset") e.engine.zoomReset();
      else if (E === "indent" || E === "outdent") {
        const S = {
          value: s(n).value,
          selectionStart: s(n).selectionStart,
          selectionEnd: s(n).selectionEnd
        }, T = E === "indent" ? u4(S) : d4(S);
        s(n).value = T.value, s(n).setSelectionRange(T.selectionStart, T.selectionEnd), d();
      }
    }
  }
  function g(x) {
    const E = x.clipboardData?.getData("text/plain") ?? "", S = E ? h4(E) : null;
    if (S === null || !s(n) || (x.preventDefault(), !S)) return;
    const { selectionStart: T, selectionEnd: M, value: B } = s(n);
    s(n).value = B.slice(0, T) + S + B.slice(M);
    const N = T + S.length;
    s(n).setSelectionRange(N, N), d();
  }
  function v(x) {
    const E = br(x);
    if (!(o || E === s(n)))
      if (m4(E, x.button))
        i = !1, window.addEventListener("pointerup", w);
      else {
        const S = E instanceof HTMLCanvasElement;
        u(!0, !1, S && x.button === 0);
      }
  }
  function w() {
    window.removeEventListener("pointerup", w), setTimeout(() => {
      if (o || !s(n)) return;
      const x = Wr(s(n)).activeElement;
      (Cm(x) || x?.closest('select, [role="dialog"]')) && x !== s(n) || (i = !0, s(n).focus());
    });
  }
  var b = jA();
  Je("resize", sn, () => m(r, s(r) + 1)), R(b, "spellcheck", !1);
  let k, P;
  Ze(b, (x) => m(n, x), () => s(n)), V(
    (x) => {
      k = xe(b, 1, "svelte-1do0wcm", null, k, { wrap: s(a)?.wrap, boxed: s(c) }), P = it(b, "", P, {
        "outline-offset": s(c) && s(a) ? `${4 / s(a).zoom}px` : void 0,
        "outline-width": s(c) && s(a) ? `${1 / s(a).zoom}px` : void 0,
        left: s(l) ? `${s(l).left}px` : void 0,
        top: s(l) ? `${s(l).top}px` : void 0,
        width: s(l) ? `${s(l).width}px` : void 0,
        height: s(l) ? `${s(l).height}px` : void 0,
        "max-height": s(l) ? `${s(l).maxHeight}px` : void 0,
        transform: s(l)?.transform,
        "font-size": s(a) ? `${s(a).fontSize}px` : void 0,
        "font-family": x,
        "line-height": s(a)?.lineHeight,
        "text-align": s(a)?.textAlign,
        color: s(a)?.color,
        opacity: s(a)?.opacity
      }), b.dir = b.dir;
    },
    [
      () => s(a) ? e.engine.fontFamily(s(a).fontFamily) : void 0
    ]
  ), O("input", b, d), O("keydown", b, h), Je("paste", b, g), Je("focus", b, () => i = !0), Je("blur", b, () => {
    i && u(!0);
  }), A(t, b), Ge();
}
$e(["input", "keydown"]);
var HA = /* @__PURE__ */ L('<input aria-label="Frame name" dir="auto" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" class="svelte-q6jil4"/>');
function WA(t, e) {
  Ve(e, !0);
  let n = /* @__PURE__ */ F(void 0), r = !1;
  function o(c) {
    r || (r = !0, s(n) && e.engine.renameFrame(e.request.id, s(n).value), Wr(s(n)).querySelector('.draw-chrome [role="application"]')?.focus(), e.onDone());
  }
  Ut(() => {
    s(n) && (s(n).value = e.request.name, s(n).focus(), s(n).select());
  });
  function i(c) {
    (c.key === "Enter" || c.key === "Escape") && (c.preventDefault(), c.stopPropagation(), o());
  }
  var a = HA();
  let l;
  Ze(a, (c) => m(n, c), () => s(n)), V(() => {
    l = it(a, "", l, {
      left: `${e.request.x ?? ""}px`,
      top: `${e.request.y ?? ""}px`,
      width: `${e.request.width ?? ""}px`,
      height: `${e.request.height ?? ""}px`,
      "font-size": `${e.request.fontSize ?? ""}px`,
      color: e.request.color
    }), a.dir = a.dir;
  }), O("keydown", a, i), Je("blur", a, () => o()), A(t, a), Ge();
}
$e(["keydown"]);
var ZA = /* @__PURE__ */ L('<button type="button"> </button>'), KA = /* @__PURE__ */ L('<div class="modal-backdrop svelte-1mfmrr5" role="dialog" aria-modal="true" aria-labelledby="export-title"><div class="modal-card pop-in svelte-1mfmrr5" tabindex="-1"><div class="modal-header svelte-1mfmrr5"><h3 id="export-title" class="svelte-1mfmrr5">Export Drawing</h3> <button type="button" class="close-btn svelte-1mfmrr5" aria-label="Close dialog">✕</button></div> <div class="options-section svelte-1mfmrr5"><label class="option-row svelte-1mfmrr5"><span>Transparent background</span> <input type="checkbox"/></label> <label class="option-row svelte-1mfmrr5"><span>Selection only</span> <input type="checkbox"/></label> <label class="option-row svelte-1mfmrr5"><span>Dark mode</span> <input type="checkbox"/></label> <div class="option-row svelte-1mfmrr5"><span>Export Scale</span> <div class="scale-chips svelte-1mfmrr5"></div></div></div> <div class="actions-grid svelte-1mfmrr5"><button type="button" class="action-card primary svelte-1mfmrr5"><div class="card-icon svelte-1mfmrr5">PNG</div> <div class="card-text svelte-1mfmrr5"><strong class="svelte-1mfmrr5">PNG Image</strong> <span class="svelte-1mfmrr5"> </span></div></button> <button type="button" class="action-card svelte-1mfmrr5"><div class="card-icon svg-badge svelte-1mfmrr5">SVG</div> <div class="card-text svelte-1mfmrr5"><strong class="svelte-1mfmrr5">SVG Vector</strong> <span class="svelte-1mfmrr5">Scalable vector graphics for design tools</span></div></button> <button type="button" class="action-card svelte-1mfmrr5"><div class="card-icon json-badge svelte-1mfmrr5">OSI</div> <div class="card-text svelte-1mfmrr5"><strong class="svelte-1mfmrr5">.osidraw File</strong> <span class="svelte-1mfmrr5">Native JSON scene for backup & reload</span></div></button></div></div></div>');
function JA(t, e) {
  Ve(e, !0);
  let n = /* @__PURE__ */ F(!1), r = /* @__PURE__ */ F(2), o = /* @__PURE__ */ F(!1), i = /* @__PURE__ */ F(!1);
  function a() {
    return (e.engine?.debugSnapshot().scene.selectedCount ?? 0) > 0;
  }
  let l = /* @__PURE__ */ F(rt(a())), c;
  Ut(() => fn(c));
  async function u() {
    if (e.engine) {
      m(i, !0);
      try {
        const Z = await e.engine.exportPng({
          scale: s(r),
          transparent: s(n),
          selectionOnly: s(l),
          darkMode: s(o)
        });
        Z && Ki("drawing.png", Z), e.onClose();
      } finally {
        m(i, !1);
      }
    }
  }
  function f() {
    if (!e.engine) return;
    const Z = e.engine.exportSvg({
      selectionOnly: s(l),
      transparent: s(n),
      darkMode: s(o)
    });
    Z && Ki("drawing.svg", new Blob([Z], { type: "image/svg+xml" })), e.onClose();
  }
  function d() {
    if (!e.engine) return;
    const Z = e.engine.exportJson();
    Z && Ki("drawing.osidraw", new Blob([Z], { type: "application/json" })), e.onClose();
  }
  var h = KA(), g = I(h), v = I(g), w = y(I(v), 2), b = y(v, 2), k = I(b), P = y(I(k), 2), x = y(k, 2), E = y(I(x), 2), S = y(x, 2), T = y(I(S), 2), M = y(S, 2), B = y(I(M), 2);
  De(B, 20, () => [1, 2, 3], (Z) => Z, (Z, K) => {
    var z = ZA();
    let H;
    var J = le(z);
    V(() => {
      H = xe(z, 1, "scale-chip svelte-1mfmrr5", null, H, { active: s(r) === K }), ce(J, `${K ?? ""}x`);
    }), O("click", z, () => m(r, K, !0)), A(Z, z);
  });
  var N = y(b, 2), D = I(N), W = y(I(D), 2), se = y(I(W), 2), X = le(se), ne = y(D, 2), G = y(ne, 2);
  Ze(g, (Z) => c = Z, () => c), V(() => {
    D.disabled = s(i), ce(X, `High-res raster (${s(r) ?? ""}x resolution)`);
  }), O("click", w, function(...Z) {
    e.onClose?.apply(this, Z);
  }), Hs(P, () => s(n), (Z) => m(n, Z)), Hs(E, () => s(l), (Z) => m(l, Z)), Hs(T, () => s(o), (Z) => m(o, Z)), O("click", D, u), O("click", ne, f), O("click", G, d), A(t, h), Ge();
}
$e(["click"]);
var VA = /* @__PURE__ */ L('<p class="error svelte-13194n8" role="alert"> </p>'), GA = /* @__PURE__ */ L(`<div class="modal-backdrop svelte-13194n8"><div class="modal-card svelte-13194n8" role="dialog" aria-modal="true" aria-labelledby="mermaid-title"><div class="modal-header svelte-13194n8"><h3 id="mermaid-title" class="svelte-13194n8">Mermaid to diagram</h3> <button type="button" class="close-btn svelte-13194n8" aria-label="Close dialog">✕</button></div> <p class="description svelte-13194n8">Flowchart, sequence, class, entity relationship and state diagrams become shapes you can edit.
      Every other type is placed as a picture.</p> <div class="panels svelte-13194n8"><label class="panel svelte-13194n8"><span class="panel-title svelte-13194n8">Mermaid syntax</span> <textarea spellcheck="false" placeholder="Write a Mermaid diagram definition here…" class="svelte-13194n8"></textarea></label> <div class="panel svelte-13194n8"><span class="panel-title svelte-13194n8">Preview</span> <div><!> <!></div></div></div> <div class="actions svelte-13194n8"><span class="hint svelte-13194n8">Ctrl/Cmd+Enter</span> <button type="button" class="btn-primary svelte-13194n8">Insert ▸</button></div></div></div>`);
function qA(t, e) {
  Ve(e, !0);
  const n = `flowchart TD
 A[Christmas] -->|Get money| B(Go shopping)
 B --> C{Let me think}
 C -->|One| D[Laptop]
 C -->|Two| E[iPhone]
 C -->|Three| F[Car]`, r = "drawnosaurus:mermaid-definition", o = 200;
  function i() {
    try {
      return localStorage.getItem(r);
    } catch {
      return null;
    }
  }
  function a(ne) {
    try {
      localStorage.setItem(r, ne);
    } catch {
    }
  }
  let l = /* @__PURE__ */ F(rt(i() ?? n)), c = /* @__PURE__ */ F([]), u = /* @__PURE__ */ F(null), f = /* @__PURE__ */ F(null), d = /* @__PURE__ */ F(void 0);
  Ut(() => fn(s(d)));
  let h = 0;
  ht(() => {
    const ne = s(l), G = ++h, Z = setTimeout(
      async () => {
        if (!ne.trim()) {
          m(c, []), m(u, null);
          return;
        }
        try {
          const K = await Qm(ne);
          if (G !== h) return;
          m(c, K), m(u, null);
        } catch (K) {
          if (G !== h) return;
          m(c, []), m(u, K instanceof Error ? K.message : String(K), !0);
        }
        a(ne);
      },
      o
    );
    return () => clearTimeout(Z);
  }), ht(() => {
    s(f) && (s(f).clear(), s(c).length !== 0 && (s(f).insertJson(Uc(s(c))), s(f).zoomToFitSelection(), s(f).clearSelection()));
  });
  function g() {
    s(c).length !== 0 && (e.onInsert(s(c)), e.onClose());
  }
  function v(ne) {
    ne.key === "Enter" && (ne.ctrlKey || ne.metaKey) && (ne.preventDefault(), g());
  }
  var w = GA(), b = I(w), k = I(b), P = y(I(k), 2), x = y(k, 4), E = I(x), S = y(I(E), 2);
  Ze(S, (ne) => m(d, ne), () => s(d));
  var T = y(E, 2), M = y(I(T), 2);
  let B;
  var N = I(M);
  xm(N, {
    ariaLabel: "Mermaid preview",
    onReady: (ne) => m(f, ne)
  });
  var D = y(N, 2);
  {
    var W = (ne) => {
      var G = VA(), Z = le(G, !0);
      V(() => ce(Z, s(u))), A(ne, G);
    };
    j(D, (ne) => {
      s(u) && ne(W);
    });
  }
  var se = y(x, 2), X = y(I(se), 2);
  V(() => {
    B = xe(M, 1, "preview svelte-13194n8", null, B, { failed: s(u) !== null }), X.disabled = s(c).length === 0;
  }), O("click", P, function(...ne) {
    e.onClose?.apply(this, ne);
  }), O("keydown", S, v), vo(S, () => s(l), (ne) => m(l, ne)), O("click", X, g), A(t, w), Ge();
}
$e(["click", "keydown"]);
const YA = "osidraw", XA = 1, QA = [{ id: "el-260524539-1615866694", type: "rectangle", x: 580, y: 370, width: 120, height: 60, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1390234229, boundTextId: "el-2025009984-659528785", version: 2, versionNonce: 709654287, updated: 867.3000000044703, isDeleted: !1 }, { id: "el-2025009984-659528785", type: "text", x: 617.5, y: 387.5, width: 45, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1300351246, text: "Cart", originalText: "Cart", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-260524539-1615866694", version: 1, versionNonce: 24077442, updated: 820.5, isDeleted: !1 }, { id: "el-1666301893-23337906", type: "rectangle", x: 800, y: 370, width: 120, height: 60, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 2132660709, boundTextId: "el-2067364059-1985358620", version: 2, versionNonce: 204890311, updated: 884.1000000014901, isDeleted: !1 }, { id: "el-2067364059-1985358620", type: "text", x: 820, y: 387.5, width: 80, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1837163361, text: "Address", originalText: "Address", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-1666301893-23337906", version: 1, versionNonce: 1264774975, updated: 884.1000000014901, isDeleted: !1 }, { id: "el-1751442433-485358619", type: "arrow", x: 706, y: 400, width: 88, height: 0, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: null, seed: 895078149, points: [[0, 0], [88, 0]], startBinding: "el-260524539-1615866694", endBinding: "el-1666301893-23337906", startFixedPoint: [0.5, 0.5], endFixedPoint: [0.5, 0.5], startBindMode: "orbit", endBindMode: "orbit", version: 1, versionNonce: 643248330, updated: 867.3000000044703, isDeleted: !1 }, { id: "el-1618437212-795697210", type: "rectangle", x: 1020, y: 370, width: 120, height: 60, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 2133617981, boundTextId: "el-386109097-1479881416", version: 2, versionNonce: 1665993928, updated: 917.1000000014901, isDeleted: !1 }, { id: "el-386109097-1479881416", type: "text", x: 1039.5, y: 387.5, width: 81, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 471803839, text: "Payment", originalText: "Payment", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-1618437212-795697210", version: 1, versionNonce: 524044406, updated: 901, isDeleted: !1 }, { id: "el-247879310-1612036741", type: "arrow", x: 926, y: 400, width: 88, height: 0, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: null, seed: 162357363, points: [[0, 0], [88, 0]], startBinding: "el-1666301893-23337906", endBinding: "el-1618437212-795697210", startFixedPoint: [0.5, 0.5], endFixedPoint: [0.5, 0.5], startBindMode: "orbit", endBindMode: "orbit", version: 1, versionNonce: 1456416271, updated: 901, isDeleted: !1 }, { id: "el-2081457044-512786550", type: "diamond", x: 1240, y: 370, width: 120, height: 70, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 416748393, boundTextId: "el-488675003-896830121", version: 2, versionNonce: 1732692771, updated: 933.9000000059605, isDeleted: !1 }, { id: "el-488675003-896830121", type: "text", x: 1275, y: 392.5, width: 50, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 2057361731, text: "Paid?", originalText: "Paid?", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-2081457044-512786550", version: 1, versionNonce: 2079961939, updated: 917.1000000014901, isDeleted: !1 }, { id: "el-1495041945-642272225", type: "arrow", x: 1146, y: 401.5, width: 84.78873370870383, height: 1.9270166751978195, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: null, seed: 460154784, points: [[0, 0], [84.78873370870383, 1.9270166751978195]], startBinding: "el-1618437212-795697210", endBinding: "el-2081457044-512786550", startFixedPoint: [0.5, 0.5], endFixedPoint: [0.5, 0.5], startBindMode: "orbit", endBindMode: "orbit", version: 2, versionNonce: 1905577798, updated: 933.9000000059605, isDeleted: !1 }, { id: "el-337047676-1186029542", type: "figure", x: 1103.39797628447, y: 479.9927110580464, width: 166.13506107600165, height: 89.9917999403022, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1949858106, boundTextId: "el-39825276-1118950690", figure: { kind: "document" }, version: 2, versionNonce: 526702717, updated: 1170.5, isDeleted: !1 }, { id: "el-39825276-1118950690", type: "text", x: 1149.9655068224706, y: 512.4886110281975, width: 73, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 113186780, text: "Receipt", originalText: "Receipt", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-337047676-1186029542", version: 1, versionNonce: 366021838, updated: 1170.5, isDeleted: !1 }, { id: "el-1627468698-2123035187", type: "figure", x: 1339.6121388607642, y: 479.9927110580464, width: 129.98815546932542, height: 89.9917999403022, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1327294898, boundTextId: "el-1108783826-2001304092", figure: { kind: "cylinder" }, version: 2, versionNonce: 884034791, updated: 1403.8000000044703, isDeleted: !1 }, { id: "el-1108783826-2001304092", type: "text", x: 1351.6062165954268, y: 512.4886110281975, width: 106, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1594523257, text: "Orders DB", originalText: "Orders DB", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-1627468698-2123035187", version: 1, versionNonce: 1455456385, updated: 1403.8000000044703, isDeleted: !1 }, { id: "el-516130385-909155433", type: "arrow", x: 1300.0000256633002, y: 437.99998592470246, width: -97.31249202828371, height: 35.992725133343924, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 2053669866, points: [[0, 0], [-97.31249202828371, 35.992725133343924]], startBinding: "el-2081457044-512786550", endBinding: "el-337047676-1186029542", startFixedPoint: [0.5000002138608352, 0.9714283703528922], endFixedPoint: [0.49999999999999933, 0], startBindMode: "inside", endBindMode: "orbit", boundTextId: "el-1996868144-2001275115", version: 2, versionNonce: 307289448, updated: 1785.9000000059605, isDeleted: !1 }, { id: "el-1996868144-2001275115", type: "text", x: 1234.8437796491585, y: 443.4963484913745, width: 33, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1480995551, text: "yes", originalText: "yes", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-516130385-909155433", version: 1, versionNonce: 1521355845, updated: 1783.5, isDeleted: !1 }, { id: "el-446618966-2025577876", type: "arrow", x: 1300.0000256633002, y: 437.99998592470246, width: 90.7209695887068, height: 36.41869286915221, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 155207939, points: [[0, 0], [90.7209695887068, 36.41869286915221]], startBinding: "el-2081457044-512786550", endBinding: "el-1627468698-2123035187", startFixedPoint: [0.5000002138608352, 0.9714283703528922], endFixedPoint: [0.4999999999999991, 0], startBindMode: "inside", endBindMode: "orbit", boundTextId: "el-1373523798-1553231909", version: 2, versionNonce: 1631816022, updated: 2170.2000000029802, isDeleted: !1 }, { id: "el-1373523798-1553231909", type: "text", x: 1333.8605104576536, y: 443.70933235927856, width: 23, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 912174100, text: "no", originalText: "no", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-446618966-2025577876", version: 1, versionNonce: 1845878016, updated: 2170.2000000029802, isDeleted: !1 }], $A = {
  type: YA,
  version: XA,
  elements: QA
}, eP = "osidraw", tP = 1, nP = /* @__PURE__ */ JSON.parse('[{"id":"el-861310756-2042793310","type":"ellipse","x":480,"y":220,"width":90,"height":55,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1137566322,"boundTextId":"el-272586509-1864142233","frameId":"el-105976981-940970198","version":2,"versionNonce":2067163922,"updated":2020.7000000029802,"isDeleted":false},{"id":"el-272586509-1864142233","type":"text","x":506.68019484660533,"y":235.05456351736996,"width":37,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1986876977,"text":"Web","originalText":"Web","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-861310756-2042793310","version":1,"versionNonce":1449098369,"updated":2006.7000000029802,"isDeleted":false},{"id":"el-1708155620-616176932","type":"ellipse","x":659.9887445767051,"y":219.99436908414032,"width":129.99798437584468,"height":54.99934247744034,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1372269935,"boundTextId":"el-1976510121-936873533","frameId":"el-105976981-940970198","version":2,"versionNonce":1993322552,"updated":2204,"isDeleted":false},{"id":"el-1976510121-936873533","type":"text","x":696.5265086182561,"y":235.04883630956078,"width":57,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1333274078,"text":"Mobile","originalText":"Mobile","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-1708155620-616176932","version":1,"versionNonce":917821382,"updated":2190.5,"isDeleted":false},{"id":"el-105976981-940970198","type":"frame","x":460,"y":180,"width":680,"height":110,"angle":0,"strokeColor":"#bbbbbb","backgroundColor":"transparent","fillStyle":"solid","strokeWidth":2,"strokeStyle":"solid","roughness":0,"opacity":100,"roundness":8,"seed":1998838725,"name":"Clients","version":2,"versionNonce":383707026,"updated":1820.5,"isDeleted":false},{"id":"el-1534639237-285429736","type":"figure","x":480.0156744601694,"y":379.9744108142843,"width":129.98146353889308,"height":70.00588093733325,"angle":0,"strokeColor":"#1971c2","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":1,"strokeStyle":"solid","roughness":0,"opacity":100,"roundness":0,"seed":1950142401,"boundTextId":"el-38418306-500811152","frameId":"el-806726626-195800411","figure":{"kind":"polygon","sides":6},"version":3,"versionNonce":1957409051,"updated":4470.5,"isDeleted":false},{"id":"el-38418306-500811152","type":"text","x":525.006406229616,"y":402.9773512829509,"width":40,"height":24,"angle":0,"strokeColor":"#1971c2","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1624649650,"text":"Auth","originalText":"Auth","fontSize":20,"fontFamily":3,"lineHeight":1.2,"containerId":"el-1534639237-285429736","version":2,"versionNonce":3367393,"updated":4470.5,"isDeleted":false},{"id":"el-577146645-1944697028","type":"figure","x":679.9801750356758,"y":379.98702112181417,"width":129.9968091813863,"height":69.99276779941778,"angle":0,"strokeColor":"#1971c2","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":1,"strokeStyle":"solid","roughness":0,"opacity":100,"roundness":0,"seed":909522782,"boundTextId":"el-2020446680-127828297","frameId":"el-806726626-195800411","figure":{"kind":"polygon","sides":6},"version":3,"versionNonce":572218066,"updated":4470.5,"isDeleted":false},{"id":"el-2020446680-127828297","type":"text","x":714.9785796263689,"y":402.9834050215231,"width":60,"height":24,"angle":0,"strokeColor":"#1971c2","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":584440005,"text":"Orders","originalText":"Orders","fontSize":20,"fontFamily":3,"lineHeight":1.2,"containerId":"el-577146645-1944697028","version":2,"versionNonce":631529058,"updated":4470.5,"isDeleted":false},{"id":"el-376172695-1852794590","type":"arrow","x":615.9971379990625,"y":414.97787030060107,"width":57.98303703661327,"height":0.005015703271794791,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":71745826,"points":[[0,0],[57.98303703661327,0.005015703271794791]],"startBinding":"el-1534639237-285429736","endBinding":"el-577146645-1944697028","startFixedPoint":[1,0.5],"endFixedPoint":[0,0.4999999999999996],"startBindMode":"orbit","endBindMode":"orbit","boundTextId":"el-888383897-1352361291","frameId":"el-806726626-195800411","version":2,"versionNonce":1386003205,"updated":4056.10000000149,"isDeleted":false},{"id":"el-888383897-1352361291","type":"text","x":609.4886565173691,"y":402.48037815223694,"width":71,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1351060109,"text":"verifies","originalText":"verifies","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-376172695-1852794590","version":1,"versionNonce":1510500015,"updated":4053.89999999851,"isDeleted":false},{"id":"el-806726626-195800411","type":"frame","x":460,"y":340,"width":680,"height":130,"angle":0,"strokeColor":"#bbbbbb","backgroundColor":"transparent","fillStyle":"solid","strokeWidth":2,"strokeStyle":"solid","roughness":0,"opacity":100,"roundness":8,"seed":182713499,"name":"Services","version":2,"versionNonce":62883274,"updated":1839.2000000029802,"isDeleted":false},{"id":"el-333346167-1278311785","type":"figure","x":480.0036033161255,"y":559.9709158882108,"width":99.99193360634439,"height":69.99435352444118,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1948870078,"boundTextId":"el-1180344007-794895088","frameId":"el-737847456-1862356263","figure":{"kind":"cylinder"},"version":2,"versionNonce":1076361811,"updated":2906.8000000044703,"isDeleted":false},{"id":"el-1180344007-794895088","type":"text","x":513.9995701192977,"y":582.4680926504313,"width":32,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1689685583,"text":"DB","originalText":"DB","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-333346167-1278311785","version":1,"versionNonce":1019796747,"updated":2906.8000000044703,"isDeleted":false},{"id":"el-737847456-1862356263","type":"frame","x":460,"y":520,"width":680,"height":120,"angle":0,"strokeColor":"#bbbbbb","backgroundColor":"transparent","fillStyle":"solid","strokeWidth":2,"strokeStyle":"solid","roughness":0,"opacity":100,"roundness":8,"seed":80028906,"name":"Data","version":2,"versionNonce":739955924,"updated":1854,"isDeleted":false},{"id":"el-2101373125-451765709","type":"arrow","x":526.1419013329669,"y":280.99160180296616,"width":17.73807753640017,"height":93.07239975989643,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":2054376021,"points":[[0,0],[17.73807753640017,93.07239975989643]],"startBinding":"el-861310756-2042793310","endBinding":"el-1534639237-285429736","startFixedPoint":[0.5,1],"endFixedPoint":[0.5000000000000004,0],"startBindMode":"orbit","endBindMode":"orbit","boundTextId":"el-1666664213-2132554470","version":2,"versionNonce":1799377622,"updated":3290.39999999851,"isDeleted":false},{"id":"el-1666664213-2132554470","type":"text","x":498.51094010116697,"y":315.02780168291434,"width":73,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":254158083,"text":"signs in","originalText":"signs in","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-2101373125-451765709","version":1,"versionNonce":2083559277,"updated":3290.39999999851,"isDeleted":false},{"id":"el-1649971978-1392240702","type":"arrow","x":726.1293188828539,"y":280.9893809566297,"width":17.72386610356091,"height":93.08698854197297,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1696821325,"points":[[0,0],[17.72386610356091,93.08698854197297]],"startBinding":"el-1708155620-616176932","endBinding":"el-577146645-1944697028","startFixedPoint":[0.5,1],"endFixedPoint":[0.49999999999999956,0],"startBindMode":"orbit","endBindMode":"orbit","boundTextId":"el-394627298-1330493030","version":2,"versionNonce":550510544,"updated":3672.89999999851,"isDeleted":false},{"id":"el-394627298-1330493030","type":"text","x":675.4912519346344,"y":315.03287522761616,"width":119,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":681318464,"text":"places order","originalText":"places order","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-1649971978-1392240702","version":1,"versionNonce":638627911,"updated":3670.7000000029802,"isDeleted":false},{"id":"el-1085430571-1810523625","type":"arrow","x":737.0210343046689,"y":454.05116026037564,"width":-195.99001359909073,"height":100.2756618865547,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1158378921,"points":[[0,0],[-195.99001359909073,100.2756618865547]],"startBinding":"el-577146645-1944697028","endBinding":"el-333346167-1278311785","startFixedPoint":[0.49999999999999956,1],"endFixedPoint":[0.4999999999999997,0],"startBindMode":"orbit","endBindMode":"orbit","boundTextId":"el-100533370-904618720","version":2,"versionNonce":1674995075,"updated":4438.5,"isDeleted":false},{"id":"el-100533370-904618720","type":"text","x":598.5260275051236,"y":491.68899120365296,"width":81,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1661392148,"text":"persists","originalText":"persists","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-1085430571-1810523625","version":1,"versionNonce":1587576886,"updated":4438.5,"isDeleted":false}]'), rP = {
  type: eP,
  version: tP,
  elements: nP
}, oP = "osidraw", iP = 1, sP = [{ id: "el-1330503479-586737240", type: "text", x: 490, y: 167.5, width: 122, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1873167945, text: "Sprint Retro", originalText: "Sprint Retro", fontSize: 20, fontFamily: 5, lineHeight: 1.25, version: 1, versionNonce: 1095674780, updated: 795.6999999955297, isDeleted: !1 }, { id: "el-1433640715-1862991863", type: "stickynote", x: 470, y: 255, width: 170, height: 110, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "#ffdf6b", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 331744374, boundTextId: "el-1305328768-1339006686", frameId: "el-703012747-435339295", baseHeight: 110, created: 1790408901630, version: 2, versionNonce: 810032103, updated: 1555.0999999940395, isDeleted: !1 }, { id: "el-1305328768-1339006686", type: "text", x: 509.5, y: 279, width: 91, height: 50, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1091985694, text: `Great
teamwork`, originalText: "Great teamwork", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-1433640715-1862991863", baseFontSize: 20, version: 1, versionNonce: 47574727, updated: 1541.7999999970198, isDeleted: !1 }, { id: "el-1225579394-211629997", type: "stickynote", x: 470, y: 395, width: 170, height: 110, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "#ffdf6b", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 2085355350, boundTextId: "el-1043967976-516923422", frameId: "el-703012747-435339295", baseHeight: 110, created: 1790408901763, version: 2, versionNonce: 2141775487, updated: 1688.5999999940395, isDeleted: !1 }, { id: "el-1043967976-516923422", type: "text", x: 486.5, y: 437.5, width: 137, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 588211563, text: "Fast releases", originalText: "Fast releases", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-1225579394-211629997", baseFontSize: 20, version: 1, versionNonce: 347130609, updated: 1675.7999999970198, isDeleted: !1 }, { id: "el-703012747-435339295", type: "frame", x: 450, y: 210, width: 220, height: 400, angle: 0, strokeColor: "#bbbbbb", backgroundColor: "transparent", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 0, opacity: 100, roundness: 8, seed: 772254594, name: "Went well", version: 2, versionNonce: 1264014504, updated: 1397.1999999955297, isDeleted: !1 }, { id: "el-1911119146-839088542", type: "stickynote", x: 710, y: 255, width: 170, height: 110, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "#ffdf6b", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 242356305, boundTextId: "el-1286707473-1650176982", frameId: "el-2092887972-295669345", baseHeight: 110, created: 1790408901913, version: 2, versionNonce: 1207856470, updated: 1824.5, isDeleted: !1 }, { id: "el-1286707473-1650176982", type: "text", x: 734.5, y: 297.5, width: 121, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 209472195, text: "Slow reviews", originalText: "Slow reviews", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-1911119146-839088542", baseFontSize: 20, version: 1, versionNonce: 901342826, updated: 1824.5, isDeleted: !1 }, { id: "el-1287545137-948287607", type: "stickynote", x: 710, y: 395, width: 170, height: 110, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "#ffdf6b", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1154578899, boundTextId: "el-31288230-1584712038", frameId: "el-2092887972-295669345", baseHeight: 110, created: 1790408902046, version: 2, versionNonce: 377526040, updated: 1971.7999999970198, isDeleted: !1 }, { id: "el-31288230-1584712038", type: "text", x: 737.5, y: 437.5, width: 115, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1235048574, text: "Flaky tests", originalText: "Flaky tests", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-1287545137-948287607", baseFontSize: 20, version: 1, versionNonce: 534818024, updated: 1958.7999999970198, isDeleted: !1 }, { id: "el-2092887972-295669345", type: "frame", x: 690, y: 210, width: 220, height: 400, angle: 0, strokeColor: "#bbbbbb", backgroundColor: "transparent", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 0, opacity: 100, roundness: 8, seed: 528650774, name: "To improve", version: 2, versionNonce: 1273188964, updated: 1410.1999999955297, isDeleted: !1 }, { id: "el-1831536570-672218652", type: "stickynote", x: 950, y: 255, width: 170, height: 100, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "#ffdf6b", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1568143624, boundTextId: "el-1233468604-768035324", frameId: "el-939292257-646237980", baseHeight: 100, created: 1790408902196, version: 2, versionNonce: 85793531, updated: 2107.7999999970198, isDeleted: !1 }, { id: "el-1233468604-768035324", type: "text", x: 969.5, y: 292.5, width: 131, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1101393254, text: "Add CI cache", originalText: "Add CI cache", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-1831536570-672218652", baseFontSize: 20, version: 1, versionNonce: 290564904, updated: 2107.7999999970198, isDeleted: !1 }, { id: "el-120123835-2145135187", type: "stickynote", x: 950, y: 375, width: 170, height: 100, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "#ffdf6b", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 453745659, boundTextId: "el-730948272-1272599008", frameId: "el-939292257-646237980", baseHeight: 100, created: 1790408902329, version: 2, versionNonce: 1111741029, updated: 2241.0999999940395, isDeleted: !1 }, { id: "el-730948272-1272599008", type: "text", x: 990.5, y: 412.5, width: 89, height: 25, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 131470850, text: "Pair more", originalText: "Pair more", fontSize: 20, fontFamily: 5, lineHeight: 1.25, containerId: "el-120123835-2145135187", baseFontSize: 20, version: 1, versionNonce: 1264561758, updated: 2241.0999999940395, isDeleted: !1 }, { id: "el-1175199065-1056943304", type: "stickynote", x: 950, y: 495, width: 170, height: 100, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "#ffdf6b", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1237470697, boundTextId: "el-1318860747-596128674", frameId: "el-939292257-646237980", baseHeight: 100, created: 1790408902463, version: 2, versionNonce: 2070754494, updated: 2388.5999999940395, isDeleted: !1 }, { id: "el-1318860747-596128674", type: "text", x: 995.5, y: 514, width: 79, height: 45, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 793727441, text: `Retro on
Fridays`, originalText: "Retro on Fridays", fontSize: 18, fontFamily: 5, lineHeight: 1.25, containerId: "el-1175199065-1056943304", baseFontSize: 20, version: 1, versionNonce: 1542850038, updated: 2375.2999999970198, isDeleted: !1 }, { id: "el-939292257-646237980", type: "frame", x: 930, y: 210, width: 220, height: 400, angle: 0, strokeColor: "#bbbbbb", backgroundColor: "transparent", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 0, opacity: 100, roundness: 8, seed: 1601704690, name: "Actions", version: 2, versionNonce: 872751502, updated: 1422.1999999955297, isDeleted: !1 }], aP = {
  type: oP,
  version: iP,
  elements: sP
}, lP = "osidraw", cP = 1, uP = [{ id: "el-1315239215-682023165", type: "text", x: 470, y: 235.5, width: 154, height: 50, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 551814747, text: `Slow onboarding
Manual support`, originalText: `Slow onboarding
Manual support`, fontSize: 20, fontFamily: 5, lineHeight: 1.25, frameId: "el-197850082-1988092262", version: 1, versionNonce: 1971096593, updated: 986.6000000014901, isDeleted: !1 }, { id: "el-176092090-266060315", type: "ellipse", x: 665, y: 248, width: 90, height: 90, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1247155574, frameId: "el-197850082-1988092262", version: 1, versionNonce: 1230468935, updated: 1759.2000000029802, isDeleted: !1 }, { id: "el-197850082-1988092262", type: "frame", x: 450, y: 190, width: 330, height: 190, angle: 0, strokeColor: "#bbbbbb", backgroundColor: "transparent", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 0, opacity: 100, roundness: 8, seed: 1514390391, name: "Problem", version: 2, versionNonce: 1098927944, updated: 974.3999999985099, isDeleted: !1 }, { id: "el-1584999153-109364348", type: "text", x: 820, y: 235.5, width: 177, height: 50, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 563675365, text: `One click checkout
Auto receipts`, originalText: `One click checkout
Auto receipts`, fontSize: 20, fontFamily: 5, lineHeight: 1.25, frameId: "el-398158445-155267726", version: 1, versionNonce: 1535910695, updated: 1229.8999999985099, isDeleted: !1 }, { id: "el-1133158889-1311099393", type: "figure", x: 1015, y: 248, width: 90, height: 90, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1906462456, frameId: "el-398158445-155267726", figure: { kind: "star", sides: 6 }, version: 1, versionNonce: 639642326, updated: 1976.2999999970198, isDeleted: !1 }, { id: "el-398158445-155267726", type: "frame", x: 800, y: 190, width: 330, height: 190, angle: 0, strokeColor: "#bbbbbb", backgroundColor: "transparent", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 0, opacity: 100, roundness: 8, seed: 676032570, name: "Solution", version: 2, versionNonce: 1638375795, updated: 1217.5, isDeleted: !1 }, { id: "el-349698360-781320279", type: "text", x: 470, y: 445.5, width: 172, height: 50, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 896386885, text: `2M target users
20% MoM growth`, originalText: `2M target users
20% MoM growth`, fontSize: 20, fontFamily: 5, lineHeight: 1.25, frameId: "el-782528921-2143410935", version: 1, versionNonce: 1392540591, updated: 1464.1000000014901, isDeleted: !1 }, { id: "el-823321944-1983746689", type: "figure", x: 665, y: 458, width: 90, height: 90, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 2038088217, frameId: "el-782528921-2143410935", figure: { kind: "polygon", sides: 5 }, version: 2, versionNonce: 994779449, updated: 2293.60000000149, isDeleted: !1 }, { id: "el-782528921-2143410935", type: "frame", x: 450, y: 400, width: 330, height: 190, angle: 0, strokeColor: "#bbbbbb", backgroundColor: "transparent", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 0, opacity: 100, roundness: 8, seed: 63706797, name: "Market", version: 2, versionNonce: 618317946, updated: 1448.7000000029802, isDeleted: !1 }, { id: "el-1614745267-219055066", type: "text", x: 820, y: 445.5, width: 120, height: 50, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: 8, seed: 1485628632, text: `$500k seed
18mo runway`, originalText: `$500k seed
18mo runway`, fontSize: 20, fontFamily: 5, lineHeight: 1.25, frameId: "el-1088069637-367348057", version: 1, versionNonce: 1850347881, updated: 1691.1000000014901, isDeleted: !1 }, { id: "el-580708548-139235795", type: "line", x: 980, y: 460, width: 130, height: 110, angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "hachure", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100, roundness: null, seed: 2269319, points: [[0, 70], [65, 0], [130, 70], [65, 110], [0, 70]], polygon: !0, frameId: "el-1088069637-367348057", version: 2, versionNonce: 1364102779, updated: 3076.2000000029802, isDeleted: !1 }, { id: "el-1088069637-367348057", type: "frame", x: 800, y: 400, width: 330, height: 190, angle: 0, strokeColor: "#bbbbbb", backgroundColor: "transparent", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 0, opacity: 100, roundness: 8, seed: 1244233432, name: "Ask", version: 2, versionNonce: 382897016, updated: 1682.2000000029802, isDeleted: !1 }], dP = {
  type: lP,
  version: cP,
  elements: uP
}, fP = "osidraw", hP = 1, pP = /* @__PURE__ */ JSON.parse('[{"id":"el-1940618347-1382905073","type":"ellipse","x":715,"y":360,"width":170,"height":100,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":751951009,"boundTextId":"el-1977007378-164867242","version":2,"versionNonce":1711728060,"updated":976,"isDeleted":false},{"id":"el-1977007378-164867242","type":"text","x":776.8959235991434,"y":397.6446609406726,"width":46,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":230814905,"text":"Idea","originalText":"Idea","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-1940618347-1382905073","version":1,"versionNonce":1322620904,"updated":961.2000000029802,"isDeleted":false},{"id":"el-703217251-956882889","type":"rectangle","x":994.9995301977119,"y":385.00047088537275,"width":129.99877895086183,"height":49.999378555646615,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1096725205,"boundTextId":"el-1859440781-1679146003","version":2,"versionNonce":938102552,"updated":1158.7000000029802,"isDeleted":false},{"id":"el-1859440781-1679146003","type":"text","x":1027.4989196731428,"y":397.500160163196,"width":65,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1029500572,"text":"Design","originalText":"Design","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-703217251-956882889","version":1,"versionNonce":1138388297,"updated":1145.6000000014901,"isDeleted":false},{"id":"el-251650182-1789922901","type":"arrow","x":890.9036070902309,"y":412.57685413344655,"width":98.09592310748098,"height":21.42362808349884,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":517168045,"points":[[0,0],[49.08181685978934,21.42362808349884],[98.09592310748098,0.04085164021802257]],"startBinding":"el-1940618347-1382905073","endBinding":"el-703217251-956882889","startFixedPoint":[1,0.5],"endFixedPoint":[0,0.49999999999999944],"startBindMode":"orbit","endBindMode":"orbit","version":2,"versionNonce":2136369670,"updated":1610.6000000014901,"isDeleted":false},{"id":"el-1594704200-1511417603","type":"rectangle","x":865.0009701635621,"y":255.00169168216507,"width":129.99866949250588,"height":49.99948826634841,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":527352065,"boundTextId":"el-613793507-429415762","version":2,"versionNonce":1447944575,"updated":1944.5,"isDeleted":false},{"id":"el-613793507-429415762","type":"text","x":894.000304909815,"y":267.5014358153393,"width":72,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":267217513,"text":"Budget","originalText":"Budget","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-1594704200-1511417603","version":1,"versionNonce":759422771,"updated":1944.5,"isDeleted":false},{"id":"el-1392747746-1017321315","type":"arrow","x":848.7540050999829,"y":361.24660648633727,"width":78.02000337042739,"height":50.24542653782379,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":2082026658,"points":[[0,0],[52.87714436105273,-3.48681123708991],[78.02000337042739,-50.24542653782379]],"startBinding":"el-1940618347-1382905073","endBinding":"el-1594704200-1511417603","startFixedPoint":[0.7867882652940171,0.012466064863372707],"endFixedPoint":[0.49999999999999956,1],"startBindMode":"orbit","endBindMode":"orbit","version":2,"versionNonce":1565887533,"updated":2393.60000000149,"isDeleted":false},{"id":"el-303278112-2027898787","type":"rectangle","x":605.0036311785503,"y":255.00169168216507,"width":129.99866949250588,"height":49.99948826634841,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1444882597,"boundTextId":"el-43181303-1995994367","version":2,"versionNonce":1222726292,"updated":2727.5,"isDeleted":false},{"id":"el-43181303-1995994367","type":"text","x":632.0029659248032,"y":267.5014358153393,"width":76,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":672020607,"text":"Timeline","originalText":"Timeline","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-303278112-2027898787","version":1,"versionNonce":819271865,"updated":2727.5,"isDeleted":false},{"id":"el-1799606905-1629375551","type":"arrow","x":751.2468243533724,"y":361.2462707964136,"width":78.01770484137614,"height":50.245090847900144,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":914790811,"points":[[0,0],[-52.876106774015966,-3.486750202558369],[-78.01770484137614,-50.245090847900144]],"startBinding":"el-1940618347-1382905073","endBinding":"el-303278112-2027898787","startFixedPoint":[0.21321661384336707,0.012462707964136257],"endFixedPoint":[0.49999999999999956,1],"startBindMode":"orbit","endBindMode":"orbit","version":2,"versionNonce":1012708557,"updated":3176.89999999851,"isDeleted":false},{"id":"el-1449385551-1724529645","type":"rectangle","x":475.00496168604445,"y":385.00036117467096,"width":129.99866949250588,"height":49.99948826634841,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":2051075397,"boundTextId":"el-994188258-1267511782","version":2,"versionNonce":574679011,"updated":3511.7000000029802,"isDeleted":false},{"id":"el-994188258-1267511782","type":"text","x":514.5042964322975,"y":397.50010530784516,"width":51,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":2110534447,"text":"Team","originalText":"Team","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-1449385551-1724529645","version":1,"versionNonce":1055706069,"updated":3511.7000000029802,"isDeleted":false},{"id":"el-1885294585-1009461782","type":"arrow","x":709.0963465045709,"y":412.57623411652185,"width":98.09271532602042,"height":21.423839180031052,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1447610446,"points":[[0,0],[-49.094498923668766,21.423839180031052],[-98.09271532602042,0.04213442514867438]],"startBinding":"el-1940618347-1382905073","endBinding":"el-1449385551-1724529645","startFixedPoint":[0,0.5],"endFixedPoint":[1,0.5],"startBindMode":"orbit","endBindMode":"orbit","version":2,"versionNonce":1605482946,"updated":3960,"isDeleted":false},{"id":"el-494879695-490924943","type":"rectangle","x":605.0036311785503,"y":514.9990306671768,"width":129.99866949250588,"height":49.99948826634841,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1738855859,"boundTextId":"el-1160967288-1519772619","version":2,"versionNonce":1025723583,"updated":4294.39999999851,"isDeleted":false},{"id":"el-1160967288-1519772619","type":"text","x":643.5029659248032,"y":527.498774800351,"width":53,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1240149203,"text":"Risks","originalText":"Risks","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-494879695-490924943","version":1,"versionNonce":221641723,"updated":4294.39999999851,"isDeleted":false},{"id":"el-764722674-261521080","type":"arrow","x":751.246885387904,"y":458.75375671568196,"width":78.01776960814311,"height":50.24527395149488,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1750234274,"points":[[0,0],[-52.87616780854751,3.4868722716215643],[-78.01776960814311,50.24527395149488]],"startBinding":"el-1940618347-1382905073","endBinding":"el-494879695-490924943","startFixedPoint":[0.2132169728700232,0.9875375671568196],"endFixedPoint":[0.49999999999999956,0],"startBindMode":"orbit","endBindMode":"orbit","version":2,"versionNonce":749431395,"updated":4743.39999999851,"isDeleted":false},{"id":"el-1841683736-859093105","type":"rectangle","x":865.0009701635621,"y":514.9990306671768,"width":129.99866949250588,"height":49.99948826634841,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1384800493,"boundTextId":"el-2081388482-206715444","version":2,"versionNonce":110892379,"updated":5092.10000000149,"isDeleted":false},{"id":"el-2081388482-206715444","type":"text","x":883.500304909815,"y":527.498774800351,"width":93,"height":25,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":907842823,"text":"Marketing","originalText":"Marketing","fontSize":20,"fontFamily":5,"lineHeight":1.25,"containerId":"el-1841683736-859093105","version":1,"versionNonce":927178697,"updated":5079,"isDeleted":false},{"id":"el-1986398578-1304989000","type":"arrow","x":848.7509017017503,"y":458.7515692178641,"width":78.02235135103058,"height":50.247461449312766,"angle":0,"strokeColor":"#1e1e1e","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":301163406,"points":[[0,0],[52.869701615747886,3.4815881080650684],[78.02235135103058,50.247461449312766]],"startBinding":"el-1940618347-1382905073","endBinding":"el-1841683736-859093105","startFixedPoint":[0.7867700100102959,0.9875156921786408],"endFixedPoint":[0.49999999999999956,0],"startBindMode":"orbit","endBindMode":"orbit","version":2,"versionNonce":154153066,"updated":5527.5,"isDeleted":false},{"id":"el-1833163191-419339784","type":"figure","x":770.0019424575,"y":185.0024081092773,"width":59.999385919618135,"height":59.99938591961808,"angle":0,"strokeColor":"#e03131","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1064682300,"figure":{"kind":"star","sides":6},"version":2,"versionNonce":2103504747,"updated":5941.60000000149,"isDeleted":false},{"id":"el-503046482-648375805","type":"figure","x":770.0019424575,"y":584.9983142400646,"width":59.999385919618135,"height":59.999385919618135,"angle":0,"strokeColor":"#2f9e44","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":2047688747,"figure":{"kind":"star","sides":6},"version":2,"versionNonce":745346813,"updated":6191.70000000298,"isDeleted":false},{"id":"el-384658359-1834878728","type":"figure","x":460.00511520614,"y":200.0022545891818,"width":69.99928357288775,"height":59.999385919618135,"angle":0,"strokeColor":"#1971c2","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":1112023,"figure":{"kind":"polygon","sides":3},"version":3,"versionNonce":920926017,"updated":6441.79999999702,"isDeleted":false},{"id":"el-1921167024-444914104","type":"figure","x":1059.998974402321,"y":579.9983654134297,"width":69.99928357288763,"height":59.999385919618135,"angle":0,"strokeColor":"#f08c00","backgroundColor":"transparent","fillStyle":"hachure","strokeWidth":2,"strokeStyle":"solid","roughness":1,"opacity":100,"roundness":8,"seed":3239419,"figure":{"kind":"polygon","sides":3},"version":3,"versionNonce":317046705,"updated":6708.39999999851,"isDeleted":false}]'), gP = {
  type: fP,
  version: hP,
  elements: pP
}, vP = [
  {
    id: "checkout",
    name: "Checkout flow",
    description: "A flowchart from cart to payment, with a branching decision.",
    file: $A
  },
  {
    id: "architecture",
    name: "System architecture",
    description: "Clients, services and data, each in its own frame, connected and labelled.",
    file: rP
  },
  {
    id: "retro",
    name: "Sprint retro",
    description: "Three columns of sticky notes: went well, to improve, and actions.",
    file: aP
  },
  {
    id: "pitch",
    name: "Pitch deck",
    description: "Four slides as frames, ready to step through in Present mode.",
    file: dP
  },
  {
    id: "mindmap",
    name: "Mind map",
    description: "A central idea with branches radiating out to it.",
    file: gP
  }
];
var mP = /* @__PURE__ */ L('<span class="template-status svelte-1pio9t0">Adding…</span>'), _P = /* @__PURE__ */ L('<li><button type="button" class="template-row svelte-1pio9t0"><span class="template-preview svelte-1pio9t0"><img alt="" loading="lazy" class="svelte-1pio9t0"/></span> <span class="template-text svelte-1pio9t0"><span class="template-name svelte-1pio9t0"> </span> <span class="template-description svelte-1pio9t0"> </span></span> <!></button></li>'), yP = /* @__PURE__ */ L('<p class="error-msg svelte-1pio9t0" role="alert"> </p>'), bP = /* @__PURE__ */ L('<div class="modal-backdrop svelte-1pio9t0" role="dialog" aria-modal="true" aria-labelledby="templates-title"><div class="modal-card svelte-1pio9t0" tabindex="-1"><div class="modal-header svelte-1pio9t0"><h3 id="templates-title" class="svelte-1pio9t0">Templates</h3> <button type="button" class="close-btn svelte-1pio9t0" aria-label="Close dialog">✕</button></div> <p class="hint svelte-1pio9t0">Starts a new board if you can create one here, or drops it into this board otherwise.</p> <ul class="template-list svelte-1pio9t0"></ul> <!> <div class="actions svelte-1pio9t0"><button type="button" class="btn-cancel svelte-1pio9t0">Cancel</button></div></div></div>');
function wP(t, e) {
  Ve(e, !0);
  const { store: n, openBoard: r } = Gu();
  let o = /* @__PURE__ */ F(null), i = /* @__PURE__ */ F(null), a;
  Ut(() => fn(a));
  async function l(k) {
    if (!s(o)) {
      if (m(o, k.id, !0), m(i, null), r === void 0) {
        e.onInsert(JSON.stringify(k.file)), e.onClose();
        return;
      }
      try {
        const P = await n.create(k.name);
        await n.replace(P.slug, k.file, P.rev), e.onClose(), await r(P.slug);
      } catch (P) {
        if (P instanceof Lt && P.status === 403) {
          e.onInsert(JSON.stringify(k.file)), e.onClose();
          return;
        }
        m(i, P instanceof Error ? P.message : "Could not use that template.", !0), m(o, null);
      }
    }
  }
  var c = bP(), u = I(c), f = I(u), d = y(I(f), 2), h = y(f, 4);
  De(h, 21, () => vP, (k) => k.id, (k, P) => {
    var x = _P(), E = I(x), S = I(E), T = le(S), M = y(S, 2), B = I(M), N = le(B, !0), D = y(B, 2), W = le(D, !0), se = y(M, 2);
    {
      var X = (ne) => {
        var G = mP();
        A(ne, G);
      };
      j(se, (ne) => {
        s(o) === s(P).id && ne(X);
      });
    }
    V(() => {
      E.disabled = s(o) !== null, R(T, "src", `/templates/${s(P).id}.png`), ce(N, s(P).name), ce(W, s(P).description);
    }), O("click", E, () => l(s(P))), A(k, x);
  });
  var g = y(h, 2);
  {
    var v = (k) => {
      var P = yP(), x = le(P, !0);
      V(() => ce(x, s(i))), A(k, P);
    };
    j(g, (k) => {
      s(i) && k(v);
    });
  }
  var w = y(g, 2), b = le(w);
  Ze(u, (k) => a = k, () => a), O("click", d, function(...k) {
    e.onClose?.apply(this, k);
  }), O("click", b, function(...k) {
    e.onClose?.apply(this, k);
  }), A(t, c), Ge();
}
$e(["click"]);
var Qr = /* @__PURE__ */ ((t) => (t[t.Border = -1] = "Border", t[t.Data = 0] = "Data", t[t.Function = 1] = "Function", t[t.Position = 2] = "Position", t[t.Timing = 3] = "Timing", t[t.Alignment = 4] = "Alignment", t))(Qr || {});
const kP = [0, 1], F1 = [1, 0], D1 = [2, 3], N1 = [3, 2], SP = {
  L: kP,
  M: F1,
  Q: D1,
  H: N1
}, xP = /^\d*$/, EP = /^[A-Z0-9 $%*+./:-]*$/, ic = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:", gd = 1, vd = 40, Kp = 3, TP = 3, Rs = 40, CP = 10, B1 = [
  // Version: (note that index 0 is for padding, and is set to an illegal value)
  // 0,  1,  2,  3,  4,  5,  6,  7,  8,  9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40    Error correction level
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  // Low
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  // Medium
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  // Quartile
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
  // High
], j1 = [
  // Version: (note that index 0 is for padding, and is set to an illegal value)
  // 0, 1, 2, 3, 4, 5, 6, 7, 8, 9,10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40    Error correction level
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  // Low
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  // Medium
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  // Quartile
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
  // High
];
class AP {
  /* -- Constructor (low level) and fields -- */
  // Creates a new QR Code with the given version number,
  // error correction level, data codeword bytes, and mask number.
  // This is a low-level API that most users should not use directly.
  // A mid-level API is the encodeSegments() function.
  constructor(e, n, r, o) {
    if (this.version = e, this.ecc = n, e < gd || e > vd)
      throw new RangeError("Version value out of range");
    if (o < -1 || o > 7)
      throw new RangeError("Mask value out of range");
    this.size = e * 4 + 17;
    const i = Array.from({ length: this.size }).fill(!1);
    for (let l = 0; l < this.size; l++)
      this.modules.push(i.slice()), this.types.push(i.map(() => 0));
    this.drawFunctionPatterns();
    const a = this.addEccAndInterleave(r);
    if (this.drawCodewords(a), o === -1) {
      let l = 1e9;
      for (let c = 0; c < 8; c++) {
        this.applyMask(c), this.drawFormatBits(c);
        const u = this.getPenaltyScore();
        u < l && (o = c, l = u), this.applyMask(c);
      }
    }
    this.mask = o, this.applyMask(o), this.drawFormatBits(o);
  }
  /* -- Fields -- */
  // The width and height of this QR Code, measured in modules, between
  // 21 and 177 (inclusive). This is equal to version * 4 + 17.
  size;
  // The index of the mask pattern used in this QR Code, which is between 0 and 7 (inclusive).
  // Even if a QR Code is created with automatic masking requested (mask = -1),
  // the resulting object still has a mask value between 0 and 7.
  mask;
  // The modules of this QR Code (false = light, true = dark).
  // Immutable after constructor finishes. Accessed through getModule().
  modules = [];
  types = [];
  /* -- Accessor methods -- */
  // Returns the color of the module (pixel) at the given coordinates, which is false
  // for light or true for dark. The top left corner has the coordinates (x=0, y=0).
  // If the given coordinates are out of bounds, then false (light) is returned.
  getModule(e, n) {
    return e >= 0 && e < this.size && n >= 0 && n < this.size && this.modules[n][e];
  }
  /* -- Private helper methods for constructor: Drawing function modules -- */
  // Reads this object's version field, and draws and marks all function modules.
  drawFunctionPatterns() {
    for (let r = 0; r < this.size; r++)
      this.setFunctionModule(6, r, r % 2 === 0, Qr.Timing), this.setFunctionModule(r, 6, r % 2 === 0, Qr.Timing);
    this.drawFinderPattern(3, 3), this.drawFinderPattern(this.size - 4, 3), this.drawFinderPattern(3, this.size - 4);
    const e = this.getAlignmentPatternPositions(), n = e.length;
    for (let r = 0; r < n; r++)
      for (let o = 0; o < n; o++)
        r === 0 && o === 0 || r === 0 && o === n - 1 || r === n - 1 && o === 0 || this.drawAlignmentPattern(e[r], e[o]);
    this.drawFormatBits(0), this.drawVersion();
  }
  // Draws two copies of the format bits (with its own error correction code)
  // based on the given mask and this object's error correction level field.
  drawFormatBits(e) {
    const n = this.ecc[1] << 3 | e;
    let r = n;
    for (let i = 0; i < 10; i++)
      r = r << 1 ^ (r >>> 9) * 1335;
    const o = (n << 10 | r) ^ 21522;
    for (let i = 0; i <= 5; i++)
      this.setFunctionModule(8, i, sr(o, i));
    this.setFunctionModule(8, 7, sr(o, 6)), this.setFunctionModule(8, 8, sr(o, 7)), this.setFunctionModule(7, 8, sr(o, 8));
    for (let i = 9; i < 15; i++)
      this.setFunctionModule(14 - i, 8, sr(o, i));
    for (let i = 0; i < 8; i++)
      this.setFunctionModule(this.size - 1 - i, 8, sr(o, i));
    for (let i = 8; i < 15; i++)
      this.setFunctionModule(8, this.size - 15 + i, sr(o, i));
    this.setFunctionModule(8, this.size - 8, !0);
  }
  // Draws two copies of the version bits (with its own error correction code),
  // based on this object's version field, iff 7 <= version <= 40.
  drawVersion() {
    if (this.version < 7)
      return;
    let e = this.version;
    for (let r = 0; r < 12; r++)
      e = e << 1 ^ (e >>> 11) * 7973;
    const n = this.version << 12 | e;
    for (let r = 0; r < 18; r++) {
      const o = sr(n, r), i = this.size - 11 + r % 3, a = Math.floor(r / 3);
      this.setFunctionModule(i, a, o), this.setFunctionModule(a, i, o);
    }
  }
  // Draws a 9*9 finder pattern including the border separator,
  // with the center module at (x, y). Modules can be out of bounds.
  drawFinderPattern(e, n) {
    for (let r = -4; r <= 4; r++)
      for (let o = -4; o <= 4; o++) {
        const i = Math.max(Math.abs(o), Math.abs(r)), a = e + o, l = n + r;
        a >= 0 && a < this.size && l >= 0 && l < this.size && this.setFunctionModule(a, l, i !== 2 && i !== 4, Qr.Position);
      }
  }
  // Draws a 5*5 alignment pattern, with the center module
  // at (x, y). All modules must be in bounds.
  drawAlignmentPattern(e, n) {
    for (let r = -2; r <= 2; r++)
      for (let o = -2; o <= 2; o++)
        this.setFunctionModule(
          e + o,
          n + r,
          Math.max(Math.abs(o), Math.abs(r)) !== 1,
          Qr.Alignment
        );
  }
  // Sets the color of a module and marks it as a function module.
  // Only used by the constructor. Coordinates must be in bounds.
  setFunctionModule(e, n, r, o = Qr.Function) {
    this.modules[n][e] = r, this.types[n][e] = o;
  }
  /* -- Private helper methods for constructor: Codewords and masking -- */
  // Returns a new byte string representing the given data with the appropriate error correction
  // codewords appended to it, based on this object's version and error correction level.
  addEccAndInterleave(e) {
    const n = this.version, r = this.ecc;
    if (e.length !== Ks(n, r))
      throw new RangeError("Invalid argument");
    const o = j1[r[0]][n], i = B1[r[0]][n], a = Math.floor($c(n) / 8), l = o - a % o, c = Math.floor(a / o), u = [], f = DP(i);
    for (let h = 0, g = 0; h < o; h++) {
      const v = e.slice(g, g + c - i + (h < l ? 0 : 1));
      g += v.length;
      const w = NP(v, f);
      h < l && v.push(0), u.push(v.concat(w));
    }
    const d = [];
    for (let h = 0; h < u[0].length; h++)
      u.forEach((g, v) => {
        (h !== c - i || v >= l) && d.push(g[h]);
      });
    return d;
  }
  // Draws the given sequence of 8-bit codewords (data and error correction) onto the entire
  // data area of this QR Code. Function modules need to be marked off before this is called.
  drawCodewords(e) {
    if (e.length !== Math.floor($c(this.version) / 8))
      throw new RangeError("Invalid argument");
    let n = 0;
    for (let r = this.size - 1; r >= 1; r -= 2) {
      r === 6 && (r = 5);
      for (let o = 0; o < this.size; o++)
        for (let i = 0; i < 2; i++) {
          const a = r - i, c = (r + 1 & 2) === 0 ? this.size - 1 - o : o;
          !this.types[c][a] && n < e.length * 8 && (this.modules[c][a] = sr(e[n >>> 3], 7 - (n & 7)), n++);
        }
    }
  }
  // XORs the codeword modules in this QR Code with the given mask pattern.
  // The function modules must be marked and the codeword bits must be drawn
  // before masking. Due to the arithmetic of XOR, calling applyMask() with
  // the same mask value a second time will undo the mask. A final well-formed
  // QR Code needs exactly one (not zero, two, etc.) mask applied.
  applyMask(e) {
    if (e < 0 || e > 7)
      throw new RangeError("Mask value out of range");
    for (let n = 0; n < this.size; n++)
      for (let r = 0; r < this.size; r++) {
        let o;
        switch (e) {
          case 0:
            o = (r + n) % 2 === 0;
            break;
          case 1:
            o = n % 2 === 0;
            break;
          case 2:
            o = r % 3 === 0;
            break;
          case 3:
            o = (r + n) % 3 === 0;
            break;
          case 4:
            o = (Math.floor(r / 3) + Math.floor(n / 2)) % 2 === 0;
            break;
          case 5:
            o = r * n % 2 + r * n % 3 === 0;
            break;
          case 6:
            o = (r * n % 2 + r * n % 3) % 2 === 0;
            break;
          case 7:
            o = ((r + n) % 2 + r * n % 3) % 2 === 0;
            break;
          default:
            throw new Error("Unreachable");
        }
        !this.types[n][r] && o && (this.modules[n][r] = !this.modules[n][r]);
      }
  }
  // Calculates and returns the penalty score based on state of this QR Code's current modules.
  // This is used by the automatic mask choice algorithm to find the mask pattern that yields the lowest score.
  getPenaltyScore() {
    let e = 0;
    for (let i = 0; i < this.size; i++) {
      let a = !1, l = 0;
      const c = [0, 0, 0, 0, 0, 0, 0];
      for (let u = 0; u < this.size; u++)
        this.modules[i][u] === a ? (l++, l === 5 ? e += Kp : l > 5 && e++) : (this.finderPenaltyAddHistory(l, c), a || (e += this.finderPenaltyCountPatterns(c) * Rs), a = this.modules[i][u], l = 1);
      e += this.finderPenaltyTerminateAndCount(a, l, c) * Rs;
    }
    for (let i = 0; i < this.size; i++) {
      let a = !1, l = 0;
      const c = [0, 0, 0, 0, 0, 0, 0];
      for (let u = 0; u < this.size; u++)
        this.modules[u][i] === a ? (l++, l === 5 ? e += Kp : l > 5 && e++) : (this.finderPenaltyAddHistory(l, c), a || (e += this.finderPenaltyCountPatterns(c) * Rs), a = this.modules[u][i], l = 1);
      e += this.finderPenaltyTerminateAndCount(a, l, c) * Rs;
    }
    for (let i = 0; i < this.size - 1; i++)
      for (let a = 0; a < this.size - 1; a++) {
        const l = this.modules[i][a];
        l === this.modules[i][a + 1] && l === this.modules[i + 1][a] && l === this.modules[i + 1][a + 1] && (e += TP);
      }
    let n = 0;
    for (const i of this.modules)
      n = i.reduce((a, l) => a + (l ? 1 : 0), n);
    const r = this.size * this.size, o = Math.ceil(Math.abs(n * 20 - r * 10) / r) - 1;
    return e += o * CP, e;
  }
  /* -- Private helper functions -- */
  // Returns an ascending list of positions of alignment patterns for this version number.
  // Each position is in the range [0,177), and are used on both the x and y axes.
  // This could be implemented as lookup table of 40 variable-length lists of integers.
  getAlignmentPatternPositions() {
    if (this.version === 1)
      return [];
    {
      const e = Math.floor(this.version / 7) + 2, n = this.version === 32 ? 26 : Math.ceil((this.version * 4 + 4) / (e * 2 - 2)) * 2, r = [6];
      for (let o = this.size - 7; r.length < e; o -= n)
        r.splice(1, 0, o);
      return r;
    }
  }
  // Can only be called immediately after a light run is added, and
  // returns either 0, 1, or 2. A helper function for getPenaltyScore().
  finderPenaltyCountPatterns(e) {
    const n = e[1], r = n > 0 && e[2] === n && e[3] === n * 3 && e[4] === n && e[5] === n;
    return (r && e[0] >= n * 4 && e[6] >= n ? 1 : 0) + (r && e[6] >= n * 4 && e[0] >= n ? 1 : 0);
  }
  // Must be called at the end of a line (row or column) of modules. A helper function for getPenaltyScore().
  finderPenaltyTerminateAndCount(e, n, r) {
    return e && (this.finderPenaltyAddHistory(n, r), n = 0), n += this.size, this.finderPenaltyAddHistory(n, r), this.finderPenaltyCountPatterns(r);
  }
  // Pushes the given value to the front and drops the last value. A helper function for getPenaltyScore().
  finderPenaltyAddHistory(e, n) {
    n[0] === 0 && (e += this.size), n.pop(), n.unshift(e);
  }
}
function dr(t, e, n) {
  if (e < 0 || e > 31 || t >>> e)
    throw new RangeError("Value out of range");
  for (let r = e - 1; r >= 0; r--)
    n.push(t >>> r & 1);
}
function sr(t, e) {
  return (t >>> e & 1) !== 0;
}
class md {
  // Creates a new QR Code segment with the given attributes and data.
  // The character count (numChars) must agree with the mode and the bit buffer length,
  // but the constraint isn't checked. The given bit buffer is cloned and stored.
  constructor(e, n, r) {
    if (this.mode = e, this.numChars = n, this.bitData = r, n < 0)
      throw new RangeError("Invalid argument");
    this.bitData = r.slice();
  }
  /* -- Methods -- */
  // Returns a new copy of the data bits of this segment.
  getData() {
    return this.bitData.slice();
  }
}
const PP = [1, 10, 12, 14], IP = [2, 9, 11, 13], MP = [4, 8, 16, 16];
function U1(t, e) {
  return t[Math.floor((e + 7) / 17) + 1];
}
function H1(t) {
  const e = [];
  for (const n of t)
    dr(n, 8, e);
  return new md(MP, t.length, e);
}
function OP(t) {
  if (!W1(t))
    throw new RangeError("String contains non-numeric characters");
  const e = [];
  for (let n = 0; n < t.length; ) {
    const r = Math.min(t.length - n, 3);
    dr(Number.parseInt(t.substring(n, n + r), 10), r * 3 + 1, e), n += r;
  }
  return new md(PP, t.length, e);
}
function zP(t) {
  if (!Z1(t))
    throw new RangeError("String contains unencodable characters in alphanumeric mode");
  const e = [];
  let n;
  for (n = 0; n + 2 <= t.length; n += 2) {
    let r = ic.indexOf(t.charAt(n)) * 45;
    r += ic.indexOf(t.charAt(n + 1)), dr(r, 11, e);
  }
  return n < t.length && dr(ic.indexOf(t.charAt(n)), 6, e), new md(IP, t.length, e);
}
function LP(t) {
  return t === "" ? [] : W1(t) ? [OP(t)] : Z1(t) ? [zP(t)] : [H1(FP(t))];
}
function W1(t) {
  return xP.test(t);
}
function Z1(t) {
  return EP.test(t);
}
function RP(t, e) {
  let n = 0;
  for (const r of t) {
    const o = U1(r.mode, e);
    if (r.numChars >= 1 << o)
      return Number.POSITIVE_INFINITY;
    n += 4 + o + r.bitData.length;
  }
  return n;
}
function FP(t) {
  t = encodeURI(t);
  const e = [];
  for (let n = 0; n < t.length; n++)
    t.charAt(n) !== "%" ? e.push(t.charCodeAt(n)) : (e.push(Number.parseInt(t.substring(n + 1, n + 3), 16)), n += 2);
  return e;
}
function $c(t) {
  if (t < gd || t > vd)
    throw new RangeError("Version number out of range");
  let e = (16 * t + 128) * t + 64;
  if (t >= 2) {
    const n = Math.floor(t / 7) + 2;
    e -= (25 * n - 10) * n - 55, t >= 7 && (e -= 36);
  }
  return e;
}
function Ks(t, e) {
  return Math.floor($c(t) / 8) - B1[e[0]][t] * j1[e[0]][t];
}
function DP(t) {
  if (t < 1 || t > 255)
    throw new RangeError("Degree out of range");
  const e = [];
  for (let r = 0; r < t - 1; r++)
    e.push(0);
  e.push(1);
  let n = 1;
  for (let r = 0; r < t; r++) {
    for (let o = 0; o < e.length; o++)
      e[o] = eu(e[o], n), o + 1 < e.length && (e[o] ^= e[o + 1]);
    n = eu(n, 2);
  }
  return e;
}
function NP(t, e) {
  const n = e.map((r) => 0);
  for (const r of t) {
    const o = r ^ n.shift();
    n.push(0), e.forEach((i, a) => n[a] ^= eu(i, o));
  }
  return n;
}
function eu(t, e) {
  if (t >>> 8 || e >>> 8)
    throw new RangeError("Byte out of range");
  let n = 0;
  for (let r = 7; r >= 0; r--)
    n = n << 1 ^ (n >>> 7) * 285, n ^= (e >>> r & 1) * t;
  return n;
}
function BP(t, e, n = 1, r = 40, o = -1, i = !0) {
  if (!(gd <= n && n <= r && r <= vd) || o < -1 || o > 7)
    throw new RangeError("Invalid value");
  let a, l;
  for (a = n; ; a++) {
    const d = Ks(a, e) * 8, h = RP(t, a);
    if (h <= d) {
      l = h;
      break;
    }
    if (a >= r)
      throw new RangeError("Data too long");
  }
  for (const d of [F1, D1, N1])
    i && l <= Ks(a, d) * 8 && (e = d);
  const c = [];
  for (const d of t) {
    dr(d.mode[0], 4, c), dr(d.numChars, U1(d.mode, a), c);
    for (const h of d.getData())
      c.push(h);
  }
  const u = Ks(a, e) * 8;
  dr(0, Math.min(4, u - c.length), c), dr(0, (8 - c.length % 8) % 8, c);
  for (let d = 236; c.length < u; d ^= 253)
    dr(d, 8, c);
  const f = Array.from({ length: Math.ceil(c.length / 8) }, () => 0);
  return c.forEach((d, h) => f[h >>> 3] |= d << 7 - (h & 7)), new AP(a, e, f, o);
}
function jP(t, e) {
  const {
    ecc: n = "L",
    boostEcc: r = !1,
    minVersion: o = 1,
    maxVersion: i = 40,
    maskPattern: a = -1,
    border: l = 1
  } = e || {}, c = typeof t == "string" ? LP(t) : Array.isArray(t) ? [H1(t)] : void 0;
  if (!c)
    throw new Error(`uqr only supports encoding string and binary data, but got: ${typeof t}`);
  const u = BP(
    c,
    SP[n],
    o,
    i,
    a,
    r
  ), f = UP({
    version: u.version,
    maskPattern: u.mask,
    size: u.size,
    data: u.modules,
    types: u.types
  }, l);
  return e?.invert && (f.data = f.data.map((d) => d.map((h) => !h))), e?.onEncoded?.(f), f;
}
function UP(t, e = 1) {
  if (!e)
    return t;
  const { size: n } = t, r = n + e * 2;
  t.size = r, t.data.forEach((i) => {
    for (let a = 0; a < e; a++)
      i.unshift(!1), i.push(!1);
  });
  for (let i = 0; i < e; i++)
    t.data.unshift(Array.from({ length: r }, (a) => !1)), t.data.push(Array.from({ length: r }, (a) => !1));
  const o = Qr.Border;
  t.types.forEach((i) => {
    for (let a = 0; a < e; a++)
      i.unshift(o), i.push(o);
  });
  for (let i = 0; i < e; i++)
    t.types.unshift(Array.from({ length: r }, (a) => o)), t.types.push(Array.from({ length: r }, (a) => o));
  return t;
}
function Jp(t) {
  return t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function HP(t, e = {}) {
  const n = jP(t, e), {
    pixelSize: r = 10,
    whiteColor: o = "white",
    blackColor: i = "black"
  } = e, a = n.size * r, l = n.size * r;
  let c = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${l} ${a}">`;
  const u = [];
  for (let f = 0; f < n.size; f++)
    for (let d = 0; d < n.size; d++) {
      const h = d * r, g = f * r;
      n.data[f][d] && u.push(`M${h},${g}h${r}v${r}h-${r}z`);
    }
  return c += `<rect fill="${Jp(o)}" width="${l}" height="${a}"/>`, c += `<path fill="${Jp(i)}" d="${u.join("")}"/>`, c += "</svg>", c;
}
function WP(t, e) {
  const n = `${t.pathname}${t.search}${t.hash}`, r = [], o = (l) => e?.lan.find((c) => Vp(c.origin, l))?.over ?? "unknown", i = (l, c) => {
    const u = c.replace(/\/$/, ""), f = `${u}${n}`;
    if (r.some((h) => h.url === f)) return;
    const d = { kind: l, url: f };
    l === "network" && (d.via = $3(new URL(u).host) ? "address" : "name", d.over = o(u)), r.push(d);
  }, a = new URL(t.origin);
  Q3(a.host) || i(e?.public && Vp(e.public, t.origin) ? "internet" : "network", t.origin);
  for (const { origin: l } of e?.lan ?? []) i("network", l);
  return e?.public && i("internet", e.public), r.length === 0 && i("this-computer", t.origin), r;
}
const Vp = (t, e) => {
  try {
    return new URL(t).origin === new URL(e).origin;
  } catch {
    return !1;
  }
}, ZP = {
  wired: "People on the wired network",
  wifi: "People on this Wi-Fi",
  unknown: "People on your network"
};
function KP(t) {
  const e = new URL(t.url).host;
  switch (t.kind) {
    case "network": {
      const n = t.via === "name" ? `Uses this computer's name, ${e}, so it keeps working if its address changes.` : `By this computer's address, ${e}.`, r = t.over === "wired" ? " From the Wi-Fi it opens only where the Wi-Fi reaches the wired network." : "";
      return { title: ZP[t.over ?? "unknown"], hint: `${n}${r}` };
    }
    case "internet":
      return {
        title: "Anyone, anywhere",
        hint: "A public link: works on any network, phones on mobile data included."
      };
    case "this-computer":
      return {
        title: "Only this computer",
        hint: "Nobody else can open this address. Restart with `make up` so your network address is known."
      };
  }
}
function JP(t) {
  const e = t.filter((n) => n.kind === "network");
  return e.length > 0 && e.every((n) => n.over === "wired") ? "Someone on the Wi-Fi, at home or on a phone? This computer is on the wired network only, so the links above may not reach them." : "Not on the same network — at home, or on a phone's mobile data?";
}
async function VP(t) {
  if (typeof window < "u" && window.isSecureContext && navigator.clipboard)
    try {
      return await navigator.clipboard.writeText(t), !0;
    } catch {
    }
  if (typeof document > "u") return !1;
  const e = document.createElement("textarea");
  e.value = t, e.setAttribute("readonly", ""), e.style.position = "fixed", e.style.opacity = "0", document.body.append(e), e.select();
  let n = !1;
  try {
    n = document.execCommand("copy");
  } catch {
    n = !1;
  }
  return e.remove(), n;
}
var Gp = /* @__PURE__ */ Sn("<path></path>"), GP = /* @__PURE__ */ Sn('<path stroke-linecap="round"></path>'), qP = /* @__PURE__ */ Sn('<svg class="cursor-glyph svelte-2l0luy" viewBox="0 0 24 24" aria-hidden="true"><g><g fill="#ffffff" stroke="#ffffff" stroke-width="3.2" stroke-linejoin="round"></g><g></g><!></g></svg>');
function _d(t, e) {
  Ve(e, !0);
  let n = he(e, "size", 3, 22), r = he(e, "pinned", 3, !1);
  const o = /* @__PURE__ */ Y(() => ha[e.shape]), i = /* @__PURE__ */ Y(() => n() / 24);
  var a = qP();
  let l;
  var c = I(a), u = I(c);
  De(u, 21, () => s(o).body, Lo, (h, g) => {
    var v = Gp();
    V(() => R(v, "d", s(g))), A(h, v);
  });
  var f = y(u);
  De(f, 21, () => s(o).body, Lo, (h, g) => {
    var v = Gp();
    V(() => R(v, "d", s(g))), A(h, v);
  });
  var d = y(f);
  De(d, 17, () => s(o).details ?? [], Lo, (h, g) => {
    var v = GP();
    V(() => {
      R(v, "d", s(g).d), R(v, "fill", s(g).fill === "body" ? e.color : s(g).fill ?? "none"), R(v, "stroke", s(g).stroke ?? null), R(v, "stroke-width", s(g).width ?? null);
    }), A(h, v);
  }), V(() => {
    R(a, "data-shape", e.shape), R(a, "width", n()), R(a, "height", n()), l = it(a, "", l, {
      margin: r() ? `${-s(o).hotspot[1] * s(i)}px 0 0 ${-s(o).hotspot[0] * s(i)}px` : null
    }), R(c, "transform", s(o).rotate ? `rotate(${s(o).rotate} 12 12)` : null), R(f, "fill", e.color);
  }), A(t, a), Ge();
}
var YP = /* @__PURE__ */ L('<button type="button" role="radio"></button>'), XP = /* @__PURE__ */ L('<button type="button" role="radio"><!></button>'), QP = /* @__PURE__ */ L('<div class="fields svelte-hj32iy"><label class="field svelte-hj32iy"><span class="legend svelte-hj32iy">Name</span> <input type="text" autocomplete="nickname" autocapitalize="words" spellcheck="false" enterkeyhint="done" class="svelte-hj32iy"/></label> <div class="field svelte-hj32iy"><span class="legend svelte-hj32iy">Colour</span> <div class="swatches svelte-hj32iy" role="radiogroup"></div></div> <div class="field svelte-hj32iy"><span class="legend svelte-hj32iy">Cursor</span> <div class="shapes svelte-hj32iy" role="radiogroup"></div></div></div>');
function yd(t, e) {
  Ve(e, !0);
  let n = he(e, "name", 15, ""), r = he(e, "color", 15, ""), o = he(e, "shape", 15, "arrow"), i = he(e, "nameInput", 15, null), a = he(e, "placeholder", 3, "Your name"), l = he(e, "idPrefix", 3, "profile");
  function c(P, x, E) {
    const S = P.key === "ArrowRight" || P.key === "ArrowDown" ? 1 : P.key === "ArrowLeft" || P.key === "ArrowUp" ? -1 : 0;
    if (S === 0) return null;
    P.preventDefault();
    const T = x.indexOf(E), M = x[(T + S + x.length) % x.length] ?? E, B = P.currentTarget.parentElement;
    return queueMicrotask(() => B?.querySelector('[role="radio"][aria-checked="true"]')?.focus()), M;
  }
  var u = QP(), f = I(u), d = y(I(f), 2);
  Ze(d, (P) => i(P), () => i());
  var h = y(f, 2), g = I(h), v = y(g, 2);
  De(v, 22, () => so, (P) => P, (P, x, E) => {
    var S = YP();
    let T, M;
    V(
      (B) => {
        T = xe(S, 1, "swatch svelte-hj32iy", null, T, { selected: x === r() }), R(S, "aria-checked", x === r()), R(S, "aria-label", `Colour ${s(E) + 1}`), R(S, "tabindex", B), M = it(S, "", M, { "--swatch": x });
      },
      [
        () => x === r() || !so.includes(r()) && s(E) === 0 ? 0 : -1
      ]
    ), O("click", S, () => r(x)), O("keydown", S, (B) => {
      const N = c(B, so, r());
      N && r(N);
    }), A(P, S);
  });
  var w = y(h, 2), b = I(w), k = y(b, 2);
  De(k, 20, () => cp, (P) => P, (P, x) => {
    var E = XP();
    let S;
    var T = I(E);
    _d(T, {
      get shape() {
        return x;
      },
      get color() {
        return r();
      },
      size: 22
    }), V(() => {
      S = xe(E, 1, "shape svelte-hj32iy", null, S, { selected: x === o() }), R(E, "aria-checked", x === o()), R(E, "aria-label", ha[x].label), R(E, "title", ha[x].label), R(E, "tabindex", x === o() ? 0 : -1);
    }), O("click", E, () => o(x)), O("keydown", E, (M) => {
      const B = c(M, cp, o());
      B && o(B);
    }), A(P, E);
  }), V(() => {
    R(d, "maxlength", s1), R(d, "placeholder", a()), R(g, "id", `${l() ?? ""}-color`), R(v, "aria-labelledby", `${l() ?? ""}-color`), R(b, "id", `${l() ?? ""}-shape`), R(k, "aria-labelledby", `${l() ?? ""}-shape`);
  }), vo(d, n), A(t, u), Ge();
}
$e(["click", "keydown"]);
var $P = /* @__PURE__ */ L('<button type="button" class="text-btn edit svelte-oxusin">Change name and cursor</button>'), eI = /* @__PURE__ */ L('<p class="ask svelte-oxusin">Choose how the others see you.</p>'), tI = /* @__PURE__ */ L('<form class="me-edit svelte-oxusin" aria-label="Your name and cursor"><!> <!> <div class="me-actions svelte-oxusin"><button type="button" class="text-btn svelte-oxusin">Cancel</button> <button type="submit" class="save-btn svelte-oxusin">Save</button></div></form>'), nI = /* @__PURE__ */ L('<div class="peer-item me svelte-oxusin"><div class="avatar svelte-oxusin">You</div> <span class="name svelte-oxusin"> <span class="you svelte-oxusin">(you)</span></span> <!></div> <!>', 1);
function rI(t, e) {
  Ve(e, !0);
  let n = he(e, "named", 3, !0), r = /* @__PURE__ */ F(!1), o = !1, i = /* @__PURE__ */ F(""), a = /* @__PURE__ */ F(""), l = /* @__PURE__ */ F("arrow"), c = /* @__PURE__ */ F(null);
  function u(T) {
    o = T, m(i, T ? "" : e.profile.name, !0), m(a, e.profile.color, !0), m(l, e.profile.shape, !0), m(r, !0), queueMicrotask(() => T ? s(c)?.focus() : s(c)?.select());
  }
  let f = !1;
  ht(() => {
    f || n() || !e.onProfile || (f = !0, u(!0));
  });
  function d() {
    e.onProfile?.({
      name: si(s(i)) || e.profile.name,
      color: s(a),
      shape: s(l)
    }), m(r, !1);
  }
  var h = nI(), g = Fe(h), v = I(g);
  let w;
  var b = y(v, 2), k = I(b), P = y(b, 2);
  {
    var x = (T) => {
      var M = $P();
      O("click", M, () => u(!1)), A(T, M);
    };
    j(P, (T) => {
      e.onProfile && !s(r) && T(x);
    });
  }
  var E = y(g, 2);
  {
    var S = (T) => {
      var M = tI(), B = I(M);
      {
        var N = (X) => {
          var ne = eI();
          A(X, ne);
        };
        j(B, (X) => {
          n() || X(N);
        });
      }
      var D = y(B, 2);
      {
        let X = /* @__PURE__ */ Y(() => n() ? e.profile.name : "Your name");
        yd(D, {
          get placeholder() {
            return s(X);
          },
          idPrefix: "share-profile",
          get name() {
            return s(i);
          },
          set name(ne) {
            m(i, ne, !0);
          },
          get color() {
            return s(a);
          },
          set color(ne) {
            m(a, ne, !0);
          },
          get shape() {
            return s(l);
          },
          set shape(ne) {
            m(l, ne, !0);
          },
          get nameInput() {
            return s(c);
          },
          set nameInput(ne) {
            m(c, ne, !0);
          }
        });
      }
      var W = y(D, 2), se = I(W);
      O("keydown", M, (X) => {
        X.key === "Escape" && !o && (X.preventDefault(), X.stopPropagation(), m(r, !1));
      }), Je("submit", M, (X) => {
        X.preventDefault(), d();
      }), O("click", se, () => m(r, !1)), A(T, M);
    };
    j(E, (T) => {
      s(r) && T(S);
    });
  }
  V(() => {
    w = it(v, "", w, { background: e.profile.color }), ce(k, `${e.profile.name ?? ""} `);
  }), A(t, h), Ge();
}
$e(["click", "keydown"]);
var oI = /* @__PURE__ */ L('<p class="copy-failed svelte-1yy77wg" role="alert">Could not copy — select the link and press Ctrl+C.</p>'), iI = /* @__PURE__ */ L(`<div class="qr svelte-1yy77wg"><img alt="QR code of the link" class="svelte-1yy77wg"/> <span>Scan it with a phone or tablet's camera to open the board there.</span></div>`), sI = /* @__PURE__ */ L('<div><div class="link-label svelte-1yy77wg"><span class="link-title svelte-1yy77wg"> </span> <span class="link-hint svelte-1yy77wg"> </span></div> <div class="link-box svelte-1yy77wg"><input readonly="" class="svelte-1yy77wg"/> <button type="button" class="copy-btn svelte-1yy77wg"> </button> <button type="button" class="qr-btn svelte-1yy77wg" aria-label="Show a QR code of this link">QR</button></div> <!> <!></div>'), aI = /* @__PURE__ */ L('<details class="more svelte-1yy77wg"><summary class="svelte-1yy77wg"> </summary> <!></details>'), lI = /* @__PURE__ */ L('<p class="svelte-1yy77wg">Opening a public link… it takes about ten seconds.</p>'), cI = /* @__PURE__ */ L('<!> <p class="svelte-1yy77wg">Open until you stop it, or restart Hydrawn. <button type="button" class="text-btn svelte-1yy77wg">Stop sharing on the internet</button></p>', 1), qp = /* @__PURE__ */ L('<p class="tunnel-error svelte-1yy77wg" role="alert"> </p>'), uI = /* @__PURE__ */ L('<p class="svelte-1yy77wg"> </p> <button type="button" class="internet-btn svelte-1yy77wg">Share on the internet</button> <!>', 1), dI = /* @__PURE__ */ L('<section class="internet svelte-1yy77wg" aria-label="Internet link"><!> <!></section>'), fI = /* @__PURE__ */ L('<div class="peer-item me svelte-1yy77wg"><div class="avatar svelte-1yy77wg">You</div> <span class="name svelte-1yy77wg">You</span></div>'), hI = /* @__PURE__ */ L('<div class="peer-item svelte-1yy77wg"><div class="avatar svelte-1yy77wg"> </div> <span class="name svelte-1yy77wg"> </span></div>'), pI = /* @__PURE__ */ L(`<div class="modal-backdrop svelte-1yy77wg" role="dialog" aria-modal="true" aria-labelledby="share-title"><div class="modal-card pop-in svelte-1yy77wg" tabindex="-1"><div class="modal-header svelte-1yy77wg"><div class="title-with-status svelte-1yy77wg"><h3 id="share-title" class="svelte-1yy77wg">Live Collaboration</h3> <span><span class="pulse-dot svelte-1yy77wg"></span> </span></div> <button type="button" class="close-btn svelte-1yy77wg" aria-label="Close dialog">✕</button></div> <p class="lead svelte-1yy77wg">Send this link. Whoever opens it draws on this board with you, live.</p> <!> <!> <!> <details class="help svelte-1yy77wg"><summary class="svelte-1yy77wg">How does this work?</summary> <ol class="svelte-1yy77wg"><li>Copy the link and send it — chat, email — or show its QR code to someone with a phone.</li> <li>They open it in any browser. Nothing to install, no account.</li> <li>If it does not open for them, try one of the other links. If none do, their network cannot
          reach this computer: use <strong>Share on the internet</strong>.</li></ol> <p class="svelte-1yy77wg">The part after <code>#</code> is the room's secret key. It never reaches the server, so live changes
        stay end-to-end encrypted — and anyone who has the link can edit this board.</p></details> <div class="peers-section svelte-1yy77wg"><div class="peers-header svelte-1yy77wg"><h4 class="svelte-1yy77wg">Active Collaborators</h4> <span class="count-badge svelte-1yy77wg"> </span></div> <div class="peers-list svelte-1yy77wg"><!> <!></div></div></div></div>`);
function gI(t, e) {
  Ve(e, !0);
  const n = (ee, Q = Gi, ue = Gi) => {
    const be = /* @__PURE__ */ Y(() => KP(Q()));
    var Ae = sI();
    let Ne;
    var tt = I(Ae), ze = I(tt), Ce = le(ze, !0), qe = y(ze, 2), Xe = le(qe, !0), gt = y(tt, 2), at = I(gt), _t = y(at, 2), dt = le(_t, !0), wt = y(_t, 2), pe = y(gt, 2);
    {
      var we = (ve) => {
        var Ke = oI();
        A(ve, Ke);
      };
      j(pe, (ve) => {
        s(u) === Q().url && ve(we);
      });
    }
    var ut = y(pe, 2);
    {
      var Ct = (ve) => {
        var Ke = iI(), ft = I(Ke);
        V((Ht) => R(ft, "src", Ht), [() => M(Q().url)]), A(ve, Ke);
      };
      j(ut, (ve) => {
        s(f) === Q().url && ve(Ct);
      });
    }
    V(() => {
      Ne = xe(Ae, 1, "link-row svelte-1yy77wg", null, Ne, { "link-row--primary": ue() }), R(Ae, "data-kind", Q().kind), ce(Ce, s(be).title), ce(Xe, s(be).hint), kn(at, Q().url), R(at, "aria-label", `Share link — ${s(be).title}`), ce(dt, s(c) === Q().url ? "Copied! ✓" : "Copy link"), R(wt, "aria-pressed", s(f) === Q().url);
    }), Je("focus", at, (ve) => ve.currentTarget.select()), O("click", _t, () => T(Q().url)), O("click", wt, () => m(f, s(f) === Q().url ? null : Q().url, !0)), A(ee, Ae);
  };
  let r = he(e, "peers", 19, () => []), o = he(e, "connectionStatus", 3, "disconnected"), i = he(e, "profile", 3, null), a = he(e, "named", 3, !0), l = /* @__PURE__ */ F(null), c = /* @__PURE__ */ F(null), u = /* @__PURE__ */ F(null), f = /* @__PURE__ */ F(null), d = /* @__PURE__ */ F(!1), h = /* @__PURE__ */ F(null), g;
  async function v() {
    try {
      m(l, await Qg(), !0);
    } catch {
    }
  }
  Ut(() => {
    const ee = fn(g);
    return v(), ee;
  });
  let w = null;
  ht(() => {
    const ee = s(l)?.tunnel.state === "starting";
    ee && !w && (w = setInterval(() => {
      v();
    }, 1e3)), !ee && w && (clearInterval(w), w = null);
  }), oi(() => {
    w && clearInterval(w);
  });
  const b = /* @__PURE__ */ Y(() => typeof window > "u" ? [] : WP(
    {
      origin: window.location.origin,
      pathname: window.location.pathname || `/boards/${e.slug}`,
      search: window.location.search,
      hash: window.location.hash
    },
    s(l)
  )), k = /* @__PURE__ */ Y(() => s(b)[0]), P = /* @__PURE__ */ Y(() => s(l)?.canManage ? s(b).find((ee) => ee.kind === "internet" && ee !== s(k)) : void 0), x = /* @__PURE__ */ Y(() => s(b).slice(1).filter((ee) => ee !== s(P))), E = /* @__PURE__ */ Y(() => s(l)?.tunnel.state ?? "unavailable"), S = /* @__PURE__ */ Y(() => o() === "connected" ? "Live" : o() === "connecting" ? "Connecting…" : "Offline");
  async function T(ee) {
    await VP(ee) ? (m(c, ee, !0), m(u, null), setTimeout(
      () => {
        s(c) === ee && m(c, null);
      },
      2e3
    )) : m(u, ee, !0);
  }
  const M = (ee) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(HP(ee, { pixelSize: 4, border: 2 }))}`;
  async function B() {
    m(d, !0), m(h, null);
    try {
      m(l, await $g(), !0);
    } catch (ee) {
      m(h, ee instanceof Error ? ee.message : "the internet link did not open", !0);
    } finally {
      m(d, !1);
    }
  }
  async function N() {
    m(d, !0), m(h, null);
    try {
      m(l, await ev(), !0), s(f) && !s(b).some((ee) => ee.url === s(f)) && m(f, null);
    } catch (ee) {
      m(h, ee instanceof Error ? ee.message : "the internet link did not close", !0);
    } finally {
      m(d, !1);
    }
  }
  var D = pI(), W = I(D), se = I(W), X = I(se), ne = y(I(X), 2);
  let G;
  var Z = y(I(ne)), K = y(X, 2), z = y(se, 4);
  {
    var H = (ee) => {
      n(ee, () => s(k), () => !0);
    };
    j(z, (ee) => {
      s(k) && ee(H);
    });
  }
  var J = y(z, 2);
  {
    var re = (ee) => {
      var Q = aI(), ue = I(Q), be = le(ue), Ae = y(ue, 2);
      De(Ae, 17, () => s(x), (Ne) => Ne.url, (Ne, tt) => {
        n(Ne, () => s(tt), () => !1);
      }), V(() => ce(be, `Other links (${s(x).length ?? ""})`)), A(ee, Q);
    };
    j(J, (ee) => {
      s(x).length > 0 && ee(re);
    });
  }
  var ge = y(J, 2);
  {
    var q = (ee) => {
      var Q = dI(), ue = I(Q);
      {
        var be = (Ce) => {
          var qe = lI();
          A(Ce, qe);
        }, Ae = (Ce) => {
          var qe = cI(), Xe = Fe(qe);
          {
            var gt = (dt) => {
              n(dt, () => s(P), () => !1);
            };
            j(Xe, (dt) => {
              s(P) && dt(gt);
            });
          }
          var at = y(Xe, 2), _t = y(I(at));
          V(() => _t.disabled = s(d)), O("click", _t, N), A(Ce, qe);
        }, Ne = (Ce) => {
          var qe = uI(), Xe = Fe(qe), gt = le(Xe, !0), at = y(Xe, 2), _t = y(at, 2);
          {
            var dt = (wt) => {
              var pe = qp(), we = le(pe);
              V(() => ce(we, `It did not open: ${s(l).tunnel.message ?? ""}.`)), A(wt, pe);
            };
            j(_t, (wt) => {
              s(E) === "failed" && s(l)?.tunnel.message && wt(dt);
            });
          }
          V(
            (wt) => {
              ce(gt, wt), at.disabled = s(d);
            },
            [() => JP(s(b))]
          ), O("click", at, B), A(Ce, qe);
        };
        j(ue, (Ce) => {
          s(E) === "starting" ? Ce(be) : s(E) === "on" ? Ce(Ae, 1) : Ce(Ne, -1);
        });
      }
      var tt = y(ue, 2);
      {
        var ze = (Ce) => {
          var qe = qp(), Xe = le(qe, !0);
          V(() => ce(Xe, s(h))), A(Ce, qe);
        };
        j(tt, (Ce) => {
          s(h) && Ce(ze);
        });
      }
      A(ee, Q);
    };
    j(ge, (ee) => {
      s(l)?.canManage && s(E) !== "unavailable" && ee(q);
    });
  }
  var ae = y(ge, 4), ke = I(ae), Ie = y(I(ke), 2), Me = le(Ie), Be = y(ke, 2), _e = I(Be);
  {
    var et = (ee) => {
      rI(ee, {
        get profile() {
          return i();
        },
        get named() {
          return a();
        },
        get onProfile() {
          return e.onProfile;
        }
      });
    }, me = (ee) => {
      var Q = fI(), ue = I(Q);
      it(ue, "", {}, { background: "var(--accent)" }), A(ee, Q);
    };
    j(_e, (ee) => {
      i() ? ee(et) : ee(me, -1);
    });
  }
  var Te = y(_e, 2);
  De(Te, 17, r, (ee) => ee.clientId, (ee, Q) => {
    var ue = hI(), be = I(ue);
    let Ae;
    var Ne = le(be, !0), tt = y(be, 2), ze = le(tt, !0);
    V(
      (Ce) => {
        Ae = it(be, "", Ae, { background: s(Q).color }), ce(Ne, Ce), ce(ze, s(Q).name);
      },
      [() => s(Q).name.slice(0, 2).toUpperCase()]
    ), A(ee, ue);
  }), Ze(W, (ee) => g = ee, () => g), V(() => {
    G = xe(ne, 1, "live-pill svelte-1yy77wg", null, G, {
      "live-pill--offline": o() !== "connected",
      "live-pill--connecting": o() === "connecting"
    }), ce(Z, ` ${s(S) ?? ""}`), ce(Me, `${r().length + 1} online`);
  }), O("click", K, function(...ee) {
    e.onClose?.apply(this, ee);
  }), A(t, D), Ge();
}
$e(["click"]);
$e(["click"]);
var vI = /* @__PURE__ */ L('<span class="or svelte-bx7zyl"></span>'), mI = /* @__PURE__ */ L('<span class="plus svelte-bx7zyl">+</span>'), _I = /* @__PURE__ */ L('<!><kbd class="svelte-bx7zyl"> </kbd>', 1), yI = /* @__PURE__ */ L('<!><span class="chord svelte-bx7zyl"></span>', 1), bI = /* @__PURE__ */ L('<li class="svelte-bx7zyl"><span class="desc svelte-bx7zyl"> </span>  <kbd class="keys svelte-bx7zyl"></kbd></li>'), wI = /* @__PURE__ */ L('<section class="shortcut-section svelte-bx7zyl"><h4 class="svelte-bx7zyl"> </h4> <ul class="svelte-bx7zyl"></ul></section>'), kI = /* @__PURE__ */ L('<p class="none svelte-bx7zyl" role="status"> </p>'), SI = /* @__PURE__ */ L('<div class="modal-backdrop svelte-bx7zyl" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title"><div class="modal-card svelte-bx7zyl" tabindex="-1"><div class="modal-header svelte-bx7zyl"><h3 id="shortcuts-title" class="svelte-bx7zyl">Keyboard Shortcuts</h3> <input class="filter svelte-bx7zyl" type="search" placeholder="Filter" aria-label="Filter shortcuts" autocomplete="off" spellcheck="false"/> <button type="button" class="close-btn svelte-bx7zyl" aria-label="Close dialog"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3 3 L13 13 M13 3 L3 13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"></path></svg></button></div> <div class="shortcuts-grid svelte-bx7zyl"></div></div></div>');
function xI(t, e) {
  Ve(e, !0);
  let n, r = /* @__PURE__ */ F("");
  const o = _x(), i = /* @__PURE__ */ Y(() => o.map((h) => ({
    section: h.section,
    entries: h.entries.filter((g) => wx(g, s(r)))
  })).filter((h) => h.entries.length > 0));
  Ut(() => fn(n));
  var a = SI(), l = I(a), c = I(l), u = y(I(c), 2), f = y(u, 2), d = y(c, 2);
  De(
    d,
    21,
    () => s(i),
    (h) => h.section,
    (h, g) => {
      var v = wI(), w = I(v), b = le(w, !0), k = y(w, 2);
      De(k, 21, () => s(g).entries, (P) => P.id, (P, x) => {
        var E = bI(), S = I(E), T = le(S, !0), M = y(S, 2);
        De(M, 21, () => bx(s(x).id), Lo, (B, N, D) => {
          var W = yI(), se = Fe(W);
          {
            var X = (G) => {
              var Z = vI();
              Z.textContent = " or ", A(G, Z);
            };
            j(se, (G) => {
              D > 0 && G(X);
            });
          }
          var ne = y(se);
          De(ne, 21, () => s(N), Lo, (G, Z, K) => {
            var z = _I(), H = Fe(z);
            {
              var J = (q) => {
                var ae = mI();
                A(q, ae);
              };
              j(H, (q) => {
                K > 0 && !ii && q(J);
              });
            }
            var re = y(H), ge = le(re, !0);
            V(() => ce(ge, s(Z))), A(G, z);
          }), A(B, W);
        }), V(() => ce(T, s(x).label)), A(P, E);
      }), V(() => {
        R(v, "aria-label", s(g).section), ce(b, s(g).section);
      }), A(h, v);
    },
    (h) => {
      var g = kI(), v = le(g);
      V(() => ce(v, `No shortcut matches “${s(r) ?? ""}”.`)), A(h, g);
    }
  ), Ze(l, (h) => n = h, () => n), vo(u, () => s(r), (h) => m(r, h)), O("click", f, function(...h) {
    e.onClose?.apply(this, h);
  }), A(t, a), Ge();
}
$e(["click"]);
var EI = /* @__PURE__ */ L('<div class="palette-group-label svelte-j8xpog"> </div>'), TI = /* @__PURE__ */ L('<kbd class="palette-item__shortcut svelte-j8xpog"> </kbd>'), CI = /* @__PURE__ */ L('<button type="button" role="option"><span class="palette-item__label svelte-j8xpog"> </span> <!></button>'), AI = /* @__PURE__ */ L('<div class="palette-group"><!> <!></div>'), PI = /* @__PURE__ */ L('<div class="palette-empty svelte-j8xpog">No matching commands</div>'), II = /* @__PURE__ */ L('<div class="modal-backdrop svelte-j8xpog" role="dialog" aria-modal="true" aria-label="Command palette"><div class="palette-card svelte-j8xpog"><input type="text" role="combobox" aria-label="Command palette" aria-expanded="true" aria-controls="palette-listbox" aria-autocomplete="list" placeholder="Type a command…" class="palette-input svelte-j8xpog"/> <div id="palette-listbox" role="listbox" class="palette-list svelte-j8xpog" aria-label="Commands"><!> <!></div></div></div>');
function MI(t, e) {
  Ve(e, !0);
  let n = he(e, "recentId", 3, null), r = /* @__PURE__ */ F(""), o = /* @__PURE__ */ F(0), i = /* @__PURE__ */ F(void 0), a = /* @__PURE__ */ F(void 0), l = null;
  const c = /* @__PURE__ */ Y(() => $x(e.commands, s(r), n())), u = /* @__PURE__ */ Y(() => s(c).flatMap((E) => E.commands)), f = /* @__PURE__ */ Y(() => s(u)[s(o)]);
  Ut(() => {
    l = fn(s(i));
  }), oi(() => {
    const E = Wr(s(a)).activeElement;
    (E === null || E === document.body || s(a)?.contains(E)) && l?.();
  });
  function d() {
    const E = s(u)[s(o)];
    E && (E.run(), e.onRun?.(E.id), e.onClose());
  }
  function h(E) {
    E.key === "ArrowDown" ? (E.preventDefault(), m(o, s(u).length === 0 ? 0 : (s(o) + 1) % s(u).length, !0)) : E.key === "ArrowUp" ? (E.preventDefault(), m(
      o,
      s(u).length === 0 ? 0 : (s(o) - 1 + s(u).length) % s(u).length,
      !0
    )) : E.key === "Enter" ? (E.preventDefault(), d()) : E.key === "Escape" && (E.preventDefault(), e.onClose());
  }
  var g = II(), v = I(g), w = I(v);
  Ze(w, (E) => m(i, E), () => s(i));
  var b = y(w, 2), k = I(b);
  De(k, 17, () => s(c), (E) => E.category, (E, S) => {
    var T = AI(), M = I(T);
    {
      var B = (D) => {
        var W = EI(), se = le(W, !0);
        V(() => ce(se, s(S).category)), A(D, W);
      };
      j(M, (D) => {
        s(S).category !== "Results" && D(B);
      });
    }
    var N = y(M, 2);
    De(N, 17, () => s(S).commands, (D) => D.id, (D, W) => {
      const se = /* @__PURE__ */ Y(() => s(u).indexOf(s(W)));
      var X = CI();
      let ne;
      var G = I(X), Z = le(G, !0), K = y(G, 2);
      {
        var z = (H) => {
          var J = TI(), re = le(J, !0);
          V(() => ce(re, s(W).shortcut)), A(H, J);
        };
        j(K, (H) => {
          s(W).shortcut && H(z);
        });
      }
      V(() => {
        R(X, "id", `palette-option-${s(W).id}`), R(X, "aria-selected", s(se) === s(o)), ne = xe(X, 1, "palette-item svelte-j8xpog", null, ne, { active: s(se) === s(o) }), ce(Z, s(W).label);
      }), Je("mouseenter", X, () => m(o, s(se), !0)), O("click", X, () => {
        m(o, s(se), !0), d();
      }), A(D, X);
    }), A(E, T);
  });
  var P = y(k, 2);
  {
    var x = (E) => {
      var S = PI();
      A(E, S);
    };
    j(P, (E) => {
      s(u).length === 0 && E(x);
    });
  }
  Ze(g, (E) => m(a, E), () => s(a)), V(() => R(w, "aria-activedescendant", s(f) ? `palette-option-${s(f).id}` : void 0)), O("input", w, () => m(o, 0)), O("keydown", w, h), vo(w, () => s(r), (E) => m(r, E)), A(t, g), Ge();
}
$e(["input", "keydown", "click"]);
var OI = /* @__PURE__ */ L('<button type="button"> </button>'), zI = /* @__PURE__ */ L('<div class="extremity svelte-unjnvy"><div class="cap svelte-unjnvy"> </div> <div class="kinds svelte-unjnvy"></div></div>');
function Yp(t, e) {
  Ve(e, !0);
  var n = zI(), r = I(n), o = le(r, !0), i = y(r, 2);
  De(i, 20, () => qu, (a) => a, (a, l) => {
    var c = OI();
    let u;
    var f = le(c, !0);
    V(() => {
      R(c, "aria-label", `${e.title}: ${Vo[l]}`), R(c, "aria-pressed", e.active === l), R(c, "title", Vo[l]), u = xe(c, 1, "svelte-unjnvy", null, u, { on: e.active === l }), ce(f, Yu[l]);
    }), O("click", c, () => e.onSelect(l)), A(a, c);
  }), V(() => ce(o, e.title)), A(t, n), Ge();
}
$e(["click"]);
var LI = /* @__PURE__ */ L('<!> <!> <div class="rule svelte-29u958" aria-hidden="true"></div>', 1), RI = /* @__PURE__ */ L('<button type="button" role="menuitem" class="svelte-29u958"><span>Edit link…</span></button> <div class="rule svelte-29u958" aria-hidden="true"></div>', 1), FI = /* @__PURE__ */ L('<button type="button" role="menuitem" class="svelte-29u958"><span> </span></button> <div class="rule svelte-29u958" aria-hidden="true"></div>', 1), DI = /* @__PURE__ */ L('<button type="button" role="menuitem" class="svelte-29u958"><span>Group</span><span class="hint svelte-29u958"> </span></button>'), NI = /* @__PURE__ */ L('<button type="button" role="menuitem" class="svelte-29u958"><span>Enable text auto-resizing</span></button>'), BI = /* @__PURE__ */ L('<button type="button" role="menuitem" class="svelte-29u958"><span>Unbind text</span></button>'), jI = /* @__PURE__ */ L('<button type="button" role="menuitem" class="svelte-29u958"><span>Bind text to the container</span></button>'), UI = /* @__PURE__ */ L('<button type="button" role="menuitem" class="svelte-29u958"><span>Wrap text in a container</span></button>'), HI = /* @__PURE__ */ L('<button type="button" role="menuitem" class="svelte-29u958"><span>Ungroup</span><span class="hint svelte-29u958"> </span></button>'), WI = /* @__PURE__ */ L('<button type="button" role="menuitem" class="svelte-29u958"><span>Duplicate</span><span class="hint svelte-29u958"> </span></button> <button type="button" role="menuitem" class="svelte-29u958"><span>Copy</span><span class="hint svelte-29u958"> </span></button> <div class="rule svelte-29u958" aria-hidden="true"></div> <button type="button" role="menuitem" class="svelte-29u958"><span>Copy to clipboard as PNG</span><span class="hint svelte-29u958"> </span></button> <button type="button" role="menuitem" class="svelte-29u958"><span>Copy to clipboard as SVG</span></button> <div class="rule svelte-29u958" aria-hidden="true"></div> <button type="button" role="menuitem" class="svelte-29u958"><span>Copy styles</span><span class="hint svelte-29u958"> </span></button> <button type="button" role="menuitem" class="svelte-29u958"><span>Paste styles</span><span class="hint svelte-29u958"> </span></button> <div class="rule svelte-29u958" aria-hidden="true"></div> <button type="button" role="menuitem" class="svelte-29u958"><span>Bring to front</span><span class="hint svelte-29u958"> </span></button> <button type="button" role="menuitem" class="svelte-29u958"><span>Bring forward</span><span class="hint svelte-29u958"> </span></button> <button type="button" role="menuitem" class="svelte-29u958"><span>Send backward</span><span class="hint svelte-29u958"> </span></button> <button type="button" role="menuitem" class="svelte-29u958"><span>Send to back</span><span class="hint svelte-29u958"> </span></button> <div class="rule svelte-29u958" aria-hidden="true"></div> <button type="button" role="menuitem" class="svelte-29u958"><span>Flip horizontal</span><span class="hint svelte-29u958">⇧H</span></button> <button type="button" role="menuitem" class="svelte-29u958"><span>Flip vertical</span><span class="hint svelte-29u958">⇧V</span></button> <!> <!> <!> <!> <!> <!> <button type="button" role="menuitem" class="svelte-29u958"><span> </span> <span class="hint svelte-29u958"> </span></button> <div class="rule svelte-29u958" aria-hidden="true"></div> <button type="button" class="danger svelte-29u958" role="menuitem"><span>Delete</span><span class="hint svelte-29u958">⌫</span></button>', 1), ZI = /* @__PURE__ */ L('<button type="button" role="menuitem" class="svelte-29u958"><span>Unlock all</span></button>'), KI = /* @__PURE__ */ L('<button type="button" role="menuitem" class="svelte-29u958"><span>Paste</span><span class="hint svelte-29u958"> </span></button> <button type="button" role="menuitem" class="svelte-29u958"><span>Copy to clipboard as PNG</span><span class="hint svelte-29u958"> </span></button> <button type="button" role="menuitem" class="svelte-29u958"><span>Copy to clipboard as SVG</span></button> <button type="button" role="menuitem" class="svelte-29u958"><span>Select all</span><span class="hint svelte-29u958"> </span></button> <!> <button type="button" role="menuitem" class="svelte-29u958"><span>Zoom to fit</span><span class="hint svelte-29u958">⇧1</span></button>', 1), JI = /* @__PURE__ */ L('<button type="button" class="away svelte-29u958" aria-label="Close menu"></button> <div class="draw-panel menu svelte-29u958" role="menu" tabindex="-1" aria-label="Canvas menu"><!> <!> <!> <!></div>', 1);
function VI(t, e) {
  Ve(e, !0);
  let n = he(e, "unlockAll", 3, !1), r, o = /* @__PURE__ */ F(rt({ left: 0, top: 0 }));
  const i = /* @__PURE__ */ Y(() => Rm(e.element));
  Ut(() => fn(r)), ht(() => {
    e.x, e.y, Hr().then(() => {
      const x = r, E = x?.offsetParent;
      !x || !E || m(o, ax(e.x, e.y, { width: x.offsetWidth, height: x.offsetHeight }, { width: E.clientWidth, height: E.clientHeight }), !0);
    });
  });
  var a = JI(), l = Fe(a), c = y(l, 2);
  let u;
  var f = I(c);
  {
    var d = (x) => {
      var E = LI(), S = Fe(E);
      Yp(S, {
        title: "Start",
        get active() {
          return e.element.linear.start;
        },
        onSelect: (M) => e.onPickArrowhead({ start: M })
      });
      var T = y(S, 2);
      Yp(T, {
        title: "End",
        get active() {
          return e.element.linear.end;
        },
        onSelect: (M) => e.onPickArrowhead({ end: M })
      }), A(x, E);
    };
    j(f, (x) => {
      e.element?.linear && x(d);
    });
  }
  var h = y(f, 2);
  {
    var g = (x) => {
      const E = /* @__PURE__ */ Y(() => e.element.embedId);
      var S = RI(), T = Fe(S);
      O("click", T, () => e.onEditLink(s(E))), A(x, S);
    };
    j(h, (x) => {
      e.element?.embedId && x(g);
    });
  }
  var v = y(h, 2);
  {
    var w = (x) => {
      var E = FI(), S = Fe(E), T = I(S), M = le(T, !0);
      V(() => ce(M, s(i).label)), O("click", S, () => e.onVectorize(s(i).elementId)), A(x, E);
    };
    j(v, (x) => {
      s(i) && x(w);
    });
  }
  var b = y(v, 2);
  {
    var k = (x) => {
      var E = WI(), S = Fe(E), T = y(I(S)), M = le(T, !0), B = y(S, 2), N = y(I(B)), D = le(N, !0), W = y(B, 4), se = y(I(W)), X = le(se, !0), ne = y(W, 2), G = y(ne, 4), Z = y(I(G)), K = le(Z, !0), z = y(G, 2), H = y(I(z)), J = le(H, !0), re = y(z, 4), ge = y(I(re)), q = le(ge, !0), ae = y(re, 2), ke = y(I(ae)), Ie = le(ke, !0), Me = y(ae, 2), Be = y(I(Me)), _e = le(Be, !0), et = y(Me, 2), me = y(I(et)), Te = le(me, !0), ee = y(et, 4), Q = y(ee, 2), ue = y(Q, 2);
      {
        var be = (ve) => {
          var Ke = DI(), ft = y(I(Ke)), Ht = le(ft, !0);
          V((kt) => ce(Ht, kt), [() => qt("CtrlOrCmd+G")]), O("click", Ke, () => e.onRun((kt) => kt.groupSelection())), A(ve, Ke);
        };
        j(ue, (ve) => {
          e.element.multi && !e.element.grouped && ve(be);
        });
      }
      var Ae = y(ue, 2);
      {
        var Ne = (ve) => {
          var Ke = NI();
          O("click", Ke, () => e.onRun((ft) => ft.setTextAutoResize(!0))), A(ve, Ke);
        };
        j(Ae, (ve) => {
          e.element.text.autoResize && ve(Ne);
        });
      }
      var tt = y(Ae, 2);
      {
        var ze = (ve) => {
          var Ke = BI();
          O("click", Ke, () => e.onRun((ft) => ft.unbindText())), A(ve, Ke);
        };
        j(tt, (ve) => {
          e.element.text.unbind && ve(ze);
        });
      }
      var Ce = y(tt, 2);
      {
        var qe = (ve) => {
          var Ke = jI();
          O("click", Ke, () => e.onRun((ft) => ft.bindText())), A(ve, Ke);
        };
        j(Ce, (ve) => {
          e.element.text.bind && ve(qe);
        });
      }
      var Xe = y(Ce, 2);
      {
        var gt = (ve) => {
          var Ke = UI();
          O("click", Ke, () => e.onRun((ft) => ft.wrapTextInContainer())), A(ve, Ke);
        };
        j(Xe, (ve) => {
          e.element.text.wrap && ve(gt);
        });
      }
      var at = y(Xe, 2);
      {
        var _t = (ve) => {
          var Ke = HI(), ft = y(I(Ke)), Ht = le(ft, !0);
          V((kt) => ce(Ht, kt), [() => qt("CtrlOrCmd+Shift+G")]), O("click", Ke, () => e.onRun((kt) => kt.ungroupSelection())), A(ve, Ke);
        };
        j(at, (ve) => {
          e.element.grouped && ve(_t);
        });
      }
      var dt = y(at, 2), wt = I(dt), pe = le(wt, !0), we = y(wt, 2), ut = le(we, !0), Ct = y(dt, 4);
      V(
        (ve, Ke, ft, Ht, kt, _n, Xt, At, an, xn) => {
          ce(M, ve), ce(D, Ke), ce(X, ft), ce(K, Ht), ce(J, kt), ce(q, _n), ce(Ie, Xt), ce(_e, At), ce(Te, an), ce(pe, e.element.locked ? "Unlock" : "Lock"), ce(ut, xn);
        },
        [
          () => qt("CtrlOrCmd+D"),
          () => qt("CtrlOrCmd+C"),
          () => qt("Alt+Shift+C"),
          () => qt("CtrlOrCmd+Alt+C"),
          () => qt("CtrlOrCmd+Alt+V"),
          () => On("front"),
          () => On("forward"),
          () => On("backward"),
          () => On("back"),
          () => qt("CtrlOrCmd+Shift+L")
        ]
      ), O("click", S, () => e.onRun((ve) => ve.duplicateSelection())), O("click", B, () => e.onRun((ve) => ve.copySelection())), O("click", W, () => e.onCopyToClipboard("png")), O("click", ne, () => e.onCopyToClipboard("svg")), O("click", G, function(...ve) {
        e.onCopyStyles?.apply(this, ve);
      }), O("click", z, () => e.onRun((ve) => ve.pasteStyles())), O("click", re, () => e.onRun((ve) => ve.reorderSelection("front"))), O("click", ae, () => e.onRun((ve) => ve.reorderSelection("forward"))), O("click", Me, () => e.onRun((ve) => ve.reorderSelection("backward"))), O("click", et, () => e.onRun((ve) => ve.reorderSelection("back"))), O("click", ee, () => e.onRun((ve) => ve.flipSelection("horizontal"))), O("click", Q, () => e.onRun((ve) => ve.flipSelection("vertical"))), O("click", dt, () => e.onRun((ve) => ve.toggleLockSelection())), O("click", Ct, () => e.onRun((ve) => ve.deleteSelection())), A(x, E);
    }, P = (x) => {
      var E = KI(), S = Fe(E), T = y(I(S)), M = le(T, !0), B = y(S, 2), N = y(I(B)), D = le(N, !0), W = y(B, 2), se = y(W, 2), X = y(I(se)), ne = le(X, !0), G = y(se, 2);
      {
        var Z = (z) => {
          var H = ZI();
          O("click", H, () => e.onRun((J) => J.unlockAll())), A(z, H);
        };
        j(G, (z) => {
          n() && z(Z);
        });
      }
      var K = y(G, 2);
      V(
        (z, H, J) => {
          ce(M, z), ce(D, H), ce(ne, J);
        },
        [
          () => qt("CtrlOrCmd+V"),
          () => qt("Alt+Shift+C"),
          () => qt("CtrlOrCmd+A")
        ]
      ), O("click", S, () => e.onRun((z, H) => z.pasteJson(null, H))), O("click", B, () => e.onCopyToClipboard("png")), O("click", W, () => e.onCopyToClipboard("svg")), O("click", se, () => e.onRun((z) => z.selectAll())), O("click", K, function(...z) {
        e.onFit?.apply(this, z);
      }), A(x, E);
    };
    j(b, (x) => {
      e.element ? x(k) : x(P, -1);
    });
  }
  Ze(c, (x) => r = x, () => r), V(() => u = it(c, "", u, { left: `${s(o).left}px`, top: `${s(o).top}px` })), O("click", l, function(...x) {
    e.onClose?.apply(this, x);
  }), O("contextmenu", l, (x) => {
    x.preventDefault(), e.onClose();
  }), O("keydown", c, (x) => {
    x.key === "Escape" && e.onClose();
  }), A(t, a), Ge();
}
$e(["click", "contextmenu", "keydown"]);
function GI(t) {
  const e = new TextEncoder().encode(t);
  let n = "";
  for (let r = 0; r < e.length; r += 32768)
    n += String.fromCharCode(...e.subarray(r, r + 32768));
  return `data:image/svg+xml;base64,${btoa(n)}`;
}
class va extends Error {
  constructor() {
    super("the trace was cancelled"), this.name = "TraceCancelled";
  }
}
class bd {
  constructor(e) {
    this.waiting = /* @__PURE__ */ new Map(), this.nextId = 0, this.busy = !1, this.queued = null, this.terminated = !1, this.worker = new Worker(new URL(
      /* @vite-ignore */
      "" + new URL("assets/vectorize.worker-BSHWHmg5.js", import.meta.url).href,
      import.meta.url
    ), {
      type: "module"
    }), this.worker.onmessage = (n) => {
      const r = n.data;
      if (r.type === "progress") {
        e(r.progress);
        return;
      }
      const o = this.waiting.get(r.id);
      o && (this.waiting.delete(r.id), r.type === "done" ? o.resolve(r.value) : o.reject(new Error(r.message)));
    }, this.worker.onerror = (n) => {
      n.preventDefault(), this.fail(new Error(n.message || "the tracer failed to load"));
    };
  }
  /**
   * A worker holding `bitmap`'s pixels. The bitmap is copied, not transferred, so the
   * caller can open another worker over it after a cancel.
   */
  static async open(e, n) {
    const r = new bd(n);
    return await r.request({ type: "open", bitmap: e }), r;
  }
  /** Traces with `config`; `null` when a newer render replaced this one first. */
  render(e) {
    return this.busy ? (this.queued?.resolve(null), new Promise((n, r) => {
      this.queued = { config: e, resolve: n, reject: r };
    })) : this.run(e);
  }
  /** The last trace's rings, as `DrawEngine.vectorizeImage` takes them. */
  async rings() {
    const e = await this.request({ type: "rings" });
    if (!e) throw new Error("nothing has been traced yet");
    return e;
  }
  /** Stops whatever is running, for good. Every pending request rejects. */
  terminate() {
    this.terminated || (this.terminated = !0, this.worker.terminate(), this.fail(new va()));
  }
  async run(e) {
    this.busy = !0;
    try {
      return await this.request({ type: "render", config: e });
    } finally {
      this.busy = !1;
      const n = this.queued;
      this.queued = null, n && this.run(n.config).then(n.resolve, n.reject);
    }
  }
  request(e) {
    if (this.terminated) return Promise.reject(new va());
    const n = ++this.nextId;
    return new Promise((r, o) => {
      this.waiting.set(n, { resolve: r, reject: o }), this.worker.postMessage({ ...e, id: n });
    });
  }
  fail(e) {
    for (const n of this.waiting.values()) n.reject(e);
    this.waiting.clear(), this.queued?.reject(e), this.queued = null;
  }
}
const qI = 1024, ma = 5e3, YI = 32, XI = {
  maxElements: Uo,
  maxPointsPerElement: $s,
  maxTraceShapes: ma,
  maxDataUrlLength: Ho,
  maxGroupDepth: YI
}, K1 = {
  colours: { min: 1, max: 16 },
  detail: { min: 1, max: 16 },
  smoothness: { min: 0, max: 12 }
}, tu = [
  // vtracer's Poster is 16 apart and 8 bits; 32 apart halves the shapes on a photo.
  {
    preset: "poster",
    label: "Poster",
    dials: { colours: 13, detail: 13, smoothness: 4 },
    colorPrecision: 6
  },
  {
    preset: "photo",
    label: "Photo",
    dials: { colours: 11, detail: 7, smoothness: 12 },
    colorPrecision: 6
  },
  { preset: "bw", label: "Line art", dials: { colours: 13, detail: 13, smoothness: 4 } }
];
function nu(t) {
  return tu.find((e) => e.preset === t) ?? tu[0];
}
function QI(t) {
  return 8 * (17 - wd("colours", t));
}
function $I(t) {
  return 17 - wd("detail", t);
}
function eM(t) {
  return 15 * wd("smoothness", t);
}
function wd(t, e) {
  const { min: n, max: r } = K1[t];
  return Math.min(r, Math.max(n, Math.round(e)));
}
function J1(t, e) {
  return !(t === "bw" && e === "colours");
}
function tM(t, e) {
  const n = nu(t);
  return {
    preset: t,
    ...n.colorPrecision === void 0 ? {} : { colorPrecision: n.colorPrecision },
    ...J1(t, "colours") ? { layerDifference: QI(e.colours) } : {},
    filterSpeckle: $I(e.detail),
    cornerThreshold: eM(e.smoothness)
  };
}
function ru(t) {
  return 26 + 4 * Math.ceil(t / 3);
}
function Xp(t) {
  return t === "poster" ? "Try the Photo preset, or fewer colours." : t === "photo" ? "Try fewer colours or less detail." : "Try less detail.";
}
function nM(t, e, n) {
  return t.shapes === 0 ? "Nothing was traced. Try more detail." : e === "shapes" && t.shapes > ma ? `${lo(t.shapes)} shapes is too many to edit — at most ${lo(ma)} at once. ${Xp(n)}` : e === "picture" && ru(t.svgBytes) > Ho ? `The picture would be ${_a(ru(t.svgBytes))} — at most ${_a(Ho)}. ${Xp(n)}` : null;
}
function rM(t) {
  switch (t) {
    case "not-an-image":
      return "The image is no longer on the board.";
    case "locked":
      return "The image is locked. Unlock it to vectorize it.";
    case "held":
      return "Someone else has the image selected.";
    case "empty":
      return "Nothing was traced. Try more detail.";
    case "malformed":
      return "The trace could not be read. Try again.";
    case "too-many-shapes":
      return `Too many shapes to edit — at most ${lo(ma)} at once.`;
    case "board-full":
      return `The board would hold more than ${lo(Uo)} elements. Insert it as one picture instead.`;
    case "not-a-picture":
      return "The picture could not be made. Try again.";
    case "too-large":
      return `The picture is over ${_a(Ho)}. Try fewer colours.`;
  }
}
function oM(t, e) {
  return e === "picture" ? `One picture · ${_a(ru(t.svgBytes))} · ${lo(t.regions)} regions` : `${lo(t.shapes)} shapes · ${lo(t.points)} points`;
}
const iM = {
  // Measured: finding the colours is 80–95% of a trace; see `TRACE_MAX_SIDE`.
  segment: { label: "Finding colours", from: 0, to: 0.8 },
  compose: { label: "Tracing outlines", from: 0.8, to: 0.9 },
  optimize: { label: "Smoothing curves", from: 0.9, to: 1 }
};
function sM(t) {
  const e = iM[t.phase], n = Math.min(1, Math.max(0, t.fraction));
  return { label: e.label, value: e.from + (e.to - e.from) * n };
}
function lo(t) {
  return t.toLocaleString("en-US");
}
function _a(t) {
  return `${(t / (1024 * 1024)).toFixed(1)} MB`;
}
var aM = /* @__PURE__ */ L('<img alt="Preview of the trace" class="svelte-hbajpj"/>'), lM = /* @__PURE__ */ L('<button type="button" class="small svelte-hbajpj">Cancel trace</button>'), cM = /* @__PURE__ */ L('<div class="working svelte-hbajpj"><progress max="1" aria-label="Tracing progress" class="svelte-hbajpj"></progress> <!></div>'), uM = /* @__PURE__ */ L('<div class="working svelte-hbajpj"><button type="button" class="small svelte-hbajpj">Trace again</button></div>'), dM = /* @__PURE__ */ L('<p class="warning svelte-hbajpj" role="alert"> </p>'), fM = /* @__PURE__ */ L('<p class="error svelte-hbajpj" role="alert"> </p>'), hM = /* @__PURE__ */ L('<label><span class="name"> </span> <span class="end svelte-hbajpj" aria-hidden="true"> </span> <input type="range" step="1" class="svelte-hbajpj"/> <span class="end svelte-hbajpj" aria-hidden="true"> </span></label>'), pM = /* @__PURE__ */ L('<div class="modal-backdrop svelte-hbajpj" role="dialog" aria-modal="true" aria-labelledby="vectorize-title"><div class="modal-card svelte-hbajpj" tabindex="-1"><div class="modal-header svelte-hbajpj"><h3 id="vectorize-title" class="svelte-hbajpj">Vectorize image</h3> <button type="button" class="close-btn svelte-hbajpj" aria-label="Close dialog">✕</button></div> <div class="preview svelte-hbajpj"><!> <!></div> <p class="stats svelte-hbajpj" role="status" aria-live="polite"> </p> <!> <!> <div class="controls svelte-hbajpj"><!> <!> <fieldset class="svelte-hbajpj"><legend class="svelte-hbajpj">Insert as</legend> <label class="svelte-hbajpj"><input type="radio" name="vectorize-as"/> Editable shapes</label> <label class="svelte-hbajpj"><input type="radio" name="vectorize-as"/> One vector picture</label></fieldset> <label class="check svelte-hbajpj"><input type="checkbox"/> Keep the original image</label></div> <div class="actions svelte-hbajpj"><button type="button" class="btn-cancel svelte-hbajpj">Cancel</button> <button type="button" class="btn-primary svelte-hbajpj"> </button></div></div></div>');
function gM(t, e) {
  Ve(e, !0);
  const n = [], r = 300, o = [
    {
      dial: "colours",
      label: "Colours",
      less: "Fewer",
      more: "More"
    },
    { dial: "detail", label: "Detail", less: "Less", more: "More" },
    {
      dial: "smoothness",
      label: "Smoothness",
      less: "Sharp",
      more: "Smooth"
    }
  ];
  let i = /* @__PURE__ */ F("photo"), a = /* @__PURE__ */ F(rt({ ...nu("photo").dials })), l = /* @__PURE__ */ F("shapes"), c = /* @__PURE__ */ F(!1), u = /* @__PURE__ */ F("loading"), f = /* @__PURE__ */ F(rt({ label: "Reading the picture", value: 0 })), d = /* @__PURE__ */ F(null), h = /* @__PURE__ */ F(null), g = /* @__PURE__ */ F(null), v = /* @__PURE__ */ F(!1);
  const w = /* @__PURE__ */ Y(() => s(d) ? nM(s(d).stats, s(l), s(i)) : null), b = /* @__PURE__ */ Y(() => s(u) === "ready" && s(d) !== null && s(w) === null && !s(v) && e.engine !== null);
  let k, P = null, x = null, E = null, S, T = 0, M = !1;
  Ut(() => {
    const pe = fn(k);
    return B(), () => {
      pe(), M = !0, clearTimeout(S), x?.terminate(), E?.then((we) => we.terminate()).catch(() => {
      }), P?.close(), s(h) && URL.revokeObjectURL(s(h));
    };
  });
  async function B() {
    try {
      P = await N();
    } catch {
      m(u, "failed"), m(g, "The picture could not be read. It may not have finished arriving yet.");
      return;
    }
    M || await W();
  }
  async function N() {
    const pe = e.engine?.getSelectedElements().find((ve) => ve.id === e.imageId), we = pe?.dataUrl;
    if (!pe || !we) throw new Error("no picture");
    const ut = new Image();
    ut.src = we, await ut.decode();
    const Ct = i1(ut.naturalWidth || Math.abs(pe.width), ut.naturalHeight || Math.abs(pe.height), qI);
    return createImageBitmap(ut, {
      resizeWidth: Math.max(1, Math.round(Ct.width)),
      resizeHeight: Math.max(1, Math.round(Ct.height)),
      resizeQuality: "high"
    });
  }
  async function D() {
    if (x) return x;
    if (!P) throw new Error("no picture");
    E ??= bd.open(P, (we) => {
      s(u) === "tracing" && m(f, sM(we), !0);
    });
    const pe = E;
    try {
      const we = await pe;
      if (E !== pe)
        throw we.terminate(), new va();
      return x = we, we;
    } catch (we) {
      throw E === pe && (E = null), we;
    }
  }
  async function W() {
    const pe = ++T;
    m(u, "tracing"), m(f, { label: "Starting", value: 0 }, !0), m(g, null);
    try {
      const we = await (await D()).render(tM(s(i), s(a)));
      if (we === null || pe !== T || M) return;
      m(d, we, !0), s(h) && URL.revokeObjectURL(s(h)), m(h, URL.createObjectURL(new Blob([we.svg], { type: "image/svg+xml" })), !0), m(u, "ready");
    } catch (we) {
      if (we instanceof va || pe !== T || M) return;
      m(u, "failed"), m(g, `Tracing failed: ${we instanceof Error ? we.message : String(we)}`);
    }
  }
  function se() {
    return P ? W() : B();
  }
  function X(pe) {
    clearTimeout(S), S = setTimeout(() => {
      W();
    }, pe);
  }
  function ne(pe) {
    m(i, pe, !0), m(a, { ...nu(pe).dials }, !0), X(0);
  }
  function G(pe, we) {
    m(a, { ...s(a), [pe]: we }, !0), X(r);
  }
  function Z() {
    T += 1, clearTimeout(S), x?.terminate(), x = null, E = null, m(u, "cancelled");
  }
  async function K() {
    if (!(!s(b) || !e.engine || !s(d) || !x)) {
      m(v, !0), m(g, null);
      try {
        const pe = { keepOriginal: s(c), limits: XI }, we = s(l) === "shapes" ? e.engine.vectorizeImage(e.imageId, { as: "shapes", rings: await x.rings() }, pe) : e.engine.vectorizeImage(e.imageId, { as: "picture", dataUrl: GI(s(d).svg) }, pe);
        "refused" in we ? m(g, rM(we.refused), !0) : e.onClose();
      } catch (pe) {
        m(g, `Inserting failed: ${pe instanceof Error ? pe.message : String(pe)}`);
      } finally {
        m(v, !1);
      }
    }
  }
  const z = /* @__PURE__ */ Y(() => s(u) === "loading" ? "Reading the picture…" : s(u) === "tracing" ? `${s(f).label}…` : s(u) === "cancelled" ? "Tracing cancelled." : s(u) === "failed" || !s(d) ? "Nothing traced." : oM(s(d).stats, s(l)));
  var H = pM(), J = I(H), re = I(J), ge = y(I(re), 2), q = y(re, 2), ae = I(q);
  {
    var ke = (pe) => {
      var we = aM();
      V(() => R(we, "src", s(h))), A(pe, we);
    };
    j(ae, (pe) => {
      s(h) && pe(ke);
    });
  }
  var Ie = y(ae, 2);
  {
    var Me = (pe) => {
      var we = cM(), ut = I(we), Ct = y(ut, 2);
      {
        var ve = (Ke) => {
          var ft = lM();
          O("click", ft, Z), A(Ke, ft);
        };
        j(Ct, (Ke) => {
          s(u) === "tracing" && Ke(ve);
        });
      }
      V(() => kn(ut, s(f).value)), A(pe, we);
    }, Be = (pe) => {
      var we = uM(), ut = le(we);
      O("click", ut, () => {
        se();
      }), A(pe, we);
    };
    j(Ie, (pe) => {
      s(u) === "tracing" || s(u) === "loading" ? pe(Me) : (s(u) === "cancelled" || s(u) === "failed") && pe(Be, 1);
    });
  }
  var _e = y(q, 2), et = le(_e, !0), me = y(_e, 2);
  {
    var Te = (pe) => {
      var we = dM(), ut = le(we, !0);
      V(() => ce(ut, s(w))), A(pe, we);
    };
    j(me, (pe) => {
      s(w) && s(u) === "ready" && pe(Te);
    });
  }
  var ee = y(me, 2);
  {
    var Q = (pe) => {
      var we = fM(), ut = le(we, !0);
      V(() => ce(ut, s(g))), A(pe, we);
    };
    j(ee, (pe) => {
      s(g) && pe(Q);
    });
  }
  var ue = y(ee, 2), be = I(ue);
  {
    let pe = /* @__PURE__ */ Y(() => tu.map((we) => ({ label: we.label, value: we.preset })));
    cn(be, {
      get options() {
        return s(pe);
      },
      get value() {
        return s(i);
      },
      ariaLabel: "Preset",
      onPick: (we) => ne(we)
    });
  }
  var Ae = y(be, 2);
  De(Ae, 17, () => o, (pe) => pe.dial, (pe, we) => {
    const ut = /* @__PURE__ */ Y(() => K1[s(we).dial]), Ct = /* @__PURE__ */ Y(() => J1(s(i), s(we).dial));
    var ve = hM();
    let Ke;
    var ft = I(ve), Ht = le(ft, !0), kt = y(ft, 2), _n = le(kt, !0), Xt = y(kt, 2), At = y(Xt, 2), an = le(At, !0);
    V(() => {
      Ke = xe(ve, 1, "slider svelte-hbajpj", null, Ke, { off: !s(Ct) }), ce(Ht, s(we).label), ce(_n, s(we).less), R(Xt, "min", s(ut).min), R(Xt, "max", s(ut).max), kn(Xt, s(a)[s(we).dial]), Xt.disabled = !s(Ct), R(Xt, "aria-valuetext", s(Ct) ? `${s(a)[s(we).dial]} of ${s(ut).max}` : "Not used"), ce(an, s(we).more);
    }), O("input", Xt, (xn) => G(s(we).dial, xn.currentTarget.valueAsNumber)), A(pe, ve);
  });
  var Ne = y(Ae, 2), tt = y(I(Ne), 2), ze = I(tt);
  ze.value = ze.__value = "shapes";
  var Ce = y(tt, 2), qe = I(Ce);
  qe.value = qe.__value = "picture";
  var Xe = y(Ne, 2), gt = I(Xe), at = y(ue, 2), _t = I(at), dt = y(_t, 2), wt = le(dt, !0);
  Ze(J, (pe) => k = pe, () => k), V(() => {
    R(q, "aria-busy", s(u) === "tracing" || s(u) === "loading"), ce(et, s(z)), dt.disabled = !s(b), ce(wt, s(v) ? "Inserting…" : "Insert");
  }), O("click", ge, function(...pe) {
    e.onClose?.apply(this, pe);
  }), Ph(n, [], ze, () => s(l), (pe) => m(l, pe)), Ph(n, [], qe, () => s(l), (pe) => m(l, pe)), Hs(gt, () => s(c), (pe) => m(c, pe)), O("click", _t, function(...pe) {
    e.onClose?.apply(this, pe);
  }), O("click", dt, () => {
    K();
  }), A(t, H), Ge();
}
$e(["click", "input"]);
var vM = /* @__PURE__ */ L('<div class="confirm-backdrop svelte-1cd1e52" role="presentation"><div class="confirm-card svelte-1cd1e52" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message" tabindex="-1"><h3 id="confirm-title" class="svelte-1cd1e52"> </h3> <p id="confirm-message" class="svelte-1cd1e52"> </p> <div class="actions svelte-1cd1e52"><button type="button" class="svelte-1cd1e52"> </button> <button type="button" class="danger svelte-1cd1e52"> </button></div></div></div>');
function mM(t, e) {
  Ve(e, !0);
  let n = he(e, "confirmText", 3, "Confirm"), r = he(e, "cancelText", 3, "Cancel"), o;
  Ut(() => fn(o));
  function i(k) {
    k.stopPropagation(), k.key === "Escape" && (k.preventDefault(), e.onCancel());
  }
  var a = vM(), l = I(a), c = I(l), u = le(c, !0), f = y(c, 2), d = le(f, !0), h = y(f, 2), g = I(h), v = le(g, !0);
  Ze(g, (k) => o = k, () => o);
  var w = y(g, 2), b = le(w, !0);
  V(() => {
    ce(u, e.title), ce(d, e.message), ce(v, r()), ce(b, n());
  }), O("click", a, (k) => {
    k.target === k.currentTarget && e.onCancel();
  }), O("keydown", l, i), O("click", g, function(...k) {
    e.onCancel?.apply(this, k);
  }), O("click", w, function(...k) {
    e.onConfirm?.apply(this, k);
  }), A(t, a), Ge();
}
$e(["click", "keydown"]);
var _M = /* @__PURE__ */ L("<!> <!> <!> <!> <!> <!> <!> <!> <!>", 1);
function yM(t, e) {
  Ve(e, !0);
  let n = he(e, "slug", 3, ""), r = he(e, "peers", 19, () => []), o = he(e, "connectionStatus", 3, "disconnected");
  he(e, "secret", 3, null);
  let i = he(e, "profile", 3, null), a = he(e, "named", 3, !0), l = he(e, "menu", 15, null), c = he(e, "showMainMenu", 15, !1), u = he(e, "showExport", 15, !1), f = he(e, "showMermaid", 15, !1), d = he(e, "showTemplates", 15, !1), h = he(e, "showShare", 15, !1), g = he(e, "showShortcuts", 15, !1), v = he(e, "showClear", 15, !1), w = he(e, "showPalette", 15, !1), b = he(e, "paletteCommands", 19, () => []), k = he(e, "paletteRecentId", 3, null), P = he(e, "vectorizeId", 15, null);
  function x(q) {
    if (q.key === "Escape") {
      if (l()) l(null);
      else if (P()) P(null);
      else if (w()) w(!1);
      else if (u()) u(!1);
      else if (f()) f(!1);
      else if (d()) d(!1);
      else if (h()) h(!1);
      else if (g()) g(!1);
      else if (c()) c(!1);
      else return;
      q.preventDefault();
    }
  }
  var E = _M();
  Je("keydown", sn, x);
  var S = Fe(E);
  {
    var T = (q) => {
      JA(q, {
        get engine() {
          return e.engine;
        },
        onClose: () => u(!1)
      });
    };
    j(S, (q) => {
      u() && q(T);
    });
  }
  var M = y(S, 2);
  {
    var B = (q) => {
      qA(q, {
        get onInsert() {
          return e.onInsertMermaid;
        },
        onClose: () => f(!1)
      });
    };
    j(M, (q) => {
      f() && q(B);
    });
  }
  var N = y(M, 2);
  {
    var D = (q) => {
      wP(q, {
        get onInsert() {
          return e.onInsertTemplate;
        },
        onClose: () => d(!1)
      });
    };
    j(N, (q) => {
      d() && q(D);
    });
  }
  var W = y(N, 2);
  {
    var se = (q) => {
      var ae = un(), ke = Fe(ae);
      {
        var Ie = (Me) => {
          gI(Me, {
            get slug() {
              return n();
            },
            get peers() {
              return r();
            },
            get connectionStatus() {
              return o();
            },
            get profile() {
              return i();
            },
            get named() {
              return a();
            },
            get onProfile() {
              return e.onProfile;
            },
            onClose: () => h(!1)
          });
        };
        j(ke, (Me) => {
          Me(Ie, -1);
        });
      }
      A(q, ae);
    };
    j(W, (q) => {
      h() && q(se);
    });
  }
  var X = y(W, 2);
  {
    var ne = (q) => {
      xI(q, { onClose: () => g(!1) });
    };
    j(X, (q) => {
      g() && q(ne);
    });
  }
  var G = y(X, 2);
  {
    var Z = (q) => {
      mM(q, {
        title: "Clear canvas",
        message: "This will clear the whole canvas. Are you sure?",
        onCancel: () => v(!1),
        onConfirm: () => {
          v(!1), e.engine?.clear();
        }
      });
    };
    j(G, (q) => {
      v() && q(Z);
    });
  }
  var K = y(G, 2);
  {
    var z = (q) => {
      MI(q, {
        get commands() {
          return b();
        },
        get recentId() {
          return k();
        },
        get onRun() {
          return e.onPaletteRun;
        },
        onClose: () => w(!1)
      });
    };
    j(K, (q) => {
      w() && q(z);
    });
  }
  var H = y(K, 2);
  {
    var J = (q) => {
      gM(q, {
        get engine() {
          return e.engine;
        },
        get imageId() {
          return P();
        },
        onClose: () => P(null)
      });
    };
    j(H, (q) => {
      P() && q(J);
    });
  }
  var re = y(H, 2);
  {
    var ge = (q) => {
      VI(q, {
        get x() {
          return l().x;
        },
        get y() {
          return l().y;
        },
        get element() {
          return l().element;
        },
        get unlockAll() {
          return l().unlockAll;
        },
        onPickArrowhead: (ae) => {
          e.engine?.setArrowheads(ae), l(l()?.element?.linear ? {
            ...l(),
            element: {
              ...l().element,
              linear: { ...l().element.linear, ...ae }
            }
          } : l());
        },
        onRun: (ae) => {
          e.engine && l() && ae(e.engine, e.engine.screenToWorld(l().x, l().y)), l(null);
        },
        onCopyStyles: () => {
          l(null), e.onCopyStyles();
        },
        onCopyToClipboard: (ae) => {
          l(null), e.onCopyToClipboard(ae);
        },
        onFit: () => {
          l(null), e.onFit();
        },
        onEditLink: (ae) => {
          l(null), e.onEditEmbedLink(ae);
        },
        onVectorize: (ae) => {
          l(null), P(ae);
        },
        onClose: () => {
          l(null);
        }
      });
    };
    j(re, (q) => {
      l() && q(ge);
    });
  }
  A(t, E), Ge();
}
function bM(t, e) {
  return { x: t, y: e, vx: 0, vy: 0, tx: t, ty: e };
}
function ou(t, e, n) {
  t.x = t.tx = e, t.y = t.ty = n, t.vx = t.vy = 0;
}
const wM = 70;
function kM(t) {
  return Math.max(wM, t * 0.5);
}
function SM(t, e, n, r) {
  if (!(e > 0) || !(n > 0))
    return ou(t, t.tx, t.ty), !1;
  const o = 2 / n, i = Math.exp(-o * e), a = t.x - t.tx, l = t.vx + o * a;
  t.x = t.tx + (a + l * e) * i, t.vx = (t.vx - o * l * e) * i;
  const c = t.y - t.ty, u = t.vy + o * c;
  t.y = t.ty + (c + u * e) * i, t.vy = (t.vy - o * u * e) * i;
  const f = Math.hypot(t.x - t.tx, t.y - t.ty), d = Math.hypot(t.vx, t.vy) * n;
  return f < r && d < r ? (ou(t, t.tx, t.ty), !1) : !0;
}
var xM = /* @__PURE__ */ L('<div class="cursor-wrapper svelte-ccrpkz"><!> <span class="cursor-tag svelte-ccrpkz"> </span></div>'), EM = /* @__PURE__ */ L('<div aria-hidden="true"></div>');
function TM(t, e) {
  Ve(e, !0);
  let n = he(e, "peers", 19, () => []);
  const r = 200, o = /* @__PURE__ */ new Map();
  let i = /* @__PURE__ */ F(0), a = 0, l = 0;
  function c() {
    return typeof window < "u" && typeof window.matchMedia == "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function u(k) {
    return k.tool !== "laser";
  }
  ht(() => {
    const k = c(), P = /* @__PURE__ */ new Set();
    for (const x of n()) {
      if (!x.pointed) continue;
      P.add(x.clientId);
      const E = o.get(x.clientId);
      E ? k || !u(x) ? ou(E, x.x, x.y) : (E.tx = x.x, E.ty = x.y) : o.set(x.clientId, bM(x.x, x.y));
    }
    for (const x of o.keys()) P.has(x) || o.delete(x);
    f();
  });
  function f() {
    a || typeof requestAnimationFrame != "function" || (l = 0, a = requestAnimationFrame(d));
  }
  function d(k) {
    a = 0;
    const P = l ? k - l : 1e3 / 60;
    l = k;
    const x = kM(c1(n().length)), E = 0.05 / (e.camera?.scale || 1);
    let S = !1;
    for (const T of o.values())
      SM(T, P, x, E) && (S = !0);
    m(i, s(i) + 1), S && (a = requestAnimationFrame(d));
  }
  oi(() => {
    a && cancelAnimationFrame(a), a = 0;
  });
  const h = /* @__PURE__ */ Y(() => {
    s(i);
    const k = [], P = typeof window > "u" ? 1 / 0 : window.innerWidth, x = typeof window > "u" ? 1 / 0 : window.innerHeight;
    for (const E of n()) {
      if (!E.pointed) continue;
      const S = u(E) ? o.get(E.clientId) : void 0, { sx: T, sy: M } = v(S?.x ?? E.x, S?.y ?? E.y);
      T < -r || M < -r || T > P + r || M > x + r || k.push({ peer: E, sx: T, sy: M });
    }
    return k;
  }), g = /* @__PURE__ */ Y(() => n().length > mo);
  function v(k, P) {
    if (!e.camera) return { sx: k, sy: P };
    const { x, y: E } = Po(e.camera, k, P);
    return { sx: x, sy: E };
  }
  var w = EM();
  let b;
  De(w, 21, () => s(h), ({ peer: k, sx: P, sy: x }) => k.clientId, (k, P) => {
    let x = () => s(P).peer, E = () => s(P).sx, S = () => s(P).sy;
    var T = xM();
    let M;
    var B = I(T);
    {
      let se = /* @__PURE__ */ Y(() => x().shape ?? Fr);
      _d(B, {
        get shape() {
          return s(se);
        },
        get color() {
          return x().color;
        },
        size: 22,
        pinned: !0
      });
    }
    var N = y(B, 2);
    let D;
    var W = le(N, !0);
    V(() => {
      M = it(T, "", M, { transform: `translate(${E() ?? ""}px, ${S() ?? ""}px)` }), D = it(N, "", D, { background: x().color }), ce(W, x().name);
    }), A(k, T);
  }), V(() => b = xe(w, 1, "peer-cursors-layer svelte-ccrpkz", null, b, { crowded: s(g) })), A(t, w), Ge();
}
var CM = /* @__PURE__ */ L('<span class="tag svelte-1lvla1p"> </span>'), AM = /* @__PURE__ */ L('<span class="cursor-badge svelte-1lvla1p" aria-hidden="true"><!> <!></span>');
function iu(t, e) {
  let n = he(e, "name", 3, ""), r = he(e, "size", 3, 20);
  var o = AM(), i = I(o);
  _d(i, {
    get shape() {
      return e.shape;
    },
    get color() {
      return e.color;
    },
    get size() {
      return r();
    }
  });
  var a = y(i, 2);
  {
    var l = (c) => {
      var u = CM();
      let f;
      var d = le(u, !0);
      V(() => {
        f = it(u, "", f, { background: e.color }), ce(d, n());
      }), A(c, u);
    };
    j(a, (c) => {
      n() && c(l);
    });
  }
  A(t, o);
}
var PM = /* @__PURE__ */ L('<form class="card svelte-186sr5o" aria-label="Your name and cursor"><div class="card-head svelte-186sr5o"><span class="card-title svelte-186sr5o">How others see you</span> <!></div> <!> <div class="actions svelte-186sr5o"><button type="button" class="quiet svelte-186sr5o">Cancel</button> <button type="submit" class="primary svelte-186sr5o">Done</button></div></form>'), IM = /* @__PURE__ */ L('<div><!> <button type="button" class="chip svelte-186sr5o" title="Change your name and cursor"><!> <span class="chip-name svelte-186sr5o"> </span></button></div>');
function MM(t, e) {
  Ve(e, !0);
  let n = he(e, "open", 15, !1), r = he(e, "phone", 3, !1), o = /* @__PURE__ */ F(""), i = /* @__PURE__ */ F(""), a = /* @__PURE__ */ F("arrow"), l = /* @__PURE__ */ F(null), c = /* @__PURE__ */ F(null), u = !1;
  ht(() => {
    n() && !u && (m(o, e.profile.name, !0), m(i, e.profile.color, !0), m(a, e.profile.shape, !0), queueMicrotask(() => s(l)?.select())), u = n();
  });
  function f(S) {
    n(!1), e.onDone(S), queueMicrotask(() => s(c)?.focus());
  }
  function d() {
    f({
      name: si(s(o)) || e.profile.name,
      color: s(i),
      shape: s(a)
    });
  }
  function h(S) {
    S.stopPropagation(), S.key === "Escape" && (S.preventDefault(), f(null));
  }
  var g = IM();
  let v;
  var w = I(g);
  {
    var b = (S) => {
      var T = PM(), M = I(T), B = y(I(M), 2);
      iu(B, {
        get color() {
          return s(i);
        },
        get shape() {
          return s(a);
        },
        size: 16
      });
      var N = y(M, 2);
      yd(N, {
        get placeholder() {
          return e.profile.name;
        },
        idPrefix: "collab-profile",
        get name() {
          return s(o);
        },
        set name(se) {
          m(o, se, !0);
        },
        get color() {
          return s(i);
        },
        set color(se) {
          m(i, se, !0);
        },
        get shape() {
          return s(a);
        },
        set shape(se) {
          m(a, se, !0);
        },
        get nameInput() {
          return s(l);
        },
        set nameInput(se) {
          m(l, se, !0);
        }
      });
      var D = y(N, 2), W = I(D);
      O("keydown", T, h), Je("submit", T, (se) => {
        se.preventDefault(), d();
      }), O("click", W, () => f(null)), A(S, T);
    };
    j(w, (S) => {
      n() && S(b);
    });
  }
  var k = y(w, 2), P = I(k);
  iu(P, {
    get color() {
      return e.profile.color;
    },
    get shape() {
      return e.profile.shape;
    },
    size: 14
  });
  var x = y(P, 2), E = le(x, !0);
  Ze(k, (S) => m(c, S), () => s(c)), V(() => {
    v = xe(g, 1, "collab-profile svelte-186sr5o", null, v, { phone: r() }), R(k, "hidden", n()), R(k, "aria-label", `Your name and cursor: ${e.profile.name ?? ""}`), ce(E, e.profile.name);
  }), O("click", k, () => n(!0)), A(t, g), Ge();
}
$e(["keydown", "click"]);
var OM = /* @__PURE__ */ L('<div class="invite-backdrop svelte-1ge5mrm" role="dialog" aria-modal="true" aria-labelledby="invite-title" aria-describedby="invite-lead"><form class="invite-card svelte-1ge5mrm"><div class="stage svelte-1ge5mrm"><!></div> <h2 id="invite-title" class="svelte-1ge5mrm">You’re invited</h2> <p id="invite-lead" class="lead svelte-1ge5mrm">Join <strong class="svelte-1ge5mrm"> </strong> and draw together, live. Choose how the others see you.</p> <!> <button type="submit" class="join svelte-1ge5mrm">Join the board</button> <p class="note svelte-1ge5mrm"><!></p></form></div>');
function zM(t, e) {
  Ve(e, !0);
  let n = /* @__PURE__ */ F(rt(e.profile.name)), r = /* @__PURE__ */ F(rt(e.profile.color)), o = /* @__PURE__ */ F(rt(e.profile.shape)), i = /* @__PURE__ */ F(null), a = /* @__PURE__ */ F(null), l = null;
  const c = /* @__PURE__ */ Y(() => si(s(n)));
  Ut(() => {
    l = fn(s(a)), s(a)?.select();
  });
  function u() {
    if (!s(c)) {
      s(a)?.focus();
      return;
    }
    e.onJoin({ name: s(c), color: s(r), shape: s(o) }), l?.();
  }
  function f(N) {
    if (N.stopPropagation(), N.key === "Enter" && !N.isComposing) {
      N.preventDefault(), u();
      return;
    }
    if (N.key !== "Tab" || !s(i)) return;
    const D = Array.from(s(i).querySelectorAll('input, button:not([disabled]):not([tabindex="-1"])')), W = D[0], se = D[D.length - 1];
    if (!W || !se) return;
    const X = s(i).getRootNode();
    N.shiftKey && X.activeElement === W ? (N.preventDefault(), se.focus()) : !N.shiftKey && X.activeElement === se && (N.preventDefault(), W.focus());
  }
  var d = OM(), h = I(d), g = I(h);
  let v;
  var w = I(g);
  {
    let N = /* @__PURE__ */ Y(() => s(c) || "You");
    iu(w, {
      get color() {
        return s(r);
      },
      get shape() {
        return s(o);
      },
      get name() {
        return s(N);
      },
      size: 26
    });
  }
  var b = y(g, 4), k = y(I(b)), P = le(k, !0), x = y(b, 2);
  yd(x, {
    idPrefix: "invite",
    get name() {
      return s(n);
    },
    set name(N) {
      m(n, N, !0);
    },
    get color() {
      return s(r);
    },
    set color(N) {
      m(r, N, !0);
    },
    get shape() {
      return s(o);
    },
    set shape(N) {
      m(o, N, !0);
    },
    get nameInput() {
      return s(a);
    },
    set nameInput(N) {
      m(a, N, !0);
    }
  });
  var E = y(x, 2), S = y(E, 2), T = I(S);
  {
    var M = (N) => {
      var D = kh("No account needed. You can change this later from your name, in the corner.");
      A(N, D);
    }, B = (N) => {
      var D = kh("Enter a name to join. No account needed.");
      A(N, D);
    };
    j(T, (N) => {
      s(c) ? N(M) : N(B, -1);
    });
  }
  Ze(h, (N) => m(i, N), () => s(i)), V(() => {
    v = it(g, "", v, { "--you": s(r) }), ce(P, e.title), R(E, "aria-disabled", !s(c));
  }), O("keydown", h, f), Je("submit", h, (N) => {
    N.preventDefault(), u();
  }), A(t, d), Ge();
}
$e(["keydown"]);
const V1 = 599, LM = 1e3, RM = 500, FM = 1180;
function DM(t, e) {
  return t <= V1 || e < RM && t < LM;
}
function NM(t, e) {
  const n = Math.min(t, e), r = Math.max(t, e);
  return n > V1 && r <= FM;
}
function Qp(t, e) {
  return DM(t, e) ? "phone" : NM(t, e) ? "tablet" : "desktop";
}
const BM = 500, jM = 10, $p = 2;
function UM(t) {
  const e = /* @__PURE__ */ new Map();
  let n = !1, r = !1, o = !1, i = 0, a = { x: 0, y: 0 }, l = { x: 0, y: 0 }, c = null;
  function u() {
    c !== null && (clearTimeout(c), c = null);
  }
  function f() {
    n = !1, r = !1, i = 0, l = { x: 0, y: 0 };
  }
  function d() {
    const [w, b] = [...e.values()].slice(0, 2);
    if (!w || !b || !(w.moved && b.moved)) return;
    w.moved = !1, b.moved = !1;
    const k = { x: (w.x + b.x) / 2, y: (w.y + b.y) / 2 }, P = (k.x - a.x) * $p, x = (k.y - a.y) * $p;
    (P !== 0 || x !== 0) && t.panBy(P, x);
    const E = Math.hypot(b.x - w.x, b.y - w.y), S = i <= 0 ? 1 : E / i;
    S !== 1 && t.zoomAt(k.x, k.y, S), a = k, i = E;
  }
  function h() {
    const [w, b] = [...e.values()].slice(0, 2);
    w && b && (a = { x: (w.x + b.x) / 2, y: (w.y + b.y) / 2 }, i = Math.hypot(b.x - w.x, b.y - w.y), w.moved = !1, b.moved = !1), n = !0;
  }
  function g(w) {
    return w.pointerType === "touch";
  }
  const v = (w) => ({ swallow: w });
  return {
    down(w) {
      return g(w) ? n ? (e.set(w.pointerId, { x: w.x, y: w.y, moved: !1 }), v(!0)) : e.size === 0 ? (e.set(w.pointerId, { x: w.x, y: w.y, moved: !1 }), l = { x: w.x, y: w.y }, c = setTimeout(() => {
        c = null, r = !0, n = !0, o = !0, t.openContextMenu(w.x, w.y);
      }, BM), v(!1)) : (u(), e.size === 1 && t.cancelGesture(), e.set(w.pointerId, { x: w.x, y: w.y, moved: !1 }), h(), v(!0)) : v(!1);
    },
    move(w) {
      if (!g(w)) return v(!1);
      if (n) {
        const b = e.get(w.pointerId);
        return b && e.size >= 2 && (b.x = w.x, b.y = w.y, b.moved = !0, d()), v(!0);
      }
      return c !== null && Math.hypot(w.x - l.x, w.y - l.y) > jM && u(), v(!1);
    },
    up(w) {
      if (!g(w) || !e.has(w.pointerId)) return v(!1);
      u(), e.delete(w.pointerId);
      const b = e.size > 0 || r;
      return e.size === 0 && f(), v(b);
    },
    /**
     * Whether the click that follows this gesture belongs to it.
     *
     * A finger that opened a menu is still down when the menu appears, and the menu is
     * under it: the lift produces a click, and that click lands on the menu's own
     * backdrop — which would close the menu the long press had just opened. The
     * browser's compatibility click cannot be prevented (the press was not, and the
     * engine needs it), so the caller swallows it here instead.
     *
     * Claimed once: the click after that is the person's.
     */
    consumeClick() {
      return o ? (o = !1, !0) : !1;
    }
  };
}
var HM = /* @__PURE__ */ Sn('<svg class="eraser-trail-canvas" aria-hidden="true"><path></path></svg>'), WM = /* @__PURE__ */ L('<div class="present-dim" aria-hidden="true"></div> <div class="present-dim" aria-hidden="true"></div> <div class="present-dim" aria-hidden="true"></div> <div class="present-dim" aria-hidden="true"></div>', 1), ZM = /* @__PURE__ */ L('<span class="path-badge" aria-hidden="true"> </span>'), KM = /* @__PURE__ */ L('<span class="embed-hint">Click to interact</span>'), JM = /* @__PURE__ */ L('<div><iframe title="Embedded page" allowfullscreen="" loading="lazy"></iframe></div> <!>', 1), VM = /* @__PURE__ */ L('<p class="image-notice" role="status"> </p>'), GM = /* @__PURE__ */ L('<div class="mobile-dock" data-viewport-ui="bottom"><!> <!></div>'), qM = /* @__PURE__ */ L('<button type="button" class="exit-zen-mode" aria-label="Exit zen mode (Alt+Z)" title="Exit zen mode — Alt+Z">Exit zen mode</button>'), YM = /* @__PURE__ */ L('<div role="presentation"></div>'), XM = /* @__PURE__ */ L('<div><!> <div class="canvas-host"><!> <!> <!> <!> <!> <!></div> <input class="sr-only" type="file" aria-label="Insert image"/> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!> <!></div>');
function QM(t, e) {
  Ve(e, !0);
  let n = he(e, "title", 3, "Untitled"), r = he(e, "slug", 3, ""), o = he(e, "status", 3, "idle"), i = he(e, "ariaLabel", 3, "Drawing canvas"), a = he(e, "browser", 3, !1), l = he(e, "collaboration", 3, !0), c = he(e, "roomSecret", 3, null), u = he(e, "shared", 3, null), f = he(e, "themeRevision", 3, 0), d = /* @__PURE__ */ F(null), h = /* @__PURE__ */ F(rt(Ia)), g = /* @__PURE__ */ F("light"), v = /* @__PURE__ */ F("light"), w = /* @__PURE__ */ F(null), b = /* @__PURE__ */ F(rt({ ...Eo })), k = /* @__PURE__ */ F(!1), P = /* @__PURE__ */ F(!0), x = /* @__PURE__ */ F("#1e1e1e"), E = /* @__PURE__ */ F("select"), S = /* @__PURE__ */ F(!1);
  const { projectHref: T } = Gu();
  let M = /* @__PURE__ */ F(!1), B = /* @__PURE__ */ F(rt(typeof window > "u" ? "desktop" : Qp(window.innerWidth, window.innerHeight)));
  ht(() => {
    const p = () => {
      m(B, Qp(window.innerWidth, window.innerHeight), !0);
    };
    return window.addEventListener("resize", p), window.addEventListener("orientationchange", p), () => {
      window.removeEventListener("resize", p), window.removeEventListener("orientationchange", p);
    };
  }), ht(() => {
    s(B), queueMicrotask(yo);
  });
  let N = /* @__PURE__ */ F(0), D = /* @__PURE__ */ F(0), W = /* @__PURE__ */ F(rt({
    toolbarOwnRow: !1,
    titleMaxWidth: hd,
    foldChips: !1
  })), se = /* @__PURE__ */ F(0), X = /* @__PURE__ */ F(null), ne = /* @__PURE__ */ F(!1), G = /* @__PURE__ */ F(!1);
  const Z = /* @__PURE__ */ Y(() => (s(se), s(d)?.selectionStyle() ?? pm)), K = /* @__PURE__ */ Y(() => TA(s(E), s(Z), s(Z).backgroundColor ?? "transparent"));
  ht(() => {
    const p = s(K).visible;
    s(ne) || m(G, p, !0);
  });
  let z = /* @__PURE__ */ F(null), H = /* @__PURE__ */ F(null), J = /* @__PURE__ */ F(0), re = /* @__PURE__ */ F(!0), ge = /* @__PURE__ */ F(!1), q = !1, ae = null, ke = null, Ie = !1;
  ht(() => {
    const p = s(d);
    if (p)
      return Zx(document.fonts, () => {
        p.fontsLoaded(), m(J, s(J) + 1);
      });
  });
  let Me = /* @__PURE__ */ F(100), Be = /* @__PURE__ */ F(!0), _e = /* @__PURE__ */ F(void 0), et = /* @__PURE__ */ F(null), me = /* @__PURE__ */ F("");
  const Te = new I6({
    decayTime: 220,
    size: 16,
    streamline: 0.25,
    onUpdate: (p) => {
      m(me, p, !0);
    }
  });
  let ee = /* @__PURE__ */ F(!1);
  const Q = /* @__PURE__ */ Y(() => WT({
    ready: s(d) !== null,
    touched: s(S),
    emptyScene: e.scene.toArray().length === 0,
    tool: s(E),
    zenMode: s(ge),
    presenting: s(ee)
  }));
  let ue = /* @__PURE__ */ F(rt([])), be = /* @__PURE__ */ F(0);
  const Ae = /* @__PURE__ */ Y(() => s(ue)[s(be)] ?? null);
  let Ne = null, tt = null, ze = /* @__PURE__ */ F(null), Ce = /* @__PURE__ */ F(!1), qe = null, Xe = !1;
  const gt = /* @__PURE__ */ Y(() => {
    if (!s(ee) || !s(_e) || !s(Ae)?.frameId || !s(Ae).bounds)
      return null;
    const { minX: p, minY: C, maxX: U, maxY: de } = s(Ae).bounds, Ee = Po(s(_e), p, C), He = Po(s(_e), U, de);
    return {
      x: Ee.x,
      y: Ee.y,
      width: He.x - Ee.x,
      height: He.y - Ee.y
    };
  }), at = /* @__PURE__ */ Y(() => {
    const p = s(gt);
    if (!p) return null;
    const C = Math.max(0, p.x), U = Math.max(0, p.y), de = Math.max(0, p.width), Ee = Math.max(0, p.height);
    return { top: U, bottom: U + Ee, left: C, right: C + de, height: Ee };
  });
  let _t = /* @__PURE__ */ F(!1), dt = /* @__PURE__ */ F(!1), wt = /* @__PURE__ */ F(!1), pe = /* @__PURE__ */ F(!1), we = /* @__PURE__ */ F(!1);
  const ut = /* @__PURE__ */ Y(() => () => m(we, !0));
  let Ct = /* @__PURE__ */ F(!1), ve = /* @__PURE__ */ F(!1), Ke = /* @__PURE__ */ F(!1), ft = /* @__PURE__ */ F(null), Ht = /* @__PURE__ */ F(null), kt = /* @__PURE__ */ F(!1), _n = /* @__PURE__ */ F(rt([]));
  const Xt = /* @__PURE__ */ Y(() => {
    const p = s(_e);
    return !s(kt) || s(ee) || !p ? [] : s(_n).flatMap((C, U) => {
      if (!C.bounds) return [];
      const de = Po(p, C.bounds.minX, C.bounds.minY);
      return [{ id: C.frameId, step: U + 1, x: de.x, y: de.y }];
    });
  });
  let At = /* @__PURE__ */ F(rt([])), an = /* @__PURE__ */ F(rt([])), xn = /* @__PURE__ */ F("disconnected"), te = /* @__PURE__ */ F(null), $ = /* @__PURE__ */ F(rt(typeof window < "u" && Hc(Li()) !== null)), fe = /* @__PURE__ */ F(!1);
  const oe = typeof window < "u" && l() && RE(rc(), r(), window.location.hash);
  let ye = /* @__PURE__ */ F(rt(oe));
  const Ue = (oe ? Hc(Li()) : null) ?? {
    name: "",
    color: so[Math.floor(Math.random() * so.length)] ?? "#1971c2",
    shape: Fr
  };
  let bt = null, lt = null;
  const yt = oe ? new Promise((p) => {
    lt = p;
  }) : null;
  function St(p) {
    bt = p, dp(Li(), p), m($, !0), Ep(rc(), r()), m(ye, !1), lt?.();
  }
  function Wt(p) {
    if (!Le || !p) return;
    Le.setProfile(p);
    const { name: C, color: U, shape: de } = Le.profile;
    m(te, { name: C, color: U, shape: de }, !0), dp(Li(), s(te)), m($, !0);
  }
  let Le = null, Qt = rt({ everConnected: !1, everFailed: !1 }), $t = /* @__PURE__ */ F(!1), Gt = !1, ss = !1, Vr = null, ai, kd, Sd, xd, Ed, Td;
  const n0 = /* @__PURE__ */ Y(() => r() && l() && !s($t) && !s(ye) ? WE(s(xn), Qt) : null), wr = new NE();
  let Ba = [], ja = "", li = 0, Ua = null;
  const r0 = /* @__PURE__ */ Y(() => N8(s(E)));
  function en() {
    m(se, s(d)?.styleRevision() ?? 0, !0);
  }
  function _o(p) {
    s(d)?.applyStyle(p), en();
  }
  function Ha(p) {
    s(N) > 0 ? s(d)?.previewStyle(p) : s(d)?.setNextStyle(p), en();
  }
  function Wa() {
    s(d)?.copyStyles() && Gr("Copied styles.");
  }
  async function Cd(p) {
    if (!s(d)) return;
    const C = await MA(s(d), p);
    Gr(AA(C, p));
  }
  function o0() {
    s(d)?.pasteStyles(), en();
  }
  function i0(p) {
    const C = op(s(At)).find((U) => U.id === p);
    C && _o(C.style);
  }
  function s0() {
    if (!s(d)) return;
    const p = s(d).getSelectedElements()[0] ?? s(d).getNextStyle(), C = S6({
      ...p,
      fontFamily: s(Z).fontFamily ?? void 0,
      fontSize: s(Z).fontSize ?? void 0,
      textAlign: s(Z).textAlign ?? void 0
    });
    m(At, E6(s(At), `Preset ${s(At).length + 1}`, C), !0), Xl(localStorage, s(At));
  }
  function a0(p, C) {
    m(At, T6(s(At), p, C), !0), Xl(localStorage, s(At));
  }
  function l0(p) {
    m(At, C6(s(At), p), !0), Xl(localStorage, s(At));
  }
  function Za(p) {
    return s(z) !== null && p?.matches?.('textarea[aria-label="Text editor"]') ? "textEditor" : fx(p) ? "overlay" : Yh(p) ? "field" : "board";
  }
  function Ad(p) {
    s(d)?.stepFontSize(p), en();
  }
  function c0(p) {
    const C = gx(p, {
      selected: s(Z).count,
      tool: s(E),
      strokeRow: s(G) && s(K).strokeColor,
      backgroundRow: s(G) && s(K).backgroundColor,
      fontRow: s(G) && s(K).text,
      target: Za(p.target)
    });
    C && (p.preventDefault(), p.stopPropagation(), C === "copyStyles" ? Wa() : C === "pasteStyles" ? o0() : C === "fontSizeUp" || C === "fontSizeDown" ? Ad(C === "fontSizeUp") : C === "fontPicker" ? m(X, "font") : m(X, C === "strokePicker" ? "stroke" : "background", !0));
  }
  function Pd() {
    return typeof window < "u" && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function ci() {
    m(g, Gh(s(v), Pd()), !0), typeof document < "u" && as().classList.toggle("dark", s(g) === "dark");
    const p = s(x), C = ox(s(g), s(w), e.themeRoot ? getComputedStyle(e.themeRoot) : void 0);
    m(h, C.theme, !0), m(x, C.ink, !0), s(d)?.setTheme(s(h));
    const U = s(d)?.getNextStyle(), de = U?.strokeColor === la.light || U?.strokeColor === la.dark || U?.strokeColor === p;
    U && de && (s(d)?.setNextStyle({ strokeColor: s(x) }), en());
  }
  function Id(p) {
    m(v, p, !0), e.theme === void 0 && V4(typeof localStorage > "u" ? void 0 : localStorage, p), ci();
  }
  function as() {
    return e.themeRoot ?? document.documentElement;
  }
  ht(() => {
    e.theme === void 0 || e.theme === rn(() => s(v)) || (m(v, e.theme, !0), rn(ci));
  });
  let Md = rn(() => f());
  ht(() => {
    f() !== Md && (Md = f(), rn(ci));
  });
  function Ka(p) {
    Od(tx({ objectsSnap: s(k), grid: s(b) }, p));
  }
  function Ja() {
    Od(ex({ objectsSnap: s(k), grid: s(b) }));
  }
  function Od(p) {
    const C = typeof localStorage > "u" ? void 0 : localStorage;
    m(b, p.grid, !0), m(k, p.objectsSnap, !0), X4(C, s(b)), $4(C, s(k)), s(d)?.setGrid(s(b)), s(d)?.setObjectsSnap(s(k));
  }
  function u0(p) {
    m(w, p, !0), q4(typeof localStorage > "u" ? void 0 : localStorage, p), ci();
  }
  function zd() {
    m(re, !s(re)), q8(typeof localStorage > "u" ? void 0 : localStorage, s(re));
  }
  function d0() {
    m(P, !s(P)), rx(typeof localStorage > "u" ? void 0 : localStorage, s(P)), s(d)?.setDynamicSize(s(P));
  }
  function Va() {
    m(ge, !s(ge));
  }
  let rr = /* @__PURE__ */ F(void 0), ls = /* @__PURE__ */ F(void 0), Ga = /* @__PURE__ */ F(void 0), cs = /* @__PURE__ */ F(null), Ld = 0;
  function Gr(p) {
    m(cs, p, !0), !(typeof window > "u") && (clearTimeout(Ld), Ld = window.setTimeout(() => m(cs, null), 5e3));
  }
  let us = null;
  async function Rd(p, C) {
    const U = await t7(p, n7);
    if ("rejection" in U)
      return Gr(Ql(U.rejection)), null;
    const de = await r7(U.file);
    return de ? s(d)?.insertImage(de.dataUrl, de.naturalWidth, de.naturalHeight, C.x, C.y) ?? null : (Gr(Ql("decode")), null);
  }
  async function Fd(p, C) {
    const U = [];
    for (const [de, Ee] of p.entries()) {
      const He = await Rd(Ee, { x: C.x + de * 24, y: C.y + de * 24 });
      He && U.push(He);
    }
    U.length > 1 && s(d)?.select(U), s(M) || En("select");
  }
  function or() {
    const p = s(rr)?.getBoundingClientRect();
    return p ? { x: p.width / 2, y: p.height / 2 } : { x: 0, y: 0 };
  }
  async function f0(p) {
    const C = p.currentTarget, U = C.files?.[0];
    C.value = "";
    const de = us ?? or();
    us = null, U && await Rd(U, de), En("select");
  }
  function h0() {
    us = null, s(E) === "image" && En("select");
  }
  function Dd(p) {
    return !!(p instanceof Element ? p : null)?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"], dialog');
  }
  function Nd(p) {
    return Array.from(p.dataTransfer?.types ?? []).includes("Files");
  }
  function p0(p) {
    Nd(p) && p.preventDefault();
  }
  async function g0(p) {
    if (!Nd(p) || (p.preventDefault(), Dd(p.target))) return;
    const C = ap(Array.from(p.dataTransfer?.files ?? []));
    if (C.length === 0) {
      Gr(Ql("type"));
      return;
    }
    const U = s(rr)?.getBoundingClientRect(), de = U ? { x: p.clientX - U.left, y: p.clientY - U.top } : or();
    await Fd(C, de);
  }
  let qa = null;
  function v0(p) {
    if (Dd(p.target)) return;
    const C = ap(Array.from(p.clipboardData?.files ?? []));
    if (C.length === 0) {
      const U = p.clipboardData?.getData("text/plain") ?? "";
      if (s(d) && w6(U)) {
        p.preventDefault(), p.stopPropagation(), m0(s(d), U);
        return;
      }
      const de = () => Math.floor(Math.random() * 2147483647), Ee = U ? _m(U, Date.now(), de) : null;
      if (Ee === null || !s(d)) return;
      p.preventDefault(), p.stopPropagation(), s(d).pasteJson(Ee);
      return;
    }
    p.preventDefault(), p.stopPropagation(), Fd(C, qa ?? or());
  }
  async function m0(p, C) {
    const U = qa ?? or(), de = p.screenToWorld(U.x, U.y);
    try {
      p.insertJson(Uc(await Qm(C)), de);
    } catch {
      p.pasteText(C, de) || p.pasteJson(null, de);
    }
  }
  function _0() {
    us = null, s(Ga)?.click();
  }
  let Ya = /* @__PURE__ */ F(!1), ds = /* @__PURE__ */ F(null), kr = /* @__PURE__ */ F([]), Sr = /* @__PURE__ */ F(null), ui = /* @__PURE__ */ F(null), Xa = null;
  const fs = {}, y0 = /* @__PURE__ */ new Set();
  function xr() {
    m(kr, s(d) ? K6(J6(s(d).embedFramesJson()), y0) : []), s(Sr) && !s(kr).some((p) => p.id === s(Sr)) && m(Sr, null);
  }
  function Bd(p, C) {
    const U = s(kr).filter((Ee) => H6(Ee, p, C));
    if (U.length === 0 || !s(d)) return null;
    const de = s(d).hitTest(p, C);
    return U.find((Ee) => Ee.id === de?.id) ?? null;
  }
  function b0(p) {
    const C = Xa;
    if (Xa = null, !C || s(E) !== "select" || s(kr).length === 0 || !W6(C, { ...p, at: performance.now() })) return;
    const U = Bd(p.x, p.y);
    if (!U) return;
    m(Sr, U.id, !0), m(ui, null);
    const de = Z6(U.url), Ee = fs[U.id]?.contentWindow;
    de && Ee && Ee.postMessage(de, new URL(U.url).origin);
  }
  function w0(p, C) {
    return fs[C] = p, {
      destroy() {
        fs[C] === p && delete fs[C];
      }
    };
  }
  const k0 = typeof location > "u" ? "" : location.hostname;
  let Qa = !1;
  function S0() {
    Qa || (Qa = !0, queueMicrotask(() => requestAnimationFrame(() => {
      Qa = !1, xr();
    })));
  }
  ht(() => {
    e.scene, s(d) && queueMicrotask(xr);
  });
  function x0(p) {
    const C = or();
    s(d)?.insertEmbed(p, C.x, C.y), xr(), En("select");
  }
  function E0(p) {
    if (!s(d)) return;
    const C = or();
    s(d).insertDefaultShape(p, C.x, C.y) && En("select"), en();
  }
  function T0(p) {
    if (!s(d)) return;
    const C = or();
    s(d).setNextFigure(p), s(d).insertDefaultShape("figure", C.x, C.y) && En("select"), en();
  }
  function En(p) {
    m(E, p, !0), s(d)?.setTool(p);
  }
  function C0(p, C) {
    if (Ie && (Ie = !1, s(E) === "text"))
      return !0;
    if (m(Sr, null), Xa = !C || C.button === 0 && !C.shiftKey && !C.altKey && !C.ctrlKey && !C.metaKey ? { x: p.x, y: p.y, at: performance.now() } : null, Le && s(d)) {
      if (s(E) === "select" || s(E) === "eraser") {
        const de = s(d).peerAt(p.x, p.y);
        de && Gr(RA(Ba.find((Ee) => Ee.clientId === de)?.name));
      }
      rl();
    }
    s(E) === "eraser" && Te.start(p.x, p.y);
  }
  function A0(p) {
    s(kr).length > 0 && S0(), s(E) === "eraser" && Te.addPoint(p.x, p.y);
  }
  function P0(p) {
    b0(p), s(E) === "eraser" && Te.stop();
  }
  function I0() {
    if (!s(d)) return;
    const p = s(d).getSelectedElements().map((C) => C.id);
    s(d).cancelPointer(), p.length > 0 && s(d).getSelectedElements().length === 0 && s(d).select(p);
  }
  function M0(p, C) {
    const U = s(rr)?.querySelector("canvas");
    if (!U || !s(d)) return;
    const de = s(d).getSelectedElements().map((He) => He.id);
    s(d).cancelPointer();
    const Ee = U.getBoundingClientRect();
    U.dispatchEvent(new MouseEvent("contextmenu", {
      bubbles: !0,
      cancelable: !0,
      clientX: Ee.left + p,
      clientY: Ee.top + C,
      button: 2
    })), de.length > 0 && s(d).getSelectedElements().length === 0 && s(d).select(de);
  }
  ht(() => {
    const p = s(rr);
    if (!p) return;
    const C = UM({
      zoomAt: (Ye, Rt, Cr) => s(d)?.zoomAt(Ye, Rt, Cr),
      panBy: (Ye, Rt) => s(d)?.panBy(Ye, Rt),
      cancelGesture: I0,
      openContextMenu: M0
    }), U = (Ye) => {
      const Rt = p.getBoundingClientRect();
      return {
        pointerId: Ye.pointerId,
        x: Ye.clientX - Rt.left,
        y: Ye.clientY - Rt.top,
        pointerType: Ye.pointerType
      };
    }, de = (Ye, Rt) => {
      Rt.swallow && (Ye.stopPropagation(), Ye.preventDefault());
    }, Ee = (Ye) => de(Ye, C.down(U(Ye))), He = (Ye) => de(Ye, C.move(U(Ye))), mt = (Ye) => de(Ye, C.up(U(Ye))), Cn = (Ye) => {
      C.consumeClick() && (Ye.stopPropagation(), Ye.preventDefault());
    };
    return p.addEventListener("pointerdown", Ee, !0), p.addEventListener("pointermove", He, !0), p.addEventListener("pointerup", mt, !0), p.addEventListener("pointercancel", mt, !0), window.addEventListener("click", Cn, !0), () => {
      p.removeEventListener("pointerdown", Ee, !0), p.removeEventListener("pointermove", He, !0), p.removeEventListener("pointerup", mt, !0), p.removeEventListener("pointercancel", mt, !0), window.removeEventListener("click", Cn, !0);
    };
  });
  function O0(p) {
    m(S, !0), en(), e.onSceneChange?.(p, "local"), xr(), vs(), s(Tn) && bo(), Le && (wr.observe(p), hs());
  }
  function hs() {
    if (!Le || Le.connectionStatus !== "connected") return;
    const p = wr.takePatch();
    p && Le.sendPatch(p);
  }
  function $a() {
    if (!s(d) || !Le) return;
    const p = PE(
      {
        clientId: Le.profile.clientId,
        claims: Le.ownClaims
      },
      Ba
    ), C = JSON.stringify(p);
    C !== ja && (ja = C, s(d).setPeers(p), m(J, s(J) + 1));
  }
  function jd(p) {
    if (!Le) return;
    const C = Le.ownClaims, U = IE(C, p, Date.now());
    Object.keys(U).length === Object.keys(C).length && Object.keys(U).every((Ee) => Ee in C) || (Le.setClaims(U), $a());
  }
  function yo() {
    !s(d) || !s(rr) || !s(ls) || s(d).setViewportOffsets(j8(s(ls), s(rr)));
  }
  function z0(p) {
    const C = p.key.startsWith("Arrow") && (p.ctrlKey || p.metaKey || p.altKey), U = p.shiftKey && /^Digit[123]$/.test(p.code);
    (C || U) && yo();
  }
  function el() {
    yo(), s(d)?.zoomToFit();
  }
  let tl = /* @__PURE__ */ F(!1), qr = /* @__PURE__ */ F(null);
  function Ud() {
    if (!s(d) || !s(_e)) {
      m(qr, null);
      return;
    }
    const p = Zl(s(d).pendingFlowchartElements());
    if (!p) {
      m(qr, null);
      return;
    }
    const C = Po(s(_e), p.x + p.width / 2, p.y);
    m(qr, { x: C.x, y: C.y }, !0);
  }
  function L0(p) {
    Am(p) || s(d)?.flowchartSetShape(p);
  }
  const Hd = "Switch shape";
  let Tn = /* @__PURE__ */ F(null);
  function R0(p) {
    if (!s(d) || s(ee)) return;
    const C = R4(p, {
      open: s(Tn) !== null,
      switchable: s(d).canConvertSelection(),
      onBoard: p.target?.matches?.('[role="application"]') ?? !1
    });
    if (C) {
      if (C === "close") {
        di();
        return;
      }
      p.preventDefault(), C === "open" ? s(d).beginConversion() : s(d).convertSelection(null, C === "forward"), bo();
    }
  }
  function bo() {
    if (!s(d) || !s(_e)) return;
    const p = s(d).getSelectedElements(), C = Zl(p);
    if (!C) {
      di();
      return;
    }
    const U = s(d).sharedConversionType(), de = D4(U);
    if (!de.length) {
      di();
      return;
    }
    m(
      Tn,
      {
        ...W4(C, s(_e)),
        current: U,
        types: de
      },
      !0
    );
  }
  function di() {
    s(Tn) && (m(Tn, null), s(d)?.endConversion());
  }
  let wo = 0, nl = !1, ps = "", Wd = 0;
  function rl() {
    wo || (wo = requestAnimationFrame(Zd));
  }
  function Zd() {
    if (wo = 0, !s(d) || !Le) return;
    const p = s(ne) || s(d).linearInProgress() || s(z) !== null;
    if (!p || s(an).length === 0) {
      if (nl && (Le.sendPreviewEnd(), nl = !1, ps = ""), !p) return;
    } else if (Le.connectionStatus === "connected" && performance.now() - Wd >= Math.max(ME(ps.length), i7(s(an).length))) {
      const C = s(d).gestureElements(), U = JSON.stringify(C);
      C.length > 0 && U !== ps && (Le.sendPreview(C), nl = !0, ps = U, Wd = performance.now());
    }
    wo = requestAnimationFrame(Zd);
  }
  function Kd(p) {
    if (!s(d) || !p.elements?.length && !p.order?.length) return;
    const C = wr.withPictures(p.elements ?? []), U = p.order ? { elements: C, order: p.order } : { elements: C }, de = { type: "osidraw", version: 1, elements: U.elements ?? [] };
    U.order && (de.order = U.order), s(d).applyRemotePatch(JSON.stringify(de)) && (m(S, !0), en(), wr.adoptRemote(U), e.onSceneChange?.(
      U.order?.length ? s(d).exportJson() : BE(U),
      "remote"
    ), xr(), vs());
  }
  async function ol() {
    if (e.fetchLatest) {
      if (il) {
        sl = !0;
        return;
      }
      il = !0;
      try {
        do {
          sl = !1;
          let p;
          try {
            p = await e.fetchLatest();
          } catch {
            return;
          }
          Kd({ elements: p });
        } while (sl);
      } finally {
        il = !1;
      }
    }
  }
  let il = !1, sl = !1, fi = null;
  function al() {
    return typeof window < "u" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function hi() {
    const p = s(rr)?.getBoundingClientRect();
    return { width: p?.width ?? 0, height: p?.height ?? 0 };
  }
  function F0(p) {
    p.key === "Enter" && !p.metaKey && !p.ctrlKey && !p.altKey && Za(p.target) === "board" && (q = !0, setTimeout(() => q = !1));
  }
  function D0() {
    if (!s(d)) return;
    const p = Zl(s(d).getSelectedElements());
    if (!p) return;
    ae = s(d).cameraTarget;
    const C = V8(p, hi(), s(d).camera);
    ke?.cancel(), ke = Vl(s(d).camera, C, (U) => As(s(d), U), { reducedMotion: al(), source: s(d) });
  }
  function N0() {
    if (!s(d) || !ae) return;
    const p = ae;
    ae = null, ke?.cancel(), ke = Vl(s(d).camera, p, (C) => As(s(d), C), { reducedMotion: al(), source: s(d) });
  }
  function ll() {
    return s(d) ? JSON.parse(s(d).exportJson()).elements ?? [] : [];
  }
  function gs(p, C = {}) {
    if (!s(d)) return;
    m(be, Math.min(Math.max(p, 0), Math.max(s(ue).length - 1, 0)), !0);
    const U = s(ue)[s(be)];
    Ne?.cancel(), U?.bounds && (Ne = cl(Kl(U.bounds, hi(), Gl), { instant: C.instant })), Le && Le.sendPresent(U?.frameId ?? null);
  }
  function cl(p, C = {}) {
    if (!s(d)) return null;
    const U = J8(s(d).camera, p, hi());
    return Vl(s(d).camera, p, (de) => As(s(d), de), {
      durationMs: U.durationMs,
      path: U.at,
      reducedMotion: C.instant || al(),
      source: s(d),
      onDone: C.onDone
    });
  }
  function vs() {
    s(kt) && m(_n, ql(ll()).filter((p) => p.frameId), !0);
  }
  function Jd() {
    m(kt, !0), vs();
  }
  let ul = null;
  function B0(p) {
    const C = s(_n).find((U) => U.frameId === p)?.bounds;
    C && (ul?.cancel(), ul = cl(Kl(C, hi(), Gl)));
  }
  function j0(p) {
    s(d) && (s(d).setPresentationPath(p), vs());
  }
  function dl(p) {
    gs(X8(p, s(be), s(ue).length));
  }
  async function ms() {
    if (!(!s(d) || s(ee))) {
      s(Ce) && (m(Ce, !1), qe?.cancel()), m(ue, ql(ll()), !0), tt = {
        camera: s(d).camera,
        tool: s(E),
        toolLocked: s(d).getToolLocked()
      }, m(ee, !0), En("laser"), await Hr(), gs(0, { instant: !1 });
      try {
        await as().requestFullscreen?.(), fl = document.fullscreenElement !== null;
      } catch {
      }
    }
  }
  let fl = !1, Er = /* @__PURE__ */ F(null), hl = "";
  function U0() {
    s(ee) && fl && !document.fullscreenElement && pl();
  }
  async function pl() {
    if (!s(ee)) return;
    Ne?.cancel(), m(ee, !1), m(ue, [], !0), m(Er, null), hl = "";
    const p = tt;
    if (tt = null, s(d) && p && (As(s(d), p.camera), En(p.tool), s(d).getToolLocked() !== p.toolLocked && s(d).setToolLocked(p.toolLocked)), Le && Le.sendPresentEnd(), fl = !1, document.fullscreenElement)
      try {
        await document.exitFullscreen();
      } catch {
      }
  }
  function H0(p) {
    const C = p.find((U) => U.presenting !== void 0) ?? null;
    if (m(
      ze,
      C ? {
        name: C.name,
        presenting: C.presenting ?? null
      } : null,
      !0
    ), !s(ze)) {
      m(Ce, !1);
      return;
    }
    s(Ce) && Vd(s(ze).presenting);
  }
  function Vd(p) {
    if (!s(d)) return;
    const C = ql(ll()).find((U) => U.frameId === p);
    C?.bounds && (qe?.cancel(), Xe = !0, qe = cl(Kl(C.bounds, hi(), Gl), {
      onDone: () => {
        Xe = !1;
      }
    }));
  }
  function W0() {
    m(Ce, !s(Ce)), s(Ce) && s(ze) ? Vd(s(ze).presenting) : qe?.cancel();
  }
  function Z0(p) {
    if (!s(ee) && !s(Ce) || p.key === "Tab") return !1;
    if (s(ee)) {
      const { action: C, typed: U } = t4(p.key, hl);
      return hl = U, p.preventDefault(), p.stopPropagation(), C === "exit" ? pl() : C === "black" || C === "white" ? m(Er, s(Er) === C ? null : C, !0) : C && s(Er) ? m(Er, null) : typeof C == "object" && C ? gs(C.goto) : C && dl(C), !0;
    }
    return p.key !== "Escape" ? !1 : (p.preventDefault(), p.stopPropagation(), m(Ce, !1), qe?.cancel(), !0);
  }
  function K0() {
    s(ee) && gs(s(be), { instant: !0 });
  }
  Ut(() => {
    m(v, e.theme ?? J4(localStorage), !0), m(w, G4(localStorage), !0), m(b, Y4(localStorage), !0), m(k, Q4(localStorage), !0), m(P, nx(localStorage), !0), m(re, G8(localStorage), !0), m(At, P6(localStorage), !0), s(d)?.setObjectsSnap(s(k)), s(d)?.setDynamicSize(s(P)), m(g, Gh(s(v), Pd()), !0), as().classList.toggle("dark", s(g) === "dark");
    const p = Lm(getComputedStyle(as()), void 0, s(w));
    m(h, p.theme, !0), m(x, p.ink, !0);
    const C = window.matchMedia("(prefers-color-scheme: dark)"), U = () => {
      s(v) === "system" && ci();
    };
    return C.addEventListener("change", U), r() && (l() && !oe && Ep(rc(), r()), wr.reset(e.scene.toArray()), !a() && l() && (async () => {
      const de = await FE({
        browser: a(),
        slug: r(),
        location: window.location,
        secret: null
      });
      if (de === null) {
        m($t, !0);
        return;
      }
      await Yd(de);
    })()), () => {
      Gt = !0, C.removeEventListener("change", U), fi && clearTimeout(fi), ai?.(), kd?.(), Sd?.(), xd?.(), Ed?.(), Td?.(), Le?.disconnect();
    };
  });
  let Gd = null, qd = null;
  function J0() {
    return Gd ??= new Promise((p) => {
      qd = p;
    }), Gd;
  }
  async function Yd(p) {
    if (ss || Gt || (ss = !0, s(d) || await J0(), Gt) || (yt && await yt, Gt)) return;
    const C = await y1(p);
    if (!Gt) {
      if (s(d)) {
        const { elements: U } = JSON.parse(s(d).exportJson());
        wr.reset(U);
      }
      Le = new CE(r(), C), bt && Le.setProfile(bt);
      {
        const { name: U, color: de, shape: Ee } = Le.profile;
        m(te, { name: U, color: de, shape: Ee }, !0);
      }
      ai = Le.onPeers((U) => {
        s(d) && OE(s(an), U, s(d).peerLaser.bind(s(d))), m(an, U, !0);
      }), kd = Le.onPeerState((U) => {
        Ba = U, $a(), H0(U);
      }), s(d) && jd(s(d).getSelectedElements().map((U) => U.id)), Le.setSceneSync({
        inventory: () => (hs(), wr.inventory()),
        missing: (U) => (hs(), wr.missing(U))
      }), Sd = Le.onStatus((U) => {
        const de = U === "connected" && Qt.everConnected;
        s(xn) === "connecting" && U === "disconnected" && (Qt.everFailed = !0), U === "connected" && (Qt.everConnected = !0), m(xn, U, !0), U === "connected" && (hs(), de && ol(), U === "connected" && !fi && (fi = setTimeout(
          () => {
            fi = null, s(an).length > mo && ol();
          },
          5e3
        )));
      }), xd = Le.onRemotePatch(Kd), Ed = Le.onJoin((U, de) => {
        e.onPeerJoined && (async () => {
          try {
            await e.onPeerJoined();
          } catch {
          }
          de && Le?.sendStored(U);
        })();
      }), Td = Le.onStored(() => {
        ol();
      }), Le.connect();
    }
  }
  ht(() => {
    const p = c();
    if (a()) {
      if (!p || !r()) {
        m($t, !0);
        return;
      }
      m($t, !1), !(Vr !== null && JE(Vr, p)) && (Vr = p, Yd(p));
    }
  }), oi(() => {
    li && cancelAnimationFrame(li), pi && cancelAnimationFrame(pi), wo && cancelAnimationFrame(wo), Ne?.cancel(), qe?.cancel(), ul?.cancel(), Te.clear(), Le?.disconnect();
  });
  function V0(p) {
    s(Ce) && !Xe && m(Ce, !1), s(z) && m(J, s(J) + 1), Ua = p, m(_e, p, !0), s(tl) && Ud(), s(Tn) && bo(), !li && (li = requestAnimationFrame(() => {
      li = 0;
      const C = Ua;
      Ua = null, C && (m(Me, Kh(C.scale), !0), m(Be, s(d)?.contentInView() ?? !0, !0), xr());
    }));
  }
  let pi = 0, gl = null, _s = { x: Number.NaN, y: Number.NaN }, ys = /* @__PURE__ */ F(null), Xd = !1, vl = null;
  function G0(p) {
    const C = p.currentTarget;
    if (!C) return;
    const U = C.getBoundingClientRect(), de = p.clientX - U.left, Ee = p.clientY - U.top;
    if (vl = { x: de, y: Ee }, Xd = p.buttons !== 0, qa = { x: de, y: Ee }, Le && s(_e)) {
      const He = Lc(s(_e), de, Ee);
      gl = { x: He.x, y: He.y };
    }
    pi || (pi = requestAnimationFrame(() => {
      pi = 0;
      const He = vl;
      if (vl = null, He && s(d)) {
        m(ys, s(d).hoverCursor(He.x, He.y), !0);
        const Ye = !Xd && s(E) === "select" && s(kr).length > 0 ? Bd(He.x, He.y) : null;
        m(ui, Ye && Ye.id !== s(Sr) ? Ye.id : null, !0), s(ui) && m(ys, "pointer");
      }
      const mt = gl;
      if (gl = null, !mt || !Le) return;
      const Cn = 0.5 / (s(_e)?.scale || 1);
      Math.abs(mt.x - _s.x) < Cn && Math.abs(mt.y - _s.y) < Cn || (_s = mt, Le.sendCursor(mt.x, mt.y, s(E) === "laser" ? "laser" : "pointer", s(ne)));
    }));
  }
  function ml(p, C) {
    if (!Le || !s(_e) || s(E) !== "laser") return;
    const U = p.currentTarget;
    if (!U) return;
    const de = U.getBoundingClientRect(), Ee = Lc(s(_e), p.clientX - de.left, p.clientY - de.top);
    _s = Ee, Le.sendCursor(Ee.x, Ee.y, "laser", C);
  }
  function q0() {
    m(ys, null), m(ui, null);
  }
  let _l = /* @__PURE__ */ F(null);
  function Qd() {
    s(d) && Ki("drawing.osidraw", new Blob([s(d).exportJson()], { type: "application/json" }));
  }
  function Y0(p) {
    const C = br(p);
    if (e.themeRoot && !e.themeRoot.contains(C) || Yh(C)) return;
    const U = p.metaKey || p.ctrlKey, de = p.key.toLowerCase(), Ee = vx(p, s(ee), Za(C));
    if (p.key === "Escape")
      Te.stop(), m(Sr, null);
    else {
      if (hx(C))
        return;
      U && p.shiftKey && de === "e" ? (p.preventDefault(), m(dt, !0)) : U && de === "o" ? (p.preventDefault(), m(_t, !0), queueMicrotask(() => s(_l)?.openFile())) : U && de === "s" ? (p.preventDefault(), Qd()) : Ee ? X0(Ee, p) : !U && p.key === "?" && (p.preventDefault(), m(Ct, !0));
    }
  }
  function X0(p, C) {
    switch (C.preventDefault(), p) {
      case "snap":
        Ja();
        break;
      case "grid":
        Ka({ enabled: !s(b).enabled });
        break;
      case "zen":
        Va();
        break;
      case "copyAsPng":
        Cd("png");
        break;
      case "present":
        ms();
        break;
      case "palette":
        m(Ke, !0);
        break;
      default: {
        const U = p;
        throw new Error(`shortcutRegistry: no app shortcut runs "${U}"`);
      }
    }
  }
  function Q0() {
    if (!s(d)) return null;
    const p = qh(s(d).getSelectedElements(), s(d).selectionLocked(), s(d).selectionIsGroup());
    return p && {
      can: s(K),
      element: p,
      switchable: s(d).canConvertSelection()
    };
  }
  const $0 = () => ({
    setTool: En,
    insertShape: E0,
    insertFigure: T0,
    zoomIn: () => s(d)?.zoomIn(),
    zoomOut: () => s(d)?.zoomOut(),
    zoomReset: () => s(d)?.zoomReset(),
    zoomToFit: el,
    zoomToFitSelectionInViewport: () => {
      yo(), s(d)?.zoomToFitSelectionInViewport();
    },
    zoomToFitSelection: () => {
      yo(), s(d)?.zoomToFitSelection();
    },
    pickTheme: Id,
    toggleGrid: () => Ka({ enabled: !s(b).enabled }),
    toggleObjectsSnap: Ja,
    toggleFocusMode: zd,
    toggleZenMode: Va,
    openExport: () => m(dt, !0),
    openTemplates: () => m(pe, !0),
    openMermaid: () => m(wt, !0),
    enterPresent: () => {
      ms();
    },
    openPath: Jd,
    presets: op(s(At)).map((p) => ({ id: p.id, name: p.name })),
    applyStylePreset: i0,
    selection: Q0(),
    run: (p) => {
      s(d) && (p(s(d)), en());
    },
    applyStyle: _o,
    openPicker: (p) => m(X, p, !0),
    openShapeSwitch: () => {
      s(d)?.beginConversion(), bo();
    },
    copyStyles: Wa,
    stepFontSize: Ad,
    vectorize: (p) => m(Ht, p, !0)
  }), e_ = /* @__PURE__ */ Y(() => s(Ke) ? o6($0()) : []);
  var ir = XM();
  Je("keydown", sn, Y0), Je("resize", sn, K0), Je("fullscreenchange", Lv, U0);
  let $d, ef;
  var tf = I(ir);
  {
    var t_ = (p) => {
      {
        const C = (Ee) => {
          var He = un(), mt = Fe(He);
          {
            var Cn = (Ye) => {
              {
                let Rt = /* @__PURE__ */ Y(() => l() ? s(ut) : void 0);
                Ze(
                  TT(Ye, {
                    get engine() {
                      return s(d);
                    },
                    get formFactor() {
                      return s(B);
                    },
                    get themePreference() {
                      return s(v);
                    },
                    get canvasBackground() {
                      return s(w);
                    },
                    get grid() {
                      return s(b);
                    },
                    get objectsSnap() {
                      return s(k);
                    },
                    get dynamicSize() {
                      return s(P);
                    },
                    get focusModeEnabled() {
                      return s(re);
                    },
                    onPickTheme: Id,
                    onPickCanvasBackground: u0,
                    onPickGrid: Ka,
                    onToggleObjectsSnap: Ja,
                    onToggleDynamicSize: d0,
                    onToggleFocusMode: zd,
                    onOpenExport: () => m(dt, !0),
                    onOpenMermaid: () => m(wt, !0),
                    onOpenTemplates: () => m(pe, !0),
                    get onOpenShare() {
                      return s(Rt);
                    },
                    onOpenShortcuts: () => m(Ct, !0),
                    onOpenPresent: () => {
                      ms();
                    },
                    onOpenPath: Jd,
                    onOpenClear: () => m(ve, !0),
                    onClose: () => m(_t, !1)
                  }),
                  (Cr) => m(_l, Cr),
                  () => s(_l)
                );
              }
            };
            j(mt, (Ye) => {
              s(_t) && Ye(Cn);
            });
          }
          A(Ee, He);
        };
        let U = /* @__PURE__ */ Y(() => l() ? s(ut) : void 0), de = /* @__PURE__ */ Y(() => s(B) === "phone");
        aT(p, {
          get title() {
            return n();
          },
          get status() {
            return o();
          },
          get live() {
            return s(n0);
          },
          get shared() {
            return u();
          },
          onToggleMenu: () => m(_t, !s(_t)),
          get onOpenShare() {
            return s(U);
          },
          onOpenShortcuts: () => m(Ct, !0),
          get toolbarWidth() {
            return s(D);
          },
          get phone() {
            return s(de);
          },
          onPlan: (Ee) => m(W, Ee, !0),
          menu: C,
          $$slots: { menu: !0 }
        });
      }
    };
    j(tf, (p) => {
      s(ee) || p(t_);
    });
  }
  var Tr = y(tf, 2), nf = I(Tr);
  xm(nf, {
    get scene() {
      return e.scene;
    },
    get theme() {
      return s(h);
    },
    get defaultStroke() {
      return s(x);
    },
    get ariaLabel() {
      return i();
    },
    onSceneChange: O0,
    onCameraChange: V0,
    onReady: (p) => {
      m(d, p), qd?.(), m(_e, p.camera, !0), m(Me, Kh(p.camera.scale), !0), p.setGrid(s(b)), p.setObjectsSnap(s(k)), p.setDynamicSize(s(P)), m(se, p.styleRevision(), !0), xr(), ja = "", $a(), e.onReady?.(p);
    },
    onToolChange: (p) => {
      m(E, p, !0), en(), p === "image" && _0(), p === "embed" && m(Ya, !0);
    },
    onSelectionChange: (p) => {
      m(N, p.length, !0), m(X, null), en(), jd(p), s(Tn) && s(d)?.canConvertSelection() ? bo() : di();
    },
    onNotice: (p) => Gr(LA[p]),
    onRequestTextEdit: (p) => {
      m(z, p, !0), q && (q = !1, s(re) && D0()), Le && rl();
    },
    onRequestFrameRename: (p) => {
      m(H, p, !0);
    },
    onContextMenu: (p, C) => {
      s(d) && m(
        et,
        {
          x: p.x,
          y: p.y,
          element: C === "canvas" ? null : qh(s(d).getSelectedElements(), s(d).selectionLocked(), s(d).selectionIsGroup(), s(d).selectionStyle()),
          // The board menu's "Unlock all", on its oracle's predicate: nothing selected and
          // something locked (`actionElementLock.ts@1118751f:166-171`).
          unlockAll: C === "canvas" && s(d).canUnlockAll()
        },
        !0
      );
    },
    onToolLockChange: (p) => {
      m(M, p, !0);
    },
    onFlowchartCreatingChange: (p) => {
      m(tl, p, !0), p ? Ud() : m(qr, null);
    },
    onPointerDown: C0,
    onPointerMove: A0,
    onPointerUp: P0
  });
  var rf = y(nf, 2);
  {
    var n_ = (p) => {
      var C = HM(), U = le(C);
      V(() => {
        R(U, "d", s(me)), R(U, "fill", s(g) === "dark" ? "rgba(255, 255, 255, 0.3)" : "rgba(0, 0, 0, 0.2)");
      }), A(p, C);
    };
    j(rf, (p) => {
      s(me) && p(n_);
    });
  }
  var of = y(rf, 2);
  {
    var r_ = (p) => {
      var C = WM(), U = Fe(C);
      let de;
      var Ee = y(U, 2);
      let He;
      var mt = y(Ee, 2);
      let Cn;
      var Ye = y(mt, 2);
      let Rt;
      V(() => {
        de = it(U, "", de, {
          top: "0",
          left: "0",
          right: "0",
          height: `${s(at).top}px`
        }), He = it(Ee, "", He, {
          top: `${s(at).bottom}px`,
          left: "0",
          right: "0",
          bottom: "0"
        }), Cn = it(mt, "", Cn, {
          top: `${s(at).top}px`,
          left: "0",
          width: `${s(at).left}px`,
          height: `${s(at).height}px`
        }), Rt = it(Ye, "", Rt, {
          top: `${s(at).top}px`,
          left: `${s(at).right}px`,
          right: "0",
          height: `${s(at).height}px`
        });
      }), A(p, C);
    };
    j(of, (p) => {
      s(at) && p(r_);
    });
  }
  var sf = y(of, 2);
  De(sf, 17, () => s(Xt), (p) => p.id, (p, C) => {
    var U = ZM();
    let de;
    var Ee = le(U, !0);
    V(() => {
      de = it(U, "", de, { left: `${s(C).x}px`, top: `${s(C).y}px` }), ce(Ee, s(C).step);
    }), A(p, U);
  });
  var af = y(sf, 2);
  {
    var o_ = (p) => {
      Vh(p, {
        label: "Flowchart node shape",
        keyHints: !0,
        get x() {
          return s(qr).x;
        },
        get y() {
          return s(qr).y;
        },
        onChoose: L0
      });
    };
    j(af, (p) => {
      s(tl) && s(qr) && p(o_);
    });
  }
  var i_ = y(af, 2);
  {
    var s_ = (p) => {
      Vh(p, {
        label: Hd,
        below: !0,
        get x() {
          return s(Tn).x;
        },
        get y() {
          return s(Tn).y;
        },
        get current() {
          return s(Tn).current;
        },
        get types() {
          return s(Tn).types;
        },
        onChoose: (C) => {
          s(d)?.convertSelection(C), bo();
        }
      });
    };
    j(i_, (p) => {
      s(Tn) && p(s_);
    });
  }
  Ze(Tr, (p) => m(rr, p), () => s(rr));
  var gi = y(Tr, 2);
  Ze(gi, (p) => m(Ga, p), () => s(Ga));
  var lf = y(gi, 2);
  De(lf, 17, () => s(kr), (p) => p.id, (p, C) => {
    var U = JM(), de = Fe(U);
    let Ee;
    var He = I(de);
    HS(He, (Ye, Rt) => w0?.(Ye, Rt), () => s(C).id);
    var mt = y(de, 2);
    {
      var Cn = (Ye) => {
        var Rt = KM();
        let Cr;
        V(() => Cr = it(Rt, "", Cr, {
          left: `${s(C).x + s(C).width / 2}px`,
          top: `${s(C).y + s(C).height / 2}px`
        })), A(Ye, Rt);
      };
      j(mt, (Ye) => {
        s(C).id === s(ui) && Ye(Cn);
      });
    }
    V(
      (Ye, Rt, Cr, I_) => {
        Ee = xe(de, 1, "embed-frame", null, Ee, { active: s(C).id === s(Sr) }), it(de, Ye), R(He, "src", Rt), R(He, "srcdoc", s(C).srcdoc), R(He, "sandbox", Cr), R(He, "referrerpolicy", L6), R(He, "allow", R6), it(He, I_);
      },
      [
        () => `${j6(s(C))};--embed-scale:${s(C).scale}`,
        () => s(C).srcdoc ? void 0 : F6(s(C), k0),
        () => z6(s(C)),
        () => U6(s(C))
      ]
    ), A(p, U);
  });
  var cf = y(lf, 2);
  {
    var a_ = (p) => {
      var C = VM(), U = le(C, !0);
      V(() => ce(U, s(cs))), A(p, C);
    };
    j(cf, (p) => {
      s(cs) && p(a_);
    });
  }
  var uf = y(cf, 2);
  {
    var l_ = (p) => {
      const C = /* @__PURE__ */ Y(() => s(ds));
      ip(p, {
        get engine() {
          return s(d);
        },
        get initial() {
          return s(C).url;
        },
        onInsert: (U) => {
          s(d)?.setEmbedUrl(s(C).id, U) && xr();
        },
        onClose: () => {
          m(ds, null);
        }
      });
    }, c_ = (p) => {
      ip(p, {
        get engine() {
          return s(d);
        },
        onInsert: x0,
        onClose: () => {
          m(Ya, !1), s(E) === "embed" && En("select");
        }
      });
    };
    j(uf, (p) => {
      s(ds) ? p(l_) : s(Ya) && p(c_, 1);
    });
  }
  var df = y(uf, 2);
  {
    var u_ = (p) => {
      {
        let C = /* @__PURE__ */ Y(() => s(B) === "phone");
        HT(p, {
          get phone() {
            return s(C);
          },
          get collaboration() {
            return l();
          }
        });
      }
    };
    j(df, (p) => {
      s(Q) && p(u_);
    });
  }
  var ff = y(df, 2);
  TM(ff, {
    get peers() {
      return s(an);
    },
    get camera() {
      return s(_e);
    }
  });
  var hf = y(ff, 2);
  {
    var d_ = (p) => {
      zM(p, {
        get title() {
          return n();
        },
        get profile() {
          return Ue;
        },
        onJoin: St
      });
    };
    j(hf, (p) => {
      s(ye) && p(d_);
    });
  }
  var pf = y(hf, 2);
  {
    var f_ = (p) => {
      {
        let C = /* @__PURE__ */ Y(() => s(B) === "phone");
        MM(p, {
          get profile() {
            return s(te);
          },
          get phone() {
            return s(C);
          },
          onDone: Wt,
          get open() {
            return s(fe);
          },
          set open(U) {
            m(fe, U, !0);
          }
        });
      }
    };
    j(pf, (p) => {
      s(te) && !s(ee) && !s(ge) && p(f_);
    });
  }
  var gf = y(pf, 2);
  {
    var h_ = (p) => {
      var C = GM(), U = I(C);
      {
        var de = (He) => {
          XC(He, {
            get summary() {
              return s(Z);
            },
            get can() {
              return s(K);
            },
            get engine() {
              return s(d);
            },
            get themeMode() {
              return s(g);
            },
            onApply: _o,
            onPreview: Ha,
            run: (mt) => {
              s(d) && (mt(s(d)), en());
            }
          });
        };
        j(U, (He) => {
          s(K).visible && He(de);
        });
      }
      var Ee = y(U, 2);
      $T(Ee, {
        get active() {
          return s(E);
        },
        onSelect: En
      }), A(p, C);
    };
    j(gf, (p) => {
      !s(ee) && s(B) === "phone" && p(h_);
    });
  }
  var vf = y(gf, 2);
  {
    var p_ = (p) => {
      RT(p, {
        get active() {
          return s(E);
        },
        get toolLocked() {
          return s(M);
        },
        get zenMode() {
          return s(ge);
        },
        onSelect: En,
        onWidth: (C) => m(D, C, !0),
        onToggleToolLock: () => {
          s(d) && (s(d).setToolLocked(!s(d).getToolLocked()), m(M, s(d).getToolLocked(), !0));
        }
      });
    };
    j(vf, (p) => {
      !s(ee) && s(B) !== "phone" && p(p_);
    });
  }
  var mf = y(vf, 2);
  {
    var g_ = (p) => {
      var C = un(), U = Fe(C);
      {
        var de = (He) => {
          oA(He, {
            get summary() {
              return s(Z);
            },
            get can() {
              return s(K);
            },
            get engine() {
              return s(d);
            },
            get themeMode() {
              return s(g);
            },
            onApply: _o,
            onPreview: Ha,
            run: (mt) => {
              s(d) && (mt(s(d)), en());
            }
          });
        }, Ee = (He) => {
          yA(He, {
            get summary() {
              return s(Z);
            },
            get can() {
              return s(K);
            },
            get engine() {
              return s(d);
            },
            get themeMode() {
              return s(g);
            },
            get openPicker() {
              return s(X);
            },
            get builtinPresets() {
              return $m;
            },
            get userPresets() {
              return s(At);
            },
            onApplyPreset: (mt) => _o(mt.style),
            onSavePreset: s0,
            onRenamePreset: a0,
            onDeletePreset: l0,
            onOpenPicker: (mt) => m(X, mt, !0),
            onApply: _o,
            onPreview: Ha,
            run: (mt) => {
              s(d) && (mt(s(d)), en());
            }
          });
        };
        j(U, (He) => {
          s(B) === "tablet" ? He(de) : He(Ee, -1);
        });
      }
      A(p, C);
    }, v_ = /* @__PURE__ */ Y(() => s(G) && !s(ee) && Do("inspector", s(ge)) && s(B) !== "phone");
    j(mf, (p) => {
      s(v_) && p(g_);
    });
  }
  var _f = y(mf, 2);
  {
    var m_ = (p) => {
      BA(p, {
        get engine() {
          return s(d);
        },
        get zoom() {
          return s(Me);
        },
        get contentVisible() {
          return s(Be);
        },
        get zenMode() {
          return s(ge);
        },
        onFit: el
      });
    };
    j(_f, (p) => {
      !s(ee) && s(B) !== "phone" && p(m_);
    });
  }
  var yf = y(_f, 2);
  {
    var __ = (p) => {
      DT(p, {
        get href() {
          return T;
        }
      });
    };
    j(yf, (p) => {
      T && !s(ee) && !s(ge) && s(B) !== "phone" && p(__);
    });
  }
  var bf = y(yf, 2);
  {
    var y_ = (p) => {
      var C = qM();
      O("click", C, Va), A(p, C);
    }, b_ = /* @__PURE__ */ Y(() => s(ge) && !s(ee) && Do("exitZenMode", s(ge)));
    j(bf, (p) => {
      s(b_) && p(y_);
    });
  }
  var wf = y(bf, 2);
  {
    var w_ = (p) => {
      E4(p, {
        get stops() {
          return s(_n);
        },
        onVisit: B0,
        onReorder: j0,
        onPresent: () => {
          ms();
        },
        onClose: () => m(kt, !1)
      });
    }, k_ = /* @__PURE__ */ Y(() => s(kt) && !s(ee) && Do("pathPanel", s(ge)));
    j(wf, (p) => {
      s(k_) && p(w_);
    });
  }
  var kf = y(wf, 2);
  {
    var S_ = (p) => {
      var C = YM();
      let U;
      V(() => U = xe(C, 1, "present-blank", null, U, { white: s(Er) === "white" })), O("click", C, () => m(Er, null)), A(p, C);
    };
    j(kf, (p) => {
      s(ee) && s(Er) && p(S_);
    });
  }
  var Sf = y(kf, 2);
  {
    var x_ = (p) => {
      i4(p, {
        get index() {
          return s(be);
        },
        get count() {
          return s(ue).length;
        },
        onPrev: () => dl("prev"),
        onNext: () => dl("next"),
        onExit: () => {
          pl();
        }
      });
    }, E_ = (p) => {
      A4(p, {
        get name() {
          return s(ze).name;
        },
        get following() {
          return s(Ce);
        },
        onToggle: W0
      });
    };
    j(Sf, (p) => {
      s(ee) ? p(x_) : s(ze) && p(E_, 1);
    });
  }
  var xf = y(Sf, 2);
  {
    var T_ = (p) => {
      var C = un(), U = Fe(C);
      Sh(U, () => s(z).id, (de) => {
        {
          let Ee = /* @__PURE__ */ Y(() => s(se) + s(J));
          UA(de, {
            get engine() {
              return s(d);
            },
            get request() {
              return s(z);
            },
            get revision() {
              return s(Ee);
            },
            onInput: () => {
              Le && rl();
            },
            onSave: Qd,
            onDone: (He) => {
              m(z, null), N0(), He && (Ie = !0, setTimeout(() => Ie = !1)), en();
            }
          });
        }
      }), A(p, C);
    };
    j(xf, (p) => {
      s(z) && s(d) && p(T_);
    });
  }
  var Ef = y(xf, 2);
  {
    var C_ = (p) => {
      var C = un(), U = Fe(C);
      Sh(U, () => s(H).id, (de) => {
        WA(de, {
          get engine() {
            return s(d);
          },
          get request() {
            return s(H);
          },
          onDone: () => m(H, null)
        });
      }), A(p, C);
    };
    j(Ef, (p) => {
      s(H) && s(d) && p(C_);
    });
  }
  var A_ = y(Ef, 2);
  {
    var P_ = (p) => {
      yM(p, {
        get engine() {
          return s(d);
        },
        get slug() {
          return r();
        },
        get peers() {
          return s(an);
        },
        get connectionStatus() {
          return s(xn);
        },
        get secret() {
          return c();
        },
        get profile() {
          return s(te);
        },
        get named() {
          return s($);
        },
        onProfile: Wt,
        get onShareLive() {
          return e.onShareLive;
        },
        get paletteCommands() {
          return s(e_);
        },
        get paletteRecentId() {
          return s(ft);
        },
        onPaletteRun: (C) => m(ft, C, !0),
        onCopyStyles: Wa,
        onCopyToClipboard: (C) => {
          Cd(C);
        },
        onFit: el,
        onEditEmbedLink: (C) => {
          const U = s(kr).find((de) => de.id === C)?.url;
          U && m(ds, { id: C, url: U }, !0);
        },
        onInsertMermaid: (C) => {
          if (!s(d)) return;
          const U = or();
          s(d).insertJson(Uc(C), s(d).screenToWorld(U.x, U.y)) && (yo(), s(d).zoomToFitSelectionInViewport());
        },
        onInsertTemplate: (C) => {
          if (!s(d)) return;
          const U = or();
          s(d).pasteJson(C, s(d).screenToWorld(U.x, U.y));
        },
        get menu() {
          return s(et);
        },
        set menu(C) {
          m(et, C, !0);
        },
        get showMainMenu() {
          return s(_t);
        },
        set showMainMenu(C) {
          m(_t, C, !0);
        },
        get showExport() {
          return s(dt);
        },
        set showExport(C) {
          m(dt, C, !0);
        },
        get showMermaid() {
          return s(wt);
        },
        set showMermaid(C) {
          m(wt, C, !0);
        },
        get showTemplates() {
          return s(pe);
        },
        set showTemplates(C) {
          m(pe, C, !0);
        },
        get showShare() {
          return s(we);
        },
        set showShare(C) {
          m(we, C, !0);
        },
        get showShortcuts() {
          return s(Ct);
        },
        set showShortcuts(C) {
          m(Ct, C, !0);
        },
        get showClear() {
          return s(ve);
        },
        set showClear(C) {
          m(ve, C, !0);
        },
        get showPalette() {
          return s(Ke);
        },
        set showPalette(C) {
          m(Ke, C, !0);
        },
        get vectorizeId() {
          return s(Ht);
        },
        set vectorizeId(C) {
          m(Ht, C, !0);
        }
      });
    };
    j(A_, (p) => {
      s(ee) || p(P_);
    });
  }
  Ze(ir, (p) => m(ls, p), () => s(ls)), V(() => {
    $d = xe(ir, 1, "draw-chrome", null, $d, {
      phone: s(B) === "phone",
      tablet: s(B) === "tablet",
      "toolbar-row": s(W).toolbarOwnRow
    }), ef = it(ir, "", ef, { cursor: s(ys) ?? s(r0) }), R(gi, "accept", X6);
  }), Je(
    "keydown",
    ir,
    (p) => {
      F0(p), Z0(p) || (c0(p), R0(p)), z0(p);
    },
    !0
  ), Je("dragover", ir, p0), Je("drop", ir, g0), Je("paste", ir, v0, !0), O("pointermove", Tr, G0), Je("mouseleave", Tr, q0), Je(
    "pointerdown",
    Tr,
    (p) => {
      p.target.closest?.(`[aria-label="${Hd}"]`) || di(), m(ne, !0), ml(p, !0);
    },
    !0
  ), O("pointerup", Tr, (p) => {
    m(ne, !1), ml(p, !1);
  }), Je("pointercancel", Tr, (p) => {
    m(ne, !1), ml(p, !1);
  }), O(
    "change",
    // The engine is up: the live link, waiting for it, may go.
    // Known from the start rather than from the first pan: the cursor we send and
    // the peers' cursors we draw are both placed with it, and without it ours was
    // never sent and theirs sat at the corner until someone moved the camera.
    // The arrow key again keeps the tool and moves the next arrow's type.
    // "canvas" opens the board menu even when a selection is kept from before this
    // right-click (a right-click never clears it) — the menu kind is the hit's own,
    // not read back off whatever is still selected.
    // The board menu's "Unlock all", on its oracle's predicate: nothing selected and
    // something locked (`actionElementLock.ts@1118751f:166-171`).
    gi,
    f0
  ), Je("cancel", gi, h0), A(t, ir), Ge();
}
$e(["pointermove", "pointerup", "change", "click"]);
const su = 1 << 20, $M = 10 << 20, G1 = $M / su;
async function q1(t, e) {
  const n = new Blob([t.slice()]).stream().pipeThrough(e);
  return new Uint8Array(await new Response(n).arrayBuffer());
}
const eO = (t) => q1(t, new CompressionStream("gzip")), tO = (t) => q1(t, new DecompressionStream("gzip")), eg = 5, nO = 64 * 1024, Y1 = 1, X1 = 2, Q1 = 10, au = new TextEncoder(), lu = new TextDecoder(), sc = /* @__PURE__ */ Symbol("moved"), rO = (t) => t;
function oO(t) {
  if (!("dataUrl" in t)) return t;
  const e = { ...t };
  return delete e.dataUrl, e;
}
const iO = () => new Lt(413, "drawing_too_large", "the drawing is larger than its online copy holds"), ac = () => new Lt(403, "unreadable", "the online copy does not open with this link's secret"), $1 = (t) => new Lt(502, "bad_response", `the online copy answered with ${t}`);
async function Fs(t) {
  const e = await t.json().catch(() => null);
  return new Lt(
    t.status,
    e?.error?.code ?? "http_error",
    e?.error?.message ?? `the online copy answered ${t.status}`
  );
}
function lc(t) {
  const e = /^"(0|[1-9]\d{0,14})"$/.exec(t ?? "")?.[1];
  if (e === void 0) throw $1(`the ETag ${String(t)}`);
  return Number(e);
}
function sO(t) {
  const e = Number(t ?? "1");
  if (!Number.isInteger(e) || e < 1 || e > G1)
    throw $1(`x-parts ${String(t)}`);
  return e;
}
function tg(t) {
  const e = [];
  for (let n = 0; n < t.byteLength; n += su)
    e.push(t.slice(n, n + su));
  if (e.length > G1) throw iO();
  return e;
}
function e0(t) {
  const e = new Uint8Array(t.reduce((r, o) => r + o.byteLength, 0));
  let n = 0;
  for (const r of t)
    e.set(r, n), n += r.byteLength;
  return e;
}
function ng(...t) {
  return e0(t.map((e) => e instanceof Uint8Array ? e : Uint8Array.from(e)));
}
const rg = () => Array.from(
  crypto.getRandomValues(new Uint8Array(16)),
  (t) => t.toString(16).padStart(2, "0")
).join("");
function aO(t) {
  let e;
  try {
    e = atob(t);
  } catch {
    return null;
  }
  const n = new Uint8Array(e.length);
  for (let r = 0; r < e.length; r++) n[r] = e.charCodeAt(r);
  return n;
}
function lO(t) {
  let e = "";
  for (let n = 0; n < t.byteLength; n += 32768)
    e += String.fromCharCode(...t.subarray(n, n + 32768));
  return btoa(e);
}
function cO(t) {
  const e = t.indexOf(","), n = e > 0 ? t.slice(0, e) : "", r = n.endsWith(";base64") ? aO(t.slice(e + 1)) : null;
  return r === null ? ng([X1], au.encode(t)) : ng([Y1], au.encode(n), [Q1], r);
}
function uO(t) {
  if (t[0] === X1) return lu.decode(t.subarray(1));
  const e = t.indexOf(Q1);
  return t[0] !== Y1 || e < 0 ? null : `${lu.decode(t.subarray(1, e))},${lO(t.subarray(e + 1))}`;
}
function dO(t, ...e) {
  const n = /* @__PURE__ */ new Map();
  for (const { id: r, isDeleted: o } of t) {
    if (o) continue;
    const i = e.map((a) => a.get(r)).find((a) => a !== void 0);
    i !== void 0 && n.set(r, i);
  }
  return n;
}
function fO(t) {
  if (!t || typeof t != "object") return !1;
  const e = t;
  return e.type === "hydrawn-copy" && e.version === 1 && Array.isArray(e.elements) && e.elements.every(
    (n) => n !== null && typeof n == "object" && typeof n.id == "string"
  ) && e.pictures !== null && typeof e.pictures == "object" && Object.values(e.pictures).every((n) => typeof n == "string");
}
function hO(t) {
  return t instanceof Lt ? t.status === 413 ? "too-large" : t.status === 400 || t.status === 403 || t.status === 422 ? "refused" : "retry" : "retry";
}
class pO {
  /** Set while the page is closing: a request of KEEPALIVE_BYTES or less may outlive it. */
  leaving = !1;
  base;
  secret;
  fetch;
  sealing = null;
  token = null;
  /** The copy as last read or written, without pictures; null when it must be read. */
  current = null;
  /** What the store holds as each element's picture, so a save leaves those off. */
  held = new Au();
  /** Element id → picture id, for every picture this page sent or read. */
  pictureOf = /* @__PURE__ */ new Map();
  /** Picture id → its data URL, for every picture the store is known to hold. */
  stored = /* @__PURE__ */ new Map();
  constructor({ slug: e, secret: n, fetch: r }) {
    this.base = `/store/v1/drawings/${e}`, this.secret = n, this.fetch = r ?? ((o, i) => fetch(o, i));
  }
  /** The copy, pictures in, tombstones kept; null when nothing is stored for the drawing. */
  async read() {
    const e = await this.readScene();
    if (e === null) return null;
    const n = [];
    for (const r of e.elements) {
      const o = e.refs.get(r.id), i = o === void 0 ? void 0 : await this.picture(o);
      o !== void 0 && this.pictureOf.set(r.id, o), n.push(i === void 0 ? r : { ...r, dataUrl: i });
    }
    return this.held.note(n), { rev: e.rev, elements: n };
  }
  /** Merges `patch` — this page's own edits — into the copy, its new pictures sent first. */
  async save(e) {
    const n = [], r = /* @__PURE__ */ new Map();
    for (const i of this.held.strip(e.elements)) {
      const { id: a, isDeleted: l, dataUrl: c } = rO(i);
      if (!l && c !== void 0) {
        const u = await this.sendPicture(c);
        this.pictureOf.set(a, u), r.set(a, u);
      }
      n.push(oO(i));
    }
    let o = 0;
    for (let i = 0; i < eg; i++) {
      const a = this.current ?? await this.readScene() ?? { rev: o, elements: [], refs: /* @__PURE__ */ new Map() }, l = iv(a.elements, n).elements, c = e.order === void 0 ? l : sv(l, e.order), u = dO(c, r, this.pictureOf, a.refs), f = await this.writeScene(await this.seal(c, u), a.rev);
      if (f.landed) {
        this.current = { rev: f.rev, elements: c, refs: u }, this.held.note(e.elements);
        return;
      }
      this.current = null, o = f.rev;
    }
    throw new Lt(503, "busy", "other saves kept landing first; this one waits");
  }
  key() {
    return this.sealing ??= y1(this.secret), this.sealing;
  }
  async headers(e = {}) {
    return this.token ??= hE(this.secret), {
      authorization: `Bearer ${await this.token}`,
      "content-type": "application/octet-stream",
      ...e
    };
  }
  async send(e, n) {
    const r = n.body?.byteLength ?? 0;
    try {
      return await this.fetch(`${this.base}${e}`, {
        ...n,
        keepalive: this.leaving && r <= nO
      });
    } catch {
      throw new Lt(503, "store_unreachable", "the online copy could not be reached");
    }
  }
  /**
   * An item's bytes, every part: part 0 says how many there are. MOVED when a later part
   * is not part 0's write — gone, or another ETag — and null when nothing is stored.
   */
  async readItem(e) {
    const n = await this.send(e, { method: "GET" });
    if (n.status === 404) return null;
    if (!n.ok) throw await Fs(n);
    const r = n.headers.get("etag"), o = sO(n.headers.get("x-parts")), i = [new Uint8Array(await n.arrayBuffer())];
    for (let a = 1; a < o; a++) {
      const l = await this.send(`${e}/parts/${a}`, { method: "GET" });
      if (l.status === 404 || l.ok && l.headers.get("etag") !== r) return sc;
      if (!l.ok) throw await Fs(l);
      i.push(new Uint8Array(await l.arrayBuffer()));
    }
    return { bytes: e0(i), etag: r };
  }
  async readScene() {
    for (let e = 0; e < eg; e++) {
      const n = await this.readItem("");
      if (n === sc) continue;
      if (n === null) return null;
      const r = lc(n.etag), o = await this.open(n.bytes), i = { rev: r, elements: o.elements, refs: new Map(Object.entries(o.pictures)) };
      return (this.current === null || r >= this.current.rev) && (this.current = i), i;
    }
    throw new Lt(503, "busy", "the online copy kept changing while it was read");
  }
  async open(e) {
    const n = await kp(await this.key(), e);
    if (n === null) throw ac();
    try {
      const r = JSON.parse(lu.decode(await tO(n)));
      if (fO(r)) return r;
    } catch {
    }
    throw ac();
  }
  async seal(e, n) {
    const r = {
      type: "hydrawn-copy",
      version: 1,
      elements: e,
      pictures: Object.fromEntries(n)
    };
    return wp(await this.key(), await eO(au.encode(JSON.stringify(r))));
  }
  /** Writes the scene on `rev`: landed with its new rev, or beaten by the rev that won. */
  async writeScene(e, n) {
    const r = tg(e), o = { "if-match": String(n) };
    let i = null;
    if (r.length === 1)
      i = await this.send("", {
        method: "PUT",
        headers: await this.headers(o),
        body: r[0]
      });
    else {
      const l = `/staged/${rg()}`, c = { ...o, "x-parts": String(r.length) };
      for (const [u, f] of r.entries()) {
        const d = await this.send(`${l}/parts/${u}`, {
          method: "PUT",
          headers: await this.headers(c),
          body: f
        });
        if (!d.ok) {
          i = d;
          break;
        }
      }
      i ??= await this.send(l, { method: "POST", headers: await this.headers(o) });
    }
    if (i.ok) return { landed: !0, rev: lc(i.headers.get("etag")) };
    const a = await Fs(i);
    if (a.status === 409 && a.code === "conflict")
      return { landed: !1, rev: lc(i.headers.get("etag")) };
    throw a;
  }
  /** Sends a picture the store does not hold yet, under a fresh upload id; its id. */
  async sendPicture(e) {
    const n = cO(e), r = await pE(this.secret, n);
    if (this.stored.has(r)) return r;
    const o = tg(await wp(await this.key(), n)), i = o.length === 1 ? `/pictures/${r}` : `/pictures/${r}/uploads/${rg()}`, a = o.length === 1 ? {} : { "x-parts": String(o.length) };
    for (const [l, c] of o.entries()) {
      const u = await this.send(o.length === 1 ? i : `${i}/parts/${l}`, {
        method: "PUT",
        headers: await this.headers(a),
        body: c
      });
      if (u.ok) continue;
      const f = await Fs(u);
      if (f.status === 409 && f.code === "part_exists") break;
      throw f;
    }
    return this.stored.set(r, e), r;
  }
  /** A stored picture's data URL; undefined when the store has none under `pid`. */
  async picture(e) {
    const n = this.stored.get(e);
    if (n !== void 0) return n;
    const r = await this.readItem(`/pictures/${e}`);
    if (r === null || r === sc) return;
    const o = await kp(await this.key(), r.bytes), i = o === null ? null : uO(o);
    if (i === null) throw ac();
    return this.stored.set(e, i), i;
  }
}
const gO = 2e4;
class vO {
  copy;
  saver;
  readScene;
  slug;
  storage;
  /** Whether the last write had something to write: the mark is about that. */
  wrote = !1;
  constructor(e) {
    this.copy = e.copy, this.readScene = e.readScene, this.slug = e.slug, this.storage = e.storage ?? null, this.saver = new wm({
      readScene: e.readScene,
      lookup: e.lookup,
      throttleMs: e.throttleMs ?? gO,
      classify: hO,
      send: async (n) => {
        this.wrote = !0, await this.copy.save(n), Ip(this.storage, this.slug);
      },
      onStatus: (n) => e.onStatus?.(n)
    });
  }
  /** What the copy is known to hold, so the same is not sent again. */
  resetKnown(e) {
    this.saver.tracker.reset(e);
  }
  /**
   * The whole scene, as the drawing's first copy.
   *
   * Written before the drawing's id reaches the relay: the write stores the drawing's
   * write proof, and whoever watched the relay could otherwise claim it first.
   */
  async writeFirstCopy() {
    const e = [...this.readScene()];
    await this.copy.save({ elements: e }), this.resetKnown(e);
  }
  /** This page changed these elements. */
  noteChanged(e) {
    this.saver.tracker.noteChanged(e), this.saver.notify();
  }
  /**
   * This page changed something only a full comparison can find — an undo, a reorder.
   *
   * The whole scene goes then, and it holds what peers sent as well: a full comparison
   * cannot tell the two apart, and the copy merges by element anyway, so the newer stamp
   * of each wins and nothing is lost.
   */
  noteEverything() {
    this.saver.tracker.noteEverything(), this.saver.notify();
  }
  /** The pending edits, written at once: a peer joined, and the copy must have them. */
  async saveNow() {
    await this.saver.flush();
  }
  /** The page is gone: the timer and the retries stop with it. */
  dispose() {
    this.saver.dispose();
  }
  /**
   * The page is leaving: what is left goes out, and the copy may yet lack it.
   *
   * A `keepalive` request only carries 64 KB (`sharing/storedCopy.ts`), and a bigger one
   * is dropped rather than risk the tab's memory — so the mark is left, and the next tab
   * says the last seconds may be missing.
   */
  async leave() {
    this.copy.leaving = !0, this.wrote = !1, await this.saver.flush(), this.wrote ? GE(this.storage, this.slug) : Ip(this.storage, this.slug);
  }
}
function mO(t) {
  let e = null, n = null;
  async function r() {
    e ??= (t.mint ?? oE)(), await t.writeFirstCopy(e), await t.keepSecret(e), t.goLive(e);
    const o = KE(t.origin, t.slug, e);
    return t.replaceState(o), o;
  }
  return {
    start() {
      return n ??= r().catch((o) => {
        throw n = null, o;
      }), n;
    }
  };
}
const _O = 3e3, yO = 1e4;
class bO {
  deps;
  dirty = !1;
  inFlight = !1;
  timer;
  lastAttemptAt = Number.NEGATIVE_INFINITY;
  disposed = !1;
  constructor(e) {
    this.deps = e;
  }
  /** The scene changed: the stored picture is out of date. */
  noteChanged() {
    this.dirty = !0;
  }
  /** Arms the debounce when a save lands; the other transitions mean nothing landed. */
  onStatus(e, n) {
    e === "saving" && n === "idle" && this.schedule();
  }
  /** A board with elements and no picture yet gets one without waiting for an edit. */
  backfill() {
    this.dirty = !0, this.schedule();
  }
  /** For `visibilitychange` to hidden: no debounce, no spacing. */
  async flushNow() {
    this.cancelTimer(), await this.run();
  }
  dispose() {
    this.disposed = !0, this.cancelTimer();
  }
  schedule() {
    if (this.disposed) return;
    this.cancelTimer();
    const e = Math.max(_O, this.lastAttemptAt + yO - this.deps.now());
    this.timer = setTimeout(() => {
      this.timer = void 0, this.run();
    }, e);
  }
  cancelTimer() {
    this.timer !== void 0 && clearTimeout(this.timer), this.timer = void 0;
  }
  async run() {
    if (this.disposed || this.inFlight || !this.dirty) return;
    this.inFlight = !0, this.dirty = !1, this.lastAttemptAt = this.deps.now();
    let e = !1;
    try {
      const n = await this.deps.render();
      if (n === null || n.size > O3) return;
      await this.deps.upload(n);
    } catch (n) {
      e = !0, this.dirty = !0, console.debug("thumbnail upload failed; the next save retries", n);
    } finally {
      this.inFlight = !1, this.dirty && !e && this.schedule();
    }
  }
}
var wO = /* @__PURE__ */ L('<div class="loading-state engine-failed svelte-1r9kye7"><p role="alert">The drawing engine could not load.</p> <button type="button">Reload</button></div>'), kO = /* @__PURE__ */ L('<div class="loading-state svelte-1r9kye7"><p>Loading board…</p></div>'), SO = /* @__PURE__ */ L('<div class="board svelte-1r9kye7"><div class="surface svelte-1r9kye7"><!></div></div>');
function xO(t, e) {
  Ve(e, !0);
  let n = he(e, "secrets", 3, null), r = he(e, "browser", 3, !1), o = he(e, "collaboration", 3, !0), i = he(e, "title", 15, "Board"), a = he(e, "themeRevision", 3, 0), l = he(e, "readOnly", 3, !1);
  o8({
    get store() {
      return e.store;
    },
    get openBoard() {
      return e.openBoard;
    },
    get galleryHref() {
      return e.galleryHref;
    },
    get projectHref() {
      return e.projectHref;
    }
  });
  let c = /* @__PURE__ */ F(void 0), u = /* @__PURE__ */ F("idle"), f = /* @__PURE__ */ F(!1), d = /* @__PURE__ */ F(!1), h = /* @__PURE__ */ F(null), g = /* @__PURE__ */ F("idle"), v = /* @__PURE__ */ F(!1);
  const w = new km(), b = () => typeof localStorage > "u" ? void 0 : localStorage, k = rn(() => r() || l()) ? null : new u8(f8());
  function P(me) {
    return me instanceof Lt ? me.status === 413 ? "too-large" : me.status === 400 || me.status === 422 ? "refused" : "retry" : "retry";
  }
  const x = new Au();
  let E = null, S = !1, T = "idle", M = !1;
  const B = new bO({
    render: async () => E === null ? null : await E.exportThumbnail(),
    upload: (me) => e.store.putThumbnail(e.slug, me),
    now: () => Date.now()
  }), N = new wm({
    readScene: () => w.elements,
    lookup: w.lookup,
    send: async (me) => {
      for (const Te of g8({ ...me, elements: x.strip(me.elements) }))
        await e.store.patchElements(e.slug, Te);
      x.note(me.elements);
    },
    onStatus: (me) => {
      B.onStatus(T, me), T = me, m(u, me, !0);
    },
    classify: P
  });
  let D = null, W = /* @__PURE__ */ F(null);
  function se(me) {
    D = new pO({ slug: e.slug, secret: me }), m(
      W,
      new vO({
        slug: e.slug,
        copy: D,
        readScene: () => w.elements,
        lookup: w.lookup,
        storage: b() ?? null,
        onStatus: (Te) => {
          m(g, Te, !0), m(v, Mp(b() ?? null, e.slug), !0);
        }
      }),
      !0
    );
  }
  let X = null;
  async function ne() {
    return X ??= mO({
      slug: e.slug,
      origin: window.location.origin,
      writeFirstCopy: async (me) => {
        se(me), await s(W)?.writeFirstCopy();
      },
      keepSecret: async (me) => {
        await n()?.keepSecret(e.slug, me);
      },
      goLive: (me) => {
        m(h, me, !0);
      },
      replaceState: (me) => {
        history.replaceState(null, "", me);
      }
    }), X.start();
  }
  async function G() {
    await s(W)?.saveNow();
  }
  const Z = /* @__PURE__ */ Y(() => s(W) ? VE(s(g), { unread: s(f), unsent: s(v) }) : null);
  Ut(() => {
    r() && N9(b(), e.slug), (async () => {
      const Te = r() && n() ? await ZE(n(), e.slug, window.location.hash) : null;
      Te && (m(h, Te, !0), se(Te));
      const [ee, Q] = await Promise.all([
        t8({
          slug: e.slug,
          browser: r(),
          store: e.store,
          drafts: k,
          storage: b(),
          stored: D,
          now: () => Date.now(),
          nonce: () => Math.floor(Math.random() * 2147483647),
          newTitle: e.newTitle
        }),
        // The engine's loader keeps a rejection, so the engine is not tried again in
        // this page: the failure is the page's to report, not the loader's to retry.
        gm().then(() => !0, () => !1)
      ]);
      if (M) return;
      if (!Q) {
        m(d, !0);
        return;
      }
      const { loaded: ue, elements: be, resave: Ae } = ee;
      i(ee.title), S = ee.needsThumbnailBackfill, m(f, ee.failure !== null), N.tracker.reset(ue), x.reset(ue), w.replace(be), s(W)?.resetKnown(ee.copied ?? ue), m(c, new hm([...be, ...ee.tombstones]), !0), !l() && (Ae.length > 0 && (N.tracker.noteChanged(Ae), N.notify()), ee.copied && (N.tracker.noteEverything(), N.notify()));
    })();
    const me = () => {
      document.visibilityState === "hidden" && K();
    };
    return document.addEventListener("visibilitychange", me), () => {
      document.removeEventListener("visibilitychange", me);
    };
  });
  function K() {
    N.flush(), k?.flush(), B.flushNow(), s(W) && s(W).leave().then(() => {
      m(v, Mp(b() ?? null, e.slug), !0);
    });
  }
  function z() {
    return s(u);
  }
  function H() {
    return N.flush();
  }
  async function J() {
    if (r())
      return (await D?.read())?.elements ?? [];
    const me = await e.store.get(e.slug, { tombstones: !0 });
    return aa(JSON.stringify(me.scene)) ?? [];
  }
  oi(() => {
    M = !0, N.dispose(), s(W)?.dispose(), B.dispose();
  });
  function re(me) {
    E = me, l() && me.setTool("hand"), !(!S || l()) && (S = !1, B.backfill());
  }
  function ge(me, Te) {
    if (l()) return;
    B.noteChanged();
    let ee;
    try {
      ee = JSON.parse(me);
    } catch {
      return;
    }
    if (q(ee)) {
      const Q = w.apply(ee);
      N.tracker.noteChanged(ee.updated.map((ue) => ue.id)), N.tracker.noteChanged(ee.removed), Te === "local" && (s(W)?.noteChanged(ee.updated.map((ue) => ue.id)), s(W)?.noteChanged(ee.removed)), ee.order ? (N.tracker.noteEverything(), k?.record(e.slug, ee.updated, ee.removed, { order: w.elements.map((ue) => ue.id) })) : k?.record(e.slug, ee.updated, ee.removed, { appended: Q });
    } else {
      const Q = aa(me);
      if (Q === null) return;
      const { changed: ue, removed: be } = w.replace(Q, (Ae, Ne) => Ae.version === Ne.version && Ae.versionNonce === Ne.versionNonce);
      N.tracker.noteEverything(), Te === "local" && s(W)?.noteEverything(), k?.record(e.slug, ue, be, { order: w.elements.map((Ae) => Ae.id) });
    }
    N.notify();
  }
  const q = (me) => typeof me == "object" && me !== null && me.type === "osidraw-delta";
  var ae = { flushPending: K, saveStatus: z, flush: H }, ke = SO(), Ie = I(ke), Me = I(Ie);
  {
    var Be = (me) => {
      {
        let Te = /* @__PURE__ */ Y(() => HE(s(u), s(f)));
        QM(me, {
          get scene() {
            return s(c);
          },
          get title() {
            return i();
          },
          get slug() {
            return e.slug;
          },
          get status() {
            return s(Te);
          },
          onSceneChange: ge,
          onReady: re,
          fetchLatest: J,
          get browser() {
            return r();
          },
          get collaboration() {
            return o();
          },
          get theme() {
            return e.theme;
          },
          get themeRoot() {
            return e.themeRoot;
          },
          get themeRevision() {
            return a();
          },
          get roomSecret() {
            return s(h);
          },
          onShareLive: ne,
          onPeerJoined: G,
          get shared() {
            return s(Z);
          },
          ariaLabel: "Board canvas"
        });
      }
    }, _e = (me) => {
      var Te = wO(), ee = y(I(Te), 2);
      O("click", ee, () => location.reload()), A(me, Te);
    }, et = (me) => {
      var Te = kO();
      A(me, Te);
    };
    j(Me, (me) => {
      s(c) !== void 0 ? me(Be) : s(d) ? me(_e, 1) : me(et, -1);
    });
  }
  return A(t, ke), Ge(ae);
}
$e(["click"]);
const t0 = "hydrawn-board";
let og = null;
function EO(t) {
  return t === void 0 ? Promise.resolve() : (og ??= dm({ module_or_path: t }), og);
}
function TO(t, e) {
  const n = document.createElement("div");
  n.className = t0, t.append(n);
  const r = rt({
    store: e.store,
    slug: e.slug,
    newTitle: e.title,
    title: e.title ?? "Board",
    theme: e.theme,
    themeRoot: n,
    themeRevision: 0,
    readOnly: e.readOnly ?? !1,
    browser: !1,
    collaboration: !1
  });
  let o = null, i = !1;
  const a = EO(e.engineUrl).catch(() => {
  }).then(() => {
    i || (o = RS(xO, { target: n, props: r }));
  });
  return {
    setTheme(l) {
      r.theme = l;
    },
    refreshTheme() {
      r.themeRevision += 1;
    },
    async destroy() {
      i || (i = !0, await a, o !== null && (o.flushPending(), await DS(o, { outro: !1 }), o = null), n.remove());
    }
  };
}
const PO = t0, IO = TO, MO = Lt, OO = cv, zO = i5;
export {
  PO as BOARD_ROOT_CLASS,
  MO as BoardStoreError,
  zO as boardCss,
  OO as createHostedStore,
  IO as mountBoard
};
