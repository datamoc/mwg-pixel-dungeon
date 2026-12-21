var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/mwg/dist/core/Random.js
function int(min, max, source) {
  const draw = source ?? current();
  if (max === void 0)
    return draw.int(min);
  return min + draw.int(max - min);
}
function range(min, max, source) {
  return min + (source ?? current()).int(max - min + 1);
}
function chance(probability, source) {
  return (source ?? current()).float() < probability;
}
function element(items, source) {
  return items.length > 0 ? items[(source ?? current()).int(items.length)] : null;
}
function weighted(weights, source) {
  let total = 0;
  for (const w of weights)
    total += w;
  if (total <= 0)
    return null;
  let value = (source ?? current()).float() * total;
  for (let i = 0; i < weights.length; i++) {
    value -= weights[i];
    if (value < 0)
      return i;
  }
  return weights.length - 1;
}
function shuffle(items, source) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = (source ?? current()).int(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
var Generator, stack, current;
var init_Random = __esm({
  "node_modules/mwg/dist/core/Random.js"() {
    Generator = class {
      constructor(seed) {
        this.s0 = 0;
        this.s1 = 0;
        this.s2 = 0;
        this.s3 = 0;
        this.seed = seed === void 0 ? Math.random() * 4294967296 >>> 0 : seed >>> 0;
        let a = this.seed;
        const next = () => {
          a = a + 2654435769 >>> 0;
          let t = a;
          t = Math.imul(t ^ t >>> 16, 569420461);
          t = Math.imul(t ^ t >>> 15, 1935289751);
          return (t ^ t >>> 15) >>> 0;
        };
        this.s0 = next();
        this.s1 = next();
        this.s2 = next();
        this.s3 = next();
        if ((this.s0 | this.s1 | this.s2 | this.s3) === 0)
          this.s0 = 1;
      }
      /** the raw generator: a uniformly distributed unsigned 32-bit integer */
      nextUint32() {
        const result = Math.imul(this.rotl(Math.imul(this.s1, 5), 7), 9) >>> 0 >>> 0;
        const t = this.s1 << 9 >>> 0;
        this.s2 ^= this.s0;
        this.s3 ^= this.s1;
        this.s1 ^= this.s2;
        this.s0 ^= this.s3;
        this.s2 ^= t;
        this.s3 = this.rotl(this.s3, 11);
        return result;
      }
      /** a float in [0, 1), with 32 bits of resolution */
      float() {
        return this.nextUint32() / 4294967296;
      }
      /**
       * An integer in [0, bound), without modulo bias.
       *
       * The naive `nextUint32() % bound` favours the low values whenever bound does not
       * divide 2^32; this rejects the unfair tail of the range instead.
       */
      int(bound) {
        if (bound <= 0)
          return 0;
        const limit = 4294967296 - 4294967296 % bound;
        let value = this.nextUint32();
        while (value >= limit) {
          value = this.nextUint32();
        }
        return value % bound;
      }
      /** captures the generator state, so a save file can resume the same stream */
      getState() {
        return [this.s0, this.s1, this.s2, this.s3];
      }
      setState(state) {
        [this.s0, this.s1, this.s2, this.s3] = state;
      }
      rotl(x, k) {
        return (x << k | x >>> 32 - k) >>> 0;
      }
    };
    stack = [new Generator()];
    current = () => stack[stack.length - 1];
  }
});

// node_modules/rot-js/dist/rot.js
var require_rot = __commonJS({
  "node_modules/rot-js/dist/rot.js"(exports, module) {
    function _assertThisInitialized(self2) {
      if (self2 === void 0) {
        throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      }
      return self2;
    }
    function _createForOfIteratorHelperLoose(o, allowArrayLike) {
      var it = typeof Symbol !== "undefined" && o[Symbol.iterator] || o["@@iterator"];
      if (it) return (it = it.call(o)).next.bind(it);
      if (Array.isArray(o) || (it = _unsupportedIterableToArray(o)) || allowArrayLike && o && typeof o.length === "number") {
        if (it) o = it;
        var i = 0;
        return function() {
          if (i >= o.length) return { done: true };
          return { done: false, value: o[i++] };
        };
      }
      throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
    }
    function _unsupportedIterableToArray(o, minLen) {
      if (!o) return;
      if (typeof o === "string") return _arrayLikeToArray(o, minLen);
      var n = Object.prototype.toString.call(o).slice(8, -1);
      if (n === "Object" && o.constructor) n = o.constructor.name;
      if (n === "Map" || n === "Set") return Array.from(o);
      if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _arrayLikeToArray(o, minLen);
    }
    function _arrayLikeToArray(arr, len) {
      if (len == null || len > arr.length) len = arr.length;
      for (var i = 0, arr2 = new Array(len); i < len; i++) arr2[i] = arr[i];
      return arr2;
    }
    function _inheritsLoose(subClass, superClass) {
      subClass.prototype = Object.create(superClass.prototype);
      subClass.prototype.constructor = subClass;
      _setPrototypeOf(subClass, superClass);
    }
    function _setPrototypeOf(o, p) {
      _setPrototypeOf = Object.setPrototypeOf ? Object.setPrototypeOf.bind() : function _setPrototypeOf2(o2, p2) {
        o2.__proto__ = p2;
        return o2;
      };
      return _setPrototypeOf(o, p);
    }
    (function(global, factory) {
      typeof exports === "object" && typeof module !== "undefined" ? factory(exports) : typeof define === "function" && define.amd ? define(["exports"], factory) : (global = typeof globalThis !== "undefined" ? globalThis : global || self, factory(global.ROT = {}));
    })(exports, function(exports2) {
      "use strict";
      var FRAC = 23283064365386963e-26;
      var RNG = /* @__PURE__ */ (function() {
        function RNG2() {
          this._seed = 0;
          this._s0 = 0;
          this._s1 = 0;
          this._s2 = 0;
          this._c = 0;
        }
        var _proto = RNG2.prototype;
        _proto.getSeed = function getSeed() {
          return this._seed;
        };
        _proto.setSeed = function setSeed(seed) {
          seed = seed < 1 ? 1 / seed : seed;
          this._seed = seed;
          this._s0 = (seed >>> 0) * FRAC;
          seed = seed * 69069 + 1 >>> 0;
          this._s1 = seed * FRAC;
          seed = seed * 69069 + 1 >>> 0;
          this._s2 = seed * FRAC;
          this._c = 1;
          return this;
        };
        _proto.getUniform = function getUniform() {
          var t = 2091639 * this._s0 + this._c * FRAC;
          this._s0 = this._s1;
          this._s1 = this._s2;
          this._c = t | 0;
          this._s2 = t - this._c;
          return this._s2;
        };
        _proto.getUniformInt = function getUniformInt(lowerBound, upperBound) {
          var max = Math.max(lowerBound, upperBound);
          var min = Math.min(lowerBound, upperBound);
          return Math.floor(this.getUniform() * (max - min + 1)) + min;
        };
        _proto.getNormal = function getNormal(mean, stddev) {
          if (mean === void 0) {
            mean = 0;
          }
          if (stddev === void 0) {
            stddev = 1;
          }
          var u, v, r;
          do {
            u = 2 * this.getUniform() - 1;
            v = 2 * this.getUniform() - 1;
            r = u * u + v * v;
          } while (r > 1 || r == 0);
          var gauss = u * Math.sqrt(-2 * Math.log(r) / r);
          return mean + gauss * stddev;
        };
        _proto.getPercentage = function getPercentage() {
          return 1 + Math.floor(this.getUniform() * 100);
        };
        _proto.getItem = function getItem(array) {
          if (!array.length) {
            return null;
          }
          return array[Math.floor(this.getUniform() * array.length)];
        };
        _proto.shuffle = function shuffle2(array) {
          var result = [];
          var clone = array.slice();
          while (clone.length) {
            var _index = clone.indexOf(this.getItem(clone));
            result.push(clone.splice(_index, 1)[0]);
          }
          return result;
        };
        _proto.getWeightedValue = function getWeightedValue(data) {
          var total = 0;
          for (var _id in data) {
            total += data[_id];
          }
          var random = this.getUniform() * total;
          var id, part = 0;
          for (id in data) {
            part += data[id];
            if (random < part) {
              return id;
            }
          }
          return id;
        };
        _proto.getState = function getState() {
          return [this._s0, this._s1, this._s2, this._c];
        };
        _proto.setState = function setState(state) {
          this._s0 = state[0];
          this._s1 = state[1];
          this._s2 = state[2];
          this._c = state[3];
          return this;
        };
        _proto.clone = function clone() {
          var clone2 = new RNG2();
          return clone2.setState(this.getState());
        };
        return RNG2;
      })();
      var RNG$1 = new RNG().setSeed(Date.now());
      var Backend = /* @__PURE__ */ (function() {
        function Backend2() {
        }
        var _proto2 = Backend2.prototype;
        _proto2.getContainer = function getContainer() {
          return null;
        };
        _proto2.setOptions = function setOptions(options) {
          this._options = options;
        };
        return Backend2;
      })();
      var Canvas = /* @__PURE__ */ (function(_Backend) {
        _inheritsLoose(Canvas2, _Backend);
        function Canvas2() {
          var _this;
          _this = _Backend.call(this) || this;
          _this._ctx = document.createElement("canvas").getContext("2d");
          return _this;
        }
        var _proto3 = Canvas2.prototype;
        _proto3.schedule = function schedule(cb) {
          requestAnimationFrame(cb);
        };
        _proto3.getContainer = function getContainer() {
          return this._ctx.canvas;
        };
        _proto3.setOptions = function setOptions(opts) {
          _Backend.prototype.setOptions.call(this, opts);
          var style = opts.fontStyle ? opts.fontStyle + " " : "";
          var font = style + " " + opts.fontSize + "px " + opts.fontFamily;
          this._ctx.font = font;
          this._updateSize();
          this._ctx.font = font;
          this._ctx.textAlign = "center";
          this._ctx.textBaseline = "middle";
        };
        _proto3.clear = function clear() {
          var oldComposite = this._ctx.globalCompositeOperation;
          this._ctx.globalCompositeOperation = "copy";
          this._ctx.fillStyle = this._options.bg;
          this._ctx.fillRect(0, 0, this._ctx.canvas.width, this._ctx.canvas.height);
          this._ctx.globalCompositeOperation = oldComposite;
        };
        _proto3.eventToPosition = function eventToPosition(x, y) {
          var canvas = this._ctx.canvas;
          var rect = canvas.getBoundingClientRect();
          x -= rect.left;
          y -= rect.top;
          x *= canvas.width / rect.width;
          y *= canvas.height / rect.height;
          if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) {
            return [-1, -1];
          }
          return this._normalizedEventToPosition(x, y);
        };
        return Canvas2;
      })(Backend);
      function mod(x, n) {
        return (x % n + n) % n;
      }
      function clamp(val, min, max) {
        if (min === void 0) {
          min = 0;
        }
        if (max === void 0) {
          max = 1;
        }
        if (val < min) return min;
        if (val > max) return max;
        return val;
      }
      function capitalize(string) {
        return string.charAt(0).toUpperCase() + string.substring(1);
      }
      function format(template) {
        for (var _len = arguments.length, args = new Array(_len > 1 ? _len - 1 : 0), _key = 1; _key < _len; _key++) {
          args[_key - 1] = arguments[_key];
        }
        var map = format.map;
        var replacer = function replacer2(match, group1, group2, index2) {
          if (template.charAt(index2 - 1) == "%") {
            return match.substring(1);
          }
          if (!args.length) {
            return match;
          }
          var obj = args[0];
          var group = group1 || group2;
          var parts = group.split(",");
          var name = parts.shift() || "";
          var method = map[name.toLowerCase()];
          if (!method) {
            return match;
          }
          obj = args.shift();
          var replaced = obj[method].apply(obj, parts);
          var first = name.charAt(0);
          if (first != first.toLowerCase()) {
            replaced = capitalize(replaced);
          }
          return replaced;
        };
        return template.replace(/%(?:([a-z]+)|(?:{([^}]+)}))/gi, replacer);
      }
      format.map = {
        "s": "toString"
      };
      var util = /* @__PURE__ */ Object.freeze({
        __proto__: null,
        mod,
        clamp,
        capitalize,
        format
      });
      var Hex = /* @__PURE__ */ (function(_Canvas) {
        _inheritsLoose(Hex2, _Canvas);
        function Hex2() {
          var _this2;
          _this2 = _Canvas.call(this) || this;
          _this2._spacingX = 0;
          _this2._spacingY = 0;
          _this2._hexSize = 0;
          return _this2;
        }
        var _proto4 = Hex2.prototype;
        _proto4.draw = function draw(data, clearBefore) {
          var x = data[0], y = data[1], ch = data[2], fg = data[3], bg = data[4];
          var px = [(x + 1) * this._spacingX, y * this._spacingY + this._hexSize];
          if (this._options.transpose) {
            px.reverse();
          }
          if (clearBefore) {
            this._ctx.fillStyle = bg;
            this._fill(px[0], px[1]);
          }
          if (!ch) {
            return;
          }
          this._ctx.fillStyle = fg;
          var chars = [].concat(ch);
          for (var i = 0; i < chars.length; i++) {
            this._ctx.fillText(chars[i], px[0], Math.ceil(px[1]));
          }
        };
        _proto4.computeSize = function computeSize(availWidth, availHeight) {
          if (this._options.transpose) {
            availWidth += availHeight;
            availHeight = availWidth - availHeight;
            availWidth -= availHeight;
          }
          var width = Math.floor(availWidth / this._spacingX) - 1;
          var height = Math.floor((availHeight - 2 * this._hexSize) / this._spacingY + 1);
          return [width, height];
        };
        _proto4.computeFontSize = function computeFontSize(availWidth, availHeight) {
          if (this._options.transpose) {
            availWidth += availHeight;
            availHeight = availWidth - availHeight;
            availWidth -= availHeight;
          }
          var hexSizeWidth = 2 * availWidth / ((this._options.width + 1) * Math.sqrt(3)) - 1;
          var hexSizeHeight = availHeight / (2 + 1.5 * (this._options.height - 1));
          var hexSize = Math.min(hexSizeWidth, hexSizeHeight);
          var oldFont = this._ctx.font;
          this._ctx.font = "100px " + this._options.fontFamily;
          var width = Math.ceil(this._ctx.measureText("W").width);
          this._ctx.font = oldFont;
          var ratio = width / 100;
          hexSize = Math.floor(hexSize) + 1;
          var fontSize = 2 * hexSize / (this._options.spacing * (1 + ratio / Math.sqrt(3)));
          return Math.ceil(fontSize) - 1;
        };
        _proto4._normalizedEventToPosition = function _normalizedEventToPosition(x, y) {
          var nodeSize;
          if (this._options.transpose) {
            x += y;
            y = x - y;
            x -= y;
            nodeSize = this._ctx.canvas.width;
          } else {
            nodeSize = this._ctx.canvas.height;
          }
          var size = nodeSize / this._options.height;
          y = Math.floor(y / size);
          if (mod(y, 2)) {
            x -= this._spacingX;
            x = 1 + 2 * Math.floor(x / (2 * this._spacingX));
          } else {
            x = 2 * Math.floor(x / (2 * this._spacingX));
          }
          return [x, y];
        };
        _proto4._fill = function _fill(cx, cy) {
          var a = this._hexSize;
          var b = this._options.border;
          var ctx = this._ctx;
          ctx.beginPath();
          if (this._options.transpose) {
            ctx.moveTo(cx - a + b, cy);
            ctx.lineTo(cx - a / 2 + b, cy + this._spacingX - b);
            ctx.lineTo(cx + a / 2 - b, cy + this._spacingX - b);
            ctx.lineTo(cx + a - b, cy);
            ctx.lineTo(cx + a / 2 - b, cy - this._spacingX + b);
            ctx.lineTo(cx - a / 2 + b, cy - this._spacingX + b);
            ctx.lineTo(cx - a + b, cy);
          } else {
            ctx.moveTo(cx, cy - a + b);
            ctx.lineTo(cx + this._spacingX - b, cy - a / 2 + b);
            ctx.lineTo(cx + this._spacingX - b, cy + a / 2 - b);
            ctx.lineTo(cx, cy + a - b);
            ctx.lineTo(cx - this._spacingX + b, cy + a / 2 - b);
            ctx.lineTo(cx - this._spacingX + b, cy - a / 2 + b);
            ctx.lineTo(cx, cy - a + b);
          }
          ctx.fill();
        };
        _proto4._updateSize = function _updateSize() {
          var opts = this._options;
          var charWidth = Math.ceil(this._ctx.measureText("W").width);
          this._hexSize = Math.floor(opts.spacing * (opts.fontSize + charWidth / Math.sqrt(3)) / 2);
          this._spacingX = this._hexSize * Math.sqrt(3) / 2;
          this._spacingY = this._hexSize * 1.5;
          var xprop;
          var yprop;
          if (opts.transpose) {
            xprop = "height";
            yprop = "width";
          } else {
            xprop = "width";
            yprop = "height";
          }
          this._ctx.canvas[xprop] = Math.ceil((opts.width + 1) * this._spacingX);
          this._ctx.canvas[yprop] = Math.ceil((opts.height - 1) * this._spacingY + 2 * this._hexSize);
        };
        return Hex2;
      })(Canvas);
      var Rect = /* @__PURE__ */ (function(_Canvas2) {
        _inheritsLoose(Rect2, _Canvas2);
        function Rect2() {
          var _this3;
          _this3 = _Canvas2.call(this) || this;
          _this3._spacingX = 0;
          _this3._spacingY = 0;
          _this3._canvasCache = {};
          return _this3;
        }
        var _proto5 = Rect2.prototype;
        _proto5.setOptions = function setOptions(options) {
          _Canvas2.prototype.setOptions.call(this, options);
          this._canvasCache = {};
        };
        _proto5.draw = function draw(data, clearBefore) {
          if (Rect2.cache) {
            this._drawWithCache(data);
          } else {
            this._drawNoCache(data, clearBefore);
          }
        };
        _proto5._drawWithCache = function _drawWithCache(data) {
          var x = data[0], y = data[1], ch = data[2], fg = data[3], bg = data[4];
          var hash = "" + ch + fg + bg;
          var canvas;
          if (hash in this._canvasCache) {
            canvas = this._canvasCache[hash];
          } else {
            var b = this._options.border;
            canvas = document.createElement("canvas");
            var ctx = canvas.getContext("2d");
            canvas.width = this._spacingX;
            canvas.height = this._spacingY;
            ctx.fillStyle = bg;
            ctx.fillRect(b, b, canvas.width - b, canvas.height - b);
            if (ch) {
              ctx.fillStyle = fg;
              ctx.font = this._ctx.font;
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              var chars = [].concat(ch);
              for (var i = 0; i < chars.length; i++) {
                ctx.fillText(chars[i], this._spacingX / 2, Math.ceil(this._spacingY / 2));
              }
            }
            this._canvasCache[hash] = canvas;
          }
          this._ctx.drawImage(canvas, x * this._spacingX, y * this._spacingY);
        };
        _proto5._drawNoCache = function _drawNoCache(data, clearBefore) {
          var x = data[0], y = data[1], ch = data[2], fg = data[3], bg = data[4];
          if (clearBefore) {
            var b = this._options.border;
            this._ctx.fillStyle = bg;
            this._ctx.fillRect(x * this._spacingX + b, y * this._spacingY + b, this._spacingX - b, this._spacingY - b);
          }
          if (!ch) {
            return;
          }
          this._ctx.fillStyle = fg;
          var chars = [].concat(ch);
          for (var i = 0; i < chars.length; i++) {
            this._ctx.fillText(chars[i], (x + 0.5) * this._spacingX, Math.ceil((y + 0.5) * this._spacingY));
          }
        };
        _proto5.computeSize = function computeSize(availWidth, availHeight) {
          var width = Math.floor(availWidth / this._spacingX);
          var height = Math.floor(availHeight / this._spacingY);
          return [width, height];
        };
        _proto5.computeFontSize = function computeFontSize(availWidth, availHeight) {
          var boxWidth = Math.floor(availWidth / this._options.width);
          var boxHeight = Math.floor(availHeight / this._options.height);
          var oldFont = this._ctx.font;
          this._ctx.font = "100px " + this._options.fontFamily;
          var width = Math.ceil(this._ctx.measureText("W").width);
          this._ctx.font = oldFont;
          var ratio = width / 100;
          var widthFraction = ratio * boxHeight / boxWidth;
          if (widthFraction > 1) {
            boxHeight = Math.floor(boxHeight / widthFraction);
          }
          return Math.floor(boxHeight / this._options.spacing);
        };
        _proto5._normalizedEventToPosition = function _normalizedEventToPosition(x, y) {
          return [Math.floor(x / this._spacingX), Math.floor(y / this._spacingY)];
        };
        _proto5._updateSize = function _updateSize() {
          var opts = this._options;
          var charWidth = Math.ceil(this._ctx.measureText("W").width);
          this._spacingX = Math.ceil(opts.spacing * charWidth);
          this._spacingY = Math.ceil(opts.spacing * opts.fontSize);
          if (opts.forceSquareRatio) {
            this._spacingX = this._spacingY = Math.max(this._spacingX, this._spacingY);
          }
          this._ctx.canvas.width = opts.width * this._spacingX;
          this._ctx.canvas.height = opts.height * this._spacingY;
        };
        return Rect2;
      })(Canvas);
      Rect.cache = false;
      var Tile = /* @__PURE__ */ (function(_Canvas3) {
        _inheritsLoose(Tile2, _Canvas3);
        function Tile2() {
          var _this4;
          _this4 = _Canvas3.call(this) || this;
          _this4._colorCanvas = document.createElement("canvas");
          return _this4;
        }
        var _proto6 = Tile2.prototype;
        _proto6.draw = function draw(data, clearBefore) {
          var x = data[0], y = data[1], ch = data[2], fg = data[3], bg = data[4];
          var tileWidth = this._options.tileWidth;
          var tileHeight = this._options.tileHeight;
          if (clearBefore) {
            if (this._options.tileColorize) {
              this._ctx.clearRect(x * tileWidth, y * tileHeight, tileWidth, tileHeight);
            } else {
              this._ctx.fillStyle = bg;
              this._ctx.fillRect(x * tileWidth, y * tileHeight, tileWidth, tileHeight);
            }
          }
          if (!ch) {
            return;
          }
          var chars = [].concat(ch);
          var fgs = [].concat(fg);
          var bgs = [].concat(bg);
          for (var i = 0; i < chars.length; i++) {
            var tile = this._options.tileMap[chars[i]];
            if (!tile) {
              throw new Error('Char "' + chars[i] + '" not found in tileMap');
            }
            if (this._options.tileColorize) {
              var canvas = this._colorCanvas;
              var context = canvas.getContext("2d");
              context.globalCompositeOperation = "source-over";
              context.clearRect(0, 0, tileWidth, tileHeight);
              var _fg = fgs[i];
              var _bg = bgs[i];
              context.drawImage(this._options.tileSet, tile[0], tile[1], tileWidth, tileHeight, 0, 0, tileWidth, tileHeight);
              if (_fg != "transparent") {
                context.fillStyle = _fg;
                context.globalCompositeOperation = "source-atop";
                context.fillRect(0, 0, tileWidth, tileHeight);
              }
              if (_bg != "transparent") {
                context.fillStyle = _bg;
                context.globalCompositeOperation = "destination-over";
                context.fillRect(0, 0, tileWidth, tileHeight);
              }
              this._ctx.drawImage(canvas, x * tileWidth, y * tileHeight, tileWidth, tileHeight);
            } else {
              this._ctx.drawImage(this._options.tileSet, tile[0], tile[1], tileWidth, tileHeight, x * tileWidth, y * tileHeight, tileWidth, tileHeight);
            }
          }
        };
        _proto6.computeSize = function computeSize(availWidth, availHeight) {
          var width = Math.floor(availWidth / this._options.tileWidth);
          var height = Math.floor(availHeight / this._options.tileHeight);
          return [width, height];
        };
        _proto6.computeFontSize = function computeFontSize() {
          throw new Error("Tile backend does not understand font size");
        };
        _proto6._normalizedEventToPosition = function _normalizedEventToPosition(x, y) {
          return [Math.floor(x / this._options.tileWidth), Math.floor(y / this._options.tileHeight)];
        };
        _proto6._updateSize = function _updateSize() {
          var opts = this._options;
          this._ctx.canvas.width = opts.width * opts.tileWidth;
          this._ctx.canvas.height = opts.height * opts.tileHeight;
          this._colorCanvas.width = opts.tileWidth;
          this._colorCanvas.height = opts.tileHeight;
        };
        return Tile2;
      })(Canvas);
      function fromString(str) {
        var cached, r;
        if (str in CACHE) {
          cached = CACHE[str];
        } else {
          if (str.charAt(0) == "#") {
            var matched = str.match(/[0-9a-f]/gi) || [];
            var values = matched.map(function(x) {
              return parseInt(x, 16);
            });
            if (values.length == 3) {
              cached = values.map(function(x) {
                return x * 17;
              });
            } else {
              for (var i = 0; i < 3; i++) {
                values[i + 1] += 16 * values[i];
                values.splice(i, 1);
              }
              cached = values;
            }
          } else if (r = str.match(/rgb\(([0-9, ]+)\)/i)) {
            cached = r[1].split(/\s*,\s*/).map(function(x) {
              return parseInt(x);
            });
          } else {
            cached = [0, 0, 0];
          }
          CACHE[str] = cached;
        }
        return cached.slice();
      }
      function add(color1) {
        var result = color1.slice();
        for (var _len2 = arguments.length, colors = new Array(_len2 > 1 ? _len2 - 1 : 0), _key2 = 1; _key2 < _len2; _key2++) {
          colors[_key2 - 1] = arguments[_key2];
        }
        for (var i = 0; i < 3; i++) {
          for (var j = 0; j < colors.length; j++) {
            result[i] += colors[j][i];
          }
        }
        return result;
      }
      function add_(color1) {
        for (var _len3 = arguments.length, colors = new Array(_len3 > 1 ? _len3 - 1 : 0), _key3 = 1; _key3 < _len3; _key3++) {
          colors[_key3 - 1] = arguments[_key3];
        }
        for (var i = 0; i < 3; i++) {
          for (var j = 0; j < colors.length; j++) {
            color1[i] += colors[j][i];
          }
        }
        return color1;
      }
      function multiply(color1) {
        var result = color1.slice();
        for (var _len4 = arguments.length, colors = new Array(_len4 > 1 ? _len4 - 1 : 0), _key4 = 1; _key4 < _len4; _key4++) {
          colors[_key4 - 1] = arguments[_key4];
        }
        for (var i = 0; i < 3; i++) {
          for (var j = 0; j < colors.length; j++) {
            result[i] *= colors[j][i] / 255;
          }
          result[i] = Math.round(result[i]);
        }
        return result;
      }
      function multiply_(color1) {
        for (var _len5 = arguments.length, colors = new Array(_len5 > 1 ? _len5 - 1 : 0), _key5 = 1; _key5 < _len5; _key5++) {
          colors[_key5 - 1] = arguments[_key5];
        }
        for (var i = 0; i < 3; i++) {
          for (var j = 0; j < colors.length; j++) {
            color1[i] *= colors[j][i] / 255;
          }
          color1[i] = Math.round(color1[i]);
        }
        return color1;
      }
      function interpolate(color1, color2, factor) {
        if (factor === void 0) {
          factor = 0.5;
        }
        var result = color1.slice();
        for (var i = 0; i < 3; i++) {
          result[i] = Math.round(result[i] + factor * (color2[i] - color1[i]));
        }
        return result;
      }
      var lerp = interpolate;
      function interpolateHSL(color1, color2, factor) {
        if (factor === void 0) {
          factor = 0.5;
        }
        var hsl1 = rgb2hsl(color1);
        var hsl2 = rgb2hsl(color2);
        for (var i = 0; i < 3; i++) {
          hsl1[i] += factor * (hsl2[i] - hsl1[i]);
        }
        return hsl2rgb(hsl1);
      }
      var lerpHSL = interpolateHSL;
      function randomize(color2, diff) {
        if (!(diff instanceof Array)) {
          diff = Math.round(RNG$1.getNormal(0, diff));
        }
        var result = color2.slice();
        for (var i = 0; i < 3; i++) {
          result[i] += diff instanceof Array ? Math.round(RNG$1.getNormal(0, diff[i])) : diff;
        }
        return result;
      }
      function rgb2hsl(color2) {
        var r = color2[0] / 255;
        var g = color2[1] / 255;
        var b = color2[2] / 255;
        var max = Math.max(r, g, b), min = Math.min(r, g, b);
        var h = 0, s, l = (max + min) / 2;
        if (max == min) {
          s = 0;
        } else {
          var d = max - min;
          s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
          switch (max) {
            case r:
              h = (g - b) / d + (g < b ? 6 : 0);
              break;
            case g:
              h = (b - r) / d + 2;
              break;
            case b:
              h = (r - g) / d + 4;
              break;
          }
          h /= 6;
        }
        return [h, s, l];
      }
      function hue2rgb(p, q, t) {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      }
      function hsl2rgb(color2) {
        var l = color2[2];
        if (color2[1] == 0) {
          l = Math.round(l * 255);
          return [l, l, l];
        } else {
          var s = color2[1];
          var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
          var p = 2 * l - q;
          var r = hue2rgb(p, q, color2[0] + 1 / 3);
          var g = hue2rgb(p, q, color2[0]);
          var b = hue2rgb(p, q, color2[0] - 1 / 3);
          return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
        }
      }
      function toRGB(color2) {
        var clamped = color2.map(function(x) {
          return clamp(x, 0, 255);
        });
        return "rgb(" + clamped.join(",") + ")";
      }
      function toHex(color2) {
        var clamped = color2.map(function(x) {
          return clamp(x, 0, 255).toString(16).padStart(2, "0");
        });
        return "#" + clamped.join("");
      }
      var CACHE = {
        "black": [0, 0, 0],
        "navy": [0, 0, 128],
        "darkblue": [0, 0, 139],
        "mediumblue": [0, 0, 205],
        "blue": [0, 0, 255],
        "darkgreen": [0, 100, 0],
        "green": [0, 128, 0],
        "teal": [0, 128, 128],
        "darkcyan": [0, 139, 139],
        "deepskyblue": [0, 191, 255],
        "darkturquoise": [0, 206, 209],
        "mediumspringgreen": [0, 250, 154],
        "lime": [0, 255, 0],
        "springgreen": [0, 255, 127],
        "aqua": [0, 255, 255],
        "cyan": [0, 255, 255],
        "midnightblue": [25, 25, 112],
        "dodgerblue": [30, 144, 255],
        "forestgreen": [34, 139, 34],
        "seagreen": [46, 139, 87],
        "darkslategray": [47, 79, 79],
        "darkslategrey": [47, 79, 79],
        "limegreen": [50, 205, 50],
        "mediumseagreen": [60, 179, 113],
        "turquoise": [64, 224, 208],
        "royalblue": [65, 105, 225],
        "steelblue": [70, 130, 180],
        "darkslateblue": [72, 61, 139],
        "mediumturquoise": [72, 209, 204],
        "indigo": [75, 0, 130],
        "darkolivegreen": [85, 107, 47],
        "cadetblue": [95, 158, 160],
        "cornflowerblue": [100, 149, 237],
        "mediumaquamarine": [102, 205, 170],
        "dimgray": [105, 105, 105],
        "dimgrey": [105, 105, 105],
        "slateblue": [106, 90, 205],
        "olivedrab": [107, 142, 35],
        "slategray": [112, 128, 144],
        "slategrey": [112, 128, 144],
        "lightslategray": [119, 136, 153],
        "lightslategrey": [119, 136, 153],
        "mediumslateblue": [123, 104, 238],
        "lawngreen": [124, 252, 0],
        "chartreuse": [127, 255, 0],
        "aquamarine": [127, 255, 212],
        "maroon": [128, 0, 0],
        "purple": [128, 0, 128],
        "olive": [128, 128, 0],
        "gray": [128, 128, 128],
        "grey": [128, 128, 128],
        "skyblue": [135, 206, 235],
        "lightskyblue": [135, 206, 250],
        "blueviolet": [138, 43, 226],
        "darkred": [139, 0, 0],
        "darkmagenta": [139, 0, 139],
        "saddlebrown": [139, 69, 19],
        "darkseagreen": [143, 188, 143],
        "lightgreen": [144, 238, 144],
        "mediumpurple": [147, 112, 216],
        "darkviolet": [148, 0, 211],
        "palegreen": [152, 251, 152],
        "darkorchid": [153, 50, 204],
        "yellowgreen": [154, 205, 50],
        "sienna": [160, 82, 45],
        "brown": [165, 42, 42],
        "darkgray": [169, 169, 169],
        "darkgrey": [169, 169, 169],
        "lightblue": [173, 216, 230],
        "greenyellow": [173, 255, 47],
        "paleturquoise": [175, 238, 238],
        "lightsteelblue": [176, 196, 222],
        "powderblue": [176, 224, 230],
        "firebrick": [178, 34, 34],
        "darkgoldenrod": [184, 134, 11],
        "mediumorchid": [186, 85, 211],
        "rosybrown": [188, 143, 143],
        "darkkhaki": [189, 183, 107],
        "silver": [192, 192, 192],
        "mediumvioletred": [199, 21, 133],
        "indianred": [205, 92, 92],
        "peru": [205, 133, 63],
        "chocolate": [210, 105, 30],
        "tan": [210, 180, 140],
        "lightgray": [211, 211, 211],
        "lightgrey": [211, 211, 211],
        "palevioletred": [216, 112, 147],
        "thistle": [216, 191, 216],
        "orchid": [218, 112, 214],
        "goldenrod": [218, 165, 32],
        "crimson": [220, 20, 60],
        "gainsboro": [220, 220, 220],
        "plum": [221, 160, 221],
        "burlywood": [222, 184, 135],
        "lightcyan": [224, 255, 255],
        "lavender": [230, 230, 250],
        "darksalmon": [233, 150, 122],
        "violet": [238, 130, 238],
        "palegoldenrod": [238, 232, 170],
        "lightcoral": [240, 128, 128],
        "khaki": [240, 230, 140],
        "aliceblue": [240, 248, 255],
        "honeydew": [240, 255, 240],
        "azure": [240, 255, 255],
        "sandybrown": [244, 164, 96],
        "wheat": [245, 222, 179],
        "beige": [245, 245, 220],
        "whitesmoke": [245, 245, 245],
        "mintcream": [245, 255, 250],
        "ghostwhite": [248, 248, 255],
        "salmon": [250, 128, 114],
        "antiquewhite": [250, 235, 215],
        "linen": [250, 240, 230],
        "lightgoldenrodyellow": [250, 250, 210],
        "oldlace": [253, 245, 230],
        "red": [255, 0, 0],
        "fuchsia": [255, 0, 255],
        "magenta": [255, 0, 255],
        "deeppink": [255, 20, 147],
        "orangered": [255, 69, 0],
        "tomato": [255, 99, 71],
        "hotpink": [255, 105, 180],
        "coral": [255, 127, 80],
        "darkorange": [255, 140, 0],
        "lightsalmon": [255, 160, 122],
        "orange": [255, 165, 0],
        "lightpink": [255, 182, 193],
        "pink": [255, 192, 203],
        "gold": [255, 215, 0],
        "peachpuff": [255, 218, 185],
        "navajowhite": [255, 222, 173],
        "moccasin": [255, 228, 181],
        "bisque": [255, 228, 196],
        "mistyrose": [255, 228, 225],
        "blanchedalmond": [255, 235, 205],
        "papayawhip": [255, 239, 213],
        "lavenderblush": [255, 240, 245],
        "seashell": [255, 245, 238],
        "cornsilk": [255, 248, 220],
        "lemonchiffon": [255, 250, 205],
        "floralwhite": [255, 250, 240],
        "snow": [255, 250, 250],
        "yellow": [255, 255, 0],
        "lightyellow": [255, 255, 224],
        "ivory": [255, 255, 240],
        "white": [255, 255, 255]
      };
      var color = /* @__PURE__ */ Object.freeze({
        __proto__: null,
        fromString,
        add,
        add_,
        multiply,
        multiply_,
        interpolate,
        lerp,
        interpolateHSL,
        lerpHSL,
        randomize,
        rgb2hsl,
        hsl2rgb,
        toRGB,
        toHex
      });
      var TileGL = /* @__PURE__ */ (function(_Backend2) {
        _inheritsLoose(TileGL2, _Backend2);
        function TileGL2() {
          var _this5;
          _this5 = _Backend2.call(this) || this;
          _this5._uniforms = {};
          try {
            _this5._gl = _this5._initWebGL();
          } catch (e) {
            if (typeof e === "string") {
              alert(e);
            } else if (e instanceof Error) {
              alert(e.message);
            }
          }
          return _this5;
        }
        TileGL2.isSupported = function isSupported() {
          return !!document.createElement("canvas").getContext("webgl2", {
            preserveDrawingBuffer: true
          });
        };
        var _proto7 = TileGL2.prototype;
        _proto7.schedule = function schedule(cb) {
          requestAnimationFrame(cb);
        };
        _proto7.getContainer = function getContainer() {
          return this._gl.canvas;
        };
        _proto7.setOptions = function setOptions(opts) {
          var _this6 = this;
          _Backend2.prototype.setOptions.call(this, opts);
          this._updateSize();
          var tileSet = this._options.tileSet;
          if (tileSet && "complete" in tileSet && !tileSet.complete) {
            tileSet.addEventListener("load", function() {
              return _this6._updateTexture(tileSet);
            });
          } else {
            this._updateTexture(tileSet);
          }
        };
        _proto7.draw = function draw(data, clearBefore) {
          var gl = this._gl;
          var opts = this._options;
          var x = data[0], y = data[1], ch = data[2], fg = data[3], bg = data[4];
          var scissorY = gl.canvas.height - (y + 1) * opts.tileHeight;
          gl.scissor(x * opts.tileWidth, scissorY, opts.tileWidth, opts.tileHeight);
          if (clearBefore) {
            if (opts.tileColorize) {
              gl.clearColor(0, 0, 0, 0);
            } else {
              gl.clearColor.apply(gl, parseColor(bg));
            }
            gl.clear(gl.COLOR_BUFFER_BIT);
          }
          if (!ch) {
            return;
          }
          var chars = [].concat(ch);
          var bgs = [].concat(bg);
          var fgs = [].concat(fg);
          gl.uniform2fv(this._uniforms["targetPosRel"], [x, y]);
          for (var i = 0; i < chars.length; i++) {
            var tile = this._options.tileMap[chars[i]];
            if (!tile) {
              throw new Error('Char "' + chars[i] + '" not found in tileMap');
            }
            gl.uniform1f(this._uniforms["colorize"], opts.tileColorize ? 1 : 0);
            gl.uniform2fv(this._uniforms["tilesetPosAbs"], tile);
            if (opts.tileColorize) {
              gl.uniform4fv(this._uniforms["tint"], parseColor(fgs[i]));
              gl.uniform4fv(this._uniforms["bg"], parseColor(bgs[i]));
            }
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }
        };
        _proto7.clear = function clear() {
          var gl = this._gl;
          gl.clearColor.apply(gl, parseColor(this._options.bg));
          gl.scissor(0, 0, gl.canvas.width, gl.canvas.height);
          gl.clear(gl.COLOR_BUFFER_BIT);
        };
        _proto7.computeSize = function computeSize(availWidth, availHeight) {
          var width = Math.floor(availWidth / this._options.tileWidth);
          var height = Math.floor(availHeight / this._options.tileHeight);
          return [width, height];
        };
        _proto7.computeFontSize = function computeFontSize() {
          throw new Error("Tile backend does not understand font size");
        };
        _proto7.eventToPosition = function eventToPosition(x, y) {
          var canvas = this._gl.canvas;
          var rect = canvas.getBoundingClientRect();
          x -= rect.left;
          y -= rect.top;
          x *= canvas.width / rect.width;
          y *= canvas.height / rect.height;
          if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) {
            return [-1, -1];
          }
          return this._normalizedEventToPosition(x, y);
        };
        _proto7._initWebGL = function _initWebGL() {
          var _this7 = this;
          var gl = document.createElement("canvas").getContext("webgl2", {
            preserveDrawingBuffer: true
          });
          window.gl = gl;
          var program = createProgram(gl, VS, FS);
          gl.useProgram(program);
          createQuad(gl);
          UNIFORMS.forEach(function(name) {
            return _this7._uniforms[name] = gl.getUniformLocation(program, name);
          });
          this._program = program;
          gl.enable(gl.BLEND);
          gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.enable(gl.SCISSOR_TEST);
          return gl;
        };
        _proto7._normalizedEventToPosition = function _normalizedEventToPosition(x, y) {
          return [Math.floor(x / this._options.tileWidth), Math.floor(y / this._options.tileHeight)];
        };
        _proto7._updateSize = function _updateSize() {
          var gl = this._gl;
          var opts = this._options;
          var canvasSize = [opts.width * opts.tileWidth, opts.height * opts.tileHeight];
          gl.canvas.width = canvasSize[0];
          gl.canvas.height = canvasSize[1];
          gl.viewport(0, 0, canvasSize[0], canvasSize[1]);
          gl.uniform2fv(this._uniforms["tileSize"], [opts.tileWidth, opts.tileHeight]);
          gl.uniform2fv(this._uniforms["targetSize"], canvasSize);
        };
        _proto7._updateTexture = function _updateTexture(tileSet) {
          createTexture(this._gl, tileSet);
        };
        return TileGL2;
      })(Backend);
      var UNIFORMS = ["targetPosRel", "tilesetPosAbs", "tileSize", "targetSize", "colorize", "bg", "tint"];
      var VS = "\n#version 300 es\n\nin vec2 tilePosRel;\nout vec2 tilesetPosPx;\n\nuniform vec2 tilesetPosAbs;\nuniform vec2 tileSize;\nuniform vec2 targetSize;\nuniform vec2 targetPosRel;\n\nvoid main() {\n	vec2 targetPosPx = (targetPosRel + tilePosRel) * tileSize;\n	vec2 targetPosNdc = ((targetPosPx / targetSize)-0.5)*2.0;\n	targetPosNdc.y *= -1.0;\n\n	gl_Position = vec4(targetPosNdc, 0.0, 1.0);\n	tilesetPosPx = tilesetPosAbs + tilePosRel * tileSize;\n}".trim();
      var FS = "\n#version 300 es\nprecision highp float;\n\nin vec2 tilesetPosPx;\nout vec4 fragColor;\nuniform sampler2D image;\nuniform bool colorize;\nuniform vec4 bg;\nuniform vec4 tint;\n\nvoid main() {\n	fragColor = vec4(0, 0, 0, 1);\n\n	vec4 texel = texelFetch(image, ivec2(tilesetPosPx), 0);\n\n	if (colorize) {\n		texel.rgb = tint.a * tint.rgb + (1.0-tint.a) * texel.rgb;\n		fragColor.rgb = texel.a*texel.rgb + (1.0-texel.a)*bg.rgb;\n		fragColor.a = texel.a + (1.0-texel.a)*bg.a;\n	} else {\n		fragColor = texel;\n	}\n}".trim();
      function createProgram(gl, vss, fss) {
        var vs = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(vs, vss);
        gl.compileShader(vs);
        if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(vs) || "");
        }
        var fs = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(fs, fss);
        gl.compileShader(fs);
        if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(fs) || "");
        }
        var p = gl.createProgram();
        gl.attachShader(p, vs);
        gl.attachShader(p, fs);
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
          throw new Error(gl.getProgramInfoLog(p) || "");
        }
        return p;
      }
      function createQuad(gl) {
        var pos = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);
        var buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      }
      function createTexture(gl, data) {
        var t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data);
        return t;
      }
      var colorCache = {};
      function parseColor(color$1) {
        if (!(color$1 in colorCache)) {
          var parsed;
          if (color$1 == "transparent") {
            parsed = [0, 0, 0, 0];
          } else if (color$1.indexOf("rgba") > -1) {
            parsed = (color$1.match(/[\d.]+/g) || []).map(Number);
            for (var i = 0; i < 3; i++) {
              parsed[i] = parsed[i] / 255;
            }
          } else {
            parsed = fromString(color$1).map(function($) {
              return $ / 255;
            });
            parsed.push(1);
          }
          colorCache[color$1] = parsed;
        }
        return colorCache[color$1];
      }
      function clearToAnsi(bg) {
        return "\x1B[0;48;5;" + termcolor(bg) + "m\x1B[2J";
      }
      function colorToAnsi(fg, bg) {
        return "\x1B[0;38;5;" + termcolor(fg) + ";48;5;" + termcolor(bg) + "m";
      }
      function positionToAnsi(x, y) {
        return "\x1B[" + (y + 1) + ";" + (x + 1) + "H";
      }
      function termcolor(color$1) {
        var SRC_COLORS = 256;
        var DST_COLORS = 6;
        var COLOR_RATIO = DST_COLORS / SRC_COLORS;
        var rgb = fromString(color$1);
        var r = Math.floor(rgb[0] * COLOR_RATIO);
        var g = Math.floor(rgb[1] * COLOR_RATIO);
        var b = Math.floor(rgb[2] * COLOR_RATIO);
        return r * 36 + g * 6 + b * 1 + 16;
      }
      var Term = /* @__PURE__ */ (function(_Backend3) {
        _inheritsLoose(Term2, _Backend3);
        function Term2() {
          var _this8;
          _this8 = _Backend3.call(this) || this;
          _this8._offset = [0, 0];
          _this8._cursor = [-1, -1];
          _this8._lastColor = "";
          return _this8;
        }
        var _proto8 = Term2.prototype;
        _proto8.schedule = function schedule(cb) {
          setTimeout(cb, 1e3 / 60);
        };
        _proto8.setOptions = function setOptions(options) {
          _Backend3.prototype.setOptions.call(this, options);
          var size = [options.width, options.height];
          var avail = this.computeSize();
          this._offset = avail.map(function(val, index2) {
            return Math.floor((val - size[index2]) / 2);
          });
        };
        _proto8.clear = function clear() {
          process.stdout.write(clearToAnsi(this._options.bg));
        };
        _proto8.draw = function draw(data, clearBefore) {
          var x = data[0], y = data[1], ch = data[2], fg = data[3], bg = data[4];
          var dx = this._offset[0] + x;
          var dy = this._offset[1] + y;
          var size = this.computeSize();
          if (dx < 0 || dx >= size[0]) {
            return;
          }
          if (dy < 0 || dy >= size[1]) {
            return;
          }
          if (dx !== this._cursor[0] || dy !== this._cursor[1]) {
            process.stdout.write(positionToAnsi(dx, dy));
            this._cursor[0] = dx;
            this._cursor[1] = dy;
          }
          if (clearBefore) {
            if (!ch) {
              ch = " ";
            }
          }
          if (!ch) {
            return;
          }
          var newColor = colorToAnsi(fg, bg);
          if (newColor !== this._lastColor) {
            process.stdout.write(newColor);
            this._lastColor = newColor;
          }
          if (ch != "	") {
            var chars = [].concat(ch);
            process.stdout.write(chars[0]);
          }
          this._cursor[0]++;
          if (this._cursor[0] >= size[0]) {
            this._cursor[0] = 0;
            this._cursor[1]++;
          }
        };
        _proto8.computeFontSize = function computeFontSize() {
          throw new Error("Terminal backend has no notion of font size");
        };
        _proto8.eventToPosition = function eventToPosition(x, y) {
          return [x, y];
        };
        _proto8.computeSize = function computeSize() {
          return [process.stdout.columns, process.stdout.rows];
        };
        return Term2;
      })(Backend);
      var RE_COLORS = /%([bc]){([^}]*)}/g;
      var TYPE_TEXT = 0;
      var TYPE_NEWLINE = 1;
      var TYPE_FG = 2;
      var TYPE_BG = 3;
      function measure(str, maxWidth) {
        var result = {
          width: 0,
          height: 1
        };
        var tokens = tokenize(str, maxWidth);
        var lineWidth = 0;
        for (var i = 0; i < tokens.length; i++) {
          var token = tokens[i];
          switch (token.type) {
            case TYPE_TEXT:
              lineWidth += token.value.length;
              break;
            case TYPE_NEWLINE:
              result.height++;
              result.width = Math.max(result.width, lineWidth);
              lineWidth = 0;
              break;
          }
        }
        result.width = Math.max(result.width, lineWidth);
        return result;
      }
      function tokenize(str, maxWidth) {
        var result = [];
        var offset = 0;
        str.replace(RE_COLORS, function(match, type, name, index2) {
          var part2 = str.substring(offset, index2);
          if (part2.length) {
            result.push({
              type: TYPE_TEXT,
              value: part2
            });
          }
          result.push({
            type: type == "c" ? TYPE_FG : TYPE_BG,
            value: name.trim()
          });
          offset = index2 + match.length;
          return "";
        });
        var part = str.substring(offset);
        if (part.length) {
          result.push({
            type: TYPE_TEXT,
            value: part
          });
        }
        return breakLines(result, maxWidth);
      }
      function breakLines(tokens, maxWidth) {
        if (!maxWidth) {
          maxWidth = Infinity;
        }
        var i = 0;
        var lineLength = 0;
        var lastTokenWithSpace = -1;
        while (i < tokens.length) {
          var token = tokens[i];
          if (token.type == TYPE_NEWLINE) {
            lineLength = 0;
            lastTokenWithSpace = -1;
          }
          if (token.type != TYPE_TEXT) {
            i++;
            continue;
          }
          while (lineLength == 0 && token.value.charAt(0) == " ") {
            token.value = token.value.substring(1);
          }
          var _index2 = token.value.indexOf("\n");
          if (_index2 != -1) {
            token.value = breakInsideToken(tokens, i, _index2, true);
            var arr = token.value.split("");
            while (arr.length && arr[arr.length - 1] == " ") {
              arr.pop();
            }
            token.value = arr.join("");
          }
          if (!token.value.length) {
            tokens.splice(i, 1);
            continue;
          }
          if (lineLength + token.value.length > maxWidth) {
            var _index3 = -1;
            while (1) {
              var nextIndex = token.value.indexOf(" ", _index3 + 1);
              if (nextIndex == -1) {
                break;
              }
              if (lineLength + nextIndex > maxWidth) {
                break;
              }
              _index3 = nextIndex;
            }
            if (_index3 != -1) {
              token.value = breakInsideToken(tokens, i, _index3, true);
            } else if (lastTokenWithSpace != -1) {
              var _token = tokens[lastTokenWithSpace];
              var breakIndex = _token.value.lastIndexOf(" ");
              _token.value = breakInsideToken(tokens, lastTokenWithSpace, breakIndex, true);
              i = lastTokenWithSpace;
            } else {
              token.value = breakInsideToken(tokens, i, maxWidth - lineLength, false);
            }
          } else {
            lineLength += token.value.length;
            if (token.value.indexOf(" ") != -1) {
              lastTokenWithSpace = i;
            }
          }
          i++;
        }
        tokens.push({
          type: TYPE_NEWLINE
        });
        var lastTextToken = null;
        for (var _i = 0; _i < tokens.length; _i++) {
          var _token2 = tokens[_i];
          switch (_token2.type) {
            case TYPE_TEXT:
              lastTextToken = _token2;
              break;
            case TYPE_NEWLINE:
              if (lastTextToken) {
                var _arr = lastTextToken.value.split("");
                while (_arr.length && _arr[_arr.length - 1] == " ") {
                  _arr.pop();
                }
                lastTextToken.value = _arr.join("");
              }
              lastTextToken = null;
              break;
          }
        }
        tokens.pop();
        return tokens;
      }
      function breakInsideToken(tokens, tokenIndex, breakIndex, removeBreakChar) {
        var newBreakToken = {
          type: TYPE_NEWLINE
        };
        var newTextToken = {
          type: TYPE_TEXT,
          value: tokens[tokenIndex].value.substring(breakIndex + (removeBreakChar ? 1 : 0))
        };
        tokens.splice(tokenIndex + 1, 0, newBreakToken, newTextToken);
        return tokens[tokenIndex].value.substring(0, breakIndex);
      }
      var text = /* @__PURE__ */ Object.freeze({
        __proto__: null,
        TYPE_TEXT,
        TYPE_NEWLINE,
        TYPE_FG,
        TYPE_BG,
        measure,
        tokenize
      });
      var DEFAULT_WIDTH = 80;
      var DEFAULT_HEIGHT = 25;
      var DIRS = {
        4: [[0, -1], [1, 0], [0, 1], [-1, 0]],
        8: [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]],
        6: [[-1, -1], [1, -1], [2, 0], [1, 1], [-1, 1], [-2, 0]]
      };
      var KEYS = {
        /** Cancel key. */
        VK_CANCEL: 3,
        /** Help key. */
        VK_HELP: 6,
        /** Backspace key. */
        VK_BACK_SPACE: 8,
        /** Tab key. */
        VK_TAB: 9,
        /** 5 key on Numpad when NumLock is unlocked. Or on Mac, clear key which is positioned at NumLock key. */
        VK_CLEAR: 12,
        /** Return/enter key on the main keyboard. */
        VK_RETURN: 13,
        /** Reserved, but not used. */
        VK_ENTER: 14,
        /** Shift key. */
        VK_SHIFT: 16,
        /** Control key. */
        VK_CONTROL: 17,
        /** Alt (Option on Mac) key. */
        VK_ALT: 18,
        /** Pause key. */
        VK_PAUSE: 19,
        /** Caps lock. */
        VK_CAPS_LOCK: 20,
        /** Escape key. */
        VK_ESCAPE: 27,
        /** Space bar. */
        VK_SPACE: 32,
        /** Page Up key. */
        VK_PAGE_UP: 33,
        /** Page Down key. */
        VK_PAGE_DOWN: 34,
        /** End key. */
        VK_END: 35,
        /** Home key. */
        VK_HOME: 36,
        /** Left arrow. */
        VK_LEFT: 37,
        /** Up arrow. */
        VK_UP: 38,
        /** Right arrow. */
        VK_RIGHT: 39,
        /** Down arrow. */
        VK_DOWN: 40,
        /** Print Screen key. */
        VK_PRINTSCREEN: 44,
        /** Ins(ert) key. */
        VK_INSERT: 45,
        /** Del(ete) key. */
        VK_DELETE: 46,
        /***/
        VK_0: 48,
        /***/
        VK_1: 49,
        /***/
        VK_2: 50,
        /***/
        VK_3: 51,
        /***/
        VK_4: 52,
        /***/
        VK_5: 53,
        /***/
        VK_6: 54,
        /***/
        VK_7: 55,
        /***/
        VK_8: 56,
        /***/
        VK_9: 57,
        /** Colon (:) key. Requires Gecko 15.0 */
        VK_COLON: 58,
        /** Semicolon (;) key. */
        VK_SEMICOLON: 59,
        /** Less-than (<) key. Requires Gecko 15.0 */
        VK_LESS_THAN: 60,
        /** Equals (=) key. */
        VK_EQUALS: 61,
        /** Greater-than (>) key. Requires Gecko 15.0 */
        VK_GREATER_THAN: 62,
        /** Question mark (?) key. Requires Gecko 15.0 */
        VK_QUESTION_MARK: 63,
        /** Atmark (@) key. Requires Gecko 15.0 */
        VK_AT: 64,
        /***/
        VK_A: 65,
        /***/
        VK_B: 66,
        /***/
        VK_C: 67,
        /***/
        VK_D: 68,
        /***/
        VK_E: 69,
        /***/
        VK_F: 70,
        /***/
        VK_G: 71,
        /***/
        VK_H: 72,
        /***/
        VK_I: 73,
        /***/
        VK_J: 74,
        /***/
        VK_K: 75,
        /***/
        VK_L: 76,
        /***/
        VK_M: 77,
        /***/
        VK_N: 78,
        /***/
        VK_O: 79,
        /***/
        VK_P: 80,
        /***/
        VK_Q: 81,
        /***/
        VK_R: 82,
        /***/
        VK_S: 83,
        /***/
        VK_T: 84,
        /***/
        VK_U: 85,
        /***/
        VK_V: 86,
        /***/
        VK_W: 87,
        /***/
        VK_X: 88,
        /***/
        VK_Y: 89,
        /***/
        VK_Z: 90,
        /***/
        VK_CONTEXT_MENU: 93,
        /** 0 on the numeric keypad. */
        VK_NUMPAD0: 96,
        /** 1 on the numeric keypad. */
        VK_NUMPAD1: 97,
        /** 2 on the numeric keypad. */
        VK_NUMPAD2: 98,
        /** 3 on the numeric keypad. */
        VK_NUMPAD3: 99,
        /** 4 on the numeric keypad. */
        VK_NUMPAD4: 100,
        /** 5 on the numeric keypad. */
        VK_NUMPAD5: 101,
        /** 6 on the numeric keypad. */
        VK_NUMPAD6: 102,
        /** 7 on the numeric keypad. */
        VK_NUMPAD7: 103,
        /** 8 on the numeric keypad. */
        VK_NUMPAD8: 104,
        /** 9 on the numeric keypad. */
        VK_NUMPAD9: 105,
        /** * on the numeric keypad. */
        VK_MULTIPLY: 106,
        /** + on the numeric keypad. */
        VK_ADD: 107,
        /***/
        VK_SEPARATOR: 108,
        /** - on the numeric keypad. */
        VK_SUBTRACT: 109,
        /** Decimal point on the numeric keypad. */
        VK_DECIMAL: 110,
        /** / on the numeric keypad. */
        VK_DIVIDE: 111,
        /** F1 key. */
        VK_F1: 112,
        /** F2 key. */
        VK_F2: 113,
        /** F3 key. */
        VK_F3: 114,
        /** F4 key. */
        VK_F4: 115,
        /** F5 key. */
        VK_F5: 116,
        /** F6 key. */
        VK_F6: 117,
        /** F7 key. */
        VK_F7: 118,
        /** F8 key. */
        VK_F8: 119,
        /** F9 key. */
        VK_F9: 120,
        /** F10 key. */
        VK_F10: 121,
        /** F11 key. */
        VK_F11: 122,
        /** F12 key. */
        VK_F12: 123,
        /** F13 key. */
        VK_F13: 124,
        /** F14 key. */
        VK_F14: 125,
        /** F15 key. */
        VK_F15: 126,
        /** F16 key. */
        VK_F16: 127,
        /** F17 key. */
        VK_F17: 128,
        /** F18 key. */
        VK_F18: 129,
        /** F19 key. */
        VK_F19: 130,
        /** F20 key. */
        VK_F20: 131,
        /** F21 key. */
        VK_F21: 132,
        /** F22 key. */
        VK_F22: 133,
        /** F23 key. */
        VK_F23: 134,
        /** F24 key. */
        VK_F24: 135,
        /** Num Lock key. */
        VK_NUM_LOCK: 144,
        /** Scroll Lock key. */
        VK_SCROLL_LOCK: 145,
        /** Circumflex (^) key. Requires Gecko 15.0 */
        VK_CIRCUMFLEX: 160,
        /** Exclamation (!) key. Requires Gecko 15.0 */
        VK_EXCLAMATION: 161,
        /** Double quote () key. Requires Gecko 15.0 */
        VK_DOUBLE_QUOTE: 162,
        /** Hash (#) key. Requires Gecko 15.0 */
        VK_HASH: 163,
        /** Dollar sign ($) key. Requires Gecko 15.0 */
        VK_DOLLAR: 164,
        /** Percent (%) key. Requires Gecko 15.0 */
        VK_PERCENT: 165,
        /** Ampersand (&) key. Requires Gecko 15.0 */
        VK_AMPERSAND: 166,
        /** Underscore (_) key. Requires Gecko 15.0 */
        VK_UNDERSCORE: 167,
        /** Open parenthesis (() key. Requires Gecko 15.0 */
        VK_OPEN_PAREN: 168,
        /** Close parenthesis ()) key. Requires Gecko 15.0 */
        VK_CLOSE_PAREN: 169,
        /* Asterisk (*) key. Requires Gecko 15.0 */
        VK_ASTERISK: 170,
        /** Plus (+) key. Requires Gecko 15.0 */
        VK_PLUS: 171,
        /** Pipe (|) key. Requires Gecko 15.0 */
        VK_PIPE: 172,
        /** Hyphen-US/docs/Minus (-) key. Requires Gecko 15.0 */
        VK_HYPHEN_MINUS: 173,
        /** Open curly bracket ({) key. Requires Gecko 15.0 */
        VK_OPEN_CURLY_BRACKET: 174,
        /** Close curly bracket (}) key. Requires Gecko 15.0 */
        VK_CLOSE_CURLY_BRACKET: 175,
        /** Tilde (~) key. Requires Gecko 15.0 */
        VK_TILDE: 176,
        /** Comma (,) key. */
        VK_COMMA: 188,
        /** Period (.) key. */
        VK_PERIOD: 190,
        /** Slash (/) key. */
        VK_SLASH: 191,
        /** Back tick (`) key. */
        VK_BACK_QUOTE: 192,
        /** Open square bracket ([) key. */
        VK_OPEN_BRACKET: 219,
        /** Back slash (\) key. */
        VK_BACK_SLASH: 220,
        /** Close square bracket (]) key. */
        VK_CLOSE_BRACKET: 221,
        /** Quote (''') key. */
        VK_QUOTE: 222,
        /** Meta key on Linux, Command key on Mac. */
        VK_META: 224,
        /** AltGr key on Linux. Requires Gecko 15.0 */
        VK_ALTGR: 225,
        /** Windows logo key on Windows. Or Super or Hyper key on Linux. Requires Gecko 15.0 */
        VK_WIN: 91,
        /** Linux support for this keycode was added in Gecko 4.0. */
        VK_KANA: 21,
        /** Linux support for this keycode was added in Gecko 4.0. */
        VK_HANGUL: 21,
        /** 英数 key on Japanese Mac keyboard. Requires Gecko 15.0 */
        VK_EISU: 22,
        /** Linux support for this keycode was added in Gecko 4.0. */
        VK_JUNJA: 23,
        /** Linux support for this keycode was added in Gecko 4.0. */
        VK_FINAL: 24,
        /** Linux support for this keycode was added in Gecko 4.0. */
        VK_HANJA: 25,
        /** Linux support for this keycode was added in Gecko 4.0. */
        VK_KANJI: 25,
        /** Linux support for this keycode was added in Gecko 4.0. */
        VK_CONVERT: 28,
        /** Linux support for this keycode was added in Gecko 4.0. */
        VK_NONCONVERT: 29,
        /** Linux support for this keycode was added in Gecko 4.0. */
        VK_ACCEPT: 30,
        /** Linux support for this keycode was added in Gecko 4.0. */
        VK_MODECHANGE: 31,
        /** Linux support for this keycode was added in Gecko 4.0. */
        VK_SELECT: 41,
        /** Linux support for this keycode was added in Gecko 4.0. */
        VK_PRINT: 42,
        /** Linux support for this keycode was added in Gecko 4.0. */
        VK_EXECUTE: 43,
        /** Linux support for this keycode was added in Gecko 4.0.	 */
        VK_SLEEP: 95
      };
      var BACKENDS = {
        "hex": Hex,
        "rect": Rect,
        "tile": Tile,
        "tile-gl": TileGL,
        "term": Term
      };
      var DEFAULT_OPTIONS = {
        width: DEFAULT_WIDTH,
        height: DEFAULT_HEIGHT,
        transpose: false,
        layout: "rect",
        fontSize: 15,
        spacing: 1,
        border: 0,
        forceSquareRatio: false,
        fontFamily: "monospace",
        fontStyle: "",
        fg: "#ccc",
        bg: "#000",
        tileWidth: 32,
        tileHeight: 32,
        tileMap: {},
        tileSet: null,
        tileColorize: false
      };
      var Display = /* @__PURE__ */ (function() {
        function Display2(options) {
          if (options === void 0) {
            options = {};
          }
          this._data = {};
          this._dirty = false;
          this._options = {};
          options = Object.assign({}, DEFAULT_OPTIONS, options);
          this.setOptions(options);
          this.DEBUG = this.DEBUG.bind(this);
          this._tick = this._tick.bind(this);
          this._backend.schedule(this._tick);
        }
        var _proto9 = Display2.prototype;
        _proto9.DEBUG = function DEBUG(x, y, what) {
          var colors = [this._options.bg, this._options.fg];
          this.draw(x, y, null, null, colors[what % colors.length]);
        };
        _proto9.clear = function clear() {
          this._data = {};
          this._dirty = true;
        };
        _proto9.setOptions = function setOptions(options) {
          Object.assign(this._options, options);
          if (options.width || options.height || options.fontSize || options.fontFamily || options.spacing || options.layout) {
            if (options.layout) {
              var ctor = BACKENDS[options.layout];
              this._backend = new ctor();
            }
            this._backend.setOptions(this._options);
            this._dirty = true;
          }
          return this;
        };
        _proto9.getOptions = function getOptions() {
          return this._options;
        };
        _proto9.getContainer = function getContainer() {
          return this._backend.getContainer();
        };
        _proto9.computeSize = function computeSize(availWidth, availHeight) {
          return this._backend.computeSize(availWidth, availHeight);
        };
        _proto9.computeFontSize = function computeFontSize(availWidth, availHeight) {
          return this._backend.computeFontSize(availWidth, availHeight);
        };
        _proto9.computeTileSize = function computeTileSize(availWidth, availHeight) {
          var width = Math.floor(availWidth / this._options.width);
          var height = Math.floor(availHeight / this._options.height);
          return [width, height];
        };
        _proto9.eventToPosition = function eventToPosition(e) {
          var x, y;
          if ("touches" in e) {
            x = e.touches[0].clientX;
            y = e.touches[0].clientY;
          } else {
            x = e.clientX;
            y = e.clientY;
          }
          return this._backend.eventToPosition(x, y);
        };
        _proto9.draw = function draw(x, y, ch, fg, bg) {
          if (!fg) {
            fg = this._options.fg;
          }
          if (!bg) {
            bg = this._options.bg;
          }
          var key = x + "," + y;
          this._data[key] = [x, y, ch, fg, bg];
          if (this._dirty === true) {
            return;
          }
          if (!this._dirty) {
            this._dirty = {};
          }
          this._dirty[key] = true;
        };
        _proto9.drawOver = function drawOver(x, y, ch, fg, bg) {
          var key = x + "," + y;
          var existing = this._data[key];
          if (existing) {
            existing[2] = ch || existing[2];
            existing[3] = fg || existing[3];
            existing[4] = bg || existing[4];
          } else {
            this.draw(x, y, ch, fg, bg);
          }
        };
        _proto9.drawText = function drawText(x, y, text$1, maxWidth) {
          var fg = null;
          var bg = null;
          var cx = x;
          var cy = y;
          var lines2 = 1;
          if (!maxWidth) {
            maxWidth = this._options.width - x;
          }
          var tokens = tokenize(text$1, maxWidth);
          while (tokens.length) {
            var token = tokens.shift();
            switch (token.type) {
              case TYPE_TEXT:
                var isSpace = false, isPrevSpace = false, isFullWidth = false, isPrevFullWidth = false;
                for (var i = 0; i < token.value.length; i++) {
                  var cc = token.value.charCodeAt(i);
                  var c = token.value.charAt(i);
                  if (this._options.layout === "term") {
                    var cch = cc >> 8;
                    var isCJK = cch === 17 || cch >= 46 && cch <= 159 || cch >= 172 && cch <= 215 || cc >= 43360 && cc <= 43391;
                    if (isCJK) {
                      this.draw(cx + 0, cy, c, fg, bg);
                      this.draw(cx + 1, cy, "	", fg, bg);
                      cx += 2;
                      continue;
                    }
                  }
                  isFullWidth = cc > 65280 && cc < 65377 || cc > 65500 && cc < 65512 || cc > 65518;
                  isSpace = c.charCodeAt(0) == 32 || c.charCodeAt(0) == 12288;
                  if (isPrevFullWidth && !isFullWidth && !isSpace) {
                    cx++;
                  }
                  if (isFullWidth && !isPrevSpace) {
                    cx++;
                  }
                  this.draw(cx++, cy, c, fg, bg);
                  isPrevSpace = isSpace;
                  isPrevFullWidth = isFullWidth;
                }
                break;
              case TYPE_FG:
                fg = token.value || null;
                break;
              case TYPE_BG:
                bg = token.value || null;
                break;
              case TYPE_NEWLINE:
                cx = x;
                cy++;
                lines2++;
                break;
            }
          }
          return lines2;
        };
        _proto9._tick = function _tick() {
          this._backend.schedule(this._tick);
          if (!this._dirty) {
            return;
          }
          if (this._dirty === true) {
            this._backend.clear();
            for (var id in this._data) {
              this._draw(id, false);
            }
          } else {
            for (var key in this._dirty) {
              this._draw(key, true);
            }
          }
          this._dirty = false;
        };
        _proto9._draw = function _draw(key, clearBefore) {
          var data = this._data[key];
          if (data[4] != this._options.bg) {
            clearBefore = true;
          }
          this._backend.draw(data, clearBefore);
        };
        return Display2;
      })();
      Display.Rect = Rect;
      Display.Hex = Hex;
      Display.Tile = Tile;
      Display.TileGL = TileGL;
      Display.Term = Term;
      var StringGenerator = /* @__PURE__ */ (function() {
        function StringGenerator2(options) {
          this._options = {
            words: false,
            order: 3,
            prior: 1e-3
          };
          Object.assign(this._options, options);
          this._boundary = String.fromCharCode(0);
          this._suffix = this._boundary;
          this._prefix = [];
          for (var i = 0; i < this._options.order; i++) {
            this._prefix.push(this._boundary);
          }
          this._priorValues = {};
          this._priorValues[this._boundary] = this._options.prior;
          this._data = {};
        }
        var _proto10 = StringGenerator2.prototype;
        _proto10.clear = function clear() {
          this._data = {};
          this._priorValues = {};
        };
        _proto10.generate = function generate() {
          var result = [this._sample(this._prefix)];
          while (result[result.length - 1] != this._boundary) {
            result.push(this._sample(result));
          }
          return this._join(result.slice(0, -1));
        };
        _proto10.observe = function observe(string) {
          var tokens = this._split(string);
          for (var i = 0; i < tokens.length; i++) {
            this._priorValues[tokens[i]] = this._options.prior;
          }
          tokens = this._prefix.concat(tokens).concat(this._suffix);
          for (var _i2 = this._options.order; _i2 < tokens.length; _i2++) {
            var context = tokens.slice(_i2 - this._options.order, _i2);
            var event = tokens[_i2];
            for (var j = 0; j < context.length; j++) {
              var subcontext = context.slice(j);
              this._observeEvent(subcontext, event);
            }
          }
        };
        _proto10.getStats = function getStats() {
          var parts = [];
          var priorCount = Object.keys(this._priorValues).length;
          priorCount--;
          parts.push("distinct samples: " + priorCount);
          var dataCount = Object.keys(this._data).length;
          var eventCount = 0;
          for (var p in this._data) {
            eventCount += Object.keys(this._data[p]).length;
          }
          parts.push("dictionary size (contexts): " + dataCount);
          parts.push("dictionary size (events): " + eventCount);
          return parts.join(", ");
        };
        _proto10._split = function _split(str) {
          return str.split(this._options.words ? /\s+/ : "");
        };
        _proto10._join = function _join(arr) {
          return arr.join(this._options.words ? " " : "");
        };
        _proto10._observeEvent = function _observeEvent(context, event) {
          var key = this._join(context);
          if (!(key in this._data)) {
            this._data[key] = {};
          }
          var data = this._data[key];
          if (!(event in data)) {
            data[event] = 0;
          }
          data[event]++;
        };
        _proto10._sample = function _sample(context) {
          context = this._backoff(context);
          var key = this._join(context);
          var data = this._data[key];
          var available = {};
          if (this._options.prior) {
            for (var event in this._priorValues) {
              available[event] = this._priorValues[event];
            }
            for (var _event in data) {
              available[_event] += data[_event];
            }
          } else {
            available = data;
          }
          return RNG$1.getWeightedValue(available);
        };
        _proto10._backoff = function _backoff(context) {
          if (context.length > this._options.order) {
            context = context.slice(-this._options.order);
          } else if (context.length < this._options.order) {
            context = this._prefix.slice(0, this._options.order - context.length).concat(context);
          }
          while (!(this._join(context) in this._data) && context.length > 0) {
            context = context.slice(1);
          }
          return context;
        };
        return StringGenerator2;
      })();
      var MinHeap = /* @__PURE__ */ (function() {
        function MinHeap2() {
          this.heap = [];
          this.timestamp = 0;
        }
        var _proto11 = MinHeap2.prototype;
        _proto11.lessThan = function lessThan(a, b) {
          return a.key == b.key ? a.timestamp < b.timestamp : a.key < b.key;
        };
        _proto11.shift = function shift(v) {
          this.heap = this.heap.map(function(_ref) {
            var key = _ref.key, value = _ref.value, timestamp = _ref.timestamp;
            return {
              key: key + v,
              value,
              timestamp
            };
          });
        };
        _proto11.len = function len() {
          return this.heap.length;
        };
        _proto11.push = function push(value, key) {
          this.timestamp += 1;
          var loc = this.len();
          this.heap.push({
            value,
            timestamp: this.timestamp,
            key
          });
          this.updateUp(loc);
        };
        _proto11.pop = function pop() {
          if (this.len() == 0) {
            throw new Error("no element to pop");
          }
          var top = this.heap[0];
          if (this.len() > 1) {
            this.heap[0] = this.heap.pop();
            this.updateDown(0);
          } else {
            this.heap.pop();
          }
          return top;
        };
        _proto11.find = function find(v) {
          for (var i = 0; i < this.len(); i++) {
            if (v == this.heap[i].value) {
              return this.heap[i];
            }
          }
          return null;
        };
        _proto11.remove = function remove(v) {
          var index2 = null;
          for (var i = 0; i < this.len(); i++) {
            if (v == this.heap[i].value) {
              index2 = i;
            }
          }
          if (index2 === null) {
            return false;
          }
          if (this.len() > 1) {
            var last = this.heap.pop();
            if (last.value != v) {
              this.heap[index2] = last;
              this.updateDown(index2);
            }
            return true;
          } else {
            this.heap.pop();
          }
          return true;
        };
        _proto11.parentNode = function parentNode(x) {
          return Math.floor((x - 1) / 2);
        };
        _proto11.leftChildNode = function leftChildNode(x) {
          return 2 * x + 1;
        };
        _proto11.rightChildNode = function rightChildNode(x) {
          return 2 * x + 2;
        };
        _proto11.existNode = function existNode(x) {
          return x >= 0 && x < this.heap.length;
        };
        _proto11.swap = function swap(x, y) {
          var t = this.heap[x];
          this.heap[x] = this.heap[y];
          this.heap[y] = t;
        };
        _proto11.minNode = function minNode(numbers) {
          var validnumbers = numbers.filter(this.existNode.bind(this));
          var minimal = validnumbers[0];
          for (var _iterator = _createForOfIteratorHelperLoose(validnumbers), _step; !(_step = _iterator()).done; ) {
            var i = _step.value;
            if (this.lessThan(this.heap[i], this.heap[minimal])) {
              minimal = i;
            }
          }
          return minimal;
        };
        _proto11.updateUp = function updateUp(x) {
          if (x == 0) {
            return;
          }
          var parent = this.parentNode(x);
          if (this.existNode(parent) && this.lessThan(this.heap[x], this.heap[parent])) {
            this.swap(x, parent);
            this.updateUp(parent);
          }
        };
        _proto11.updateDown = function updateDown(x) {
          var leftChild = this.leftChildNode(x);
          var rightChild = this.rightChildNode(x);
          if (!this.existNode(leftChild)) {
            return;
          }
          var m = this.minNode([x, leftChild, rightChild]);
          if (m != x) {
            this.swap(x, m);
            this.updateDown(m);
          }
        };
        _proto11.debugPrint = function debugPrint() {
          console.log(this.heap);
        };
        return MinHeap2;
      })();
      var EventQueue = /* @__PURE__ */ (function() {
        function EventQueue2() {
          this._time = 0;
          this._events = new MinHeap();
        }
        var _proto12 = EventQueue2.prototype;
        _proto12.getTime = function getTime() {
          return this._time;
        };
        _proto12.clear = function clear() {
          this._events = new MinHeap();
          return this;
        };
        _proto12.add = function add2(event, time) {
          this._events.push(event, time);
        };
        _proto12.get = function get() {
          if (!this._events.len()) {
            return null;
          }
          var _this$_events$pop = this._events.pop(), time = _this$_events$pop.key, event = _this$_events$pop.value;
          if (time > 0) {
            this._time += time;
            this._events.shift(-time);
          }
          return event;
        };
        _proto12.getEventTime = function getEventTime(event) {
          var r = this._events.find(event);
          if (r) {
            var key = r.key;
            return key;
          }
          return void 0;
        };
        _proto12.remove = function remove(event) {
          return this._events.remove(event);
        };
        return EventQueue2;
      })();
      var Scheduler2 = /* @__PURE__ */ (function() {
        function Scheduler3() {
          this._queue = new EventQueue();
          this._repeat = [];
          this._current = null;
        }
        var _proto13 = Scheduler3.prototype;
        _proto13.getTime = function getTime() {
          return this._queue.getTime();
        };
        _proto13.add = function add2(item, repeat) {
          if (repeat) {
            this._repeat.push(item);
          }
          return this;
        };
        _proto13.getTimeOf = function getTimeOf(item) {
          return this._queue.getEventTime(item);
        };
        _proto13.clear = function clear() {
          this._queue.clear();
          this._repeat = [];
          this._current = null;
          return this;
        };
        _proto13.remove = function remove(item) {
          var result = this._queue.remove(item);
          var index2 = this._repeat.indexOf(item);
          if (index2 != -1) {
            this._repeat.splice(index2, 1);
          }
          if (this._current == item) {
            this._current = null;
          }
          return result;
        };
        _proto13.next = function next() {
          this._current = this._queue.get();
          return this._current;
        };
        return Scheduler3;
      })();
      var Simple = /* @__PURE__ */ (function(_Scheduler) {
        _inheritsLoose(Simple2, _Scheduler);
        function Simple2() {
          return _Scheduler.apply(this, arguments) || this;
        }
        var _proto14 = Simple2.prototype;
        _proto14.add = function add2(item, repeat) {
          this._queue.add(item, 0);
          return _Scheduler.prototype.add.call(this, item, repeat);
        };
        _proto14.next = function next() {
          if (this._current !== null && this._repeat.indexOf(this._current) != -1) {
            this._queue.add(this._current, 0);
          }
          return _Scheduler.prototype.next.call(this);
        };
        return Simple2;
      })(Scheduler2);
      var Speed = /* @__PURE__ */ (function(_Scheduler2) {
        _inheritsLoose(Speed2, _Scheduler2);
        function Speed2() {
          return _Scheduler2.apply(this, arguments) || this;
        }
        var _proto15 = Speed2.prototype;
        _proto15.add = function add2(item, repeat, time) {
          this._queue.add(item, time !== void 0 ? time : 1 / item.getSpeed());
          return _Scheduler2.prototype.add.call(this, item, repeat);
        };
        _proto15.next = function next() {
          if (this._current && this._repeat.indexOf(this._current) != -1) {
            this._queue.add(this._current, 1 / this._current.getSpeed());
          }
          return _Scheduler2.prototype.next.call(this);
        };
        return Speed2;
      })(Scheduler2);
      var Action = /* @__PURE__ */ (function(_Scheduler3) {
        _inheritsLoose(Action2, _Scheduler3);
        function Action2() {
          var _this9;
          _this9 = _Scheduler3.call(this) || this;
          _this9._defaultDuration = 1;
          _this9._duration = _this9._defaultDuration;
          return _this9;
        }
        var _proto16 = Action2.prototype;
        _proto16.add = function add2(item, repeat, time) {
          this._queue.add(item, time || this._defaultDuration);
          return _Scheduler3.prototype.add.call(this, item, repeat);
        };
        _proto16.clear = function clear() {
          this._duration = this._defaultDuration;
          return _Scheduler3.prototype.clear.call(this);
        };
        _proto16.remove = function remove(item) {
          if (item == this._current) {
            this._duration = this._defaultDuration;
          }
          return _Scheduler3.prototype.remove.call(this, item);
        };
        _proto16.next = function next() {
          if (this._current !== null && this._repeat.indexOf(this._current) != -1) {
            this._queue.add(this._current, this._duration || this._defaultDuration);
            this._duration = this._defaultDuration;
          }
          return _Scheduler3.prototype.next.call(this);
        };
        _proto16.setDuration = function setDuration(time) {
          if (this._current) {
            this._duration = time;
          }
          return this;
        };
        return Action2;
      })(Scheduler2);
      var index$4 = {
        Simple,
        Speed,
        Action
      };
      var FOV2 = /* @__PURE__ */ (function() {
        function FOV3(lightPassesCallback, options) {
          if (options === void 0) {
            options = {};
          }
          this._lightPasses = lightPassesCallback;
          this._options = Object.assign({
            topology: 8
          }, options);
        }
        var _proto17 = FOV3.prototype;
        _proto17._getCircle = function _getCircle(cx, cy, r) {
          var result = [];
          var dirs, countFactor, startOffset;
          switch (this._options.topology) {
            case 4:
              countFactor = 1;
              startOffset = [0, 1];
              dirs = [DIRS[8][7], DIRS[8][1], DIRS[8][3], DIRS[8][5]];
              break;
            case 6:
              dirs = DIRS[6];
              countFactor = 1;
              startOffset = [-1, 1];
              break;
            case 8:
              dirs = DIRS[4];
              countFactor = 2;
              startOffset = [-1, 1];
              break;
            default:
              throw new Error("Incorrect topology for FOV computation");
          }
          var x = cx + startOffset[0] * r;
          var y = cy + startOffset[1] * r;
          for (var i = 0; i < dirs.length; i++) {
            for (var j = 0; j < r * countFactor; j++) {
              result.push([x, y]);
              x += dirs[i][0];
              y += dirs[i][1];
            }
          }
          return result;
        };
        return FOV3;
      })();
      var DiscreteShadowcasting = /* @__PURE__ */ (function(_FOV) {
        _inheritsLoose(DiscreteShadowcasting2, _FOV);
        function DiscreteShadowcasting2() {
          return _FOV.apply(this, arguments) || this;
        }
        var _proto18 = DiscreteShadowcasting2.prototype;
        _proto18.compute = function compute(x, y, R, callback) {
          callback(x, y, 0, 1);
          if (!this._lightPasses(x, y)) {
            return;
          }
          var DATA = [];
          var A, B, cx, cy, blocks;
          for (var r = 1; r <= R; r++) {
            var neighbors = this._getCircle(x, y, r);
            var angle = 360 / neighbors.length;
            for (var i = 0; i < neighbors.length; i++) {
              cx = neighbors[i][0];
              cy = neighbors[i][1];
              A = angle * (i - 0.5);
              B = A + angle;
              blocks = !this._lightPasses(cx, cy);
              if (this._visibleCoords(Math.floor(A), Math.ceil(B), blocks, DATA)) {
                callback(cx, cy, r, 1);
              }
              if (DATA.length == 2 && DATA[0] == 0 && DATA[1] == 360) {
                return;
              }
            }
          }
        };
        _proto18._visibleCoords = function _visibleCoords(A, B, blocks, DATA) {
          if (A < 0) {
            var v1 = this._visibleCoords(0, B, blocks, DATA);
            var v2 = this._visibleCoords(360 + A, 360, blocks, DATA);
            return v1 || v2;
          }
          var index2 = 0;
          while (index2 < DATA.length && DATA[index2] < A) {
            index2++;
          }
          if (index2 == DATA.length) {
            if (blocks) {
              DATA.push(A, B);
            }
            return true;
          }
          var count = 0;
          if (index2 % 2) {
            while (index2 < DATA.length && DATA[index2] < B) {
              index2++;
              count++;
            }
            if (count == 0) {
              return false;
            }
            if (blocks) {
              if (count % 2) {
                DATA.splice(index2 - count, count, B);
              } else {
                DATA.splice(index2 - count, count);
              }
            }
            return true;
          } else {
            while (index2 < DATA.length && DATA[index2] < B) {
              index2++;
              count++;
            }
            if (A == DATA[index2 - count] && count == 1) {
              return false;
            }
            if (blocks) {
              if (count % 2) {
                DATA.splice(index2 - count, count, A);
              } else {
                DATA.splice(index2 - count, count, A, B);
              }
            }
            return true;
          }
        };
        return DiscreteShadowcasting2;
      })(FOV2);
      var PreciseShadowcasting = /* @__PURE__ */ (function(_FOV2) {
        _inheritsLoose(PreciseShadowcasting2, _FOV2);
        function PreciseShadowcasting2() {
          return _FOV2.apply(this, arguments) || this;
        }
        var _proto19 = PreciseShadowcasting2.prototype;
        _proto19.compute = function compute(x, y, R, callback) {
          callback(x, y, 0, 1);
          if (!this._lightPasses(x, y)) {
            return;
          }
          var SHADOWS = [];
          var cx, cy, blocks, A1, A2, visibility;
          for (var r = 1; r <= R; r++) {
            var neighbors = this._getCircle(x, y, r);
            var neighborCount = neighbors.length;
            for (var i = 0; i < neighborCount; i++) {
              cx = neighbors[i][0];
              cy = neighbors[i][1];
              A1 = [i ? 2 * i - 1 : 2 * neighborCount - 1, 2 * neighborCount];
              A2 = [2 * i + 1, 2 * neighborCount];
              blocks = !this._lightPasses(cx, cy);
              visibility = this._checkVisibility(A1, A2, blocks, SHADOWS);
              if (visibility) {
                callback(cx, cy, r, visibility);
              }
              if (SHADOWS.length == 2 && SHADOWS[0][0] == 0 && SHADOWS[1][0] == SHADOWS[1][1]) {
                return;
              }
            }
          }
        };
        _proto19._checkVisibility = function _checkVisibility(A1, A2, blocks, SHADOWS) {
          if (A1[0] > A2[0]) {
            var v1 = this._checkVisibility(A1, [A1[1], A1[1]], blocks, SHADOWS);
            var v2 = this._checkVisibility([0, 1], A2, blocks, SHADOWS);
            return (v1 + v2) / 2;
          }
          var index1 = 0, edge1 = false;
          while (index1 < SHADOWS.length) {
            var old = SHADOWS[index1];
            var diff = old[0] * A1[1] - A1[0] * old[1];
            if (diff >= 0) {
              if (diff == 0 && !(index1 % 2)) {
                edge1 = true;
              }
              break;
            }
            index1++;
          }
          var index2 = SHADOWS.length, edge2 = false;
          while (index2--) {
            var _old = SHADOWS[index2];
            var _diff = A2[0] * _old[1] - _old[0] * A2[1];
            if (_diff >= 0) {
              if (_diff == 0 && index2 % 2) {
                edge2 = true;
              }
              break;
            }
          }
          var visible = true;
          if (index1 == index2 && (edge1 || edge2)) {
            visible = false;
          } else if (edge1 && edge2 && index1 + 1 == index2 && index2 % 2) {
            visible = false;
          } else if (index1 > index2 && index1 % 2) {
            visible = false;
          }
          if (!visible) {
            return 0;
          }
          var visibleLength;
          var remove = index2 - index1 + 1;
          if (remove % 2) {
            if (index1 % 2) {
              var P = SHADOWS[index1];
              visibleLength = (A2[0] * P[1] - P[0] * A2[1]) / (P[1] * A2[1]);
              if (blocks) {
                SHADOWS.splice(index1, remove, A2);
              }
            } else {
              var _P = SHADOWS[index2];
              visibleLength = (_P[0] * A1[1] - A1[0] * _P[1]) / (A1[1] * _P[1]);
              if (blocks) {
                SHADOWS.splice(index1, remove, A1);
              }
            }
          } else {
            if (index1 % 2) {
              var P1 = SHADOWS[index1];
              var P2 = SHADOWS[index2];
              visibleLength = (P2[0] * P1[1] - P1[0] * P2[1]) / (P1[1] * P2[1]);
              if (blocks) {
                SHADOWS.splice(index1, remove);
              }
            } else {
              if (blocks) {
                SHADOWS.splice(index1, remove, A1, A2);
              }
              return 1;
            }
          }
          var arcLength = (A2[0] * A1[1] - A1[0] * A2[1]) / (A1[1] * A2[1]);
          return visibleLength / arcLength;
        };
        return PreciseShadowcasting2;
      })(FOV2);
      var OCTANTS = [[-1, 0, 0, 1], [0, -1, 1, 0], [0, -1, -1, 0], [-1, 0, 0, -1], [1, 0, 0, -1], [0, 1, -1, 0], [0, 1, 1, 0], [1, 0, 0, 1]];
      var RecursiveShadowcasting = /* @__PURE__ */ (function(_FOV3) {
        _inheritsLoose(RecursiveShadowcasting2, _FOV3);
        function RecursiveShadowcasting2() {
          return _FOV3.apply(this, arguments) || this;
        }
        var _proto20 = RecursiveShadowcasting2.prototype;
        _proto20.compute = function compute(x, y, R, callback) {
          callback(x, y, 0, 1);
          for (var i = 0; i < OCTANTS.length; i++) {
            this._renderOctant(x, y, OCTANTS[i], R, callback);
          }
        };
        _proto20.compute180 = function compute180(x, y, R, dir, callback) {
          callback(x, y, 0, 1);
          var previousOctant = (dir - 1 + 8) % 8;
          var nextPreviousOctant = (dir - 2 + 8) % 8;
          var nextOctant = (dir + 1 + 8) % 8;
          this._renderOctant(x, y, OCTANTS[nextPreviousOctant], R, callback);
          this._renderOctant(x, y, OCTANTS[previousOctant], R, callback);
          this._renderOctant(x, y, OCTANTS[dir], R, callback);
          this._renderOctant(x, y, OCTANTS[nextOctant], R, callback);
        };
        _proto20.compute90 = function compute90(x, y, R, dir, callback) {
          callback(x, y, 0, 1);
          var previousOctant = (dir - 1 + 8) % 8;
          this._renderOctant(x, y, OCTANTS[dir], R, callback);
          this._renderOctant(x, y, OCTANTS[previousOctant], R, callback);
        };
        _proto20._renderOctant = function _renderOctant(x, y, octant, R, callback) {
          this._castVisibility(x, y, 1, 1, 0, R + 1, octant[0], octant[1], octant[2], octant[3], callback);
        };
        _proto20._castVisibility = function _castVisibility(startX, startY, row, visSlopeStart, visSlopeEnd, radius, xx, xy, yx, yy, callback) {
          if (visSlopeStart < visSlopeEnd) {
            return;
          }
          for (var i = row; i <= radius; i++) {
            var dx = -i - 1;
            var dy = -i;
            var blocked = false;
            var newStart = 0;
            while (dx <= 0) {
              dx += 1;
              var mapX = startX + dx * xx + dy * xy;
              var mapY = startY + dx * yx + dy * yy;
              var slopeStart = (dx - 0.5) / (dy + 0.5);
              var slopeEnd = (dx + 0.5) / (dy - 0.5);
              if (slopeEnd > visSlopeStart) {
                continue;
              }
              if (slopeStart < visSlopeEnd) {
                break;
              }
              if (dx * dx + dy * dy < radius * radius) {
                callback(mapX, mapY, i, 1);
              }
              if (!blocked) {
                if (!this._lightPasses(mapX, mapY) && i < radius) {
                  blocked = true;
                  this._castVisibility(startX, startY, i + 1, visSlopeStart, slopeStart, radius, xx, xy, yx, yy, callback);
                  newStart = slopeEnd;
                }
              } else {
                if (!this._lightPasses(mapX, mapY)) {
                  newStart = slopeEnd;
                  continue;
                }
                blocked = false;
                visSlopeStart = newStart;
              }
            }
            if (blocked) {
              break;
            }
          }
        };
        return RecursiveShadowcasting2;
      })(FOV2);
      var index$3 = {
        DiscreteShadowcasting,
        PreciseShadowcasting,
        RecursiveShadowcasting
      };
      var Map2 = /* @__PURE__ */ (function() {
        function Map3(width, height) {
          if (width === void 0) {
            width = DEFAULT_WIDTH;
          }
          if (height === void 0) {
            height = DEFAULT_HEIGHT;
          }
          this._width = width;
          this._height = height;
        }
        var _proto21 = Map3.prototype;
        _proto21._fillMap = function _fillMap(value) {
          var map = [];
          for (var i = 0; i < this._width; i++) {
            map.push([]);
            for (var j = 0; j < this._height; j++) {
              map[i].push(value);
            }
          }
          return map;
        };
        return Map3;
      })();
      var Arena = /* @__PURE__ */ (function(_Map) {
        _inheritsLoose(Arena2, _Map);
        function Arena2() {
          return _Map.apply(this, arguments) || this;
        }
        var _proto22 = Arena2.prototype;
        _proto22.create = function create(callback) {
          var w = this._width - 1;
          var h = this._height - 1;
          for (var i = 0; i <= w; i++) {
            for (var j = 0; j <= h; j++) {
              var empty = i && j && i < w && j < h;
              callback(i, j, empty ? 0 : 1);
            }
          }
          return this;
        };
        return Arena2;
      })(Map2);
      var Dungeon = /* @__PURE__ */ (function(_Map2) {
        _inheritsLoose(Dungeon2, _Map2);
        function Dungeon2(width, height) {
          var _this10;
          _this10 = _Map2.call(this, width, height) || this;
          _this10._rooms = [];
          _this10._corridors = [];
          return _this10;
        }
        var _proto23 = Dungeon2.prototype;
        _proto23.getRooms = function getRooms() {
          return this._rooms;
        };
        _proto23.getCorridors = function getCorridors() {
          return this._corridors;
        };
        return Dungeon2;
      })(Map2);
      var Feature = function Feature2() {
      };
      var Room = /* @__PURE__ */ (function(_Feature) {
        _inheritsLoose(Room2, _Feature);
        function Room2(x1, y1, x2, y2, doorX, doorY) {
          var _this11;
          _this11 = _Feature.call(this) || this;
          _this11._x1 = x1;
          _this11._y1 = y1;
          _this11._x2 = x2;
          _this11._y2 = y2;
          _this11._doors = {};
          if (doorX !== void 0 && doorY !== void 0) {
            _this11.addDoor(doorX, doorY);
          }
          return _this11;
        }
        Room2.createRandomAt = function createRandomAt(x, y, dx, dy, options) {
          var min = options.roomWidth[0];
          var max = options.roomWidth[1];
          var width = RNG$1.getUniformInt(min, max);
          min = options.roomHeight[0];
          max = options.roomHeight[1];
          var height = RNG$1.getUniformInt(min, max);
          if (dx == 1) {
            var y2 = y - Math.floor(RNG$1.getUniform() * height);
            return new this(x + 1, y2, x + width, y2 + height - 1, x, y);
          }
          if (dx == -1) {
            var _y = y - Math.floor(RNG$1.getUniform() * height);
            return new this(x - width, _y, x - 1, _y + height - 1, x, y);
          }
          if (dy == 1) {
            var x2 = x - Math.floor(RNG$1.getUniform() * width);
            return new this(x2, y + 1, x2 + width - 1, y + height, x, y);
          }
          if (dy == -1) {
            var _x = x - Math.floor(RNG$1.getUniform() * width);
            return new this(_x, y - height, _x + width - 1, y - 1, x, y);
          }
          throw new Error("dx or dy must be 1 or -1");
        };
        Room2.createRandomCenter = function createRandomCenter(cx, cy, options) {
          var min = options.roomWidth[0];
          var max = options.roomWidth[1];
          var width = RNG$1.getUniformInt(min, max);
          min = options.roomHeight[0];
          max = options.roomHeight[1];
          var height = RNG$1.getUniformInt(min, max);
          var x1 = cx - Math.floor(RNG$1.getUniform() * width);
          var y1 = cy - Math.floor(RNG$1.getUniform() * height);
          var x2 = x1 + width - 1;
          var y2 = y1 + height - 1;
          return new this(x1, y1, x2, y2);
        };
        Room2.createRandom = function createRandom(availWidth, availHeight, options) {
          var min = options.roomWidth[0];
          var max = options.roomWidth[1];
          var width = RNG$1.getUniformInt(min, max);
          min = options.roomHeight[0];
          max = options.roomHeight[1];
          var height = RNG$1.getUniformInt(min, max);
          var left = availWidth - width - 1;
          var top = availHeight - height - 1;
          var x1 = 1 + Math.floor(RNG$1.getUniform() * left);
          var y1 = 1 + Math.floor(RNG$1.getUniform() * top);
          var x2 = x1 + width - 1;
          var y2 = y1 + height - 1;
          return new this(x1, y1, x2, y2);
        };
        var _proto24 = Room2.prototype;
        _proto24.addDoor = function addDoor(x, y) {
          this._doors[x + "," + y] = 1;
          return this;
        };
        _proto24.getDoors = function getDoors(cb) {
          for (var key in this._doors) {
            var parts = key.split(",");
            cb(parseInt(parts[0]), parseInt(parts[1]));
          }
          return this;
        };
        _proto24.clearDoors = function clearDoors() {
          this._doors = {};
          return this;
        };
        _proto24.addDoors = function addDoors(isWallCallback) {
          var left = this._x1 - 1;
          var right = this._x2 + 1;
          var top = this._y1 - 1;
          var bottom = this._y2 + 1;
          for (var x = left; x <= right; x++) {
            for (var y = top; y <= bottom; y++) {
              if (x != left && x != right && y != top && y != bottom) {
                continue;
              }
              if (isWallCallback(x, y)) {
                continue;
              }
              this.addDoor(x, y);
            }
          }
          return this;
        };
        _proto24.debug = function debug() {
          console.log("room", this._x1, this._y1, this._x2, this._y2);
        };
        _proto24.isValid = function isValid(isWallCallback, canBeDugCallback) {
          var left = this._x1 - 1;
          var right = this._x2 + 1;
          var top = this._y1 - 1;
          var bottom = this._y2 + 1;
          for (var x = left; x <= right; x++) {
            for (var y = top; y <= bottom; y++) {
              if (x == left || x == right || y == top || y == bottom) {
                if (!isWallCallback(x, y)) {
                  return false;
                }
              } else {
                if (!canBeDugCallback(x, y)) {
                  return false;
                }
              }
            }
          }
          return true;
        };
        _proto24.create = function create(digCallback) {
          var left = this._x1 - 1;
          var right = this._x2 + 1;
          var top = this._y1 - 1;
          var bottom = this._y2 + 1;
          var value = 0;
          for (var x = left; x <= right; x++) {
            for (var y = top; y <= bottom; y++) {
              if (x + "," + y in this._doors) {
                value = 2;
              } else if (x == left || x == right || y == top || y == bottom) {
                value = 1;
              } else {
                value = 0;
              }
              digCallback(x, y, value);
            }
          }
        };
        _proto24.getCenter = function getCenter() {
          return [Math.round((this._x1 + this._x2) / 2), Math.round((this._y1 + this._y2) / 2)];
        };
        _proto24.getLeft = function getLeft() {
          return this._x1;
        };
        _proto24.getRight = function getRight() {
          return this._x2;
        };
        _proto24.getTop = function getTop() {
          return this._y1;
        };
        _proto24.getBottom = function getBottom() {
          return this._y2;
        };
        return Room2;
      })(Feature);
      var Corridor = /* @__PURE__ */ (function(_Feature2) {
        _inheritsLoose(Corridor2, _Feature2);
        function Corridor2(startX, startY, endX, endY) {
          var _this12;
          _this12 = _Feature2.call(this) || this;
          _this12._startX = startX;
          _this12._startY = startY;
          _this12._endX = endX;
          _this12._endY = endY;
          _this12._endsWithAWall = true;
          return _this12;
        }
        Corridor2.createRandomAt = function createRandomAt(x, y, dx, dy, options) {
          var min = options.corridorLength[0];
          var max = options.corridorLength[1];
          var length = RNG$1.getUniformInt(min, max);
          return new this(x, y, x + dx * length, y + dy * length);
        };
        var _proto25 = Corridor2.prototype;
        _proto25.debug = function debug() {
          console.log("corridor", this._startX, this._startY, this._endX, this._endY);
        };
        _proto25.isValid = function isValid(isWallCallback, canBeDugCallback) {
          var sx = this._startX;
          var sy = this._startY;
          var dx = this._endX - sx;
          var dy = this._endY - sy;
          var length = 1 + Math.max(Math.abs(dx), Math.abs(dy));
          if (dx) {
            dx = dx / Math.abs(dx);
          }
          if (dy) {
            dy = dy / Math.abs(dy);
          }
          var nx = dy;
          var ny = -dx;
          var ok = true;
          for (var i = 0; i < length; i++) {
            var x = sx + i * dx;
            var y = sy + i * dy;
            if (!canBeDugCallback(x, y)) {
              ok = false;
            }
            if (!isWallCallback(x + nx, y + ny)) {
              ok = false;
            }
            if (!isWallCallback(x - nx, y - ny)) {
              ok = false;
            }
            if (!ok) {
              length = i;
              this._endX = x - dx;
              this._endY = y - dy;
              break;
            }
          }
          if (length == 0) {
            return false;
          }
          if (length == 1 && isWallCallback(this._endX + dx, this._endY + dy)) {
            return false;
          }
          var firstCornerBad = !isWallCallback(this._endX + dx + nx, this._endY + dy + ny);
          var secondCornerBad = !isWallCallback(this._endX + dx - nx, this._endY + dy - ny);
          this._endsWithAWall = isWallCallback(this._endX + dx, this._endY + dy);
          if ((firstCornerBad || secondCornerBad) && this._endsWithAWall) {
            return false;
          }
          return true;
        };
        _proto25.create = function create(digCallback) {
          var sx = this._startX;
          var sy = this._startY;
          var dx = this._endX - sx;
          var dy = this._endY - sy;
          var length = 1 + Math.max(Math.abs(dx), Math.abs(dy));
          if (dx) {
            dx = dx / Math.abs(dx);
          }
          if (dy) {
            dy = dy / Math.abs(dy);
          }
          for (var i = 0; i < length; i++) {
            var x = sx + i * dx;
            var y = sy + i * dy;
            digCallback(x, y, 0);
          }
          return true;
        };
        _proto25.createPriorityWalls = function createPriorityWalls(priorityWallCallback) {
          if (!this._endsWithAWall) {
            return;
          }
          var sx = this._startX;
          var sy = this._startY;
          var dx = this._endX - sx;
          var dy = this._endY - sy;
          if (dx) {
            dx = dx / Math.abs(dx);
          }
          if (dy) {
            dy = dy / Math.abs(dy);
          }
          var nx = dy;
          var ny = -dx;
          priorityWallCallback(this._endX + dx, this._endY + dy);
          priorityWallCallback(this._endX + nx, this._endY + ny);
          priorityWallCallback(this._endX - nx, this._endY - ny);
        };
        return Corridor2;
      })(Feature);
      var Uniform = /* @__PURE__ */ (function(_Dungeon) {
        _inheritsLoose(Uniform2, _Dungeon);
        function Uniform2(width, height, options) {
          var _this13;
          _this13 = _Dungeon.call(this, width, height) || this;
          _this13._options = {
            roomWidth: [3, 9],
            roomHeight: [3, 5],
            roomDugPercentage: 0.1,
            timeLimit: 1e3
            /* we stop after this much time has passed (msec) */
          };
          Object.assign(_this13._options, options);
          _this13._map = [];
          _this13._dug = 0;
          _this13._roomAttempts = 20;
          _this13._corridorAttempts = 20;
          _this13._connected = [];
          _this13._unconnected = [];
          _this13._digCallback = _this13._digCallback.bind(_assertThisInitialized(_this13));
          _this13._canBeDugCallback = _this13._canBeDugCallback.bind(_assertThisInitialized(_this13));
          _this13._isWallCallback = _this13._isWallCallback.bind(_assertThisInitialized(_this13));
          return _this13;
        }
        var _proto26 = Uniform2.prototype;
        _proto26.create = function create(callback) {
          var t1 = Date.now();
          while (1) {
            var t2 = Date.now();
            if (t2 - t1 > this._options.timeLimit) {
              return null;
            }
            this._map = this._fillMap(1);
            this._dug = 0;
            this._rooms = [];
            this._unconnected = [];
            this._generateRooms();
            if (this._rooms.length < 2) {
              continue;
            }
            if (this._generateCorridors()) {
              break;
            }
          }
          if (callback) {
            for (var i = 0; i < this._width; i++) {
              for (var j = 0; j < this._height; j++) {
                callback(i, j, this._map[i][j]);
              }
            }
          }
          return this;
        };
        _proto26._generateRooms = function _generateRooms() {
          var w = this._width - 2;
          var h = this._height - 2;
          var room;
          do {
            room = this._generateRoom();
            if (this._dug / (w * h) > this._options.roomDugPercentage) {
              break;
            }
          } while (room);
        };
        _proto26._generateRoom = function _generateRoom() {
          var count = 0;
          while (count < this._roomAttempts) {
            count++;
            var room = Room.createRandom(this._width, this._height, this._options);
            if (!room.isValid(this._isWallCallback, this._canBeDugCallback)) {
              continue;
            }
            room.create(this._digCallback);
            this._rooms.push(room);
            return room;
          }
          return null;
        };
        _proto26._generateCorridors = function _generateCorridors() {
          var cnt = 0;
          while (cnt < this._corridorAttempts) {
            cnt++;
            this._corridors = [];
            this._map = this._fillMap(1);
            for (var i = 0; i < this._rooms.length; i++) {
              var room = this._rooms[i];
              room.clearDoors();
              room.create(this._digCallback);
            }
            this._unconnected = RNG$1.shuffle(this._rooms.slice());
            this._connected = [];
            if (this._unconnected.length) {
              this._connected.push(this._unconnected.pop());
            }
            while (1) {
              var connected = RNG$1.getItem(this._connected);
              if (!connected) {
                break;
              }
              var room1 = this._closestRoom(this._unconnected, connected);
              if (!room1) {
                break;
              }
              var room2 = this._closestRoom(this._connected, room1);
              if (!room2) {
                break;
              }
              var ok = this._connectRooms(room1, room2);
              if (!ok) {
                break;
              }
              if (!this._unconnected.length) {
                return true;
              }
            }
          }
          return false;
        };
        _proto26._closestRoom = function _closestRoom(rooms, room) {
          var dist = Infinity;
          var center = room.getCenter();
          var result = null;
          for (var i = 0; i < rooms.length; i++) {
            var r = rooms[i];
            var c = r.getCenter();
            var dx = c[0] - center[0];
            var dy = c[1] - center[1];
            var d = dx * dx + dy * dy;
            if (d < dist) {
              dist = d;
              result = r;
            }
          }
          return result;
        };
        _proto26._connectRooms = function _connectRooms(room1, room2) {
          var center1 = room1.getCenter();
          var center2 = room2.getCenter();
          var diffX = center2[0] - center1[0];
          var diffY = center2[1] - center1[1];
          var start;
          var end;
          var dirIndex1, dirIndex2, min, max, index2;
          if (Math.abs(diffX) < Math.abs(diffY)) {
            dirIndex1 = diffY > 0 ? 2 : 0;
            dirIndex2 = (dirIndex1 + 2) % 4;
            min = room2.getLeft();
            max = room2.getRight();
            index2 = 0;
          } else {
            dirIndex1 = diffX > 0 ? 1 : 3;
            dirIndex2 = (dirIndex1 + 2) % 4;
            min = room2.getTop();
            max = room2.getBottom();
            index2 = 1;
          }
          start = this._placeInWall(room1, dirIndex1);
          if (!start) {
            return false;
          }
          if (start[index2] >= min && start[index2] <= max) {
            end = start.slice();
            var value = 0;
            switch (dirIndex2) {
              case 0:
                value = room2.getTop() - 1;
                break;
              case 1:
                value = room2.getRight() + 1;
                break;
              case 2:
                value = room2.getBottom() + 1;
                break;
              case 3:
                value = room2.getLeft() - 1;
                break;
            }
            end[(index2 + 1) % 2] = value;
            this._digLine([start, end]);
          } else if (start[index2] < min - 1 || start[index2] > max + 1) {
            var diff = start[index2] - center2[index2];
            var rotation = 0;
            switch (dirIndex2) {
              case 0:
              case 1:
                rotation = diff < 0 ? 3 : 1;
                break;
              case 2:
              case 3:
                rotation = diff < 0 ? 1 : 3;
                break;
            }
            dirIndex2 = (dirIndex2 + rotation) % 4;
            end = this._placeInWall(room2, dirIndex2);
            if (!end) {
              return false;
            }
            var mid = [0, 0];
            mid[index2] = start[index2];
            var index22 = (index2 + 1) % 2;
            mid[index22] = end[index22];
            this._digLine([start, mid, end]);
          } else {
            var _index4 = (index2 + 1) % 2;
            end = this._placeInWall(room2, dirIndex2);
            if (!end) {
              return false;
            }
            var _mid = Math.round((end[_index4] + start[_index4]) / 2);
            var mid1 = [0, 0];
            var mid2 = [0, 0];
            mid1[index2] = start[index2];
            mid1[_index4] = _mid;
            mid2[index2] = end[index2];
            mid2[_index4] = _mid;
            this._digLine([start, mid1, mid2, end]);
          }
          room1.addDoor(start[0], start[1]);
          room2.addDoor(end[0], end[1]);
          index2 = this._unconnected.indexOf(room1);
          if (index2 != -1) {
            this._unconnected.splice(index2, 1);
            this._connected.push(room1);
          }
          index2 = this._unconnected.indexOf(room2);
          if (index2 != -1) {
            this._unconnected.splice(index2, 1);
            this._connected.push(room2);
          }
          return true;
        };
        _proto26._placeInWall = function _placeInWall(room, dirIndex) {
          var start = [0, 0];
          var dir = [0, 0];
          var length = 0;
          switch (dirIndex) {
            case 0:
              dir = [1, 0];
              start = [room.getLeft(), room.getTop() - 1];
              length = room.getRight() - room.getLeft() + 1;
              break;
            case 1:
              dir = [0, 1];
              start = [room.getRight() + 1, room.getTop()];
              length = room.getBottom() - room.getTop() + 1;
              break;
            case 2:
              dir = [1, 0];
              start = [room.getLeft(), room.getBottom() + 1];
              length = room.getRight() - room.getLeft() + 1;
              break;
            case 3:
              dir = [0, 1];
              start = [room.getLeft() - 1, room.getTop()];
              length = room.getBottom() - room.getTop() + 1;
              break;
          }
          var avail = [];
          var lastBadIndex = -2;
          for (var i = 0; i < length; i++) {
            var x = start[0] + i * dir[0];
            var y = start[1] + i * dir[1];
            avail.push(null);
            var isWall = this._map[x][y] == 1;
            if (isWall) {
              if (lastBadIndex != i - 1) {
                avail[i] = [x, y];
              }
            } else {
              lastBadIndex = i;
              if (i) {
                avail[i - 1] = null;
              }
            }
          }
          for (var _i3 = avail.length - 1; _i3 >= 0; _i3--) {
            if (!avail[_i3]) {
              avail.splice(_i3, 1);
            }
          }
          return avail.length ? RNG$1.getItem(avail) : null;
        };
        _proto26._digLine = function _digLine(points) {
          for (var i = 1; i < points.length; i++) {
            var start = points[i - 1];
            var end = points[i];
            var corridor = new Corridor(start[0], start[1], end[0], end[1]);
            corridor.create(this._digCallback);
            this._corridors.push(corridor);
          }
        };
        _proto26._digCallback = function _digCallback(x, y, value) {
          this._map[x][y] = value;
          if (value == 0) {
            this._dug++;
          }
        };
        _proto26._isWallCallback = function _isWallCallback(x, y) {
          if (x < 0 || y < 0 || x >= this._width || y >= this._height) {
            return false;
          }
          return this._map[x][y] == 1;
        };
        _proto26._canBeDugCallback = function _canBeDugCallback(x, y) {
          if (x < 1 || y < 1 || x + 1 >= this._width || y + 1 >= this._height) {
            return false;
          }
          return this._map[x][y] == 1;
        };
        return Uniform2;
      })(Dungeon);
      var Cellular = /* @__PURE__ */ (function(_Map3) {
        _inheritsLoose(Cellular2, _Map3);
        function Cellular2(width, height, options) {
          var _this14;
          if (options === void 0) {
            options = {};
          }
          _this14 = _Map3.call(this, width, height) || this;
          _this14._options = {
            born: [5, 6, 7, 8],
            survive: [4, 5, 6, 7, 8],
            topology: 8
          };
          _this14.setOptions(options);
          _this14._dirs = DIRS[_this14._options.topology];
          _this14._map = _this14._fillMap(0);
          return _this14;
        }
        var _proto27 = Cellular2.prototype;
        _proto27.randomize = function randomize2(probability) {
          for (var i = 0; i < this._width; i++) {
            for (var j = 0; j < this._height; j++) {
              this._map[i][j] = RNG$1.getUniform() < probability ? 1 : 0;
            }
          }
          return this;
        };
        _proto27.setOptions = function setOptions(options) {
          Object.assign(this._options, options);
        };
        _proto27.set = function set(x, y, value) {
          this._map[x][y] = value;
        };
        _proto27.create = function create(callback) {
          var newMap = this._fillMap(0);
          var born = this._options.born;
          var survive = this._options.survive;
          for (var j = 0; j < this._height; j++) {
            var widthStep = 1;
            var widthStart = 0;
            if (this._options.topology == 6) {
              widthStep = 2;
              widthStart = j % 2;
            }
            for (var i = widthStart; i < this._width; i += widthStep) {
              var cur = this._map[i][j];
              var ncount = this._getNeighbors(i, j);
              if (cur && survive.indexOf(ncount) != -1) {
                newMap[i][j] = 1;
              } else if (!cur && born.indexOf(ncount) != -1) {
                newMap[i][j] = 1;
              }
            }
          }
          this._map = newMap;
          callback && this._serviceCallback(callback);
        };
        _proto27._serviceCallback = function _serviceCallback(callback) {
          for (var j = 0; j < this._height; j++) {
            var widthStep = 1;
            var widthStart = 0;
            if (this._options.topology == 6) {
              widthStep = 2;
              widthStart = j % 2;
            }
            for (var i = widthStart; i < this._width; i += widthStep) {
              callback(i, j, this._map[i][j]);
            }
          }
        };
        _proto27._getNeighbors = function _getNeighbors(cx, cy) {
          var result = 0;
          for (var i = 0; i < this._dirs.length; i++) {
            var dir = this._dirs[i];
            var x = cx + dir[0];
            var y = cy + dir[1];
            if (x < 0 || x >= this._width || y < 0 || y >= this._height) {
              continue;
            }
            result += this._map[x][y] == 1 ? 1 : 0;
          }
          return result;
        };
        _proto27.connect = function connect(callback, value, connectionCallback) {
          if (!value) value = 0;
          var allFreeSpace = [];
          var notConnected = {};
          var widthStep = 1;
          var widthStarts = [0, 0];
          if (this._options.topology == 6) {
            widthStep = 2;
            widthStarts = [0, 1];
          }
          for (var y = 0; y < this._height; y++) {
            for (var x = widthStarts[y % 2]; x < this._width; x += widthStep) {
              if (this._freeSpace(x, y, value)) {
                var p = [x, y];
                notConnected[this._pointKey(p)] = p;
                allFreeSpace.push([x, y]);
              }
            }
          }
          var start = allFreeSpace[RNG$1.getUniformInt(0, allFreeSpace.length - 1)];
          var key = this._pointKey(start);
          var connected = {};
          connected[key] = start;
          delete notConnected[key];
          this._findConnected(connected, notConnected, [start], false, value);
          while (Object.keys(notConnected).length > 0) {
            var _p = this._getFromTo(connected, notConnected);
            var from = _p[0];
            var to = _p[1];
            var local = {};
            local[this._pointKey(from)] = from;
            this._findConnected(local, notConnected, [from], true, value);
            var tunnelFn = this._options.topology == 6 ? this._tunnelToConnected6 : this._tunnelToConnected;
            tunnelFn.call(this, to, from, connected, notConnected, value, connectionCallback);
            for (var k in local) {
              var pp = local[k];
              this._map[pp[0]][pp[1]] = value;
              connected[k] = pp;
              delete notConnected[k];
            }
          }
          callback && this._serviceCallback(callback);
        };
        _proto27._getFromTo = function _getFromTo(connected, notConnected) {
          var from = [0, 0], to = [0, 0], d;
          var connectedKeys = Object.keys(connected);
          var notConnectedKeys = Object.keys(notConnected);
          for (var i = 0; i < 5; i++) {
            if (connectedKeys.length < notConnectedKeys.length) {
              var keys = connectedKeys;
              to = connected[keys[RNG$1.getUniformInt(0, keys.length - 1)]];
              from = this._getClosest(to, notConnected);
            } else {
              var _keys = notConnectedKeys;
              from = notConnected[_keys[RNG$1.getUniformInt(0, _keys.length - 1)]];
              to = this._getClosest(from, connected);
            }
            d = (from[0] - to[0]) * (from[0] - to[0]) + (from[1] - to[1]) * (from[1] - to[1]);
            if (d < 64) {
              break;
            }
          }
          return [from, to];
        };
        _proto27._getClosest = function _getClosest(point, space) {
          var minPoint = null;
          var minDist = null;
          for (var k in space) {
            var p = space[k];
            var d = (p[0] - point[0]) * (p[0] - point[0]) + (p[1] - point[1]) * (p[1] - point[1]);
            if (minDist == null || d < minDist) {
              minDist = d;
              minPoint = p;
            }
          }
          return minPoint;
        };
        _proto27._findConnected = function _findConnected(connected, notConnected, stack2, keepNotConnected, value) {
          while (stack2.length > 0) {
            var p = stack2.splice(0, 1)[0];
            var tests = void 0;
            if (this._options.topology == 6) {
              tests = [[p[0] + 2, p[1]], [p[0] + 1, p[1] - 1], [p[0] - 1, p[1] - 1], [p[0] - 2, p[1]], [p[0] - 1, p[1] + 1], [p[0] + 1, p[1] + 1]];
            } else {
              tests = [[p[0] + 1, p[1]], [p[0] - 1, p[1]], [p[0], p[1] + 1], [p[0], p[1] - 1]];
            }
            for (var i = 0; i < tests.length; i++) {
              var key = this._pointKey(tests[i]);
              if (connected[key] == null && this._freeSpace(tests[i][0], tests[i][1], value)) {
                connected[key] = tests[i];
                if (!keepNotConnected) {
                  delete notConnected[key];
                }
                stack2.push(tests[i]);
              }
            }
          }
        };
        _proto27._tunnelToConnected = function _tunnelToConnected(to, from, connected, notConnected, value, connectionCallback) {
          var a, b;
          if (from[0] < to[0]) {
            a = from;
            b = to;
          } else {
            a = to;
            b = from;
          }
          for (var xx = a[0]; xx <= b[0]; xx++) {
            this._map[xx][a[1]] = value;
            var p = [xx, a[1]];
            var pkey = this._pointKey(p);
            connected[pkey] = p;
            delete notConnected[pkey];
          }
          if (connectionCallback && a[0] < b[0]) {
            connectionCallback(a, [b[0], a[1]]);
          }
          var x = b[0];
          if (from[1] < to[1]) {
            a = from;
            b = to;
          } else {
            a = to;
            b = from;
          }
          for (var yy = a[1]; yy < b[1]; yy++) {
            this._map[x][yy] = value;
            var _p2 = [x, yy];
            var _pkey = this._pointKey(_p2);
            connected[_pkey] = _p2;
            delete notConnected[_pkey];
          }
          if (connectionCallback && a[1] < b[1]) {
            connectionCallback([b[0], a[1]], [b[0], b[1]]);
          }
        };
        _proto27._tunnelToConnected6 = function _tunnelToConnected6(to, from, connected, notConnected, value, connectionCallback) {
          var a, b;
          if (from[0] < to[0]) {
            a = from;
            b = to;
          } else {
            a = to;
            b = from;
          }
          var xx = a[0];
          var yy = a[1];
          while (!(xx == b[0] && yy == b[1])) {
            var stepWidth = 2;
            if (yy < b[1]) {
              yy++;
              stepWidth = 1;
            } else if (yy > b[1]) {
              yy--;
              stepWidth = 1;
            }
            if (xx < b[0]) {
              xx += stepWidth;
            } else if (xx > b[0]) {
              xx -= stepWidth;
            } else if (b[1] % 2) {
              xx -= stepWidth;
            } else {
              xx += stepWidth;
            }
            this._map[xx][yy] = value;
            var p = [xx, yy];
            var pkey = this._pointKey(p);
            connected[pkey] = p;
            delete notConnected[pkey];
          }
          if (connectionCallback) {
            connectionCallback(from, to);
          }
        };
        _proto27._freeSpace = function _freeSpace(x, y, value) {
          return x >= 0 && x < this._width && y >= 0 && y < this._height && this._map[x][y] == value;
        };
        _proto27._pointKey = function _pointKey(p) {
          return p[0] + "." + p[1];
        };
        return Cellular2;
      })(Map2);
      var FEATURES = {
        "room": Room,
        "corridor": Corridor
      };
      var Digger = /* @__PURE__ */ (function(_Dungeon2) {
        _inheritsLoose(Digger2, _Dungeon2);
        function Digger2(width, height, options) {
          var _this15;
          if (options === void 0) {
            options = {};
          }
          _this15 = _Dungeon2.call(this, width, height) || this;
          _this15._options = Object.assign({
            roomWidth: [3, 9],
            roomHeight: [3, 5],
            corridorLength: [3, 10],
            dugPercentage: 0.2,
            timeLimit: 1e3
            /* we stop after this much time has passed (msec) */
          }, options);
          _this15._features = {
            "room": 4,
            "corridor": 4
          };
          _this15._map = [];
          _this15._featureAttempts = 20;
          _this15._walls = {};
          _this15._dug = 0;
          _this15._digCallback = _this15._digCallback.bind(_assertThisInitialized(_this15));
          _this15._canBeDugCallback = _this15._canBeDugCallback.bind(_assertThisInitialized(_this15));
          _this15._isWallCallback = _this15._isWallCallback.bind(_assertThisInitialized(_this15));
          _this15._priorityWallCallback = _this15._priorityWallCallback.bind(_assertThisInitialized(_this15));
          return _this15;
        }
        var _proto28 = Digger2.prototype;
        _proto28.create = function create(callback) {
          this._rooms = [];
          this._corridors = [];
          this._map = this._fillMap(1);
          this._walls = {};
          this._dug = 0;
          var area = (this._width - 2) * (this._height - 2);
          this._firstRoom();
          var t1 = Date.now();
          var priorityWalls;
          do {
            priorityWalls = 0;
            var t2 = Date.now();
            if (t2 - t1 > this._options.timeLimit) {
              break;
            }
            var wall = this._findWall();
            if (!wall) {
              break;
            }
            var parts = wall.split(",");
            var x = parseInt(parts[0]);
            var y = parseInt(parts[1]);
            var dir = this._getDiggingDirection(x, y);
            if (!dir) {
              continue;
            }
            var featureAttempts = 0;
            do {
              featureAttempts++;
              if (this._tryFeature(x, y, dir[0], dir[1])) {
                this._removeSurroundingWalls(x, y);
                this._removeSurroundingWalls(x - dir[0], y - dir[1]);
                break;
              }
            } while (featureAttempts < this._featureAttempts);
            for (var id in this._walls) {
              if (this._walls[id] > 1) {
                priorityWalls++;
              }
            }
          } while (this._dug / area < this._options.dugPercentage || priorityWalls);
          this._addDoors();
          if (callback) {
            for (var i = 0; i < this._width; i++) {
              for (var j = 0; j < this._height; j++) {
                callback(i, j, this._map[i][j]);
              }
            }
          }
          this._walls = {};
          this._map = [];
          return this;
        };
        _proto28._digCallback = function _digCallback(x, y, value) {
          if (value == 0 || value == 2) {
            this._map[x][y] = 0;
            this._dug++;
          } else {
            this._walls[x + "," + y] = 1;
          }
        };
        _proto28._isWallCallback = function _isWallCallback(x, y) {
          if (x < 0 || y < 0 || x >= this._width || y >= this._height) {
            return false;
          }
          return this._map[x][y] == 1;
        };
        _proto28._canBeDugCallback = function _canBeDugCallback(x, y) {
          if (x < 1 || y < 1 || x + 1 >= this._width || y + 1 >= this._height) {
            return false;
          }
          return this._map[x][y] == 1;
        };
        _proto28._priorityWallCallback = function _priorityWallCallback(x, y) {
          this._walls[x + "," + y] = 2;
        };
        _proto28._firstRoom = function _firstRoom() {
          var cx = Math.floor(this._width / 2);
          var cy = Math.floor(this._height / 2);
          var room = Room.createRandomCenter(cx, cy, this._options);
          this._rooms.push(room);
          room.create(this._digCallback);
        };
        _proto28._findWall = function _findWall() {
          var prio1 = [];
          var prio2 = [];
          for (var _id2 in this._walls) {
            var prio = this._walls[_id2];
            if (prio == 2) {
              prio2.push(_id2);
            } else {
              prio1.push(_id2);
            }
          }
          var arr = prio2.length ? prio2 : prio1;
          if (!arr.length) {
            return null;
          }
          var id = RNG$1.getItem(arr.sort());
          delete this._walls[id];
          return id;
        };
        _proto28._tryFeature = function _tryFeature(x, y, dx, dy) {
          var featureName = RNG$1.getWeightedValue(this._features);
          var ctor = FEATURES[featureName];
          var feature = ctor.createRandomAt(x, y, dx, dy, this._options);
          if (!feature.isValid(this._isWallCallback, this._canBeDugCallback)) {
            return false;
          }
          feature.create(this._digCallback);
          if (feature instanceof Room) {
            this._rooms.push(feature);
          }
          if (feature instanceof Corridor) {
            feature.createPriorityWalls(this._priorityWallCallback);
            this._corridors.push(feature);
          }
          return true;
        };
        _proto28._removeSurroundingWalls = function _removeSurroundingWalls(cx, cy) {
          var deltas = DIRS[4];
          for (var i = 0; i < deltas.length; i++) {
            var delta = deltas[i];
            var x = cx + delta[0];
            var y = cy + delta[1];
            delete this._walls[x + "," + y];
            x = cx + 2 * delta[0];
            y = cy + 2 * delta[1];
            delete this._walls[x + "," + y];
          }
        };
        _proto28._getDiggingDirection = function _getDiggingDirection(cx, cy) {
          if (cx <= 0 || cy <= 0 || cx >= this._width - 1 || cy >= this._height - 1) {
            return null;
          }
          var result = null;
          var deltas = DIRS[4];
          for (var i = 0; i < deltas.length; i++) {
            var delta = deltas[i];
            var x = cx + delta[0];
            var y = cy + delta[1];
            if (!this._map[x][y]) {
              if (result) {
                return null;
              }
              result = delta;
            }
          }
          if (!result) {
            return null;
          }
          return [-result[0], -result[1]];
        };
        _proto28._addDoors = function _addDoors() {
          var data = this._map;
          function isWallCallback(x, y) {
            return data[x][y] == 1;
          }
          for (var i = 0; i < this._rooms.length; i++) {
            var room = this._rooms[i];
            room.clearDoors();
            room.addDoors(isWallCallback);
          }
        };
        return Digger2;
      })(Dungeon);
      function addToList(i, L, R) {
        R[L[i + 1]] = R[i];
        L[R[i]] = L[i + 1];
        R[i] = i + 1;
        L[i + 1] = i;
      }
      function removeFromList(i, L, R) {
        R[L[i]] = R[i];
        L[R[i]] = L[i];
        R[i] = i;
        L[i] = i;
      }
      var EllerMaze = /* @__PURE__ */ (function(_Map4) {
        _inheritsLoose(EllerMaze2, _Map4);
        function EllerMaze2() {
          return _Map4.apply(this, arguments) || this;
        }
        var _proto29 = EllerMaze2.prototype;
        _proto29.create = function create(callback) {
          var map = this._fillMap(1);
          var w = Math.ceil((this._width - 2) / 2);
          var rand = 9 / 24;
          var L = [];
          var R = [];
          for (var i = 0; i < w; i++) {
            L.push(i);
            R.push(i);
          }
          L.push(w - 1);
          var j;
          for (j = 1; j + 3 < this._height; j += 2) {
            for (var _i4 = 0; _i4 < w; _i4++) {
              var x = 2 * _i4 + 1;
              var y = j;
              map[x][y] = 0;
              if (_i4 != L[_i4 + 1] && RNG$1.getUniform() > rand) {
                addToList(_i4, L, R);
                map[x + 1][y] = 0;
              }
              if (_i4 != L[_i4] && RNG$1.getUniform() > rand) {
                removeFromList(_i4, L, R);
              } else {
                map[x][y + 1] = 0;
              }
            }
          }
          for (var _i5 = 0; _i5 < w; _i5++) {
            var _x2 = 2 * _i5 + 1;
            var _y2 = j;
            map[_x2][_y2] = 0;
            if (_i5 != L[_i5 + 1] && (_i5 == L[_i5] || RNG$1.getUniform() > rand)) {
              addToList(_i5, L, R);
              map[_x2 + 1][_y2] = 0;
            }
            removeFromList(_i5, L, R);
          }
          for (var _i6 = 0; _i6 < this._width; _i6++) {
            for (var _j = 0; _j < this._height; _j++) {
              callback(_i6, _j, map[_i6][_j]);
            }
          }
          return this;
        };
        return EllerMaze2;
      })(Map2);
      var DividedMaze = /* @__PURE__ */ (function(_Map5) {
        _inheritsLoose(DividedMaze2, _Map5);
        function DividedMaze2() {
          var _this16;
          _this16 = _Map5.apply(this, arguments) || this;
          _this16._stack = [];
          _this16._map = [];
          return _this16;
        }
        var _proto30 = DividedMaze2.prototype;
        _proto30.create = function create(callback) {
          var w = this._width;
          var h = this._height;
          this._map = [];
          for (var i = 0; i < w; i++) {
            this._map.push([]);
            for (var j = 0; j < h; j++) {
              var border = i == 0 || j == 0 || i + 1 == w || j + 1 == h;
              this._map[i].push(border ? 1 : 0);
            }
          }
          this._stack = [[1, 1, w - 2, h - 2]];
          this._process();
          for (var _i7 = 0; _i7 < w; _i7++) {
            for (var _j2 = 0; _j2 < h; _j2++) {
              callback(_i7, _j2, this._map[_i7][_j2]);
            }
          }
          this._map = [];
          return this;
        };
        _proto30._process = function _process() {
          while (this._stack.length) {
            var room = this._stack.shift();
            this._partitionRoom(room);
          }
        };
        _proto30._partitionRoom = function _partitionRoom(room) {
          var availX = [];
          var availY = [];
          for (var i = room[0] + 1; i < room[2]; i++) {
            var top = this._map[i][room[1] - 1];
            var bottom = this._map[i][room[3] + 1];
            if (top && bottom && !(i % 2)) {
              availX.push(i);
            }
          }
          for (var j = room[1] + 1; j < room[3]; j++) {
            var left = this._map[room[0] - 1][j];
            var right = this._map[room[2] + 1][j];
            if (left && right && !(j % 2)) {
              availY.push(j);
            }
          }
          if (!availX.length || !availY.length) {
            return;
          }
          var x = RNG$1.getItem(availX);
          var y = RNG$1.getItem(availY);
          this._map[x][y] = 1;
          var walls = [];
          var w = [];
          walls.push(w);
          for (var _i8 = room[0]; _i8 < x; _i8++) {
            this._map[_i8][y] = 1;
            if (_i8 % 2) w.push([_i8, y]);
          }
          w = [];
          walls.push(w);
          for (var _i9 = x + 1; _i9 <= room[2]; _i9++) {
            this._map[_i9][y] = 1;
            if (_i9 % 2) w.push([_i9, y]);
          }
          w = [];
          walls.push(w);
          for (var _j3 = room[1]; _j3 < y; _j3++) {
            this._map[x][_j3] = 1;
            if (_j3 % 2) w.push([x, _j3]);
          }
          w = [];
          walls.push(w);
          for (var _j4 = y + 1; _j4 <= room[3]; _j4++) {
            this._map[x][_j4] = 1;
            if (_j4 % 2) w.push([x, _j4]);
          }
          var solid = RNG$1.getItem(walls);
          for (var _i10 = 0; _i10 < walls.length; _i10++) {
            var _w = walls[_i10];
            if (_w == solid) {
              continue;
            }
            var hole = RNG$1.getItem(_w);
            this._map[hole[0]][hole[1]] = 0;
          }
          this._stack.push([room[0], room[1], x - 1, y - 1]);
          this._stack.push([x + 1, room[1], room[2], y - 1]);
          this._stack.push([room[0], y + 1, x - 1, room[3]]);
          this._stack.push([x + 1, y + 1, room[2], room[3]]);
        };
        return DividedMaze2;
      })(Map2);
      var IceyMaze = /* @__PURE__ */ (function(_Map6) {
        _inheritsLoose(IceyMaze2, _Map6);
        function IceyMaze2(width, height, regularity) {
          var _this17;
          if (regularity === void 0) {
            regularity = 0;
          }
          _this17 = _Map6.call(this, width, height) || this;
          _this17._regularity = regularity;
          _this17._map = [];
          return _this17;
        }
        var _proto31 = IceyMaze2.prototype;
        _proto31.create = function create(callback) {
          var width = this._width;
          var height = this._height;
          var map = this._fillMap(1);
          width -= width % 2 ? 1 : 2;
          height -= height % 2 ? 1 : 2;
          var cx = 0;
          var cy = 0;
          var nx = 0;
          var ny = 0;
          var done = 0;
          var blocked = false;
          var dirs = [[0, 0], [0, 0], [0, 0], [0, 0]];
          do {
            cx = 1 + 2 * Math.floor(RNG$1.getUniform() * (width - 1) / 2);
            cy = 1 + 2 * Math.floor(RNG$1.getUniform() * (height - 1) / 2);
            if (!done) {
              map[cx][cy] = 0;
            }
            if (!map[cx][cy]) {
              this._randomize(dirs);
              do {
                if (Math.floor(RNG$1.getUniform() * (this._regularity + 1)) == 0) {
                  this._randomize(dirs);
                }
                blocked = true;
                for (var i = 0; i < 4; i++) {
                  nx = cx + dirs[i][0] * 2;
                  ny = cy + dirs[i][1] * 2;
                  if (this._isFree(map, nx, ny, width, height)) {
                    map[nx][ny] = 0;
                    map[cx + dirs[i][0]][cy + dirs[i][1]] = 0;
                    cx = nx;
                    cy = ny;
                    blocked = false;
                    done++;
                    break;
                  }
                }
              } while (!blocked);
            }
          } while (done + 1 < width * height / 4);
          for (var _i11 = 0; _i11 < this._width; _i11++) {
            for (var j = 0; j < this._height; j++) {
              callback(_i11, j, map[_i11][j]);
            }
          }
          this._map = [];
          return this;
        };
        _proto31._randomize = function _randomize(dirs) {
          for (var i = 0; i < 4; i++) {
            dirs[i][0] = 0;
            dirs[i][1] = 0;
          }
          switch (Math.floor(RNG$1.getUniform() * 4)) {
            case 0:
              dirs[0][0] = -1;
              dirs[1][0] = 1;
              dirs[2][1] = -1;
              dirs[3][1] = 1;
              break;
            case 1:
              dirs[3][0] = -1;
              dirs[2][0] = 1;
              dirs[1][1] = -1;
              dirs[0][1] = 1;
              break;
            case 2:
              dirs[2][0] = -1;
              dirs[3][0] = 1;
              dirs[0][1] = -1;
              dirs[1][1] = 1;
              break;
            case 3:
              dirs[1][0] = -1;
              dirs[0][0] = 1;
              dirs[3][1] = -1;
              dirs[2][1] = 1;
              break;
          }
        };
        _proto31._isFree = function _isFree(map, x, y, width, height) {
          if (x < 1 || y < 1 || x >= width || y >= height) {
            return false;
          }
          return map[x][y];
        };
        return IceyMaze2;
      })(Map2);
      var Rogue = /* @__PURE__ */ (function(_Map7) {
        _inheritsLoose(Rogue2, _Map7);
        function Rogue2(width, height, options) {
          var _this18;
          _this18 = _Map7.call(this, width, height) || this;
          _this18.map = [];
          _this18.rooms = [];
          _this18.connectedCells = [];
          options = Object.assign({
            cellWidth: 3,
            cellHeight: 3
            //     ie. as an array with min-max values for each direction....
          }, options);
          if (!options.hasOwnProperty("roomWidth")) {
            options["roomWidth"] = _this18._calculateRoomSize(_this18._width, options["cellWidth"]);
          }
          if (!options.hasOwnProperty("roomHeight")) {
            options["roomHeight"] = _this18._calculateRoomSize(_this18._height, options["cellHeight"]);
          }
          _this18._options = options;
          return _this18;
        }
        var _proto32 = Rogue2.prototype;
        _proto32.create = function create(callback) {
          this.map = this._fillMap(1);
          this.rooms = [];
          this.connectedCells = [];
          this._initRooms();
          this._connectRooms();
          this._connectUnconnectedRooms();
          this._createRandomRoomConnections();
          this._createRooms();
          this._createCorridors();
          if (callback) {
            for (var i = 0; i < this._width; i++) {
              for (var j = 0; j < this._height; j++) {
                callback(i, j, this.map[i][j]);
              }
            }
          }
          return this;
        };
        _proto32._calculateRoomSize = function _calculateRoomSize(size, cell) {
          var max = Math.floor(size / cell * 0.8);
          var min = Math.floor(size / cell * 0.25);
          if (min < 2) {
            min = 2;
          }
          if (max < 2) {
            max = 2;
          }
          return [min, max];
        };
        _proto32._initRooms = function _initRooms() {
          for (var i = 0; i < this._options.cellWidth; i++) {
            this.rooms.push([]);
            for (var j = 0; j < this._options.cellHeight; j++) {
              this.rooms[i].push({
                "x": 0,
                "y": 0,
                "width": 0,
                "height": 0,
                "connections": [],
                "cellx": i,
                "celly": j
              });
            }
          }
        };
        _proto32._connectRooms = function _connectRooms() {
          var cgx = RNG$1.getUniformInt(0, this._options.cellWidth - 1);
          var cgy = RNG$1.getUniformInt(0, this._options.cellHeight - 1);
          var idx;
          var ncgx;
          var ncgy;
          var found = false;
          var room;
          var otherRoom;
          var dirToCheck;
          do {
            dirToCheck = [0, 2, 4, 6];
            dirToCheck = RNG$1.shuffle(dirToCheck);
            do {
              found = false;
              idx = dirToCheck.pop();
              ncgx = cgx + DIRS[8][idx][0];
              ncgy = cgy + DIRS[8][idx][1];
              if (ncgx < 0 || ncgx >= this._options.cellWidth) {
                continue;
              }
              if (ncgy < 0 || ncgy >= this._options.cellHeight) {
                continue;
              }
              room = this.rooms[cgx][cgy];
              if (room["connections"].length > 0) {
                if (room["connections"][0][0] == ncgx && room["connections"][0][1] == ncgy) {
                  break;
                }
              }
              otherRoom = this.rooms[ncgx][ncgy];
              if (otherRoom["connections"].length == 0) {
                otherRoom["connections"].push([cgx, cgy]);
                this.connectedCells.push([ncgx, ncgy]);
                cgx = ncgx;
                cgy = ncgy;
                found = true;
              }
            } while (dirToCheck.length > 0 && found == false);
          } while (dirToCheck.length > 0);
        };
        _proto32._connectUnconnectedRooms = function _connectUnconnectedRooms() {
          var cw = this._options.cellWidth;
          var ch = this._options.cellHeight;
          this.connectedCells = RNG$1.shuffle(this.connectedCells);
          var room;
          var otherRoom;
          var validRoom;
          for (var i = 0; i < this._options.cellWidth; i++) {
            for (var j = 0; j < this._options.cellHeight; j++) {
              room = this.rooms[i][j];
              if (room["connections"].length == 0) {
                var directions = [0, 2, 4, 6];
                directions = RNG$1.shuffle(directions);
                validRoom = false;
                do {
                  var dirIdx = directions.pop();
                  var newI = i + DIRS[8][dirIdx][0];
                  var newJ = j + DIRS[8][dirIdx][1];
                  if (newI < 0 || newI >= cw || newJ < 0 || newJ >= ch) {
                    continue;
                  }
                  otherRoom = this.rooms[newI][newJ];
                  validRoom = true;
                  if (otherRoom["connections"].length == 0) {
                    break;
                  }
                  for (var k = 0; k < otherRoom["connections"].length; k++) {
                    if (otherRoom["connections"][k][0] == i && otherRoom["connections"][k][1] == j) {
                      validRoom = false;
                      break;
                    }
                  }
                  if (validRoom) {
                    break;
                  }
                } while (directions.length);
                if (validRoom) {
                  room["connections"].push([otherRoom["cellx"], otherRoom["celly"]]);
                } else {
                  console.log("-- Unable to connect room.");
                }
              }
            }
          }
        };
        _proto32._createRandomRoomConnections = function _createRandomRoomConnections() {
        };
        _proto32._createRooms = function _createRooms() {
          var w = this._width;
          var h = this._height;
          var cw = this._options.cellWidth;
          var ch = this._options.cellHeight;
          var cwp = Math.floor(this._width / cw);
          var chp = Math.floor(this._height / ch);
          var roomw;
          var roomh;
          var roomWidth = this._options["roomWidth"];
          var roomHeight = this._options["roomHeight"];
          var sx;
          var sy;
          var otherRoom;
          for (var i = 0; i < cw; i++) {
            for (var j = 0; j < ch; j++) {
              sx = cwp * i;
              sy = chp * j;
              if (sx == 0) {
                sx = 1;
              }
              if (sy == 0) {
                sy = 1;
              }
              roomw = RNG$1.getUniformInt(roomWidth[0], roomWidth[1]);
              roomh = RNG$1.getUniformInt(roomHeight[0], roomHeight[1]);
              if (j > 0) {
                otherRoom = this.rooms[i][j - 1];
                while (sy - (otherRoom["y"] + otherRoom["height"]) < 3) {
                  sy++;
                }
              }
              if (i > 0) {
                otherRoom = this.rooms[i - 1][j];
                while (sx - (otherRoom["x"] + otherRoom["width"]) < 3) {
                  sx++;
                }
              }
              var sxOffset = Math.round(RNG$1.getUniformInt(0, cwp - roomw) / 2);
              var syOffset = Math.round(RNG$1.getUniformInt(0, chp - roomh) / 2);
              while (sx + sxOffset + roomw >= w) {
                if (sxOffset) {
                  sxOffset--;
                } else {
                  roomw--;
                }
              }
              while (sy + syOffset + roomh >= h) {
                if (syOffset) {
                  syOffset--;
                } else {
                  roomh--;
                }
              }
              sx = sx + sxOffset;
              sy = sy + syOffset;
              this.rooms[i][j]["x"] = sx;
              this.rooms[i][j]["y"] = sy;
              this.rooms[i][j]["width"] = roomw;
              this.rooms[i][j]["height"] = roomh;
              for (var ii = sx; ii < sx + roomw; ii++) {
                for (var jj = sy; jj < sy + roomh; jj++) {
                  this.map[ii][jj] = 0;
                }
              }
            }
          }
        };
        _proto32._getWallPosition = function _getWallPosition(aRoom, aDirection) {
          var rx;
          var ry;
          var door;
          if (aDirection == 1 || aDirection == 3) {
            rx = RNG$1.getUniformInt(aRoom["x"] + 1, aRoom["x"] + aRoom["width"] - 2);
            if (aDirection == 1) {
              ry = aRoom["y"] - 2;
              door = ry + 1;
            } else {
              ry = aRoom["y"] + aRoom["height"] + 1;
              door = ry - 1;
            }
            this.map[rx][door] = 0;
          } else {
            ry = RNG$1.getUniformInt(aRoom["y"] + 1, aRoom["y"] + aRoom["height"] - 2);
            if (aDirection == 2) {
              rx = aRoom["x"] + aRoom["width"] + 1;
              door = rx - 1;
            } else {
              rx = aRoom["x"] - 2;
              door = rx + 1;
            }
            this.map[door][ry] = 0;
          }
          return [rx, ry];
        };
        _proto32._drawCorridor = function _drawCorridor(startPosition, endPosition) {
          var xOffset = endPosition[0] - startPosition[0];
          var yOffset = endPosition[1] - startPosition[1];
          var xpos = startPosition[0];
          var ypos = startPosition[1];
          var tempDist;
          var xDir;
          var yDir;
          var move;
          var moves = [];
          var xAbs = Math.abs(xOffset);
          var yAbs = Math.abs(yOffset);
          var percent = RNG$1.getUniform();
          var firstHalf = percent;
          var secondHalf = 1 - percent;
          xDir = xOffset > 0 ? 2 : 6;
          yDir = yOffset > 0 ? 4 : 0;
          if (xAbs < yAbs) {
            tempDist = Math.ceil(yAbs * firstHalf);
            moves.push([yDir, tempDist]);
            moves.push([xDir, xAbs]);
            tempDist = Math.floor(yAbs * secondHalf);
            moves.push([yDir, tempDist]);
          } else {
            tempDist = Math.ceil(xAbs * firstHalf);
            moves.push([xDir, tempDist]);
            moves.push([yDir, yAbs]);
            tempDist = Math.floor(xAbs * secondHalf);
            moves.push([xDir, tempDist]);
          }
          this.map[xpos][ypos] = 0;
          while (moves.length > 0) {
            move = moves.pop();
            while (move[1] > 0) {
              xpos += DIRS[8][move[0]][0];
              ypos += DIRS[8][move[0]][1];
              this.map[xpos][ypos] = 0;
              move[1] = move[1] - 1;
            }
          }
        };
        _proto32._createCorridors = function _createCorridors() {
          var cw = this._options.cellWidth;
          var ch = this._options.cellHeight;
          var room;
          var connection;
          var otherRoom;
          var wall;
          var otherWall;
          for (var i = 0; i < cw; i++) {
            for (var j = 0; j < ch; j++) {
              room = this.rooms[i][j];
              for (var k = 0; k < room["connections"].length; k++) {
                connection = room["connections"][k];
                otherRoom = this.rooms[connection[0]][connection[1]];
                if (otherRoom["cellx"] > room["cellx"]) {
                  wall = 2;
                  otherWall = 4;
                } else if (otherRoom["cellx"] < room["cellx"]) {
                  wall = 4;
                  otherWall = 2;
                } else if (otherRoom["celly"] > room["celly"]) {
                  wall = 3;
                  otherWall = 1;
                } else {
                  wall = 1;
                  otherWall = 3;
                }
                this._drawCorridor(this._getWallPosition(room, wall), this._getWallPosition(otherRoom, otherWall));
              }
            }
          }
        };
        return Rogue2;
      })(Map2);
      var index$2 = {
        Arena,
        Uniform,
        Cellular,
        Digger,
        EllerMaze,
        DividedMaze,
        IceyMaze,
        Rogue
      };
      var Noise = function Noise2() {
      };
      var F2 = 0.5 * (Math.sqrt(3) - 1);
      var G2 = (3 - Math.sqrt(3)) / 6;
      var Simplex = /* @__PURE__ */ (function(_Noise) {
        _inheritsLoose(Simplex2, _Noise);
        function Simplex2(gradients) {
          var _this19;
          if (gradients === void 0) {
            gradients = 256;
          }
          _this19 = _Noise.call(this) || this;
          _this19._gradients = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
          var permutations = [];
          for (var i = 0; i < gradients; i++) {
            permutations.push(i);
          }
          permutations = RNG$1.shuffle(permutations);
          _this19._perms = [];
          _this19._indexes = [];
          for (var _i12 = 0; _i12 < 2 * gradients; _i12++) {
            _this19._perms.push(permutations[_i12 % gradients]);
            _this19._indexes.push(_this19._perms[_i12] % _this19._gradients.length);
          }
          return _this19;
        }
        var _proto33 = Simplex2.prototype;
        _proto33.get = function get(xin, yin) {
          var perms = this._perms;
          var indexes = this._indexes;
          var count = perms.length / 2;
          var n0 = 0, n1 = 0, n2 = 0, gi;
          var s = (xin + yin) * F2;
          var i = Math.floor(xin + s);
          var j = Math.floor(yin + s);
          var t = (i + j) * G2;
          var X0 = i - t;
          var Y0 = j - t;
          var x0 = xin - X0;
          var y0 = yin - Y0;
          var i1, j1;
          if (x0 > y0) {
            i1 = 1;
            j1 = 0;
          } else {
            i1 = 0;
            j1 = 1;
          }
          var x1 = x0 - i1 + G2;
          var y1 = y0 - j1 + G2;
          var x2 = x0 - 1 + 2 * G2;
          var y2 = y0 - 1 + 2 * G2;
          var ii = mod(i, count);
          var jj = mod(j, count);
          var t0 = 0.5 - x0 * x0 - y0 * y0;
          if (t0 >= 0) {
            t0 *= t0;
            gi = indexes[ii + perms[jj]];
            var grad = this._gradients[gi];
            n0 = t0 * t0 * (grad[0] * x0 + grad[1] * y0);
          }
          var t1 = 0.5 - x1 * x1 - y1 * y1;
          if (t1 >= 0) {
            t1 *= t1;
            gi = indexes[ii + i1 + perms[jj + j1]];
            var _grad = this._gradients[gi];
            n1 = t1 * t1 * (_grad[0] * x1 + _grad[1] * y1);
          }
          var t2 = 0.5 - x2 * x2 - y2 * y2;
          if (t2 >= 0) {
            t2 *= t2;
            gi = indexes[ii + 1 + perms[jj + 1]];
            var _grad2 = this._gradients[gi];
            n2 = t2 * t2 * (_grad2[0] * x2 + _grad2[1] * y2);
          }
          return 70 * (n0 + n1 + n2);
        };
        return Simplex2;
      })(Noise);
      var index$1 = {
        Simplex
      };
      var Path2 = /* @__PURE__ */ (function() {
        function Path3(toX, toY, passableCallback, options) {
          if (options === void 0) {
            options = {};
          }
          this._toX = toX;
          this._toY = toY;
          this._passableCallback = passableCallback;
          this._options = Object.assign({
            topology: 8
          }, options);
          this._dirs = DIRS[this._options.topology];
          if (this._options.topology == 8) {
            this._dirs = [this._dirs[0], this._dirs[2], this._dirs[4], this._dirs[6], this._dirs[1], this._dirs[3], this._dirs[5], this._dirs[7]];
          }
        }
        var _proto34 = Path3.prototype;
        _proto34._getNeighbors = function _getNeighbors(cx, cy) {
          var result = [];
          for (var i = 0; i < this._dirs.length; i++) {
            var dir = this._dirs[i];
            var x = cx + dir[0];
            var y = cy + dir[1];
            if (!this._passableCallback(x, y)) {
              continue;
            }
            result.push([x, y]);
          }
          return result;
        };
        return Path3;
      })();
      var Dijkstra = /* @__PURE__ */ (function(_Path) {
        _inheritsLoose(Dijkstra2, _Path);
        function Dijkstra2(toX, toY, passableCallback, options) {
          var _this20;
          _this20 = _Path.call(this, toX, toY, passableCallback, options) || this;
          _this20._computed = {};
          _this20._todo = [];
          _this20._add(toX, toY, null);
          return _this20;
        }
        var _proto35 = Dijkstra2.prototype;
        _proto35.compute = function compute(fromX, fromY, callback) {
          var key = fromX + "," + fromY;
          if (!(key in this._computed)) {
            this._compute(fromX, fromY);
          }
          if (!(key in this._computed)) {
            return;
          }
          var item = this._computed[key];
          while (item) {
            callback(item.x, item.y);
            item = item.prev;
          }
        };
        _proto35._compute = function _compute(fromX, fromY) {
          while (this._todo.length) {
            var item = this._todo.shift();
            if (item.x == fromX && item.y == fromY) {
              return;
            }
            var neighbors = this._getNeighbors(item.x, item.y);
            for (var i = 0; i < neighbors.length; i++) {
              var neighbor = neighbors[i];
              var x = neighbor[0];
              var y = neighbor[1];
              var id = x + "," + y;
              if (id in this._computed) {
                continue;
              }
              this._add(x, y, item);
            }
          }
        };
        _proto35._add = function _add(x, y, prev) {
          var obj = {
            x,
            y,
            prev
          };
          this._computed[x + "," + y] = obj;
          this._todo.push(obj);
        };
        return Dijkstra2;
      })(Path2);
      var AStar = /* @__PURE__ */ (function(_Path2) {
        _inheritsLoose(AStar2, _Path2);
        function AStar2(toX, toY, passableCallback, options) {
          var _this21;
          if (options === void 0) {
            options = {};
          }
          _this21 = _Path2.call(this, toX, toY, passableCallback, options) || this;
          _this21._todo = [];
          _this21._done = {};
          return _this21;
        }
        var _proto36 = AStar2.prototype;
        _proto36.compute = function compute(fromX, fromY, callback) {
          this._todo = [];
          this._done = {};
          this._fromX = fromX;
          this._fromY = fromY;
          this._add(this._toX, this._toY, null);
          while (this._todo.length) {
            var _item = this._todo.shift();
            var id = _item.x + "," + _item.y;
            if (id in this._done) {
              continue;
            }
            this._done[id] = _item;
            if (_item.x == fromX && _item.y == fromY) {
              break;
            }
            var neighbors = this._getNeighbors(_item.x, _item.y);
            for (var i = 0; i < neighbors.length; i++) {
              var neighbor = neighbors[i];
              var x = neighbor[0];
              var y = neighbor[1];
              var _id3 = x + "," + y;
              if (_id3 in this._done) {
                continue;
              }
              this._add(x, y, _item);
            }
          }
          var item = this._done[fromX + "," + fromY];
          if (!item) {
            return;
          }
          while (item) {
            callback(item.x, item.y);
            item = item.prev;
          }
        };
        _proto36._add = function _add(x, y, prev) {
          var h = this._distance(x, y);
          var obj = {
            x,
            y,
            prev,
            g: prev ? prev.g + 1 : 0,
            h
          };
          var f = obj.g + obj.h;
          for (var i = 0; i < this._todo.length; i++) {
            var item = this._todo[i];
            var itemF = item.g + item.h;
            if (f < itemF || f == itemF && h < item.h) {
              this._todo.splice(i, 0, obj);
              return;
            }
          }
          this._todo.push(obj);
        };
        _proto36._distance = function _distance(x, y) {
          switch (this._options.topology) {
            case 4:
              return Math.abs(x - this._fromX) + Math.abs(y - this._fromY);
            case 6:
              var dx = Math.abs(x - this._fromX);
              var dy = Math.abs(y - this._fromY);
              return dy + Math.max(0, (dx - dy) / 2);
            case 8:
              return Math.max(Math.abs(x - this._fromX), Math.abs(y - this._fromY));
          }
        };
        return AStar2;
      })(Path2);
      var index = {
        Dijkstra,
        AStar
      };
      var Engine = /* @__PURE__ */ (function() {
        function Engine2(scheduler) {
          this._scheduler = scheduler;
          this._lock = 1;
        }
        var _proto37 = Engine2.prototype;
        _proto37.start = function start() {
          return this.unlock();
        };
        _proto37.lock = function lock() {
          this._lock++;
          return this;
        };
        _proto37.unlock = function unlock() {
          if (!this._lock) {
            throw new Error("Cannot unlock unlocked engine");
          }
          this._lock--;
          while (!this._lock) {
            var actor = this._scheduler.next();
            if (!actor) {
              return this.lock();
            }
            var result = actor.act();
            if (result && result.then) {
              this.lock();
              result.then(this.unlock.bind(this));
            }
          }
          return this;
        };
        return Engine2;
      })();
      var Lighting = /* @__PURE__ */ (function() {
        function Lighting2(reflectivityCallback, options) {
          if (options === void 0) {
            options = {};
          }
          this._reflectivityCallback = reflectivityCallback;
          this._options = {};
          options = Object.assign({
            passes: 1,
            emissionThreshold: 100,
            range: 10
          }, options);
          this._lights = {};
          this._reflectivityCache = {};
          this._fovCache = {};
          this.setOptions(options);
        }
        var _proto38 = Lighting2.prototype;
        _proto38.setOptions = function setOptions(options) {
          Object.assign(this._options, options);
          if (options && options.range) {
            this.reset();
          }
          return this;
        };
        _proto38.setFOV = function setFOV(fov) {
          this._fov = fov;
          this._fovCache = {};
          return this;
        };
        _proto38.setLight = function setLight(x, y, color$1) {
          var key = x + "," + y;
          if (color$1) {
            this._lights[key] = typeof color$1 == "string" ? fromString(color$1) : color$1;
          } else {
            delete this._lights[key];
          }
          return this;
        };
        _proto38.clearLights = function clearLights() {
          this._lights = {};
        };
        _proto38.reset = function reset() {
          this._reflectivityCache = {};
          this._fovCache = {};
          return this;
        };
        _proto38.compute = function compute(lightingCallback) {
          var doneCells = {};
          var emittingCells = {};
          var litCells = {};
          for (var key in this._lights) {
            var light = this._lights[key];
            emittingCells[key] = [0, 0, 0];
            add_(emittingCells[key], light);
          }
          for (var i = 0; i < this._options.passes; i++) {
            this._emitLight(emittingCells, litCells, doneCells);
            if (i + 1 == this._options.passes) {
              continue;
            }
            emittingCells = this._computeEmitters(litCells, doneCells);
          }
          for (var litKey in litCells) {
            var parts = litKey.split(",");
            var x = parseInt(parts[0]);
            var y = parseInt(parts[1]);
            lightingCallback(x, y, litCells[litKey]);
          }
          return this;
        };
        _proto38._emitLight = function _emitLight(emittingCells, litCells, doneCells) {
          for (var key in emittingCells) {
            var parts = key.split(",");
            var x = parseInt(parts[0]);
            var y = parseInt(parts[1]);
            this._emitLightFromCell(x, y, emittingCells[key], litCells);
            doneCells[key] = 1;
          }
          return this;
        };
        _proto38._computeEmitters = function _computeEmitters(litCells, doneCells) {
          var result = {};
          for (var key in litCells) {
            if (key in doneCells) {
              continue;
            }
            var _color = litCells[key];
            var reflectivity = void 0;
            if (key in this._reflectivityCache) {
              reflectivity = this._reflectivityCache[key];
            } else {
              var parts = key.split(",");
              var x = parseInt(parts[0]);
              var y = parseInt(parts[1]);
              reflectivity = this._reflectivityCallback(x, y);
              this._reflectivityCache[key] = reflectivity;
            }
            if (reflectivity == 0) {
              continue;
            }
            var emission = [0, 0, 0];
            var intensity = 0;
            for (var i = 0; i < 3; i++) {
              var part = Math.round(_color[i] * reflectivity);
              emission[i] = part;
              intensity += part;
            }
            if (intensity > this._options.emissionThreshold) {
              result[key] = emission;
            }
          }
          return result;
        };
        _proto38._emitLightFromCell = function _emitLightFromCell(x, y, color2, litCells) {
          var key = x + "," + y;
          var fov;
          if (key in this._fovCache) {
            fov = this._fovCache[key];
          } else {
            fov = this._updateFOV(x, y);
          }
          for (var fovKey in fov) {
            var formFactor = fov[fovKey];
            var result = void 0;
            if (fovKey in litCells) {
              result = litCells[fovKey];
            } else {
              result = [0, 0, 0];
              litCells[fovKey] = result;
            }
            for (var i = 0; i < 3; i++) {
              result[i] += Math.round(color2[i] * formFactor);
            }
          }
          return this;
        };
        _proto38._updateFOV = function _updateFOV(x, y) {
          var key1 = x + "," + y;
          var cache = {};
          this._fovCache[key1] = cache;
          var range3 = this._options.range;
          function cb(x2, y2, r, vis) {
            var key2 = x2 + "," + y2;
            var formFactor = vis * (1 - r / range3);
            if (formFactor == 0) {
              return;
            }
            cache[key2] = formFactor;
          }
          this._fov.compute(x, y, range3, cb.bind(this));
          return cache;
        };
        return Lighting2;
      })();
      var Util = util;
      var Color = color;
      var Text = text;
      exports2.Color = Color;
      exports2.DEFAULT_HEIGHT = DEFAULT_HEIGHT;
      exports2.DEFAULT_WIDTH = DEFAULT_WIDTH;
      exports2.DIRS = DIRS;
      exports2.Display = Display;
      exports2.Engine = Engine;
      exports2.EventQueue = EventQueue;
      exports2.FOV = index$3;
      exports2.KEYS = KEYS;
      exports2.Lighting = Lighting;
      exports2.Map = index$2;
      exports2.Noise = index$1;
      exports2.Path = index;
      exports2.RNG = RNG$1;
      exports2.Scheduler = index$4;
      exports2.StringGenerator = StringGenerator;
      exports2.Text = Text;
      exports2.Util = Util;
      Object.defineProperty(exports2, "__esModule", {
        value: true
      });
    });
  }
});

