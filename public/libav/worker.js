// node_modules/osra/build/index.js
var e = Object.defineProperty, t = (t, n) => {
	let r = {};
	for (var i in t) e(r, i, {
		get: t[i],
		enumerable: !0
	});
	return n || e(r, Symbol.toStringTag, { value: "Module" }), r;
}, n = "__OSRA_KEY__", r = "__OSRA_DEFAULT_KEY__", i = "__OSRA_BOX__", a = () => globalThis.browser ?? globalThis.chrome, o = () => a()?.runtime, s = (e, t) => T(e) && e.__OSRA_KEY__ === t, c = (e, t) => {
	if (e) {
		if (e.aborted) {
			t();
			return;
		}
		e.addEventListener("abort", t, { once: !0 });
	}
}, l = ({ listener: e, transport: t, remoteName: n, key: i = r, origin: a = "*", unregisterSignal: o }) => {
	if (o?.aborted) return;
	let l = he(t) ? t.receive : t;
	if (typeof l == "function") {
		let t = l((t, r) => {
			o?.aborted || s(t, i) && (n && t.name !== n || e(t, r));
		});
		typeof t == "function" && c(o, t);
		return;
	}
	if (re(l) || ie(l) || oe(l) || se(l)) {
		let t = (t, r) => {
			let a = (t, a) => {
				s(t, i) && (n && t.name !== n || e(t, {
					port: r,
					sender: a
				}));
			};
			t.addListener(a), c(o, () => t.removeListener(a));
		};
		if (re(l)) t(l.onMessage);
		else if (oe(l)) {
			let e = (e) => t(e.onMessage, e);
			l.addListener(e), c(o, () => l.removeListener(e));
		} else se(l) ? t(l) : t(l.onMessage);
		return;
	}
	let u = C(l) ? l.port : l, d = a !== "*" && D(l), f = (t) => {
		let r = t.data;
		if (typeof r == "string") try {
			r = JSON.parse(r);
		} catch {
			return;
		}
		s(r, i) && (n && r.name !== n || d && t.origin && t.origin !== a || e(r, {
			receiveTransport: l,
			source: t.source,
			origin: t.origin
		}));
	};
	u.addEventListener("message", f), u instanceof MessagePort && u.start(), c(o, () => u.removeEventListener("message", f));
}, u = /* @__PURE__ */ new WeakSet(), d = (e) => String(e?.message ?? e).includes("disconnected port"), f = (e, t, n = "*", r = []) => {
	let i = he(e) ? e.emit : e;
	if (typeof i == "function") i(t, r);
	else if (D(i)) i.postMessage(t, n, r);
	else if (ie(i)) {
		if (u.has(i)) return;
		try {
			i.postMessage(t);
		} catch (e) {
			if (!d(e)) throw e;
			u.add(i);
		}
	} else if (re(i)) i.sendMessage(t)?.catch?.((e) => {
		if (!String(e?.message).includes("Receiving end does not exist")) throw e;
	});
	else if (v(i)) {
		let e = JSON.stringify(t);
		i.readyState === WebSocket.CONNECTING ? i.addEventListener("open", () => i.send(e), { once: !0 }) : i.send(e);
	} else C(i) ? i.port.postMessage(t, r) : i.postMessage(t, r);
}, p = globalThis.Float16Array, m = {
	Int8Array,
	Uint8Array,
	Uint8ClampedArray,
	Int16Array,
	Uint16Array,
	Int32Array,
	Uint32Array,
	Float16Array: p,
	Float32Array,
	Float64Array,
	BigInt64Array,
	BigUint64Array
}, h = Object.values(m), g = (e) => {
	let t = e.constructor.name;
	if (t in m) return t;
	for (let [t, n] of Object.entries(m)) if (n && e instanceof n) return t;
	throw Error("Unknown typed array type");
}, ee = (e) => {
	let t = m[e];
	if (!t) throw Error("Unknown typed array type");
	return t;
}, _ = (e) => E(e, h), v = (e) => e instanceof WebSocket, y = (e) => !!globalThis.ServiceWorkerContainer && e instanceof ServiceWorkerContainer, b = (e) => !!globalThis.ServiceWorker && e instanceof ServiceWorker, x = (e) => !!globalThis.Worker && e instanceof Worker, S = (e) => {
	let t = globalThis.DedicatedWorkerGlobalScope;
	return !!t && e instanceof t;
}, C = (e) => !!globalThis.SharedWorker && e instanceof SharedWorker, w = (e) => e instanceof MessagePort, T = (e) => !!e && typeof e == "object" && "__OSRA_KEY__" in e && !!e.__OSRA_KEY__, E = (e, t) => {
	if (e === null || typeof e != "object" && typeof e != "function") return !1;
	for (let n of t) if (n && e instanceof n) return !0;
	return !1;
}, te = (e) => E(e, [globalThis.SharedArrayBuffer]), ne = (e) => E(e, [
	globalThis.ArrayBuffer,
	globalThis.MessagePort,
	globalThis.ReadableStream,
	globalThis.WritableStream,
	globalThis.TransformStream,
	globalThis.ImageBitmap,
	globalThis.OffscreenCanvas,
	globalThis.AudioData,
	globalThis.VideoFrame,
	globalThis.MediaSourceHandle,
	globalThis.MediaStreamTrack,
	globalThis.MIDIAccess,
	globalThis.RTCDataChannel,
	globalThis.WebTransportReceiveStream,
	globalThis.WebTransportSendStream
]), re = (e) => {
	let t = o();
	return t ? e === t : !1;
}, ie = (e, t = !1) => !e || typeof e != "object" || D(e) || !("name" in e) || !("disconnect" in e) || !("postMessage" in e) ? !1 : !t || "sender" in e && "onMessage" in e && "onDisconnect" in e, ae = (e) => !!e && typeof e == "object" && !D(e) && "addListener" in e && "hasListener" in e && "removeListener" in e, oe = (e) => {
	let t = o();
	return t ? e === t.onConnect || e === t.onConnectExternal : !1;
}, se = (e) => ae(e), D = (e) => {
	if (!e || typeof e != "object") return !1;
	try {
		return "window" in e && e.window === e;
	} catch {
		try {
			return "closed" in e && typeof e.closed == "boolean" && "close" in e && typeof e.close == "function";
		} catch {
			return !1;
		}
	}
}, ce = (e) => v(e) || ie(e) || re(e), le = (e) => v(e) || ie(e) || oe(e) || se(e) || re(e), O = (e) => !!e && typeof e == "object" && !D(e) && "isJson" in e && e.isJson === !0 || ce(e) || le(e), ue = (e) => D(e) || ce(e) || b(e) || x(e) || S(e) || C(e) || w(e) || pe(e), de = (e) => D(e) || le(e) || y(e) || x(e) || S(e) || C(e) || w(e) || me(e), fe = (e) => {
	if (!e || typeof e != "object" || D(e)) return !1;
	let t = Object.getPrototypeOf(e);
	return t === Object.prototype || t === null;
}, pe = (e) => !fe(e) || !("emit" in e) ? !1 : ue(e.emit) || typeof e.emit == "function", me = (e) => !fe(e) || !("receive" in e) ? !1 : de(e.receive) || typeof e.receive == "function", he = (e) => pe(e) || me(e), ge = () => globalThis.Buffer, _e = 32768, ve = (e) => {
	let t = e.toBase64;
	if (typeof t == "function") return t.call(e);
	let n = ge();
	if (n) return n.from(e).toString("base64");
	let r = "";
	for (let t = 0; t < e.length; t += _e) r += String.fromCharCode(...e.subarray(t, t + _e));
	return btoa(r);
}, ye = (e) => {
	let t = Uint8Array.fromBase64;
	if (typeof t == "function") return t(e);
	let n = ge();
	if (n) return new Uint8Array(n.from(e, "base64"));
	let r = atob(e), i = new Uint8Array(r.length);
	for (let e = 0; e < r.length; e++) i[e] = r.charCodeAt(e);
	return i;
}, k = { [i]: "revivable" }, be = (e) => !!e && typeof e == "object" && "__OSRA_BOX__" in e && e.__OSRA_BOX__ === "revivable", xe = (e, t) => O(t.transport) ? { base64Buffer: ve(new Uint8Array(e)) } : { arrayBuffer: e }, Se = (e) => "arrayBuffer" in e ? e.arrayBuffer : ye(e.base64Buffer).buffer, Ce = /* @__PURE__ */ t({
	box: () => j,
	isType: () => A,
	objectsOnly: () => !0,
	revive: () => Te,
	type: () => we
}), we = "arrayBuffer", A = (e) => e instanceof ArrayBuffer, j = (e, t) => ({
	...k,
	type: we,
	...xe(e, t)
}), Te = (e, t) => Se(e), Ee = /* @__PURE__ */ t({
	box: () => ke,
	isType: () => Oe,
	objectsOnly: () => !0,
	revive: () => Ae,
	type: () => De
}), De = "date", Oe = (e) => e instanceof Date, ke = (e, t) => ({
	...k,
	type: De,
	ISOString: e.toISOString()
}), Ae = (e, t) => new Date(e.ISOString), je = /* @__PURE__ */ t({
	box: () => Pe,
	isType: () => Ne,
	objectsOnly: () => !0,
	revive: () => Fe,
	type: () => Me
}), Me = "headers", Ne = (e) => e instanceof Headers, Pe = (e, t) => ({
	...k,
	type: Me,
	entries: [...e.entries()]
}), Fe = (e, t) => new Headers(e.entries), Ie = /* @__PURE__ */ t({
	box: () => Be,
	isType: () => ze,
	objectsOnly: () => !0,
	revive: () => Ve,
	type: () => Le
}), Le = "error", Re = {
	Error,
	TypeError,
	RangeError,
	SyntaxError,
	ReferenceError,
	EvalError,
	URIError
}, ze = (e) => e instanceof Error, Be = (e, t) => {
	let n = "cause" in e && e.cause !== void 0, r = typeof AggregateError < "u" && e instanceof AggregateError, i = typeof DOMException < "u" && e instanceof DOMException;
	return {
		...k,
		type: Le,
		name: e.name,
		message: e.message,
		stack: e.stack || e.toString(),
		...n ? { cause: Z(e.cause, t) } : {},
		...r ? { errors: Z(e.errors, t) } : {},
		...i ? { isDOMException: !0 } : {}
	};
}, Ve = (e, t) => {
	let n = e.cause === void 0 ? void 0 : $(e.cause, t), r = n === void 0 ? void 0 : { cause: n };
	if (e.isDOMException && typeof DOMException < "u") {
		let t = new DOMException(e.message, e.name);
		if (e.stack) try {
			Object.defineProperty(t, "stack", {
				value: e.stack,
				configurable: !0
			});
		} catch {}
		return t;
	}
	let i;
	if (e.errors !== void 0 && typeof AggregateError < "u") i = AggregateError($(e.errors, t), e.message, r);
	else {
		let t = Re[e.name] ?? Error;
		i = r === void 0 ? new t(e.message) : new t(e.message, r);
	}
	return e.name && i.name !== e.name && (i.name = e.name), e.stack && (i.stack = e.stack), i;
}, He = /* @__PURE__ */ t({
	box: () => We,
	isType: () => M,
	objectsOnly: () => !0,
	revive: () => Ge,
	type: () => Ue
}), Ue = "typedArray", M = _, We = (e, t) => {
	let n = e.byteOffset === 0 && e.byteLength === e.buffer.byteLength ? e.buffer : e.buffer.slice(e.byteOffset, e.byteOffset + e.byteLength);
	return {
		...k,
		type: Ue,
		typedArrayType: g(e),
		...xe(n, t)
	};
}, Ge = (e, t) => new (ee(e.typedArrayType))(Se(e)), Ke = /* @__PURE__ */ new WeakMap(), qe = /* @__PURE__ */ new WeakSet(), Je = (e, t) => {
	if (qe.has(e)) return t(), () => {};
	let n = Ke.get(e);
	return n || Ke.set(e, n = /* @__PURE__ */ new Set()), n.add(t), () => n.delete(t);
}, Ye = (e) => qe.has(e), Xe = (e) => {
	if (qe.has(e)) return;
	qe.add(e);
	let t = Ke.get(e);
	if (t) {
		Ke.delete(e);
		for (let e of t) try {
			e();
		} catch {}
	}
}, Ze = /* @__PURE__ */ t({
	box: () => it,
	forceTransfer: () => tt,
	isInTransfer: () => L,
	isType: () => rt,
	objectsOnly: () => !0,
	outsideTransfer: () => nt,
	revive: () => at,
	transfer: () => et,
	type: () => N
}), N = "transfer", Qe = Symbol.for("osra.transfer"), P = (e) => typeof e == "object" && !!e, $e = (e) => P(e) && Qe in e && e[Qe] === !0, F = (e) => P(e) ? ArrayBuffer.isView(e) ? !0 : E(e, [
	globalThis.ArrayBuffer,
	globalThis.MessagePort,
	globalThis.ReadableStream,
	globalThis.WritableStream,
	globalThis.TransformStream,
	globalThis.Request,
	globalThis.Response,
	globalThis.ImageBitmap,
	globalThis.OffscreenCanvas,
	globalThis.VideoFrame,
	globalThis.AudioData
]) : !1, et = (e) => F(e) ? {
	[Qe]: !0,
	value: e
} : e, I = 0, L = () => I > 0, tt = (e) => P(e) && !$e(e) ? {
	[Qe]: !0,
	value: e
} : e, nt = (e) => {
	let t = I;
	I = 0;
	try {
		return e();
	} finally {
		I = t;
	}
}, rt = (e) => $e(e), it = (e, t) => {
	I++;
	try {
		return {
			...k,
			type: N,
			inner: Z(e.value, t),
			degraded: O(t.transport)
		};
	} finally {
		I--;
	}
}, at = (e, t) => $(e.inner, t), ot = (e) => E(e, [
	globalThis.MessagePort,
	globalThis.ReadableStream,
	globalThis.WritableStream,
	globalThis.TransformStream,
	globalThis.OffscreenCanvas,
	globalThis.MediaSourceHandle,
	globalThis.MediaStreamTrack,
	globalThis.MIDIAccess,
	globalThis.RTCDataChannel,
	globalThis.WebTransportReceiveStream,
	globalThis.WebTransportSendStream
]), st = (e) => be(e) && e.type === "transfer", ct = (e) => {
	let t = [], n = /* @__PURE__ */ new WeakSet(), r = (e, i) => {
		if (e && typeof e == "object" && !n.has(e) && (n.add(e), !te(e))) {
			if (st(e)) {
				r(e.inner, i || !e.degraded);
				return;
			}
			if (ot(e)) {
				t.push(e);
				return;
			}
			if (ne(e)) {
				i && t.push(e);
				return;
			}
			if (ArrayBuffer.isView(e)) {
				i && e instanceof DataView && !te(e.buffer) && !n.has(e.buffer) && (n.add(e.buffer), t.push(e.buffer));
				return;
			}
			if (Array.isArray(e)) {
				for (let t of e) r(t, i);
				return;
			}
			for (let t of Object.values(e)) r(t, i);
		}
	};
	return r(e, !1), t;
}, R = class {
	_listeners = /* @__PURE__ */ new Map();
	addEventListener(e, t, n) {
		if (!t) return;
		let r = this._listeners.get(e);
		r || (r = /* @__PURE__ */ new Map(), this._listeners.set(e, r)), r.has(t) || r.set(t, typeof n == "object" && !!n?.once);
	}
	removeEventListener(e, t, n) {
		t && this._listeners.get(e)?.delete(t);
	}
	_peer;
	_queue = [];
	_started = !1;
	_closed = !1;
	_onClose;
	_onmessage = null;
	get onmessage() {
		return this._onmessage;
	}
	set onmessage(e) {
		this._onmessage = e, e !== null && this.start();
	}
	onmessageerror = null;
	dispatchEvent(e) {
		e.type === "message" ? this._onmessage?.call(this, e) : e.type === "messageerror" && this.onmessageerror?.call(this, e);
		let t = this._listeners.get(e.type);
		if (t) for (let [n, r] of [...t]) r && t.delete(n), typeof n == "function" ? n.call(this, e) : n.handleEvent(e);
		return !0;
	}
	postMessage(e, t) {
		let n = this._peer;
		!n || n._closed || queueMicrotask(() => {
			if (n._closed) return;
			let t = new MessageEvent("message", { data: e });
			n._started ? n.dispatchEvent(t) : n._queue.push(t);
		});
	}
	start() {
		if (!this._started) {
			this._started = !0;
			for (let e of this._queue.splice(0)) this.dispatchEvent(e);
		}
	}
	close() {
		if (this._closed) return;
		this._closed = !0, this._queue.length = 0, this._onClose?.();
		let e = this._peer;
		e && !e._closed && queueMicrotask(() => {
			e._closed || e.dispatchEvent(new Event("close"));
		});
	}
}, lt = class {
	port1;
	port2;
	constructor() {
		let e = new R(), t = new R();
		e._peer = t, t._peer = e, this.port1 = e, this.port2 = t;
	}
}, z = new FinalizationRegistry((e) => {
	try {
		e();
	} catch {}
}), ut = (e, t) => {
	let n = {};
	return z.register(e, t, n), () => z.unregister(n);
}, B = /* @__PURE__ */ t({
	box: () => jt,
	createRevivableChannel: () => Ft,
	init: () => xt,
	isType: () => St,
	markPortsShipped: () => H,
	objectsOnly: () => !0,
	postPreBoxed: () => kt,
	revive: () => Mt,
	type: () => dt
}), dt = "messagePort", ft = 2048, V = 128, pt = 1024, mt = /* @__PURE__ */ new WeakMap(), ht = (e) => {
	let t = mt.get(e);
	if (!t) throw Error("osra message-port: connection state missing; did init() run?");
	return t;
}, gt = (e, t) => {
	let n = e.ports.get(t);
	return n || (n = {
		nextSeq: 0,
		buffer: /* @__PURE__ */ new Map(),
		outSeq: 0
	}, e.ports.set(t, n), e.pendingPorts++), n;
}, _t = (e, t) => {
	let n = e.ports.get(t);
	if (n && !n.handler && e.pendingPorts--, e.ports.delete(t), e.tombstones.size >= V) {
		let t = e.tombstones.values().next().value;
		t !== void 0 && e.tombstones.delete(t);
	}
	e.tombstones.add(t);
}, vt = (e) => {
	if (e.handler) for (let t = e.buffer.get(e.nextSeq); t !== void 0; t = e.buffer.get(e.nextSeq)) e.buffer.delete(e.nextSeq), e.nextSeq++, e.handler(t);
}, yt = (e, t) => gt(ht(e), t).outSeq++, bt = (e, t, n) => {
	let r = ht(e);
	if (r.tombstones.has(t)) {
		setTimeout(() => n({
			type: "message-port-close",
			remoteUuid: e.remoteUuid,
			portId: t
		}));
		return;
	}
	let i = gt(r, t);
	i.handler || r.pendingPorts--, i.handler = n, vt(i);
}, xt = (e) => {
	let t = {
		ports: /* @__PURE__ */ new Map(),
		tombstones: /* @__PURE__ */ new Set(),
		pendingPorts: 0
	};
	mt.set(e, t), e.eventTarget.addEventListener("message", ({ detail: n }) => {
		if (n.type !== "message" && n.type !== "message-port-close" || t.tombstones.has(n.portId)) return;
		let r = t.ports.get(n.portId);
		if (n.seq === void 0) r?.handler?.(n);
		else {
			if (!r) {
				if (t.pendingPorts >= pt) return;
				r = gt(t, n.portId);
			}
			if (!(n.seq < r.nextSeq)) {
				if (r.buffer.size >= ft && !(n.seq === r.nextSeq && r.handler)) {
					r.buffer.clear(), _t(t, n.portId), r.handler?.({
						type: "message-port-close",
						remoteUuid: e.remoteUuid,
						portId: n.portId
					});
					return;
				}
				r.buffer.set(n.seq, n), vt(r);
			}
		}
	}), Je(e, () => {
		for (let [n, r] of [...t.ports]) r.handler?.({
			type: "message-port-close",
			remoteUuid: e.remoteUuid,
			portId: n
		});
		t.ports.clear(), t.tombstones.clear(), t.pendingPorts = 0;
	});
}, St = (e) => e instanceof MessagePort || e instanceof R, Ct = (e, t) => {
	try {
		let n = ht(e).ports.get(t);
		e.sendMessage({
			type: "message-port-close",
			remoteUuid: e.remoteUuid,
			portId: t,
			seq: n ? n.outSeq++ : 0
		});
	} catch {}
}, wt = (e, t, n) => {
	if (n) {
		e.postMessage(t);
		return;
	}
	let r = ct(t);
	e.postMessage(t, r), H(r);
}, Tt = (e, t, n, r) => {
	let i;
	try {
		i = $(e, t);
	} catch (e) {
		r(), globalThis.reportError?.(e);
		return;
	}
	n(i);
}, Et = (e, t, n) => () => {
	let r = e.deref();
	r && Ct(r, n);
	let i = t.deref();
	i && _t(i, n);
}, Dt = /* @__PURE__ */ new WeakSet(), Ot = (e) => e !== null && (typeof e == "object" || typeof e == "function"), kt = (e, t, n) => {
	Ot(t) && Dt.add(t), e.postMessage(t, n ?? []);
}, At = (e, t) => Ot(e) && Dt.delete(e) ? e : nt(() => Z(e, t)), jt = (e, t, n) => {
	let r = e instanceof R;
	if (!r && !O(t.transport)) return {
		...k,
		type: dt,
		port: e,
		...n?.autoBox ? { autoBox: !0 } : {}
	};
	let i = ht(t), a = e, o = globalThis.crypto.randomUUID(), s = new WeakRef(a), c = new WeakRef(t), l = new WeakRef(i), u = !1, d = () => {
		if (u) return;
		u = !0;
		let e = l.deref();
		e && _t(e, o), m?.();
		let t = s.deref();
		t?.removeEventListener("message", p), t instanceof R && (t._onClose = void 0);
	}, f = (e) => {
		e.type === "message-port-close" ? (d(), a.dispatchEvent(new Event("close")), a.close()) : Tt(e.data, t, (e) => wt(a, e, !1), () => {});
	};
	function p({ data: e }) {
		t.sendMessage({
			type: "message",
			remoteUuid: t.remoteUuid,
			data: At(e, t),
			portId: o,
			seq: yt(t, o)
		});
	}
	let m = ut(a, Et(c, l, o));
	return a.addEventListener("message", p), a.start(), a instanceof R && (a._onClose = () => {
		u || (Ct(t, o), d());
	}), bt(t, o, f), {
		...k,
		type: dt,
		portId: o,
		synthetic: r
	};
}, Mt = (e, t) => "port" in e ? (H([e.port]), e.autoBox ? Pt(e.port, t) : e.port) : It(e.portId, t, e.synthetic), Nt = /* @__PURE__ */ new WeakMap(), H = (e) => {
	for (let t of e) {
		let e = Nt.get(t);
		if (e) {
			Nt.delete(t), e.shipped = !0;
			for (let t of e.pending.splice(0)) t();
		}
	}
}, Pt = (e, t, n) => {
	let r = new EventTarget(), i = ({ data: e }) => {
		Tt(e, t, (e) => r.dispatchEvent(new MessageEvent("message", { data: e })), () => r.dispatchEvent(new Event("messageerror")));
	}, a = () => {
		r.dispatchEvent(new Event("messageerror"));
	}, o = () => {
		r.dispatchEvent(new Event("close"));
	};
	e.addEventListener("message", i), e.addEventListener("messageerror", a), e.addEventListener("close", o), r.postMessage = (r, i) => {
		let a = nt(() => Z(r, t)), o = ct(a), s = Array.isArray(i) ? i : [], c = s.length ? [...o, ...s] : o, l = () => {
			e.postMessage(a, c), H(c);
		};
		n && !n.shipped ? n.pending.push(l) : l();
	}, r.start = () => e.start();
	let s = () => {
		e.removeEventListener("message", i), e.removeEventListener("messageerror", a), e.removeEventListener("close", o), e.close();
	};
	return r.close = () => {
		n && !n.shipped ? n.pending.push(s) : s();
	}, r;
}, Ft = (e) => {
	if (O(e.transport)) {
		let { port1: t, port2: n } = new lt();
		return {
			localPort: t,
			boxedRemote: jt(n, e)
		};
	}
	let { port1: t, port2: n } = new MessageChannel(), r = {
		shipped: !1,
		pending: []
	};
	return Nt.set(n, r), {
		localPort: Pt(t, e, r),
		boxedRemote: jt(n, e, { autoBox: !0 })
	};
}, It = (e, t, n) => {
	let r = ht(t), { port1: i, port2: a } = n ? new lt() : new MessageChannel(), o = new WeakRef(i), s = new WeakRef(a), c = !1, l = !1;
	i instanceof R || i.addEventListener("close", (e) => {
		l && e.stopImmediatePropagation();
	});
	let u = () => {
		if (c) return;
		c = !0, _t(r, e);
		let t = s.deref();
		t?.removeEventListener("message", f), t?.close(), p?.();
	}, d = (e) => {
		if (e.type === "message-port-close") {
			u();
			let e = o.deref();
			e?.dispatchEvent(new Event("close")), l = !0, e?.close();
			return;
		}
		if (!o.deref()) {
			u();
			return;
		}
		let r = s.deref();
		r && Tt(e.data, t, (e) => wt(r, e, n), () => o.deref()?.dispatchEvent(new Event("messageerror")));
	}, f = ({ data: n }) => {
		t.sendMessage({
			type: "message",
			remoteUuid: t.remoteUuid,
			data: At(n, t),
			portId: e,
			seq: yt(t, e)
		});
	}, p = ut(i, () => {
		Ct(t, e), u();
	});
	return i instanceof R && (i._onClose = () => {
		c || (Ct(t, e), u());
	}), a.addEventListener("message", f), a.start(), bt(t, e, d), i;
}, Lt = /* @__PURE__ */ t({
	box: () => Vt,
	isType: () => U,
	objectsOnly: () => !0,
	revive: () => Ht,
	type: () => Rt
}), Rt = "promise", zt = (e) => e instanceof Promise, Bt = /* @__PURE__ */ new Set(), U = (e) => e instanceof Promise, Vt = (e, t) => {
	if (!zt(e)) throw TypeError("Expected Promise");
	let { localPort: n, boxedRemote: r } = Ft(t), i = (e) => {
		n.postMessage(e), n.close();
	};
	return e.then((e) => i({
		type: "resolve",
		data: e
	})).catch((e) => i({
		type: "reject",
		error: e
	})), {
		...k,
		type: Rt,
		port: r
	};
}, Ht = (e, t) => {
	let n = Mt(e.port, t);
	Bt.add(n);
	let r = "portId" in e.port;
	return new Promise((e, i) => {
		let a, o = () => {
			n.close(), Bt.delete(n), a?.();
		};
		r && Ye(t) ? (i(/* @__PURE__ */ Error("osra: connection closed")), o()) : (a = r ? Je(t, () => {
			i(/* @__PURE__ */ Error("osra: connection closed")), o();
		}) : void 0, n.addEventListener("message", ({ data: t }) => {
			t.type === "resolve" ? e(t.data) : i(t.error), o();
		}, { once: !0 }), n.start());
	});
}, Ut = /* @__PURE__ */ t({
	box: () => Jt,
	isType: () => qt,
	objectsOnly: () => !0,
	revive: () => W,
	type: () => Wt
}), Wt = "function", Gt = /* @__PURE__ */ new Set(), Kt = (e) => {
	e instanceof ReadableStream ? e.locked || e.cancel(/* @__PURE__ */ Error("osra: connection closed")).catch(() => {}) : typeof WritableStream < "u" && e instanceof WritableStream && (e.locked || e.abort(/* @__PURE__ */ Error("osra: connection closed")).catch(() => {}));
}, qt = (e) => typeof e == "function", Jt = (e, t) => {
	let { port1: n, port2: r } = new lt();
	return n.addEventListener("message", ({ data: n }) => {
		let [r, i] = n;
		(async () => {
			let n;
			try {
				n = {
					type: "return",
					value: await e(...i)
				};
			} catch (e) {
				n = {
					type: "throw",
					error: e
				};
			}
			if (Ye(t)) {
				n.type === "return" && Kt(n.value);
				try {
					r.close();
				} catch {}
				return;
			}
			let a = (() => {
				try {
					return Z(n, t);
				} catch (e) {
					return Z({
						type: "throw",
						error: e
					}, t);
				}
			})();
			kt(r, a), queueMicrotask(() => {
				try {
					r.close();
				} catch {}
			});
		})();
	}), n.start(), {
		...k,
		type: Wt,
		port: jt(r, t)
	};
}, W = (e, t) => {
	let n = Mt(e.port, t);
	return ((...e) => new Promise((r, i) => {
		if (Ye(t)) {
			i(/* @__PURE__ */ Error("osra: connection closed"));
			return;
		}
		let { port1: a, port2: o } = new lt();
		Gt.add(a);
		let s, c = () => {
			a.close(), Gt.delete(a), s?.();
		};
		s = Je(t, () => {
			i(/* @__PURE__ */ Error("osra: connection closed")), c();
		}), a.addEventListener("message", ({ data: e }) => {
			let t = e;
			t.type === "return" ? r(t.value) : i(t.error), c();
		}, { once: !0 }), a.start();
		let l = nt(() => Z([o, e], t));
		kt(n, l);
	}));
}, G = /* @__PURE__ */ t({
	MAX_CREDIT_WINDOW: () => 64,
	box: () => en,
	isType: () => Xt,
	objectsOnly: () => !0,
	revive: () => an,
	type: () => Yt
}), Yt = "readableStream", Xt = (e) => e instanceof ReadableStream, Zt = 2, Qt = 8, $t = 4194304, en = (e, t) => {
	let { localPort: n, boxedRemote: r } = Ft(t), i = e.getReader(), a = L(), o = 0, s = !1, c = !1, l = (e) => {
		c = !0;
		try {
			n.postMessage(e);
		} catch {}
		n.close();
	}, u = async () => {
		if (!(s || c)) {
			for (s = !0; o > 0;) {
				let e;
				try {
					e = await i.read();
				} catch (e) {
					c || l({
						type: "error",
						error: e
					});
					return;
				}
				if (c) return;
				if (e.done) {
					l({ type: "end" });
					return;
				}
				o--;
				let t = a ? tt(e.value) : e.value;
				try {
					n.postMessage({
						type: "chunk",
						value: t
					});
				} catch (e) {
					l({
						type: "error",
						error: e
					}), i.cancel(e).catch(() => {});
					return;
				}
			}
			s = !1;
		}
	};
	return n.addEventListener("message", ({ data: e }) => {
		e instanceof Promise || !("type" in e) || (e.type === "pull" ? n.postMessage(i.read()) : e.type === "credit" ? (o += e.n, u()) : e.type === "cancel" && (c = !0, i.cancel(e.reason).catch(() => {}), n.close()));
	}), n.addEventListener("close", () => {
		c || (c = !0, i.cancel(/* @__PURE__ */ Error("osra: connection closed")).catch(() => {}));
	}, { once: !0 }), n.start(), {
		...k,
		type: Yt,
		credit: !0,
		port: r
	};
}, tn = (e) => ArrayBuffer.isView(e) || e instanceof ArrayBuffer ? e.byteLength : typeof e == "string" ? e.length * 2 : typeof Blob < "u" && e instanceof Blob ? e.size : void 0, nn = (e) => {
	let t = !1, n = 0, r, i = [], a = !1, o = !1, s, c, l = () => r === void 0 ? Qt : Math.max(Zt, Math.min(64, Math.floor($t / r))), u = () => {
		let t = l(), r = n + i.length;
		if (r > t / 2) return;
		let a = t - r;
		n += a, e.postMessage({
			type: "credit",
			n: a
		});
	}, d = () => {
		t = !0, queueMicrotask(() => e.close());
	}, f = (e) => {
		if (o = !0, s = e, !c || i.length) return;
		let t = c;
		c = void 0, d(), t.reject(e);
	};
	return new ReadableStream({
		start: () => {
			e.addEventListener("message", ({ data: o }) => {
				if (!(o instanceof Promise || !("type" in o))) {
					if (o.type === "chunk") {
						if (t) return;
						if (n <= 0) {
							i.length = 0, f(/* @__PURE__ */ Error("osra: stream exceeded its credit window")), queueMicrotask(() => e.close());
							return;
						}
						n--;
						let a = tn(o.value);
						if (a !== void 0 && (r = r === void 0 ? a : r * .875 + a * .125), c) {
							let e = c;
							c = void 0, e.controller.enqueue(o.value), e.resolve();
						} else i.push(o.value);
					} else if (o.type === "end") {
						if (t || (a = !0, !c || i.length)) return;
						let e = c;
						c = void 0, d(), e.controller.close(), e.resolve();
					} else if (o.type === "error") {
						if (t) return;
						f(o.error);
					}
				}
			}), e.addEventListener("messageerror", () => {
				t || f(/* @__PURE__ */ Error("osra: a chunk failed to deserialize on this platform"));
			}), e.addEventListener("close", () => {
				t || a || o || f(/* @__PURE__ */ Error("osra: connection closed"));
			}, { once: !0 });
		},
		pull: (e) => {
			if (!t) {
				if (i.length) {
					e.enqueue(i.shift()), !a && !o && u();
					return;
				}
				if (o) return d(), Promise.reject(s);
				if (a) {
					d(), e.close();
					return;
				}
				return u(), new Promise((t, n) => {
					c = {
						controller: e,
						resolve: t,
						reject: n
					};
				});
			}
		},
		cancel: (n) => {
			t = !0, i.length = 0;
			let r = c;
			c = void 0, r?.resolve(), e.postMessage({
				type: "cancel",
				reason: n
			}), queueMicrotask(() => e.close());
		}
	});
}, rn = (e) => {
	let t = !1;
	return new ReadableStream({
		start: (n) => {
			e.addEventListener("messageerror", () => {
				if (!t) {
					t = !0;
					try {
						n.error(/* @__PURE__ */ Error("osra: a chunk failed to deserialize on this platform"));
					} catch {}
					queueMicrotask(() => e.close());
				}
			}), e.addEventListener("close", () => {
				if (!t) {
					t = !0;
					try {
						n.error(/* @__PURE__ */ Error("osra: connection closed"));
					} catch {}
				}
			}, { once: !0 });
		},
		pull: (n) => new Promise((r, i) => {
			e.addEventListener("message", ({ data: a }) => {
				a instanceof Promise && a.then((i) => {
					i.done ? (t = !0, n.close(), e.postMessage({ type: "cancel" }), queueMicrotask(() => e.close())) : n.enqueue(i.value), r();
				}).catch((e) => {
					t = !0, i(e);
				});
			}, { once: !0 }), e.postMessage({ type: "pull" });
		}),
		cancel: (n) => {
			t = !0, e.postMessage({
				type: "cancel",
				reason: n
			}), queueMicrotask(() => e.close());
		}
	});
}, an = (e, t) => {
	let n = Mt(e.port, t);
	return n.start(), e.credit ? nn(n) : rn(n);
}, on = /* @__PURE__ */ t({
	box: () => ln,
	isType: () => cn,
	objectsOnly: () => !0,
	revive: () => K,
	type: () => sn
}), sn = "writableStream", cn = (e) => e instanceof WritableStream, ln = (e, t) => {
	let { localPort: n, boxedRemote: r } = Ft(t), i = e.getWriter(), a = !1, o = (e, t) => e.then(() => n.postMessage({ type: "ack" })).catch((e) => n.postMessage({
		type: "err",
		error: e?.message ?? String(e)
	})).then(() => {
		t && (a = !0, queueMicrotask(() => n.close()));
	});
	return n.addEventListener("message", ({ data: e }) => {
		!e || typeof e != "object" || !("type" in e) || (e.type === "write" ? o(i.write(e.chunk), !1) : e.type === "close" ? o(i.close(), !0) : e.type === "abort" && o(i.abort(e.reason), !0));
	}), n.addEventListener("messageerror", () => {
		n.postMessage({
			type: "err",
			error: "osra: a chunk failed to deserialize on this platform"
		});
	}), n.addEventListener("close", () => {
		a || (a = !0, i.abort(/* @__PURE__ */ Error("osra: connection closed")).catch(() => {}));
	}, { once: !0 }), n.start(), {
		...k,
		type: sn,
		port: r,
		...L() ? { transferChunks: !0 } : {}
	};
}, K = (e, t) => {
	let n = Mt(e.port, t);
	n.start();
	let r = /* @__PURE__ */ new Set(), i = !1;
	n.addEventListener("close", () => {
		i = !0;
		let e = /* @__PURE__ */ Error("osra: connection closed");
		for (let t of [...r]) t(e);
		r.clear();
	}, { once: !0 });
	let a = Promise.resolve(), o = (e) => {
		let t = a.then(() => new Promise((t, a) => {
			if (i) {
				a(/* @__PURE__ */ Error("osra: connection closed"));
				return;
			}
			let o = (e) => {
				r.delete(a), e();
			};
			r.add(a), n.addEventListener("message", ({ data: e }) => {
				!e || typeof e != "object" || !("type" in e) || (e.type === "ack" ? o(t) : e.type === "err" && o(() => a(Error(e.error))));
			}, { once: !0 }), n.postMessage(e);
		}));
		return a = t.catch(() => {}), t;
	}, s = e.transferChunks === !0;
	return new WritableStream({
		write: (e) => o({
			type: "write",
			chunk: s ? tt(e) : e
		}),
		close: () => o({ type: "close" }),
		abort: (e) => o({
			type: "abort",
			reason: e
		})
	});
}, un = /* @__PURE__ */ t({
	box: () => mn,
	isType: () => fn,
	objectsOnly: () => !0,
	revive: () => hn,
	type: () => dn
}), dn = "abortSignal", fn = (e) => e instanceof AbortSignal, pn = /* @__PURE__ */ new WeakMap(), mn = (e, t) => {
	if (e.aborted) return {
		...k,
		type: dn,
		aborted: !0,
		reason: Z(e.reason, t)
	};
	let { localPort: n, boxedRemote: r } = Ft(t), i = () => {
		n.postMessage({
			type: "abort",
			reason: e.reason
		}), n.close(), a();
	}, a = Je(t, () => {
		e.removeEventListener("abort", i), n.close();
	});
	return e.addEventListener("abort", i, { once: !0 }), {
		...k,
		type: dn,
		aborted: !1,
		reason: void 0,
		port: r
	};
}, hn = (e, t) => {
	let n = new AbortController();
	if (e.aborted || e.port === void 0) return n.abort($(e.reason, t)), n.signal;
	let r = Mt(e.port, t);
	return pn.set(n.signal, r), r.start(), r.addEventListener("message", ({ data: e }) => {
		e.type === "abort" && (n.abort($(e.reason, t)), pn.delete(n.signal), r.close());
	}), n.signal;
}, gn = /* @__PURE__ */ t({
	box: () => q,
	isType: () => vn,
	objectsOnly: () => !0,
	revive: () => yn,
	type: () => _n
}), _n = "response", vn = (e) => e instanceof Response, q = (e, t) => ({
	...k,
	type: _n,
	status: e.status,
	statusText: e.statusText,
	headers: Pe(e.headers, t),
	body: e.body ? en(e.body, t) : null,
	url: e.url,
	redirected: e.redirected
}), yn = (e, t) => {
	if (e.status === 0) return Response.error();
	let n = Fe(e.headers, t), r = e.body ? an(e.body, t) : null, i = e.status === 101 || e.status === 204 || e.status === 205 || e.status === 304;
	r && i && r.cancel().catch(() => {});
	let a = new Response(i ? null : r, {
		status: e.status,
		statusText: e.statusText,
		headers: n
	});
	return e.url && Object.defineProperty(a, "url", {
		value: e.url,
		configurable: !0
	}), e.redirected && Object.defineProperty(a, "redirected", {
		value: !0,
		configurable: !0
	}), a;
}, bn = /* @__PURE__ */ t({
	box: () => Cn,
	isType: () => Sn,
	objectsOnly: () => !0,
	revive: () => wn,
	type: () => xn
}), xn = "request", Sn = (e) => e instanceof Request, Cn = (e, t) => ({
	...k,
	type: xn,
	method: e.method,
	url: e.url,
	headers: Pe(e.headers, t),
	body: e.body ? en(e.body, t) : null,
	credentials: e.credentials,
	cache: e.cache,
	mode: e.mode,
	redirect: e.redirect,
	referrer: e.referrer,
	referrerPolicy: e.referrerPolicy,
	integrity: e.integrity,
	keepalive: e.keepalive,
	signal: mn(e.signal, t)
}), wn = (e, t) => {
	let n = Fe(e.headers, t), r = {
		method: e.method,
		headers: n,
		credentials: e.credentials,
		cache: e.cache,
		redirect: e.redirect,
		referrer: e.referrer,
		referrerPolicy: e.referrerPolicy,
		integrity: e.integrity,
		keepalive: e.keepalive,
		signal: hn(e.signal, t)
	};
	return e.mode !== "navigate" && (r.mode = e.mode), e.body && (r.body = an(e.body, t), r.duplex = "half"), new Request(e.url, r);
}, Tn = /* @__PURE__ */ t({
	box: () => Ln,
	boxByReference: () => Rn,
	identity: () => jn,
	isType: () => Pn,
	objectsOnly: () => !0,
	revive: () => zn,
	type: () => En
}), En = "identity", Dn = (e) => e !== null && (typeof e == "object" || typeof e == "function"), On = (e) => {
	if (e === null) return !1;
	let t = typeof e;
	return t === "object" || t === "function" || t === "symbol" && Symbol.keyFor(e) === void 0;
}, kn = /* @__PURE__ */ new WeakMap(), An = (e) => {
	let t = kn.get(e);
	if (t !== void 0) return t;
	let n = globalThis.crypto.randomUUID();
	return kn.set(e, n), n;
}, jn = (e) => (Dn(e) && An(e), e), Mn = /* @__PURE__ */ new WeakMap(), Nn = (e) => {
	let t = Mn.get(e);
	if (t) return t;
	let n = /* @__PURE__ */ new Map(), r = {
		idToLocal: n,
		pins: /* @__PURE__ */ new Map(),
		aliasIds: /* @__PURE__ */ new WeakMap(),
		disposeRegistry: new FinalizationRegistry((t) => {
			if (n.delete(t), !Ye(e)) try {
				e.sendMessage({
					type: "identity-dispose",
					remoteUuid: e.remoteUuid,
					id: t
				});
			} catch {}
		})
	};
	return Mn.set(e, r), e.eventTarget.addEventListener("message", ({ detail: e }) => {
		e?.type === "identity-dispose" && (r.pins.delete(e.id), r.idToLocal.delete(e.id));
	}), Je(e, () => {
		r.pins.clear(), r.idToLocal.clear();
	}), r;
}, Pn = (e) => Dn(e) && kn.has(e), Fn = (e, t) => {
	let n = t.aliasIds.get(e);
	if (n !== void 0) return n;
	let r = An(e), i = t.idToLocal.get(r);
	if (i === void 0 || i.deref() === e) return r;
	let a = globalThis.crypto.randomUUID();
	return t.aliasIds.set(e, a), a;
}, In = (e, t, n) => {
	let r = Fn(e, n);
	if (n.idToLocal.has(r)) return {
		...k,
		type: En,
		id: r
	};
	let i = t();
	return n.idToLocal.set(r, new WeakRef(e)), n.disposeRegistry.register(e, r, e), Lr(() => {}, () => {
		n.idToLocal.delete(r), n.disposeRegistry.unregister(e);
	}), {
		...k,
		type: En,
		id: r,
		inner: i
	};
}, Ln = (e, t) => {
	let n = Nn(t), r = () => Q(e, t, En);
	return On(e) ? In(e, r, n) : {
		...k,
		type: En,
		id: globalThis.crypto.randomUUID(),
		inner: r()
	};
}, Rn = (e, t, n) => In(e, () => t, Nn(n)), zn = (e, t) => {
	let n = Nn(t);
	if (n.pins.has(e.id)) return n.pins.get(e.id);
	let r = n.idToLocal.get(e.id)?.deref();
	if (r !== void 0) return r;
	if (!("inner" in e) || e.inner === void 0) {
		try {
			t.sendMessage({
				type: "identity-dispose",
				remoteUuid: t.remoteUuid,
				id: e.id
			});
		} catch {}
		throw Error(`osra identity: received id=${e.id} with no inner payload and nothing local to resolve it to`);
	}
	let i = $(e.inner, t);
	return n.pins.set(e.id, i), On(i) && (kn.has(i) || kn.set(i, e.id), n.idToLocal.set(e.id, new WeakRef(i))), i;
}, Bn = /* @__PURE__ */ t({
	box: () => Hn,
	isType: () => Vn,
	objectsOnly: () => !0,
	revive: () => Un,
	type: () => "map"
}), Vn = (e) => e instanceof Map, Hn = (e, t) => ({
	...k,
	type: "map",
	entries: Array.from(e, ([e, n]) => [Z(e, t), Z(n, t)])
}), Un = (e, t) => new Map(e.entries.map(([e, n]) => [$(e, t), $(n, t)])), Wn = /* @__PURE__ */ t({
	box: () => Kn,
	isType: () => Gn,
	objectsOnly: () => !0,
	revive: () => qn,
	type: () => "set"
}), Gn = (e) => e instanceof Set, Kn = (e, t) => ({
	...k,
	type: "set",
	values: Array.from(e, (e) => Z(e, t))
}), qn = (e, t) => new Set(e.values.map((e) => $(e, t))), Jn = /* @__PURE__ */ t({
	box: () => Zn,
	isType: () => Xn,
	revive: () => Qn,
	type: () => Yn
}), Yn = "bigint", Xn = (e) => typeof e == "bigint", Zn = (e, t) => ({
	...k,
	type: Yn,
	value: e.toString()
}), Qn = (e, t) => BigInt(e.value), $n = /* @__PURE__ */ t({
	box: () => nr,
	isType: () => tr,
	objectsOnly: () => !0,
	revive: () => rr,
	type: () => er
}), er = "event", tr = (e) => e instanceof Event, nr = (e, t) => ({
	...k,
	type: er,
	eventType: e.type,
	bubbles: e.bubbles,
	cancelable: e.cancelable,
	composed: e.composed,
	...e instanceof CustomEvent ? { detail: Z(e.detail, t) } : {}
}), rr = (e, t) => {
	let n = {
		bubbles: e.bubbles,
		cancelable: e.cancelable,
		composed: e.composed
	};
	return "detail" in e ? new CustomEvent(e.eventType, {
		...n,
		detail: $(e.detail, t)
	}) : new Event(e.eventType, n);
}, ir = /* @__PURE__ */ t({
	box: () => sr,
	isType: () => or,
	objectsOnly: () => !0,
	revive: () => dr,
	type: () => ar
}), ar = "eventTarget", or = (e) => e instanceof EventTarget, sr = (e, t) => {
	let n = [], r = (e) => typeof e == "boolean" ? e : !!e?.capture;
	return {
		...k,
		type: ar,
		addListener: Jt((t, i, a) => {
			n.push({
				eventType: t,
				listener: i,
				capture: r(a)
			}), e.addEventListener(t, i, a);
		}, t),
		removeListener: Jt((t, i, a) => {
			let o = r(a), s = n.findIndex((e) => e.eventType === t && e.listener === i && e.capture === o);
			s !== -1 && n.splice(s, 1), e.removeEventListener(t, i, a);
		}, t),
		removeAllListeners: Jt(() => {
			for (let { eventType: t, listener: r, capture: i } of n.splice(0)) e.removeEventListener(t, r, { capture: i });
		}, t)
	};
}, cr = /* @__PURE__ */ new WeakMap(), lr = (e) => {
	if (typeof e == "function") return e;
	let t = cr.get(e);
	return t || cr.set(e, t = (t) => e.handleEvent(t)), t;
}, ur = (e, t, n, r) => e.find((e) => e.eventType === t && e.listener === n && e.capture === r), dr = (e, t) => {
	let n = W(e.addListener, t), r = W(e.removeListener, t), i = W(e.removeAllListeners, t), a = new EventTarget(), o = [], s = (e) => {
		let t = o.indexOf(e);
		t !== -1 && o.splice(t, 1);
	};
	return Object.defineProperty(a, "addEventListener", { value: (e, t, r) => {
		if (t === null) return;
		let i = lr(t), a = typeof r == "boolean" ? r : !!r?.capture;
		if (ur(o, e, i, a)) return;
		let c = typeof r == "object" && r?.once ? (e) => (s(l), i(e)) : i, l = {
			eventType: e,
			listener: i,
			capture: a,
			wire: c
		};
		o.push(l), (typeof r == "object" ? r?.signal : void 0)?.addEventListener("abort", () => s(l), { once: !0 }), n(e, jn(c), r).catch(() => {});
	} }), Object.defineProperty(a, "removeEventListener", { value: (e, t, n) => {
		if (t === null) return;
		let i = lr(t), a = typeof n == "boolean" ? n : !!n?.capture, c = ur(o, e, i, a);
		c && (s(c), r(e, jn(c.wire), { capture: a }).catch(() => {}));
	} }), ut(a, () => {
		i().catch(() => {});
	}), a;
}, fr = /* @__PURE__ */ t({
	box: () => hr,
	isType: () => mr,
	revive: () => gr,
	type: () => pr
}), pr = "symbol", mr = (e) => typeof e == "symbol", hr = (e, t) => {
	let n = Symbol.keyFor(e);
	return n === void 0 ? Rn(e, {
		...k,
		type: pr,
		description: e.description
	}, t) : {
		...k,
		type: pr,
		registryKey: n
	};
}, gr = (e, t) => "registryKey" in e ? Symbol.for(e.registryKey) : Symbol(e.description), _r = /* @__PURE__ */ t({
	box: () => J,
	isType: () => yr,
	objectsOnly: () => !0,
	revive: () => br,
	type: () => vr
}), vr = "asyncIterator", yr = (e) => !e || typeof e != "object" || typeof ReadableStream < "u" && e instanceof ReadableStream ? !1 : typeof e[Symbol.asyncIterator] == "function", J = (e, t) => {
	let n = e[Symbol.asyncIterator]();
	return {
		...k,
		type: vr,
		next: Jt(((e) => n.next(e)), t),
		return: Jt(((e) => n.return?.(e) ?? Promise.resolve({
			done: !0,
			value: e
		})), t),
		throw: Jt(((e) => n.throw?.(e) ?? Promise.reject(e)), t)
	};
}, br = (e, t) => {
	let n = W(e.next, t), r = W(e.return, t), i = W(e.throw, t), a = {
		next: (...e) => n(...e),
		return: (e) => r(e),
		throw: (e) => i(e),
		[Symbol.asyncIterator]: () => a
	};
	return a;
}, xr = [
	globalThis.File,
	globalThis.FileList,
	globalThis.RegExp,
	globalThis.DataView,
	globalThis.ImageData,
	globalThis.FormData,
	globalThis.DOMException,
	globalThis.DOMMatrix,
	globalThis.DOMMatrixReadOnly,
	globalThis.DOMPoint,
	globalThis.DOMPointReadOnly,
	globalThis.DOMQuad,
	globalThis.DOMRect,
	globalThis.DOMRectReadOnly,
	globalThis.CryptoKey,
	globalThis.FileSystemHandle,
	globalThis.FileSystemFileHandle,
	globalThis.FileSystemDirectoryHandle,
	globalThis.RTCCertificate
], Sr = [
	globalThis.CropTarget,
	globalThis.EncodedAudioChunk,
	globalThis.EncodedVideoChunk,
	globalThis.FencedFrameConfig,
	globalThis.GPUCompilationInfo,
	globalThis.GPUCompilationMessage,
	globalThis.GPUPipelineError,
	globalThis.RTCEncodedAudioFrame,
	globalThis.RTCEncodedVideoFrame,
	globalThis.WebTransportError
], Cr = {
	type: "clonable",
	capableOnly: !0,
	objectsOnly: !0,
	isType: (e) => E(e, xr) || E(e, Sr),
	box: (e, t) => e,
	revive: (e, t) => e
}, wr = [
	globalThis.ImageBitmap,
	globalThis.OffscreenCanvas,
	globalThis.WritableStream,
	globalThis.TransformStream,
	globalThis.MediaStreamTrack,
	globalThis.RTCDataChannel
], Tr = [
	globalThis.AudioData,
	globalThis.VideoFrame,
	globalThis.MediaSourceHandle,
	globalThis.MIDIAccess,
	globalThis.WebTransportReceiveStream,
	globalThis.WebTransportSendStream
], Er = {
	type: "transferable",
	capableOnly: !0,
	objectsOnly: !0,
	isType: (e) => E(e, wr) || E(e, Tr),
	box: (e, t) => e,
	revive: (e, t) => e
}, Dr = {
	type: "blob",
	capableOnly: !0,
	objectsOnly: !0,
	isType: (e) => typeof Blob < "u" && e instanceof Blob,
	box: (e, t) => {
		if (O(t.transport)) throw TypeError("osra: Blob is only supported on structured-clone transports, send an ArrayBuffer or Uint8Array instead");
		return e;
	},
	revive: (e, t) => e
}, Or = (e) => {
	if (typeof e != "object" || !e) return !1;
	let t = Object.getPrototypeOf(e);
	return t === Object.prototype || t === null;
}, kr = [
	Ze,
	Tn,
	Ce,
	Ee,
	je,
	Ie,
	He,
	Lt,
	Ut,
	B,
	G,
	on,
	un,
	gn,
	bn,
	Bn,
	Wn,
	Jn,
	fr,
	$n,
	_r,
	{
		type: "nonFiniteNumber",
		isType: (e) => typeof e == "number" && !Number.isFinite(e),
		box: (e, t) => O(t.transport) ? {
			...k,
			type: "nonFiniteNumber",
			value: String(e)
		} : e,
		revive: (e, t) => Number(e.value)
	},
	{
		type: "undefined",
		isType: (e) => e === void 0,
		box: (e, t) => O(t.transport) ? {
			...k,
			type: "undefined"
		} : e,
		revive: (e, t) => void 0
	},
	Cr,
	Er,
	Dr,
	ir,
	{
		type: "unclonable",
		objectsOnly: !0,
		isType: (e) => {
			if (typeof e != "object" || !e || Array.isArray(e) || Or(e)) return !1;
			try {
				return structuredClone(e), !1;
			} catch {
				return !0;
			}
		},
		box: (e, t) => ({
			...k,
			type: "unclonable"
		}),
		revive: (e, t) => ({})
	}
], Ar = (e, t) => t.find((t) => t.type === e.type), jr = (e) => !!e && typeof e == "object" && Object.getPrototypeOf(e) === Object.prototype, Mr = (e, t) => Array.isArray(e) ? e.map((e) => t(e)) : jr(e) ? Object.fromEntries(Object.entries(e).map(([e, n]) => [e, t(n)])) : e, Nr = /* @__PURE__ */ new WeakSet(), Pr = /* @__PURE__ */ new WeakSet(), Fr = 0, Ir = [], Lr = (e, t) => {
	Fr === 0 ? e() : Ir.push({
		commit: e,
		rollback: t
	});
}, Rr = (e) => {
	let t = Ir;
	Ir = [];
	for (let n of t) try {
		e ? n.rollback() : n.commit();
	} catch {}
}, zr = (e) => e !== null && (typeof e == "object" || typeof e == "function"), Y = /* @__PURE__ */ new WeakMap(), Br = (e) => {
	let t = Y.get(e);
	if (t) return t;
	let n = e.filter((e) => !e.objectsOnly);
	return Y.set(e, n), n;
}, X = (e, t, n) => {
	let r = (e === null || typeof e != "object" && typeof e != "function" ? Br(t.revivableModules) : t.revivableModules).find((t) => t.type !== n && t.isType(e));
	return r ? r.box(e, t) : Mr(e, (e) => Z(e, t));
}, Z = (e, t) => {
	if (be(e)) return e;
	let n = zr(e);
	if (n) {
		if (Nr.has(e)) throw TypeError("osra: cannot serialize a circular structure - break the cycle or send the container by reference");
		Nr.add(e);
	}
	Fr++;
	let r = !0;
	try {
		let n = X(e, t);
		return r = !1, n;
	} finally {
		n && Nr.delete(e), Fr--, Fr === 0 && Rr(r);
	}
}, Q = (e, t, n) => X(e, t, n), $ = (e, t) => {
	let n = zr(e);
	if (n) {
		if (Pr.has(e)) throw TypeError("osra: cannot revive a circular structure");
		Pr.add(e);
	}
	try {
		if (be(e)) {
			let n = Ar(e, t.revivableModules);
			if (n) return n.revive(e, t);
		}
		return Mr(e, (e) => $(e, t));
	} finally {
		n && Pr.delete(e);
	}
}, Vr = /* @__PURE__ */ t({
	init: () => Wr,
	startBidirectionalConnection: () => Ur,
	type: () => Hr
}), Hr = "bidirectional", Ur = ({ transport: e, value: t, remoteUuid: n, eventTarget: r, send: i, revivableModules: a }) => {
	let o = {
		transport: e,
		remoteUuid: n,
		sendMessage: i,
		eventTarget: r,
		revivableModules: a
	};
	for (let e of a) e.init?.(o);
	let { promise: s, resolve: c } = Promise.withResolvers();
	return r.addEventListener("message", function e({ detail: t }) {
		t.type === "init" && (c(t.data), r.removeEventListener("message", e));
	}), i({
		type: "init",
		remoteUuid: n,
		data: Z(t, o)
	}), {
		revivableContext: o,
		remoteValue: s.then((e) => $(e, o))
	};
}, Wr = (e) => {
	if (!(ue(e.transport) && de(e.transport))) return;
	if (e.protocolEventTarget.addEventListener("message", ({ detail: { message: t, peer: n } }) => {
		if (t.type === "announce") {
			if (!t.remoteUuid) {
				e.sendMessage({
					type: "announce",
					remoteUuid: t.uuid
				});
				return;
			}
			if (t.remoteUuid !== e.getUuid() || e.connectionContexts.has(t.uuid)) return;
			e.sendMessage({
				type: "announce",
				remoteUuid: t.uuid
			});
			let r = e.createConnectionEventTarget(), i = {
				...n(),
				abort: () => e.abortConnection(t.uuid)
			}, a;
			try {
				let n = e.valueFor(i);
				if (e.claimPendingAbort(t.uuid)) {
					e.sendMessage({
						type: "close",
						remoteUuid: t.uuid
					});
					return;
				}
				a = Ur({
					transport: e.transport,
					value: n,
					remoteUuid: t.uuid,
					eventTarget: r,
					send: (t) => e.sendMessage(t),
					revivableModules: e.revivableModules
				});
			} catch (n) {
				e.sendMessage({
					type: "close",
					remoteUuid: t.uuid
				}), e.rejectRemoteValue(n);
				return;
			}
			let o = {
				type: "bidirectional",
				eventTarget: r,
				connection: a
			};
			e.connectionContexts.set(t.uuid, o), o.connection.remoteValue.then((t) => e.addConnection(i, t), (t) => e.rejectRemoteValue(t));
			return;
		}
		if (t.type === "close") {
			if (t.remoteUuid !== e.getUuid()) return;
			let n = e.connectionContexts.get(t.uuid);
			if (!n) return;
			e.connectionContexts.delete(t.uuid), Xe(n.connection.revivableContext), e.rejectRemoteValue(/* @__PURE__ */ Error("osra: peer closed the connection"));
			return;
		}
		if (t.remoteUuid !== e.getUuid()) return;
		let r = e.connectionContexts.get(t.uuid);
		r && r.eventTarget.dispatchEvent(new CustomEvent("message", { detail: t }));
	}), e.presetRemoteUuid !== void 0) {
		let t = e.presetRemoteUuid, n = e.createConnectionEventTarget(), r, i;
		try {
			i = { abort: () => e.abortConnection(t) };
			let a = e.valueFor(i);
			if (e.claimPendingAbort(t)) {
				e.sendMessage({
					type: "close",
					remoteUuid: t
				});
				return;
			}
			r = Ur({
				transport: e.transport,
				value: a,
				remoteUuid: e.presetRemoteUuid,
				eventTarget: n,
				send: (t) => e.sendMessage(t),
				revivableModules: e.revivableModules
			});
		} catch (n) {
			e.sendMessage({
				type: "close",
				remoteUuid: t
			}), e.rejectRemoteValue(n);
			return;
		}
		let a = {
			type: "bidirectional",
			eventTarget: n,
			connection: r
		};
		e.connectionContexts.set(e.presetRemoteUuid, a), a.connection.remoteValue.then((t) => e.addConnection(i, t), (t) => e.rejectRemoteValue(t));
		return;
	}
	let t = 50, n, r = () => {
		if (!(e.unregisterSignal?.aborted || e.connectionContexts.size > 0)) {
			try {
				e.sendMessage({ type: "announce" }, "*");
			} catch {}
			n = setTimeout(r, t), t = Math.min(t * 2, 1e3);
		}
	};
	e.unregisterSignal?.addEventListener("abort", () => clearTimeout(n), { once: !0 }), r();
}, Gr = () => new EventTarget(), Kr = (e) => {
	let t = he(e), n = t ? e.emit : e, r = t ? e.receive : e;
	return {
		isJson: t && "isJson" in e && e.isJson !== void 0 ? e.isJson : n !== void 0 && O(n) || r !== void 0 && O(r),
		...n === void 0 ? {} : { emit: n },
		...r === void 0 ? {} : { receive: r }
	};
}, qr = (e) => e ? e(kr) : kr, Jr = 32, Yr = () => {
	let e = [], t = /* @__PURE__ */ new Set(), n = !1, r = () => ({
		value: void 0,
		done: !0
	});
	return {
		push: (r) => {
			if (!n) {
				if (t.size === 0) {
					e.push(r), e.length > Jr && e.shift();
					return;
				}
				for (let e of t) {
					let t = e.wake;
					t ? (e.wake = void 0, t({
						value: r,
						done: !1
					})) : e.buffered.push(r);
				}
			}
		},
		close: () => {
			n = !0;
			for (let e of t) {
				let t = e.wake;
				e.wake = void 0, t?.(r());
			}
		},
		iterate: () => {
			let i = { buffered: [...e] };
			t.add(i);
			let a = !1;
			return {
				[Symbol.asyncIterator]() {
					return this;
				},
				next: () => {
					if (a) return Promise.resolve(r());
					let e = i.buffered.shift();
					return e ? Promise.resolve({
						value: e,
						done: !1
					}) : n ? Promise.resolve(r()) : new Promise((e) => {
						i.wake = e;
					});
				},
				return: () => {
					a = !0, t.delete(i);
					let e = i.wake;
					return i.wake = void 0, e?.(r()), Promise.resolve(r());
				}
			};
		}
	};
}, Xr = (e, t, n) => {
	let r = e.then(n);
	r.catch(() => {});
	let i = () => {
		let e = t.iterate();
		return {
			[Symbol.asyncIterator]() {
				return this;
			},
			next: () => e.next().then((e) => e.done ? {
				value: void 0,
				done: !0
			} : {
				value: n(e.value),
				done: !1
			}),
			return: () => e.return?.() ?? Promise.resolve({
				value: void 0,
				done: !0
			})
		};
	};
	return Object.assign(r, { [Symbol.asyncIterator]: i });
}, Zr = Symbol.for("osra.context"), Qr = (e) => typeof e == "object" && !!e && Zr in e, $r = [Vr], ei = (e, { transport: t, name: i, remoteName: a, key: o = r, origin: s = "*", unregisterSignal: c, revivableModules: u, uuid: d, remoteUuid: p, connection: m = ({ value: e }) => e }) => {
	let h = m, g = Kr(t);
	if (!(ue(g) && de(g))) {
		let e = Yr();
		e.close();
		let t = Promise.reject(/* @__PURE__ */ Error("osra: transport must be able to both emit and receive to establish a connection; pass a bidirectional platform transport or a custom { emit, receive } pair"));
		return t.catch(() => {}), Xr(t, e, h);
	}
	let ee = qr(u), _ = /* @__PURE__ */ new Map(), v = /* @__PURE__ */ new Set(), y = Yr(), { promise: b, resolve: x, reject: S } = Promise.withResolvers();
	b.catch(() => {});
	let C = d ?? globalThis.crypto.randomUUID(), w = (e, t = s) => {
		let r = {
			[n]: o,
			name: i,
			uuid: C,
			...e
		}, a = ct(r);
		f(g, r, t, a), H(a);
	}, T = (e, t) => {
		c?.aborted || w(e, t);
	}, E = Gr(), te = {
		transport: g,
		valueFor: (t) => Qr(e) ? e[Zr](t) : e,
		revivableModules: ee,
		connectionContexts: _,
		getUuid: () => C,
		presetRemoteUuid: p,
		sendMessage: T,
		protocolEventTarget: E,
		rejectRemoteValue: S,
		abortConnection: (e) => {
			let t = _.get(e);
			t ? (_.delete(e), w({
				type: "close",
				remoteUuid: e
			}), Xe(t.connection.revivableContext), S(/* @__PURE__ */ Error("osra: connection aborted"))) : v.add(e);
		},
		claimPendingAbort: (e) => v.delete(e),
		addConnection: (e, t) => {
			let n = {
				value: t,
				context: e
			};
			x(n), y.push(n);
		},
		createConnectionEventTarget: Gr,
		unregisterSignal: c
	};
	if (l({
		listener: (e, t) => {
			e.uuid !== C && E.dispatchEvent(new CustomEvent("message", { detail: {
				message: e,
				peer: () => ({
					...t.origin ? { origin: t.origin } : {},
					...t.source ? { source: t.source } : {},
					...t.port ? { port: t.port } : {},
					...t.sender ? { sender: t.sender } : {}
				})
			} }));
		},
		transport: g,
		remoteName: a,
		key: o,
		origin: s,
		unregisterSignal: c
	}), c?.aborted) return S(c.reason), y.close(), Xr(b, y, h);
	c?.addEventListener("abort", () => {
		for (let [e, t] of _) w({
			type: "close",
			remoteUuid: e
		}), Xe(t.connection.revivableContext);
		_.clear(), y.close(), S(c.reason);
	}, { once: !0 });
	for (let e of $r) e.init(te);
	return Xr(b, y, h);
}, ti = (e, t) => ei(e, t), ni = {};
// dist/libav.js
(function(e, t) {
	var n = (() => {
		var e = typeof document < "u" ? document.currentScript?.src : void 0;
		return (async function(t = {}) {
			var n, r = t, i, a, o = new Promise((e, t) => {
				i = e, a = t;
			}), s = !0, c = Object.assign({}, r), l = "./this.program", u = (e, t) => {
				throw t;
			}, d = "";
			function f(e) {
				return r.locateFile ? r.locateFile(e, d) : d + e;
			}
			var p, m;
			s && (typeof document < "u" && document.currentScript && (d = document.currentScript.src), e && (d = e), d = d.startsWith("blob:") ? "" : d.slice(0, d.replace(/[?#].*/, "").lastIndexOf("/") + 1), p = async (e) => {
				var t = await fetch(e, { credentials: "same-origin" });
				if (t.ok) return t.arrayBuffer();
				throw Error(t.status + " : " + t.url);
			});
			var h = r.print || console.log.bind(console), g = r.printErr || console.error.bind(console);
			Object.assign(r, c), c = null, r.arguments && r.arguments, r.thisProgram && (l = r.thisProgram);
			var ee = r.wasmBinary, _, v = !1, y, b, x, S, C, w, T, E, te, ne, re;
			function ie() {
				var e = _.buffer;
				r.HEAP8 = b = new Int8Array(e), r.HEAP16 = S = new Int16Array(e), r.HEAPU8 = x = new Uint8Array(e), r.HEAPU16 = C = new Uint16Array(e), r.HEAP32 = w = new Int32Array(e), r.HEAPU32 = T = new Uint32Array(e), r.HEAPF32 = E = new Float32Array(e), r.HEAPF64 = re = new Float64Array(e), r.HEAP64 = te = new BigInt64Array(e), r.HEAPU64 = ne = new BigUint64Array(e);
			}
			function ae() {
				if (r.preRun) for (typeof r.preRun == "function" && (r.preRun = [r.preRun]); r.preRun.length;) Ce(r.preRun.shift());
				k(Se);
			}
			function oe() {
				Y.Da();
			}
			function se() {
				if (r.postRun) for (typeof r.postRun == "function" && (r.postRun = [r.postRun]); r.postRun.length;) xe(r.postRun.shift());
				k(be);
			}
			var D = 0, ce = null;
			function le(e) {
				D++, r.monitorRunDependencies?.(D);
			}
			function O(e) {
				if (D--, r.monitorRunDependencies?.(D), D == 0 && ce) {
					var t = ce;
					ce = null, t();
				}
			}
			function ue(e) {
				r.onAbort?.(e), e = "Aborted(" + e + ")", g(e), v = !0, e += ". Build with -sASSERTIONS for more info.";
				var t = new WebAssembly.RuntimeError(e);
				throw a(t), t;
			}
			var de;
			function fe() {
				return f("libav.wasm");
			}
			function pe(e) {
				if (e == de && ee) return new Uint8Array(ee);
				if (m) return m(e);
				throw "both async and sync fetching of the wasm failed";
			}
			async function me(e) {
				if (!ee) try {
					var t = await p(e);
					return new Uint8Array(t);
				} catch {}
				return pe(e);
			}
			async function he(e, t) {
				try {
					var n = await me(e);
					return await WebAssembly.instantiate(n, t);
				} catch (e) {
					g(`failed to asynchronously prepare wasm: ${e}`), ue(e);
				}
			}
			async function ge(e, t, n) {
				if (!e && typeof WebAssembly.instantiateStreaming == "function") try {
					var r = fetch(t, { credentials: "same-origin" });
					return await WebAssembly.instantiateStreaming(r, n);
				} catch (e) {
					g(`wasm streaming compile failed: ${e}`), g("falling back to ArrayBuffer instantiation");
				}
				return he(t, n);
			}
			function _e() {
				return { a: zr };
			}
			async function ve() {
				function e(e, t) {
					return Y = e.exports, Y = K.instrumentWasmExports(Y), _ = Y.Ca, ie(), Kt = Y.Fa, O("wasm-instantiate"), Y;
				}
				le("wasm-instantiate");
				function t(t) {
					return e(t.instance);
				}
				var n = _e();
				if (r.instantiateWasm) return new Promise((t, i) => {
					r.instantiateWasm(n, (n, r) => {
						e(n, r), t(n.exports);
					});
				});
				de ??= fe();
				try {
					return t(await ge(ee, de, n));
				} catch (e) {
					return a(e), Promise.reject(e);
				}
			}
			class ye {
				name = "ExitStatus";
				constructor(e) {
					this.message = `Program terminated with exit(${e})`, this.status = e;
				}
			}
			var k = (e) => {
				for (; e.length > 0;) e.shift()(r);
			}, be = [], xe = (e) => be.unshift(e), Se = [], Ce = (e) => Se.unshift(e), we = r.noExitRuntime || !0, A = (e) => Vr(e), j = () => Ur(), Te = typeof TextDecoder < "u" ? new TextDecoder() : void 0, Ee = (e, t = 0, n = NaN) => {
				for (var r = t + n, i = t; e[i] && !(i >= r);) ++i;
				if (i - t > 16 && e.buffer && Te) return Te.decode(e.subarray(t, i));
				for (var a = ""; t < i;) {
					var o = e[t++];
					if (!(o & 128)) a += String.fromCharCode(o);
					else {
						var s = e[t++] & 63;
						if ((o & 224) == 192) a += String.fromCharCode((o & 31) << 6 | s);
						else {
							var c = e[t++] & 63;
							if (o = (o & 240) == 224 ? (o & 15) << 12 | s << 6 | c : (o & 7) << 18 | s << 12 | c << 6 | e[t++] & 63, o < 65536) a += String.fromCharCode(o);
							else {
								var l = o - 65536;
								a += String.fromCharCode(55296 | l >> 10, 56320 | l & 1023);
							}
						}
					}
				}
				return a;
			}, De = (e, t) => e ? Ee(x, e, t) : "", Oe = (e, t, n, r) => ue(`Assertion failed: ${De(e)}, at: ` + [
				t ? De(t) : "unknown filename",
				n,
				r ? De(r) : "unknown function"
			]), ke = [], Ae = 0, je = (e) => {
				var t = new Ne(e);
				return t.get_caught() || (t.set_caught(!0), Ae--), t.set_rethrown(!1), ke.push(t), Wr(e), qr(e);
			}, Me = 0;
			class Ne {
				constructor(e) {
					this.excPtr = e, this.ptr = e - 24;
				}
				set_type(e) {
					T[this.ptr + 4 >> 2] = e;
				}
				get_type() {
					return T[this.ptr + 4 >> 2];
				}
				set_destructor(e) {
					T[this.ptr + 8 >> 2] = e;
				}
				get_destructor() {
					return T[this.ptr + 8 >> 2];
				}
				set_caught(e) {
					e = +!!e, b[this.ptr + 12] = e;
				}
				get_caught() {
					return b[this.ptr + 12] != 0;
				}
				set_rethrown(e) {
					e = +!!e, b[this.ptr + 13] = e;
				}
				get_rethrown() {
					return b[this.ptr + 13] != 0;
				}
				init(e, t) {
					this.set_adjusted_ptr(0), this.set_type(e), this.set_destructor(t);
				}
				set_adjusted_ptr(e) {
					T[this.ptr + 16 >> 2] = e;
				}
				get_adjusted_ptr() {
					return T[this.ptr + 16 >> 2];
				}
			}
			var Pe = (e) => {
				throw Me ||= e, Me;
			}, Fe = (e) => $(e), Ie = (e) => {
				var t = Me;
				if (!t) return Fe(0), 0;
				var n = new Ne(t);
				n.set_adjusted_ptr(t);
				var r = n.get_type();
				if (!r) return Fe(0), t;
				for (var i of e) {
					if (i === 0 || i === r) break;
					if (Kr(i, r, n.ptr + 16)) return Fe(i), t;
				}
				return Fe(r), t;
			}, Le = () => Ie([]), Re = (e) => Ie([e]), ze = (e, t, n) => {
				throw new Ne(e).init(t, n), Me = e, Ae++, Me;
			}, Be = (e, t, n, r) => {};
			function Ve(e, t, n) {
				return 0;
			}
			var He = (e, t) => {}, Ue = (e, t, n, r) => {
				if (!(r > 0)) return 0;
				for (var i = n, a = n + r - 1, o = 0; o < e.length; ++o) {
					var s = e.charCodeAt(o);
					if (s >= 55296 && s <= 57343) {
						var c = e.charCodeAt(++o);
						s = 65536 + ((s & 1023) << 10) | c & 1023;
					}
					if (s <= 127) {
						if (n >= a) break;
						t[n++] = s;
					} else if (s <= 2047) {
						if (n + 1 >= a) break;
						t[n++] = 192 | s >> 6, t[n++] = 128 | s & 63;
					} else if (s <= 65535) {
						if (n + 2 >= a) break;
						t[n++] = 224 | s >> 12, t[n++] = 128 | s >> 6 & 63, t[n++] = 128 | s & 63;
					} else {
						if (n + 3 >= a) break;
						t[n++] = 240 | s >> 18, t[n++] = 128 | s >> 12 & 63, t[n++] = 128 | s >> 6 & 63, t[n++] = 128 | s & 63;
					}
				}
				return t[n] = 0, n - i;
			}, M = (e, t, n) => Ue(e, x, t, n), We = (e, t, n) => {};
			function Ge(e, t, n) {
				return 0;
			}
			var Ke = (e, t) => {}, qe = (e, t, n) => {}, Je = (e, t, n, r) => {};
			function Ye(e, t, n, r) {}
			var Xe = (e, t, n, r) => {}, Ze = (e) => {}, N = (e, t) => {}, Qe = (e, t, n) => {}, P = () => ue(""), $e = {}, F = (e) => {
				for (; e.length;) {
					var t = e.pop();
					e.pop()(t);
				}
			};
			function et(e) {
				return this.fromWireType(T[e >> 2]);
			}
			var I = {}, L = {}, tt = {}, nt, rt = (e) => {
				throw new nt(e);
			}, it = (e, t, n) => {
				e.forEach((e) => tt[e] = t);
				function r(t) {
					var r = n(t);
					r.length !== e.length && rt("Mismatched type converter count");
					for (var i = 0; i < e.length; ++i) B(e[i], r[i]);
				}
				var i = Array(t.length), a = [], o = 0;
				t.forEach((e, t) => {
					L.hasOwnProperty(e) ? i[t] = L[e] : (a.push(e), I.hasOwnProperty(e) || (I[e] = []), I[e].push(() => {
						i[t] = L[e], ++o, o === a.length && r(i);
					}));
				}), a.length === 0 && r(i);
			}, at = (e) => {
				var t = $e[e];
				delete $e[e];
				var n = t.rawConstructor, r = t.rawDestructor, i = t.fields, a = i.map((e) => e.getterReturnType).concat(i.map((e) => e.setterArgumentType));
				it([e], a, (e) => {
					var a = {};
					return i.forEach((t, n) => {
						var r = t.fieldName, o = e[n], s = t.getter, c = t.getterContext, l = e[n + i.length], u = t.setter, d = t.setterContext;
						a[r] = {
							read: (e) => o.fromWireType(s(c, e)),
							write: (e, t) => {
								var n = [];
								u(d, e, l.toWireType(n, t)), F(n);
							}
						};
					}), [{
						name: t.name,
						fromWireType: (e) => {
							var t = {};
							for (var n in a) t[n] = a[n].read(e);
							return r(e), t;
						},
						toWireType: (e, t) => {
							for (var i in a) if (!(i in t)) throw TypeError(`Missing field: "${i}"`);
							var o = n();
							for (i in a) a[i].write(o, t[i]);
							return e !== null && e.push(r, o), o;
						},
						argPackAdvance: V,
						readValueFromPointer: et,
						destructorFunction: r
					}];
				});
			}, ot = (e) => {
				if (e === null) return "null";
				var t = typeof e;
				return t === "object" || t === "array" || t === "function" ? e.toString() : "" + e;
			}, st = () => {
				for (var e = Array(256), t = 0; t < 256; ++t) e[t] = String.fromCharCode(t);
				ct = e;
			}, ct, R = (e) => {
				for (var t = "", n = e; x[n];) t += ct[x[n++]];
				return t;
			}, lt, z = (e) => {
				throw new lt(e);
			};
			function ut(e, t, n = {}) {
				var r = t.name;
				if (e || z(`type "${r}" must have a positive integer typeid pointer`), L.hasOwnProperty(e)) {
					if (n.ignoreDuplicateRegistrations) return;
					z(`Cannot register type '${r}' twice`);
				}
				if (L[e] = t, delete tt[e], I.hasOwnProperty(e)) {
					var i = I[e];
					delete I[e], i.forEach((e) => e());
				}
			}
			function B(e, t, n = {}) {
				return ut(e, t, n);
			}
			var dt = (e, t, n) => {
				switch (t) {
					case 1: return n ? (e) => b[e] : (e) => x[e];
					case 2: return n ? (e) => S[e >> 1] : (e) => C[e >> 1];
					case 4: return n ? (e) => w[e >> 2] : (e) => T[e >> 2];
					case 8: return n ? (e) => te[e >> 3] : (e) => ne[e >> 3];
					default: throw TypeError(`invalid integer width (${t}): ${e}`);
				}
			}, ft = (e, t, n, r, i) => {
				t = R(t);
				var a = t.indexOf("u") != -1;
				a && (i = (1n << 64n) - 1n), B(e, {
					name: t,
					fromWireType: (e) => e,
					toWireType: function(e, t) {
						if (typeof t != "bigint" && typeof t != "number") throw TypeError(`Cannot convert "${ot(t)}" to ${this.name}`);
						return typeof t == "number" && (t = BigInt(t)), t;
					},
					argPackAdvance: V,
					readValueFromPointer: dt(t, n, !a),
					destructorFunction: null
				});
			}, V = 8, pt = (e, t, n, r) => {
				t = R(t), B(e, {
					name: t,
					fromWireType: function(e) {
						return !!e;
					},
					toWireType: function(e, t) {
						return t ? n : r;
					},
					argPackAdvance: V,
					readValueFromPointer: function(e) {
						return this.fromWireType(x[e]);
					},
					destructorFunction: null
				});
			}, mt = (e) => ({
				count: e.count,
				deleteScheduled: e.deleteScheduled,
				preservePointerOnDelete: e.preservePointerOnDelete,
				ptr: e.ptr,
				ptrType: e.ptrType,
				smartPtr: e.smartPtr,
				smartPtrType: e.smartPtrType
			}), ht = (e) => {
				function t(e) {
					return e.$$.ptrType.registeredClass.name;
				}
				z(t(e) + " instance already deleted");
			}, gt = !1, _t = (e) => {}, vt = (e) => {
				e.smartPtr ? e.smartPtrType.rawDestructor(e.smartPtr) : e.ptrType.registeredClass.rawDestructor(e.ptr);
			}, yt = (e) => {
				--e.count.value, e.count.value === 0 && vt(e);
			}, bt = (e, t, n) => {
				if (t === n) return e;
				if (n.baseClass === void 0) return null;
				var r = bt(e, t, n.baseClass);
				return r === null ? null : n.downcast(r);
			}, xt = {}, St = {}, Ct = (e, t) => {
				for (t === void 0 && z("ptr should not be undefined"); e.baseClass;) t = e.upcast(t), e = e.baseClass;
				return t;
			}, wt = (e, t) => (t = Ct(e, t), St[t]), Tt = (e, t) => (t.ptrType && t.ptr || rt("makeClassHandle requires ptr and ptrType"), !!t.smartPtrType != !!t.smartPtr && rt("Both smartPtrType and smartPtr must be specified"), t.count = { value: 1 }, Dt(Object.create(e, { $$: {
				value: t,
				writable: !0
			} })));
			function Et(e) {
				var t = this.getPointee(e);
				if (!t) return this.destructor(e), null;
				var n = wt(this.registeredClass, t);
				if (n !== void 0) {
					if (n.$$.count.value === 0) return n.$$.ptr = t, n.$$.smartPtr = e, n.clone();
					var r = n.clone();
					return this.destructor(e), r;
				}
				function i() {
					return this.isSmartPointer ? Tt(this.registeredClass.instancePrototype, {
						ptrType: this.pointeeType,
						ptr: t,
						smartPtrType: this,
						smartPtr: e
					}) : Tt(this.registeredClass.instancePrototype, {
						ptrType: this,
						ptr: e
					});
				}
				var a = xt[this.registeredClass.getActualType(t)];
				if (!a) return i.call(this);
				var o = this.isConst ? a.constPointerType : a.pointerType, s = bt(t, this.registeredClass, o.registeredClass);
				return s === null ? i.call(this) : this.isSmartPointer ? Tt(o.registeredClass.instancePrototype, {
					ptrType: o,
					ptr: s,
					smartPtrType: this,
					smartPtr: e
				}) : Tt(o.registeredClass.instancePrototype, {
					ptrType: o,
					ptr: s
				});
			}
			var Dt = (e) => typeof FinalizationRegistry > "u" ? (Dt = (e) => e, e) : (gt = new FinalizationRegistry((e) => {
				yt(e.$$);
			}), Dt = (e) => {
				var t = e.$$;
				if (t.smartPtr) {
					var n = { $$: t };
					gt.register(e, n, e);
				}
				return e;
			}, _t = (e) => gt.unregister(e), Dt(e)), Ot = [], kt = () => {
				for (; Ot.length;) {
					var e = Ot.pop();
					e.$$.deleteScheduled = !1, e.delete();
				}
			}, At, jt = () => {
				Object.assign(Mt.prototype, {
					isAliasOf(e) {
						if (!(this instanceof Mt) || !(e instanceof Mt)) return !1;
						var t = this.$$.ptrType.registeredClass, n = this.$$.ptr;
						e.$$ = e.$$;
						for (var r = e.$$.ptrType.registeredClass, i = e.$$.ptr; t.baseClass;) n = t.upcast(n), t = t.baseClass;
						for (; r.baseClass;) i = r.upcast(i), r = r.baseClass;
						return t === r && n === i;
					},
					clone() {
						if (this.$$.ptr || ht(this), this.$$.preservePointerOnDelete) return this.$$.count.value += 1, this;
						var e = Dt(Object.create(Object.getPrototypeOf(this), { $$: { value: mt(this.$$) } }));
						return e.$$.count.value += 1, e.$$.deleteScheduled = !1, e;
					},
					delete() {
						this.$$.ptr || ht(this), this.$$.deleteScheduled && !this.$$.preservePointerOnDelete && z("Object already scheduled for deletion"), _t(this), yt(this.$$), this.$$.preservePointerOnDelete || (this.$$.smartPtr = void 0, this.$$.ptr = void 0);
					},
					isDeleted() {
						return !this.$$.ptr;
					},
					deleteLater() {
						return this.$$.ptr || ht(this), this.$$.deleteScheduled && !this.$$.preservePointerOnDelete && z("Object already scheduled for deletion"), Ot.push(this), Ot.length === 1 && At && At(kt), this.$$.deleteScheduled = !0, this;
					}
				});
			};
			function Mt() {}
			var Nt = (e, t) => Object.defineProperty(t, "name", { value: e }), H = (e, t, n) => {
				if (e[t].overloadTable === void 0) {
					var r = e[t];
					e[t] = function(...r) {
						return e[t].overloadTable.hasOwnProperty(r.length) || z(`Function '${n}' called with an invalid number of arguments (${r.length}) - expects one of (${e[t].overloadTable})!`), e[t].overloadTable[r.length].apply(this, r);
					}, e[t].overloadTable = [], e[t].overloadTable[r.argCount] = r;
				}
			}, Pt = (e, t, n) => {
				r.hasOwnProperty(e) ? ((n === void 0 || r[e].overloadTable !== void 0 && r[e].overloadTable[n] !== void 0) && z(`Cannot register public name '${e}' twice`), H(r, e, e), r[e].overloadTable.hasOwnProperty(n) && z(`Cannot register multiple overloads of a function with the same number of arguments (${n})!`), r[e].overloadTable[n] = t) : (r[e] = t, r[e].argCount = n);
			}, Ft = 48, It = 57, Lt = (e) => {
				e = e.replace(/[^a-zA-Z0-9_]/g, "$");
				var t = e.charCodeAt(0);
				return t >= Ft && t <= It ? `_${e}` : e;
			};
			function Rt(e, t, n, r, i, a, o, s) {
				this.name = e, this.constructor = t, this.instancePrototype = n, this.rawDestructor = r, this.baseClass = i, this.getActualType = a, this.upcast = o, this.downcast = s, this.pureVirtualFunctions = [];
			}
			var zt = (e, t, n) => {
				for (; t !== n;) t.upcast || z(`Expected null or instance of ${n.name}, got an instance of ${t.name}`), e = t.upcast(e), t = t.baseClass;
				return e;
			};
			function Bt(e, t) {
				if (t === null) return this.isReference && z(`null is not a valid ${this.name}`), 0;
				t.$$ || z(`Cannot pass "${ot(t)}" as a ${this.name}`), t.$$.ptr || z(`Cannot pass deleted object as a pointer of type ${this.name}`);
				var n = t.$$.ptrType.registeredClass;
				return zt(t.$$.ptr, n, this.registeredClass);
			}
			function U(e, t) {
				var n;
				if (t === null) return this.isReference && z(`null is not a valid ${this.name}`), this.isSmartPointer ? (n = this.rawConstructor(), e !== null && e.push(this.rawDestructor, n), n) : 0;
				t && t.$$ || z(`Cannot pass "${ot(t)}" as a ${this.name}`), t.$$.ptr || z(`Cannot pass deleted object as a pointer of type ${this.name}`), !this.isConst && t.$$.ptrType.isConst && z(`Cannot convert argument of type ${t.$$.smartPtrType ? t.$$.smartPtrType.name : t.$$.ptrType.name} to parameter type ${this.name}`);
				var r = t.$$.ptrType.registeredClass;
				if (n = zt(t.$$.ptr, r, this.registeredClass), this.isSmartPointer) switch (t.$$.smartPtr === void 0 && z("Passing raw pointer to smart pointer is illegal"), this.sharingPolicy) {
					case 0:
						t.$$.smartPtrType === this ? n = t.$$.smartPtr : z(`Cannot convert argument of type ${t.$$.smartPtrType ? t.$$.smartPtrType.name : t.$$.ptrType.name} to parameter type ${this.name}`);
						break;
					case 1:
						n = t.$$.smartPtr;
						break;
					case 2:
						if (t.$$.smartPtrType === this) n = t.$$.smartPtr;
						else {
							var i = t.clone();
							n = this.rawShare(n, q.toHandle(() => i.delete())), e !== null && e.push(this.rawDestructor, n);
						}
						break;
					default: z("Unsupporting sharing policy");
				}
				return n;
			}
			function Vt(e, t) {
				if (t === null) return this.isReference && z(`null is not a valid ${this.name}`), 0;
				t.$$ || z(`Cannot pass "${ot(t)}" as a ${this.name}`), t.$$.ptr || z(`Cannot pass deleted object as a pointer of type ${this.name}`), t.$$.ptrType.isConst && z(`Cannot convert argument of type ${t.$$.ptrType.name} to parameter type ${this.name}`);
				var n = t.$$.ptrType.registeredClass;
				return zt(t.$$.ptr, n, this.registeredClass);
			}
			var Ht = () => {
				Object.assign(Ut.prototype, {
					getPointee(e) {
						return this.rawGetPointee && (e = this.rawGetPointee(e)), e;
					},
					destructor(e) {
						this.rawDestructor?.(e);
					},
					argPackAdvance: V,
					readValueFromPointer: et,
					fromWireType: Et
				});
			};
			function Ut(e, t, n, r, i, a, o, s, c, l, u) {
				this.name = e, this.registeredClass = t, this.isReference = n, this.isConst = r, this.isSmartPointer = i, this.pointeeType = a, this.sharingPolicy = o, this.rawGetPointee = s, this.rawConstructor = c, this.rawShare = l, this.rawDestructor = u, !i && t.baseClass === void 0 ? r ? (this.toWireType = Bt, this.destructorFunction = null) : (this.toWireType = Vt, this.destructorFunction = null) : this.toWireType = U;
			}
			var Wt = (e, t, n) => {
				r.hasOwnProperty(e) || rt("Replacing nonexistent public symbol"), r[e].overloadTable !== void 0 && n !== void 0 ? r[e].overloadTable[n] = t : (r[e] = t, r[e].argCount = n);
			}, Gt = (e, t, n) => {
				e = e.replace(/p/g, "i");
				var i = r["dynCall_" + e];
				return i(t, ...n);
			}, Kt, qt = (e, t, n = []) => Gt(e, t, n), Jt = (e, t) => (...n) => qt(e, t, n), W = (e, t) => {
				e = R(e);
				function n() {
					return Jt(e, t);
				}
				var r = n();
				return typeof r != "function" && z(`unknown function pointer with signature ${e}: ${t}`), r;
			}, G = (e, t) => {
				var n = Nt(t, function(e) {
					this.name = t, this.message = e;
					var n = Error(e).stack;
					n !== void 0 && (this.stack = this.toString() + "\n" + n.replace(/^Error(:[^\n]*)?\n/, ""));
				});
				return n.prototype = Object.create(e.prototype), n.prototype.constructor = n, n.prototype.toString = function() {
					return this.message === void 0 ? this.name : `${this.name}: ${this.message}`;
				}, n;
			}, Yt, Xt = (e) => {
				var t = Br(e), n = R(t);
				return X(t), n;
			}, Zt = (e, t) => {
				var n = [], r = {};
				function i(e) {
					r[e] || L[e] || (tt[e] ? tt[e].forEach(i) : (n.push(e), r[e] = !0));
				}
				throw t.forEach(i), new Yt(`${e}: ` + n.map(Xt).join([", "]));
			}, Qt = (e, t, n, r, i, a, o, s, c, l, u, d, f) => {
				u = R(u), a = W(i, a), s &&= W(o, s), l &&= W(c, l), f = W(d, f);
				var p = Lt(u);
				Pt(p, function() {
					Zt(`Cannot construct ${u} due to unbound types`, [r]);
				}), it([
					e,
					t,
					n
				], r ? [r] : [], (t) => {
					t = t[0];
					var n, i;
					r ? (n = t.registeredClass, i = n.instancePrototype) : i = Mt.prototype;
					var o = Nt(u, function(...e) {
						if (Object.getPrototypeOf(this) !== c) throw new lt("Use 'new' to construct " + u);
						if (d.constructor_body === void 0) throw new lt(u + " has no accessible constructor");
						var t = d.constructor_body[e.length];
						if (t === void 0) throw new lt(`Tried to invoke ctor of ${u} with invalid number of parameters (${e.length}) - expected (${Object.keys(d.constructor_body).toString()}) parameters instead!`);
						return t.apply(this, e);
					}), c = Object.create(i, { constructor: { value: o } });
					o.prototype = c;
					var d = new Rt(u, o, c, f, n, a, s, l);
					d.baseClass && (d.baseClass.__derivedClasses ??= [], d.baseClass.__derivedClasses.push(d));
					var m = new Ut(u, d, !0, !1, !1), h = new Ut(u + "*", d, !1, !1, !1), g = new Ut(u + " const*", d, !1, !0, !1);
					return xt[e] = {
						pointerType: h,
						constPointerType: g
					}, Wt(p, o), [
						m,
						h,
						g
					];
				});
			}, $t = (e, t) => {
				for (var n = [], r = 0; r < e; r++) n.push(T[t + r * 4 >> 2]);
				return n;
			};
			function en(e) {
				for (var t = 1; t < e.length; ++t) if (e[t] !== null && e[t].destructorFunction === void 0) return !0;
				return !1;
			}
			var tn = (e) => {
				try {
					return e();
				} catch (e) {
					ue(e);
				}
			}, nn = (e) => {
				if (e instanceof ye || e == "unwind") return y;
				u(1, e);
			}, rn = 0, an = () => we || rn > 0, on = (e) => {
				y = e, an() || (r.onExit?.(e), v = !0), u(e, new ye(e));
			}, sn = (e, t) => {
				y = e, on(e);
			}, cn = () => {
				if (!an()) try {
					sn(y);
				} catch (e) {
					nn(e);
				}
			}, ln = (e) => {
				if (!v) try {
					e(), cn();
				} catch (e) {
					nn(e);
				}
			}, K = {
				instrumentWasmImports(e) {
					var t = /^(invoke_.*|__asyncjs__.*)$/;
					for (let [n, r] of Object.entries(e)) typeof r == "function" && (r.isAsync || t.test(n));
				},
				instrumentWasmExports(e) {
					var t = {};
					for (let [n, r] of Object.entries(e)) t[n] = typeof r == "function" ? (...e) => {
						K.exportCallStack.push(n);
						try {
							return r(...e);
						} finally {
							v || (K.exportCallStack.pop(), K.maybeStopUnwind());
						}
					} : r;
					return t;
				},
				State: {
					Normal: 0,
					Unwinding: 1,
					Rewinding: 2,
					Disabled: 3
				},
				state: 0,
				StackSize: 4096,
				currData: null,
				handleSleepReturnValue: 0,
				exportCallStack: [],
				callStackNameToId: {},
				callStackIdToName: {},
				callStackId: 0,
				asyncPromiseHandlers: null,
				sleepCallbacks: [],
				getCallStackId(e) {
					var t = K.callStackNameToId[e];
					return t === void 0 && (t = K.callStackId++, K.callStackNameToId[e] = t, K.callStackIdToName[t] = e), t;
				},
				maybeStopUnwind() {
					K.currData && K.state === K.State.Unwinding && K.exportCallStack.length === 0 && (K.state = K.State.Normal, tn(hi), typeof Fibers < "u" && Fibers.trampoline());
				},
				whenDone() {
					return new Promise((e, t) => {
						K.asyncPromiseHandlers = {
							resolve: e,
							reject: t
						};
					});
				},
				allocateData() {
					var e = Z(12 + K.StackSize);
					return K.setDataHeader(e, e + 12, K.StackSize), K.setDataRewindFunc(e), e;
				},
				setDataHeader(e, t, n) {
					T[e >> 2] = t, T[e + 4 >> 2] = t + n;
				},
				setDataRewindFunc(e) {
					var t = K.exportCallStack[0], n = K.getCallStackId(t);
					w[e + 8 >> 2] = n;
				},
				getDataRewindFuncName(e) {
					var t = w[e + 8 >> 2];
					return K.callStackIdToName[t];
				},
				getDataRewindFunc(e) {
					return Y[e];
				},
				doRewind(e) {
					var t = K.getDataRewindFuncName(e);
					return K.getDataRewindFunc(t)();
				},
				handleSleep(e) {
					if (!v) {
						if (K.state === K.State.Normal) {
							var t = !1, n = !1;
							e((e = 0) => {
								if (!v && (K.handleSleepReturnValue = e, t = !0, n)) {
									K.state = K.State.Rewinding, tn(() => gi(K.currData)), typeof MainLoop < "u" && MainLoop.func && MainLoop.resume();
									var r, i = !1;
									try {
										r = K.doRewind(K.currData);
									} catch (e) {
										r = e, i = !0;
									}
									var a = !1;
									if (!K.currData) {
										var o = K.asyncPromiseHandlers;
										o && (K.asyncPromiseHandlers = null, (i ? o.reject : o.resolve)(r), a = !0);
									}
									if (i && !a) throw r;
								}
							}), n = !0, t || (K.state = K.State.Unwinding, K.currData = K.allocateData(), typeof MainLoop < "u" && MainLoop.func && MainLoop.pause(), tn(() => mi(K.currData)));
						} else K.state === K.State.Rewinding ? (K.state = K.State.Normal, tn(_i), X(K.currData), K.currData = null, K.sleepCallbacks.forEach(ln)) : ue(`invalid state: ${K.state}`);
						return K.handleSleepReturnValue;
					}
				},
				handleAsync(e) {
					return K.handleSleep((t) => {
						e().then(t);
					});
				}
			};
			function un(e, t, n, r, i, a) {
				var o = t.length;
				o < 2 && z("argTypes array size mismatch! Must at least get return value and 'this' types!");
				var s = t[1] !== null && n !== null, c = en(t), l = t[0].name !== "void", u = o - 2, d = Array(u), f = [], p = [];
				return Nt(e, function(...e) {
					p.length = 0;
					var n;
					f.length = s ? 2 : 1, f[0] = i, s && (n = t[1].toWireType(p, this), f[1] = n);
					for (var a = 0; a < u; ++a) d[a] = t[a + 2].toWireType(p, e[a]), f.push(d[a]);
					var o = r(...f);
					function m(e) {
						if (c) F(p);
						else for (var r = s ? 1 : 2; r < t.length; r++) {
							var i = r === 1 ? n : d[r - 2];
							t[r].destructorFunction !== null && t[r].destructorFunction(i);
						}
						if (l) return t[0].fromWireType(e);
					}
					return K.currData ? K.whenDone().then(m) : m(o);
				});
			}
			var dn = (e, t, n, r, i, a) => {
				var o = $t(t, n);
				i = W(r, i), it([], [e], (e) => {
					e = e[0];
					var n = `constructor ${e.name}`;
					if (e.registeredClass.constructor_body === void 0 && (e.registeredClass.constructor_body = []), e.registeredClass.constructor_body[t - 1] !== void 0) throw new lt(`Cannot register multiple constructors with identical number of parameters (${t - 1}) for class '${e.name}'! Overload resolution is currently only performed using the parameter count, not actual type info!`);
					return e.registeredClass.constructor_body[t - 1] = () => {
						Zt(`Cannot construct ${e.name} due to unbound types`, o);
					}, it([], o, (r) => (r.splice(1, 0, null), e.registeredClass.constructor_body[t - 1] = un(n, r, null, i, a), [])), [];
				});
			}, fn = (e) => {
				e = e.trim();
				let t = e.indexOf("(");
				return t === -1 ? e : e.slice(0, t);
			}, pn = (e, t, n, r, i, a, o, s, c, l) => {
				var u = $t(n, r);
				t = R(t), t = fn(t), a = W(i, a), it([], [e], (e) => {
					e = e[0];
					var r = `${e.name}.${t}`;
					t.startsWith("@@") && (t = Symbol[t.substring(2)]), s && e.registeredClass.pureVirtualFunctions.push(t);
					function i() {
						Zt(`Cannot call ${r} due to unbound types`, u);
					}
					var l = e.registeredClass.instancePrototype, d = l[t];
					return d === void 0 || d.overloadTable === void 0 && d.className !== e.name && d.argCount === n - 2 ? (i.argCount = n - 2, i.className = e.name, l[t] = i) : (H(l, t, r), l[t].overloadTable[n - 2] = i), it([], u, (i) => {
						var s = un(r, i, e, a, o, c);
						return l[t].overloadTable === void 0 ? (s.argCount = n - 2, l[t] = s) : l[t].overloadTable[n - 2] = s, [];
					}), [];
				});
			}, mn = [], hn = [], gn = (e) => {
				e > 9 && --hn[e + 1] === 0 && (hn[e] = void 0, mn.push(e));
			}, _n = () => hn.length / 2 - 5 - mn.length, vn = () => {
				hn.push(0, 1, void 0, 1, null, 1, !0, 1, !1, 1), r.count_emval_handles = _n;
			}, q = {
				toValue: (e) => (e || z("Cannot use deleted val. handle = " + e), hn[e]),
				toHandle: (e) => {
					switch (e) {
						case void 0: return 2;
						case null: return 4;
						case !0: return 6;
						case !1: return 8;
						default: {
							let t = mn.pop() || hn.length;
							return hn[t] = e, hn[t + 1] = 1, t;
						}
					}
				}
			}, yn = {
				name: "emscripten::val",
				fromWireType: (e) => {
					var t = q.toValue(e);
					return gn(e), t;
				},
				toWireType: (e, t) => q.toHandle(t),
				argPackAdvance: V,
				readValueFromPointer: et,
				destructorFunction: null
			}, bn = (e) => B(e, yn), xn = (e, t) => {
				switch (t) {
					case 4: return function(e) {
						return this.fromWireType(E[e >> 2]);
					};
					case 8: return function(e) {
						return this.fromWireType(re[e >> 3]);
					};
					default: throw TypeError(`invalid float width (${t}): ${e}`);
				}
			}, Sn = (e, t, n) => {
				t = R(t), B(e, {
					name: t,
					fromWireType: (e) => e,
					toWireType: (e, t) => t,
					argPackAdvance: V,
					readValueFromPointer: xn(t, n),
					destructorFunction: null
				});
			}, Cn = (e, t, n, r, i) => {
				t = R(t), i === -1 && (i = 4294967295);
				var a = (e) => e;
				if (r === 0) {
					var o = 32 - 8 * n;
					a = (e) => e << o >>> o;
				}
				var s = t.includes("unsigned") ? function(e, t) {
					return this.name, t >>> 0;
				} : function(e, t) {
					return this.name, t;
				};
				B(e, {
					name: t,
					fromWireType: a,
					toWireType: s,
					argPackAdvance: V,
					readValueFromPointer: dt(t, n, r !== 0),
					destructorFunction: null
				});
			}, wn = (e, t, n) => {
				var r = [
					Int8Array,
					Uint8Array,
					Int16Array,
					Uint16Array,
					Int32Array,
					Uint32Array,
					Float32Array,
					Float64Array,
					BigInt64Array,
					BigUint64Array
				][t];
				function i(e) {
					var t = T[e >> 2], n = T[e + 4 >> 2];
					return new r(b.buffer, n, t);
				}
				n = R(n), B(e, {
					name: n,
					fromWireType: i,
					argPackAdvance: V,
					readValueFromPointer: i
				}, { ignoreDuplicateRegistrations: !0 });
			}, Tn = Object.assign({ optional: !0 }, yn), En = (e, t) => {
				B(e, Tn);
			}, Dn = (e) => {
				for (var t = 0, n = 0; n < e.length; ++n) {
					var r = e.charCodeAt(n);
					r <= 127 ? t++ : r <= 2047 ? t += 2 : r >= 55296 && r <= 57343 ? (t += 4, ++n) : t += 3;
				}
				return t;
			}, On = (e, t) => {
				t = R(t);
				var n = !0;
				B(e, {
					name: t,
					fromWireType(e) {
						var t = T[e >> 2], r = e + 4, i;
						if (n) for (var a = r, o = 0; o <= t; ++o) {
							var s = r + o;
							if (o == t || x[s] == 0) {
								var c = s - a, l = De(a, c);
								i === void 0 ? i = l : (i += "\0", i += l), a = s + 1;
							}
						}
						else {
							for (var u = Array(t), o = 0; o < t; ++o) u[o] = String.fromCharCode(x[r + o]);
							i = u.join("");
						}
						return X(e), i;
					},
					toWireType(e, t) {
						t instanceof ArrayBuffer && (t = new Uint8Array(t));
						var r, i = typeof t == "string";
						i || t instanceof Uint8Array || t instanceof Uint8ClampedArray || t instanceof Int8Array || z("Cannot pass non-string to std::string"), r = n && i ? Dn(t) : t.length;
						var a = Z(4 + r + 1), o = a + 4;
						if (T[a >> 2] = r, n && i) M(t, o, r + 1);
						else if (i) for (var s = 0; s < r; ++s) {
							var c = t.charCodeAt(s);
							c > 255 && (X(a), z("String has UTF-16 code units that do not fit in 8 bits")), x[o + s] = c;
						}
						else for (var s = 0; s < r; ++s) x[o + s] = t[s];
						return e !== null && e.push(X, a), a;
					},
					argPackAdvance: V,
					readValueFromPointer: et,
					destructorFunction(e) {
						X(e);
					}
				});
			}, kn = typeof TextDecoder < "u" ? new TextDecoder("utf-16le") : void 0, An = (e, t) => {
				for (var n = e, r = n >> 1, i = r + t / 2; !(r >= i) && C[r];) ++r;
				if (n = r << 1, n - e > 32 && kn) return kn.decode(x.subarray(e, n));
				for (var a = "", o = 0; !(o >= t / 2); ++o) {
					var s = S[e + o * 2 >> 1];
					if (s == 0) break;
					a += String.fromCharCode(s);
				}
				return a;
			}, jn = (e, t, n) => {
				if (n ??= 2147483647, n < 2) return 0;
				n -= 2;
				for (var r = t, i = n < e.length * 2 ? n / 2 : e.length, a = 0; a < i; ++a) {
					var o = e.charCodeAt(a);
					S[t >> 1] = o, t += 2;
				}
				return S[t >> 1] = 0, t - r;
			}, Mn = (e) => e.length * 2, Nn = (e, t) => {
				for (var n = 0, r = ""; !(n >= t / 4);) {
					var i = w[e + n * 4 >> 2];
					if (i == 0) break;
					if (++n, i >= 65536) {
						var a = i - 65536;
						r += String.fromCharCode(55296 | a >> 10, 56320 | a & 1023);
					} else r += String.fromCharCode(i);
				}
				return r;
			}, Pn = (e, t, n) => {
				if (n ??= 2147483647, n < 4) return 0;
				for (var r = t, i = r + n - 4, a = 0; a < e.length; ++a) {
					var o = e.charCodeAt(a);
					if (o >= 55296 && o <= 57343) {
						var s = e.charCodeAt(++a);
						o = 65536 + ((o & 1023) << 10) | s & 1023;
					}
					if (w[t >> 2] = o, t += 4, t + 4 > i) break;
				}
				return w[t >> 2] = 0, t - r;
			}, Fn = (e) => {
				for (var t = 0, n = 0; n < e.length; ++n) {
					var r = e.charCodeAt(n);
					r >= 55296 && r <= 57343 && ++n, t += 4;
				}
				return t;
			}, In = (e, t, n) => {
				n = R(n);
				var r, i, a, o;
				t === 2 ? (r = An, i = jn, o = Mn, a = (e) => C[e >> 1]) : t === 4 && (r = Nn, i = Pn, o = Fn, a = (e) => T[e >> 2]), B(e, {
					name: n,
					fromWireType: (e) => {
						for (var n = T[e >> 2], i, o = e + 4, s = 0; s <= n; ++s) {
							var c = e + 4 + s * t;
							if (s == n || a(c) == 0) {
								var l = c - o, u = r(o, l);
								i === void 0 ? i = u : (i += "\0", i += u), o = c + t;
							}
						}
						return X(e), i;
					},
					toWireType: (e, r) => {
						typeof r != "string" && z(`Cannot pass non-string to C++ string type ${n}`);
						var a = o(r), s = Z(4 + a + t);
						return T[s >> 2] = a / t, i(r, s + 4, a + t), e !== null && e.push(X, s), s;
					},
					argPackAdvance: V,
					readValueFromPointer: et,
					destructorFunction(e) {
						X(e);
					}
				});
			}, Ln = (e, t, n, r, i, a) => {
				$e[e] = {
					name: R(t),
					rawConstructor: W(n, r),
					rawDestructor: W(i, a),
					fields: []
				};
			}, Rn = (e, t, n, r, i, a, o, s, c, l) => {
				$e[e].fields.push({
					fieldName: R(t),
					getterReturnType: n,
					getter: W(r, i),
					getterContext: a,
					setterArgumentType: o,
					setter: W(s, c),
					setterContext: l
				});
			}, zn = (e, t) => {
				t = R(t), B(e, {
					isVoid: !0,
					name: t,
					argPackAdvance: 0,
					fromWireType: () => void 0,
					toWireType: (e, t) => void 0
				});
			}, Bn = (e, t) => {
				var n = L[e];
				return n === void 0 && z(`${t} has unknown type ${Xt(e)}`), n;
			}, Vn = (e, t, n) => {
				var r = [], i = e.toWireType(r, n);
				return r.length && (T[t >> 2] = q.toHandle(r)), i;
			}, Hn = (e, t, n) => (e = q.toValue(e), t = Bn(t, "emval::as"), Vn(t, n, e)), Un = (e) => K.handleAsync(async () => {
				var t = await q.toValue(e);
				return q.toHandle(t);
			});
			Un.isAsync = !0;
			var Wn = [], Gn = (e, t, n, r) => (e = Wn[e], t = q.toValue(t), e(null, t, n, r)), Kn = (e) => {
				var t = Wn.length;
				return Wn.push(e), t;
			}, qn = (e, t) => {
				for (var n = Array(e), r = 0; r < e; ++r) n[r] = Bn(T[t + r * 4 >> 2], "parameter " + r);
				return n;
			}, Jn = Reflect.construct, Yn = (e, t, n) => {
				var r = qn(e, t), i = r.shift();
				e--;
				var a = Array(e);
				return Kn(Nt(`methodCaller<(${r.map((e) => e.name).join(", ")}) => ${i.name}>`, (t, o, s, c) => {
					for (var l = 0, u = 0; u < e; ++u) a[u] = r[u].readValueFromPointer(c + l), l += r[u].argPackAdvance;
					return Vn(i, s, n === 1 ? Jn(o, a) : o.apply(t, a));
				}));
			}, Xn = (e, t) => (e = q.toValue(e), t = q.toValue(t), q.toHandle(e[t])), Zn = (e) => {
				e > 9 && (hn[e + 1] += 1);
			}, Qn = {}, $n = (e) => {
				var t = Qn[e];
				return t === void 0 ? R(e) : t;
			}, er = (e) => q.toHandle($n(e)), tr = (e) => {
				F(q.toValue(e)), gn(e);
			}, nr = (e, t) => {
				e = Bn(e, "_emval_take_value");
				var n = e.readValueFromPointer(t);
				return q.toHandle(n);
			}, rr = 9007199254740992, ir = -9007199254740992, ar = (e) => e < ir || e > rr ? NaN : Number(e);
			function or(e, t) {
				e = ar(e);
				var n = /* @__PURE__ */ new Date(e * 1e3);
				w[t >> 2] = n.getUTCSeconds(), w[t + 4 >> 2] = n.getUTCMinutes(), w[t + 8 >> 2] = n.getUTCHours(), w[t + 12 >> 2] = n.getUTCDate(), w[t + 16 >> 2] = n.getUTCMonth(), w[t + 20 >> 2] = n.getUTCFullYear() - 1900, w[t + 24 >> 2] = n.getUTCDay();
				var r = Date.UTC(n.getUTCFullYear(), 0, 1, 0, 0, 0, 0), i = (n.getTime() - r) / 864e5 | 0;
				w[t + 28 >> 2] = i;
			}
			var sr = (e) => e % 4 == 0 && (e % 100 != 0 || e % 400 == 0), cr = [
				0,
				31,
				60,
				91,
				121,
				152,
				182,
				213,
				244,
				274,
				305,
				335
			], lr = [
				0,
				31,
				59,
				90,
				120,
				151,
				181,
				212,
				243,
				273,
				304,
				334
			], ur = (e) => (sr(e.getFullYear()) ? cr : lr)[e.getMonth()] + e.getDate() - 1;
			function dr(e, t) {
				e = ar(e);
				var n = /* @__PURE__ */ new Date(e * 1e3);
				w[t >> 2] = n.getSeconds(), w[t + 4 >> 2] = n.getMinutes(), w[t + 8 >> 2] = n.getHours(), w[t + 12 >> 2] = n.getDate(), w[t + 16 >> 2] = n.getMonth(), w[t + 20 >> 2] = n.getFullYear() - 1900, w[t + 24 >> 2] = n.getDay();
				var r = ur(n) | 0;
				w[t + 28 >> 2] = r, w[t + 36 >> 2] = -(n.getTimezoneOffset() * 60);
				var i = new Date(n.getFullYear(), 0, 1), a = new Date(n.getFullYear(), 6, 1).getTimezoneOffset(), o = i.getTimezoneOffset(), s = (a != o && n.getTimezoneOffset() == Math.min(o, a)) | 0;
				w[t + 32 >> 2] = s;
			}
			var fr = function(e) {
				var t = (() => {
					var t = new Date(w[e + 20 >> 2] + 1900, w[e + 16 >> 2], w[e + 12 >> 2], w[e + 8 >> 2], w[e + 4 >> 2], w[e >> 2], 0), n = w[e + 32 >> 2], r = t.getTimezoneOffset(), i = new Date(t.getFullYear(), 0, 1), a = new Date(t.getFullYear(), 6, 1).getTimezoneOffset(), o = i.getTimezoneOffset(), s = Math.min(o, a);
					if (n < 0) w[e + 32 >> 2] = Number(a != o && s == r);
					else if (n > 0 != (s == r)) {
						var c = n > 0 ? s : Math.max(o, a);
						t.setTime(t.getTime() + (c - r) * 6e4);
					}
					w[e + 24 >> 2] = t.getDay();
					var l = ur(t) | 0;
					w[e + 28 >> 2] = l, w[e >> 2] = t.getSeconds(), w[e + 4 >> 2] = t.getMinutes(), w[e + 8 >> 2] = t.getHours(), w[e + 12 >> 2] = t.getDate(), w[e + 16 >> 2] = t.getMonth(), w[e + 20 >> 2] = t.getYear();
					var u = t.getTime();
					return isNaN(u) ? -1 : u / 1e3;
				})();
				return BigInt(t);
			}, pr = (e, t, n, r) => {
				var i = (/* @__PURE__ */ new Date()).getFullYear(), a = new Date(i, 0, 1), o = new Date(i, 6, 1), s = a.getTimezoneOffset(), c = o.getTimezoneOffset(), l = Math.max(s, c);
				T[e >> 2] = l * 60, w[t >> 2] = Number(s != c);
				var u = (e) => {
					var t = e >= 0 ? "-" : "+", n = Math.abs(e);
					return `UTC${t}${String(Math.floor(n / 60)).padStart(2, "0")}${String(n % 60).padStart(2, "0")}`;
				}, d = u(s), f = u(c);
				c < s ? (M(d, n, 17), M(f, r, 17)) : (M(d, r, 17), M(f, n, 17));
			}, mr = () => performance.now(), hr = () => Date.now(), gr = 1, _r = (e) => e >= 0 && e <= 3;
			function vr(e, t, n) {
				if (t = ar(t), !_r(e)) return 28;
				var r;
				if (e === 0) r = hr();
				else if (gr) r = mr();
				else return 52;
				var i = Math.round(r * 1e3 * 1e3);
				return te[n >> 3] = BigInt(i), 0;
			}
			var yr = () => 2147483648, J = () => yr(), br = (e, t) => Math.ceil(e / t) * t, xr = (e) => {
				var t = (e - _.buffer.byteLength + 65535) / 65536 | 0;
				try {
					return _.grow(t), ie(), 1;
				} catch {}
			}, Sr = (e) => {
				var t = x.length;
				e >>>= 0;
				var n = yr();
				if (e > n) return !1;
				for (var r = 1; r <= 4; r *= 2) {
					var i = t * (1 + .2 / r);
					if (i = Math.min(i, e + 100663296), xr(Math.min(n, br(Math.max(e, i), 65536)))) return !0;
				}
				return !1;
			}, Cr = {}, wr = () => l || "./this.program", Tr = () => {
				if (!Tr.strings) {
					var e = {
						USER: "web_user",
						LOGNAME: "web_user",
						PATH: "/",
						PWD: "/",
						HOME: "/home/web_user",
						LANG: (typeof navigator == "object" && navigator.languages && navigator.languages[0] || "C").replace("-", "_") + ".UTF-8",
						_: wr()
					};
					for (var t in Cr) Cr[t] === void 0 ? delete e[t] : e[t] = Cr[t];
					var n = [];
					for (var t in e) n.push(`${t}=${e[t]}`);
					Tr.strings = n;
				}
				return Tr.strings;
			}, Er = (e, t) => {
				for (var n = 0; n < e.length; ++n) b[t++] = e.charCodeAt(n);
				b[t] = 0;
			}, Dr = (e, t) => {
				var n = 0;
				return Tr().forEach((r, i) => {
					var a = t + n;
					T[e + i * 4 >> 2] = a, Er(r, a), n += r.length + 1;
				}), 0;
			}, Or = (e, t) => {
				var n = Tr();
				T[e >> 2] = n.length;
				var r = 0;
				return n.forEach((e) => r += e.length + 1), T[t >> 2] = r, 0;
			}, kr = (e) => 52, Ar = (e, t) => {
				var n = 0, r = 0, i = 0;
				return e == 0 ? n = 2 : (e == 1 || e == 2) && (n = 64), i = 1, b[t] = 2, S[t + 2 >> 1] = i, te[t + 8 >> 3] = BigInt(n), te[t + 16 >> 3] = BigInt(r), 0;
			}, jr = (e, t, n, r) => 52;
			function Mr(e, t, n, r) {
				return t = ar(t), 70;
			}
			var Nr = [
				null,
				[],
				[]
			], Pr = (e, t) => {
				var n = Nr[e];
				t === 0 || t === 10 ? ((e === 1 ? h : g)(Ee(n)), n.length = 0) : n.push(t);
			}, Fr = (e, t, n, r) => {
				for (var i = 0, a = 0; a < n; a++) {
					var o = T[t >> 2], s = T[t + 4 >> 2];
					t += 8;
					for (var c = 0; c < s; c++) Pr(e, x[o + c]);
					i += s;
				}
				return T[r >> 2] = i, 0;
			}, Ir = (e) => Hr(e), Lr = (e) => {
				var t = j(), n = Ir(4), r = Ir(4);
				Gr(e, n, r);
				var i = T[n >> 2], a = T[r >> 2], o = De(i);
				X(i);
				var s;
				return a && (s = De(a), X(a)), A(t), [o, s];
			}, Rr = (e) => Lr(e);
			nt = r.InternalError = class extends Error {
				constructor(e) {
					super(e), this.name = "InternalError";
				}
			}, st(), lt = r.BindingError = class extends Error {
				constructor(e) {
					super(e), this.name = "BindingError";
				}
			}, jt(), Ht(), Yt = r.UnboundTypeError = G(Error, "UnboundTypeError"), vn();
			var zr = {
				n: Oe,
				M: je,
				a: Le,
				k: Re,
				s: ze,
				c: Pe,
				ha: Be,
				m: Ve,
				fa: He,
				S: We,
				ja: Ge,
				ba: Ke,
				Y: qe,
				ca: Je,
				T: Ye,
				R: Xe,
				Q: Ze,
				da: N,
				O: Qe,
				ia: P,
				ya: at,
				D: ft,
				ea: pt,
				r: Qt,
				q: dn,
				g: pn,
				Aa: bn,
				C: Sn,
				o: Cn,
				i: wn,
				u: En,
				Ba: On,
				B: In,
				l: Ln,
				za: Rn,
				ka: zn,
				x: Hn,
				oa: Un,
				I: Gn,
				va: gn,
				na: Yn,
				ta: Xn,
				J: Zn,
				ra: er,
				qa: tr,
				p: nr,
				U: or,
				V: dr,
				W: fr,
				X: pr,
				ga: vr,
				F: hr,
				P: J,
				E: mr,
				N: Sr,
				$: Dr,
				aa: Or,
				w: kr,
				_: Ar,
				G: jr,
				Z: Mr,
				y: Fr,
				ua: ji,
				z: Di,
				h: xi,
				K: Ei,
				b: bi,
				d: vi,
				v: Ci,
				wa: ki,
				xa: Oi,
				A: Si,
				L: Li,
				j: yi,
				sa: Mi,
				f: wi,
				e: Ti,
				H: Fi,
				la: Ii,
				t: Ai,
				ma: Pi,
				pa: Ni
			}, Y = await ve();
			Y.Da;
			var Br = Y.Ea, X = Y.Ga, Z = Y.Ha, Q = Y.Ia, $ = Y.Ja, Vr = Y.Ka, Hr = Y.La, Ur = Y.Ma, Wr = Y.Na, Gr = Y.Oa, Kr = Y.Pa, qr = Y.Qa, Jr = r.dynCall_v = Y.Ra, Yr = r.dynCall_ii = Y.Sa, Xr = r.dynCall_viiii = Y.Ta;
			r.dynCall_dd = Y.Ua;
			var Zr = r.dynCall_vii = Y.Va, Qr = r.dynCall_iii = Y.Wa, $r = r.dynCall_iiii = Y.Xa;
			r.dynCall_iiiiii = Y.Ya, r.dynCall_ijii = Y.Za, r.dynCall_iiiiiii = Y._a;
			var ei = r.dynCall_vi = Y.$a, ti = r.dynCall_iiiii = Y.ab;
			r.dynCall_viiiiii = Y.bb, r.dynCall_viiiiij = Y.cb;
			var ni = r.dynCall_viiiii = Y.db, ri = r.dynCall_viii = Y.eb;
			r.dynCall_viiiiiiiiii = Y.fb, r.dynCall_viiiiiiiiiii = Y.gb, r.dynCall_viiiiiii = Y.hb, r.dynCall_viiiiiiiiiiiiii = Y.ib, r.dynCall_viiiiiiiii = Y.jb, r.dynCall_iiiiiiiii = Y.kb, r.dynCall_did = Y.lb, r.dynCall_viiiiiiii = Y.mb, r.dynCall_viifi = Y.nb, r.dynCall_diii = Y.ob, r.dynCall_fiii = Y.pb, r.dynCall_viidi = Y.qb, r.dynCall_fiiiiiiiiffii = Y.rb, r.dynCall_viiif = Y.sb, r.dynCall_viiiif = Y.tb, r.dynCall_viiiiiiifi = Y.ub, r.dynCall_iiijiiii = Y.vb, r.dynCall_viiiiiiff = Y.wb, r.dynCall_viiiff = Y.xb, r.dynCall_viiiffi = Y.yb, r.dynCall_fiiii = Y.zb, r.dynCall_iiiiiiiiiiiiiifii = Y.Ab;
			var ii = r.dynCall_i = Y.Bb;
			r.dynCall_viiiiiiiiiiii = Y.Cb;
			var ai = r.dynCall_iiiiiiii = Y.Db;
			r.dynCall_viiiifiiiiiiifi = Y.Eb, r.dynCall_iiiiiiiiiiiiii = Y.Fb, r.dynCall_viiiiiiiiiiiii = Y.Gb, r.dynCall_viiiiiiiiiiiiiiii = Y.Hb, r.dynCall_viiiiiifi = Y.Ib, r.dynCall_viiiifii = Y.Jb, r.dynCall_fii = Y.Kb, r.dynCall_viiiffiii = Y.Lb, r.dynCall_viiiiiiiiiiif = Y.Mb, r.dynCall_viiiiifi = Y.Nb, r.dynCall_fiifii = Y.Ob, r.dynCall_viiijj = Y.Pb, r.dynCall_iiiiiiidiiddii = Y.Qb, r.dynCall_jij = Y.Rb, r.dynCall_jii = Y.Sb, r.dynCall_iiij = Y.Tb, r.dynCall_jiji = Y.Ub;
			var oi = r.dynCall_iiiji = Y.Vb;
			r.dynCall_iiijjji = Y.Wb, r.dynCall_jiiij = Y.Xb, r.dynCall_iiiiij = Y.Yb, r.dynCall_iiiiiij = Y.Zb, r.dynCall_jiiji = Y._b;
			var si = r.dynCall_viiid = Y.$b, ci = r.dynCall_viiidii = Y.ac;
			r.dynCall_dii = Y.bc, r.dynCall_viid = Y.cc, r.dynCall_diji = Y.dc, r.dynCall_iiiid = Y.ec;
			var li = r.dynCall_iid = Y.fc, ui = r.dynCall_iiiiiiiiiii = Y.gc;
			r.dynCall_iiiidii = Y.hc;
			var di = r.dynCall_di = Y.ic, fi = r.dynCall_vid = Y.jc, pi = r.dynCall_vij = Y.kc;
			r.dynCall_diiii = Y.lc, r.dynCall_iidiiii = Y.mc;
			var mi = Y.nc, hi = Y.oc, gi = Y.pc, _i = Y.qc;
			r._ff_h264_cabac_tables = 1216361;
			function vi(e, t, n, r) {
				var i = j();
				try {
					return $r(e, t, n, r);
				} catch (e) {
					if (A(i), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function yi(e, t) {
				var n = j();
				try {
					ei(e, t);
				} catch (e) {
					if (A(n), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function bi(e, t, n) {
				var r = j();
				try {
					return Qr(e, t, n);
				} catch (e) {
					if (A(r), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function xi(e, t) {
				var n = j();
				try {
					return Yr(e, t);
				} catch (e) {
					if (A(n), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function Si(e, t, n, r, i) {
				var a = j();
				try {
					return oi(e, t, n, r, i);
				} catch (e) {
					if (A(a), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function Ci(e, t, n, r, i) {
				var a = j();
				try {
					return ti(e, t, n, r, i);
				} catch (e) {
					if (A(a), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function wi(e, t, n) {
				var r = j();
				try {
					Zr(e, t, n);
				} catch (e) {
					if (A(r), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function Ti(e, t, n, r) {
				var i = j();
				try {
					ri(e, t, n, r);
				} catch (e) {
					if (A(i), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function Ei(e, t, n) {
				var r = j();
				try {
					return li(e, t, n);
				} catch (e) {
					if (A(r), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function Di(e) {
				var t = j();
				try {
					return ii(e);
				} catch (e) {
					if (A(t), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function Oi(e, t, n, r, i, a, o, s, c, l, u) {
				var d = j();
				try {
					return ui(e, t, n, r, i, a, o, s, c, l, u);
				} catch (e) {
					if (A(d), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function ki(e, t, n, r, i, a, o, s) {
				var c = j();
				try {
					return ai(e, t, n, r, i, a, o, s);
				} catch (e) {
					if (A(c), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function Ai(e, t, n, r, i) {
				var a = j();
				try {
					Xr(e, t, n, r, i);
				} catch (e) {
					if (A(a), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function ji(e, t) {
				var n = j();
				try {
					return di(e, t);
				} catch (e) {
					if (A(n), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function Mi(e, t, n) {
				var r = j();
				try {
					fi(e, t, n);
				} catch (e) {
					if (A(r), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function Ni(e, t, n) {
				var r = j();
				try {
					pi(e, t, n);
				} catch (e) {
					if (A(r), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function Pi(e, t, n, r, i, a) {
				var o = j();
				try {
					ni(e, t, n, r, i, a);
				} catch (e) {
					if (A(o), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function Fi(e, t, n, r, i) {
				var a = j();
				try {
					si(e, t, n, r, i);
				} catch (e) {
					if (A(a), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function Ii(e, t, n, r, i, a, o) {
				var s = j();
				try {
					ci(e, t, n, r, i, a, o);
				} catch (e) {
					if (A(s), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			function Li(e) {
				var t = j();
				try {
					Jr(e);
				} catch (e) {
					if (A(t), e !== e + 0) throw e;
					Q(1, 0);
				}
			}
			r.getExceptionMessage = Rr;
			function Ri() {
				if (D > 0 || (ae(), D > 0)) {
					ce = Ri;
					return;
				}
				function e() {
					r.calledRun = !0, !v && (oe(), i(r), r.onRuntimeInitialized?.(), se());
				}
				r.setStatus ? (r.setStatus("Running..."), setTimeout(() => {
					setTimeout(() => r.setStatus(""), 1), e();
				}, 1)) : e();
			}
			if (r.preInit) for (typeof r.preInit == "function" && (r.preInit = [r.preInit]); r.preInit.length > 0;) r.preInit.pop()();
			return Ri(), n = o, n;
		});
	})();
	e.exports = n, e.exports.default = n;
})({
	get exports() {
		return ni;
	},
	set exports(e) {
		ni = e;
	}
}, ni);
var ri = ni, ii = {};
// dist/libav-jspi.js
(function(e, t) {
	var n = (() => {
		var e = typeof document < "u" ? document.currentScript?.src : void 0;
		return (async function(t = {}) {
			var n, r = t, i, a, o = new Promise((e, t) => {
				i = e, a = t;
			}), s = !0, c = Object.assign({}, r), l = "./this.program", u = "";
			function d(e) {
				return r.locateFile ? r.locateFile(e, u) : u + e;
			}
			var f, p;
			s && (typeof document < "u" && document.currentScript && (u = document.currentScript.src), e && (u = e), u = u.startsWith("blob:") ? "" : u.slice(0, u.replace(/[?#].*/, "").lastIndexOf("/") + 1), f = async (e) => {
				var t = await fetch(e, { credentials: "same-origin" });
				if (t.ok) return t.arrayBuffer();
				throw Error(t.status + " : " + t.url);
			});
			var m = r.print || console.log.bind(console), h = r.printErr || console.error.bind(console);
			Object.assign(r, c), c = null, r.arguments && r.arguments, r.thisProgram && (l = r.thisProgram);
			var g = r.wasmBinary, ee, _ = !1, v, y, b, x, S, C, w, T, E, te, ne = !1;
			function re() {
				var e = ee.buffer;
				r.HEAP8 = v = new Int8Array(e), r.HEAP16 = b = new Int16Array(e), r.HEAPU8 = y = new Uint8Array(e), r.HEAPU16 = x = new Uint16Array(e), r.HEAP32 = S = new Int32Array(e), r.HEAPU32 = C = new Uint32Array(e), r.HEAPF32 = w = new Float32Array(e), r.HEAPF64 = te = new Float64Array(e), r.HEAP64 = T = new BigInt64Array(e), r.HEAPU64 = E = new BigUint64Array(e);
			}
			function ie() {
				if (r.preRun) for (typeof r.preRun == "function" && (r.preRun = [r.preRun]); r.preRun.length;) xe(r.preRun.shift());
				ve(be);
			}
			function ae() {
				ne = !0, J.__wasm_call_ctors();
			}
			function oe() {
				if (r.postRun) for (typeof r.postRun == "function" && (r.postRun = [r.postRun]); r.postRun.length;) k(r.postRun.shift());
				ve(ye);
			}
			var se = 0, D = null;
			function ce(e) {
				se++, r.monitorRunDependencies?.(se);
			}
			function le(e) {
				if (se--, r.monitorRunDependencies?.(se), se == 0 && D) {
					var t = D;
					D = null, t();
				}
			}
			function O(e) {
				r.onAbort?.(e), e = "Aborted(" + e + ")", h(e), _ = !0, e += ". Build with -sASSERTIONS for more info.", ne && Cr();
				var t = new WebAssembly.RuntimeError(e);
				throw a(t), t;
			}
			var ue;
			function de() {
				return d("libav-jspi.wasm");
			}
			function fe(e) {
				if (e == ue && g) return new Uint8Array(g);
				if (p) return p(e);
				throw "both async and sync fetching of the wasm failed";
			}
			async function pe(e) {
				if (!g) try {
					var t = await f(e);
					return new Uint8Array(t);
				} catch {}
				return fe(e);
			}
			async function me(e, t) {
				try {
					var n = await pe(e);
					return await WebAssembly.instantiate(n, t);
				} catch (e) {
					h(`failed to asynchronously prepare wasm: ${e}`), O(e);
				}
			}
			async function he(e, t, n) {
				if (!e && typeof WebAssembly.instantiateStreaming == "function") try {
					var r = fetch(t, { credentials: "same-origin" });
					return await WebAssembly.instantiateStreaming(r, n);
				} catch (e) {
					h(`wasm streaming compile failed: ${e}`), h("falling back to ArrayBuffer instantiation");
				}
				return me(t, n);
			}
			function ge() {
				return U.instrumentWasmImports(yr), {
					env: yr,
					wasi_snapshot_preview1: yr
				};
			}
			async function _e() {
				function e(e, t) {
					return J = e.exports, J = U.instrumentWasmExports(J), ee = J.memory, re(), Mt = J.__indirect_function_table, le("wasm-instantiate"), J;
				}
				ce("wasm-instantiate");
				function t(t) {
					return e(t.instance);
				}
				var n = ge();
				if (r.instantiateWasm) return new Promise((t, i) => {
					r.instantiateWasm(n, (n, r) => {
						e(n, r), t(n.exports);
					});
				});
				ue ??= de();
				try {
					return t(await he(g, ue, n));
				} catch (e) {
					return a(e), Promise.reject(e);
				}
			}
			var ve = (e) => {
				for (; e.length > 0;) e.shift()(r);
			}, ye = [], k = (e) => ye.unshift(e), be = [], xe = (e) => be.unshift(e);
			r.noExitRuntime;
			var Se = typeof TextDecoder < "u" ? new TextDecoder() : void 0, Ce = (e, t = 0, n = NaN) => {
				for (var r = t + n, i = t; e[i] && !(i >= r);) ++i;
				if (i - t > 16 && e.buffer && Se) return Se.decode(e.subarray(t, i));
				for (var a = ""; t < i;) {
					var o = e[t++];
					if (!(o & 128)) a += String.fromCharCode(o);
					else {
						var s = e[t++] & 63;
						if ((o & 224) == 192) a += String.fromCharCode((o & 31) << 6 | s);
						else {
							var c = e[t++] & 63;
							if (o = (o & 240) == 224 ? (o & 15) << 12 | s << 6 | c : (o & 7) << 18 | s << 12 | c << 6 | e[t++] & 63, o < 65536) a += String.fromCharCode(o);
							else {
								var l = o - 65536;
								a += String.fromCharCode(55296 | l >> 10, 56320 | l & 1023);
							}
						}
					}
				}
				return a;
			}, we = (e, t) => e ? Ce(y, e, t) : "", A = (e, t, n, r) => O(`Assertion failed: ${we(e)}, at: ` + [
				t ? we(t) : "unknown filename",
				n,
				r ? we(r) : "unknown function"
			]), j = (e, t, n, r) => {};
			function Te(e, t, n) {
				return 0;
			}
			var Ee = (e, t) => {}, De = (e, t, n, r) => {
				if (!(r > 0)) return 0;
				for (var i = n, a = n + r - 1, o = 0; o < e.length; ++o) {
					var s = e.charCodeAt(o);
					if (s >= 55296 && s <= 57343) {
						var c = e.charCodeAt(++o);
						s = 65536 + ((s & 1023) << 10) | c & 1023;
					}
					if (s <= 127) {
						if (n >= a) break;
						t[n++] = s;
					} else if (s <= 2047) {
						if (n + 1 >= a) break;
						t[n++] = 192 | s >> 6, t[n++] = 128 | s & 63;
					} else if (s <= 65535) {
						if (n + 2 >= a) break;
						t[n++] = 224 | s >> 12, t[n++] = 128 | s >> 6 & 63, t[n++] = 128 | s & 63;
					} else {
						if (n + 3 >= a) break;
						t[n++] = 240 | s >> 18, t[n++] = 128 | s >> 12 & 63, t[n++] = 128 | s >> 6 & 63, t[n++] = 128 | s & 63;
					}
				}
				return t[n] = 0, n - i;
			}, Oe = (e, t, n) => De(e, y, t, n), ke = (e, t, n) => {};
			function Ae(e, t, n) {
				return 0;
			}
			var je = (e, t) => {}, Me = (e, t, n) => {}, Ne = (e, t, n, r) => {};
			function Pe(e, t, n, r) {}
			var Fe = (e, t, n, r) => {}, Ie = (e) => {}, Le = (e, t) => {}, Re = (e, t, n) => {}, ze = () => O(""), Be = {}, Ve = (e) => {
				for (; e.length;) {
					var t = e.pop();
					e.pop()(t);
				}
			};
			function He(e) {
				return this.fromWireType(C[e >> 2]);
			}
			var Ue = {}, M = {}, We = {}, Ge, Ke = (e) => {
				throw new Ge(e);
			}, qe = (e, t, n) => {
				e.forEach((e) => We[e] = t);
				function r(t) {
					var r = n(t);
					r.length !== e.length && Ke("Mismatched type converter count");
					for (var i = 0; i < e.length; ++i) F(e[i], r[i]);
				}
				var i = Array(t.length), a = [], o = 0;
				t.forEach((e, t) => {
					M.hasOwnProperty(e) ? i[t] = M[e] : (a.push(e), Ue.hasOwnProperty(e) || (Ue[e] = []), Ue[e].push(() => {
						i[t] = M[e], ++o, o === a.length && r(i);
					}));
				}), a.length === 0 && r(i);
			}, Je = (e) => {
				var t = Be[e];
				delete Be[e];
				var n = t.rawConstructor, r = t.rawDestructor, i = t.fields, a = i.map((e) => e.getterReturnType).concat(i.map((e) => e.setterArgumentType));
				qe([e], a, (e) => {
					var a = {};
					return i.forEach((t, n) => {
						var r = t.fieldName, o = e[n], s = t.getter, c = t.getterContext, l = e[n + i.length], u = t.setter, d = t.setterContext;
						a[r] = {
							read: (e) => o.fromWireType(s(c, e)),
							write: (e, t) => {
								var n = [];
								u(d, e, l.toWireType(n, t)), Ve(n);
							}
						};
					}), [{
						name: t.name,
						fromWireType: (e) => {
							var t = {};
							for (var n in a) t[n] = a[n].read(e);
							return r(e), t;
						},
						toWireType: (e, t) => {
							for (var i in a) if (!(i in t)) throw TypeError(`Missing field: "${i}"`);
							var o = n();
							for (i in a) a[i].write(o, t[i]);
							return e !== null && e.push(r, o), o;
						},
						argPackAdvance: L,
						readValueFromPointer: He,
						destructorFunction: r
					}];
				});
			}, Ye = (e) => {
				if (e === null) return "null";
				var t = typeof e;
				return t === "object" || t === "array" || t === "function" ? e.toString() : "" + e;
			}, Xe = () => {
				for (var e = Array(256), t = 0; t < 256; ++t) e[t] = String.fromCharCode(t);
				Ze = e;
			}, Ze, N = (e) => {
				for (var t = "", n = e; y[n];) t += Ze[y[n++]];
				return t;
			}, Qe, P = (e) => {
				throw new Qe(e);
			};
			function $e(e, t, n = {}) {
				var r = t.name;
				if (e || P(`type "${r}" must have a positive integer typeid pointer`), M.hasOwnProperty(e)) {
					if (n.ignoreDuplicateRegistrations) return;
					P(`Cannot register type '${r}' twice`);
				}
				if (M[e] = t, delete We[e], Ue.hasOwnProperty(e)) {
					var i = Ue[e];
					delete Ue[e], i.forEach((e) => e());
				}
			}
			function F(e, t, n = {}) {
				return $e(e, t, n);
			}
			var et = (e, t, n) => {
				switch (t) {
					case 1: return n ? (e) => v[e] : (e) => y[e];
					case 2: return n ? (e) => b[e >> 1] : (e) => x[e >> 1];
					case 4: return n ? (e) => S[e >> 2] : (e) => C[e >> 2];
					case 8: return n ? (e) => T[e >> 3] : (e) => E[e >> 3];
					default: throw TypeError(`invalid integer width (${t}): ${e}`);
				}
			}, I = (e, t, n, r, i) => {
				t = N(t);
				var a = t.indexOf("u") != -1;
				a && (i = (1n << 64n) - 1n), F(e, {
					name: t,
					fromWireType: (e) => e,
					toWireType: function(e, t) {
						if (typeof t != "bigint" && typeof t != "number") throw TypeError(`Cannot convert "${Ye(t)}" to ${this.name}`);
						return typeof t == "number" && (t = BigInt(t)), t;
					},
					argPackAdvance: L,
					readValueFromPointer: et(t, n, !a),
					destructorFunction: null
				});
			}, L = 8, tt = (e, t, n, r) => {
				t = N(t), F(e, {
					name: t,
					fromWireType: function(e) {
						return !!e;
					},
					toWireType: function(e, t) {
						return t ? n : r;
					},
					argPackAdvance: L,
					readValueFromPointer: function(e) {
						return this.fromWireType(y[e]);
					},
					destructorFunction: null
				});
			}, nt = (e) => ({
				count: e.count,
				deleteScheduled: e.deleteScheduled,
				preservePointerOnDelete: e.preservePointerOnDelete,
				ptr: e.ptr,
				ptrType: e.ptrType,
				smartPtr: e.smartPtr,
				smartPtrType: e.smartPtrType
			}), rt = (e) => {
				function t(e) {
					return e.$$.ptrType.registeredClass.name;
				}
				P(t(e) + " instance already deleted");
			}, it = !1, at = (e) => {}, ot = (e) => {
				e.smartPtr ? e.smartPtrType.rawDestructor(e.smartPtr) : e.ptrType.registeredClass.rawDestructor(e.ptr);
			}, st = (e) => {
				--e.count.value, e.count.value === 0 && ot(e);
			}, ct = (e, t, n) => {
				if (t === n) return e;
				if (n.baseClass === void 0) return null;
				var r = ct(e, t, n.baseClass);
				return r === null ? null : n.downcast(r);
			}, R = {}, lt = {}, z = (e, t) => {
				for (t === void 0 && P("ptr should not be undefined"); e.baseClass;) t = e.upcast(t), e = e.baseClass;
				return t;
			}, ut = (e, t) => (t = z(e, t), lt[t]), B = (e, t) => (t.ptrType && t.ptr || Ke("makeClassHandle requires ptr and ptrType"), !!t.smartPtrType != !!t.smartPtr && Ke("Both smartPtrType and smartPtr must be specified"), t.count = { value: 1 }, ft(Object.create(e, { $$: {
				value: t,
				writable: !0
			} })));
			function dt(e) {
				var t = this.getPointee(e);
				if (!t) return this.destructor(e), null;
				var n = ut(this.registeredClass, t);
				if (n !== void 0) {
					if (n.$$.count.value === 0) return n.$$.ptr = t, n.$$.smartPtr = e, n.clone();
					var r = n.clone();
					return this.destructor(e), r;
				}
				function i() {
					return this.isSmartPointer ? B(this.registeredClass.instancePrototype, {
						ptrType: this.pointeeType,
						ptr: t,
						smartPtrType: this,
						smartPtr: e
					}) : B(this.registeredClass.instancePrototype, {
						ptrType: this,
						ptr: e
					});
				}
				var a = R[this.registeredClass.getActualType(t)];
				if (!a) return i.call(this);
				var o = this.isConst ? a.constPointerType : a.pointerType, s = ct(t, this.registeredClass, o.registeredClass);
				return s === null ? i.call(this) : this.isSmartPointer ? B(o.registeredClass.instancePrototype, {
					ptrType: o,
					ptr: s,
					smartPtrType: this,
					smartPtr: e
				}) : B(o.registeredClass.instancePrototype, {
					ptrType: o,
					ptr: s
				});
			}
			var ft = (e) => typeof FinalizationRegistry > "u" ? (ft = (e) => e, e) : (it = new FinalizationRegistry((e) => {
				st(e.$$);
			}), ft = (e) => {
				var t = e.$$;
				if (t.smartPtr) {
					var n = { $$: t };
					it.register(e, n, e);
				}
				return e;
			}, at = (e) => it.unregister(e), ft(e)), V = [], pt = () => {
				for (; V.length;) {
					var e = V.pop();
					e.$$.deleteScheduled = !1, e.delete();
				}
			}, mt, ht = () => {
				Object.assign(gt.prototype, {
					isAliasOf(e) {
						if (!(this instanceof gt) || !(e instanceof gt)) return !1;
						var t = this.$$.ptrType.registeredClass, n = this.$$.ptr;
						e.$$ = e.$$;
						for (var r = e.$$.ptrType.registeredClass, i = e.$$.ptr; t.baseClass;) n = t.upcast(n), t = t.baseClass;
						for (; r.baseClass;) i = r.upcast(i), r = r.baseClass;
						return t === r && n === i;
					},
					clone() {
						if (this.$$.ptr || rt(this), this.$$.preservePointerOnDelete) return this.$$.count.value += 1, this;
						var e = ft(Object.create(Object.getPrototypeOf(this), { $$: { value: nt(this.$$) } }));
						return e.$$.count.value += 1, e.$$.deleteScheduled = !1, e;
					},
					delete() {
						this.$$.ptr || rt(this), this.$$.deleteScheduled && !this.$$.preservePointerOnDelete && P("Object already scheduled for deletion"), at(this), st(this.$$), this.$$.preservePointerOnDelete || (this.$$.smartPtr = void 0, this.$$.ptr = void 0);
					},
					isDeleted() {
						return !this.$$.ptr;
					},
					deleteLater() {
						return this.$$.ptr || rt(this), this.$$.deleteScheduled && !this.$$.preservePointerOnDelete && P("Object already scheduled for deletion"), V.push(this), V.length === 1 && mt && mt(pt), this.$$.deleteScheduled = !0, this;
					}
				});
			};
			function gt() {}
			var _t = (e, t) => Object.defineProperty(t, "name", { value: e }), vt = (e, t, n) => {
				if (e[t].overloadTable === void 0) {
					var r = e[t];
					e[t] = function(...r) {
						return e[t].overloadTable.hasOwnProperty(r.length) || P(`Function '${n}' called with an invalid number of arguments (${r.length}) - expects one of (${e[t].overloadTable})!`), e[t].overloadTable[r.length].apply(this, r);
					}, e[t].overloadTable = [], e[t].overloadTable[r.argCount] = r;
				}
			}, yt = (e, t, n) => {
				r.hasOwnProperty(e) ? ((n === void 0 || r[e].overloadTable !== void 0 && r[e].overloadTable[n] !== void 0) && P(`Cannot register public name '${e}' twice`), vt(r, e, e), r[e].overloadTable.hasOwnProperty(n) && P(`Cannot register multiple overloads of a function with the same number of arguments (${n})!`), r[e].overloadTable[n] = t) : (r[e] = t, r[e].argCount = n);
			}, bt = 48, xt = 57, St = (e) => {
				e = e.replace(/[^a-zA-Z0-9_]/g, "$");
				var t = e.charCodeAt(0);
				return t >= bt && t <= xt ? `_${e}` : e;
			};
			function Ct(e, t, n, r, i, a, o, s) {
				this.name = e, this.constructor = t, this.instancePrototype = n, this.rawDestructor = r, this.baseClass = i, this.getActualType = a, this.upcast = o, this.downcast = s, this.pureVirtualFunctions = [];
			}
			var wt = (e, t, n) => {
				for (; t !== n;) t.upcast || P(`Expected null or instance of ${n.name}, got an instance of ${t.name}`), e = t.upcast(e), t = t.baseClass;
				return e;
			};
			function Tt(e, t) {
				if (t === null) return this.isReference && P(`null is not a valid ${this.name}`), 0;
				t.$$ || P(`Cannot pass "${Ye(t)}" as a ${this.name}`), t.$$.ptr || P(`Cannot pass deleted object as a pointer of type ${this.name}`);
				var n = t.$$.ptrType.registeredClass;
				return wt(t.$$.ptr, n, this.registeredClass);
			}
			function Et(e, t) {
				var n;
				if (t === null) return this.isReference && P(`null is not a valid ${this.name}`), this.isSmartPointer ? (n = this.rawConstructor(), e !== null && e.push(this.rawDestructor, n), n) : 0;
				t && t.$$ || P(`Cannot pass "${Ye(t)}" as a ${this.name}`), t.$$.ptr || P(`Cannot pass deleted object as a pointer of type ${this.name}`), !this.isConst && t.$$.ptrType.isConst && P(`Cannot convert argument of type ${t.$$.smartPtrType ? t.$$.smartPtrType.name : t.$$.ptrType.name} to parameter type ${this.name}`);
				var r = t.$$.ptrType.registeredClass;
				if (n = wt(t.$$.ptr, r, this.registeredClass), this.isSmartPointer) switch (t.$$.smartPtr === void 0 && P("Passing raw pointer to smart pointer is illegal"), this.sharingPolicy) {
					case 0:
						t.$$.smartPtrType === this ? n = t.$$.smartPtr : P(`Cannot convert argument of type ${t.$$.smartPtrType ? t.$$.smartPtrType.name : t.$$.ptrType.name} to parameter type ${this.name}`);
						break;
					case 1:
						n = t.$$.smartPtr;
						break;
					case 2:
						if (t.$$.smartPtrType === this) n = t.$$.smartPtr;
						else {
							var i = t.clone();
							n = this.rawShare(n, G.toHandle(() => i.delete())), e !== null && e.push(this.rawDestructor, n);
						}
						break;
					default: P("Unsupporting sharing policy");
				}
				return n;
			}
			function Dt(e, t) {
				if (t === null) return this.isReference && P(`null is not a valid ${this.name}`), 0;
				t.$$ || P(`Cannot pass "${Ye(t)}" as a ${this.name}`), t.$$.ptr || P(`Cannot pass deleted object as a pointer of type ${this.name}`), t.$$.ptrType.isConst && P(`Cannot convert argument of type ${t.$$.ptrType.name} to parameter type ${this.name}`);
				var n = t.$$.ptrType.registeredClass;
				return wt(t.$$.ptr, n, this.registeredClass);
			}
			var Ot = () => {
				Object.assign(kt.prototype, {
					getPointee(e) {
						return this.rawGetPointee && (e = this.rawGetPointee(e)), e;
					},
					destructor(e) {
						this.rawDestructor?.(e);
					},
					argPackAdvance: L,
					readValueFromPointer: He,
					fromWireType: dt
				});
			};
			function kt(e, t, n, r, i, a, o, s, c, l, u) {
				this.name = e, this.registeredClass = t, this.isReference = n, this.isConst = r, this.isSmartPointer = i, this.pointeeType = a, this.sharingPolicy = o, this.rawGetPointee = s, this.rawConstructor = c, this.rawShare = l, this.rawDestructor = u, !i && t.baseClass === void 0 ? r ? (this.toWireType = Tt, this.destructorFunction = null) : (this.toWireType = Dt, this.destructorFunction = null) : this.toWireType = Et;
			}
			var At = (e, t, n) => {
				r.hasOwnProperty(e) || Ke("Replacing nonexistent public symbol"), r[e].overloadTable !== void 0 && n !== void 0 ? r[e].overloadTable[n] = t : (r[e] = t, r[e].argCount = n);
			}, jt = [], Mt, Nt = (e) => {
				var t = jt[e];
				return t || (e >= jt.length && (jt.length = e + 1), jt[e] = t = Mt.get(e), U.isAsyncExport(t) && (jt[e] = t = U.makeAsyncFunction(t))), t;
			}, H = (e, t) => {
				e = N(e);
				function n() {
					return Nt(t);
				}
				var r = n();
				return typeof r != "function" && P(`unknown function pointer with signature ${e}: ${t}`), r;
			}, Pt = (e, t) => {
				var n = _t(t, function(e) {
					this.name = t, this.message = e;
					var n = Error(e).stack;
					n !== void 0 && (this.stack = this.toString() + "\n" + n.replace(/^Error(:[^\n]*)?\n/, ""));
				});
				return n.prototype = Object.create(e.prototype), n.prototype.constructor = n, n.prototype.toString = function() {
					return this.message === void 0 ? this.name : `${this.name}: ${this.message}`;
				}, n;
			}, Ft, It = (e) => {
				var t = br(e), n = N(t);
				return xr(t), n;
			}, Lt = (e, t) => {
				var n = [], r = {};
				function i(e) {
					r[e] || M[e] || (We[e] ? We[e].forEach(i) : (n.push(e), r[e] = !0));
				}
				throw t.forEach(i), new Ft(`${e}: ` + n.map(It).join([", "]));
			}, Rt = (e, t, n, r, i, a, o, s, c, l, u, d, f) => {
				u = N(u), a = H(i, a), s &&= H(o, s), l &&= H(c, l), f = H(d, f);
				var p = St(u);
				yt(p, function() {
					Lt(`Cannot construct ${u} due to unbound types`, [r]);
				}), qe([
					e,
					t,
					n
				], r ? [r] : [], (t) => {
					t = t[0];
					var n, i;
					r ? (n = t.registeredClass, i = n.instancePrototype) : i = gt.prototype;
					var o = _t(u, function(...e) {
						if (Object.getPrototypeOf(this) !== c) throw new Qe("Use 'new' to construct " + u);
						if (d.constructor_body === void 0) throw new Qe(u + " has no accessible constructor");
						var t = d.constructor_body[e.length];
						if (t === void 0) throw new Qe(`Tried to invoke ctor of ${u} with invalid number of parameters (${e.length}) - expected (${Object.keys(d.constructor_body).toString()}) parameters instead!`);
						return t.apply(this, e);
					}), c = Object.create(i, { constructor: { value: o } });
					o.prototype = c;
					var d = new Ct(u, o, c, f, n, a, s, l);
					d.baseClass && (d.baseClass.__derivedClasses ??= [], d.baseClass.__derivedClasses.push(d));
					var m = new kt(u, d, !0, !1, !1), h = new kt(u + "*", d, !1, !1, !1), g = new kt(u + " const*", d, !1, !0, !1);
					return R[e] = {
						pointerType: h,
						constPointerType: g
					}, At(p, o), [
						m,
						h,
						g
					];
				});
			}, zt = (e, t) => {
				for (var n = [], r = 0; r < e; r++) n.push(C[t + r * 4 >> 2]);
				return n;
			};
			function Bt(e) {
				for (var t = 1; t < e.length; ++t) if (e[t] !== null && e[t].destructorFunction === void 0) return !0;
				return !1;
			}
			var U = {
				instrumentWasmImports(e) {
					var t = /^(invoke_.*|__asyncjs__.*)$/;
					for (let [n, r] of Object.entries(e)) typeof r == "function" && (r.isAsync || t.test(n)) && (e[n] = r = new WebAssembly.Suspending(r));
				},
				instrumentWasmExports(e) {
					var t = /^(main|__main_argc_argv)$/;
					U.asyncExports = /* @__PURE__ */ new Set();
					var n = {};
					for (let [r, i] of Object.entries(e)) typeof i == "function" ? (t.test(r) && (U.asyncExports.add(i), i = U.makeAsyncFunction(i)), n[r] = (...e) => i(...e)) : n[r] = i;
					return n;
				},
				asyncExports: null,
				isAsyncExport(e) {
					return U.asyncExports?.has(e);
				},
				handleAsync: async (e) => {
					try {
						return await e();
					} finally {}
				},
				handleSleep(e) {
					return U.handleAsync(() => new Promise(e));
				},
				makeAsyncFunction(e) {
					return WebAssembly.promising(e);
				}
			};
			function Vt(e, t, n, r, i, a) {
				var o = t.length;
				o < 2 && P("argTypes array size mismatch! Must at least get return value and 'this' types!"), a && (r = U.makeAsyncFunction(r));
				var s = t[1] !== null && n !== null, c = Bt(t), l = t[0].name !== "void", u = o - 2, d = Array(u), f = [], p = [];
				return _t(e, function(...e) {
					p.length = 0;
					var n;
					f.length = s ? 2 : 1, f[0] = i, s && (n = t[1].toWireType(p, this), f[1] = n);
					for (var o = 0; o < u; ++o) d[o] = t[o + 2].toWireType(p, e[o]), f.push(d[o]);
					var m = r(...f);
					function h(e) {
						if (c) Ve(p);
						else for (var r = s ? 1 : 2; r < t.length; r++) {
							var i = r === 1 ? n : d[r - 2];
							t[r].destructorFunction !== null && t[r].destructorFunction(i);
						}
						if (l) return t[0].fromWireType(e);
					}
					return a ? m.then(h) : h(m);
				});
			}
			var Ht = (e, t, n, r, i, a) => {
				var o = zt(t, n);
				i = H(r, i), qe([], [e], (e) => {
					e = e[0];
					var n = `constructor ${e.name}`;
					if (e.registeredClass.constructor_body === void 0 && (e.registeredClass.constructor_body = []), e.registeredClass.constructor_body[t - 1] !== void 0) throw new Qe(`Cannot register multiple constructors with identical number of parameters (${t - 1}) for class '${e.name}'! Overload resolution is currently only performed using the parameter count, not actual type info!`);
					return e.registeredClass.constructor_body[t - 1] = () => {
						Lt(`Cannot construct ${e.name} due to unbound types`, o);
					}, qe([], o, (r) => (r.splice(1, 0, null), e.registeredClass.constructor_body[t - 1] = Vt(n, r, null, i, a), [])), [];
				});
			}, Ut = (e) => {
				e = e.trim();
				let t = e.indexOf("(");
				return t === -1 ? e : e.slice(0, t);
			}, Wt = (e, t, n, r, i, a, o, s, c, l) => {
				var u = zt(n, r);
				t = N(t), t = Ut(t), a = H(i, a), qe([], [e], (e) => {
					e = e[0];
					var r = `${e.name}.${t}`;
					t.startsWith("@@") && (t = Symbol[t.substring(2)]), s && e.registeredClass.pureVirtualFunctions.push(t);
					function i() {
						Lt(`Cannot call ${r} due to unbound types`, u);
					}
					var l = e.registeredClass.instancePrototype, d = l[t];
					return d === void 0 || d.overloadTable === void 0 && d.className !== e.name && d.argCount === n - 2 ? (i.argCount = n - 2, i.className = e.name, l[t] = i) : (vt(l, t, r), l[t].overloadTable[n - 2] = i), qe([], u, (i) => {
						var s = Vt(r, i, e, a, o, c);
						return l[t].overloadTable === void 0 ? (s.argCount = n - 2, l[t] = s) : l[t].overloadTable[n - 2] = s, [];
					}), [];
				});
			}, Gt = [], Kt = [], qt = (e) => {
				e > 9 && --Kt[e + 1] === 0 && (Kt[e] = void 0, Gt.push(e));
			}, Jt = () => Kt.length / 2 - 5 - Gt.length, W = () => {
				Kt.push(0, 1, void 0, 1, null, 1, !0, 1, !1, 1), r.count_emval_handles = Jt;
			}, G = {
				toValue: (e) => (e || P("Cannot use deleted val. handle = " + e), Kt[e]),
				toHandle: (e) => {
					switch (e) {
						case void 0: return 2;
						case null: return 4;
						case !0: return 6;
						case !1: return 8;
						default: {
							let t = Gt.pop() || Kt.length;
							return Kt[t] = e, Kt[t + 1] = 1, t;
						}
					}
				}
			}, Yt = {
				name: "emscripten::val",
				fromWireType: (e) => {
					var t = G.toValue(e);
					return qt(e), t;
				},
				toWireType: (e, t) => G.toHandle(t),
				argPackAdvance: L,
				readValueFromPointer: He,
				destructorFunction: null
			}, Xt = (e) => F(e, Yt), Zt = (e, t) => {
				switch (t) {
					case 4: return function(e) {
						return this.fromWireType(w[e >> 2]);
					};
					case 8: return function(e) {
						return this.fromWireType(te[e >> 3]);
					};
					default: throw TypeError(`invalid float width (${t}): ${e}`);
				}
			}, Qt = (e, t, n) => {
				t = N(t), F(e, {
					name: t,
					fromWireType: (e) => e,
					toWireType: (e, t) => t,
					argPackAdvance: L,
					readValueFromPointer: Zt(t, n),
					destructorFunction: null
				});
			}, $t = (e, t, n, r, i) => {
				t = N(t), i === -1 && (i = 4294967295);
				var a = (e) => e;
				if (r === 0) {
					var o = 32 - 8 * n;
					a = (e) => e << o >>> o;
				}
				var s = t.includes("unsigned") ? function(e, t) {
					return this.name, t >>> 0;
				} : function(e, t) {
					return this.name, t;
				};
				F(e, {
					name: t,
					fromWireType: a,
					toWireType: s,
					argPackAdvance: L,
					readValueFromPointer: et(t, n, r !== 0),
					destructorFunction: null
				});
			}, en = (e, t, n) => {
				var r = [
					Int8Array,
					Uint8Array,
					Int16Array,
					Uint16Array,
					Int32Array,
					Uint32Array,
					Float32Array,
					Float64Array,
					BigInt64Array,
					BigUint64Array
				][t];
				function i(e) {
					var t = C[e >> 2], n = C[e + 4 >> 2];
					return new r(v.buffer, n, t);
				}
				n = N(n), F(e, {
					name: n,
					fromWireType: i,
					argPackAdvance: L,
					readValueFromPointer: i
				}, { ignoreDuplicateRegistrations: !0 });
			}, tn = Object.assign({ optional: !0 }, Yt), nn = (e, t) => {
				F(e, tn);
			}, rn = (e) => {
				for (var t = 0, n = 0; n < e.length; ++n) {
					var r = e.charCodeAt(n);
					r <= 127 ? t++ : r <= 2047 ? t += 2 : r >= 55296 && r <= 57343 ? (t += 4, ++n) : t += 3;
				}
				return t;
			}, an = (e, t) => {
				t = N(t);
				var n = !0;
				F(e, {
					name: t,
					fromWireType(e) {
						var t = C[e >> 2], r = e + 4, i;
						if (n) for (var a = r, o = 0; o <= t; ++o) {
							var s = r + o;
							if (o == t || y[s] == 0) {
								var c = s - a, l = we(a, c);
								i === void 0 ? i = l : (i += "\0", i += l), a = s + 1;
							}
						}
						else {
							for (var u = Array(t), o = 0; o < t; ++o) u[o] = String.fromCharCode(y[r + o]);
							i = u.join("");
						}
						return xr(e), i;
					},
					toWireType(e, t) {
						t instanceof ArrayBuffer && (t = new Uint8Array(t));
						var r, i = typeof t == "string";
						i || t instanceof Uint8Array || t instanceof Uint8ClampedArray || t instanceof Int8Array || P("Cannot pass non-string to std::string"), r = n && i ? rn(t) : t.length;
						var a = Sr(4 + r + 1), o = a + 4;
						if (C[a >> 2] = r, n && i) Oe(t, o, r + 1);
						else if (i) for (var s = 0; s < r; ++s) {
							var c = t.charCodeAt(s);
							c > 255 && (xr(a), P("String has UTF-16 code units that do not fit in 8 bits")), y[o + s] = c;
						}
						else for (var s = 0; s < r; ++s) y[o + s] = t[s];
						return e !== null && e.push(xr, a), a;
					},
					argPackAdvance: L,
					readValueFromPointer: He,
					destructorFunction(e) {
						xr(e);
					}
				});
			}, on = typeof TextDecoder < "u" ? new TextDecoder("utf-16le") : void 0, sn = (e, t) => {
				for (var n = e, r = n >> 1, i = r + t / 2; !(r >= i) && x[r];) ++r;
				if (n = r << 1, n - e > 32 && on) return on.decode(y.subarray(e, n));
				for (var a = "", o = 0; !(o >= t / 2); ++o) {
					var s = b[e + o * 2 >> 1];
					if (s == 0) break;
					a += String.fromCharCode(s);
				}
				return a;
			}, cn = (e, t, n) => {
				if (n ??= 2147483647, n < 2) return 0;
				n -= 2;
				for (var r = t, i = n < e.length * 2 ? n / 2 : e.length, a = 0; a < i; ++a) {
					var o = e.charCodeAt(a);
					b[t >> 1] = o, t += 2;
				}
				return b[t >> 1] = 0, t - r;
			}, ln = (e) => e.length * 2, K = (e, t) => {
				for (var n = 0, r = ""; !(n >= t / 4);) {
					var i = S[e + n * 4 >> 2];
					if (i == 0) break;
					if (++n, i >= 65536) {
						var a = i - 65536;
						r += String.fromCharCode(55296 | a >> 10, 56320 | a & 1023);
					} else r += String.fromCharCode(i);
				}
				return r;
			}, un = (e, t, n) => {
				if (n ??= 2147483647, n < 4) return 0;
				for (var r = t, i = r + n - 4, a = 0; a < e.length; ++a) {
					var o = e.charCodeAt(a);
					if (o >= 55296 && o <= 57343) {
						var s = e.charCodeAt(++a);
						o = 65536 + ((o & 1023) << 10) | s & 1023;
					}
					if (S[t >> 2] = o, t += 4, t + 4 > i) break;
				}
				return S[t >> 2] = 0, t - r;
			}, dn = (e) => {
				for (var t = 0, n = 0; n < e.length; ++n) {
					var r = e.charCodeAt(n);
					r >= 55296 && r <= 57343 && ++n, t += 4;
				}
				return t;
			}, fn = (e, t, n) => {
				n = N(n);
				var r, i, a, o;
				t === 2 ? (r = sn, i = cn, o = ln, a = (e) => x[e >> 1]) : t === 4 && (r = K, i = un, o = dn, a = (e) => C[e >> 2]), F(e, {
					name: n,
					fromWireType: (e) => {
						for (var n = C[e >> 2], i, o = e + 4, s = 0; s <= n; ++s) {
							var c = e + 4 + s * t;
							if (s == n || a(c) == 0) {
								var l = c - o, u = r(o, l);
								i === void 0 ? i = u : (i += "\0", i += u), o = c + t;
							}
						}
						return xr(e), i;
					},
					toWireType: (e, r) => {
						typeof r != "string" && P(`Cannot pass non-string to C++ string type ${n}`);
						var a = o(r), s = Sr(4 + a + t);
						return C[s >> 2] = a / t, i(r, s + 4, a + t), e !== null && e.push(xr, s), s;
					},
					argPackAdvance: L,
					readValueFromPointer: He,
					destructorFunction(e) {
						xr(e);
					}
				});
			}, pn = (e, t, n, r, i, a) => {
				Be[e] = {
					name: N(t),
					rawConstructor: H(n, r),
					rawDestructor: H(i, a),
					fields: []
				};
			}, mn = (e, t, n, r, i, a, o, s, c, l) => {
				Be[e].fields.push({
					fieldName: N(t),
					getterReturnType: n,
					getter: H(r, i),
					getterContext: a,
					setterArgumentType: o,
					setter: H(s, c),
					setterContext: l
				});
			}, hn = (e, t) => {
				t = N(t), F(e, {
					isVoid: !0,
					name: t,
					argPackAdvance: 0,
					fromWireType: () => void 0,
					toWireType: (e, t) => void 0
				});
			}, gn = (e, t) => {
				var n = M[e];
				return n === void 0 && P(`${t} has unknown type ${It(e)}`), n;
			}, _n = (e, t, n) => {
				var r = [], i = e.toWireType(r, n);
				return r.length && (C[t >> 2] = G.toHandle(r)), i;
			}, vn = (e, t, n) => (e = G.toValue(e), t = gn(t, "emval::as"), _n(t, n, e)), q = (e) => U.handleAsync(async () => {
				var t = await G.toValue(e);
				return G.toHandle(t);
			});
			q.isAsync = !0;
			var yn = [], bn = (e, t, n, r) => (e = yn[e], t = G.toValue(t), e(null, t, n, r)), xn = (e) => {
				var t = yn.length;
				return yn.push(e), t;
			}, Sn = (e, t) => {
				for (var n = Array(e), r = 0; r < e; ++r) n[r] = gn(C[t + r * 4 >> 2], "parameter " + r);
				return n;
			}, Cn = Reflect.construct, wn = (e, t, n) => {
				var r = Sn(e, t), i = r.shift();
				e--;
				var a = Array(e);
				return xn(_t(`methodCaller<(${r.map((e) => e.name).join(", ")}) => ${i.name}>`, (t, o, s, c) => {
					for (var l = 0, u = 0; u < e; ++u) a[u] = r[u].readValueFromPointer(c + l), l += r[u].argPackAdvance;
					return _n(i, s, n === 1 ? Cn(o, a) : o.apply(t, a));
				}));
			}, Tn = (e, t) => (e = G.toValue(e), t = G.toValue(t), G.toHandle(e[t])), En = (e) => {
				e > 9 && (Kt[e + 1] += 1);
			}, Dn = {}, On = (e) => {
				var t = Dn[e];
				return t === void 0 ? N(e) : t;
			}, kn = (e) => G.toHandle(On(e)), An = (e) => {
				Ve(G.toValue(e)), qt(e);
			}, jn = (e, t) => {
				e = gn(e, "_emval_take_value");
				var n = e.readValueFromPointer(t);
				return G.toHandle(n);
			}, Mn = 9007199254740992, Nn = -9007199254740992, Pn = (e) => e < Nn || e > Mn ? NaN : Number(e);
			function Fn(e, t) {
				e = Pn(e);
				var n = /* @__PURE__ */ new Date(e * 1e3);
				S[t >> 2] = n.getUTCSeconds(), S[t + 4 >> 2] = n.getUTCMinutes(), S[t + 8 >> 2] = n.getUTCHours(), S[t + 12 >> 2] = n.getUTCDate(), S[t + 16 >> 2] = n.getUTCMonth(), S[t + 20 >> 2] = n.getUTCFullYear() - 1900, S[t + 24 >> 2] = n.getUTCDay();
				var r = Date.UTC(n.getUTCFullYear(), 0, 1, 0, 0, 0, 0), i = (n.getTime() - r) / 864e5 | 0;
				S[t + 28 >> 2] = i;
			}
			var In = (e) => e % 4 == 0 && (e % 100 != 0 || e % 400 == 0), Ln = [
				0,
				31,
				60,
				91,
				121,
				152,
				182,
				213,
				244,
				274,
				305,
				335
			], Rn = [
				0,
				31,
				59,
				90,
				120,
				151,
				181,
				212,
				243,
				273,
				304,
				334
			], zn = (e) => (In(e.getFullYear()) ? Ln : Rn)[e.getMonth()] + e.getDate() - 1;
			function Bn(e, t) {
				e = Pn(e);
				var n = /* @__PURE__ */ new Date(e * 1e3);
				S[t >> 2] = n.getSeconds(), S[t + 4 >> 2] = n.getMinutes(), S[t + 8 >> 2] = n.getHours(), S[t + 12 >> 2] = n.getDate(), S[t + 16 >> 2] = n.getMonth(), S[t + 20 >> 2] = n.getFullYear() - 1900, S[t + 24 >> 2] = n.getDay();
				var r = zn(n) | 0;
				S[t + 28 >> 2] = r, S[t + 36 >> 2] = -(n.getTimezoneOffset() * 60);
				var i = new Date(n.getFullYear(), 0, 1), a = new Date(n.getFullYear(), 6, 1).getTimezoneOffset(), o = i.getTimezoneOffset(), s = (a != o && n.getTimezoneOffset() == Math.min(o, a)) | 0;
				S[t + 32 >> 2] = s;
			}
			var Vn = function(e) {
				var t = (() => {
					var t = new Date(S[e + 20 >> 2] + 1900, S[e + 16 >> 2], S[e + 12 >> 2], S[e + 8 >> 2], S[e + 4 >> 2], S[e >> 2], 0), n = S[e + 32 >> 2], r = t.getTimezoneOffset(), i = new Date(t.getFullYear(), 0, 1), a = new Date(t.getFullYear(), 6, 1).getTimezoneOffset(), o = i.getTimezoneOffset(), s = Math.min(o, a);
					if (n < 0) S[e + 32 >> 2] = Number(a != o && s == r);
					else if (n > 0 != (s == r)) {
						var c = n > 0 ? s : Math.max(o, a);
						t.setTime(t.getTime() + (c - r) * 6e4);
					}
					S[e + 24 >> 2] = t.getDay();
					var l = zn(t) | 0;
					S[e + 28 >> 2] = l, S[e >> 2] = t.getSeconds(), S[e + 4 >> 2] = t.getMinutes(), S[e + 8 >> 2] = t.getHours(), S[e + 12 >> 2] = t.getDate(), S[e + 16 >> 2] = t.getMonth(), S[e + 20 >> 2] = t.getYear();
					var u = t.getTime();
					return isNaN(u) ? -1 : u / 1e3;
				})();
				return BigInt(t);
			}, Hn = (e, t, n, r) => {
				var i = (/* @__PURE__ */ new Date()).getFullYear(), a = new Date(i, 0, 1), o = new Date(i, 6, 1), s = a.getTimezoneOffset(), c = o.getTimezoneOffset(), l = Math.max(s, c);
				C[e >> 2] = l * 60, S[t >> 2] = Number(s != c);
				var u = (e) => {
					var t = e >= 0 ? "-" : "+", n = Math.abs(e);
					return `UTC${t}${String(Math.floor(n / 60)).padStart(2, "0")}${String(n % 60).padStart(2, "0")}`;
				}, d = u(s), f = u(c);
				c < s ? (Oe(d, n, 17), Oe(f, r, 17)) : (Oe(d, r, 17), Oe(f, n, 17));
			}, Un = () => performance.now(), Wn = () => Date.now(), Gn = 1, Kn = (e) => e >= 0 && e <= 3;
			function qn(e, t, n) {
				if (t = Pn(t), !Kn(e)) return 28;
				var r;
				if (e === 0) r = Wn();
				else if (Gn) r = Un();
				else return 52;
				var i = Math.round(r * 1e3 * 1e3);
				return T[n >> 3] = BigInt(i), 0;
			}
			var Jn = () => 2147483648, Yn = () => Jn(), Xn = (e, t) => Math.ceil(e / t) * t, Zn = (e) => {
				var t = (e - ee.buffer.byteLength + 65535) / 65536 | 0;
				try {
					return ee.grow(t), re(), 1;
				} catch {}
			}, Qn = (e) => {
				var t = y.length;
				e >>>= 0;
				var n = Jn();
				if (e > n) return !1;
				for (var r = 1; r <= 4; r *= 2) {
					var i = t * (1 + .2 / r);
					if (i = Math.min(i, e + 100663296), Zn(Math.min(n, Xn(Math.max(e, i), 65536)))) return !0;
				}
				return !1;
			}, $n = {}, er = () => l || "./this.program", tr = () => {
				if (!tr.strings) {
					var e = {
						USER: "web_user",
						LOGNAME: "web_user",
						PATH: "/",
						PWD: "/",
						HOME: "/home/web_user",
						LANG: (typeof navigator == "object" && navigator.languages && navigator.languages[0] || "C").replace("-", "_") + ".UTF-8",
						_: er()
					};
					for (var t in $n) $n[t] === void 0 ? delete e[t] : e[t] = $n[t];
					var n = [];
					for (var t in e) n.push(`${t}=${e[t]}`);
					tr.strings = n;
				}
				return tr.strings;
			}, nr = (e, t) => {
				for (var n = 0; n < e.length; ++n) v[t++] = e.charCodeAt(n);
				v[t] = 0;
			}, rr = (e, t) => {
				var n = 0;
				return tr().forEach((r, i) => {
					var a = t + n;
					C[e + i * 4 >> 2] = a, nr(r, a), n += r.length + 1;
				}), 0;
			}, ir = (e, t) => {
				var n = tr();
				C[e >> 2] = n.length;
				var r = 0;
				return n.forEach((e) => r += e.length + 1), C[t >> 2] = r, 0;
			}, ar = (e) => 52, or = (e, t) => {
				var n = 0, r = 0, i = 0;
				return e == 0 ? n = 2 : (e == 1 || e == 2) && (n = 64), i = 1, v[t] = 2, b[t + 2 >> 1] = i, T[t + 8 >> 3] = BigInt(n), T[t + 16 >> 3] = BigInt(r), 0;
			}, sr = (e, t, n, r) => 52;
			function cr(e, t, n, r) {
				return t = Pn(t), 70;
			}
			var lr = [
				null,
				[],
				[]
			], ur = (e, t) => {
				var n = lr[e];
				t === 0 || t === 10 ? ((e === 1 ? m : h)(Ce(n)), n.length = 0) : n.push(t);
			}, dr = (e, t, n, r) => {
				for (var i = 0, a = 0; a < n; a++) {
					var o = C[t >> 2], s = C[t + 4 >> 2];
					t += 8;
					for (var c = 0; c < s; c++) ur(e, y[o + c]);
					i += s;
				}
				return C[r >> 2] = i, 0;
			}, fr = () => J.__cpp_exception, pr = (e) => kr(e.getArg(fr(), 0)), mr = () => Er(), hr = (e) => wr(e), gr = (e) => Tr(e), _r = (e) => {
				var t = mr(), n = gr(4), r = gr(4);
				Ar(e, n, r);
				var i = C[n >> 2], a = C[r >> 2], o = we(i);
				xr(i);
				var s;
				return a && (s = we(a), xr(a)), hr(t), [o, s];
			}, vr = (e) => _r(pr(e));
			r.getExceptionMessage = vr, r.incrementExceptionRefcount = (e) => {
				Or(pr(e));
			}, r.decrementExceptionRefcount = (e) => {
				Dr(pr(e));
			}, Ge = r.InternalError = class extends Error {
				constructor(e) {
					super(e), this.name = "InternalError";
				}
			}, Xe(), Qe = r.BindingError = class extends Error {
				constructor(e) {
					super(e), this.name = "BindingError";
				}
			}, ht(), Ot(), Ft = r.UnboundTypeError = Pt(Error, "UnboundTypeError"), W();
			var yr = {
				__assert_fail: A,
				__syscall_faccessat: j,
				__syscall_fcntl64: Te,
				__syscall_fstat64: Ee,
				__syscall_getdents64: ke,
				__syscall_ioctl: Ae,
				__syscall_lstat64: je,
				__syscall_mkdirat: Me,
				__syscall_newfstatat: Ne,
				__syscall_openat: Pe,
				__syscall_renameat: Fe,
				__syscall_rmdir: Ie,
				__syscall_stat64: Le,
				__syscall_unlinkat: Re,
				_abort_js: ze,
				_embind_finalize_value_object: Je,
				_embind_register_bigint: I,
				_embind_register_bool: tt,
				_embind_register_class: Rt,
				_embind_register_class_constructor: Ht,
				_embind_register_class_function: Wt,
				_embind_register_emval: Xt,
				_embind_register_float: Qt,
				_embind_register_integer: $t,
				_embind_register_memory_view: en,
				_embind_register_optional: nn,
				_embind_register_std_string: an,
				_embind_register_std_wstring: fn,
				_embind_register_value_object: pn,
				_embind_register_value_object_field: mn,
				_embind_register_void: hn,
				_emval_as: vn,
				_emval_await: q,
				_emval_call: bn,
				_emval_decref: qt,
				_emval_get_method_caller: wn,
				_emval_get_property: Tn,
				_emval_incref: En,
				_emval_new_cstring: kn,
				_emval_run_destructors: An,
				_emval_take_value: jn,
				_gmtime_js: Fn,
				_localtime_js: Bn,
				_mktime_js: Vn,
				_tzset_js: Hn,
				clock_time_get: qn,
				emscripten_date_now: Wn,
				emscripten_get_heap_max: Yn,
				emscripten_get_now: Un,
				emscripten_resize_heap: Qn,
				environ_get: rr,
				environ_sizes_get: ir,
				fd_close: ar,
				fd_fdstat_get: or,
				fd_read: sr,
				fd_seek: cr,
				fd_write: dr
			}, J = await _e();
			J.__wasm_call_ctors;
			var br = J.__getTypeName, xr = J.free, Sr = J.malloc, Cr = J.__trap, wr = J._emscripten_stack_restore, Tr = J._emscripten_stack_alloc, Er = J.emscripten_stack_get_current, Dr = J.__cxa_decrement_exception_refcount, Or = J.__cxa_increment_exception_refcount, kr = J.__thrown_object_from_unwind_exception, Ar = J.__get_exception_message;
			r._ff_h264_cabac_tables = 1216521, r.getExceptionMessage = vr;
			function jr() {
				if (se > 0 || (ie(), se > 0)) {
					D = jr;
					return;
				}
				function e() {
					r.calledRun = !0, !_ && (ae(), i(r), r.onRuntimeInitialized?.(), oe());
				}
				r.setStatus ? (r.setStatus("Running..."), setTimeout(() => {
					setTimeout(() => r.setStatus(""), 1), e();
				}, 1)) : e();
			}
			if (r.preInit) for (typeof r.preInit == "function" && (r.preInit = [r.preInit]); r.preInit.length > 0;) r.preInit.pop()();
			return jr(), n = o, n;
		});
	})();
	e.exports = n, e.exports.default = n;
})({
	get exports() {
		return ii;
	},
	set exports(e) {
		ii = e;
	}
}, ii);
var ai = ii, oi = typeof WebAssembly.Suspending == "function", si = (e) => (oi ? ai : ri)({
	locateFile: (t) => `${e}${t.replace("/dist", "")}`,
	print: (e) => console.log(e),
	printErr: (e) => e.includes("Read error at pos") ? void 0 : console.error(e)
}), ci = (e) => {
	let t = Array(e.size()).fill(void 0).map((t, n) => e.get(n));
	return e.delete(), t;
}, li = (e, t) => {
	let n = (e) => typeof WebAssembly.Exception == "function" && e instanceof WebAssembly.Exception, r = (t) => {
		if (typeof t != "number" && !n(t)) return t;
		let [r, i] = e.getExceptionMessage?.(t) ?? [];
		return Error(i ? r && r !== "std::runtime_error" ? `${r}: ${i}` : i : `libav threw at ${t}`);
	};
	return new Proxy(t, { get: (e, t, n) => {
		let i = Reflect.get(e, t, n);
		return typeof i == "function" ? (...t) => {
			try {
				let n = i.apply(e, t);
				return n instanceof Promise ? n.catch((e) => {
					throw r(e);
				}) : n;
			} catch (e) {
				throw r(e);
			}
		} : i;
	} });
};
ti({ makeRemuxer: async ({ publicPath: e, length: t, bufferSize: n, audioStreamIndex: r, audioCodecs: i }) => {
	let a = await si(e), o = li(a, new a.Remuxer({
		resolvedPromise: Promise.resolve(),
		length: t,
		bufferSize: n,
		audioStreamIndex: r,
		audioCodecs: i
	})), s = {
		initThumbnail: (e) => o.initThumbnail(e).then((e) => ({
			duration: e.duration,
			videoMimeType: e.videoMimeType,
			videoExtradata: new Uint8Array(ci(e.videoExtradata)).buffer,
			indexes: ci(e.indexes).map(({ index: e, timestamp: t, pos: n }) => ({
				index: e,
				timestamp: t,
				pos: n
			}))
		})),
		init: (e) => o.init(e).then((e) => {
			let t = new Uint8Array(e.data.byteLength);
			return t.set(e.data), {
				data: t.buffer,
				timestampOffset: e.timestampOffset,
				videoExtradata: new Uint8Array(ci(e.videoExtradata)).buffer,
				attachments: ci(e.attachments).map((e) => {
					let t = new Uint8Array(a.HEAPU8.buffer, e.ptr, e.size), n = new Uint8Array(t);
					return {
						filename: e.filename,
						mimetype: e.mimetype,
						data: n.buffer
					};
				}),
				subtitles: ci(e.subtitles).map((e) => {
					if (!e.isHeader) throw Error("Subtitle type is not header");
					let { isHeader: t, data: n, ...r } = e;
					return {
						...r,
						type: "header",
						content: n
					};
				}),
				audioStreams: ci(e.audioStreams).map(({ streamIndex: e, language: t, title: n }) => ({
					streamIndex: e,
					language: t,
					title: n
				})),
				indexes: ci(e.indexes).map(({ index: e, timestamp: t, pos: n }) => ({
					index: e,
					timestamp: t,
					pos: n
				})),
				chapters: ci(e.chapters).map(({ index: e, start: t, end: n, title: r }) => ({
					index: e,
					start: t,
					end: n,
					title: r
				})),
				info: {
					input: {
						audioMimeType: e.info.input.audioMimeType,
						duration: e.info.input.duration,
						formatName: e.info.input.formatName,
						mimeType: e.info.input.mimeType,
						videoMimeType: e.info.input.videoMimeType
					},
					output: {
						audioMimeType: e.info.output.audioMimeType,
						duration: e.info.output.duration,
						formatName: e.info.output.formatName,
						mimeType: e.info.output.mimeType,
						videoMimeType: e.info.output.videoMimeType
					}
				}
			};
		}),
		destroy: () => o.destroy(),
		seek: (e, t) => o.seek(e, t).then((e) => {
			if (e.cancelled) throw e.subtitles.delete(), Error("Cancelled");
			let t = new Uint8Array(e.data.byteLength);
			return t.set(e.data), {
				data: t.buffer,
				subtitles: ci(e.subtitles).map((e) => {
					if (e.isHeader) throw Error("Subtitle type is header");
					let { isHeader: t, data: n, ...r } = e;
					return {
						...r,
						type: "dialogue",
						content: n
					};
				}),
				offset: e.offset,
				pts: e.pts,
				duration: e.duration,
				cancelled: e.cancelled,
				finished: e.finished,
				clampedAudioDts: e.clampedAudioDts,
				clampedVideoDts: e.clampedVideoDts
			};
		}),
		read: (e) => o.read(e).then((e) => {
			if (e.cancelled) throw e.subtitles.delete(), Error("Cancelled");
			let t = new Uint8Array(e.data.byteLength);
			return t.set(e.data), {
				data: t.buffer,
				subtitles: ci(e.subtitles).map((e) => {
					if (e.isHeader) throw Error("Subtitle type is header");
					let { isHeader: t, data: n, ...r } = e;
					return {
						...r,
						type: "dialogue",
						content: n
					};
				}),
				offset: e.offset,
				pts: e.pts,
				duration: e.duration,
				cancelled: e.cancelled,
				finished: e.finished,
				clampedAudioDts: e.clampedAudioDts,
				clampedVideoDts: e.clampedVideoDts
			};
		}),
		readKeyframe: (e, t) => o.readKeyframe(e, t).then((e) => {
			if (e.cancelled) throw Error("Cancelled");
			let t = new Uint8Array(e.data.byteLength);
			return t.set(e.data), {
				data: t.buffer,
				pts: e.pts,
				duration: e.duration,
				offset: e.offset,
				cancelled: e.cancelled
			};
		}),
		decodeKeyframe: (e, t, n, r) => o.decodeKeyframe(e, t, n, r).then((e) => {
			if (e.cancelled) throw Error("Cancelled");
			let t = new Uint8Array(e.data.byteLength);
			return t.set(e.data), {
				data: t.buffer,
				width: e.width,
				height: e.height,
				pts: e.pts,
				duration: e.duration,
				cancelled: e.cancelled
			};
		}),
		setAudioStreamIndex: (e) => o.setAudioStreamIndex(e)
	}, c = (e) => (t, n) => e(Number(t), Number(n)).then(({ resolved: e, rejected: t }) => ({
		resolved: new Uint8Array(e),
		rejected: t
	}), () => ({
		resolved: /* @__PURE__ */ new Uint8Array(),
		rejected: !0
	})), l, u, d, f = typeof VideoDecoder < "u" && typeof EncodedVideoChunk < "u", p = !1, m = () => new VideoDecoder({
		output: (e) => {
			l ? l(e) : e.close(), l = void 0, u = void 0;
		},
		error: (e) => {
			u?.(e), l = void 0, u = void 0;
		}
	}), h, g, ee = () => {
		if (g) return g;
		let e = new OffscreenCanvas(3200 / 9, 200), t = e.getContext("2d");
		if (!t) throw Error("OffscreenCanvas not supported");
		return g = {
			canvas: e,
			context: t
		};
	}, _ = async (e, t) => {
		if (!f) return;
		let n = {
			codec: e,
			description: t,
			hardwareAcceleration: "prefer-software"
		};
		p = await VideoDecoder.isConfigSupported(n).then((e) => e.supported === !0, () => !1), p && (d = n);
	};
	return {
		destroy: async () => s.destroy(),
		init: async (e) => {
			let t = await s.init(c(e));
			return await _(t.info.input.videoMimeType, t.videoExtradata), t;
		},
		initThumbnail: async (e) => {
			let t = await s.initThumbnail(c(e));
			return await _(t.videoMimeType, t.videoExtradata), t;
		},
		seek: (e, t) => s.seek(c(e), t),
		read: (e) => s.read(c(e)),
		setAudioStreamIndex: async (e) => s.setAudioStreamIndex(e),
		readKeyframe: async (e, t) => {
			if (!p) {
				let { canvas: n, context: r } = ee(), i = await s.decodeKeyframe(c(e), t, n.width, n.height);
				return r.putImageData(new ImageData(new Uint8ClampedArray(i.data), i.width, i.height), 0, 0), n.convertToBlob().then((e) => e.arrayBuffer());
			}
			let n = await s.readKeyframe(c(e), t);
			if (!n.data?.byteLength) throw Error("empty keyframe data");
			if (h && h.state !== "closed" || (h = m()), h.state === "unconfigured") {
				if (!d) throw Error("decoder not configured");
				h.configure(d);
			}
			let { canvas: r, context: i } = ee(), a = new Promise((e, t) => {
				l = e, u = t;
			});
			h.decode(new EncodedVideoChunk({
				type: "key",
				timestamp: n.pts,
				duration: n.duration,
				data: n.data
			}));
			let [o] = await Promise.all([a, h.flush()]);
			return i.drawImage(o, 0, 0, 3200 / 9, 200), o.close(), r.convertToBlob().then((e) => e.arrayBuffer());
		}
	};
} }, { transport: globalThis });
