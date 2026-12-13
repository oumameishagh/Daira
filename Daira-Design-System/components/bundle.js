/* @ds-bundle: {"format":4,"namespace":"Daira","components":[{"name":"Button"},{"name":"Stepper"},{"name":"SegmentedControl"},{"name":"CodeInput"},{"name":"TextField"},{"name":"Switch"},{"name":"Card"},{"name":"BottomSheet"},{"name":"Toast"},{"name":"Chip"},{"name":"CodeChip"},{"name":"LiveBadge"},{"name":"ProgressBar"},{"name":"Avatar"},{"name":"DotRing"},{"name":"MemberCluster"},{"name":"MiniWheel"},{"name":"StreakDots"},{"name":"Loader"},{"name":"TabBar"},{"name":"Icon"}]} */
(function () {
  'use strict';
  var React = window.React;
  var h = React.createElement;
  var useState = React.useState, useRef = React.useRef, useEffect = React.useEffect, useLayoutEffect = React.useLayoutEffect;
  var useId = React.useId || function () { var r = useRef(null); if (!r.current) r.current = 'dr' + Math.random().toString(36).slice(2, 8); return r.current; };

  /* ---------- helpers ---------- */
  function cx() { var out = []; for (var i = 0; i < arguments.length; i++) { if (arguments[i]) out.push(arguments[i]); } return out.join(' '); }
  function omit(obj, keys) { var o = {}; for (var k in obj) { if (Object.prototype.hasOwnProperty.call(obj, k) && keys.indexOf(k) < 0) o[k] = obj[k]; } return o; }
  function clamp01(v) { v = +v || 0; return v < 0 ? 0 : v > 1 ? 1 : v; }
  /* the stable per-dot seed from the brief: r2 = fract(sin(r x 91.7) x 43758.5453) */
  function seed(i) { var x = Math.sin((i + 1) * 91.7) * 43758.5453; return x - Math.floor(x); }
  /* a point on a ring: frac 0..1 from 12 o'clock, clockwise in LTR, counter-clockwise in RTL */
  function ringPoint(c0x, c0y, r, frac, dir) {
    var a = frac * Math.PI * 2, sx = Math.sin(a) * r;
    if (dir === 'rtl') sx = -sx;
    return [c0x + sx, c0y - Math.cos(a) * r];
  }
  function useDir(dirProp) {
    var ref = useRef(null);
    var s = useState(dirProp || 'ltr');
    useLayoutEffect(function () {
      var d = dirProp;
      if (!d && ref.current) d = window.getComputedStyle(ref.current).direction;
      if (d && d !== s[0]) s[1](d);
    });
    return [ref, dirProp || s[0]];
  }
  function useControllable(value, defaultValue, onChange) {
    var s = useState(defaultValue);
    var controlled = value !== undefined;
    var current = controlled ? value : s[0];
    function set(v) { if (!controlled) s[1](v); if (onChange) onChange(v); }
    return [current, set];
  }
  function dotRadius(r, n, k, lo, hi) { var v = (2 * Math.PI * r / n) * k; return v < lo ? lo : v > hi ? hi : v; }

  /* ---------- Icon ---------- */
  var ICONS = {"home":["M5 12l-2 0l9 -9l9 9l-2 0","M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7","M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6"],"chart-donut":["M10 3.2a9 9 0 1 0 10.8 10.8a1 1 0 0 0 -1 -1h-3.8a4.1 4.1 0 1 1 -5 -5v-4a.9 .9 0 0 0 -1 -.8","M15 3.5a9 9 0 0 1 5.5 5.5h-4.5a9 9 0 0 0 -1 -1v-4.5"],"settings":["M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065","M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"],"book":["M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0","M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0","M3 6l0 13","M12 6l0 13","M21 6l0 13"],"cup":["M5 11h14v-3h-14l0 3","M17.5 11l-1.5 10h-8l-1.5 -10","M6 8v-1a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v1","M15 5v-2"],"moon":["M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008"],"device-mobile-off":["M7.159 3.185c.256 -.119 .54 -.185 .841 -.185h8a2 2 0 0 1 2 2v9m0 4v1a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-13","M11 4h2","M3 3l18 18","M12 17v.01"],"share":["M3 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0","M15 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0","M15 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0","M8.7 10.7l6.6 -3.4","M8.7 13.3l6.6 3.4"],"arrow-left":["M5 12l14 0","M5 12l6 6","M5 12l6 -6"],"arrow-right":["M5 12l14 0","M13 18l6 -6","M13 6l6 6"],"dots-vertical":["M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0","M11 19a1 1 0 1 0 2 0a1 1 0 1 0 -2 0","M11 5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"],"minus":["M5 12l14 0"],"plus":["M12 5l0 14","M5 12l14 0"],"copy":["M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666","M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1"],"check":["M5 12l5 5l10 -10"]};
  function Icon(p) {
    var name = p.name, flip = false;
    if (name === 'arrow-back') { name = 'arrow-left'; flip = true; }
    var paths = ICONS[name] || [];
    var size = p.size || 24;
    return h('svg', {
      className: cx('dr-icon', flip && 'dr-icon-flip', p.className), width: size, height: size, viewBox: '0 0 24 24',
      fill: 'none', stroke: 'currentColor', strokeWidth: p.strokeWidth || 2, strokeLinecap: 'round', strokeLinejoin: 'round',
      focusable: 'false', role: p.title ? 'img' : undefined, 'aria-label': p.title || undefined, 'aria-hidden': p.title ? undefined : 'true'
    }, paths.map(function (d, i) { return h('path', { key: i, d: d }); }));
  }
  Icon.names = Object.keys(ICONS).concat(['arrow-back']);

  /* ---------- Button ---------- */
  function Button(p) {
    var variant = p.variant || 'primary';
    var rest = omit(p, ['variant', 'size', 'block', 'icon', 'className', 'children']);
    return h('button', Object.assign({ type: 'button' }, rest, {
      className: cx('dr-btn', 'dr-btn-' + variant, p.size === 'sm' && 'dr-btn-sm', p.block && 'dr-btn-block', p.className)
    }), p.icon ? h(Icon, { name: p.icon, size: 20 }) : null, h('span', null, p.children));
  }

  /* ---------- Stepper ---------- */
  function Stepper(p) {
    var min = p.min != null ? p.min : 0, max = p.max != null ? p.max : 10, step = p.step || 1;
    var st = useControllable(p.value, p.defaultValue != null ? p.defaultValue : min, p.onChange);
    var v = st[0];
    function fmt(n) { return p.format ? p.format(n) : String(n) + (p.unit ? ' ' + p.unit : ''); }
    function set(n) { n = Math.round(n / step) * step; n = +n.toFixed(4); n = Math.min(max, Math.max(min, n)); st[1](n); }
    return h('div', { className: cx('dr-stepper', p.className), role: 'group', 'aria-label': p.label },
      h('button', { type: 'button', className: 'dr-stepper-btn', onClick: function () { set(v - step); }, disabled: v <= min, 'aria-label': p.decreaseLabel || 'Decrease' }, h(Icon, { name: 'minus', size: 20 })),
      h('bdi', { className: 'dr-stepper-value', 'aria-live': 'polite' }, fmt(v)),
      h('button', { type: 'button', className: 'dr-stepper-btn', onClick: function () { set(v + step); }, disabled: v >= max, 'aria-label': p.increaseLabel || 'Increase' }, h(Icon, { name: 'plus', size: 20 })));
  }

  /* ---------- SegmentedControl ---------- */
  function SegmentedControl(p) {
    var opts = p.options || [];
    var st = useControllable(p.value, p.defaultValue != null ? p.defaultValue : (opts[0] && opts[0].value), p.onChange);
    return h('div', { className: cx('dr-seg', p.block && 'dr-seg-block', p.className), role: 'radiogroup', 'aria-label': p.label },
      opts.map(function (o) {
        var on = o.value === st[0];
        return h('button', {
          key: o.value, type: 'button', role: 'radio', 'aria-checked': on, lang: o.lang,
          className: cx('dr-seg-opt', on && 'is-on'), onClick: function () { st[1](o.value); }
        }, h('bdi', null, o.label));
      }));
  }

  /* ---------- CodeInput ---------- */
  function cleanCode(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function CodeInput(p) {
    var len = p.length || 4;
    var st = useControllable(p.value, p.defaultValue || '', p.onChange);
    var val = cleanCode(st[0]).slice(0, len);
    var refs = useRef([]);
    var errId = useId();
    function focus(i) { var el = refs.current[Math.max(0, Math.min(len - 1, i))]; if (el) { el.focus(); el.select(); } }
    function onChange(i, e) {
      var raw = cleanCode(e.target.value);
      if (raw.length > 1) { var next = (val.slice(0, i) + raw).slice(0, len); st[1](next); focus(next.length); return; }
      if (raw) { st[1]((val.slice(0, i) + raw + val.slice(i + 1)).slice(0, len)); focus(i + 1); }
      else { st[1](val.slice(0, i) + val.slice(i + 1)); }
    }
    function onKeyDown(i, e) {
      if (e.key === 'Backspace' && !val[i] && i > 0) { e.preventDefault(); st[1](val.slice(0, i - 1) + val.slice(i)); focus(i - 1); }
    }
    function onPaste(e) {
      var t = cleanCode((e.clipboardData || window.clipboardData).getData('text')).slice(0, len);
      if (t) { e.preventDefault(); st[1](t); focus(t.length); }
    }
    var boxes = [];
    for (var i = 0; i < len; i++) {
      (function (i) {
        boxes.push(h('input', {
          key: i, ref: function (el) { refs.current[i] = el; }, className: cx('dr-code-box', p.error && 'has-error'),
          value: val[i] || '', inputMode: 'text', autoCapitalize: 'characters', autoComplete: i === 0 ? 'one-time-code' : 'off', spellCheck: false,
          maxLength: len, autoFocus: p.autoFocus && i === 0, 'aria-label': (p.label || 'Code') + ' ' + (i + 1),
          'aria-invalid': p.error ? true : undefined, 'aria-describedby': p.error ? errId : undefined,
          onChange: function (e) { onChange(i, e); }, onKeyDown: function (e) { onKeyDown(i, e); }, onPaste: onPaste,
          onFocus: function (e) { e.target.select(); }
        }));
      })(i);
    }
    return h('div', { className: cx('dr-code', p.className) },
      h('div', { className: 'dr-code-boxes', dir: 'ltr', role: 'group', 'aria-label': p.label }, boxes),
      p.error ? h('p', { id: errId, className: 'dr-field-error', role: 'alert' }, h('span', { className: 'dr-err-dot', 'aria-hidden': 'true' }), p.error) : null);
  }

  /* ---------- TextField ---------- */
  function TextField(p) {
    var id = useId();
    var rest = omit(p, ['label', 'error', 'className', 'id']);
    var fid = p.id || id;
    return h('div', { className: cx('dr-field', p.className) },
      p.label ? h('label', { htmlFor: fid, className: 'dr-field-label' }, p.label) : null,
      h('input', Object.assign({ type: 'text' }, rest, {
        id: fid, className: cx('dr-input', p.error && 'has-error'),
        'aria-invalid': p.error ? true : undefined, 'aria-describedby': p.error ? fid + '-err' : undefined
      })),
      p.error ? h('p', { id: fid + '-err', className: 'dr-field-error', role: 'alert' }, h('span', { className: 'dr-err-dot', 'aria-hidden': 'true' }), p.error) : null);
  }

  /* ---------- Switch ---------- */
  function Switch(p) {
    var st = useControllable(p.checked, !!p.defaultChecked, p.onChange);
    return h('button', {
      type: 'button', role: 'switch', 'aria-checked': !!st[0], className: cx('dr-switch-row', p.className),
      onClick: function () { st[1](!st[0]); }
    }, h('span', { className: 'dr-switch-label' }, p.label),
      h('span', { className: cx('dr-switch', st[0] && 'is-on'), 'aria-hidden': 'true' }, h('span', { className: 'dr-switch-thumb' })));
  }

  /* ---------- Card ---------- */
  function Card(p) {
    var tag = p.as || (p.onClick ? 'button' : 'div');
    var rest = omit(p, ['as', 'className', 'children']);
    return h(tag, Object.assign({}, rest, {
      type: tag === 'button' ? 'button' : undefined,
      className: cx('dr-card', tag === 'button' && 'dr-card-action', p.className)
    }), p.children);
  }

  /* ---------- BottomSheet ---------- */
  function BottomSheet(p) {
    var open = p.open !== false;
    var onClose = p.onClose;
    var titleId = useId();
    useEffect(function () {
      if (!open || p.inline || !onClose) return undefined;
      function k(e) { if (e.key === 'Escape') onClose(); }
      window.addEventListener('keydown', k);
      return function () { window.removeEventListener('keydown', k); };
    }, [open, p.inline, onClose]);
    if (!open) return null;
    var sheet = h('div', {
      className: cx('dr-sheet', p.inline && 'is-inline', p.className), role: 'dialog',
      'aria-modal': p.inline ? undefined : 'true', 'aria-labelledby': p.title ? titleId : undefined
    },
      h('span', { className: 'dr-sheet-handle', 'aria-hidden': 'true' }),
      p.title ? h('h2', { id: titleId, className: 'dr-sheet-title' }, p.title) : null,
      h('div', { className: 'dr-sheet-body' }, p.children));
    if (p.inline) return sheet;
    return h('div', { className: 'dr-sheet-scrim', onClick: function (e) { if (e.target === e.currentTarget && onClose) onClose(); } }, sheet);
  }

  /* ---------- Toast ---------- */
  function Toast(p) {
    return h('div', { className: cx('dr-toast', p.className), role: 'status', 'aria-live': 'polite' },
      h('span', { className: 'dr-toast-dot is-' + (p.status || 'focus'), 'aria-hidden': 'true' }),
      h('span', { className: 'dr-toast-text' }, p.children));
  }

  /* ---------- Chip, CodeChip, LiveBadge ---------- */
  function Chip(p) {
    return h('span', { className: cx('dr-chip', 'dr-chip-' + (p.tone || 'neutral'), p.className) },
      p.icon ? h(Icon, { name: p.icon, size: 16 }) : null, h('span', null, p.children));
  }
  function CodeChip(p) {
    var code = h('bdi', { key: 'c', className: 'dr-codechip-code', dir: 'ltr' }, p.code);
    if (p.onShare) {
      return h('button', {
        type: 'button', className: cx('dr-codechip', 'is-action', p.className), onClick: p.onShare,
        'aria-label': (p.shareLabel || 'Share code') + ' ' + p.code
      }, code, h(Icon, { key: 'i', name: 'share', size: 16 }));
    }
    return h('span', { className: cx('dr-codechip', p.className) }, code);
  }
  function LiveBadge(p) {
    return h('span', { className: cx('dr-live', p.active && 'is-active', p.className) },
      h('span', { className: 'dr-live-dot', 'aria-hidden': 'true' }), h('span', null, p.children));
  }

  /* ---------- ProgressBar ---------- */
  function ProgressBar(p) {
    var max = p.max || 1, v = Math.max(0, Math.min(max, p.value || 0));
    return h('div', { className: cx('dr-progress', p.className) },
      p.label ? h('span', { className: 'dr-progress-label' }, p.label) : null,
      h('div', { className: 'dr-progress-row' },
        h('div', {
          className: 'dr-progress-track', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': v,
          'aria-label': p.label || p['aria-label']
        }, h('div', { className: 'dr-progress-fill', style: { inlineSize: (v / max * 100) + '%' } })),
        p.showValue === false ? null : h('bdi', { className: 'dr-progress-value' }, v + '/' + max)));
  }

  /* ---------- Avatar ---------- */
  function Avatar(p) {
    var size = p.size || 36;
    return h('span', {
      className: cx('dr-avatar', p.className), style: { width: size, height: size, fontSize: Math.round(size * 0.42) },
      role: p.name ? 'img' : undefined, 'aria-label': p.name || undefined
    }, h('span', { 'aria-hidden': p.name ? 'true' : undefined }, p.initial));
  }

  /* ---------- MemberCluster ---------- */
  function MemberCluster(p) {
    var size = p.size || 44, status = p.status || 'focus', n = 24;
    var prev = useRef(status);
    var pk = useState(0);
    useEffect(function () {
      if (prev.current === 'left' && status !== 'left') pk[1](function (x) { return x + 1; });
      prev.current = status;
    }, [status]);
    var c = size / 2, R = c - 3, dots = [];
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2;
      dots.push(h('circle', { key: i, cx: (c + Math.sin(a) * R).toFixed(2), cy: (c - Math.cos(a) * R).toFixed(2), r: (1.5 * (0.85 + 0.35 * Math.pow(seed(i + 7), 3))).toFixed(2) }));
    }
    return h('span', {
      key: pk[0], className: cx('dr-cluster', 'is-' + status, pk[0] > 0 && 'is-back', p.className),
      style: { width: size, height: size }, role: 'img', 'aria-label': p.label || p.initial
    },
      h('svg', { width: size, height: size, viewBox: '0 0 ' + size + ' ' + size, 'aria-hidden': 'true' }, h('g', { className: 'dr-cluster-dots' }, dots)),
      h('span', { className: 'dr-cluster-initial', 'aria-hidden': 'true', style: { fontSize: Math.round(size * 0.34) } }, p.initial));
  }

  /* ---------- DotRing ---------- */
  function DotRing(p) {
    var d = useDir(p.dir), ref = d[0], dir = d[1];
    var box = p.size || 340, n = p.dots || 300, phase = p.phase || 'focus';
    var progress = clamp01(p.progress);
    var members = p.members || [];
    var ms = p.memberSize || 44;
    var c = box / 2;
    /* up to four members sit in the corners, where a square box has room, so the ring can stay large;
       five to eight are spread evenly and the ring shrinks to make room */
    var corners = members.length > 0 && members.length <= 4;
    var R = !members.length ? c - 4 : corners ? Math.min(c - 4, (c - ms / 2) * Math.SQRT2 - 14 - ms / 2 - 10) : c - ms - 20;
    var dr = dotRadius(R, n, 0.45, 1, 2.6);
    var CORNER_SETS = [[], [0.125], [0.125, 0.625], [0.875, 0.125, 0.375], [0.875, 0.125, 0.375, 0.625]];
    var dots = [];
    for (var i = 0; i < n; i++) {
      var f = i / n, pt = ringPoint(c, c, R, f, dir);
      var lit = phase !== 'idle' && f < progress - 1e-9;
      var cls = phase === 'idle' ? 'dr-dot-idle' : lit ? (phase === 'break' ? 'dr-dot-break' : 'dr-dot-focus') : 'dr-dot-unlit';
      dots.push(h('circle', { key: i, className: cls, cx: pt[0].toFixed(2), cy: pt[1].toFixed(2), r: (dr * (0.8 + 0.45 * Math.pow(seed(i), 3))).toFixed(2) }));
    }
    var Rm = R + ms / 2 + 10;
    var placed = members.map(function (m, k) {
      var f = corners ? CORNER_SETS[members.length][k] : (k + 0.5) / members.length;
      var a = f * Math.PI * 2, ux = Math.sin(a) * (dir === 'rtl' ? -1 : 1), uy = -Math.cos(a);
      var drift = m.status === 'left' ? 14 : 0;
      return h('div', {
        key: m.id || m.initial || k, className: 'dr-ring-member',
        style: { left: (c + ux * Rm) + 'px', top: (c + uy * Rm) + 'px', '--dx': (ux * drift).toFixed(1) + 'px', '--dy': (uy * drift).toFixed(1) + 'px' }
      }, h(MemberCluster, { initial: m.initial, status: m.status, size: ms, label: m.label }));
    });
    return h('div', { ref: ref, className: cx('dr-ring', 'is-' + phase, p.className), style: { width: box, height: box } },
      h('svg', { className: 'dr-ring-svg', width: box, height: box, viewBox: '0 0 ' + box + ' ' + box, 'aria-hidden': 'true' },
        h('g', { className: 'dr-ring-dots' }, dots)),
      placed,
      p.children ? h('div', { className: 'dr-ring-center' }, p.children) : null);
  }

  /* ---------- MiniWheel ---------- */
  var GOALS = [
    { key: 'study', icon: 'book', cls: 'study' },
    { key: 'breaks', icon: 'cup', cls: 'breaks' },
    { key: 'sleep', icon: 'moon', cls: 'sleep' },
    { key: 'phoneFree', icon: 'device-mobile-off', cls: 'phone-free' }
  ];
  function MiniWheel(p) {
    var d = useDir(p.dir), ref = d[0], dir = d[1];
    var size = p.size || 112, n = p.dots || 160, rows = p.rows || 2, vals = p.values || {};
    var c = size / 2, gap = 3 / 360, span = 0.25 - gap;
    var perRow = Math.round(n / rows), perArc = Math.round(perRow / 4);
    var dots = [];
    for (var r = 0; r < rows; r++) {
      var R = c - 3 - r * Math.max(5, size * 0.055);
      var rad = dotRadius(R, perRow, 0.42, 0.9, 2.4);
      GOALS.forEach(function (g, q) {
        var lit = Math.round(perArc * clamp01(vals[g.key]));
        for (var j = 0; j < perArc; j++) {
          var f = q * 0.25 + gap / 2 + (perArc > 1 ? j / (perArc - 1) : 0) * span;
          var pt = ringPoint(c, c, R, f, dir);
          dots.push(h('circle', { key: r + '-' + q + '-' + j, className: j < lit ? 'dr-dot-' + g.cls : 'dr-dot-unlit', cx: pt[0].toFixed(2), cy: pt[1].toFixed(2), r: (rad * (0.85 + 0.3 * Math.pow(seed(r * 997 + q * 61 + j), 3))).toFixed(2) }));
        }
      });
    }
    var wheel = h('div', { className: 'dr-wheel-svg', style: { width: size, height: size } },
      h('svg', { width: size, height: size, viewBox: '0 0 ' + size + ' ' + size, 'aria-hidden': 'true' }, dots),
      p.children ? h('div', { className: 'dr-wheel-center' }, p.children) : null);
    var legend = null;
    if (p.labels) {
      legend = h('ul', { className: 'dr-legend' }, GOALS.map(function (g) {
        return h('li', { key: g.key, className: 'dr-legend-item is-' + g.cls },
          h(Icon, { name: g.icon, size: 18 }),
          h('span', { className: 'dr-legend-label' }, p.labels[g.key]),
          p.details && p.details[g.key] ? h('bdi', { className: 'dr-legend-detail' }, p.details[g.key]) : null);
      }));
    }
    return h('div', { ref: ref, className: cx('dr-wheel', p.className), role: p.label ? 'img' : undefined, 'aria-label': p.label }, wheel, legend);
  }

  /* ---------- StreakDots ---------- */
  function StreakDots(p) {
    var days = p.days || [], labels = p.labels || [];
    return h('ol', { className: cx('dr-streak', p.className), 'aria-label': p.label },
      days.map(function (s, i) {
        var st = s == null ? 'future' : s >= 4 ? 'full' : s >= 2 ? 'half' : 'empty';
        return h('li', { key: i, className: 'dr-streak-day is-' + st },
          h('svg', { className: 'dr-streak-dot', width: 20, height: 20, viewBox: '0 0 20 20', 'aria-hidden': 'true' },
            h('circle', { className: 'dr-streak-ring', cx: 10, cy: 10, r: 8.25 }),
            st === 'full' ? h('circle', { className: 'dr-streak-fill', cx: 10, cy: 10, r: 8.25 }) : null,
            st === 'half' ? h('path', { className: 'dr-streak-fill dr-streak-half', d: 'M10 1.75A8.25 8.25 0 0 0 10 18.25Z' }) : null),
          h('span', { className: 'dr-streak-label', 'aria-hidden': 'true' }, labels[i]),
          h('span', { className: 'dr-sr' }, (labels[i] || '') + ' ' + (s == null ? '' : s + '/4')));
      }));
  }

  /* ---------- Loader ---------- */
  function Loader(p) {
    var size = p.size || 48, n = 60, c = size / 2, R = c - 2.5, dots = [];
    var rad = dotRadius(R, n, 0.42, 0.7, 1.6);
    for (var i = 0; i < n; i++) {
      var pt = ringPoint(c, c, R, i / n, 'ltr');
      dots.push(h('circle', { key: i, cx: pt[0].toFixed(2), cy: pt[1].toFixed(2), r: rad.toFixed(2), opacity: (0.12 + 0.88 * Math.pow(i / (n - 1), 1.6)).toFixed(3) }));
    }
    return h('span', { className: cx('dr-loader', p.className), role: 'status', style: { width: size, height: size } },
      h('svg', { width: size, height: size, viewBox: '0 0 ' + size + ' ' + size, 'aria-hidden': 'true' }, h('g', { className: 'dr-loader-dots' }, dots)),
      h('span', { className: 'dr-sr' }, p.label || 'Loading'));
  }

  /* ---------- TabBar ---------- */
  var DEFAULT_TABS = [
    { key: 'home', icon: 'home', label: 'Home' },
    { key: 'week', icon: 'chart-donut', label: 'My week' },
    { key: 'settings', icon: 'settings', label: 'Settings' }
  ];
  function TabBar(p) {
    var items = p.items || DEFAULT_TABS;
    var st = useControllable(p.active, items[0].key, p.onChange);
    return h('nav', { className: cx('dr-tabbar', p.fixed && 'is-fixed', p.className), 'aria-label': p.label },
      items.map(function (it) {
        var on = it.key === st[0];
        return h('a', {
          key: it.key, href: it.href || '#', className: cx('dr-tab', on && 'is-active'), 'aria-current': on ? 'page' : undefined,
          onClick: function (e) { if (!it.href) e.preventDefault(); st[1](it.key); }
        }, h(Icon, { name: it.icon, size: 22 }), h('span', { className: 'dr-tab-label' }, it.label));
      }));
  }

  var api = {
    Button: Button, Stepper: Stepper, SegmentedControl: SegmentedControl, CodeInput: CodeInput, TextField: TextField, Switch: Switch,
    Card: Card, BottomSheet: BottomSheet, Toast: Toast,
    Chip: Chip, CodeChip: CodeChip, LiveBadge: LiveBadge, ProgressBar: ProgressBar, Avatar: Avatar,
    DotRing: DotRing, MemberCluster: MemberCluster, MiniWheel: MiniWheel, StreakDots: StreakDots, Loader: Loader,
    TabBar: TabBar, Icon: Icon
  };
  window.Daira = Object.assign(window.Daira || {}, api);
})();