// tools/parityActorSchedulingTrace.ts
import { readFileSync } from "node:fs";

// node_modules/mwg/dist/core/Signal.js
var Signal = class {
  /**
   * @param stackMode when true, new listeners are added at the front rather than the
   * back, so the most recently opened window is offered the event first.
   */
  constructor(stackMode = false) {
    this.listeners = [];
    this.stackMode = stackMode;
  }
  add(listener) {
    if (!this.listeners.includes(listener)) {
      if (this.stackMode)
        this.listeners.unshift(listener);
      else
        this.listeners.push(listener);
    }
  }
  remove(listener) {
    const i = this.listeners.indexOf(listener);
    if (i !== -1)
      this.listeners.splice(i, 1);
  }
  removeAll() {
    this.listeners.length = 0;
  }
  get size() {
    return this.listeners.length;
  }
  /** @returns true if a listener consumed the event */
  dispatch(value) {
    const snapshot = this.listeners.slice();
    for (const listener of snapshot) {
      if (this.listeners.includes(listener) && listener(value) === true) {
        return true;
      }
    }
    return false;
  }
};

// node_modules/mwg/dist/core/Hooks.js
var HookRegistry = class {
  constructor() {
    this.hooks = [];
  }
  on(event, handler, source) {
    this.hooks.push({ event, handler, source });
  }
  /** removes one specific handler; `offSource` is the usual way, this is for a one-off */
  off(handler) {
    this.hooks = this.hooks.filter((hook) => hook.handler !== handler);
  }
  /** removes every hook registered with this `source` - a fainted creature's ability leaving */
  offSource(source) {
    this.hooks = this.hooks.filter((hook) => hook.source !== source);
  }
  /** runs every handler registered for `event`, in registration order */
  emit(event, ...args) {
    for (const hook of [...this.hooks]) {
      if (hook.event === event)
        hook.handler(...args);
    }
  }
  /** how many handlers are registered, across every event */
  get size() {
    return this.hooks.length;
  }
  clear() {
    this.hooks = [];
  }
};

