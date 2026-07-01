/* TizenKick - TV-style controls for Kick in TizenBrew. */
(function () {
  'use strict';

  if (window.__tizenKickLoaded) return;
  window.__tizenKickLoaded = true;

  var STYLE_ID = 'tizenkick-style';
  var CURSOR_ID = 'tizenkick-cursor';
  var HUD_ID = 'tizenkick-hud';
  var FOCUS_CLASS = 'tizenkick-focus';
  var HIDDEN_CLASS = 'tizenkick-hidden';
  var state = {
    x: Math.round(window.innerWidth / 2),
    y: Math.round(window.innerHeight / 2),
    step: 46,
    cursorRaf: 0,
    focused: null,
    lastMove: 0,
    hudTimer: 0,
    hidden: 0,
    blocked: 0
  };

  var blockedHosts = [
    'doubleclick.net',
    'googlesyndication.com',
    'googletagmanager.com',
    'google-analytics.com',
    'imasdk.googleapis.com',
    'scorecardresearch.com'
  ];

  function shouldBlock(value) {
    var url = String(value && (value.url || value) || '').toLowerCase();
    var i;

    if (!url) return false;

    for (i = 0; i < blockedHosts.length; i += 1) {
      if (url.indexOf(blockedHosts[i]) !== -1) return true;
    }

    return url.indexOf('/ads/') !== -1 ||
      url.indexOf('/adserver') !== -1 ||
      url.indexOf('/vast') !== -1 ||
      url.indexOf('/vmap') !== -1 ||
      url.indexOf('/prebid') !== -1 ||
      url.indexOf('/beacon') !== -1;
  }

  function patchNetwork() {
    if (window.fetch && !window.fetch.__tizenKick) {
      var oldFetch = window.fetch;
      window.fetch = function (input) {
        if (shouldBlock(input)) {
          state.blocked += 1;
          updateHud();
          return Promise.resolve(new Response('', { status: 204 }));
        }
        return oldFetch.apply(this, arguments);
      };
      window.fetch.__tizenKick = true;
    }

    if (window.XMLHttpRequest && !XMLHttpRequest.prototype.open.__tizenKick) {
      var oldOpen = XMLHttpRequest.prototype.open;
      var oldSend = XMLHttpRequest.prototype.send;

      XMLHttpRequest.prototype.open = function (method, url) {
        this.__tizenKickBlocked = shouldBlock(url);
        if (this.__tizenKickBlocked) {
          state.blocked += 1;
          updateHud();
          return oldOpen.call(this, method, 'data:text/plain,', true);
        }
        return oldOpen.apply(this, arguments);
      };

      XMLHttpRequest.prototype.send = function () {
        if (this.__tizenKickBlocked) return oldSend.call(this, null);
        return oldSend.apply(this, arguments);
      };

      XMLHttpRequest.prototype.open.__tizenKick = true;
    }
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;

    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '#tizenkick-cursor{position:fixed!important;left:0!important;top:0!important;z-index:2147483647!important;width:36px!important;height:36px!important;pointer-events:none!important;will-change:transform!important;filter:drop-shadow(0 2px 6px rgba(0,0,0,.9))!important}',
      '#tizenkick-cursor svg{display:block!important;width:36px!important;height:36px!important}',
      '#tizenkick-cursor.click{transform:scale(.86)!important}',
      '#tizenkick-hud{position:fixed!important;left:24px!important;bottom:24px!important;z-index:2147483646!important;display:flex!important;gap:14px!important;align-items:center!important;padding:13px 16px!important;border:1px solid rgba(83,252,24,.48)!important;border-radius:8px!important;background:rgba(7,10,8,.88)!important;color:#fff!important;font:20px Arial,sans-serif!important;box-shadow:0 8px 28px rgba(0,0,0,.45)!important;opacity:0!important;transition:opacity .18s linear!important}',
      '#tizenkick-hud.show{opacity:1!important}',
      '#tizenkick-hud b{color:#53fc18!important}',
      '.tizenkick-focus{outline:4px solid #53fc18!important;outline-offset:4px!important;box-shadow:0 0 0 8px rgba(83,252,24,.28)!important;border-radius:8px!important}',
      '.tizenkick-hidden{display:none!important;visibility:hidden!important;opacity:0!important}',
      'video{outline:none!important}'
    ].join('\n');

    (document.head || document.documentElement).appendChild(style);
  }

  function createCursor() {
    if (!document.body || document.getElementById(CURSOR_ID)) return;

    var node = document.createElement('div');
    node.id = CURSOR_ID;
    node.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 3 L32 23 L20 26 L14 38 L5 3 Z" fill="#fff"/><path d="M9 9 L26 21 L17 23 L14 31 L9 9 Z" fill="#53fc18"/></svg>';
    document.body.appendChild(node);
    renderCursor();
  }

  function createHud() {
    if (!document.body || document.getElementById(HUD_ID)) return;

    var hud = document.createElement('div');
    hud.id = HUD_ID;
    document.body.appendChild(hud);
    updateHud();
  }

  function updateHud(message) {
    var hud = document.getElementById(HUD_ID);
    if (!hud) return;

    hud.innerHTML = '<b>TizenKick</b><span>' + (message || 'OK: click | Play: pause | Up/Down: volume | Green: theater') + '</span>';
    hud.classList.add('show');

    clearTimeout(state.hudTimer);
    state.hudTimer = setTimeout(function () {
      hud.classList.remove('show');
    }, 2400);
  }

  function renderCursor() {
    var node = document.getElementById(CURSOR_ID);
    if (!node) return;

    state.x = Math.max(0, Math.min(window.innerWidth - 8, state.x));
    state.y = Math.max(0, Math.min(window.innerHeight - 8, state.y));
    node.style.transform = 'translate3d(' + state.x + 'px,' + state.y + 'px,0)';
  }

  function scheduleCursor() {
    if (state.cursorRaf) return;

    state.cursorRaf = window.requestAnimationFrame ? window.requestAnimationFrame(function () {
      state.cursorRaf = 0;
      renderCursor();
    }) : setTimeout(function () {
      state.cursorRaf = 0;
      renderCursor();
    }, 16);
  }

  function elementAtCursor() {
    var cursorNode = document.getElementById(CURSOR_ID);
    var oldDisplay;
    var element;

    if (!document.elementFromPoint) return null;

    oldDisplay = cursorNode ? cursorNode.style.display : '';
    if (cursorNode) cursorNode.style.display = 'none';
    element = document.elementFromPoint(state.x + 8, state.y + 8);
    if (cursorNode) cursorNode.style.display = oldDisplay;

    return element;
  }

  function dispatchMouse(element, type) {
    var event;
    if (!element) return;

    try {
      event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        view: window,
        clientX: state.x + 8,
        clientY: state.y + 8
      });
      element.dispatchEvent(event);
    } catch (error) {
      event = document.createEvent('MouseEvents');
      event.initMouseEvent(type, true, true, window, 1, 0, 0, state.x + 8, state.y + 8, false, false, false, false, 0, null);
      element.dispatchEvent(event);
    }
  }

  function clickCursor() {
    var cursorNode = document.getElementById(CURSOR_ID);
    var element = elementAtCursor();

    if (cursorNode) {
      cursorNode.classList.add('click');
      setTimeout(function () { cursorNode.classList.remove('click'); }, 110);
    }

    if (!element) return;

    dispatchMouse(element, 'mouseover');
    dispatchMouse(element, 'mousemove');
    dispatchMouse(element, 'mousedown');
    dispatchMouse(element, 'mouseup');
    dispatchMouse(element, 'click');
    if (element.click) element.click();
    updateHud('Clicked');
  }

  function visible(element) {
    var rect;
    var style;

    if (!element || element.nodeType !== 1 || element.classList.contains(HIDDEN_CLASS)) return false;

    rect = element.getBoundingClientRect();
    style = window.getComputedStyle ? window.getComputedStyle(element) : element.style;

    return rect.width > 24 &&
      rect.height > 24 &&
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      Number(style.opacity || 1) !== 0;
  }

  function isFocusable(element) {
    var tag;
    var role;

    if (!visible(element)) return false;

    tag = (element.tagName || '').toLowerCase();
    role = element.getAttribute('role') || '';

    return tag === 'a' ||
      tag === 'button' ||
      tag === 'input' ||
      role === 'button' ||
      role === 'link' ||
      element.getAttribute('tabindex') === '0' ||
      element.getAttribute('aria-label') ||
      element.onclick;
  }

  function getFocusable() {
    var nodes = document.querySelectorAll('a[href],button,input,[role],[tabindex],[aria-label]');
    var list = [];
    var i;

    for (i = 0; i < nodes.length && list.length < 260; i += 1) {
      if (isFocusable(nodes[i])) list.push(nodes[i]);
    }

    return list;
  }

  function setFocus(element) {
    if (state.focused && state.focused.classList) state.focused.classList.remove(FOCUS_CLASS);
    state.focused = element;

    if (!element) return;

    element.classList.add(FOCUS_CLASS);
    if (!element.hasAttribute('tabindex')) element.setAttribute('tabindex', '-1');
    try { element.focus({ preventScroll: true }); } catch (error) { element.focus(); }
    try { element.scrollIntoView({ block: 'center', inline: 'center' }); } catch (error) {}
  }

  function distance(from, to, direction) {
    var fx = from.left + from.width / 2;
    var fy = from.top + from.height / 2;
    var tx = to.left + to.width / 2;
    var ty = to.top + to.height / 2;
    var dx = tx - fx;
    var dy = ty - fy;

    if (direction === 'left' && dx >= -4) return Infinity;
    if (direction === 'right' && dx <= 4) return Infinity;
    if (direction === 'up' && dy >= -4) return Infinity;
    if (direction === 'down' && dy <= 4) return Infinity;

    return direction === 'left' || direction === 'right'
      ? Math.abs(dx) * 4 + Math.abs(dy)
      : Math.abs(dy) * 4 + Math.abs(dx);
  }

  function moveFocus(direction) {
    var now = Date.now();
    var list;
    var from;
    var best = null;
    var score;
    var bestScore = Infinity;
    var i;

    if (now - state.lastMove < 110) return;
    state.lastMove = now;

    list = getFocusable();
    if (!list.length) return;

    if (!state.focused || !visible(state.focused)) {
      setFocus(list[0]);
      updateHud('Focus mode');
      return;
    }

    from = state.focused.getBoundingClientRect();

    for (i = 0; i < list.length; i += 1) {
      if (list[i] === state.focused) continue;
      score = distance(from, list[i].getBoundingClientRect(), direction);
      if (score < bestScore) {
        best = list[i];
        bestScore = score;
      }
    }

    if (best) setFocus(best);
  }

  function video() {
    var videos = document.getElementsByTagName('video');
    return videos.length ? videos[0] : null;
  }

  function togglePlay() {
    var player = video();
    if (!player) return clickCursor();

    if (player.paused) {
      player.play();
      updateHud('Play');
    } else {
      player.pause();
      updateHud('Pause');
    }
  }

  function volume(delta) {
    var player = video();
    if (!player) return;

    player.muted = false;
    player.volume = Math.max(0, Math.min(1, Number(player.volume || 0) + delta));
    updateHud('Volume ' + Math.round(player.volume * 100) + '%');
  }

  function toggleMute() {
    var player = video();
    if (!player) return;

    player.muted = !player.muted;
    updateHud(player.muted ? 'Muted' : 'Unmuted');
  }

  function toggleFullscreen() {
    var player = video();
    var target = player || document.documentElement;

    try {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
      else if (target.requestFullscreen) target.requestFullscreen();
      else if (target.webkitRequestFullscreen) target.webkitRequestFullscreen();
      updateHud('Fullscreen');
    } catch (error) {}
  }

  function toggleTheater() {
    document.body.classList.toggle('tizenkick-theater');
    hideNoise();
    updateHud('Clean view');
  }

  function keyHandler(event) {
    var cursorMode = !event.shiftKey;

    if (event.keyCode === 37) {
      if (cursorMode) state.x -= state.step;
      else moveFocus('left');
    } else if (event.keyCode === 38) {
      if (cursorMode) state.y -= state.step;
      else moveFocus('up');
    } else if (event.keyCode === 39) {
      if (cursorMode) state.x += state.step;
      else moveFocus('right');
    } else if (event.keyCode === 40) {
      if (cursorMode) state.y += state.step;
      else moveFocus('down');
    } else if (event.keyCode === 13) {
      if (state.focused && !cursorMode) state.focused.click();
      else clickCursor();
    } else if (event.keyCode === 415 || event.keyCode === 179) {
      togglePlay();
    } else if (event.keyCode === 413) {
      if (video()) video().pause();
      updateHud('Stop');
    } else if (event.keyCode === 447 || event.keyCode === 77) {
      toggleMute();
    } else if (event.keyCode === 403) {
      toggleFullscreen();
    } else if (event.keyCode === 404) {
      toggleTheater();
    } else if (event.keyCode === 10009) {
      history.back();
    } else {
      return;
    }

    scheduleCursor();
    event.preventDefault();
    event.stopPropagation();
  }

  function installKeys() {
    window.addEventListener('keydown', keyHandler, true);
    document.addEventListener('keydown', keyHandler, true);
  }

  function hideNoise() {
    var nodes;
    var i;

    if (!document.body || !document.querySelectorAll) return;

    nodes = document.querySelectorAll('[class*="banner"],[class*="ad-"],[class*="ads"],[class*="modal"],[class*="popup"],[class*="cookie"],[id*="cookie"],iframe');

    for (i = 0; i < nodes.length && i < 120; i += 1) {
      if (nodes[i].id === CURSOR_ID || nodes[i].id === HUD_ID) continue;
      if (nodes[i].src && !shouldBlock(nodes[i].src)) continue;

      nodes[i].classList.add(HIDDEN_CLASS);
      state.hidden += 1;
    }
  }

  function observeLightly() {
    if (!window.MutationObserver || !document.body) return;

    new MutationObserver(function (mutations) {
      var i;
      var node;

      for (i = 0; i < mutations.length && i < 30; i += 1) {
        node = mutations[i].addedNodes && mutations[i].addedNodes[0];
        if (node && node.nodeType === 1 && /ad|banner|cookie|popup|modal/i.test(String(node.className || node.id || ''))) {
          node.classList.add(HIDDEN_CLASS);
          state.hidden += 1;
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }

  function start() {
    injectStyle();
    createCursor();
    createHud();
    installKeys();
    hideNoise();
    observeLightly();
    updateHud('Ready');
  }

  patchNetwork();

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);

  window.TizenKick = {
    status: function () { return state; },
    togglePlay: togglePlay,
    toggleFullscreen: toggleFullscreen,
    toggleTheater: toggleTheater
  };
}());
