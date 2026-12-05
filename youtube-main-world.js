// Runs in the page's own JS world on youtube.com.
  // Returns player caption tracks immediately. The PoToken is requested only
  // if a direct timed-text fetch comes back empty.
(function () {
  'use strict';
  if (window.__cpdownMainWorldLoaded) return;
  window.__cpdownMainWorldLoaded = true;

  var POT_WAIT_MS = 4000;
  var pots = {}; // videoId -> pot
  var lastPot = '';
  var pageTranscript = '';
  var pageTranscriptVideoId = '';

  function remember(url) {
    try {
      if (typeof url !== 'string' || url.indexOf('/api/timedtext') === -1) return;
      var params = new URL(url, location.href).searchParams;
      var pot = params.get('pot');
      if (!pot) return;
      lastPot = pot;
      var v = params.get('v');
      if (v) pots[v] = pot;
    } catch (_) {}
  }

  // The player may request captions through XMLHttpRequest or fetch.
  var xhrOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    remember(typeof url === 'string' ? url : String(url || ''));
    return xhrOpen.apply(this, arguments);
  };
  var pageFetch = window.fetch;
  if (typeof pageFetch === 'function') {
    window.fetch = function (input) {
      var url = '';
      try { url = typeof input === 'string' ? input : (input && input.url) || ''; remember(url); } catch (_) {}
      var result = pageFetch.apply(this, arguments);
      if (url.indexOf('/youtubei/v1/get_transcript') !== -1) {
        var requestVideoId = currentVideoId();
        result.then(function (response) {
          if (!response.ok) return;
          response.clone().text().then(function (text) {
            if (requestVideoId && requestVideoId === currentVideoId()) {
              pageTranscript = text;
              pageTranscriptVideoId = requestVideoId;
            }
          }, function () {});
        }, function () {});
      }
      return result;
    };
  }

  // Requests made before this script was loaded are still listed here.
  function scanFinishedRequests() {
    try {
      var entries = performance.getEntriesByType('resource');
      for (var i = 0; i < entries.length; i++) remember(entries[i].name);
    } catch (_) {}
  }

  function currentVideoId() {
    try {
      var url = new URL(location.href);
      var path = url.pathname.split('/').filter(Boolean);
      return url.searchParams.get('v') ||
        (url.hostname === 'youtu.be' ? path[0] : '') ||
        (['shorts', 'live', 'embed'].indexOf(path[0]) !== -1 ? path[1] : '');
    } catch (_) { return ''; }
  }

  function currentPlayerResponse() {
    var videoId = currentVideoId();
    var player = document.getElementById('movie_player');
    var response = null;
    try {
      if (player && typeof player.getPlayerResponse === 'function') response = player.getPlayerResponse();
    } catch (_) {}
    if (response && response.videoDetails && response.videoDetails.videoId === videoId) return response;
    response = window.ytInitialPlayerResponse || null;
    if (response && response.videoDetails && response.videoDetails.videoId === videoId) return response;
    return null;
  }

  function potFor(videoId) {
    scanFinishedRequests();
    if (videoId) return pots[videoId] || '';
    return lastPot;
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  // Request a PoToken only when the direct timedtext request needs one.
  // If captions were already on, leave them alone. If we turn them on, restore
  // the original state unless the user changes the button while we wait.
  async function waitForPot(videoId) {
    var pot = potFor(videoId);
    if (pot) return { pot: pot, note: 'already captured' };
    var deadline = Date.now() + POT_WAIT_MS;
    var button = document.querySelector('button.ytp-subtitles-button');
    var sawButton = !!button;
    var wasOn = button && button.getAttribute('aria-pressed') === 'true';
    var changedByUs = false;
    var userChanged = false;
    function onUserClick(event) { if (event.isTrusted) userChanged = true; }
    if (button) button.addEventListener('click', onUserClick, true);
    try {
      if (button && !wasOn) {
        button.click();
        changedByUs = true;
      }
      while (Date.now() < deadline) {
        if (currentVideoId() !== videoId) break;
        await sleep(200);
        pot = potFor(videoId);
        if (pot) break;
      }
    } finally {
      if (button) button.removeEventListener('click', onUserClick, true);
      if (changedByUs && !userChanged && currentVideoId() === videoId && button && button.isConnected && button.getAttribute('aria-pressed') === 'true') button.click();
    }
    var note = pot ? 'captured after turning captions on'
      : sawButton ? 'player made no caption request in ' + POT_WAIT_MS + 'ms'
        : 'captions button not found';
    return { pot: pot, note: note };
  }

  window.addEventListener('message', async function (event) {
    if (event.source !== window || !event.data) return;
    if (event.data.type === 'CPDOWN_CLEAR_PAGE_TRANSCRIPT') {
      pageTranscript = '';
      pageTranscriptVideoId = '';
      return;
    }
    if (event.data.type === 'CPDOWN_GET_PAGE_TRANSCRIPT') {
      var transcript = pageTranscriptVideoId === currentVideoId() ? pageTranscript : '';
      window.postMessage({ type: 'CPDOWN_PAGE_TRANSCRIPT', data: transcript, requestId: event.data.requestId }, '*');
      return;
    }
    if (event.data.type === 'GET_YT_INITIAL_PLAYER_RESPONSE') {
      var videoId = currentVideoId();
      var pot = potFor(videoId);
      window.postMessage({
        type: 'YT_INITIAL_PLAYER_RESPONSE',
        data: {
          ytInitialPlayerResponse: currentPlayerResponse(),
          pot: pot,
          potNote: pot ? 'already captured' : 'not requested'
        },
        requestId: event.data.requestId
      }, '*');
      return;
    }
    if (event.data.type === 'GET_YT_POT') {
      var result = { pot: '', note: '' };
      try { result = await waitForPot(currentVideoId()); } catch (e) { result.note = 'error: ' + (e && e.message); }
      window.postMessage({ type: 'YT_POT_RESPONSE', data: result, requestId: event.data.requestId }, '*');
    }
  });
})();