// node_modules/mwg/dist/core/Hex.js
function toCube(x, y) {
  const cx = x;
  const cz = y - (x - (x & 1)) / 2;
  return { x: cx, y: -cx - cz, z: cz };
}
function fromCube(cube) {
  const x = cube.x;
  const y = cube.z + (cube.x - (cube.x & 1)) / 2;
  return { x, y };
}
var CUBE_DIRECTIONS = [
  { x: 1, y: -1, z: 0 },
  { x: 1, y: 0, z: -1 },
  { x: 0, y: 1, z: -1 },
  { x: -1, y: 1, z: 0 },
  { x: -1, y: 0, z: 1 },
  { x: 0, y: -1, z: 1 }
];
function hexNeighbors(x, y) {
  const cube = toCube(x, y);
  return CUBE_DIRECTIONS.map((d) => fromCube({ x: cube.x + d.x, y: cube.y + d.y, z: cube.z + d.z }));
}
function hexDistance(a, b) {
  const ca = toCube(a.x, a.y);
  const cb = toCube(b.x, b.y);
  return Math.max(Math.abs(ca.x - cb.x), Math.abs(ca.y - cb.y), Math.abs(ca.z - cb.z));
}
function cubeRound(cube) {
  let rx = Math.round(cube.x);
  let ry = Math.round(cube.y);
  let rz = Math.round(cube.z);
  const dx = Math.abs(rx - cube.x);
  const dy = Math.abs(ry - cube.y);
  const dz = Math.abs(rz - cube.z);
  if (dx > dy && dx > dz)
    rx = -ry - rz;
  else if (dy > dz)
    ry = -rx - rz;
  else
    rz = -rx - ry;
  return { x: rx, y: ry, z: rz };
}
function hexLine(a, b) {
  const distance = hexDistance(a, b);
  if (distance === 0)
    return [{ x: a.x, y: a.y }];
  const ca = toCube(a.x, a.y);
  const cb = toCube(b.x, b.y);
  const points = [];
  for (let step = 0; step <= distance; step++) {
    const t = step / distance;
    points.push(fromCube(cubeRound({
      x: ca.x + (cb.x - ca.x) * t,
      y: ca.y + (cb.y - ca.y) * t,
      z: ca.z + (cb.z - ca.z) * t
    })));
  }
  return points;
}
function hexRange(center, radius) {
  const cc = toCube(center.x, center.y);
  const out = [];
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = Math.max(-radius, -dx - radius); dy <= Math.min(radius, -dx + radius); dy++) {
      const dz = -dx - dy;
      out.push(fromCube({ x: cc.x + dx, y: cc.y + dy, z: cc.z + dz }));
    }
  }
  return out;
}

