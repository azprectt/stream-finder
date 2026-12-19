// \0/home/runner/work/libav-wasm/libav-wasm/node_modules/eventemitter3/index.js?commonjs-module
var eventemitter3Exports = {};
// node_modules/eventemitter3/index.js
(function(module) {
	"use strict";
	var has = Object.prototype.hasOwnProperty, prefix = "~";
	/**
	* Constructor to create a storage for our `EE` objects.
	* An `Events` instance is a plain object whose properties are event names.
	*
	* @constructor
	* @private
	*/
	function Events() {}
	if (Object.create) {
		Events.prototype = Object.create(null);
		if (!new Events().__proto__) prefix = false;
	}
	/**
	* Representation of a single event listener.
	*
	* @param {Function} fn The listener function.
	* @param {*} context The context to invoke the listener with.
	* @param {Boolean} [once=false] Specify if the listener is a one-time listener.
	* @constructor
	* @private
	*/
	function EE(fn, context, once) {
		this.fn = fn;
		this.context = context;
		this.once = once || false;
	}
	/**
	* Add a listener for a given event.
	*
	* @param {EventEmitter} emitter Reference to the `EventEmitter` instance.
	* @param {(String|Symbol)} event The event name.
	* @param {Function} fn The listener function.
	* @param {*} context The context to invoke the listener with.
	* @param {Boolean} once Specify if the listener is a one-time listener.
	* @returns {EventEmitter}
	* @private
	*/
	function addListener(emitter, event, fn, context, once) {
		if (typeof fn !== "function") throw new TypeError("The listener must be a function");
		var listener = new EE(fn, context || emitter, once), evt = prefix ? prefix + event : event;
		if (!emitter._events[evt]) emitter._events[evt] = listener, emitter._eventsCount++;
		else if (!emitter._events[evt].fn) emitter._events[evt].push(listener);
		else emitter._events[evt] = [emitter._events[evt], listener];
		return emitter;
	}
	/**
	* Clear event by name.
	*
	* @param {EventEmitter} emitter Reference to the `EventEmitter` instance.
	* @param {(String|Symbol)} evt The Event name.
	* @private
	*/
	function clearEvent(emitter, evt) {
		if (--emitter._eventsCount === 0) emitter._events = new Events();
		else delete emitter._events[evt];
	}
	/**
	* Minimal `EventEmitter` interface that is molded against the Node.js
	* `EventEmitter` interface.
	*
	* @constructor
	* @public
	*/
	function EventEmitter() {
		this._events = new Events();
		this._eventsCount = 0;
	}
	/**
	* Return an array listing the events for which the emitter has registered
	* listeners.
	*
	* @returns {Array}
	* @public
	*/
	EventEmitter.prototype.eventNames = function eventNames() {
		var names = [], events, name;
		if (this._eventsCount === 0) return names;
		for (name in events = this._events) if (has.call(events, name)) names.push(prefix ? name.slice(1) : name);
		if (Object.getOwnPropertySymbols) return names.concat(Object.getOwnPropertySymbols(events));
		return names;
	};
	/**
	* Return the listeners registered for a given event.
	*
	* @param {(String|Symbol)} event The event name.
	* @returns {Array} The registered listeners.
	* @public
	*/
	EventEmitter.prototype.listeners = function listeners(event) {
		var evt = prefix ? prefix + event : event, handlers = this._events[evt];
		if (!handlers) return [];
		if (handlers.fn) return [handlers.fn];
		for (var i = 0, l = handlers.length, ee = new Array(l); i < l; i++) ee[i] = handlers[i].fn;
		return ee;
	};
	/**
	* Return the number of listeners listening to a given event.
	*
	* @param {(String|Symbol)} event The event name.
	* @returns {Number} The number of listeners.
	* @public
	*/
	EventEmitter.prototype.listenerCount = function listenerCount(event) {
		var evt = prefix ? prefix + event : event, listeners = this._events[evt];
		if (!listeners) return 0;
		if (listeners.fn) return 1;
		return listeners.length;
	};
	/**
	* Calls each of the listeners registered for a given event.
	*
	* @param {(String|Symbol)} event The event name.
	* @returns {Boolean} `true` if the event had listeners, else `false`.
	* @public
	*/
	EventEmitter.prototype.emit = function emit(event, a1, a2, a3, a4, a5) {
		var evt = prefix ? prefix + event : event;
		if (!this._events[evt]) return false;
		var listeners = this._events[evt], len = arguments.length, args, i;
		if (listeners.fn) {
			if (listeners.once) this.removeListener(event, listeners.fn, void 0, true);
			switch (len) {
				case 1: return listeners.fn.call(listeners.context), true;
				case 2: return listeners.fn.call(listeners.context, a1), true;
				case 3: return listeners.fn.call(listeners.context, a1, a2), true;
				case 4: return listeners.fn.call(listeners.context, a1, a2, a3), true;
				case 5: return listeners.fn.call(listeners.context, a1, a2, a3, a4), true;
				case 6: return listeners.fn.call(listeners.context, a1, a2, a3, a4, a5), true;
			}
			for (i = 1, args = new Array(len - 1); i < len; i++) args[i - 1] = arguments[i];
			listeners.fn.apply(listeners.context, args);
		} else {
			var length = listeners.length, j;
			for (i = 0; i < length; i++) {
				if (listeners[i].once) this.removeListener(event, listeners[i].fn, void 0, true);
				switch (len) {
					case 1:
						listeners[i].fn.call(listeners[i].context);
						break;
					case 2:
						listeners[i].fn.call(listeners[i].context, a1);
						break;
					case 3:
						listeners[i].fn.call(listeners[i].context, a1, a2);
						break;
					case 4:
						listeners[i].fn.call(listeners[i].context, a1, a2, a3);
						break;
					default:
						if (!args) for (j = 1, args = new Array(len - 1); j < len; j++) args[j - 1] = arguments[j];
						listeners[i].fn.apply(listeners[i].context, args);
				}
			}
		}
		return true;
	};
	/**
	* Add a listener for a given event.
	*
	* @param {(String|Symbol)} event The event name.
	* @param {Function} fn The listener function.
	* @param {*} [context=this] The context to invoke the listener with.
	* @returns {EventEmitter} `this`.
	* @public
	*/
	EventEmitter.prototype.on = function on(event, fn, context) {
		return addListener(this, event, fn, context, false);
	};
	/**
	* Add a one-time listener for a given event.
	*
	* @param {(String|Symbol)} event The event name.
	* @param {Function} fn The listener function.
	* @param {*} [context=this] The context to invoke the listener with.
	* @returns {EventEmitter} `this`.
	* @public
	*/
	EventEmitter.prototype.once = function once(event, fn, context) {
		return addListener(this, event, fn, context, true);
	};
	/**
	* Remove the listeners of a given event.
	*
	* @param {(String|Symbol)} event The event name.
	* @param {Function} fn Only remove the listeners that match this function.
	* @param {*} context Only remove the listeners that have this context.
	* @param {Boolean} once Only remove one-time listeners.
	* @returns {EventEmitter} `this`.
	* @public
	*/
	EventEmitter.prototype.removeListener = function removeListener(event, fn, context, once) {
		var evt = prefix ? prefix + event : event;
		if (!this._events[evt]) return this;
		if (!fn) {
			clearEvent(this, evt);
			return this;
		}
		var listeners = this._events[evt];
		if (listeners.fn) {
			if (listeners.fn === fn && (!once || listeners.once) && (!context || listeners.context === context)) clearEvent(this, evt);
		} else {
			for (var i = 0, events = [], length = listeners.length; i < length; i++) if (listeners[i].fn !== fn || once && !listeners[i].once || context && listeners[i].context !== context) events.push(listeners[i]);
			if (events.length) this._events[evt] = events.length === 1 ? events[0] : events;
			else clearEvent(this, evt);
		}
		return this;
	};
	/**
	* Remove all listeners, or those of the specified event.
	*
	* @param {(String|Symbol)} [event] The event name.
	* @returns {EventEmitter} `this`.
	* @public
	*/
	EventEmitter.prototype.removeAllListeners = function removeAllListeners(event) {
		var evt;
		if (event) {
			evt = prefix ? prefix + event : event;
			if (this._events[evt]) clearEvent(this, evt);
		} else {
			this._events = new Events();
			this._eventsCount = 0;
		}
		return this;
	};
	EventEmitter.prototype.off = EventEmitter.prototype.removeListener;
	EventEmitter.prototype.addListener = EventEmitter.prototype.on;
	EventEmitter.prefixed = prefix;
	EventEmitter.EventEmitter = EventEmitter;
	module.exports = EventEmitter;
})({
	get exports() {
		return eventemitter3Exports;
	},
	set exports(v) {
		eventemitter3Exports = v;
	}
});
var eventemitter3_default = eventemitter3Exports;
// node_modules/p-timeout/index.js
var TimeoutError = class extends Error {
	constructor(message) {
		super(message);
		this.name = "TimeoutError";
	}
};
/**
An error to be thrown when the request is aborted by AbortController.
DOMException is thrown instead of this Error when DOMException is available.
*/
var AbortError$1 = class extends Error {
	constructor(message) {
		super();
		this.name = "AbortError";
		this.message = message;
	}
};
/**
TODO: Remove AbortError and just throw DOMException when targeting Node 18.
*/
var getDOMException = (errorMessage) => globalThis.DOMException === void 0 ? new AbortError$1(errorMessage) : new DOMException(errorMessage);
/**
TODO: Remove below function and just 'reject(signal.reason)' when targeting Node 18.
*/
var getAbortedReason = (signal) => {
	const reason = signal.reason === void 0 ? getDOMException("This operation was aborted.") : signal.reason;
	return reason instanceof Error ? reason : getDOMException(reason);
};
function pTimeout(promise, milliseconds, fallback, options) {
	let timer;
	const cancelablePromise = new Promise((resolve, reject) => {
		if (typeof milliseconds !== "number" || Math.sign(milliseconds) !== 1) throw new TypeError(`Expected \`milliseconds\` to be a positive number, got \`${milliseconds}\``);
		if (milliseconds === Number.POSITIVE_INFINITY) {
			resolve(promise);
			return;
		}
		options = {
			customTimers: {
				setTimeout,
				clearTimeout
			},
			...options
		};
		if (options.signal) {
			const { signal } = options;
			if (signal.aborted) reject(getAbortedReason(signal));
			signal.addEventListener("abort", () => {
				reject(getAbortedReason(signal));
			});
		}
		timer = options.customTimers.setTimeout.call(void 0, () => {
			if (typeof fallback === "function") {
				try {
					resolve(fallback());
				} catch (error) {
					reject(error);
				}
				return;
			}
			const message = typeof fallback === "string" ? fallback : `Promise timed out after ${milliseconds} milliseconds`;
			const timeoutError = fallback instanceof Error ? fallback : new TimeoutError(message);
			if (typeof promise.cancel === "function") promise.cancel();
			reject(timeoutError);
		}, milliseconds);
		(async () => {
			try {
				resolve(await promise);
			} catch (error) {
				reject(error);
			} finally {
				options.customTimers.clearTimeout.call(void 0, timer);
			}
		})();
	});
	cancelablePromise.clear = () => {
		clearTimeout(timer);
		timer = void 0;
	};
	return cancelablePromise;
}
// node_modules/p-queue/dist/lower-bound.js
function lowerBound(array, value, comparator) {
	let first = 0;
	let count = array.length;
	while (count > 0) {
		const step = Math.trunc(count / 2);
		let it = first + step;
		if (comparator(array[it], value) <= 0) {
			first = ++it;
			count -= step + 1;
		} else count = step;
	}
	return first;
}
// node_modules/p-queue/dist/priority-queue.js
var __classPrivateFieldGet$1 = function(receiver, state, kind, f) {
	if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
	if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
	return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
var _PriorityQueue_queue;
var PriorityQueue = class {
	constructor() {
		_PriorityQueue_queue.set(this, []);
	}
	enqueue(run, options) {
		options = {
			priority: 0,
			...options
		};
		const element = {
			priority: options.priority,
			run
		};
		if (this.size && __classPrivateFieldGet$1(this, _PriorityQueue_queue, "f")[this.size - 1].priority >= options.priority) {
			__classPrivateFieldGet$1(this, _PriorityQueue_queue, "f").push(element);
			return;
		}
		const index = lowerBound(__classPrivateFieldGet$1(this, _PriorityQueue_queue, "f"), element, (a, b) => b.priority - a.priority);
		__classPrivateFieldGet$1(this, _PriorityQueue_queue, "f").splice(index, 0, element);
	}
	dequeue() {
		const item = __classPrivateFieldGet$1(this, _PriorityQueue_queue, "f").shift();
		return item === null || item === void 0 ? void 0 : item.run;
	}
	filter(options) {
		return __classPrivateFieldGet$1(this, _PriorityQueue_queue, "f").filter((element) => element.priority === options.priority).map((element) => element.run);
	}
	get size() {
		return __classPrivateFieldGet$1(this, _PriorityQueue_queue, "f").length;
	}
};
_PriorityQueue_queue = /* @__PURE__ */ new WeakMap();
// node_modules/p-queue/dist/index.js
var __classPrivateFieldSet = function(receiver, state, value, kind, f) {
	if (kind === "m") throw new TypeError("Private method is not writable");
	if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a setter");
	if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot write private member to an object whose class did not declare it");
	return kind === "a" ? f.call(receiver, value) : f ? f.value = value : state.set(receiver, value), value;
};
var __classPrivateFieldGet = function(receiver, state, kind, f) {
	if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
	if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
	return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
var _PQueue_instances;
var _PQueue_carryoverConcurrencyCount;
var _PQueue_isIntervalIgnored;
var _PQueue_intervalCount;
var _PQueue_intervalCap;
var _PQueue_interval;
var _PQueue_intervalEnd;
var _PQueue_intervalId;
var _PQueue_timeoutId;
var _PQueue_queue;
var _PQueue_queueClass;
var _PQueue_pendingCount;
var _PQueue_concurrency;
var _PQueue_isPaused;
var _PQueue_throwOnTimeout;
var _PQueue_doesIntervalAllowAnother_get;
var _PQueue_doesConcurrentAllowAnother_get;
var _PQueue_next;
var _PQueue_emitEvents;
var _PQueue_onResumeInterval;
var _PQueue_isIntervalPaused_get;
var _PQueue_tryToStartAnother;
var _PQueue_initializeIntervalIfNeeded;
var _PQueue_onInterval;
var _PQueue_processQueue;
var _PQueue_onEvent;
var timeoutError = new TimeoutError();
/**
The error thrown by `queue.add()` when a job is aborted before it is run. See `signal`.
*/
var AbortError = class extends Error {};
/**
Promise queue with concurrency control.
*/
var PQueue = class extends eventemitter3_default {
	constructor(options) {
		var _a, _b, _c, _d;
		super();
		_PQueue_instances.add(this);
		_PQueue_carryoverConcurrencyCount.set(this, void 0);
		_PQueue_isIntervalIgnored.set(this, void 0);
		_PQueue_intervalCount.set(this, 0);
		_PQueue_intervalCap.set(this, void 0);
		_PQueue_interval.set(this, void 0);
		_PQueue_intervalEnd.set(this, 0);
		_PQueue_intervalId.set(this, void 0);
		_PQueue_timeoutId.set(this, void 0);
		_PQueue_queue.set(this, void 0);
		_PQueue_queueClass.set(this, void 0);
		_PQueue_pendingCount.set(this, 0);
		_PQueue_concurrency.set(this, void 0);
		_PQueue_isPaused.set(this, void 0);
		_PQueue_throwOnTimeout.set(this, void 0);
		/**
		Per-operation timeout in milliseconds. Operations fulfill once `timeout` elapses if they haven't already.
		
		Applies to each future operation.
		*/
		Object.defineProperty(this, "timeout", {
			enumerable: true,
			configurable: true,
			writable: true,
			value: void 0
		});
		options = {
			carryoverConcurrencyCount: false,
			intervalCap: Number.POSITIVE_INFINITY,
			interval: 0,
			concurrency: Number.POSITIVE_INFINITY,
			autoStart: true,
			queueClass: PriorityQueue,
			...options
		};
		if (!(typeof options.intervalCap === "number" && options.intervalCap >= 1)) throw new TypeError(`Expected \`intervalCap\` to be a number from 1 and up, got \`${(_b = (_a = options.intervalCap) === null || _a === void 0 ? void 0 : _a.toString()) !== null && _b !== void 0 ? _b : ""}\` (${typeof options.intervalCap})`);
		if (options.interval === void 0 || !(Number.isFinite(options.interval) && options.interval >= 0)) throw new TypeError(`Expected \`interval\` to be a finite number >= 0, got \`${(_d = (_c = options.interval) === null || _c === void 0 ? void 0 : _c.toString()) !== null && _d !== void 0 ? _d : ""}\` (${typeof options.interval})`);
		__classPrivateFieldSet(this, _PQueue_carryoverConcurrencyCount, options.carryoverConcurrencyCount, "f");
		__classPrivateFieldSet(this, _PQueue_isIntervalIgnored, options.intervalCap === Number.POSITIVE_INFINITY || options.interval === 0, "f");
		__classPrivateFieldSet(this, _PQueue_intervalCap, options.intervalCap, "f");
		__classPrivateFieldSet(this, _PQueue_interval, options.interval, "f");
		__classPrivateFieldSet(this, _PQueue_queue, new options.queueClass(), "f");
		__classPrivateFieldSet(this, _PQueue_queueClass, options.queueClass, "f");
		this.concurrency = options.concurrency;
		this.timeout = options.timeout;
		__classPrivateFieldSet(this, _PQueue_throwOnTimeout, options.throwOnTimeout === true, "f");
		__classPrivateFieldSet(this, _PQueue_isPaused, options.autoStart === false, "f");
	}
	get concurrency() {
		return __classPrivateFieldGet(this, _PQueue_concurrency, "f");
	}
	set concurrency(newConcurrency) {
		if (!(typeof newConcurrency === "number" && newConcurrency >= 1)) throw new TypeError(`Expected \`concurrency\` to be a number from 1 and up, got \`${newConcurrency}\` (${typeof newConcurrency})`);
		__classPrivateFieldSet(this, _PQueue_concurrency, newConcurrency, "f");
		__classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_processQueue).call(this);
	}
	/**
	Adds a sync or async task to the queue. Always returns a promise.
	*/
	async add(fn, options = {}) {
		return new Promise((resolve, reject) => {
			const run = async () => {
				var _a;
				var _b, _c;
				__classPrivateFieldSet(this, _PQueue_pendingCount, (_b = __classPrivateFieldGet(this, _PQueue_pendingCount, "f"), _b++, _b), "f");
				__classPrivateFieldSet(this, _PQueue_intervalCount, (_c = __classPrivateFieldGet(this, _PQueue_intervalCount, "f"), _c++, _c), "f");
				try {
					if ((_a = options.signal) === null || _a === void 0 ? void 0 : _a.aborted) {
						reject(new AbortError("The task was aborted."));
						return;
					}
					const result = await (this.timeout === void 0 && options.timeout === void 0 ? fn({ signal: options.signal }) : pTimeout(Promise.resolve(fn({ signal: options.signal })), options.timeout === void 0 ? this.timeout : options.timeout, () => {
						if (options.throwOnTimeout === void 0 ? __classPrivateFieldGet(this, _PQueue_throwOnTimeout, "f") : options.throwOnTimeout) reject(timeoutError);
					}));
					resolve(result);
					this.emit("completed", result);
				} catch (error) {
					reject(error);
					this.emit("error", error);
				}
				__classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_next).call(this);
			};
			__classPrivateFieldGet(this, _PQueue_queue, "f").enqueue(run, options);
			__classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_tryToStartAnother).call(this);
			this.emit("add");
		});
	}
	/**
	Same as `.add()`, but accepts an array of sync or async functions.
	
	@returns A promise that resolves when all functions are resolved.
	*/
	async addAll(functions, options) {
		return Promise.all(functions.map(async (function_) => this.add(function_, options)));
	}
	/**
	Start (or resume) executing enqueued tasks within concurrency limit. No need to call this if queue is not paused (via `options.autoStart = false` or by `.pause()` method.)
	*/
	start() {
		if (!__classPrivateFieldGet(this, _PQueue_isPaused, "f")) return this;
		__classPrivateFieldSet(this, _PQueue_isPaused, false, "f");
		__classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_processQueue).call(this);
		return this;
	}
	/**
	Put queue execution on hold.
	*/
	pause() {
		__classPrivateFieldSet(this, _PQueue_isPaused, true, "f");
	}
	/**
	Clear the queue.
	*/
	clear() {
		__classPrivateFieldSet(this, _PQueue_queue, new (__classPrivateFieldGet(this, _PQueue_queueClass, "f"))(), "f");
	}
	/**
	Can be called multiple times. Useful if you for example add additional items at a later time.
	
	@returns A promise that settles when the queue becomes empty.
	*/
	async onEmpty() {
		if (__classPrivateFieldGet(this, _PQueue_queue, "f").size === 0) return;
		await __classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_onEvent).call(this, "empty");
	}
	/**
	@returns A promise that settles when the queue size is less than the given limit: `queue.size < limit`.
	
	If you want to avoid having the queue grow beyond a certain size you can `await queue.onSizeLessThan()` before adding a new item.
	
	Note that this only limits the number of items waiting to start. There could still be up to `concurrency` jobs already running that this call does not include in its calculation.
	*/
	async onSizeLessThan(limit) {
		if (__classPrivateFieldGet(this, _PQueue_queue, "f").size < limit) return;
		await __classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_onEvent).call(this, "next", () => __classPrivateFieldGet(this, _PQueue_queue, "f").size < limit);
	}
	/**
	The difference with `.onEmpty` is that `.onIdle` guarantees that all work from the queue has finished. `.onEmpty` merely signals that the queue is empty, but it could mean that some promises haven't completed yet.
	
	@returns A promise that settles when the queue becomes empty, and all promises have completed; `queue.size === 0 && queue.pending === 0`.
	*/
	async onIdle() {
		if (__classPrivateFieldGet(this, _PQueue_pendingCount, "f") === 0 && __classPrivateFieldGet(this, _PQueue_queue, "f").size === 0) return;
		await __classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_onEvent).call(this, "idle");
	}
	/**
	Size of the queue, the number of queued items waiting to run.
	*/
	get size() {
		return __classPrivateFieldGet(this, _PQueue_queue, "f").size;
	}
	/**
	Size of the queue, filtered by the given options.
	
	For example, this can be used to find the number of items remaining in the queue with a specific priority level.
	*/
	sizeBy(options) {
		return __classPrivateFieldGet(this, _PQueue_queue, "f").filter(options).length;
	}
	/**
	Number of running items (no longer in the queue).
	*/
	get pending() {
		return __classPrivateFieldGet(this, _PQueue_pendingCount, "f");
	}
	/**
	Whether the queue is currently paused.
	*/
	get isPaused() {
		return __classPrivateFieldGet(this, _PQueue_isPaused, "f");
	}
};
_PQueue_carryoverConcurrencyCount = /* @__PURE__ */ new WeakMap(), _PQueue_isIntervalIgnored = /* @__PURE__ */ new WeakMap(), _PQueue_intervalCount = /* @__PURE__ */ new WeakMap(), _PQueue_intervalCap = /* @__PURE__ */ new WeakMap(), _PQueue_interval = /* @__PURE__ */ new WeakMap(), _PQueue_intervalEnd = /* @__PURE__ */ new WeakMap(), _PQueue_intervalId = /* @__PURE__ */ new WeakMap(), _PQueue_timeoutId = /* @__PURE__ */ new WeakMap(), _PQueue_queue = /* @__PURE__ */ new WeakMap(), _PQueue_queueClass = /* @__PURE__ */ new WeakMap(), _PQueue_pendingCount = /* @__PURE__ */ new WeakMap(), _PQueue_concurrency = /* @__PURE__ */ new WeakMap(), _PQueue_isPaused = /* @__PURE__ */ new WeakMap(), _PQueue_throwOnTimeout = /* @__PURE__ */ new WeakMap(), _PQueue_instances = /* @__PURE__ */ new WeakSet(), _PQueue_doesIntervalAllowAnother_get = function _PQueue_doesIntervalAllowAnother_get() {
	return __classPrivateFieldGet(this, _PQueue_isIntervalIgnored, "f") || __classPrivateFieldGet(this, _PQueue_intervalCount, "f") < __classPrivateFieldGet(this, _PQueue_intervalCap, "f");
}, _PQueue_doesConcurrentAllowAnother_get = function _PQueue_doesConcurrentAllowAnother_get() {
	return __classPrivateFieldGet(this, _PQueue_pendingCount, "f") < __classPrivateFieldGet(this, _PQueue_concurrency, "f");
}, _PQueue_next = function _PQueue_next() {
	var _a;
	__classPrivateFieldSet(this, _PQueue_pendingCount, (_a = __classPrivateFieldGet(this, _PQueue_pendingCount, "f"), _a--, _a), "f");
	__classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_tryToStartAnother).call(this);
	this.emit("next");
}, _PQueue_emitEvents = function _PQueue_emitEvents() {
	this.emit("empty");
	if (__classPrivateFieldGet(this, _PQueue_pendingCount, "f") === 0) this.emit("idle");
}, _PQueue_onResumeInterval = function _PQueue_onResumeInterval() {
	__classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_onInterval).call(this);
	__classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_initializeIntervalIfNeeded).call(this);
	__classPrivateFieldSet(this, _PQueue_timeoutId, void 0, "f");
}, _PQueue_isIntervalPaused_get = function _PQueue_isIntervalPaused_get() {
	const now = Date.now();
	if (__classPrivateFieldGet(this, _PQueue_intervalId, "f") === void 0) {
		const delay = __classPrivateFieldGet(this, _PQueue_intervalEnd, "f") - now;
		if (delay < 0) __classPrivateFieldSet(this, _PQueue_intervalCount, __classPrivateFieldGet(this, _PQueue_carryoverConcurrencyCount, "f") ? __classPrivateFieldGet(this, _PQueue_pendingCount, "f") : 0, "f");
		else {
			if (__classPrivateFieldGet(this, _PQueue_timeoutId, "f") === void 0) __classPrivateFieldSet(this, _PQueue_timeoutId, setTimeout(() => {
				__classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_onResumeInterval).call(this);
			}, delay), "f");
			return true;
		}
	}
	return false;
}, _PQueue_tryToStartAnother = function _PQueue_tryToStartAnother() {
	if (__classPrivateFieldGet(this, _PQueue_queue, "f").size === 0) {
		if (__classPrivateFieldGet(this, _PQueue_intervalId, "f")) clearInterval(__classPrivateFieldGet(this, _PQueue_intervalId, "f"));
		__classPrivateFieldSet(this, _PQueue_intervalId, void 0, "f");
		__classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_emitEvents).call(this);
		return false;
	}
	if (!__classPrivateFieldGet(this, _PQueue_isPaused, "f")) {
		const canInitializeInterval = !__classPrivateFieldGet(this, _PQueue_instances, "a", _PQueue_isIntervalPaused_get);
		if (__classPrivateFieldGet(this, _PQueue_instances, "a", _PQueue_doesIntervalAllowAnother_get) && __classPrivateFieldGet(this, _PQueue_instances, "a", _PQueue_doesConcurrentAllowAnother_get)) {
			const job = __classPrivateFieldGet(this, _PQueue_queue, "f").dequeue();
			if (!job) return false;
			this.emit("active");
			job();
			if (canInitializeInterval) __classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_initializeIntervalIfNeeded).call(this);
			return true;
		}
	}
	return false;
}, _PQueue_initializeIntervalIfNeeded = function _PQueue_initializeIntervalIfNeeded() {
	if (__classPrivateFieldGet(this, _PQueue_isIntervalIgnored, "f") || __classPrivateFieldGet(this, _PQueue_intervalId, "f") !== void 0) return;
	__classPrivateFieldSet(this, _PQueue_intervalId, setInterval(() => {
		__classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_onInterval).call(this);
	}, __classPrivateFieldGet(this, _PQueue_interval, "f")), "f");
	__classPrivateFieldSet(this, _PQueue_intervalEnd, Date.now() + __classPrivateFieldGet(this, _PQueue_interval, "f"), "f");
}, _PQueue_onInterval = function _PQueue_onInterval() {
	if (__classPrivateFieldGet(this, _PQueue_intervalCount, "f") === 0 && __classPrivateFieldGet(this, _PQueue_pendingCount, "f") === 0 && __classPrivateFieldGet(this, _PQueue_intervalId, "f")) {
		clearInterval(__classPrivateFieldGet(this, _PQueue_intervalId, "f"));
		__classPrivateFieldSet(this, _PQueue_intervalId, void 0, "f");
	}
	__classPrivateFieldSet(this, _PQueue_intervalCount, __classPrivateFieldGet(this, _PQueue_carryoverConcurrencyCount, "f") ? __classPrivateFieldGet(this, _PQueue_pendingCount, "f") : 0, "f");
	__classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_processQueue).call(this);
}, _PQueue_processQueue = function _PQueue_processQueue() {
	while (__classPrivateFieldGet(this, _PQueue_instances, "m", _PQueue_tryToStartAnother).call(this));
}, _PQueue_onEvent = async function _PQueue_onEvent(event, filter) {
	return new Promise((resolve) => {
		const listener = () => {
			if (filter && !filter()) return;
			this.off(event, listener);
			resolve();
		};
		this.on(event, listener);
	});
};
// node_modules/@banou/ponyfill/build/media-source.js
var native = () => {
	const scope = globalThis;
	return scope.MediaSource ?? scope.ManagedMediaSource;
};
var MediaSourcePonyfill = class {
	static {
		Object.defineProperty(this, "name", { value: "MediaSource" });
	}
	static isTypeSupported(type) {
		const Ctor = native();
		return typeof Ctor?.isTypeSupported === "function" ? Ctor.isTypeSupported(type) : false;
	}
	static get canConstructInDedicatedWorker() {
		const Ctor = native();
		return Boolean(Ctor?.canConstructInDedicatedWorker);
	}
	static [Symbol.hasInstance](value) {
		const scope = globalThis;
		return typeof scope.MediaSource === "function" && value instanceof scope.MediaSource || typeof scope.ManagedMediaSource === "function" && value instanceof scope.ManagedMediaSource;
	}
	constructor() {
		const Ctor = native();
		if (typeof Ctor !== "function") throw new DOMException("this browser has no MediaSource or ManagedMediaSource", "NotSupportedError");
		return new Ctor();
	}
};
var MediaSource = MediaSourcePonyfill;
// node_modules/osra/build/index.js
var e = Object.defineProperty;
var t = (t, n) => {
	let r = {};
	for (var i in t) e(r, i, {
		get: t[i],
		enumerable: !0
	});
	return n || e(r, Symbol.toStringTag, { value: "Module" }), r;
};
var n = "__OSRA_KEY__";
var r = "__OSRA_DEFAULT_KEY__";
var i = "__OSRA_BOX__";
var a = () => globalThis.browser ?? globalThis.chrome;
var o = () => a()?.runtime;
var s = (e, t) => te(e) && e.__OSRA_KEY__ === t;
var c = (e, t) => {
	if (e) {
		if (e.aborted) {
			t();
			return;
		}
		e.addEventListener("abort", t, { once: !0 });
	}
};
var l = ({ listener: e, transport: t, remoteName: n, key: i = r, origin: a = "*", unregisterSignal: o }) => {
	if (o?.aborted) return;
	let l = N(t) ? t.receive : t;
	if (typeof l == "function") {
		let t = l((t, r) => {
			o?.aborted || s(t, i) && (n && t.name !== n || e(t, r));
		});
		typeof t == "function" && c(o, t);
		return;
	}
	if (E(l) || D(l) || O(l) || ae(l)) {
		let t = (t, r) => {
			let a = (t, a) => {
				s(t, i) && (n && t.name !== n || e(t, {
					port: r,
					sender: a
				}));
			};
			t.addListener(a), c(o, () => t.removeListener(a));
		};
		if (E(l)) t(l.onMessage);
		else if (O(l)) {
			let e = (e) => t(e.onMessage, e);
			l.addListener(e), c(o, () => l.removeListener(e));
		} else ae(l) ? t(l) : t(l.onMessage);
		return;
	}
	let u = C(l) ? l.port : l, d = a !== "*" && k(l), f = (t) => {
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
};
var u = /* @__PURE__ */ new WeakSet();
var d = (e) => String(e?.message ?? e).includes("disconnected port");
var f = (e, t, n = "*", r = []) => {
	let i = N(e) ? e.emit : e;
	if (typeof i == "function") i(t, r);
	else if (k(i)) i.postMessage(t, n, r);
	else if (D(i)) {
		if (u.has(i)) return;
		try {
			i.postMessage(t);
		} catch (e) {
			if (!d(e)) throw e;
			u.add(i);
		}
	} else if (E(i)) i.sendMessage(t)?.catch?.((e) => {
		if (!String(e?.message).includes("Receiving end does not exist")) throw e;
	});
	else if (v(i)) {
		let e = JSON.stringify(t);
		i.readyState === WebSocket.CONNECTING ? i.addEventListener("open", () => i.send(e), { once: !0 }) : i.send(e);
	} else C(i) ? i.port.postMessage(t, r) : i.postMessage(t, r);
};
var p = globalThis.Float16Array;
var m = {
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
};
var h = Object.values(m);
var g = (e) => {
	let t = e.constructor.name;
	if (t in m) return t;
	for (let [t, n] of Object.entries(m)) if (n && e instanceof n) return t;
	throw Error("Unknown typed array type");
};
var ee = (e) => {
	let t = m[e];
	if (!t) throw Error("Unknown typed array type");
	return t;
};
var _ = (e) => T(e, h);
var v = (e) => e instanceof WebSocket;
var y = (e) => !!globalThis.ServiceWorkerContainer && e instanceof ServiceWorkerContainer;
var b = (e) => !!globalThis.ServiceWorker && e instanceof ServiceWorker;
var x = (e) => !!globalThis.Worker && e instanceof Worker;
var S = (e) => {
	let t = globalThis.DedicatedWorkerGlobalScope;
	return !!t && e instanceof t;
};
var C = (e) => !!globalThis.SharedWorker && e instanceof SharedWorker;
var w = (e) => e instanceof MessagePort;
var te = (e) => !!e && typeof e == "object" && "__OSRA_KEY__" in e && !!e.__OSRA_KEY__;
var T = (e, t) => {
	if (e === null || typeof e != "object" && typeof e != "function") return !1;
	for (let n of t) if (n && e instanceof n) return !0;
	return !1;
};
var ne = (e) => T(e, [globalThis.SharedArrayBuffer]);
var re = (e) => T(e, [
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
]);
var E = (e) => {
	let t = o();
	return t ? e === t : !1;
};
var D = (e, t = !1) => !e || typeof e != "object" || k(e) || !("name" in e) || !("disconnect" in e) || !("postMessage" in e) ? !1 : t ? "sender" in e && "onMessage" in e && "onDisconnect" in e : !0;
var ie = (e) => !!e && typeof e == "object" && !k(e) && "addListener" in e && "hasListener" in e && "removeListener" in e;
var O = (e) => {
	let t = o();
	return t ? e === t.onConnect || e === t.onConnectExternal : !1;
};
var ae = (e) => ie(e);
var k = (e) => {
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
};
var oe = (e) => v(e) || D(e) || E(e);
var se = (e) => v(e) || D(e) || O(e) || ae(e) || E(e);
var A = (e) => !!e && typeof e == "object" && !k(e) && "isJson" in e && e.isJson === !0 || oe(e) || se(e);
var j = (e) => k(e) || oe(e) || b(e) || x(e) || S(e) || C(e) || w(e) || de(e);
var M = (e) => k(e) || se(e) || y(e) || x(e) || S(e) || C(e) || w(e) || fe(e);
var ue = (e) => {
	if (!e || typeof e != "object" || k(e)) return !1;
	let t = Object.getPrototypeOf(e);
	return t === Object.prototype || t === null;
};
var de = (e) => !ue(e) || !("emit" in e) ? !1 : j(e.emit) || typeof e.emit == "function";
var fe = (e) => !ue(e) || !("receive" in e) ? !1 : M(e.receive) || typeof e.receive == "function";
var N = (e) => de(e) || fe(e);
var me = () => globalThis.Buffer;
var he = 32768;
var ge = (e) => {
	let t = e.toBase64;
	if (typeof t == "function") return t.call(e);
	let n = me();
	if (n) return n.from(e).toString("base64");
	let r = "";
	for (let t = 0; t < e.length; t += he) r += String.fromCharCode(...e.subarray(t, t + he));
	return btoa(r);
};
var _e = (e) => {
	let t = Uint8Array.fromBase64;
	if (typeof t == "function") return t(e);
	let n = me();
	if (n) return new Uint8Array(n.from(e, "base64"));
	let r = atob(e), i = new Uint8Array(r.length);
	for (let e = 0; e < r.length; e++) i[e] = r.charCodeAt(e);
	return i;
};
var P = { [i]: "revivable" };
var ve = (e) => !!e && typeof e == "object" && "__OSRA_BOX__" in e && e.__OSRA_BOX__ === "revivable";
var ye = (e, t) => A(t.transport) ? { base64Buffer: ge(new Uint8Array(e)) } : { arrayBuffer: e };
var be = (e) => "arrayBuffer" in e ? e.arrayBuffer : _e(e.base64Buffer).buffer;
var xe = /* @__PURE__ */ t({
	box: () => we,
	isType: () => Ce,
	objectsOnly: () => !0,
	revive: () => Te,
	type: () => Se
});
var Se = "arrayBuffer";
var Ce = (e) => e instanceof ArrayBuffer;
var we = (e, t) => ({
	...P,
	type: Se,
	...ye(e, t)
});
var Te = (e, t) => be(e);
var Ee = /* @__PURE__ */ t({
	box: () => ke,
	isType: () => Oe,
	objectsOnly: () => !0,
	revive: () => Ae,
	type: () => De
});
var De = "date";
var Oe = (e) => e instanceof Date;
var ke = (e, t) => ({
	...P,
	type: De,
	ISOString: e.toISOString()
});
var Ae = (e, t) => new Date(e.ISOString);
var je = /* @__PURE__ */ t({
	box: () => Pe,
	isType: () => Ne,
	objectsOnly: () => !0,
	revive: () => Fe,
	type: () => Me
});
var Me = "headers";
var Ne = (e) => e instanceof Headers;
var Pe = (e, t) => ({
	...P,
	type: Me,
	entries: [...e.entries()]
});
var Fe = (e, t) => new Headers(e.entries);
var Ie = /* @__PURE__ */ t({
	box: () => Be,
	isType: () => ze,
	objectsOnly: () => !0,
	revive: () => Ve,
	type: () => Le
});
var Le = "error";
var Re = {
	Error,
	TypeError,
	RangeError,
	SyntaxError,
	ReferenceError,
	EvalError,
	URIError
};
var ze = (e) => e instanceof Error;
var Be = (e, t) => {
	let n = "cause" in e && e.cause !== void 0, r = typeof AggregateError < "u" && e instanceof AggregateError, i = typeof DOMException < "u" && e instanceof DOMException;
	return {
		...P,
		type: Le,
		name: e.name,
		message: e.message,
		stack: e.stack || e.toString(),
		...n ? { cause: Q(e.cause, t) } : {},
		...r ? { errors: Q(e.errors, t) } : {},
		...i ? { isDOMException: !0 } : {}
	};
};
var Ve = (e, t) => {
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
};
var He = /* @__PURE__ */ t({
	box: () => Ge,
	isType: () => We,
	objectsOnly: () => !0,
	revive: () => Ke,
	type: () => Ue
});
var Ue = "typedArray";
var We = _;
var Ge = (e, t) => {
	let n = e.byteOffset === 0 && e.byteLength === e.buffer.byteLength ? e.buffer : e.buffer.slice(e.byteOffset, e.byteOffset + e.byteLength);
	return {
		...P,
		type: Ue,
		typedArrayType: g(e),
		...ye(n, t)
	};
};
var Ke = (e, t) => new (ee(e.typedArrayType))(be(e));
var qe = /* @__PURE__ */ new WeakMap();
var F = /* @__PURE__ */ new WeakSet();
var I = (e, t) => {
	if (F.has(e)) return t(), () => {};
	let n = qe.get(e);
	return n || qe.set(e, n = /* @__PURE__ */ new Set()), n.add(t), () => n.delete(t);
};
var L = (e) => F.has(e);
var Je = (e) => {
	if (F.has(e)) return;
	F.add(e);
	let t = qe.get(e);
	if (t) {
		qe.delete(e);
		for (let e of t) try {
			e();
		} catch {}
	}
};
var Ye = /* @__PURE__ */ t({
	box: () => it,
	forceTransfer: () => nt,
	isInTransfer: () => tt,
	isType: () => rt,
	objectsOnly: () => !0,
	outsideTransfer: () => B,
	revive: () => at,
	transfer: () => et,
	type: () => Xe
});
var Xe = "transfer";
var R = Symbol.for("osra.transfer");
var Ze = (e) => typeof e == "object" && !!e;
var Qe = (e) => Ze(e) && R in e && e[R] === !0;
var $e = (e) => Ze(e) ? ArrayBuffer.isView(e) ? !0 : T(e, [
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
]) : !1;
var et = (e) => $e(e) ? {
	[R]: !0,
	value: e
} : e;
var z = 0;
var tt = () => z > 0;
var nt = (e) => Ze(e) && !Qe(e) ? {
	[R]: !0,
	value: e
} : e;
var B = (e) => {
	let t = z;
	z = 0;
	try {
		return e();
	} finally {
		z = t;
	}
};
var rt = (e) => Qe(e);
var it = (e, t) => {
	z++;
	try {
		return {
			...P,
			type: Xe,
			inner: Q(e.value, t),
			degraded: A(t.transport)
		};
	} finally {
		z--;
	}
};
var at = (e, t) => $(e.inner, t);
var ot = (e) => T(e, [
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
]);
var st = (e) => ve(e) && e.type === "transfer";
var V = (e) => {
	let t = [], n = /* @__PURE__ */ new WeakSet(), r = (e, i) => {
		if (!(!e || typeof e != "object") && !n.has(e) && (n.add(e), !ne(e))) {
			if (st(e)) {
				r(e.inner, i || !e.degraded);
				return;
			}
			if (ot(e)) {
				t.push(e);
				return;
			}
			if (re(e)) {
				i && t.push(e);
				return;
			}
			if (ArrayBuffer.isView(e)) {
				i && e instanceof DataView && !ne(e.buffer) && !n.has(e.buffer) && (n.add(e.buffer), t.push(e.buffer));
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
};
var H = class {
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
};
var U = class {
	port1;
	port2;
	constructor() {
		let e = new H(), t = new H();
		e._peer = t, t._peer = e, this.port1 = e, this.port2 = t;
	}
};
var ct = new FinalizationRegistry((e) => {
	try {
		e();
	} catch {}
});
var lt = (e, t) => {
	let n = {};
	return ct.register(e, t, n), () => ct.unregister(n);
};
var ut = /* @__PURE__ */ t({
	box: () => jt,
	createRevivableChannel: () => q,
	init: () => xt,
	isType: () => St,
	markPortsShipped: () => K,
	objectsOnly: () => !0,
	postPreBoxed: () => kt,
	revive: () => G,
	type: () => dt
});
var dt = "messagePort";
var ft = 2048;
var pt = 128;
var mt = 1024;
var ht = /* @__PURE__ */ new WeakMap();
var W = (e) => {
	let t = ht.get(e);
	if (!t) throw Error("osra message-port: connection state missing; did init() run?");
	return t;
};
var gt = (e, t) => {
	let n = e.ports.get(t);
	return n || (n = {
		nextSeq: 0,
		buffer: /* @__PURE__ */ new Map(),
		outSeq: 0
	}, e.ports.set(t, n), e.pendingPorts++), n;
};
var _t = (e, t) => {
	let n = e.ports.get(t);
	if (n && !n.handler && e.pendingPorts--, e.ports.delete(t), e.tombstones.size >= pt) {
		let t = e.tombstones.values().next().value;
		t !== void 0 && e.tombstones.delete(t);
	}
	e.tombstones.add(t);
};
var vt = (e) => {
	if (e.handler) for (let t = e.buffer.get(e.nextSeq); t !== void 0; t = e.buffer.get(e.nextSeq)) e.buffer.delete(e.nextSeq), e.nextSeq++, e.handler(t);
};
var yt = (e, t) => gt(W(e), t).outSeq++;
var bt = (e, t, n) => {
	let r = W(e);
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
};
var xt = (e) => {
	let t = {
		ports: /* @__PURE__ */ new Map(),
		tombstones: /* @__PURE__ */ new Set(),
		pendingPorts: 0
	};
	ht.set(e, t), e.eventTarget.addEventListener("message", ({ detail: n }) => {
		if (n.type !== "message" && n.type !== "message-port-close" || t.tombstones.has(n.portId)) return;
		let r = t.ports.get(n.portId);
		if (n.seq === void 0) {
			r?.handler?.(n);
			return;
		}
		if (!r) {
			if (t.pendingPorts >= mt) return;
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
	}), I(e, () => {
		for (let [n, r] of [...t.ports]) r.handler?.({
			type: "message-port-close",
			remoteUuid: e.remoteUuid,
			portId: n
		});
		t.ports.clear(), t.tombstones.clear(), t.pendingPorts = 0;
	});
};
var St = (e) => e instanceof MessagePort || e instanceof H;
var Ct = (e, t) => {
	try {
		let n = W(e).ports.get(t);
		e.sendMessage({
			type: "message-port-close",
			remoteUuid: e.remoteUuid,
			portId: t,
			seq: n ? n.outSeq++ : 0
		});
	} catch {}
};
var wt = (e, t, n) => {
	if (n) {
		e.postMessage(t);
		return;
	}
	let r = V(t);
	e.postMessage(t, r), K(r);
};
var Tt = (e, t, n, r) => {
	let i;
	try {
		i = $(e, t);
	} catch (e) {
		r(), globalThis.reportError?.(e);
		return;
	}
	n(i);
};
var Et = (e, t, n) => () => {
	let r = e.deref();
	r && Ct(r, n);
	let i = t.deref();
	i && _t(i, n);
};
var Dt = /* @__PURE__ */ new WeakSet();
var Ot = (e) => e !== null && (typeof e == "object" || typeof e == "function");
var kt = (e, t, n) => {
	Ot(t) && Dt.add(t), e.postMessage(t, n ?? []);
};
var At = (e, t) => Ot(e) && Dt.delete(e) ? e : B(() => Q(e, t));
var jt = (e, t, n) => {
	let r = e instanceof H;
	if (!r && !A(t.transport)) return {
		...P,
		type: dt,
		port: e,
		...n?.autoBox ? { autoBox: !0 } : {}
	};
	let i = W(t), a = e, o = globalThis.crypto.randomUUID(), s = new WeakRef(a), c = new WeakRef(t), l = new WeakRef(i), u = !1, d = () => {
		if (u) return;
		u = !0;
		let e = l.deref();
		e && _t(e, o), m?.();
		let t = s.deref();
		t?.removeEventListener("message", p), t instanceof H && (t._onClose = void 0);
	}, f = (e) => {
		if (e.type === "message-port-close") {
			d(), a.dispatchEvent(new Event("close")), a.close();
			return;
		}
		Tt(e.data, t, (e) => wt(a, e, !1), () => {});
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
	let m = lt(a, Et(c, l, o));
	return a.addEventListener("message", p), a.start(), a instanceof H && (a._onClose = () => {
		u || (Ct(t, o), d());
	}), bt(t, o, f), {
		...P,
		type: dt,
		portId: o,
		synthetic: r
	};
};
var G = (e, t) => "port" in e ? (K([e.port]), e.autoBox ? Nt(e.port, t) : e.port) : Pt(e.portId, t, e.synthetic);
var Mt = /* @__PURE__ */ new WeakMap();
var K = (e) => {
	for (let t of e) {
		let e = Mt.get(t);
		if (e) {
			Mt.delete(t), e.shipped = !0;
			for (let t of e.pending.splice(0)) t();
		}
	}
};
var Nt = (e, t, n) => {
	let r = new EventTarget(), i = ({ data: e }) => {
		Tt(e, t, (e) => r.dispatchEvent(new MessageEvent("message", { data: e })), () => r.dispatchEvent(new Event("messageerror")));
	}, a = () => {
		r.dispatchEvent(new Event("messageerror"));
	}, o = () => {
		r.dispatchEvent(new Event("close"));
	};
	e.addEventListener("message", i), e.addEventListener("messageerror", a), e.addEventListener("close", o), r.postMessage = (r, i) => {
		let a = B(() => Q(r, t)), o = V(a), s = Array.isArray(i) ? i : [], c = s.length ? [...o, ...s] : o, l = () => {
			e.postMessage(a, c), K(c);
		};
		if (n && !n.shipped) {
			n.pending.push(l);
			return;
		}
		l();
	}, r.start = () => e.start();
	let s = () => {
		e.removeEventListener("message", i), e.removeEventListener("messageerror", a), e.removeEventListener("close", o), e.close();
	};
	return r.close = () => {
		if (n && !n.shipped) {
			n.pending.push(s);
			return;
		}
		s();
	}, r;
};
var q = (e) => {
	if (A(e.transport)) {
		let { port1: t, port2: n } = new U();
		return {
			localPort: t,
			boxedRemote: jt(n, e)
		};
	}
	let { port1: t, port2: n } = new MessageChannel(), r = {
		shipped: !1,
		pending: []
	};
	return Mt.set(n, r), {
		localPort: Nt(t, e, r),
		boxedRemote: jt(n, e, { autoBox: !0 })
	};
};
var Pt = (e, t, n) => {
	let r = W(t), { port1: i, port2: a } = n ? new U() : new MessageChannel(), o = new WeakRef(i), s = new WeakRef(a), c = !1, l = !1;
	i instanceof H || i.addEventListener("close", (e) => {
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
	}, p = lt(i, () => {
		Ct(t, e), u();
	});
	return i instanceof H && (i._onClose = () => {
		c || (Ct(t, e), u());
	}), a.addEventListener("message", f), a.start(), bt(t, e, d), i;
};
var Ft = /* @__PURE__ */ t({
	box: () => Bt,
	isType: () => zt,
	objectsOnly: () => !0,
	revive: () => Vt,
	type: () => It
});
var It = "promise";
var Lt = (e) => e instanceof Promise;
var Rt = /* @__PURE__ */ new Set();
var zt = (e) => e instanceof Promise;
var Bt = (e, t) => {
	if (!Lt(e)) throw TypeError("Expected Promise");
	let { localPort: n, boxedRemote: r } = q(t), i = (e) => {
		n.postMessage(e), n.close();
	};
	return e.then((e) => i({
		type: "resolve",
		data: e
	})).catch((e) => i({
		type: "reject",
		error: e
	})), {
		...P,
		type: It,
		port: r
	};
};
var Vt = (e, t) => {
	let n = G(e.port, t);
	Rt.add(n);
	let r = "portId" in e.port;
	return new Promise((e, i) => {
		let a, o = () => {
			n.close(), Rt.delete(n), a?.();
		};
		if (r && L(t)) {
			i(/* @__PURE__ */ Error("osra: connection closed")), o();
			return;
		}
		a = r ? I(t, () => {
			i(/* @__PURE__ */ Error("osra: connection closed")), o();
		}) : void 0, n.addEventListener("message", ({ data: t }) => {
			t.type === "resolve" ? e(t.data) : i(t.error), o();
		}, { once: !0 }), n.start();
	});
};
var Ht = /* @__PURE__ */ t({
	box: () => J,
	isType: () => Kt,
	objectsOnly: () => !0,
	revive: () => Y,
	type: () => Ut
});
var Ut = "function";
var Wt = /* @__PURE__ */ new Set();
var Gt = (e) => {
	e instanceof ReadableStream ? e.locked || e.cancel(/* @__PURE__ */ Error("osra: connection closed")).catch(() => {}) : typeof WritableStream < "u" && e instanceof WritableStream && (e.locked || e.abort(/* @__PURE__ */ Error("osra: connection closed")).catch(() => {}));
};
var Kt = (e) => typeof e == "function";
var J = (e, t) => {
	let { port1: n, port2: r } = new U();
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
			if (L(t)) {
				n.type === "return" && Gt(n.value);
				try {
					r.close();
				} catch {}
				return;
			}
			let a = (() => {
				try {
					return Q(n, t);
				} catch (e) {
					return Q({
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
		...P,
		type: Ut,
		port: jt(r, t)
	};
};
var Y = (e, t) => {
	let n = G(e.port, t);
	return ((...e) => new Promise((r, i) => {
		if (L(t)) {
			i(/* @__PURE__ */ Error("osra: connection closed"));
			return;
		}
		let { port1: a, port2: o } = new U();
		Wt.add(a);
		let s, c = () => {
			a.close(), Wt.delete(a), s?.();
		};
		s = I(t, () => {
			i(/* @__PURE__ */ Error("osra: connection closed")), c();
		}), a.addEventListener("message", ({ data: e }) => {
			let t = e;
			t.type === "return" ? r(t.value) : i(t.error), c();
		}, { once: !0 }), a.start();
		let l = B(() => Q([o, e], t));
		kt(n, l);
	}));
};
var qt = /* @__PURE__ */ t({
	MAX_CREDIT_WINDOW: () => 64,
	box: () => $t,
	isType: () => Yt,
	objectsOnly: () => !0,
	revive: () => rn,
	type: () => Jt
});
var Jt = "readableStream";
var Yt = (e) => e instanceof ReadableStream;
var Xt = 2;
var Zt = 8;
var Qt = 4194304;
var $t = (e, t) => {
	let { localPort: n, boxedRemote: r } = q(t), i = e.getReader(), a = tt(), o = 0, s = !1, c = !1, l = (e) => {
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
				let t = a ? nt(e.value) : e.value;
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
		...P,
		type: Jt,
		credit: !0,
		port: r
	};
};
var en = (e) => ArrayBuffer.isView(e) || e instanceof ArrayBuffer ? e.byteLength : typeof e == "string" ? e.length * 2 : typeof Blob < "u" && e instanceof Blob ? e.size : void 0;
var tn = (e) => {
	let t = !1, n = 0, r, i = [], a = !1, o = !1, s, c, l = () => r === void 0 ? Zt : Math.max(Xt, Math.min(64, Math.floor(Qt / r))), u = () => {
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
						let a = en(o.value);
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
};
var nn = (e) => {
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
};
var rn = (e, t) => {
	let n = G(e.port, t);
	return n.start(), e.credit ? tn(n) : nn(n);
};
var an = /* @__PURE__ */ t({
	box: () => cn,
	isType: () => sn,
	objectsOnly: () => !0,
	revive: () => ln,
	type: () => on
});
var on = "writableStream";
var sn = (e) => e instanceof WritableStream;
var cn = (e, t) => {
	let { localPort: n, boxedRemote: r } = q(t), i = e.getWriter(), a = !1, o = (e, t) => e.then(() => n.postMessage({ type: "ack" })).catch((e) => n.postMessage({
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
		...P,
		type: on,
		port: r,
		...tt() ? { transferChunks: !0 } : {}
	};
};
var ln = (e, t) => {
	let n = G(e.port, t);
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
			chunk: s ? nt(e) : e
		}),
		close: () => o({ type: "close" }),
		abort: (e) => o({
			type: "abort",
			reason: e
		})
	});
};
var un = /* @__PURE__ */ t({
	box: () => mn,
	isType: () => fn,
	objectsOnly: () => !0,
	revive: () => hn,
	type: () => dn
});
var dn = "abortSignal";
var fn = (e) => e instanceof AbortSignal;
var pn = /* @__PURE__ */ new WeakMap();
var mn = (e, t) => {
	if (e.aborted) return {
		...P,
		type: dn,
		aborted: !0,
		reason: Q(e.reason, t)
	};
	let { localPort: n, boxedRemote: r } = q(t), i = () => {
		n.postMessage({
			type: "abort",
			reason: e.reason
		}), n.close(), a();
	}, a = I(t, () => {
		e.removeEventListener("abort", i), n.close();
	});
	return e.addEventListener("abort", i, { once: !0 }), {
		...P,
		type: dn,
		aborted: !1,
		reason: void 0,
		port: r
	};
};
var hn = (e, t) => {
	let n = new AbortController();
	if (e.aborted || e.port === void 0) return n.abort($(e.reason, t)), n.signal;
	let r = G(e.port, t);
	return pn.set(n.signal, r), r.start(), r.addEventListener("message", ({ data: e }) => {
		e.type === "abort" && (n.abort($(e.reason, t)), pn.delete(n.signal), r.close());
	}), n.signal;
};
var gn = /* @__PURE__ */ t({
	box: () => yn,
	isType: () => vn,
	objectsOnly: () => !0,
	revive: () => bn,
	type: () => _n
});
var _n = "response";
var vn = (e) => e instanceof Response;
var yn = (e, t) => ({
	...P,
	type: _n,
	status: e.status,
	statusText: e.statusText,
	headers: Pe(e.headers, t),
	body: e.body ? $t(e.body, t) : null,
	url: e.url,
	redirected: e.redirected
});
var bn = (e, t) => {
	if (e.status === 0) return Response.error();
	let n = Fe(e.headers, t), r = e.body ? rn(e.body, t) : null, i = e.status === 101 || e.status === 204 || e.status === 205 || e.status === 304;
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
};
var xn = /* @__PURE__ */ t({
	box: () => wn,
	isType: () => Cn,
	objectsOnly: () => !0,
	revive: () => Tn,
	type: () => Sn
});
var Sn = "request";
var Cn = (e) => e instanceof Request;
var wn = (e, t) => ({
	...P,
	type: Sn,
	method: e.method,
	url: e.url,
	headers: Pe(e.headers, t),
	body: e.body ? $t(e.body, t) : null,
	credentials: e.credentials,
	cache: e.cache,
	mode: e.mode,
	redirect: e.redirect,
	referrer: e.referrer,
	referrerPolicy: e.referrerPolicy,
	integrity: e.integrity,
	keepalive: e.keepalive,
	signal: mn(e.signal, t)
});
var Tn = (e, t) => {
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
	return e.mode !== "navigate" && (r.mode = e.mode), e.body && (r.body = rn(e.body, t), r.duplex = "half"), new Request(e.url, r);
};
var En = /* @__PURE__ */ t({
	box: () => In,
	boxByReference: () => Ln,
	identity: () => An,
	isType: () => Nn,
	objectsOnly: () => !0,
	revive: () => Rn,
	type: () => X
});
var X = "identity";
var Dn = (e) => e !== null && (typeof e == "object" || typeof e == "function");
var On = (e) => {
	if (e === null) return !1;
	let t = typeof e;
	return t === "object" || t === "function" ? !0 : t === "symbol" ? Symbol.keyFor(e) === void 0 : !1;
};
var Z = /* @__PURE__ */ new WeakMap();
var kn = (e) => {
	let t = Z.get(e);
	if (t !== void 0) return t;
	let n = globalThis.crypto.randomUUID();
	return Z.set(e, n), n;
};
var An = (e) => (Dn(e) && kn(e), e);
var jn = /* @__PURE__ */ new WeakMap();
var Mn = (e) => {
	let t = jn.get(e);
	if (t) return t;
	let n = /* @__PURE__ */ new Map(), r = {
		idToLocal: n,
		pins: /* @__PURE__ */ new Map(),
		aliasIds: /* @__PURE__ */ new WeakMap(),
		disposeRegistry: new FinalizationRegistry((t) => {
			if (n.delete(t), !L(e)) try {
				e.sendMessage({
					type: "identity-dispose",
					remoteUuid: e.remoteUuid,
					id: t
				});
			} catch {}
		})
	};
	return jn.set(e, r), e.eventTarget.addEventListener("message", ({ detail: e }) => {
		e?.type === "identity-dispose" && (r.pins.delete(e.id), r.idToLocal.delete(e.id));
	}), I(e, () => {
		r.pins.clear(), r.idToLocal.clear();
	}), r;
};
var Nn = (e) => Dn(e) && Z.has(e);
var Pn = (e, t) => {
	let n = t.aliasIds.get(e);
	if (n !== void 0) return n;
	let r = kn(e), i = t.idToLocal.get(r);
	if (i === void 0 || i.deref() === e) return r;
	let a = globalThis.crypto.randomUUID();
	return t.aliasIds.set(e, a), a;
};
var Fn = (e, t, n) => {
	let r = Pn(e, n);
	if (n.idToLocal.has(r)) return {
		...P,
		type: X,
		id: r
	};
	let i = t();
	return n.idToLocal.set(r, new WeakRef(e)), n.disposeRegistry.register(e, r, e), Lr(() => {}, () => {
		n.idToLocal.delete(r), n.disposeRegistry.unregister(e);
	}), {
		...P,
		type: X,
		id: r,
		inner: i
	};
};
var In = (e, t) => {
	let n = Mn(t), r = () => Ur(e, t, X);
	return On(e) ? Fn(e, r, n) : {
		...P,
		type: X,
		id: globalThis.crypto.randomUUID(),
		inner: r()
	};
};
var Ln = (e, t, n) => Fn(e, () => t, Mn(n));
var Rn = (e, t) => {
	let n = Mn(t);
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
	return n.pins.set(e.id, i), On(i) && (Z.has(i) || Z.set(i, e.id), n.idToLocal.set(e.id, new WeakRef(i))), i;
};
var zn = /* @__PURE__ */ t({
	box: () => Vn,
	isType: () => Bn,
	objectsOnly: () => !0,
	revive: () => Hn,
	type: () => "map"
});
var Bn = (e) => e instanceof Map;
var Vn = (e, t) => ({
	...P,
	type: "map",
	entries: Array.from(e, ([e, n]) => [Q(e, t), Q(n, t)])
});
var Hn = (e, t) => new Map(e.entries.map(([e, n]) => [$(e, t), $(n, t)]));
var Un = /* @__PURE__ */ t({
	box: () => Gn,
	isType: () => Wn,
	objectsOnly: () => !0,
	revive: () => Kn,
	type: () => "set"
});
var Wn = (e) => e instanceof Set;
var Gn = (e, t) => ({
	...P,
	type: "set",
	values: Array.from(e, (e) => Q(e, t))
});
var Kn = (e, t) => new Set(e.values.map((e) => $(e, t)));
var qn = /* @__PURE__ */ t({
	box: () => Xn,
	isType: () => Yn,
	revive: () => Zn,
	type: () => Jn
});
var Jn = "bigint";
var Yn = (e) => typeof e == "bigint";
var Xn = (e, t) => ({
	...P,
	type: Jn,
	value: e.toString()
});
var Zn = (e, t) => BigInt(e.value);
var Qn = /* @__PURE__ */ t({
	box: () => tr,
	isType: () => er,
	objectsOnly: () => !0,
	revive: () => nr,
	type: () => $n
});
var $n = "event";
var er = (e) => e instanceof Event;
var tr = (e, t) => ({
	...P,
	type: $n,
	eventType: e.type,
	bubbles: e.bubbles,
	cancelable: e.cancelable,
	composed: e.composed,
	...e instanceof CustomEvent ? { detail: Q(e.detail, t) } : {}
});
var nr = (e, t) => {
	let n = {
		bubbles: e.bubbles,
		cancelable: e.cancelable,
		composed: e.composed
	};
	return "detail" in e ? new CustomEvent(e.eventType, {
		...n,
		detail: $(e.detail, t)
	}) : new Event(e.eventType, n);
};
var rr = /* @__PURE__ */ t({
	box: () => or,
	isType: () => ar,
	objectsOnly: () => !0,
	revive: () => ur,
	type: () => ir
});
var ir = "eventTarget";
var ar = (e) => e instanceof EventTarget;
var or = (e, t) => {
	let n = [], r = (e) => typeof e == "boolean" ? e : !!e?.capture;
	return {
		...P,
		type: ir,
		addListener: J((t, i, a) => {
			n.push({
				eventType: t,
				listener: i,
				capture: r(a)
			}), e.addEventListener(t, i, a);
		}, t),
		removeListener: J((t, i, a) => {
			let o = r(a), s = n.findIndex((e) => e.eventType === t && e.listener === i && e.capture === o);
			s !== -1 && n.splice(s, 1), e.removeEventListener(t, i, a);
		}, t),
		removeAllListeners: J(() => {
			for (let { eventType: t, listener: r, capture: i } of n.splice(0)) e.removeEventListener(t, r, { capture: i });
		}, t)
	};
};
var sr = /* @__PURE__ */ new WeakMap();
var cr = (e) => {
	if (typeof e == "function") return e;
	let t = sr.get(e);
	return t || sr.set(e, t = (t) => e.handleEvent(t)), t;
};
var lr = (e, t, n, r) => e.find((e) => e.eventType === t && e.listener === n && e.capture === r);
var ur = (e, t) => {
	let n = Y(e.addListener, t), r = Y(e.removeListener, t), i = Y(e.removeAllListeners, t), a = new EventTarget(), o = [], s = (e) => {
		let t = o.indexOf(e);
		t !== -1 && o.splice(t, 1);
	};
	return Object.defineProperty(a, "addEventListener", { value: (e, t, r) => {
		if (t === null) return;
		let i = cr(t), a = typeof r == "boolean" ? r : !!r?.capture;
		if (lr(o, e, i, a)) return;
		let c = typeof r == "object" && r?.once ? (e) => (s(l), i(e)) : i, l = {
			eventType: e,
			listener: i,
			capture: a,
			wire: c
		};
		o.push(l), (typeof r == "object" ? r?.signal : void 0)?.addEventListener("abort", () => s(l), { once: !0 }), n(e, An(c), r).catch(() => {});
	} }), Object.defineProperty(a, "removeEventListener", { value: (e, t, n) => {
		if (t === null) return;
		let i = cr(t), a = typeof n == "boolean" ? n : !!n?.capture, c = lr(o, e, i, a);
		c && (s(c), r(e, An(c.wire), { capture: a }).catch(() => {}));
	} }), lt(a, () => {
		i().catch(() => {});
	}), a;
};
var dr = /* @__PURE__ */ t({
	box: () => mr,
	isType: () => pr,
	revive: () => hr,
	type: () => fr
});
var fr = "symbol";
var pr = (e) => typeof e == "symbol";
var mr = (e, t) => {
	let n = Symbol.keyFor(e);
	return n === void 0 ? Ln(e, {
		...P,
		type: fr,
		description: e.description
	}, t) : {
		...P,
		type: fr,
		registryKey: n
	};
};
var hr = (e, t) => "registryKey" in e ? Symbol.for(e.registryKey) : Symbol(e.description);
var gr = /* @__PURE__ */ t({
	box: () => yr,
	isType: () => vr,
	objectsOnly: () => !0,
	revive: () => br,
	type: () => _r
});
var _r = "asyncIterator";
var vr = (e) => !e || typeof e != "object" || typeof ReadableStream < "u" && e instanceof ReadableStream ? !1 : typeof e[Symbol.asyncIterator] == "function";
var yr = (e, t) => {
	let n = e[Symbol.asyncIterator]();
	return {
		...P,
		type: _r,
		next: J(((e) => n.next(e)), t),
		return: J(((e) => n.return?.(e) ?? Promise.resolve({
			done: !0,
			value: e
		})), t),
		throw: J(((e) => n.throw?.(e) ?? Promise.reject(e)), t)
	};
};
var br = (e, t) => {
	let n = Y(e.next, t), r = Y(e.return, t), i = Y(e.throw, t), a = {
		next: (...e) => n(...e),
		return: (e) => r(e),
		throw: (e) => i(e),
		[Symbol.asyncIterator]: () => a
	};
	return a;
};
var xr = [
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
];
var Sr = [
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
];
var Cr = {
	type: "clonable",
	capableOnly: !0,
	objectsOnly: !0,
	isType: (e) => T(e, xr) || T(e, Sr),
	box: (e, t) => e,
	revive: (e, t) => e
};
var wr = [
	globalThis.ImageBitmap,
	globalThis.OffscreenCanvas,
	globalThis.WritableStream,
	globalThis.TransformStream,
	globalThis.MediaStreamTrack,
	globalThis.RTCDataChannel
];
var Tr = [
	globalThis.AudioData,
	globalThis.VideoFrame,
	globalThis.MediaSourceHandle,
	globalThis.MIDIAccess,
	globalThis.WebTransportReceiveStream,
	globalThis.WebTransportSendStream
];
var Er = {
	type: "transferable",
	capableOnly: !0,
	objectsOnly: !0,
	isType: (e) => T(e, wr) || T(e, Tr),
	box: (e, t) => e,
	revive: (e, t) => e
};
var Dr = {
	type: "blob",
	capableOnly: !0,
	objectsOnly: !0,
	isType: (e) => typeof Blob < "u" && e instanceof Blob,
	box: (e, t) => {
		if (A(t.transport)) throw TypeError("osra: Blob is only supported on structured-clone transports, send an ArrayBuffer or Uint8Array instead");
		return e;
	},
	revive: (e, t) => e
};
var Or = (e) => {
	if (typeof e != "object" || !e) return !1;
	let t = Object.getPrototypeOf(e);
	return t === Object.prototype || t === null;
};
var kr = [
	Ye,
	En,
	xe,
	Ee,
	je,
	Ie,
	He,
	Ft,
	Ht,
	ut,
	qt,
	an,
	un,
	gn,
	xn,
	zn,
	Un,
	qn,
	dr,
	Qn,
	gr,
	{
		type: "nonFiniteNumber",
		isType: (e) => typeof e == "number" && !Number.isFinite(e),
		box: (e, t) => A(t.transport) ? {
			...P,
			type: "nonFiniteNumber",
			value: String(e)
		} : e,
		revive: (e, t) => Number(e.value)
	},
	{
		type: "undefined",
		isType: (e) => e === void 0,
		box: (e, t) => A(t.transport) ? {
			...P,
			type: "undefined"
		} : e,
		revive: (e, t) => void 0
	},
	Cr,
	Er,
	Dr,
	rr,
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
			...P,
			type: "unclonable"
		}),
		revive: (e, t) => ({})
	}
];
var Ar = (e, t) => t.find((t) => t.type === e.type);
var jr = (e) => !!e && typeof e == "object" && Object.getPrototypeOf(e) === Object.prototype;
var Mr = (e, t) => Array.isArray(e) ? e.map((e) => t(e)) : jr(e) ? Object.fromEntries(Object.entries(e).map(([e, n]) => [e, t(n)])) : e;
var Nr = /* @__PURE__ */ new WeakSet();
var Pr = /* @__PURE__ */ new WeakSet();
var Fr = 0;
var Ir = [];
var Lr = (e, t) => {
	if (Fr === 0) {
		e();
		return;
	}
	Ir.push({
		commit: e,
		rollback: t
	});
};
var Rr = (e) => {
	let t = Ir;
	Ir = [];
	for (let n of t) try {
		e ? n.rollback() : n.commit();
	} catch {}
};
var zr = (e) => e !== null && (typeof e == "object" || typeof e == "function");
var Br = /* @__PURE__ */ new WeakMap();
var Vr = (e) => {
	let t = Br.get(e);
	if (t) return t;
	let n = e.filter((e) => !e.objectsOnly);
	return Br.set(e, n), n;
};
var Hr = (e, t, n) => {
	let r = (e === null || typeof e != "object" && typeof e != "function" ? Vr(t.revivableModules) : t.revivableModules).find((t) => t.type !== n && t.isType(e));
	return r ? r.box(e, t) : Mr(e, (e) => Q(e, t));
};
var Q = (e, t) => {
	if (ve(e)) return e;
	let n = zr(e);
	if (n) {
		if (Nr.has(e)) throw TypeError("osra: cannot serialize a circular structure - break the cycle or send the container by reference");
		Nr.add(e);
	}
	Fr++;
	let r = !0;
	try {
		let n = Hr(e, t);
		return r = !1, n;
	} finally {
		n && Nr.delete(e), Fr--, Fr === 0 && Rr(r);
	}
};
var Ur = (e, t, n) => Hr(e, t, n);
var $ = (e, t) => {
	let n = zr(e);
	if (n) {
		if (Pr.has(e)) throw TypeError("osra: cannot revive a circular structure");
		Pr.add(e);
	}
	try {
		if (ve(e)) {
			let n = Ar(e, t.revivableModules);
			if (n) return n.revive(e, t);
		}
		return Mr(e, (e) => $(e, t));
	} finally {
		n && Pr.delete(e);
	}
};
var Wr = /* @__PURE__ */ t({
	init: () => qr,
	startBidirectionalConnection: () => Kr,
	type: () => Gr
});
var Gr = "bidirectional";
var Kr = ({ transport: e, value: t, remoteUuid: n, eventTarget: r, send: i, revivableModules: a }) => {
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
		data: Q(t, o)
	}), {
		revivableContext: o,
		remoteValue: s.then((e) => $(e, o))
	};
};
var qr = (e) => {
	if (!(j(e.transport) && M(e.transport))) return;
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
				a = Kr({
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
			e.connectionContexts.delete(t.uuid), Je(n.connection.revivableContext), e.rejectRemoteValue(/* @__PURE__ */ Error("osra: peer closed the connection"));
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
			r = Kr({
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
};
var Jr = () => new EventTarget();
var Yr = (e) => {
	let t = N(e), n = t ? e.emit : e, r = t ? e.receive : e;
	return {
		isJson: t && "isJson" in e && e.isJson !== void 0 ? e.isJson : n !== void 0 && A(n) || r !== void 0 && A(r),
		...n === void 0 ? {} : { emit: n },
		...r === void 0 ? {} : { receive: r }
	};
};
var Xr = (e) => e ? e(kr) : kr;
var Zr = 32;
var Qr = () => {
	let e = [], t = /* @__PURE__ */ new Set(), n = !1, r = () => ({
		value: void 0,
		done: !0
	});
	return {
		push: (r) => {
			if (!n) {
				if (t.size === 0) {
					e.push(r), e.length > Zr && e.shift();
					return;
				}
				for (let e of t) {
					let t = e.wake;
					if (t) {
						e.wake = void 0, t({
							value: r,
							done: !1
						});
						continue;
					}
					e.buffered.push(r);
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
};
var $r = (e, t, n) => {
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
};
var ei = Symbol.for("osra.context");
var ni = (e) => typeof e == "object" && !!e && ei in e;
var ii = [Wr];
var ai = (e, { transport: t, name: i, remoteName: a, key: o = r, origin: s = "*", unregisterSignal: c, revivableModules: u, uuid: d, remoteUuid: p, connection: m = ({ value: e }) => e }) => {
	let h = m, g = Yr(t);
	if (!(j(g) && M(g))) {
		let e = Qr();
		e.close();
		let t = Promise.reject(/* @__PURE__ */ Error("osra: transport must be able to both emit and receive to establish a connection; pass a bidirectional platform transport or a custom { emit, receive } pair"));
		return t.catch(() => {}), $r(t, e, h);
	}
	let ee = Xr(u), _ = /* @__PURE__ */ new Map(), v = /* @__PURE__ */ new Set(), y = Qr(), { promise: b, resolve: x, reject: S } = Promise.withResolvers();
	b.catch(() => {});
	let C = d ?? globalThis.crypto.randomUUID(), w = (e, t = s) => {
		let r = {
			[n]: o,
			name: i,
			uuid: C,
			...e
		}, a = V(r);
		f(g, r, t, a), K(a);
	}, te = (e, t) => {
		c?.aborted || w(e, t);
	}, T = Jr(), ne = {
		transport: g,
		valueFor: (t) => ni(e) ? e[ei](t) : e,
		revivableModules: ee,
		connectionContexts: _,
		getUuid: () => C,
		presetRemoteUuid: p,
		sendMessage: te,
		protocolEventTarget: T,
		rejectRemoteValue: S,
		abortConnection: (e) => {
			let t = _.get(e);
			if (!t) {
				v.add(e);
				return;
			}
			_.delete(e), w({
				type: "close",
				remoteUuid: e
			}), Je(t.connection.revivableContext), S(/* @__PURE__ */ Error("osra: connection aborted"));
		},
		claimPendingAbort: (e) => v.delete(e),
		addConnection: (e, t) => {
			let n = {
				value: t,
				context: e
			};
			x(n), y.push(n);
		},
		createConnectionEventTarget: Jr,
		unregisterSignal: c
	};
	if (l({
		listener: (e, t) => {
			e.uuid !== C && T.dispatchEvent(new CustomEvent("message", { detail: {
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
	}), c?.aborted) return S(c.reason), y.close(), $r(b, y, h);
	c?.addEventListener("abort", () => {
		for (let [e, t] of _) w({
			type: "close",
			remoteUuid: e
		}), Je(t.connection.revivableContext);
		_.clear(), y.close(), S(c.reason);
	}, { once: !0 });
	for (let e of ii) e.init(ne);
	return $r(b, y, h);
};
var oi = (e, t) => ai(e, t);
// src/utils.ts
function debounceImmediateAndLatest(wait, func) {
	let timeoutId = null;
	let lastArgs = null;
	const debouncedFunction = function(...args) {
		const context = this;
		if (timeoutId === null) func.apply(context, args);
		else lastArgs = args;
		clearTimeout(timeoutId);
		timeoutId = setTimeout(() => {
			if (lastArgs) {
				func.apply(context, lastArgs);
				lastArgs = null;
			}
			timeoutId = null;
		}, wait);
	};
	return debouncedFunction;
}
var queuedThrottleWithLastCall = (time, func) => {
	let runningFunction;
	let lastCall;
	let lastCallArguments;
	const checkForLastCall = (timeStart, resolve, reject) => (result) => {
		const currentTime = performance.now();
		setTimeout(() => {
			if (!lastCallArguments) {
				runningFunction = void 0;
				lastCall = void 0;
				return;
			}
			const funcResult = (async () => func(...lastCallArguments))();
			lastCallArguments = void 0;
			funcResult.then(resolve).catch((err) => {
				console.error(err);
				reject(err);
			});
			let _resolve;
			let _reject;
			lastCall = new Promise((resolve, reject) => {
				_resolve = resolve;
				_reject = reject;
			});
			runningFunction = funcResult.then(checkForLastCall(currentTime, _resolve, _reject)).catch((err) => {
				console.error(err);
				return checkForLastCall(timeStart, _resolve, _reject)(err);
			});
		}, time - (currentTime - timeStart));
		return result;
	};
	return (...args) => {
		lastCallArguments = args;
		if (!runningFunction) {
			const timeStart = performance.now();
			const funcResult = (async () => func(...args))();
			lastCallArguments = void 0;
			let _resolve;
			let _reject;
			lastCall = new Promise((resolve, reject) => {
				_resolve = resolve;
				_reject = reject;
			});
			runningFunction = funcResult.then(checkForLastCall(timeStart, _resolve, _reject)).catch((err) => {
				console.error(err);
				return checkForLastCall(timeStart, _resolve, _reject)(err);
			});
			return funcResult;
		} else return lastCall;
	};
};
// src/index.ts
/**
* The codecs a browser might take in an mp4, and the string to ask about each one by.
*
* `MediaSource.isTypeSupported` is the oracle, and `canPlayType` is NOT a substitute: Chrome answers
* "probably" for mp3 in mp4 and then refuses the same type in MediaSource, so trusting the element would
* pass through audio that never decodes.
*/
var AUDIO_PROBES = [
	["aac", "audio/mp4; codecs=\"mp4a.40.2\""],
	["opus", "audio/mp4; codecs=\"opus\""],
	["flac", "audio/mp4; codecs=\"flac\""],
	["ac3", "audio/mp4; codecs=\"ac-3\""],
	["eac3", "audio/mp4; codecs=\"ec-3\""]
];
/** what every build passed through before the browser was asked, and the answer when it cannot be */
var DEFAULT_AUDIO_CODECS = [
	"aac",
	"opus",
	"flac"
];
/**
* Which audio codecs this browser will accept in an mp4, asked rather than assumed.
*
* Transcoding costs the majority of a seek on the files that need it, and it exists only because a
* browser will not take the codec. That answer is not fixed: the same Chrome takes ec-3 on Windows and
* refuses it on Linux, so a hardcoded list transcodes for everyone to satisfy the strictest browser.
*
* Narrows rather than widens on any doubt. A browser handed a codec it cannot decode fails as silent
* audio, not as an error, which is far worse than a transcode that was not needed.
*/
var supportedAudioCodecs = () => {
	const supported = AUDIO_PROBES.filter(([, type]) => {
		try {
			return MediaSource.isTypeSupported(type);
		} catch {
			return false;
		}
	}).map(([name]) => name);
	return supported.includes("aac") ? supported : [...DEFAULT_AUDIO_CODECS];
};
var abortSignalToPromise = (abortSignal) => new Promise((resolve, reject) => {
	if (abortSignal.aborted) return reject();
	abortSignal.addEventListener("abort", () => {
		reject();
	});
});
/**
* The worker, the wasm instance and the serialized task queue that both public entry points share.
*
* Split out because a thumbnailer and a remuxer need identical plumbing and nothing else in common: only
* which wasm entry point they open the file with, and which calls they then expose.
*/
var makeSession = async ({ publicPath, workerUrl, workerOptions, read, length, bufferSize, audioStreamIndex, audioCodecs, transferReads = true }) => {
	const worker = new Worker(workerUrl, workerOptions);
	const { makeRemuxer } = await oi({}, { transport: worker });
	const remuxer = await makeRemuxer({
		publicPath,
		length,
		bufferSize,
		audioStreamIndex,
		audioCodecs: audioCodecs ?? supportedAudioCodecs()
	});
	const queue = new PQueue({ concurrency: 1 });
	/**
	* The one way transferring can go wrong, said out loud instead of left to be debugged.
	*
	* A consumer that answers out of its own cache hands back a buffer we detached on an earlier read, and
	* a detached buffer reports zero bytes. ffmpeg reads zero bytes as EOF, so the file silently truncates
	* at whatever offset that happened rather than failing anywhere near the cause. Zero bytes at or past
	* the end of the file is ordinary EOF and says nothing, so only a short read BEFORE the end is a tell.
	*/
	let warnedDetached = false;
	const warnIfDetached = (buffer, offset) => {
		if (warnedDetached || !transferReads || buffer.byteLength > 0 || offset >= length) return;
		warnedDetached = true;
		console.warn(`libav-wasm: read(${offset}) returned 0 bytes, ${length - offset} bytes before the end of the file. Reads are transferred, so the buffer read() returns is detached in the caller and handing back bytes you keep returns that same detached buffer. Return a copy, or pass transferReads: false.`);
	};
	const wasmRead = (abortController) => (offset, size) => {
		if (abortController.signal.aborted) return Promise.resolve({
			resolved: (/* @__PURE__ */ new Uint8Array(0)).buffer,
			rejected: true
		});
		return Promise.race([read(Number(offset), Number(size)).then((buffer) => {
			warnIfDetached(buffer, Number(offset));
			const owned = new Uint8Array(buffer).buffer;
			return {
				resolved: transferReads ? et(owned) : owned,
				rejected: false
			};
		}, () => ({
			resolved: (/* @__PURE__ */ new Uint8Array(0)).buffer,
			rejected: true
		})), abortSignalToPromise(abortController.signal).then(() => ({
			resolved: (/* @__PURE__ */ new Uint8Array(0)).buffer,
			rejected: true
		}), () => ({
			resolved: (/* @__PURE__ */ new Uint8Array(0)).buffer,
			rejected: true
		}))]);
	};
	let abortControllers = [];
	const addTask = (func) => {
		const currentAbortControllers = [...abortControllers];
		abortControllers = [];
		queue.clear();
		currentAbortControllers.forEach((abortController) => abortController.abort());
		const abortController = new AbortController();
		abortControllers = [...abortControllers, abortController];
		return Promise.race([queue.add(async () => func(abortController), { signal: abortController.signal }), abortSignalToPromise(abortController.signal).then(() => Promise.reject(/* @__PURE__ */ new Error("Cancelled")), () => Promise.reject(/* @__PURE__ */ new Error("Cancelled")))]);
	};
	const destroy = async () => {
		const currentAbortControllers = [...abortControllers];
		abortControllers = [];
		queue.clear();
		currentAbortControllers.forEach((abortController) => abortController.abort());
		await remuxer.destroy();
		worker.terminate();
	};
	return {
		worker,
		remuxer,
		wasmRead,
		addTask,
		destroy
	};
};
var makeRemuxer = async (options) => {
	const { worker, remuxer, wasmRead, addTask, destroy } = await makeSession({
		...options,
		bufferSize: options.bufferSize ?? 25e5
	});
	return {
		worker,
		init: () => addTask((abortController) => remuxer.init(wasmRead(abortController))),
		destroy,
		seek: (timestamp) => addTask((abortController) => remuxer.seek(wasmRead(abortController), timestamp)),
		read: () => addTask((abortController) => remuxer.read(wasmRead(abortController))),
		readKeyframe: (timestamp) => addTask((abortController) => remuxer.readKeyframe(wasmRead(abortController), timestamp)),
		/** Takes effect on the next seek */
		setAudioStreamIndex: (index) => remuxer.setAudioStreamIndex(index)
	};
};
/**
* Open a file for thumbnails only. No output muxer, no encoder, no stream map, no header.
*
* `readKeyframe` seeks BACKWARD on the input, which an output muxer cannot follow, so a remuxer that also
* served thumbnails could only be kept correct by never doing both on one instance. There is no muxer here
* to damage. It also opens files whose audio the muxer refuses outright, which a remuxer cannot.
*/
var makeThumbnailer = async (options) => {
	const { worker, remuxer, wasmRead, addTask, destroy } = await makeSession({
		...options,
		bufferSize: options.bufferSize ?? 1e6
	});
	return {
		worker,
		init: () => addTask((abortController) => remuxer.initThumbnail(wasmRead(abortController))),
		readKeyframe: (timestamp) => addTask((abortController) => remuxer.readKeyframe(wasmRead(abortController), timestamp)),
		destroy
	};
};
export { debounceImmediateAndLatest, makeRemuxer, makeThumbnailer, queuedThrottleWithLastCall, supportedAudioCodecs };