// node_modules/mwg/dist/core/Grid.js
function cellInside(width, height, x, y) {
  return x >= 0 && y >= 0 && x < width && y < height;
}
function cellIndex(width, x, y) {
  return y * width + x;
}
function cellX(width, index) {
  return index % width;
}
function cellY(width, index) {
  return Math.floor(index / width);
}
var NEIGHBOURS4 = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0]
];
var CIRCLE8 = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1]
];
function chebyshev(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

// node_modules/mwg/dist/roguelike/index.js
var roguelike_exports = {};
__export(roguelike_exports, {
  AbilityCycle: () => AbilityCycle,
  BossPhases: () => BossPhases,
  CombatHooks: () => CombatHooks,
  DUNGEON_KINDS: () => DUNGEON_KINDS,
  Doors: () => Doors,
  Elevation: () => Elevation,
  FLOOR: () => FLOOR,
  FeatureLayer: () => FeatureLayer,
  FieldOfView: () => FieldOfView,
  Level: () => Level,
  MultiStageAbility: () => MultiStageAbility,
  MultiTurnBeam: () => MultiTurnBeam,
  Pathfinder: () => Pathfinder,
  Scheduler: () => Scheduler,
  Secrets: () => Secrets,
  Stealth: () => Stealth,
  TargetingController: () => TargetingController,
  TriggerTracker: () => TriggerTracker,
  WALL: () => WALL,
  areaFalloffMultiplier: () => areaFalloffMultiplier,
  ballistica: () => ballistica,
  canTarget: () => canTarget,
  candidateCells: () => candidateCells,
  cellsNear: () => cellsNear,
  chainTargets: () => chainTargets,
  chebyshevDistance: () => chebyshevDistance,
  checkDeterminism: () => checkDeterminism,
  compareDungeonArtifacts: () => compareDungeonArtifacts,
  coneCells: () => coneCells,
  coneSector: () => coneSector,
  decideMonsterAI: () => decideMonsterAI,
  eligibleBuilders: () => eligibleBuilders,
  findFreeCell: () => findFreeCell,
  furthestRoom: () => furthestRoom,
  generateDungeon: () => generateDungeon,
  generateDungeonGraph: () => generateDungeonGraph,
  hallBuilder: () => hallBuilder,
  hasLineOfSight: () => hasLineOfSight,
  hexConeCells: () => hexConeCells,
  knockbackPath: () => knockbackPath,
  neighbourOffsets: () => neighbourOffsets,
  pickBuilder: () => pickBuilder,
  rangeMultiplier: () => rangeMultiplier,
  rectCenter: () => rectCenter,
  rectsOverlap: () => rectsOverlap,
  resolveArea: () => resolveArea,
  resolveAreaOnLevel: () => resolveAreaOnLevel,
  rollRoster: () => rollRoster,
  selectDistinctCells: () => selectDistinctCells,
  traceLine: () => traceLine
});

// node_modules/mwg/dist/roguelike/Level.js
var HEX_OFFSETS_EVEN = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, -1],
  [-1, 0],
  [0, 1]
];
var HEX_OFFSETS_ODD = [
  [1, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1]
];
function neighbourOffsets(topology) {
  return topology === 4 ? NEIGHBOURS4 : CIRCLE8;
}
var WALL = { passable: false, transparent: false };
var FLOOR = { passable: true, transparent: true };
var Level = class _Level {
  constructor(width, height, kinds, fill = 0, shape = "square", viewDistance) {
    this.rooms = [];
    this.width = width;
    this.shape = shape;
    this.height = height;
    if (viewDistance !== void 0 && (!Number.isFinite(viewDistance) || viewDistance < 0))
      throw new Error("viewDistance must be a finite non-negative number");
    this.viewDistance = viewDistance;
    this.kinds = kinds;
    this.terrain = new Uint8Array(width * height).fill(fill);
  }
  get cellCount() {
    return this.width * this.height;
  }
  index(x, y) {
    return cellIndex(this.width, x, y);
  }
  xOf(cell) {
    return cellX(this.width, cell);
  }
  yOf(cell) {
    return cellY(this.width, cell);
  }
  inside(x, y) {
    return cellInside(this.width, this.height, x, y);
  }
  /**
   * The cells adjacent to `(x, y)` - six of them on a hex `Level`, four or eight on a
   * square one, regardless of which. This is the seam that lets `Pathfinder` and
   * `FieldOfView` work over either shape unchanged: they walk neighbours, and only this
   * method knows what a neighbour is.
   *
   * @param topology ignored on a hex `Level` - it only has the one neighbourhood shape
   */
  neighbors(x, y, topology = 8) {
    if (this.shape === "hex")
      return hexNeighbors(x, y);
    return neighbourOffsets(topology).map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
  }
  /**
   * The same neighbourhood as `neighbors`, but calling `visit(nx, ny)` per cell instead
   * of building an array of them - the flood fills in `Pathfinder` call this per popped
   * cell, where the array plus one object per neighbour was the hottest GC churn in the
   * module (tens of thousands of short-lived objects per map). Anything that keeps a
   * neighbour past the call still wants `neighbors`; this is for visit-and-forget loops.
   *
   * @param topology ignored on a hex `Level` - it only has the one neighbourhood shape
   */
  forEachNeighbor(x, y, topology, visit) {
    const offsets = this.shape === "hex" ? (x & 1) === 0 ? HEX_OFFSETS_EVEN : HEX_OFFSETS_ODD : neighbourOffsets(topology);
    for (const [dx, dy] of offsets)
      visit(x + dx, y + dy);
  }
  /**
   * True only for cells with a full ring of neighbours.
   *
   * Anything that inspects a cell's surroundings should use this rather than `inside`,
   * because a cell on the very edge has no neighbour on one side and every such check
   * then needs its own bounds test. Generators keep the border solid for the same reason.
   */
  insideWithBorder(x, y) {
    return x > 0 && y > 0 && x < this.width - 1 && y < this.height - 1;
  }
  get(x, y) {
    return this.inside(x, y) ? this.terrain[this.index(x, y)] : 0;
  }
  set(x, y, kind) {
    if (this.inside(x, y))
      this.terrain[this.index(x, y)] = kind;
  }
  kindAt(x, y) {
    return this.kinds[this.get(x, y)] ?? WALL;
  }
  passable(x, y) {
    return this.inside(x, y) && this.kindAt(x, y).passable;
  }
  transparent(x, y) {
    return this.inside(x, y) && this.kindAt(x, y).transparent;
  }
  fillRect(rect, kind) {
    for (let y = rect.top; y <= rect.bottom; y++) {
      for (let x = rect.left; x <= rect.right; x++)
        this.set(x, y, kind);
    }
  }
  /** every passable cell, as indices: the pool to place things in */
  passableCells() {
    const out = [];
    for (let i = 0; i < this.terrain.length; i++) {
      if (this.kinds[this.terrain[i]]?.passable)
        out.push(i);
    }
    return out;
  }
  toJSON() {
    return {
      width: this.width,
      height: this.height,
      shape: this.shape,
      terrain: [...this.terrain],
      rooms: this.rooms.map((room) => ({ ...room })),
      ...this.viewDistance === void 0 ? {} : { viewDistance: this.viewDistance }
    };
  }
  /**
   * Rebuilds a level from save data - the `kinds` table is supplied fresh (it holds a
   * game's own terrain meanings, the same way `QuestLog` takes its definitions fresh),
   * so only the terrain ids and rooms are ever save data.
   */
  static fromJSON(kinds, data) {
    const level = new _Level(data.width, data.height, kinds, 0, data.shape, data.viewDistance);
    level.terrain.set(data.terrain.slice(0, level.terrain.length));
    level.rooms = data.rooms.map((room) => ({ ...room }));
    return level;
  }
};
function rectCenter(rect) {
  return {
    x: Math.floor((rect.left + rect.right) / 2),
    y: Math.floor((rect.top + rect.bottom) / 2)
  };
}
function rectsOverlap(a, b, margin = 0) {
  return !(a.right + margin < b.left || b.right + margin < a.left || a.bottom + margin < b.top || b.bottom + margin < a.top);
}

// node_modules/mwg/dist/roguelike/generate.js
init_Random();

// node_modules/mwg/dist/roguelike/RoomBuilders.js
init_Random();
var hallBuilder = {
  id: "hall",
  paint: (level, room, floor) => level.fillRect(room, floor)
};
function shorterSide(room) {
  return Math.min(room.right - room.left + 1, room.bottom - room.top + 1);
}
function longerSide(room) {
  return Math.max(room.right - room.left + 1, room.bottom - room.top + 1);
}
function eligibleBuilders(builders, room) {
  const short = shorterSide(room);
  const long = longerSide(room);
  return builders.filter((builder) => short >= (builder.minSize ?? 0) && long <= (builder.maxSize ?? Infinity));
}
function pickBuilder(builders, room) {
  const eligible = eligibleBuilders(builders, room);
  if (eligible.length === 0)
    return null;
  const index = weighted(eligible.map((builder) => builder.weight ?? 1));
  return index === null ? null : eligible[index];
}

// node_modules/mwg/dist/roguelike/generate.js
var DUNGEON_KINDS = [
  { passable: false, transparent: false },
  //0 wall
  { passable: true, transparent: true }
  //1 floor
];
function generateDungeonGraph(options) {
  const { width, height, rooms: roomAttempts = 14, minRoomSize = 4, maxRoomSize = 10, extraCorridors = 3, wall = 0, floor = 1, kinds = [], hooks, builders } = options;
  const level = new Level(width, height, [...DUNGEON_KINDS, ...kinds], wall);
  const placed = [];
  const graph = [];
  const roomBuilders = [];
  let retries = 0;
  for (let attempt = 0; attempt < roomAttempts * 6 && placed.length < roomAttempts; attempt++) {
    const w = range(minRoomSize, maxRoomSize);
    const h = range(minRoomSize, maxRoomSize);
    const left = int(1, Math.max(2, width - w - 1));
    const top = int(1, Math.max(2, height - h - 1));
    const room = { left, top, right: left + w - 1, bottom: top + h - 1 };
    if (room.right >= width - 1 || room.bottom >= height - 1) {
      retries++;
      continue;
    }
    if (placed.some((other) => rectsOverlap(room, other, 2))) {
      retries++;
      continue;
    }
    placed.push(room);
    const builder = (builders?.length ? pickBuilder(builders, room) : null) ?? hallBuilder;
    builder.paint(level, room, floor);
    roomBuilders.push(builder.id);
    hooks?.onRoomPlaced?.(room, placed.length - 1);
  }
  for (let i = 1; i < placed.length; i++) {
    carveCorridor(level, rectCenter(placed[i - 1]), rectCenter(placed[i]), floor);
    const edge = { a: i - 1, b: i, extra: false };
    graph.push(edge);
    hooks?.onCorridorCarved?.(edge, placed[i - 1], placed[i]);
  }
  for (let i = 0; i < extraCorridors && placed.length > 2; i++) {
    const a = int(placed.length);
    const b = int(placed.length);
    if (a !== b) {
      carveCorridor(level, rectCenter(placed[a]), rectCenter(placed[b]), floor);
      const edge = { a, b, extra: true };
      graph.push(edge);
      hooks?.onCorridorCarved?.(edge, placed[a], placed[b]);
    }
  }
  level.rooms = placed;
  return { level, graph, retries, roomBuilders };
}
function generateDungeon(options) {
  return generateDungeonGraph(options).level;
}
function carveCorridor(level, from, to, floor) {
  const horizontalFirst = chance(0.5);
  if (horizontalFirst) {
    carveLine(level, from.x, to.x, from.y, true, floor);
    carveLine(level, from.y, to.y, to.x, false, floor);
  } else {
    carveLine(level, from.y, to.y, from.x, false, floor);
    carveLine(level, from.x, to.x, to.y, true, floor);
  }
}
function carveLine(level, fromCoord, toCoord, fixed, horizontal, floor) {
  const step = fromCoord <= toCoord ? 1 : -1;
  for (let c = fromCoord; c !== toCoord + step; c += step) {
    const x = horizontal ? c : fixed;
    const y = horizontal ? fixed : c;
    if (level.insideWithBorder(x, y))
      level.set(x, y, floor);
  }
}
function findFreeCell(level, taken = /* @__PURE__ */ new Set()) {
  const free = level.passableCells().filter((cell) => !taken.has(cell));
  return free.length > 0 ? free[int(free.length)] : null;
}
function furthestRoom(level, from) {
  let best = null;
  let bestDistance = -1;
  for (const room of level.rooms) {
    const centre = rectCenter(room);
    const distance = (centre.x - from.x) ** 2 + (centre.y - from.y) ** 2;
    if (distance > bestDistance) {
      bestDistance = distance;
      best = room;
    }
  }
  return best;
}

// node_modules/mwg/dist/roguelike/Features.js
var FeatureLayer = class _FeatureLayer {
  constructor() {
    this.defs = /* @__PURE__ */ new Map();
    this.placed = /* @__PURE__ */ new Map();
  }
  /** registers what a named kind does; call again to replace it, e.g. after loading a save */
  define(kind, def) {
    this.defs.set(kind, def);
  }
  /** places a defined kind onto a cell, replacing whatever was there */
  place(cell, kind) {
    if (!this.defs.has(kind))
      throw new Error(`FeatureLayer.place: no definition for kind "${kind}"`);
    this.placed.set(cell, kind);
  }
  has(cell) {
    return this.placed.has(cell);
  }
  kindAt(cell) {
    return this.placed.get(cell);
  }
  remove(cell) {
    this.placed.delete(cell);
  }
  /** looking at or searching the cell; a no-op on a cell with no feature or no `inspect` rule */
  inspect(cell, ctx) {
    const def = this.defAt(cell);
    def?.inspect?.(cell, ctx);
  }
  /** using or stepping on the cell; runs `interact` then, unless refused, `consequence` */
  interact(cell, ctx) {
    const def = this.defAt(cell);
    if (!def)
      return;
    const allowed = def.interact ? def.interact(cell, ctx) !== false : true;
    if (!allowed)
      return;
    def.consequence?.(cell, ctx);
    if (def.persistent === false)
      this.remove(cell);
  }
  defAt(cell) {
    const kind = this.placed.get(cell);
    return kind === void 0 ? void 0 : this.defs.get(kind);
  }
  /** only which cell has which kind is save data; definitions are supplied fresh on load */
  toJSON() {
    return { cells: [...this.placed.entries()] };
  }
  static fromJSON(defs, data) {
    const layer = new _FeatureLayer();
    for (const [kind, def] of defs)
      layer.define(kind, def);
    for (const [cell, kind] of data.cells)
      layer.place(cell, kind);
    return layer;
  }
};

// node_modules/mwg/dist/roguelike/ContentRoll.js
init_Random();
function rollRoster(regular, rare = [], shuffleResult = true) {
  const trace = [];
  const roster = regular.map((entry) => entry.value);
  rare.forEach((entry, index) => {
    if (entry.enabled === false) {
      trace.push({ step: "rare", index, outcome: "deferred" });
      return;
    }
    const rolled = chance(entry.chance);
    trace.push({ step: "rare", index, outcome: rolled ? "added" : "skipped" });
    if (rolled)
      roster.push(entry.value);
  });
  for (let i = 0; i < regular.length; i++) {
    const alternative = regular[i].alternative;
    if (!alternative)
      continue;
    const rolled = chance(alternative.chance);
    trace.push({ step: "alternative", index: i, outcome: rolled ? "swapped" : "kept" });
    if (rolled)
      roster[i] = alternative.value;
  }
  if (shuffleResult) {
    shuffle(roster);
    trace.push({ step: "shuffle", index: -1, outcome: "shuffled" });
  }
  return { roster, trace };
}

// node_modules/mwg/dist/roguelike/DungeonParity.js
function edgesEqual(a, b) {
  return a.length === b.length && a.every((edge, i) => edge.a === b[i].a && edge.b === b[i].b && edge.extra === b[i].extra);
}
function arraysEqual(a, b) {
  if (a.length !== b.length)
    return false;
  for (let i = 0; i < a.length; i++)
    if (a[i] !== b[i])
      return false;
  return true;
}
function featuresEqual(a, b) {
  if (a.length !== b.length)
    return false;
  const sortedA = [...a].sort((x, y) => x[0] - y[0]);
  const sortedB = [...b].sort((x, y) => x[0] - y[0]);
  return sortedA.every(([cell, kind], i) => cell === sortedB[i][0] && kind === sortedB[i][1]);
}
function compareDungeonArtifacts(expected, actual) {
  const mismatches = [];
  if (expected.retries !== actual.retries) {
    mismatches.push({ stage: "graph", field: "retries", expected: expected.retries, actual: actual.retries });
  }
  if (!edgesEqual(expected.graph, actual.graph)) {
    mismatches.push({ stage: "graph", field: "graph", expected: expected.graph, actual: actual.graph });
  }
  if (expected.width !== actual.width || expected.height !== actual.height || !arraysEqual(expected.terrain, actual.terrain)) {
    mismatches.push({ stage: "paint", field: "terrain", expected: expected.terrain, actual: actual.terrain });
  }
  if (expected.roomBuilders.length !== actual.roomBuilders.length || expected.roomBuilders.some((id, i) => id !== actual.roomBuilders[i])) {
    mismatches.push({
      stage: "paint",
      field: "roomBuilders",
      expected: expected.roomBuilders,
      actual: actual.roomBuilders
    });
  }
  if (!featuresEqual(expected.features, actual.features)) {
    mismatches.push({ stage: "paint", field: "features", expected: expected.features, actual: actual.features });
  }
  if (JSON.stringify(expected.content) !== JSON.stringify(actual.content)) {
    mismatches.push({ stage: "paint", field: "content", expected: expected.content, actual: actual.content });
  }
  if (expected.rngDraws !== actual.rngDraws) {
    mismatches.push({ stage: "paint", field: "rngDraws", expected: expected.rngDraws, actual: actual.rngDraws });
  }
  return mismatches;
}
function checkDeterminism(generate, runs = 2) {
  const first = generate();
  const mismatches = [];
  for (let i = 1; i < runs; i++) {
    mismatches.push(...compareDungeonArtifacts(first, generate()));
  }
  return mismatches;
}

// node_modules/mwg/dist/roguelike/FieldOfView.js
var import_rot_js = __toESM(require_rot(), 1);

// node_modules/mwg/dist/roguelike/Targeting.js
function chebyshevDistance(a, b) {
  return chebyshev(a, b);
}
function traceLine(from, to) {
  const points = [];
  let x = from.x;
  let y = from.y;
  const dx = Math.abs(to.x - from.x);
  const dy = -Math.abs(to.y - from.y);
  const sx = from.x < to.x ? 1 : -1;
  const sy = from.y < to.y ? 1 : -1;
  let error = dx + dy;
  for (; ; ) {
    points.push({ x, y });
    if (x === to.x && y === to.y)
      break;
    const doubled = error * 2;
    if (doubled >= dy) {
      error += dy;
      x += sx;
    }
    if (doubled <= dx) {
      error += dx;
      y += sy;
    }
  }
  return points;
}
function ballistica(level, from, to, options = {}) {
  const line = level.shape === "hex" ? hexLine(from, to) : traceLine(from, to);
  const stopMode = options.stop ?? "opaque";
  const cells = [];
  let stop = null;
  for (const cell of line) {
    cells.push(cell);
    if (cells.length === 1 || stopMode === "none")
      continue;
    const blocked = stopMode === "outside" && !level.inside(cell.x, cell.y) || stopMode === "opaque" && level.inside(cell.x, cell.y) && !level.transparent(cell.x, cell.y) || stopMode === "impassable" && level.inside(cell.x, cell.y) && !level.passable(cell.x, cell.y);
    if (blocked) {
      stop = cell;
      break;
    }
  }
  return { cells, stop };
}
function hasLineOfSight(level, from, to) {
  const line = level.shape === "hex" ? hexLine(from, to) : traceLine(from, to);
  for (let i = 1; i < line.length - 1; i++) {
    if (!level.transparent(line[i].x, line[i].y))
      return false;
  }
  return true;
}
function canTarget(level, origin, target, options) {
  const distance = level.shape === "hex" ? hexDistance(origin, target) : chebyshevDistance(origin, target);
  if (distance > options.range)
    return false;
  if ((options.requireLineOfSight ?? true) && !hasLineOfSight(level, origin, target))
    return false;
  return true;
}
function resolveArea(origin, target, shape) {
  switch (shape.kind) {
    case "single":
      return [target];
    case "line":
      return traceLine(origin, target);
    case "cone":
      return coneCells(origin, target, shape.width);
    case "burst": {
      const cells = [];
      const r = shape.radius;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r)
            continue;
          cells.push({ x: target.x + dx, y: target.y + dy });
        }
      }
      return cells;
    }
  }
}
function resolveAreaOnLevel(level, origin, target, shape) {
  if (level.shape !== "hex")
    return resolveArea(origin, target, shape);
  if (shape.kind === "single")
    return [{ ...target }];
  if (shape.kind === "line")
    return hexLine(origin, target);
  if (shape.kind === "burst")
    return hexRange(target, shape.radius);
  return hexConeCells(origin, target, shape.width);
}
function hexConeCells(origin, target, width) {
  const distance = hexDistance(origin, target);
  if (distance === 0)
    return [{ ...origin }];
  const line = hexLine(origin, target);
  const cells = [];
  for (let i = 1; i <= distance; i++) {
    const centre = line[i];
    const radius = Math.round(i / distance * width);
    for (const cell of hexRange(centre, radius)) {
      if (hexDistance(origin, cell) === i)
        cells.push(cell);
    }
  }
  return cells;
}
function coneCells(origin, target, width) {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const length = Math.max(Math.abs(dx), Math.abs(dy));
  if (length === 0)
    return [{ ...origin }];
  const stepX = Math.sign(dx);
  const stepY = Math.sign(dy);
  const perpX = dx !== 0 && dy !== 0 ? stepX : stepY;
  const perpY = dx !== 0 && dy !== 0 ? -stepY : stepX;
  const cells = [];
  for (let i = 1; i <= length; i++) {
    const cx = origin.x + stepX * i;
    const cy = origin.y + stepY * i;
    const half = Math.round(i / length * width);
    for (let o = -half; o <= half; o++)
      cells.push({ x: cx + perpX * o, y: cy + perpY * o });
  }
  return cells;
}
var SECTOR_RAY_DEGREES = 0.5;
function roundOffset(value) {
  return value < 0 ? -Math.round(-value) : Math.round(value);
}
function coneSector(level, from, to, options) {
  if (!Number.isFinite(options.degrees) || options.degrees < 0) {
    throw new Error("a cone sector needs a finite non-negative angle in degrees");
  }
  if (!Number.isFinite(options.range) || options.range < 0) {
    throw new Error("a cone sector needs a finite non-negative range");
  }
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0)
    return [{ ...from }];
  const aim = Math.atan2(dy, dx);
  const half = options.degrees * Math.PI / 360;
  const rays = Math.max(1, Math.round(options.degrees / SECTOR_RAY_DEGREES));
  const stop = options.stop ?? "opaque";
  const seen = /* @__PURE__ */ new Set();
  const cells = [];
  for (let i = 0; i <= rays; i++) {
    const angle = aim - half + 2 * half * i / rays;
    const end = {
      x: from.x + roundOffset(Math.cos(angle) * options.range),
      y: from.y + roundOffset(Math.sin(angle) * options.range)
    };
    for (const cell of ballistica(level, from, end, { stop }).cells) {
      if (cell.x === from.x && cell.y === from.y)
        continue;
      if (!level.inside(cell.x, cell.y))
        continue;
      const key = level.index(cell.x, cell.y);
      if (seen.has(key))
        continue;
      seen.add(key);
      cells.push({ x: cell.x, y: cell.y });
    }
  }
  return cells;
}
function chainTargets(candidates, origin, jumps, range3) {
  const visited = /* @__PURE__ */ new Set();
  const chain = [];
  let from = origin;
  for (let jump = 0; jump < jumps; jump++) {
    let best = -1;
    let bestDistance = range3 + 1;
    for (let i = 0; i < candidates.length; i++) {
      if (visited.has(i))
        continue;
      const distance = chebyshevDistance(from, candidates[i]);
      if (distance <= range3 && distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    if (best === -1)
      break;
    visited.add(best);
    chain.push(candidates[best]);
    from = candidates[best];
  }
  return chain;
}
function rangeMultiplier(distance, bands, beyond = 1) {
  for (const band of bands) {
    if (distance <= band.max)
      return band.multiplier;
  }
  return beyond;
}
function areaFalloffMultiplier(index, steps) {
  if (steps.length === 0)
    return 1;
  return steps[Math.min(index, steps.length - 1)];
}
function knockbackPath(level, from, direction, distance) {
  const cells = [];
  for (let i = 1; i <= distance; i++) {
    const at = { x: from.x + direction.x * i, y: from.y + direction.y * i };
    if (!level.passable(at.x, at.y))
      break;
    cells.push(at);
  }
  return cells;
}
var TargetingController = class {
  constructor(level, options) {
    this.onMove = new Signal();
    this.onConfirm = new Signal();
    this.onCancel = new Signal();
    if (!Number.isFinite(options.range) || options.range < 0) {
      throw new Error("targeting range must be a finite non-negative number");
    }
    this.level = level;
    this.origin = { ...options.origin };
    this.range = options.range;
    this.requireLineOfSight = options.requireLineOfSight ?? true;
    this.validate = options.validate;
    this.shape = options.shape ?? { kind: "single" };
    this.cursor = { ...options.cursor ?? options.origin };
  }
  /** the cell the cursor is on now, as a copy - mutating it does not move the aim */
  get target() {
    return { ...this.cursor };
  }
  /** how many cells the cursor is from the origin, in the level's own ruler */
  get distance() {
    return this.level.shape === "hex" ? hexDistance(this.origin, this.cursor) : chebyshevDistance(this.origin, this.cursor);
  }
  get inRange() {
    return this.distance <= this.range;
  }
  get inSight() {
    return hasLineOfSight(this.level, this.origin, this.cursor);
  }
  /** whether the current aim is legal: range, sight unless waived, and the game's own rule */
  get valid() {
    if (!this.inRange)
      return false;
    if (this.requireLineOfSight && !this.inSight)
      return false;
    return this.validate ? this.validate(this.cursor) : true;
  }
  /**
   * Moves the cursor one cell, for keyboard and gamepad navigation. On a square level the
   * offset is added directly; on a hex level it is looked up among the cursor's six
   * neighbours, since only the level knows which offset means which direction there. A move
   * that would leave the map is ignored rather than clamped to its edge.
   */
  move(dx, dy) {
    if (this.level.shape === "hex") {
      const next = this.level.neighbors(this.cursor.x, this.cursor.y).find((neighbor) => neighbor.x - this.cursor.x === dx && neighbor.y - this.cursor.y === dy);
      if (next)
        this.moveTo(next);
      return;
    }
    this.moveTo({ x: this.cursor.x + dx, y: this.cursor.y + dy });
  }
  /**
   * Moves the cursor to a specific cell, for pointer navigation: the caller has already
   * turned a screen point into a cell through its own camera. Off-map cells are ignored.
   */
  moveTo(cell) {
    if (!this.level.inside(cell.x, cell.y))
      return;
    this.cursor = { x: cell.x, y: cell.y };
    this.onMove.dispatch({ ...this.cursor });
  }
  /** Replaces the shape a confirm resolves to, keeping the cursor where it is. */
  setShape(shape) {
    this.shape = shape;
  }
  /** The cells the current aim would affect, for a preview overlay; empty while illegal. */
  preview() {
    if (!this.valid)
      return [];
    return resolveAreaOnLevel(this.level, this.origin, this.cursor, this.shape);
  }
  /** Returns the confirmed target, or null when the current aim is illegal. */
  confirm() {
    if (!this.valid)
      return null;
    const result = {
      origin: { ...this.origin },
      target: { ...this.cursor },
      shape: this.shape,
      cells: this.preview()
    };
    this.onConfirm.dispatch(result);
    return result;
  }
  /** Abandons the aim without confirming; the game closes its own overlay on `onCancel`. */
  cancel() {
    this.onCancel.dispatch();
  }
};

// node_modules/mwg/dist/roguelike/FieldOfView.js
var FieldOfView = class {
  constructor(level) {
    this.visible = /* @__PURE__ */ new Set();
    this.explored = /* @__PURE__ */ new Set();
    this.light = /* @__PURE__ */ new Map();
    this.level = level;
    this.fov = level.shape === "hex" ? null : new import_rot_js.FOV.PreciseShadowcasting((x, y) => level.transparent(x, y));
  }
  /**
   * Recomputes what is visible from a point.
   *
   * @param radius how far light reaches, in cells. When omitted, the level's `viewDistance`
   * is used, falling back to the larger level dimension.
   * @param sight when given, sight is height-aware: every cell in range is
   * tested along the straight line to it, blocked by opaque terrain or by a
   * cell rising above viewer and target alike. That is line-of-sight per cell
   * rather than shadowcasting, so its edges deliberately disagree with the
   * flat computation in the same way targeting already does - rot.js's
   * callback only ever sees the blocking cell, never the target, so the
   * viewer-relative rule cannot live inside it.
   */
  update(x, y, radius = this.level.viewDistance ?? Math.max(this.level.width, this.level.height), sight) {
    this.visible.clear();
    this.light.clear();
    if (sight) {
      this.updateFromHeight(x, y, radius, sight);
      return;
    }
    if (this.fov) {
      this.fov.compute(x, y, radius, (cx, cy, _r, visibility) => {
        if (!this.level.inside(cx, cy))
          return;
        const cell = this.level.index(cx, cy);
        this.visible.add(cell);
        this.explored.add(cell);
        this.light.set(cell, visibility);
      });
      return;
    }
    const center = { x, y };
    for (const target of hexRange(center, radius)) {
      if (!this.level.inside(target.x, target.y))
        continue;
      const line = hexLine(center, target);
      const blocked = line.slice(1, -1).some((cell) => !this.level.inside(cell.x, cell.y) || !this.level.transparent(cell.x, cell.y));
      if (blocked)
        continue;
      this.lightCell(target.x, target.y, line.length - 1, radius);
    }
  }
  /** lights one visible cell with the usual distance falloff */
  lightCell(x, y, distance, radius) {
    const cell = this.level.index(x, y);
    this.visible.add(cell);
    this.explored.add(cell);
    this.light.set(cell, radius === 0 ? 1 : Math.max(0, 1 - distance / (radius + 1)));
  }
  /** height-aware sight for both shapes: one straight line per cell, one rule for cliffs */
  updateFromHeight(x, y, radius, sight) {
    const viewer = sight.height ?? sight.heights.heightAt(x, y);
    const center = { x, y };
    if (this.level.shape === "hex") {
      for (const target of hexRange(center, radius)) {
        if (!this.level.inside(target.x, target.y))
          continue;
        const line = hexLine(center, target);
        if (this.heightBlocked(line, sight.heights, viewer, sight.heights.heightAt(target.x, target.y)))
          continue;
        this.lightCell(target.x, target.y, line.length - 1, radius);
      }
      return;
    }
    for (let ty = y - radius; ty <= y + radius; ty++) {
      for (let tx = x - radius; tx <= x + radius; tx++) {
        if (!this.level.inside(tx, ty))
          continue;
        if (chebyshevDistance(center, { x: tx, y: ty }) > radius)
          continue;
        const line = traceLine(center, { x: tx, y: ty });
        if (this.heightBlocked(line, sight.heights, viewer, sight.heights.heightAt(tx, ty)))
          continue;
        this.lightCell(tx, ty, line.length - 1, radius);
      }
    }
  }
  /**
   * Whether anything between the line's ends blocks a gaze from `viewer` height
   * to `target` height: opaque terrain always does, and so does a cell rising
   * above them both. Heights only ever add blocking - a wall still reads as a
   * wall from above.
   */
  heightBlocked(line, heights, viewer, target) {
    const top = Math.max(viewer, target);
    for (let i = 1; i < line.length - 1; i++) {
      const cell = line[i];
      if (!this.level.inside(cell.x, cell.y) || !this.level.transparent(cell.x, cell.y))
        return true;
      if (heights.heightAt(cell.x, cell.y) > top)
        return true;
    }
    return false;
  }
  isVisible(x, y) {
    return this.visible.has(this.level.index(x, y));
  }
  isExplored(x, y) {
    return this.explored.has(this.level.index(x, y));
  }
  /** how lit a cell is right now, 0 when out of view */
  lightAt(x, y) {
    return this.light.get(this.level.index(x, y)) ?? 0;
  }
  /** forgets everything, as a new floor should */
  reset() {
    this.visible.clear();
    this.explored.clear();
    this.light.clear();
  }
  /** reveals the whole map, for a magic mapping effect or a debug view */
  revealAll() {
    for (let i = 0; i < this.level.cellCount; i++)
      this.explored.add(i);
  }
};

// node_modules/mwg/dist/roguelike/Elevation.js
var Elevation = class {
  constructor(level) {
    this.level = level;
    this.heights = new Int32Array(level.cellCount);
  }
  /** the height of a cell; off the map reads as ground (walking there is refused by `Level` itself) */
  heightAt(x, y) {
    if (!this.level.inside(x, y))
      return 0;
    return this.heights[this.level.index(x, y)];
  }
  /** raises or lowers one cell - heights are whole levels, not fractions */
  set(x, y, height) {
    if (!Number.isInteger(height)) {
      throw new Error(`a cell's height must be a whole number, got ${height}`);
    }
    if (!this.level.inside(x, y))
      return;
    this.heights[this.level.index(x, y)] = height;
  }
};

// node_modules/mwg/dist/roguelike/Pathfinder.js
var import_rot_js2 = __toESM(require_rot(), 1);
var Pathfinder = class {
  constructor(level) {
    this.level = level;
  }
  passable(options) {
    const blocked = options.blocked;
    return (x, y) => {
      if (!this.level.passable(x, y))
        return false;
      return !blocked?.has(this.level.index(x, y));
    };
  }
  /**
   * Whether one step is walkable: passable ground, unblocked, and no harder a
   * climb than allowed. Without `heights` this is passability alone, so flat
   * maps never pay for a notion they do not use.
   */
  stepper(options) {
    const passable = this.passable(options);
    const heights = options.heights;
    if (!heights) {
      return (fx, fy, tx, ty) => this.level.inside(fx, fy) && this.level.inside(tx, ty) && passable(tx, ty);
    }
    const climb = options.climb ?? 1;
    if (!Number.isInteger(climb) || climb < 0) {
      throw new Error(`a climb limit must be a non-negative whole number, got ${options.climb}`);
    }
    return (fx, fy, tx, ty) => this.level.inside(fx, fy) && this.level.inside(tx, ty) && passable(tx, ty) && heights.heightAt(tx, ty) - heights.heightAt(fx, fy) <= climb;
  }
  /**
   * The shortest route from one cell to another.
   *
   * @returns the cells to walk through, starting with the one after `from` and ending on
   * `to`. Empty when there is no route (including when `to` is blocked), so a caller
   * should exclude the target itself from `blocked` if it means to walk into it.
   */
  find(from, to, options = {}) {
    if (this.level.shape === "hex" || options.heights) {
      const distances = this.distanceMap(to, options);
      const steps2 = [];
      let current2 = from;
      for (let guard = 0; guard < this.level.cellCount; guard++) {
        const next = this.descend(current2, distances, options);
        if (!next)
          break;
        steps2.push(next);
        if (next.x === to.x && next.y === to.y)
          break;
        current2 = next;
      }
      return steps2;
    }
    const astar = new import_rot_js2.Path.AStar(to.x, to.y, this.passable(options), {
      topology: options.topology ?? 8
    });
    const steps = [];
    astar.compute(from.x, from.y, (x, y) => steps.push({ x, y }));
    return steps.slice(1);
  }
  /** just the next step towards a target, which is all a chasing monster needs */
  step(from, to, options = {}) {
    return this.find(from, to, options)[0] ?? null;
  }
  /**
   * Distance from every reachable cell to `to`, in steps.
   *
   * One pass gives every creature on the map its direction: each reads the value under
   * itself and moves to whichever neighbour is lower. That is a Dijkstra map, and it is
   * the difference between one flood fill per turn and one per monster per turn.
   */
  distanceMap(to, options = {}) {
    const distances = new Int32Array(this.level.cellCount).fill(-1);
    const passable = this.passable(options);
    const canStep = this.stepper(options);
    if (!passable(to.x, to.y))
      return distances;
    const queue = [this.level.index(to.x, to.y)];
    distances[queue[0]] = 0;
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      const cx = this.level.xOf(cell);
      const cy = this.level.yOf(cell);
      const next = distances[cell] + 1;
      this.level.forEachNeighbor(cx, cy, options.topology ?? 8, (nx, ny) => {
        if (!canStep(nx, ny, cx, cy))
          return;
        const neighbour = this.level.index(nx, ny);
        if (distances[neighbour] !== -1)
          return;
        distances[neighbour] = next;
        queue.push(neighbour);
      });
    }
    return distances;
  }
  /** the neighbour of `from` with the lowest value in a distance map */
  descend(from, distances, options = {}) {
    const canStep = this.stepper(options);
    const here = distances[this.level.index(from.x, from.y)];
    if (here <= 0)
      return null;
    let best = null;
    let bestDistance = here;
    this.level.forEachNeighbor(from.x, from.y, options.topology ?? 8, (nx, ny) => {
      if (!canStep(from.x, from.y, nx, ny))
        return;
      const distance = distances[this.level.index(nx, ny)];
      if (distance !== -1 && distance < bestDistance) {
        bestDistance = distance;
        best = { x: nx, y: ny };
      }
    });
    return best;
  }
  /**
   * Autoexplore: the path to the nearest passable, reachable cell not yet explored -
   * "walk towards whatever is unseen" rather than a chosen destination. A breadth-first
   * flood from `from` stops at the first unexplored cell it reaches, which is nearest by
   * construction; a Dijkstra map from a single target cannot answer this, since there is
   * no one target until the search itself finds one.
   *
   * @returns the steps to walk there, or `[]` when everything reachable is already explored
   */
  autoExplore(from, explored, options = {}) {
    const passable = this.passable(options);
    const canStep = this.stepper(options);
    if (!passable(from.x, from.y))
      return [];
    const cameFrom = /* @__PURE__ */ new Map();
    const visited = /* @__PURE__ */ new Set([this.level.index(from.x, from.y)]);
    const queue = [from];
    for (let head = 0; head < queue.length; head++) {
      const current2 = queue[head];
      if (head > 0 && !explored.isExplored(current2.x, current2.y)) {
        return this.reconstruct(cameFrom, current2);
      }
      this.level.forEachNeighbor(current2.x, current2.y, options.topology ?? 8, (nx, ny) => {
        if (!canStep(current2.x, current2.y, nx, ny))
          return;
        const index = this.level.index(nx, ny);
        if (visited.has(index))
          return;
        visited.add(index);
        cameFrom.set(index, current2);
        queue.push({ x: nx, y: ny });
      });
    }
    return [];
  }
  /** walks a `cameFrom` chain back to (but excluding) its start, then reverses it */
  reconstruct(cameFrom, to) {
    const path = [to];
    let step = cameFrom.get(this.level.index(to.x, to.y));
    while (step) {
      path.push(step);
      step = cameFrom.get(this.level.index(step.x, step.y));
    }
    return path.reverse();
  }
};

// node_modules/mwg/dist/roguelike/Scheduler.js
var Scheduler = class _Scheduler {
  constructor() {
    this.entries = [];
    this.sequence = 0;
    this.now = 0;
  }
  get size() {
    return this.entries.length;
  }
  get actors() {
    return this.entries.map((entry) => entry.actor);
  }
  has(actor) {
    return this.entries.some((entry) => entry.actor === actor);
  }
  /**
   * Puts an actor in the queue.
   *
   * @param delay time before its first turn. Spawning a monster with a small random delay
   * stops a room full of them from acting in lockstep.
   * @param priority higher-priority actors resolve first when scheduled at the same time.
   */
  add(actor, delay = 0, priority = actor.priority ?? 0) {
    if (!Number.isFinite(delay) || delay < 0)
      throw new Error("scheduler delay must be finite and non-negative");
    if (!Number.isFinite(priority))
      throw new Error("scheduler priority must be finite");
    this.entries.push({ actor, time: this.now + delay, sequence: this.sequence++, priority });
    this.sort();
  }
  remove(actor) {
    const index = this.entries.findIndex((entry) => entry.actor === actor);
    if (index !== -1)
      this.entries.splice(index, 1);
  }
  clear() {
    this.entries.length = 0;
    this.now = 0;
    this.sequence = 0;
  }
  /** whoever acts next, without removing them; time advances to their turn */
  peek() {
    const next = this.entries[0];
    if (!next)
      return null;
    this.now = Math.max(this.now, next.time);
    return next.actor;
  }
  /**
   * Charges the current actor for what it did, and hands the turn on.
   *
   * @param cost time the action took at speed 1; divided by the actor's speed. A cost of 0
   * is a free action: the actor keeps its place at `now` but still goes behind any other
   * actor already tied with it, since its sequence number is refreshed like any other spend.
   */
  spend(cost) {
    const entry = this.entries[0];
    if (!entry)
      return;
    const speed = entry.actor.speed ?? 1;
    entry.time = this.now + cost / (speed > 0 ? speed : 1);
    entry.sequence = this.sequence++;
    this.sort();
  }
  /**
   * Pushes a specific actor's next turn back, independent of whose turn it currently is -
   * a stun or slow effect landing on someone other than the current actor, for instance.
   *
   * @param delay time added to that actor's next scheduled turn
   */
  postpone(actor, delay) {
    const entry = this.entries.find((entry2) => entry2.actor === actor);
    if (!entry)
      return;
    entry.time += delay;
    entry.sequence = this.sequence++;
    this.sort();
  }
  /** the time at which an actor next acts, for a debug view or an interface */
  timeOf(actor) {
    return this.entries.find((entry) => entry.actor === actor)?.time ?? null;
  }
  /**
   * Captures the queue as plain data, identifying each actor by whatever id the caller
   * assigns it - the scheduler holds actor references, not ids, so it cannot invent one
   * itself.
   */
  toJSON(actorId) {
    return {
      now: this.now,
      sequence: this.sequence,
      entries: this.entries.map((entry) => ({
        id: actorId(entry.actor),
        time: entry.time,
        sequence: entry.sequence,
        ...entry.priority === 0 ? {} : { priority: entry.priority }
      }))
    };
  }
  /**
   * Rebuilds a scheduler from a snapshot taken by `toJSON`, restoring `now` and the
   * sequence counter so that ties among actors added afterwards resolve exactly as they
   * would have if the scheduler had never been serialised.
   *
   * @param actorOf resolves a snapshot id back to the live actor object it names
   */
  static restore(snapshot, actorOf) {
    const scheduler = new _Scheduler();
    scheduler.now = snapshot.now;
    scheduler.sequence = snapshot.sequence;
    scheduler.entries = snapshot.entries.map((entry) => ({
      actor: actorOf(entry.id),
      time: entry.time,
      sequence: entry.sequence,
      priority: entry.priority ?? 0
    }));
    scheduler.sort();
    return scheduler;
  }
  sort() {
    this.entries.sort((a, b) => a.time - b.time || b.priority - a.priority || a.sequence - b.sequence);
  }
};

// node_modules/mwg/dist/roguelike/MonsterAI.js
init_Random();
function decideMonsterAI(level, pathfinder, self2, hpFraction, target, options = {}) {
  const sightRadius = options.sightRadius ?? 6;
  const fleeBelow = options.fleeBelow ?? 0;
  const hunts = (options.disposition ?? "hostile") === "hostile" || options.provoked === true;
  if (!hunts) {
    return { state: "wander", step: wanderStep(level, self2, options) };
  }
  const fov = new FieldOfView(level);
  fov.update(self2.x, self2.y, sightRadius);
  if (!fov.isVisible(target.x, target.y)) {
    return { state: "wander", step: wanderStep(level, self2, options) };
  }
  if (hpFraction <= fleeBelow) {
    return { state: "flee", step: fleeStep(level, self2, target, options) };
  }
  return { state: "hunt", step: pathfinder.step(self2, target, options) };
}
function wanderStep(level, self2, options) {
  const open = openNeighbours(level, self2, options);
  return element(open);
}
function fleeStep(level, self2, target, options) {
  const open = openNeighbours(level, self2, options);
  let best = null;
  let bestDistance = distanceSquared(self2, target);
  for (const step of open) {
    const distance = distanceSquared(step, target);
    if (distance > bestDistance) {
      bestDistance = distance;
      best = step;
    }
  }
  return best;
}
function openNeighbours(level, self2, options) {
  const blocked = options.blocked;
  const out = [];
  for (const [dx, dy] of neighbourOffsets(options.topology ?? 8)) {
    const step = { x: self2.x + dx, y: self2.y + dy };
    if (!level.passable(step.x, step.y))
      continue;
    if (blocked?.has(level.index(step.x, step.y)))
      continue;
    out.push(step);
  }
  return out;
}
function distanceSquared(a, b) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

// node_modules/mwg/dist/roguelike/Secrets.js
var Secrets = class _Secrets {
  constructor(level) {
    this.revealedKind = /* @__PURE__ */ new Map();
    this.discovered = /* @__PURE__ */ new Set();
    this.level = level;
  }
  /** hides a cell as `disguise`, remembering that it becomes `revealed` once discovered */
  conceal(x, y, disguise, revealed) {
    const cell = this.level.index(x, y);
    this.revealedKind.set(cell, revealed);
    this.discovered.delete(cell);
    this.level.set(x, y, disguise);
  }
  /** a cell with a secret, still hidden - what a search action should be rolling against */
  isSecret(x, y) {
    const cell = this.level.index(x, y);
    return this.revealedKind.has(cell) && !this.discovered.has(cell);
  }
  isDiscovered(x, y) {
    return this.discovered.has(this.level.index(x, y));
  }
  /**
   * Swaps a concealed cell to its revealed kind.
   *
   * @returns whether there was anything to discover - false for a cell with no secret, or
   * one already found, so a caller can tell a real discovery from a wasted search
   */
  discover(x, y) {
    if (!this.isSecret(x, y))
      return false;
    const cell = this.level.index(x, y);
    this.discovered.add(cell);
    this.level.set(x, y, this.revealedKind.get(cell));
    return true;
  }
  toJSON() {
    return { revealed: [...this.revealedKind], discovered: [...this.discovered] };
  }
  /** rebuilds secrets from save data onto a (separately restored) level */
  static fromJSON(level, data) {
    const secrets = new _Secrets(level);
    for (const [cell, revealed] of data.revealed)
      secrets.revealedKind.set(cell, revealed);
    for (const cell of data.discovered)
      secrets.discovered.add(cell);
    return secrets;
  }
};

// node_modules/mwg/dist/roguelike/Doors.js
var Doors = class _Doors {
  constructor(level) {
    this.openKind = /* @__PURE__ */ new Map();
    this.closedKind = /* @__PURE__ */ new Map();
    this.lockedBy = /* @__PURE__ */ new Map();
    this.open_ = /* @__PURE__ */ new Map();
    this.level = level;
  }
  /** places a door at `(x, y)`, swapping between `open`/`closed` terrain kinds */
  place(x, y, options) {
    const cell = this.level.index(x, y);
    this.openKind.set(cell, options.open);
    this.closedKind.set(cell, options.closed);
    this.open_.set(cell, options.startOpen ?? false);
    if (options.locked !== void 0)
      this.lockedBy.set(cell, options.locked);
    else
      this.lockedBy.delete(cell);
    this.level.set(x, y, this.open_.get(cell) ? options.open : options.closed);
  }
  isDoor(x, y) {
    return this.open_.has(this.level.index(x, y));
  }
  isOpen(x, y) {
    return this.open_.get(this.level.index(x, y)) === true;
  }
  isLocked(x, y) {
    return this.lockedBy.has(this.level.index(x, y));
  }
  /** the id of the key item that unlocks this door, or undefined if it is not locked */
  requiredKey(x, y) {
    return this.lockedBy.get(this.level.index(x, y));
  }
  /** @returns false, changing nothing, for a locked door, an already-open one, or not a door */
  open(x, y) {
    const cell = this.level.index(x, y);
    if (!this.open_.has(cell) || this.open_.get(cell) || this.lockedBy.has(cell))
      return false;
    this.open_.set(cell, true);
    this.level.set(x, y, this.openKind.get(cell));
    return true;
  }
  /** @returns false, changing nothing, for an already-closed door or not a door */
  close(x, y) {
    const cell = this.level.index(x, y);
    if (!this.open_.has(cell) || !this.open_.get(cell))
      return false;
    this.open_.set(cell, false);
    this.level.set(x, y, this.closedKind.get(cell));
    return true;
  }
  /** removes a door's lock, leaving it closed but now openable; false if it was not locked */
  unlock(x, y) {
    const cell = this.level.index(x, y);
    if (!this.lockedBy.has(cell))
      return false;
    this.lockedBy.delete(cell);
    return true;
  }
  toJSON() {
    const doors = [];
    for (const [cell, open] of this.openKind) {
      doors.push({
        cell,
        open,
        closed: this.closedKind.get(cell),
        locked: this.lockedBy.get(cell),
        isOpen: this.open_.get(cell) === true
      });
    }
    return { doors };
  }
  /**
   * Rebuilds doors from save data onto a (separately restored) level, re-applying each
   * door's terrain so an open door still reads as open to `passable`/`transparent`.
   */
  static fromJSON(level, data) {
    const doors = new _Doors(level);
    for (const saved of data.doors) {
      const x = level.xOf(saved.cell);
      const y = level.yOf(saved.cell);
      doors.place(x, y, {
        open: saved.open,
        closed: saved.closed,
        locked: saved.locked,
        startOpen: saved.isOpen
      });
    }
    return doors;
  }
};

// node_modules/mwg/dist/roguelike/Boss.js
var BossPhases = class _BossPhases {
  /**
   * @param thresholds HP fractions that open a new phase, highest first (e.g.
   * `[0.66, 0.33]` for a three-stage fight) - descending order is required, since a
   * lower bracket must never open before a higher one
   */
  constructor(thresholds = []) {
    this.current = 0;
    for (let i = 1; i < thresholds.length; i++) {
      if (thresholds[i] >= thresholds[i - 1]) {
        throw new Error("boss phase thresholds must descend");
      }
    }
    this.thresholds = thresholds;
  }
  /** which phase the fight is in: the count of thresholds at or above `hpFraction` */
  get phase() {
    return this.current;
  }
  /**
   * Moves the fight to whatever phase `hpFraction` belongs in.
   *
   * @returns the newly entered phase indices, in order - empty when nothing changed, so
   * a game fires each phase's enter-hook exactly once; a single massive hit can enter
   * several at once, and all of them are reported
   */
  check(hpFraction) {
    let phase = 0;
    while (phase < this.thresholds.length && hpFraction <= this.thresholds[phase])
      phase++;
    const entered = [];
    while (this.current < phase) {
      this.current++;
      entered.push(this.current);
    }
    return entered;
  }
  /** restarts the fight at phase 0, for a rematch or a reused boss object */
  reset() {
    this.current = 0;
  }
  toJSON() {
    return { phase: this.current };
  }
  static fromJSON(thresholds, data) {
    const phases = new _BossPhases(thresholds);
    phases.current = data.phase;
    return phases;
  }
};
var AbilityCycle = class _AbilityCycle {
  constructor(cooldowns) {
    this.remaining = /* @__PURE__ */ new Map();
    this.cooldowns = new Map(Object.entries(cooldowns));
  }
  /** counts every cooling-down ability `turns` closer to ready */
  advance(turns = 1) {
    for (const [id, left] of this.remaining) {
      if (left <= turns)
        this.remaining.delete(id);
      else
        this.remaining.set(id, left - turns);
    }
  }
  /** ids that may fire right now, in definition order */
  ready() {
    const out = [];
    for (const id of this.cooldowns.keys()) {
      if (!this.remaining.has(id))
        out.push(id);
    }
    return out;
  }
  /**
   * Fires `id`, resetting its full cooldown.
   *
   * @returns false, changing nothing, for an unknown id or one still cooling down
   */
  use(id) {
    const cooldown = this.cooldowns.get(id);
    if (cooldown === void 0 || this.remaining.has(id))
      return false;
    if (cooldown > 0)
      this.remaining.set(id, cooldown);
    return true;
  }
  toJSON() {
    return { remaining: [...this.remaining] };
  }
  static fromJSON(cooldowns, data) {
    const cycle = new _AbilityCycle(cooldowns);
    for (const [id, left] of data.remaining)
      cycle.remaining.set(id, left);
    return cycle;
  }
};

// node_modules/mwg/dist/roguelike/Combat.js
var CombatHooks = class extends HookRegistry {
  /** Runs the pre-damage seam and clamps the resulting amount at zero. */
  modifyDamage(attacker, defender, amount) {
    const context = { attacker, defender, amount, prevented: false };
    this.emit("beforeDamage", context);
    context.amount = Math.max(0, context.amount);
    if (context.amount === 0)
      context.prevented = true;
    return context;
  }
};

// node_modules/mwg/dist/roguelike/Stealth.js
var Stealth = class {
  constructor(options) {
    this.detected = false;
    this.radius = options.radius;
  }
  get isDetected() {
    return this.detected;
  }
  /**
   * Checks `observers` against `hidden`'s position, and returns `true` only on the call
   * that first brings one within range - the discoverer's move should be spent on that
   * call, and that call alone, never on every later check while the unit stays in range.
   * Already-detected units always return `false` here; read `isDetected` for their
   * ongoing state instead.
   */
  checkDetection(hidden, observers) {
    if (this.detected)
      return false;
    const found = observers.some((observer) => chebyshevDistance(hidden, observer) <= this.radius);
    if (found)
      this.detected = true;
    return found;
  }
  /** hides the unit again - a smoke bomb, breaking line of sight for long enough, a new floor */
  reset() {
    this.detected = false;
  }
};

// node_modules/mwg/dist/roguelike/TriggerTracker.js
var TriggerTracker = class _TriggerTracker {
  constructor(window2) {
    this.streak = 0;
    this.lastTurn = -Infinity;
    this.window = window2;
  }
  /** the current streak length; 0 once the window has lapsed with nothing recorded */
  get count() {
    return this.streak;
  }
  /**
   * Records a qualifying event on `turn`, extending the streak when it falls within `window`
   * turns of the last one, or restarting it at 1 otherwise.
   *
   * @returns the streak length after this event
   */
  trigger(turn) {
    this.streak = turn - this.lastTurn <= this.window ? this.streak + 1 : 1;
    this.lastTurn = turn;
    return this.streak;
  }
  /** true while fewer than `window` turns have passed since the last trigger, as of `turn` */
  isActive(turn) {
    return turn - this.lastTurn <= this.window;
  }
  /** ends the streak immediately - a missed attack, breaking stealth - without waiting out the window */
  reset() {
    this.streak = 0;
    this.lastTurn = -Infinity;
  }
  toJSON() {
    return { streak: this.streak, lastTurn: this.lastTurn };
  }
  static fromJSON(window2, data) {
    const tracker = new _TriggerTracker(window2);
    tracker.streak = data.streak;
    tracker.lastTurn = data.lastTurn;
    return tracker;
  }
};

// node_modules/mwg/dist/roguelike/MultiStageAbility.js
var MultiStageAbility = class _MultiStageAbility {
  constructor(stages) {
    this.index = -1;
    this.remaining = 0;
    if (stages.length === 0)
      throw new Error("a multi-stage ability needs at least one stage");
    this.stages = stages;
  }
  /** whether the ability is currently mid-sequence */
  get active() {
    return this.index >= 0;
  }
  /** the currently active stage, or null when not in use */
  get stage() {
    return this.index >= 0 ? this.stages[this.index] : null;
  }
  /** begins the ability at its first stage; a no-op, reporting false, while already active */
  start() {
    if (this.active)
      return false;
    this.index = 0;
    this.remaining = this.stages[0].duration;
    return true;
  }
  /**
   * Advances one turn.
   *
   * @returns the newly entered stage's name the turn a stage changes, `'done'` the turn the
   * last stage finishes, or null when nothing changed (still mid-stage, or never started)
   */
  advance() {
    if (!this.active)
      return null;
    this.remaining--;
    if (this.remaining > 0)
      return null;
    this.index++;
    if (this.index >= this.stages.length) {
      this.index = -1;
      return "done";
    }
    this.remaining = this.stages[this.index].duration;
    return this.stages[this.index].name;
  }
  /** ends the ability early - interrupted mid-windup, say */
  cancel() {
    this.index = -1;
    this.remaining = 0;
  }
  toJSON() {
    return { index: this.index, remaining: this.remaining };
  }
  static fromJSON(stages, data) {
    const ability = new _MultiStageAbility(stages);
    ability.index = data.index;
    ability.remaining = data.remaining;
    return ability;
  }
};

// node_modules/mwg/dist/roguelike/MultiTurnBeam.js
var MultiTurnBeam = class _MultiTurnBeam {
  constructor(options) {
    this.index = 0;
    this.state = "idle";
    if (typeof options.damage !== "function" && !Number.isFinite(options.damage)) {
      throw new Error("beam damage must be a finite number or a function");
    }
    if (typeof options.damage === "number" && options.damage < 0) {
      throw new Error("beam damage must be non-negative");
    }
    this.options = options;
    this.shape = options.shape ?? (options.fronts ? "fronts" : "line");
    if (options.fronts) {
      const first = options.fronts([{ ...options.from }], 0);
      this.fronts = first.length ? [first.map((cell) => ({ ...cell }))] : [];
    } else {
      this.fronts = resolveAreaOnLevel(options.level, options.from, options.target, { kind: "line" }).slice(1).map((cell) => [{ ...cell }]);
    }
  }
  get active() {
    return this.state === "active";
  }
  get done() {
    return this.state === "done" || this.state === "blocked" || this.state === "cancelled";
  }
  /** The shape this beam was built with, for a save or a UI label. */
  get beamShape() {
    return this.shape;
  }
  /** Every cell of every resolved front, in order - the straight path of a line beam. */
  get currentPath() {
    return this.fronts.flat().map((cell) => ({ ...cell }));
  }
  start() {
    if (this.state !== "idle")
      return false;
    this.state = this.fronts.length === 0 ? "done" : "active";
    return true;
  }
  /** Resolves and applies one beam front. Call once per game turn. */
  advance() {
    if (this.state !== "active")
      return this.inactiveStep();
    const front = this.fronts[this.index] ?? [];
    const remaining = Math.max(0, this.fronts.length - this.index - 1);
    const cells = [];
    const targets = [];
    let damage = 0;
    for (const raw of front) {
      const context = { cell: { ...raw }, step: this.index, remaining };
      if (this.blocked(raw, context))
        continue;
      cells.push({ ...raw });
      this.options.onCell?.({ ...raw }, context);
      for (const target of this.options.targetsAt?.(raw) ?? []) {
        const amount = typeof this.options.damage === "function" ? this.options.damage(target, context) : this.options.damage;
        if (!Number.isFinite(amount) || amount < 0)
          throw new Error("beam damage callback must return a non-negative finite number");
        damage += amount;
        targets.push(target);
        this.options.applyDamage?.(target, amount, context);
      }
    }
    const step = this.index;
    this.index++;
    if (this.options.fronts && cells.length > 0) {
      const next = this.options.fronts(cells.map((cell) => ({ ...cell })), this.index);
      if (next.length)
        this.fronts.push(next.map((cell) => ({ ...cell })));
    }
    if (cells.length === 0)
      this.state = "blocked";
    else if (this.index >= this.fronts.length)
      this.state = "done";
    return {
      status: cells.length === 0 ? "blocked" : this.state,
      cell: cells[0] ? { ...cells[0] } : null,
      cells: cells.map((cell) => ({ ...cell })),
      step,
      remaining,
      targets: [...targets],
      damage
    };
  }
  cancel() {
    if (this.state === "active" || this.state === "idle")
      this.state = "cancelled";
  }
  toJSON() {
    return {
      state: this.state,
      fronts: this.fronts.map((front) => front.map((cell) => ({ ...cell }))),
      index: this.index,
      shape: this.shape
    };
  }
  static fromJSON(options, data) {
    const shape = data.shape ?? (options.fronts ? "fronts" : "line");
    if (options.shape !== void 0 && options.shape !== shape)
      throw new Error(`beam save is shape "${shape}", not "${options.shape}"`);
    const beam = Object.create(_MultiTurnBeam.prototype);
    beam.options = options;
    beam.shape = shape;
    beam.fronts = data.fronts ? data.fronts.map((front) => front.map((cell) => ({ ...cell }))) : (data.path ?? []).map((cell) => [{ ...cell }]);
    beam.index = data.index;
    beam.state = data.state;
    return beam;
  }
  blocked(cell, context) {
    const blocker = this.options.blocker ?? (this.options.stopAtOpaque === false ? "none" : "terrain");
    let blockedByPolicy = false;
    if (blocker === "terrain") {
      blockedByPolicy = !this.options.level.inside(cell.x, cell.y) || !this.options.level.transparent(cell.x, cell.y);
    } else if (blocker !== "none") {
      blockedByPolicy = blocker({ ...cell }, context) === true;
    }
    return blockedByPolicy || this.options.isBlocked?.({ ...cell }, context) === true;
  }
  inactiveStep() {
    return {
      status: this.state,
      cell: null,
      cells: [],
      step: this.index,
      remaining: Math.max(0, this.fronts.length - this.index),
      targets: [],
      damage: 0
    };
  }
};

// node_modules/mwg/dist/roguelike/Placement.js
init_Random();
function candidateCells(level, filter = {}) {
  const source = filter.within ? [...filter.within] : range2(level.cellCount);
  return source.filter((cell) => {
    if (filter.occupied?.has(cell))
      return false;
    if (filter.terrain && !filter.terrain.has(level.terrain[cell]))
      return false;
    return true;
  });
}
function cellsNear(level, center, radius) {
  const seen = /* @__PURE__ */ new Set([center]);
  let frontier = [center];
  for (let step = 0; step < Math.max(0, radius); step++) {
    const next = [];
    for (const cell of frontier) {
      level.forEachNeighbor(level.xOf(cell), level.yOf(cell), 8, (x, y) => {
        if (!level.inside(x, y))
          return;
        const neighbor = level.index(x, y);
        if (seen.has(neighbor))
          return;
        seen.add(neighbor);
        next.push(neighbor);
      });
    }
    frontier = next;
  }
  seen.delete(center);
  return [...seen];
}
function selectDistinctCells(candidates, count) {
  const pool = [...new Set(candidates)];
  shuffle(pool);
  const cells = pool.slice(0, Math.max(0, count));
  return { cells, trace: { requested: count, available: pool.length, selected: cells } };
}
function range2(n) {
  const out = new Array(n);
  for (let i = 0; i < n; i++)
    out[i] = i;
  return out;
}

// src/simulation/actorPriorities.ts
var HERO_PRIO = 0;
var BLOB_PRIO = -10;
var MOB_PRIO = -20;
var BUFF_PRIO = -30;

// tools/parityActorSchedulingTrace.ts
var javaPath = process.argv[process.argv.indexOf("--java") + 1];
if (!javaPath) {
  console.error("usage: parityActorSchedulingTrace.mjs --java <dump>");
  process.exit(2);
}
var lines = readFileSync(javaPath, "utf8").split("\n").filter((line) => line.trim().length > 0);
var header = JSON.parse(lines[0]);
if (header.tool !== "parityActorScheduling-java") {
  console.error(`not an actor-scheduling dump: ${javaPath}`);
  process.exit(2);
}
var scenarios = lines.slice(1).map((line) => JSON.parse(line));
var failed = 0;
var gate = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
  if (!ok) failed++;
};
gate(
  "actor priority constants equal Java Actor.HERO_PRIO/BLOB_PRIO/MOB_PRIO/BUFF_PRIO",
  HERO_PRIO === header.priorities.hero && BLOB_PRIO === header.priorities.blob && MOB_PRIO === header.priorities.mob && BUFF_PRIO === header.priorities.buff,
  `port ${HERO_PRIO}/${BLOB_PRIO}/${MOB_PRIO}/${BUFF_PRIO} vs Java ${header.priorities.hero}/${header.priorities.blob}/${header.priorities.mob}/${header.priorities.buff}`
);
var SCENARIOS = {
  "turn-order": [
    { name: "hero", priority: HERO_PRIO, costs: [1], delay: 0 },
    { name: "blob", priority: BLOB_PRIO, costs: [1], delay: 0 },
    { name: "mobA", priority: MOB_PRIO, costs: [1], delay: 0 },
    { name: "buff", priority: BUFF_PRIO, costs: [1], delay: 0 }
  ],
  "mixed-speeds": [
    { name: "hero", priority: HERO_PRIO, costs: [1], delay: 0 },
    { name: "fast", priority: MOB_PRIO, costs: [0.5], delay: 0.25 },
    { name: "slow", priority: MOB_PRIO, costs: [2], delay: 0.5 },
    { name: "turn", priority: MOB_PRIO, costs: [1], delay: 0 }
  ],
  "hero-costs": [
    { name: "hero", priority: HERO_PRIO, costs: [1, 2, 0.5, 0.5, 1], delay: 0 },
    { name: "mobA", priority: MOB_PRIO, costs: [1], delay: 0.25 },
    { name: "mobB", priority: MOB_PRIO, costs: [1.5], delay: 0 },
    { name: "buff", priority: BUFF_PRIO, costs: [1], delay: 0 }
  ],
  "specific-priority": [
    { name: "hero", priority: HERO_PRIO, costs: [1], delay: 0.5 },
    { name: "plain", priority: MOB_PRIO, costs: [1], delay: 0.5 },
    { name: "special", priority: MOB_PRIO + 1, costs: [1], delay: 0.5 },
    { name: "buff", priority: BUFF_PRIO, costs: [1], delay: 0.5 }
  ]
};
for (const s of scenarios) {
  const probes = SCENARIOS[s.scenario];
  if (!probes) {
    gate(`scenario ${s.scenario} is known to the port side`, false);
    continue;
  }
  const scheduler = new roguelike_exports.Scheduler();
  const state = /* @__PURE__ */ new Map();
  for (const p of probes) {
    const actor = { name: p.name, speed: 1, priority: p.priority };
    state.set(p.name, { actor, costs: p.costs, i: 0 });
    scheduler.add(actor, p.delay, p.priority);
  }
  let firstOrder = -1;
  let firstTime = -1;
  s.rows.forEach(([javaName, javaTime], index) => {
    const actor = scheduler.peek();
    const portTime = scheduler.now;
    if (!actor) {
      if (firstOrder < 0) firstOrder = index;
      return;
    }
    const entry = state.get(actor.name);
    if (actor.name !== javaName && firstOrder < 0) firstOrder = index;
    if (Math.abs(portTime - javaTime) > 1e-6 * Math.max(1, Math.abs(javaTime)) && firstTime < 0) firstTime = index;
    scheduler.spend(entry.costs[entry.i++ % entry.costs.length]);
  });
  gate(`${s.scenario}: the same actor acts at every one of ${s.rows.length} steps`, firstOrder < 0, firstOrder < 0 ? "" : `first order mismatch at act ${firstOrder} (Java ${s.rows[firstOrder][0]})`);
  gate(`${s.scenario}: every act happens at Java's time (float32 precision)`, firstTime < 0, firstTime < 0 ? "" : `first time mismatch at act ${firstTime}`);
}
if (failed > 0) {
  console.log(`actors parity: ${failed} FAILED`);
  process.exit(1);
}
console.log("actors parity: OK");
